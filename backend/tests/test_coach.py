from datetime import date
from types import SimpleNamespace

import pytest

from app.coach import COACH_MODEL, CoachBrief, CoachError, daily_brief
from tests.fakes import FakeSupabase
from tests.test_assistant import base_tables


class FakeCoach:
    def __init__(self, brief):
        self.brief = brief
        self.calls = []
        self.messages = self

    async def parse(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(stop_reason="end_turn", parsed_output=self.brief, model=kwargs["model"],
                               usage=SimpleNamespace(input_tokens=900, output_tokens=60))


@pytest.mark.asyncio
async def test_brief_trims_points_and_uses_the_cheap_model():
    coach = FakeCoach(CoachBrief(headline=" Midterm week ", points=["Review limits", " ", "HW 1 due Friday", "a", "b"]))
    tables = base_tables()
    tables["study_sessions"] = [{"study_date": "2027-03-01", "topic": "Limits", "start_time": "18:00:00",
                                 "duration_minutes": 60, "done": False}]

    brief, usage = await daily_brief(coach, FakeSupabase(tables), date(2027, 3, 1))

    assert brief == {"date": "2027-03-01", "headline": "Midterm week", "points": ["Review limits", "HW 1 due Friday", "a"]}
    assert coach.calls[0]["model"] == COACH_MODEL
    assert '"Calculus I"' in coach.calls[0]["messages"][0]["content"]
    assert "Limits" in coach.calls[0]["messages"][0]["content"]
    assert usage.input_tokens == 900


@pytest.mark.asyncio
async def test_needs_a_semester():
    tables = base_tables()
    tables["semesters"] = []
    with pytest.raises(CoachError):
        await daily_brief(FakeCoach(CoachBrief(headline="", points=[])), FakeSupabase(tables), date(2027, 3, 1))
