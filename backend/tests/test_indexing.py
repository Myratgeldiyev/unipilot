from types import SimpleNamespace

import pytest

from app.indexing import CourseSuggestion, IndexingError, Transcript, index_file


class FakeSupabase:
    def __init__(self, file, data=b"", courses=()):
        self.file = file
        self.data = data
        self.courses = list(courses)
        self.updates = []
        self.chunks = None

    async def get_file(self, file_id):
        return self.file

    async def download(self, path):
        return self.data

    async def list_courses(self):
        return self.courses

    async def update_file(self, file_id, values):
        self.updates.append(values)

    async def replace_chunks(self, file_id, chunks):
        self.chunks = chunks


class FakeClient:
    """Answers parse() calls in order with the given parsed outputs."""

    def __init__(self, *outputs):
        self.outputs = list(outputs)
        self.calls = []
        self.messages = self

    async def parse(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(
            stop_reason="end_turn",
            parsed_output=self.outputs.pop(0),
            model=kwargs["model"],
            usage=SimpleNamespace(input_tokens=100, output_tokens=20),
        )


def file_row(**overrides):
    return {"id": "f1", "name": "week1.txt", "mime_type": "text/plain", "storage_path": "u/f1", "course_id": None, **overrides}


@pytest.mark.asyncio
async def test_indexes_text_and_suggests_a_course():
    supabase = FakeSupabase(file_row(), b"Limits and continuity. Epsilon delta.", [{"id": "calc", "name": "Calculus I", "code": None}])
    client = FakeClient(CourseSuggestion(course_id="calc"))

    result, usages = await index_file("f1", supabase, client)

    assert result == {"status": "indexed", "page_count": None, "chunks": 1, "suggested_course_id": "calc"}
    assert supabase.chunks[0]["content"].startswith("Limits")
    assert supabase.updates[0]["status"] == "indexing" and supabase.updates[-1]["status"] == "indexed"
    assert [feature for feature, _ in usages] == ["suggest_course"]


@pytest.mark.asyncio
async def test_ignores_a_suggested_id_that_is_not_one_of_the_courses():
    supabase = FakeSupabase(file_row(), b"Some notes", [{"id": "calc", "name": "Calculus I", "code": None}])
    result, _ = await index_file("f1", supabase, FakeClient(CourseSuggestion(course_id="made-up")))
    assert result["suggested_course_id"] is None


@pytest.mark.asyncio
async def test_skips_the_suggestion_for_files_already_in_a_course():
    supabase = FakeSupabase(file_row(course_id="calc"), b"Notes")
    client = FakeClient()
    result, usages = await index_file("f1", supabase, client)
    assert result["suggested_course_id"] is None and usages == [] and client.calls == []


@pytest.mark.asyncio
async def test_transcribes_photos_with_the_simple_model():
    supabase = FakeSupabase(file_row(mime_type="image/jpeg", course_id="calc"), b"\xff\xd8")
    client = FakeClient(Transcript(text="Derivative of x² is 2x"))

    result, usages = await index_file("f1", supabase, client)

    assert client.calls[0]["model"] == "claude-haiku-5-5"
    assert client.calls[0]["messages"][0]["content"][0]["type"] == "image"
    assert result["page_count"] == 1
    assert supabase.chunks[0] == {"file_id": "f1", "chunk_index": 0, "page": 1, "content": "Derivative of x² is 2x"}
    assert usages[0][0] == "transcribe_image"


@pytest.mark.asyncio
async def test_marks_unsupported_files_as_failed():
    supabase = FakeSupabase(file_row(mime_type="application/zip"), b"PK")
    with pytest.raises(IndexingError, match="can't be searched"):
        await index_file("f1", supabase, FakeClient())
    assert supabase.updates[-1]["status"] == "failed"


@pytest.mark.asyncio
async def test_missing_file_raises_lookup_error():
    with pytest.raises(LookupError):
        await index_file("nope", FakeSupabase(None), FakeClient())
