"""The daily coach note on Today: a headline and up to three concrete priorities."""

from datetime import date

import anthropic
from pydantic import BaseModel, Field

from app.assistant import build_context
from app.assistant_tools import compact_json
from app.extraction import Usage, cost_usd
from app.supabase_user import UserSupabase

COACH_MODEL = "claude-haiku-5-5"
MAX_POINTS = 3


class CoachError(Exception):
    """Safe to show to the user."""


class CoachBrief(BaseModel):
    headline: str = Field(description="One short sentence, at most 12 words")
    points: list[str] = Field(description="Up to three concrete priorities for today, each under 20 words")


PROMPT = """You are the coach in a university student's planner app. From the context, write today's note:
a one-line headline and up to three concrete priorities (exams coming up, deadlines, absences close to the
limit, grades that need attention, study sessions planned for today). Be specific: name the course and the
date. If there is nothing urgent, say so and suggest one useful thing. English only, no greetings."""


async def daily_brief(client: anthropic.AsyncAnthropic, supabase: UserSupabase, today: date) -> tuple[dict, Usage]:
    context, semester, _ = await build_context(supabase, today)
    if semester is None:
        raise CoachError("Set up your semester to get a daily note.")
    context["study_sessions_today"] = await supabase.select(
        "study_sessions", {"study_date": f"eq.{today.isoformat()}", "select": "topic,start_time,duration_minutes,done"}
    )

    try:
        response = await client.messages.parse(
            model=COACH_MODEL,
            max_tokens=2000,
            messages=[{"role": "user", "content": f"<context>{compact_json(context)}</context>\n\n{PROMPT}"}],
            output_format=CoachBrief,
        )
    except anthropic.APIError as error:
        raise CoachError("The coach is unavailable right now.") from error
    if response.stop_reason == "refusal" or response.parsed_output is None:
        raise CoachError("The coach is unavailable right now.")

    brief = response.parsed_output
    usage = Usage(
        model=response.model,
        input_tokens=response.usage.input_tokens,
        output_tokens=response.usage.output_tokens,
        cost_usd=cost_usd(response.model, response.usage.input_tokens, response.usage.output_tokens),
    )
    points = [point.strip() for point in brief.points if point.strip()][:MAX_POINTS]
    return {"date": today.isoformat(), "headline": brief.headline.strip(), "points": points}, usage
