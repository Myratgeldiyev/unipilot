from datetime import UTC, date, datetime
from types import SimpleNamespace

import pytest

from app.study_plan import (
    PLAN_MODEL,
    PlanError,
    PlannedSession,
    StudyPlan,
    clean_sessions,
    make_study_plan,
)
from tests.fakes import FakeSupabase


def planned(day, start="18:00", minutes=60, topic="Limits"):
    return PlannedSession(date=day, start_time=start, duration_minutes=minutes, topic=topic, tasks="Practice")


def test_clean_sessions_keeps_only_valid_days_and_times():
    sessions = [
        planned("2027-03-03", "19:30"),
        planned("2027-03-01", "9:00", minutes=500),  # duration clamped
        planned("2027-02-28"),  # before today
        planned("2027-03-10"),  # exam day itself
        planned("2027-03-04", "25:00"),  # bad time
        planned("not-a-date"),
        planned("2027-03-05", topic="  "),
    ]
    cleaned = clean_sessions(sessions, date(2027, 3, 1), date(2027, 3, 10))
    assert [(s["date"], s["start_time"], s["duration_minutes"]) for s in cleaned] == [
        ("2027-03-01", "09:00", 240),
        ("2027-03-03", "19:30", 60),
    ]


class FakePlanner:
    def __init__(self, plan):
        self.plan = plan
        self.calls = []
        self.beta = SimpleNamespace(messages=self)

    async def parse(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(stop_reason="end_turn", parsed_output=self.plan, model=kwargs["model"],
                               usage=SimpleNamespace(input_tokens=2000, output_tokens=800))


def tables(due_at="2027-03-10T07:00:00+00:00"):
    return {
        "profiles": [{"timezone": "Europe/Istanbul"}],
        "assessments": [{"id": "mid", "course_id": "calc", "title": "Midterm", "due_at": due_at}],
        "courses": [
            {"id": "calc", "name": "Calculus I", "code": "MATH 101", "semester_id": "sem"},
            {"id": "old", "name": "Old Course", "code": None, "semester_id": "archived"},
        ],
        "course_sessions": [
            {"weekday": 1, "start_time": "09:00:00", "end_time": "10:50:00", "course_id": "calc"},
            {"weekday": 2, "start_time": "13:00:00", "end_time": "14:50:00", "course_id": "old"},
        ],
        "study_sessions": [],
        "ai_memories": [{"content": "Studies best in the evening"}],
        "course_files": [{"id": "f1", "course_id": "calc", "status": "indexed", "name": "Lecture 4.pdf", "page_count": 30}],
        "file_chunks": [{"file_id": "f1", "chunk_index": 0, "content": "Derivatives and the chain rule"}],
    }


@pytest.mark.asyncio
async def test_plan_uses_context_and_returns_clean_sessions():
    planner = FakePlanner(StudyPlan(summary="Topics first, then practice.", sessions=[planned("2027-03-02")]))
    plan, usage = await make_study_plan(planner, FakeSupabase(tables()), "mid", datetime(2027, 3, 1, 8, tzinfo=UTC))

    assert plan["sessions"] == [{"date": "2027-03-02", "start_time": "18:00", "duration_minutes": 60,
                                 "topic": "Limits", "tasks": "Practice"}]
    assert plan["course_id"] == "calc"
    prompt = planner.calls[0]["messages"][0]["content"]
    assert planner.calls[0]["model"] == PLAN_MODEL
    for expected in ("Monday 09:00–10:50", "Studies best in the evening", "Lecture 4.pdf", "9 days left"):
        assert expected in prompt
    assert "Tuesday 13:00" not in prompt  # archived semester's class is ignored
    assert usage.input_tokens == 2000


@pytest.mark.asyncio
async def test_rejects_exams_without_a_future_date():
    planner = FakePlanner(StudyPlan(summary="", sessions=[]))
    with pytest.raises(PlanError, match="date first"):
        await make_study_plan(planner, FakeSupabase(tables(due_at=None)), "mid", datetime(2027, 3, 1, tzinfo=UTC))
    with pytest.raises(PlanError, match="already over"):
        await make_study_plan(planner, FakeSupabase(tables()), "mid", datetime(2027, 3, 11, tzinfo=UTC))


@pytest.mark.asyncio
async def test_empty_plan_is_an_error():
    planner = FakePlanner(StudyPlan(summary="", sessions=[planned("2026-01-01")]))
    with pytest.raises(PlanError, match="empty"):
        await make_study_plan(planner, FakeSupabase(tables()), "mid", datetime(2027, 3, 1, tzinfo=UTC))
