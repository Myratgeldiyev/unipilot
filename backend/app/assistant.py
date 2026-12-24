"""The chat assistant: builds the student's context, runs the tool loop, saves the conversation."""

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import anthropic

from app.assistant_tools import TOOLS, AssistantTools, compact_json, tool_result_block
from app.extraction import Usage, cost_usd
from app.supabase_user import UserSupabase

# Routine chat with tools runs on the cheap model (the user's budget decision).
CHAT_MODEL = "claude-haiku-5-5"
MAX_TOOL_ROUNDS = 8
HISTORY_MESSAGES = 20

SYSTEM_PROMPT = """You are UniPilot, a university student's personal assistant inside their mobile app.

You know their semester, courses, weekly class times, attendance, grades, exams and deadlines from the
context in each message, and you can search the text of their uploaded course files.

How to work:
- Answer in English, briefly and concretely. Use the student's data rather than generic advice.
- Dates in the context are the student's local dates. "Today" is given in the context.
- To add things (exams, homework, class times, holidays, attendance), call the add tools; they apply at once.
- To change or delete anything, call a propose tool. The app then shows Confirm / Cancel buttons, so tell the
  student what you proposed and that they need to confirm it. Never claim a proposed change is done.
- Use ids exactly as they appear in the context. If something is ambiguous (two courses could match), ask.
- For questions about course material, search the files first and say which file and page you used.
  If nothing relevant is found, say so before answering from general knowledge.
- Attendance rule: reaching a course's absence_limit (usually 5) means the student cannot take its final.
- Save lasting facts about the student with remember (habits, goals, struggles), not schedule data."""


class ChatError(Exception):
    """Safe to show to the user."""


async def build_context(supabase: UserSupabase, today: date) -> tuple[dict, dict | None, str]:
    """Snapshot of everything the assistant may need, plus the active semester and the user's timezone."""
    profiles = await supabase.select("profiles", {"select": "display_name,timezone,default_absence_limit"})
    profile = profiles[0] if profiles else {}
    timezone = profile.get("timezone") or "Europe/Istanbul"

    semesters = await supabase.select("semesters", {"archived_at": "is.null", "select": "id,name,start_date,end_date"})
    semester = semesters[0] if semesters else None
    memories = await supabase.select("ai_memories", {"select": "content", "order": "created_at"})

    context: dict = {
        "today": today.isoformat(),
        "weekday": today.strftime("%A"),
        "student_name": profile.get("display_name"),
        "memories": [m["content"] for m in memories],
        "semester": semester,
    }
    if semester is None:
        return context, None, timezone

    sid = semester["id"]
    context["holidays_breaks_exam_weeks"] = await supabase.select(
        "semester_periods", {"semester_id": f"eq.{sid}", "select": "id,kind,name,start_date,end_date", "order": "start_date"}
    )
    courses = await supabase.select(
        "courses", {"semester_id": f"eq.{sid}", "select": "id,name,code,instructor,credits,absence_limit", "order": "name"}
    )
    course_ids = ",".join(c["id"] for c in courses)
    in_courses = f"in.({course_ids})" if course_ids else "in.()"

    sessions = await supabase.select(
        "course_sessions", {"course_id": in_courses, "select": "id,course_id,weekday,start_time,end_time,room,label"}
    )
    components = await supabase.select(
        "grade_components", {"course_id": in_courses, "select": "id,course_id,name,kind,weight,score", "order": "position"}
    )
    attendance = await supabase.select(
        "attendance_records", {"course_id": in_courses, "select": "course_id,status,occurred_on"}
    )
    window_start = (today - timedelta(days=30)).isoformat()
    assessments = await supabase.select(
        "assessments",
        {
            "course_id": in_courses,
            "or": f"(due_at.is.null,due_at.gte.{window_start})",
            "select": "id,course_id,component_id,kind,title,due_at,location,submitted,score,max_score",
            "order": "due_at.asc.nullslast",
        },
    )

    zone = ZoneInfo(timezone)
    for item in assessments:
        if item["due_at"]:
            # Show deadlines in the student's local time.
            local = datetime.fromisoformat(item["due_at"]).astimezone(zone)
            item["due_at"] = local.strftime("%Y-%m-%d %H:%M")

    context["courses"] = [
        {
            **course,
            "absences": sum(1 for a in attendance if a["course_id"] == course["id"] and a["status"] == "absent"),
            "class_times": [s for s in sessions if s["course_id"] == course["id"]],
            "grade_parts": [c for c in components if c["course_id"] == course["id"]],
            "assessments": [a for a in assessments if a["course_id"] == course["id"]],
        }
        for course in courses
    ]
    return context, semester, timezone


def _usage_of(response) -> tuple[int, int]:
    return response.usage.input_tokens, response.usage.output_tokens


async def run_chat(
    client: anthropic.AsyncAnthropic,
    supabase: UserSupabase,
    conversation_id: str | None,
    message: str,
    today: date,
) -> tuple[dict, Usage]:
    message = message.strip()
    if not message:
        raise ChatError("Type a message first.")

    created_conversation = conversation_id is None
    if conversation_id is None:
        conversation = await supabase.insert("conversations", {"title": message[:60]})
        conversation_id = conversation["id"]

    history = await supabase.select(
        "chat_messages",
        {"conversation_id": f"eq.{conversation_id}", "select": "role,content", "order": "created_at.desc",
         "limit": str(HISTORY_MESSAGES)},
    )
    history.reverse()
    user_message = await supabase.insert(
        "chat_messages", {"conversation_id": conversation_id, "role": "user", "content": message}
    )

    context, semester, timezone = await build_context(supabase, today)
    tools = AssistantTools(supabase, conversation_id, timezone, semester["id"] if semester else None)

    # History is plain text; the fresh context rides on the newest message so the earlier prefix stays cacheable.
    messages: list[dict] = [{"role": m["role"], "content": m["content"]} for m in history]
    messages.append(
        {
            "role": "user",
            "content": [
                {"type": "text", "text": f"<context>{compact_json(context)}</context>"},
                {"type": "text", "text": message},
            ],
        }
    )

    input_tokens = output_tokens = 0
    response = None
    try:
        for _ in range(MAX_TOOL_ROUNDS):
            response = await client.messages.create(
                model=CHAT_MODEL,
                max_tokens=4000,
                system=SYSTEM_PROMPT,
                tools=TOOLS,
                cache_control={"type": "ephemeral"},
                messages=messages,
            )
            used_in, used_out = _usage_of(response)
            input_tokens += used_in
            output_tokens += used_out

            if response.stop_reason != "tool_use":
                break
            messages.append({"role": "assistant", "content": response.content})
            results = [
                tool_result_block(block.id, await tools.run(block.name, block.input))
                for block in response.content
                if block.type == "tool_use"
            ]
            messages.append({"role": "user", "content": results})
    except anthropic.APIError as error:
        # Roll back so a retry doesn't duplicate the message or leave an empty chat behind.
        if created_conversation:
            await supabase.delete("conversations", conversation_id)
        else:
            await supabase.delete("chat_messages", user_message["id"])
        if isinstance(error, anthropic.RateLimitError):
            raise ChatError("The assistant is busy right now. Try again in a minute.") from error
        if isinstance(error, anthropic.APIConnectionError):
            raise ChatError("Could not reach the assistant. Check your connection.") from error
        raise ChatError("The assistant ran into a problem. Try again.") from error

    if response is not None and response.stop_reason == "refusal":
        reply = "I can't help with that one."
    else:
        texts = [block.text for block in (response.content if response else []) if block.type == "text"]
        reply = "\n\n".join(text.strip() for text in texts if text.strip()) or "Done."

    saved = await supabase.insert(
        "chat_messages",
        {"conversation_id": conversation_id, "role": "assistant", "content": reply, "citations": tools.state.citations},
    )
    for action_id in tools.state.action_ids:
        await supabase.update("ai_actions", action_id, {"message_id": saved["id"]})
    await supabase.update("conversations", conversation_id, {"updated_at": datetime.now(ZoneInfo("UTC")).isoformat()})

    actions = (
        await supabase.select("ai_actions", {"id": f"in.({','.join(tools.state.action_ids)})", "select": "*"})
        if tools.state.action_ids
        else []
    )
    usage = Usage(
        model=CHAT_MODEL,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cost_usd=cost_usd(CHAT_MODEL, input_tokens, output_tokens),
    )
    return {"conversation_id": conversation_id, "message": saved, "actions": actions}, usage


# ---- Confirm / cancel / undo ----


async def _action(supabase: UserSupabase, action_id: str) -> dict:
    rows = await supabase.select("ai_actions", {"id": f"eq.{action_id}", "select": "*"})
    if not rows:
        raise LookupError(action_id)
    return rows[0]


def _now() -> str:
    return datetime.now(ZoneInfo("UTC")).isoformat()


async def confirm_action(supabase: UserSupabase, action_id: str) -> dict:
    action = await _action(supabase, action_id)
    if action["status"] != "pending":
        raise ChatError("This change was already handled.")
    if action["operation"] == "update":
        if await supabase.update(action["table_name"], action["record_id"], action["payload"]) is None:
            raise ChatError("That item no longer exists.")
    elif action["operation"] == "delete":
        await supabase.delete(action["table_name"], action["record_id"])
    return await supabase.update("ai_actions", action_id, {"status": "applied", "resolved_at": _now()})


async def cancel_action(supabase: UserSupabase, action_id: str) -> dict:
    action = await _action(supabase, action_id)
    if action["status"] != "pending":
        raise ChatError("This change was already handled.")
    return await supabase.update("ai_actions", action_id, {"status": "cancelled", "resolved_at": _now()})


# Columns that the database fills in and must not be sent back when restoring a deleted row.
GENERATED_COLUMNS = {"tsv"}


async def undo_action(supabase: UserSupabase, action_id: str) -> dict:
    action = await _action(supabase, action_id)
    if action["status"] != "applied":
        raise ChatError("Only applied changes can be undone.")
    table, record_id, previous = action["table_name"], action["record_id"], action["previous"]

    if action["operation"] == "create":
        await supabase.delete(table, record_id)
    elif action["operation"] == "update" and previous:
        restore = {key: previous[key] for key in action["payload"] if key in previous}
        await supabase.update(table, record_id, restore)
    elif action["operation"] == "delete" and previous:
        await supabase.insert(table, {k: v for k, v in previous.items() if k not in GENERATED_COLUMNS})
    return await supabase.update("ai_actions", action_id, {"status": "undone", "resolved_at": _now()})
