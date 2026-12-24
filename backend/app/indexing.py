"""Index an uploaded course file: read its text, store searchable passages, suggest a course."""

import anthropic
from pydantic import BaseModel

from app.documents import IMAGE_TYPES, Page, UnsupportedFileError, chunk_pages, extract_pages
from app.extraction import Usage, cost_usd, document_block
from app.supabase_user import UserSupabase

# Transcribing a photo and picking a course are simple tasks: the cheap model is enough.
SIMPLE_MODEL = "claude-haiku-5-5"

SUGGESTION_TEXT_CHARS = 3000


class IndexingError(Exception):
    """Safe to show to the user."""


class Transcript(BaseModel):
    text: str


class CourseSuggestion(BaseModel):
    course_id: str | None


def _usage(response) -> Usage:
    return Usage(
        model=response.model,
        input_tokens=response.usage.input_tokens,
        output_tokens=response.usage.output_tokens,
        cost_usd=cost_usd(response.model, response.usage.input_tokens, response.usage.output_tokens),
    )


async def transcribe_image(client: anthropic.AsyncAnthropic, data: bytes, mime_type: str) -> tuple[str, Usage]:
    response = await client.messages.parse(
        model=SIMPLE_MODEL,
        max_tokens=8000,
        messages=[
            {
                "role": "user",
                "content": [
                    document_block(data, mime_type),
                    {
                        "type": "text",
                        "text": "Transcribe all text in this photo of course material (slides, notes or a page) "
                        "in reading order. Describe diagrams or formulas briefly in brackets. Keep the original language.",
                    },
                ],
            }
        ],
        output_format=Transcript,
    )
    if response.stop_reason == "refusal" or response.parsed_output is None:
        raise IndexingError("The text in this photo could not be read.")
    return response.parsed_output.text, _usage(response)


async def suggest_course(
    client: anthropic.AsyncAnthropic, file_name: str, text: str, courses: list[dict]
) -> tuple[str | None, Usage]:
    listing = "\n".join(f"- id={c['id']}: {c['name']}" + (f" ({c['code']})" if c.get("code") else "") for c in courses)
    response = await client.messages.parse(
        model=SIMPLE_MODEL,
        max_tokens=1000,
        messages=[
            {
                "role": "user",
                "content": f"A student uploaded the file \"{file_name}\". Which of their courses is it for?\n\n"
                f"Courses:\n{listing}\n\nStart of the file:\n{text[:SUGGESTION_TEXT_CHARS]}\n\n"
                "Answer with that course's id, or null if it is unclear.",
            }
        ],
        output_format=CourseSuggestion,
    )
    suggestion = response.parsed_output.course_id if response.parsed_output else None
    valid_ids = {c["id"] for c in courses}
    return (suggestion if suggestion in valid_ids else None), _usage(response)


async def index_file(
    file_id: str, supabase: UserSupabase, client: anthropic.AsyncAnthropic
) -> tuple[dict, list[tuple[str, Usage]]]:
    """Returns the result for the app and the AI calls made (feature, usage) for spend tracking."""
    file = await supabase.get_file(file_id)
    if file is None:
        raise LookupError(file_id)

    usages: list[tuple[str, Usage]] = []
    await supabase.update_file(file_id, {"status": "indexing", "error": None})
    try:
        data = await supabase.download(file["storage_path"])
        if file["mime_type"] in IMAGE_TYPES:
            text, usage = await transcribe_image(client, data, file["mime_type"])
            usages.append(("transcribe_image", usage))
            pages = [Page(1, text)]
        else:
            pages = extract_pages(data, file["mime_type"])

        chunks = chunk_pages(pages)
        await supabase.replace_chunks(
            file_id,
            [{"file_id": file_id, "chunk_index": c.index, "page": c.page, "content": c.content} for c in chunks],
        )

        suggested = None
        if file["course_id"] is None and chunks:
            courses = await supabase.list_courses()
            if courses:
                suggested, usage = await suggest_course(client, file["name"], " ".join(c.content for c in chunks), courses)
                usages.append(("suggest_course", usage))

        page_count = len(pages) if pages and pages[0].number is not None else None
        await supabase.update_file(file_id, {"status": "indexed", "page_count": page_count, "error": None})
        return {"status": "indexed", "page_count": page_count, "chunks": len(chunks), "suggested_course_id": suggested}, usages
    except UnsupportedFileError:
        message = "This file type can't be searched yet. It is saved and can still be opened."
    except IndexingError as error:
        message = str(error)
    except (anthropic.APIError, OSError, ValueError):
        message = "This file could not be read."

    await supabase.update_file(file_id, {"status": "failed", "error": message})
    raise IndexingError(message)
