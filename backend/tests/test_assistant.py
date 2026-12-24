from datetime import date

import pytest

from app.assistant import ChatError, cancel_action, confirm_action, run_chat, undo_action
from app.assistant_tools import PENDING_NOTE, AssistantTools
from tests.fakes import FakeClaude, FakeSupabase, text_block, tool_use_block


def base_tables():
    return {
        "profiles": [{"id": "u", "display_name": "Yunus", "timezone": "Europe/Istanbul", "default_absence_limit": 5}],
        "semesters": [{"id": "sem", "name": "Spring 2027", "start_date": "2027-02-15", "end_date": "2027-06-04", "archived_at": None}],
        "courses": [{"id": "calc", "semester_id": "sem", "name": "Calculus I", "code": "MATH 101", "instructor": None,
                     "credits": 4, "absence_limit": 5}],
        "course_sessions": [{"id": "mon", "course_id": "calc", "weekday": 1, "start_time": "09:00:00",
                             "end_time": "10:50:00", "room": "B204", "label": None}],
        "grade_components": [
            {"id": "mid", "course_id": "calc", "name": "Midterm", "kind": "midterm", "weight": 40, "score": None, "position": 0},
            {"id": "fin", "course_id": "calc", "name": "Final", "kind": "final", "weight": 60, "score": None, "position": 1},
        ],
        "assessments": [{"id": "hw1", "course_id": "calc", "component_id": None, "kind": "homework", "title": "HW 1",
                         "due_at": None, "location": None, "submitted": False, "score": None, "max_score": 20}],
        "attendance_records": [],
        "ai_memories": [],
        "ai_actions": [],
    }


def tools_for(supabase):
    return AssistantTools(supabase, "conv", "Europe/Istanbul", "sem")


# ---- Tools ----


@pytest.mark.asyncio
async def test_add_assessment_applies_links_the_right_part_and_logs_an_undoable_action():
    supabase = FakeSupabase(base_tables())
    tools = tools_for(supabase)

    outcome = await tools.run("add_assessment", {"course_id": "calc", "title": "Final Exam", "kind": "exam",
                                                 "due_at": "2027-06-01T10:00", "location": "Hall A"})

    created = supabase.tables["assessments"][-1]
    assert not outcome.is_error
    assert created["component_id"] == "fin"
    assert created["due_at"] == "2027-06-01T10:00:00+03:00"  # Istanbul local time kept with its offset
    action = supabase.tables["ai_actions"][-1]
    assert (action["operation"], action["status"], action["record_id"]) == ("create", "applied", created["id"])
    assert tools.state.action_ids == [action["id"]]


@pytest.mark.asyncio
async def test_scores_are_only_proposed():
    supabase = FakeSupabase(base_tables())
    outcome = await tools_for(supabase).run("propose_score", {"target": "assessment", "record_id": "hw1", "score": 18})

    assert outcome.text == PENDING_NOTE
    assert supabase.get("assessments", "hw1")["score"] is None
    action = supabase.tables["ai_actions"][-1]
    assert action["status"] == "pending"
    assert action["payload"] == {"score": 18, "submitted": True}
    assert action["summary"] == "Set HW 1 to 18/20"


@pytest.mark.asyncio
async def test_out_of_range_score_is_an_error():
    supabase = FakeSupabase(base_tables())
    outcome = await tools_for(supabase).run("propose_score", {"target": "assessment", "record_id": "hw1", "score": 25})
    assert outcome.is_error and supabase.tables["ai_actions"] == []


@pytest.mark.asyncio
async def test_attendance_creates_new_answers_and_proposes_changes():
    supabase = FakeSupabase(base_tables())
    tools = tools_for(supabase)

    await tools.run("record_attendance", {"session_id": "mon", "date": "2027-03-01", "status": "absent"})
    assert supabase.tables["attendance_records"][0]["status"] == "absent"

    again = await tools.run("record_attendance", {"session_id": "mon", "date": "2027-03-01", "status": "absent"})
    assert again.text == "Already recorded that way."

    change = await tools.run("record_attendance", {"session_id": "mon", "date": "2027-03-01", "status": "attended"})
    assert change.text == PENDING_NOTE
    assert supabase.tables["attendance_records"][0]["status"] == "absent"


@pytest.mark.asyncio
async def test_class_time_validation():
    supabase = FakeSupabase(base_tables())
    outcome = await tools_for(supabase).run(
        "add_class_time",
        {"course_id": "calc", "weekday": 3, "start_time": "11:00", "end_time": "10:00", "room": None, "label": None},
    )
    assert outcome.is_error


@pytest.mark.asyncio
async def test_file_search_collects_citations():
    supabase = FakeSupabase(base_tables(), rpc_results={"search_file_chunks": [
        {"file_id": "f1", "file_name": "Lecture 5.pdf", "page": 14, "content": "The chain rule says ...", "course_id": "calc"},
    ]})
    tools = tools_for(supabase)
    outcome = await tools.run("search_course_files", {"query": "chain rule", "course_id": None})

    assert "[Lecture 5.pdf, page 14]" in outcome.text
    assert tools.state.citations == [{"file_id": "f1", "file_name": "Lecture 5.pdf", "page": 14,
                                      "excerpt": "The chain rule says ..."}]


@pytest.mark.asyncio
async def test_unknown_tool_is_an_error():
    outcome = await tools_for(FakeSupabase(base_tables())).run("launch_rocket", {})
    assert outcome.is_error


# ---- Confirm / cancel / undo ----


@pytest.mark.asyncio
async def test_confirm_applies_a_proposed_update_and_undo_restores_it():
    supabase = FakeSupabase(base_tables())
    await tools_for(supabase).run("propose_score", {"target": "assessment", "record_id": "hw1", "score": 18})
    action_id = supabase.tables["ai_actions"][-1]["id"]

    confirmed = await confirm_action(supabase, action_id)
    assert confirmed["status"] == "applied"
    assert supabase.get("assessments", "hw1")["score"] == 18

    undone = await undo_action(supabase, action_id)
    assert undone["status"] == "undone"
    assert supabase.get("assessments", "hw1")["score"] is None
    assert supabase.get("assessments", "hw1")["submitted"] is False


@pytest.mark.asyncio
async def test_confirmed_delete_can_be_undone():
    supabase = FakeSupabase(base_tables())
    await tools_for(supabase).run("propose_delete", {"table": "assessments", "record_id": "hw1"})
    action_id = supabase.tables["ai_actions"][-1]["id"]

    await confirm_action(supabase, action_id)
    assert supabase.get("assessments", "hw1") is None
    await undo_action(supabase, action_id)
    assert supabase.get("assessments", "hw1")["title"] == "HW 1"


@pytest.mark.asyncio
async def test_undo_of_a_create_deletes_the_record():
    supabase = FakeSupabase(base_tables())
    await tools_for(supabase).run("remember", {"fact": "Prefers studying in the morning"})
    action = supabase.tables["ai_actions"][-1]

    await undo_action(supabase, action["id"])
    assert supabase.tables["ai_memories"] == []


@pytest.mark.asyncio
async def test_cancel_and_double_handling():
    supabase = FakeSupabase(base_tables())
    await tools_for(supabase).run("propose_delete", {"table": "assessments", "record_id": "hw1"})
    action_id = supabase.tables["ai_actions"][-1]["id"]

    assert (await cancel_action(supabase, action_id))["status"] == "cancelled"
    assert supabase.get("assessments", "hw1") is not None
    with pytest.raises(ChatError):
        await confirm_action(supabase, action_id)
    with pytest.raises(LookupError):
        await confirm_action(supabase, "missing")


# ---- Chat loop ----


@pytest.mark.asyncio
async def test_chat_runs_tools_and_saves_the_conversation():
    supabase = FakeSupabase(base_tables())
    claude = FakeClaude(
        ([text_block("Adding it."), tool_use_block("t1", "add_assessment", {
            "course_id": "calc", "title": "Midterm", "kind": "exam", "due_at": "2027-04-07T10:00", "location": None,
        })], "tool_use"),
        ([text_block("Added your Calculus midterm on April 7 at 10:00.")], "end_turn"),
    )

    result, usage = await run_chat(claude, supabase, None, "My calculus midterm is April 7 at 10", date(2027, 3, 1))

    conversation_id = result["conversation_id"]
    messages = supabase.tables["chat_messages"]
    assert [(m["role"], m["content"]) for m in messages] == [
        ("user", "My calculus midterm is April 7 at 10"),
        ("assistant", "Added your Calculus midterm on April 7 at 10:00."),
    ]
    assert supabase.tables["conversations"][0]["title"] == "My calculus midterm is April 7 at 10"
    assert result["message"]["content"].startswith("Added your Calculus midterm")
    assert result["actions"][0]["message_id"] == messages[1]["id"]
    assert supabase.tables["assessments"][-1]["component_id"] == "mid"

    first_call = claude.calls[0]
    assert first_call["model"] == "claude-haiku-5-5"
    newest = first_call["messages"][-1]["content"]
    assert newest[0]["text"].startswith("<context>") and '"Calculus I"' in newest[0]["text"]
    second_call_last = claude.calls[1]["messages"][-1]["content"][0]
    assert second_call_last["type"] == "tool_result" and second_call_last["tool_use_id"] == "t1"

    assert (usage.input_tokens, usage.output_tokens) == (1000, 100)
    assert conversation_id


@pytest.mark.asyncio
async def test_chat_sends_earlier_messages_as_history():
    tables = base_tables()
    tables["conversations"] = [{"id": "c1", "title": "Old"}]
    tables["chat_messages"] = [
        {"id": "m1", "conversation_id": "c1", "role": "user", "content": "Hi"},
        {"id": "m2", "conversation_id": "c1", "role": "assistant", "content": "Hello!"},
    ]
    supabase = FakeSupabase(tables)
    claude = FakeClaude(([text_block("Sure.")], "end_turn"))

    await run_chat(claude, supabase, "c1", "Thanks", date(2027, 3, 1))

    sent = claude.calls[0]["messages"]
    assert [m["role"] for m in sent] == ["user", "assistant", "user"]
    assert sent[0]["content"] == "Hi" and sent[1]["content"] == "Hello!"


@pytest.mark.asyncio
async def test_empty_message_is_rejected():
    with pytest.raises(ChatError):
        await run_chat(FakeClaude(), FakeSupabase(base_tables()), None, "   ", date(2027, 3, 1))


class FailingClaude:
    def __init__(self, error):
        self.error = error
        self.messages = self

    async def create(self, **kwargs):
        raise self.error


def connection_error():
    import anthropic
    import httpx

    return anthropic.APIConnectionError(request=httpx.Request("POST", "https://api.anthropic.com/v1/messages"))


@pytest.mark.asyncio
async def test_failed_first_message_leaves_no_empty_chat():
    supabase = FakeSupabase(base_tables())
    with pytest.raises(ChatError, match="connection"):
        await run_chat(FailingClaude(connection_error()), supabase, None, "Hello", date(2027, 3, 1))
    assert supabase.tables.get("conversations") == []


@pytest.mark.asyncio
async def test_failed_reply_removes_the_unanswered_message():
    tables = base_tables()
    tables["conversations"] = [{"id": "c1", "title": "Old"}]
    tables["chat_messages"] = [{"id": "m1", "conversation_id": "c1", "role": "user", "content": "Hi"}]
    supabase = FakeSupabase(tables)
    with pytest.raises(ChatError):
        await run_chat(FailingClaude(connection_error()), supabase, "c1", "Again", date(2027, 3, 1))
    assert [m["content"] for m in supabase.tables["chat_messages"]] == ["Hi"]
