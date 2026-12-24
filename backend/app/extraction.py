"""Read schedules, syllabi and academic calendars with Claude and return structured data.

The app never writes these results directly: the user reviews and confirms them first.
"""

import base64
from datetime import date
from typing import Literal

import anthropic
from pydantic import BaseModel, Field

# Document reading is rare and accuracy matters, so it uses the "hard task" model.
EXTRACTION_MODEL = "claude-sonnet-5-5"

# USD per million tokens, for the spend tracker.
PRICES = {
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-haiku-5-5": (0.10, 0.50),
}

IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
PDF_TYPE = "application/pdf"
SUPPORTED_TYPES = IMAGE_TYPES | {PDF_TYPE}

DocumentKind = Literal["schedule", "syllabus", "academic_calendar"]


# ---- Result shapes ----


class ExtractedSession(BaseModel):
    weekday: int = Field(description="1 = Monday … 7 = Sunday")
    start_time: str = Field(description="24-hour HH:MM")
    end_time: str = Field(description="24-hour HH:MM")
    room: str | None = None
    label: str | None = Field(default=None, description="e.g. Lecture, Lab, Recitation")


class ExtractedCourse(BaseModel):
    name: str
    code: str | None = None
    instructor: str | None = None
    credits: float | None = None
    sessions: list[ExtractedSession]


class ScheduleExtraction(BaseModel):
    courses: list[ExtractedCourse]
    notes: str | None = Field(default=None, description="Anything unclear the student should double-check")


ComponentKind = Literal[
    "midterm", "final", "homework", "attendance", "class_performance", "project", "lab", "quiz", "other"
]


class ExtractedComponent(BaseModel):
    name: str
    kind: ComponentKind
    weight: float = Field(description="Percent of the course grade")


class ExtractedDatedItem(BaseModel):
    title: str
    date: str | None = Field(default=None, description="YYYY-MM-DD")
    time: str | None = Field(default=None, description="24-hour HH:MM")
    location: str | None = None


class SyllabusExtraction(BaseModel):
    course_name: str | None = None
    course_code: str | None = None
    instructor: str | None = None
    credits: float | None = None
    absence_limit: int | None = Field(default=None, description="Absences allowed before being barred from the final")
    grade_components: list[ExtractedComponent]
    exams: list[ExtractedDatedItem]
    assignments: list[ExtractedDatedItem]
    notes: str | None = None


class ExtractedPeriod(BaseModel):
    kind: Literal["holiday", "exam_week", "break"]
    name: str
    start_date: str = Field(description="YYYY-MM-DD")
    end_date: str = Field(description="YYYY-MM-DD; same as start_date for a single day")


class CalendarExtraction(BaseModel):
    semester_name: str | None = None
    semester_start: str | None = Field(default=None, description="First day of classes, YYYY-MM-DD")
    semester_end: str | None = Field(default=None, description="Last day of classes or finals, YYYY-MM-DD")
    periods: list[ExtractedPeriod]
    notes: str | None = None


RESULT_TYPES: dict[DocumentKind, type[BaseModel]] = {
    "schedule": ScheduleExtraction,
    "syllabus": SyllabusExtraction,
    "academic_calendar": CalendarExtraction,
}

INSTRUCTIONS: dict[DocumentKind, str] = {
    "schedule": (
        "This is a university student's weekly class schedule. List every course with each weekly meeting. "
        "One meeting is one continuous block on one day; if a course meets twice in a day, list two sessions. "
        "Turkish day names: Pazartesi=1, Salı=2, Çarşamba=3, Perşembe=4, Cuma=5, Cumartesi=6, Pazar=7. "
        "If a table shows hourly slots, merge adjacent slots of the same course into one session."
    ),
    "syllabus": (
        "This is a course syllabus. Extract the course details, how the final grade is computed "
        "(each part with its percent weight), exam dates, assignment due dates and the attendance rule. "
        "Map each grade part to the closest kind; use 'other' when nothing fits."
    ),
    "academic_calendar": (
        "This is a university academic calendar. Find the current or upcoming semester's first and last day, "
        "and every holiday, break and exam week inside it. Use 'holiday' for public or religious holidays, "
        "'break' for semester or spring breaks, and 'exam_week' for midterm or final exam periods."
    ),
}

COMMON_RULES = (
    "Only report what the document actually says; leave a field empty rather than guessing. "
    "Write dates as YYYY-MM-DD and times as 24-hour HH:MM. If the year is missing, assume the academic year "
    "around today's date ({today}). Put anything ambiguous in notes, in one or two short sentences of English."
)


class ExtractionError(Exception):
    """The document could not be read; the message is safe to show to the user."""


class Usage(BaseModel):
    model: str
    input_tokens: int
    output_tokens: int
    cost_usd: float


def cost_usd(model: str, input_tokens: int, output_tokens: int) -> float:
    input_price, output_price = PRICES.get(model, PRICES[EXTRACTION_MODEL])
    return (input_tokens * input_price + output_tokens * output_price) / 1_000_000


def document_block(data: bytes, media_type: str) -> dict:
    encoded = base64.standard_b64encode(data).decode("ascii")
    if media_type == PDF_TYPE:
        return {"type": "document", "source": {"type": "base64", "media_type": PDF_TYPE, "data": encoded}}
    return {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": encoded}}


async def extract(
    client: anthropic.AsyncAnthropic,
    kind: DocumentKind,
    data: bytes,
    media_type: str,
    today: date,
) -> tuple[BaseModel, Usage]:
    if media_type not in SUPPORTED_TYPES:
        raise ExtractionError("Upload a photo (JPEG, PNG, WebP) or a PDF.")

    try:
        response = await client.beta.messages.parse(
            model=EXTRACTION_MODEL,
            max_tokens=16000,
            # On a policy decline, the API re-runs the request on a fallback model it picks.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            messages=[
                {
                    "role": "user",
                    "content": [
                        document_block(data, media_type),
                        {
                            "type": "text",
                            "text": f"{INSTRUCTIONS[kind]}\n\n{COMMON_RULES.format(today=today.isoformat())}",
                        },
                    ],
                }
            ],
            output_format=RESULT_TYPES[kind],
        )
    except anthropic.BadRequestError as error:
        raise ExtractionError("This file could not be read. Try a clearer photo or a PDF.") from error
    except anthropic.RateLimitError as error:
        raise ExtractionError("The assistant is busy right now. Try again in a minute.") from error
    except anthropic.APIConnectionError as error:
        raise ExtractionError("Could not reach the assistant. Check your connection and try again.") from error

    if response.stop_reason == "refusal":
        raise ExtractionError("The assistant declined to read this file.")
    if response.stop_reason == "max_tokens" or response.parsed_output is None:
        raise ExtractionError("This document is too long to read in one go. Try uploading one page.")

    usage = Usage(
        model=response.model,
        input_tokens=response.usage.input_tokens,
        output_tokens=response.usage.output_tokens,
        cost_usd=cost_usd(response.model, response.usage.input_tokens, response.usage.output_tokens),
    )
    return response.parsed_output, usage
