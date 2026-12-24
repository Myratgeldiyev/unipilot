"""Exam prep plans: daily study sessions between today and the exam, fitted around classes."""

from datetime import date, datetime
from zoneinfo import ZoneInfo

import anthropic
from pydantic import BaseModel, Field

from app.extraction import Usage, cost_usd
from app.supabase_user import UserSupabase

# Planning a whole exam prep is the "hard task" tier.
PLAN_MODEL = "claude-sonnet-5-5"
MAX_SESSIONS = 30
MAX_FILE_EXCERPTS = 12
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


class PlanError(Exception):
    """Safe to show to the user."""


class PlannedSession(BaseModel):
    date: str = Field(description="YYYY-MM-DD")
    start_time: str = Field(description="24-hour HH:MM")
    duration_minutes: int
    topic: str
    tasks: str = Field(description="One or two concrete things to do, e.g. 'Redo problems 3–8 from Lecture 4'")


class StudyPlan(BaseModel):
    summary: str = Field(description="Two sentences on the approach")
    sessions: list[PlannedSession]


def _parse_time(value: str) -> str | None:
    try:
        return datetime.strptime(value.strip(), "%H:%M").strftime("%H:%M")
    except ValueError:
        return None


def clean_sessions(sessions: list[PlannedSession], today: date, exam_day: date) -> list[dict]:
    """Keep sessions that fall between today and the day before the exam, with sane times."""
    cleaned = []
    for session in sessions:
        try:
            day = date.fromisoformat(session.date)
        except ValueError:
            continue
        start = _parse_time(session.start_time)
        if not start or not today <= day < exam_day or not session.topic.strip():
            continue
        cleaned.append(
            {
                "date": day.isoformat(),
                "start_time": start,
                "duration_minutes": min(max(session.duration_minutes, 15), 240),
                "topic": session.topic.strip()[:120],
                "tasks": session.tasks.strip()[:300],
            }
        )
    cleaned.sort(key=lambda s: (s["date"], s["start_time"]))
    return cleaned[:MAX_SESSIONS]


async def make_study_plan(
    client: anthropic.AsyncAnthropic, supabase: UserSupabase, assessment_id: str, now: datetime
) -> tuple[dict, Usage]:
    rows = await supabase.select("assessments", {"id": f"eq.{assessment_id}", "select": "*"})
    if not rows:
        raise LookupError(assessment_id)
    exam = rows[0]
    if not exam["due_at"]:
        raise PlanError("Give this exam a date first.")

    profiles = await supabase.select("profiles", {"select": "timezone"})
    zone = ZoneInfo((profiles[0]["timezone"] if profiles else None) or "Europe/Istanbul")
    today = now.astimezone(zone).date()
    exam_at = datetime.fromisoformat(exam["due_at"]).astimezone(zone)
    if exam_at.date() <= today:
        raise PlanError("This exam is today or already over.")

    course = (await supabase.select("courses", {"id": f"eq.{exam['course_id']}", "select": "id,name,code,semester_id"}))[0]
    # Only this semester's classes block study time; archived semesters' classes don't.
    semester_courses = await supabase.select("courses", {"semester_id": f"eq.{course['semester_id']}", "select": "id"})
    sessions = await supabase.select(
        "course_sessions",
        {"course_id": f"in.({','.join(c['id'] for c in semester_courses)})", "select": "weekday,start_time,end_time,course_id"},
    )
    other_study = await supabase.select(
        "study_sessions",
        {"study_date": f"gte.{today.isoformat()}", "select": "study_date,start_time,duration_minutes"},
    )
    memories = await supabase.select("ai_memories", {"select": "content"})
    files = await supabase.select(
        "course_files", {"course_id": f"eq.{course['id']}", "status": "eq.indexed", "select": "id,name,page_count"}
    )
    excerpts = []
    for file in files[:MAX_FILE_EXCERPTS]:
        chunks = await supabase.select(
            "file_chunks", {"file_id": f"eq.{file['id']}", "select": "content", "order": "chunk_index", "limit": "2"}
        )
        text = " ".join(chunk["content"] for chunk in chunks)[:400]
        excerpts.append(f"- {file['name']} ({file['page_count'] or '?'} pages): {text}")

    busy = [
        f"{DAYS[s['weekday'] - 1]} {s['start_time'][:5]}–{s['end_time'][:5]}" for s in sorted(
            sessions, key=lambda s: (s["weekday"], s["start_time"])
        )
    ]
    days_left = (exam_at.date() - today).days

    prompt = f"""Make an exam preparation plan for a university student.

Exam: {exam['title']} for {course['name']}{f" ({course['code']})" if course.get('code') else ''}
Exam time: {exam_at.strftime('%A %Y-%m-%d %H:%M')}
Today: {today.strftime('%A %Y-%m-%d')} ({days_left} days left)
Weekly classes (do not schedule over these): {'; '.join(busy) or 'none'}
Study sessions already planned for other exams: {'; '.join(f"{s['study_date']} {s['start_time'][:5]} ({s['duration_minutes']} min)" for s in other_study) or 'none'}
What we know about the student: {'; '.join(m['content'] for m in memories) or 'nothing yet'}
Course materials uploaded:
{chr(10).join(excerpts) or '- none uploaded; plan by typical topics and practice'}

Rules: schedule sessions from today until the day before the exam, between 08:00 and 23:00, 30–120 minutes
each, at most 2 per day. Spread topics, then review and practice in the last days. Name topics after the
materials when possible. Keep the day before the exam light."""

    try:
        response = await client.beta.messages.parse(
            model=PLAN_MODEL,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            messages=[{"role": "user", "content": prompt}],
            output_format=StudyPlan,
        )
    except anthropic.RateLimitError as error:
        raise PlanError("The assistant is busy right now. Try again in a minute.") from error
    except anthropic.APIError as error:
        raise PlanError("Could not make a plan right now. Try again.") from error

    if response.stop_reason == "refusal" or response.parsed_output is None:
        raise PlanError("Could not make a plan for this exam.")

    plan = response.parsed_output
    usage = Usage(
        model=response.model,
        input_tokens=response.usage.input_tokens,
        output_tokens=response.usage.output_tokens,
        cost_usd=cost_usd(response.model, response.usage.input_tokens, response.usage.output_tokens),
    )
    cleaned = clean_sessions(plan.sessions, today, exam_at.date())
    if not cleaned:
        raise PlanError("The plan came back empty. Try again.")
    return {
        "assessment_id": assessment_id,
        "course_id": course["id"],
        "summary": plan.summary,
        "sessions": cleaned,
    }, usage
