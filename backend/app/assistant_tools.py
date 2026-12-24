"""Tools the assistant can call, and how each one runs.

Rule from the product spec: creating things happens at once (and can be undone);
changing or deleting things is only *proposed* and waits for the student's confirmation.
"""

import json
from dataclasses import dataclass, field
from datetime import datetime
from zoneinfo import ZoneInfo

from app.supabase_user import SupabaseError, UserSupabase

NULLABLE_STRING = {"type": ["string", "null"]}

ASSESSMENT_KINDS = ["exam", "homework", "project", "lab", "quiz", "other"]
EDITABLE_TABLES = ["assessments", "course_sessions", "semester_periods", "courses", "grade_components"]


def _tool(name: str, description: str, properties: dict) -> dict:
    return {
        "name": name,
        "description": description,
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": properties,
            "required": list(properties),
            "additionalProperties": False,
        },
    }


TOOLS = [
    _tool(
        "search_course_files",
        "Search the text of the student's uploaded slides, PDFs and notes. Use it before explaining course "
        "material, and cite the file and page you used. Pass course_id to search one course, or null for all.",
        {"query": {"type": "string", "description": "Keywords, not a full sentence"}, "course_id": NULLABLE_STRING},
    ),
    _tool(
        "add_assessment",
        "Add an exam, homework, project, lab or quiz to a course. Applies immediately; the student can undo it.",
        {
            "course_id": {"type": "string"},
            "title": {"type": "string"},
            "kind": {"type": "string", "enum": ASSESSMENT_KINDS},
            "due_at": {**NULLABLE_STRING, "description": "Local date and time, YYYY-MM-DDTHH:MM"},
            "location": NULLABLE_STRING,
        },
    ),
    _tool(
        "add_class_time",
        "Add a weekly meeting to a course. Applies immediately; the student can undo it.",
        {
            "course_id": {"type": "string"},
            "weekday": {"type": "integer", "enum": [1, 2, 3, 4, 5, 6, 7], "description": "1 = Monday … 7 = Sunday"},
            "start_time": {"type": "string", "description": "24-hour HH:MM"},
            "end_time": {"type": "string", "description": "24-hour HH:MM"},
            "room": NULLABLE_STRING,
            "label": NULLABLE_STRING,
        },
    ),
    _tool(
        "add_semester_period",
        "Add a holiday, break or exam week to the current semester. Applies immediately; the student can undo it.",
        {
            "kind": {"type": "string", "enum": ["holiday", "break", "exam_week"]},
            "name": {"type": "string"},
            "start_date": {"type": "string", "description": "YYYY-MM-DD"},
            "end_date": {"type": "string", "description": "YYYY-MM-DD"},
        },
    ),
    _tool(
        "record_attendance",
        "Record whether the student attended one class meeting. Changing an existing answer is only proposed.",
        {
            "session_id": {"type": "string", "description": "The class time's id from the context"},
            "date": {"type": "string", "description": "YYYY-MM-DD of the meeting"},
            "status": {"type": "string", "enum": ["attended", "absent"]},
        },
    ),
    _tool(
        "propose_score",
        "Propose a score for an assessment (out of its max score) or for a grade part such as Attendance or "
        "Class performance (out of 100). The student must confirm it.",
        {
            "target": {"type": "string", "enum": ["assessment", "grade_component"]},
            "record_id": {"type": "string"},
            "score": {"type": ["number", "null"]},
        },
    ),
    _tool(
        "propose_assessment_change",
        "Propose changing an assessment's title, date, location or submitted flag. Use null to leave a field "
        "unchanged. The student must confirm it.",
        {
            "assessment_id": {"type": "string"},
            "title": NULLABLE_STRING,
            "due_at": {**NULLABLE_STRING, "description": "Local date and time, YYYY-MM-DDTHH:MM"},
            "location": NULLABLE_STRING,
            "submitted": {"type": ["boolean", "null"]},
        },
    ),
    _tool(
        "propose_delete",
        "Propose deleting a record. The student must confirm it.",
        {"table": {"type": "string", "enum": EDITABLE_TABLES}, "record_id": {"type": "string"}},
    ),
    _tool(
        "remember",
        "Save a lasting fact about the student that will help later (study habits, goals, struggles). "
        "Do not save schedule data; it is already stored.",
        {"fact": {"type": "string"}},
    ),
]

PENDING_NOTE = "Proposed only. The student sees Confirm / Cancel buttons. Do not say it is done."


@dataclass
class ToolOutcome:
    text: str
    is_error: bool = False


@dataclass
class TurnState:
    """What one chat turn produced besides text: citations and the actions to show under the reply."""

    citations: list[dict] = field(default_factory=list)
    action_ids: list[str] = field(default_factory=list)


def _component_kind_for(kind: str, title: str) -> str:
    if kind == "exam":
        lowered = title.lower()
        return "final" if any(word in lowered for word in ("final", "makeup", "bütünleme")) else "midterm"
    return kind if kind in {"homework", "project", "lab", "quiz"} else "other"


def _valid_time(value: str) -> bool:
    try:
        datetime.strptime(value, "%H:%M")
    except ValueError:
        return False
    return True


def _valid_date(value: str) -> bool:
    try:
        datetime.strptime(value, "%Y-%m-%d")
    except ValueError:
        return False
    return True


class AssistantTools:
    def __init__(self, supabase: UserSupabase, conversation_id: str, timezone: str, semester_id: str | None):
        self.supabase = supabase
        self.conversation_id = conversation_id
        self.zone = ZoneInfo(timezone)
        self.semester_id = semester_id
        self.state = TurnState()

    def _to_utc(self, local: str | None) -> str | None:
        if not local:
            return None
        parsed = datetime.strptime(local[:16], "%Y-%m-%dT%H:%M").replace(tzinfo=self.zone)
        return parsed.isoformat()

    async def _log(self, operation: str, table: str, record_id: str | None, summary: str, *, status: str,
                   payload: dict | None = None, previous: dict | None = None) -> str:
        action = await self.supabase.insert(
            "ai_actions",
            {
                "conversation_id": self.conversation_id,
                "operation": operation,
                "table_name": table,
                "record_id": record_id,
                "summary": summary,
                "payload": payload or {},
                "previous": previous,
                "status": status,
            },
        )
        self.state.action_ids.append(action["id"])
        return action["id"]

    async def _one(self, table: str, record_id: str) -> dict | None:
        rows = await self.supabase.select(table, {"id": f"eq.{record_id}", "select": "*"})
        return rows[0] if rows else None

    async def run(self, name: str, arguments: dict) -> ToolOutcome:
        handler = getattr(self, f"_tool_{name}", None)
        if handler is None:
            return ToolOutcome(f"Unknown tool {name}.", is_error=True)
        try:
            return await handler(**arguments)
        except (SupabaseError, ValueError, KeyError) as error:
            return ToolOutcome(f"That did not work: {error}", is_error=True)

    # ---- Read ----

    async def _tool_search_course_files(self, query: str, course_id: str | None) -> ToolOutcome:
        rows = await self.supabase.rpc("search_file_chunks", {"query": query, "course": course_id, "max_results": 6})
        if not rows:
            return ToolOutcome("No matching passages in the student's files.")
        passages = []
        for row in rows:
            citation = {"file_id": row["file_id"], "file_name": row["file_name"], "page": row["page"],
                        "excerpt": row["content"][:200]}
            if citation not in self.state.citations:
                self.state.citations.append(citation)
            where = f"{row['file_name']}" + (f", page {row['page']}" if row["page"] else "")
            passages.append(f"[{where}]\n{row['content']}")
        return ToolOutcome("\n\n".join(passages))

    # ---- Create (applies now, can be undone) ----

    async def _tool_add_assessment(self, course_id: str, title: str, kind: str, due_at: str | None,
                                   location: str | None) -> ToolOutcome:
        components = await self.supabase.select(
            "grade_components", {"course_id": f"eq.{course_id}", "select": "id,kind", "order": "position"}
        )
        wanted = _component_kind_for(kind, title)
        component_id = next((c["id"] for c in components if c["kind"] == wanted), None)
        row = await self.supabase.insert(
            "assessments",
            {"course_id": course_id, "component_id": component_id, "kind": kind, "title": title.strip(),
             "due_at": self._to_utc(due_at), "location": location},
        )
        when = f" on {due_at.replace('T', ' at ')}" if due_at else ""
        await self._log("create", "assessments", row["id"], f"Added {title}{when}", status="applied")
        return ToolOutcome(f"Added (id {row['id']}).")

    async def _tool_add_class_time(self, course_id: str, weekday: int, start_time: str, end_time: str,
                                   room: str | None, label: str | None) -> ToolOutcome:
        if not (_valid_time(start_time) and _valid_time(end_time)) or end_time <= start_time:
            return ToolOutcome("Times must be HH:MM and the class must end after it starts.", is_error=True)
        row = await self.supabase.insert(
            "course_sessions",
            {"course_id": course_id, "weekday": weekday, "start_time": f"{start_time}:00",
             "end_time": f"{end_time}:00", "room": room, "label": label},
        )
        days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
        await self._log("create", "course_sessions", row["id"],
                        f"Added class time {days[weekday - 1]} {start_time}–{end_time}", status="applied")
        return ToolOutcome(f"Added (id {row['id']}).")

    async def _tool_add_semester_period(self, kind: str, name: str, start_date: str, end_date: str) -> ToolOutcome:
        if not self.semester_id:
            return ToolOutcome("The student has no semester yet. Ask them to set it up first.", is_error=True)
        if not (_valid_date(start_date) and _valid_date(end_date)) or end_date < start_date:
            return ToolOutcome("Dates must be YYYY-MM-DD and the end must not be before the start.", is_error=True)
        row = await self.supabase.insert(
            "semester_periods",
            {"semester_id": self.semester_id, "kind": kind, "name": name, "start_date": start_date, "end_date": end_date},
        )
        await self._log("create", "semester_periods", row["id"], f"Added {name} ({start_date})", status="applied")
        return ToolOutcome(f"Added (id {row['id']}).")

    async def _tool_record_attendance(self, session_id: str, date: str, status: str) -> ToolOutcome:
        if not _valid_date(date):
            return ToolOutcome("Date must be YYYY-MM-DD.", is_error=True)
        session = await self._one("course_sessions", session_id)
        if session is None:
            return ToolOutcome("No class time with that id.", is_error=True)
        existing = await self.supabase.select(
            "attendance_records", {"session_id": f"eq.{session_id}", "occurred_on": f"eq.{date}", "select": "*"}
        )
        label = "attended" if status == "attended" else "missed"
        if existing:
            record = existing[0]
            if record["status"] == status:
                return ToolOutcome("Already recorded that way.")
            await self._log("update", "attendance_records", record["id"], f"Mark {date} as {label}",
                            status="pending", payload={"status": status}, previous=record)
            return ToolOutcome(PENDING_NOTE)
        row = await self.supabase.insert(
            "attendance_records",
            {"course_id": session["course_id"], "session_id": session_id, "occurred_on": date, "status": status},
        )
        await self._log("create", "attendance_records", row["id"], f"Marked {date} as {label}", status="applied")
        return ToolOutcome("Recorded.")

    async def _tool_remember(self, fact: str) -> ToolOutcome:
        row = await self.supabase.insert("ai_memories", {"content": fact.strip()[:500]})
        await self._log("create", "ai_memories", row["id"], f"Remembered: {fact.strip()[:80]}", status="applied")
        return ToolOutcome("Saved to memory.")

    # ---- Update / delete (proposed, need confirmation) ----

    async def _tool_propose_score(self, target: str, record_id: str, score: float | None) -> ToolOutcome:
        table = "assessments" if target == "assessment" else "grade_components"
        current = await self._one(table, record_id)
        if current is None:
            return ToolOutcome("No record with that id.", is_error=True)
        limit = current["max_score"] if table == "assessments" else 100
        if score is not None and not 0 <= score <= limit:
            return ToolOutcome(f"Score must be between 0 and {limit}.", is_error=True)
        payload = {"score": score}
        if table == "assessments" and score is not None:
            payload["submitted"] = True
        name = current.get("title") or current.get("name")
        shown = "no score" if score is None else f"{score:g}/{limit:g}"
        await self._log("update", table, record_id, f"Set {name} to {shown}", status="pending",
                        payload=payload, previous=current)
        return ToolOutcome(PENDING_NOTE)

    async def _tool_propose_assessment_change(self, assessment_id: str, title: str | None, due_at: str | None,
                                              location: str | None, submitted: bool | None) -> ToolOutcome:
        current = await self._one("assessments", assessment_id)
        if current is None:
            return ToolOutcome("No assessment with that id.", is_error=True)
        changes = {key: value for key, value in {
            "title": title, "due_at": self._to_utc(due_at), "location": location, "submitted": submitted,
        }.items() if value is not None}
        if not changes:
            return ToolOutcome("Nothing to change.", is_error=True)
        described = ", ".join(f"{key.replace('_', ' ')} → {due_at if key == 'due_at' else value}" for key, value in changes.items())
        await self._log("update", "assessments", assessment_id, f"Change {current['title']}: {described}",
                        status="pending", payload=changes, previous=current)
        return ToolOutcome(PENDING_NOTE)

    async def _tool_propose_delete(self, table: str, record_id: str) -> ToolOutcome:
        if table not in EDITABLE_TABLES:
            return ToolOutcome("That cannot be deleted from chat.", is_error=True)
        current = await self._one(table, record_id)
        if current is None:
            return ToolOutcome("No record with that id.", is_error=True)
        name = current.get("title") or current.get("name") or table.rstrip("s").replace("_", " ")
        await self._log("delete", table, record_id, f"Delete {name}", status="pending", previous=current)
        return ToolOutcome(PENDING_NOTE)


def tool_result_block(tool_use_id: str, outcome: ToolOutcome) -> dict:
    block = {"type": "tool_result", "tool_use_id": tool_use_id, "content": outcome.text}
    if outcome.is_error:
        block["is_error"] = True
    return block


def compact_json(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), default=str)
