import io

import pytest

from app.documents import DOCX, PPTX, Page, UnsupportedFileError, chunk_pages, extract_pages


def test_chunks_stay_on_one_page_and_respect_the_size_limit():
    long_text = " ".join(f"word{i}" for i in range(600))
    chunks = chunk_pages([Page(1, "Short first page."), Page(2, long_text)], max_chars=300, overlap=50)

    assert chunks[0].page == 1 and chunks[0].content == "Short first page."
    assert all(len(chunk.content) <= 300 for chunk in chunks)
    assert {chunk.page for chunk in chunks[1:]} == {2}
    assert [chunk.index for chunk in chunks] == list(range(len(chunks)))
    # Consecutive passages overlap so a sentence cut at the boundary is still findable.
    assert chunks[1].content.split()[-1] in chunks[2].content


def test_empty_pages_produce_no_chunks():
    assert chunk_pages([Page(1, "   \n\n  "), Page(2, "")]) == []


def test_reads_plain_text():
    assert extract_pages("Merhaba dünya".encode(), "text/plain") == [Page(None, "Merhaba dünya")]


def test_reads_slides_with_numbers():
    from pptx import Presentation

    deck = Presentation()
    for title in ["Limits", "Derivatives"]:
        slide = deck.slides.add_slide(deck.slide_layouts[1])
        slide.shapes.title.text = title
    buffer = io.BytesIO()
    deck.save(buffer)

    pages = extract_pages(buffer.getvalue(), PPTX)
    assert [(page.number, page.text.splitlines()[0]) for page in pages] == [(1, "Limits"), (2, "Derivatives")]


def test_reads_word_documents():
    from docx import Document

    document = Document()
    document.add_paragraph("Syllabus")
    document.add_paragraph("Midterm 30%")
    buffer = io.BytesIO()
    document.save(buffer)

    assert extract_pages(buffer.getvalue(), DOCX) == [Page(None, "Syllabus\nMidterm 30%")]


def test_rejects_unknown_types():
    with pytest.raises(UnsupportedFileError):
        extract_pages(b"\x00", "application/zip")
