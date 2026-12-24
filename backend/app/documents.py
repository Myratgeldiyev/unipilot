"""Pull text out of course files and split it into passages the assistant can search and cite."""

import io
import re
from dataclasses import dataclass

PDF = "application/pdf"
PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
TEXT_TYPES = {"text/plain", "text/markdown"}
IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}

CHUNK_CHARS = 1200
CHUNK_OVERLAP = 150


@dataclass(frozen=True)
class Page:
    """One page of a PDF, one slide of a deck, or the whole text of a document without pages."""

    number: int | None
    text: str


@dataclass(frozen=True)
class Chunk:
    index: int
    page: int | None
    content: str


class UnsupportedFileError(Exception):
    pass


def extract_pages(data: bytes, mime_type: str) -> list[Page]:
    """Text of a non-image file. Images are transcribed by the AI instead."""
    if mime_type == PDF:
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        return [Page(number, page.extract_text() or "") for number, page in enumerate(reader.pages, start=1)]

    if mime_type == PPTX:
        from pptx import Presentation

        slides = []
        for number, slide in enumerate(Presentation(io.BytesIO(data)).slides, start=1):
            texts = [shape.text_frame.text for shape in slide.shapes if shape.has_text_frame]
            if slide.has_notes_slide and slide.notes_slide.notes_text_frame is not None:
                texts.append(slide.notes_slide.notes_text_frame.text)
            slides.append(Page(number, "\n".join(texts)))
        return slides

    if mime_type == DOCX:
        from docx import Document

        paragraphs = [paragraph.text for paragraph in Document(io.BytesIO(data)).paragraphs]
        return [Page(None, "\n".join(paragraphs))]

    if mime_type in TEXT_TYPES:
        return [Page(None, data.decode("utf-8", errors="replace"))]

    raise UnsupportedFileError(mime_type)


def _clean(text: str) -> str:
    text = re.sub(r"[ \t]+", " ", text)
    return re.sub(r"\n\s*\n+", "\n\n", text).strip()


def chunk_pages(pages: list[Page], max_chars: int = CHUNK_CHARS, overlap: int = CHUNK_OVERLAP) -> list[Chunk]:
    """Split each page into passages of at most `max_chars`, breaking on whitespace.

    Passages never span two pages, so every citation points at one page or slide.
    """
    chunks: list[Chunk] = []
    for page in pages:
        text = _clean(page.text)
        start = 0
        while start < len(text):
            end = min(start + max_chars, len(text))
            if end < len(text):
                # Prefer to cut at the last whitespace inside the window.
                cut = text.rfind(" ", start + max_chars // 2, end)
                end = cut if cut > start else end
            content = text[start:end].strip()
            if content:
                chunks.append(Chunk(len(chunks), page.number, content))
            if end >= len(text):
                break
            start = max(end - overlap, start + 1)
    return chunks
