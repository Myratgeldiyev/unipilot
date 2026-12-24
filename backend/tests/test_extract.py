from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app import main
from app.auth import CurrentUser, current_user
from app.extraction import EXTRACTION_MODEL, ScheduleExtraction, cost_usd

SCHEDULE = ScheduleExtraction.model_validate(
    {
        "courses": [
            {
                "name": "Calculus I",
                "code": "MATH 101",
                "instructor": None,
                "credits": 4,
                "sessions": [{"weekday": 1, "start_time": "09:00", "end_time": "10:50", "room": "B204", "label": None}],
            }
        ],
        "notes": None,
    }
)


class FakeMessages:
    def __init__(self, response):
        self.response = response
        self.calls = []

    async def parse(self, **kwargs):
        self.calls.append(kwargs)
        return self.response


def fake_client(stop_reason="end_turn", parsed=SCHEDULE):
    response = SimpleNamespace(
        stop_reason=stop_reason,
        parsed_output=parsed,
        model=EXTRACTION_MODEL,
        usage=SimpleNamespace(input_tokens=1200, output_tokens=300),
    )
    return SimpleNamespace(beta=SimpleNamespace(messages=FakeMessages(response)))


@pytest.fixture
def client(monkeypatch):
    recorded = []

    async def fake_record_usage(user, feature, usage):
        recorded.append((user.id, feature, usage))

    monkeypatch.setattr(main, "record_usage", fake_record_usage)
    main.app.dependency_overrides[current_user] = lambda: CurrentUser(id="user-1", access_token="token")
    anthropic = fake_client()
    main.app.dependency_overrides[main.anthropic_client] = lambda: anthropic
    test_client = TestClient(main.app)
    test_client.anthropic = anthropic
    test_client.recorded = recorded
    yield test_client
    main.app.dependency_overrides.clear()


def upload(client, kind="schedule", content=b"%PDF-1.7 fake", media_type="application/pdf"):
    return client.post(f"/extract/{kind}", files={"file": ("doc", content, media_type)})


def test_requires_sign_in():
    main.app.dependency_overrides.clear()
    response = TestClient(main.app).post("/extract/schedule", files={"file": ("a.pdf", b"x", "application/pdf")})
    assert response.status_code == 401


def test_extracts_schedule_and_records_usage(client):
    response = upload(client)

    assert response.status_code == 200
    body = response.json()
    assert body["kind"] == "schedule"
    assert body["data"]["courses"][0]["sessions"][0]["weekday"] == 1

    call = client.anthropic.beta.messages.calls[0]
    assert call["model"] == EXTRACTION_MODEL
    assert call["output_format"] is ScheduleExtraction
    assert call["fallbacks"] == "default"
    content = call["messages"][0]["content"]
    assert content[0]["type"] == "document"
    assert content[0]["source"]["media_type"] == "application/pdf"

    user_id, feature, usage = client.recorded[0]
    assert (user_id, feature) == ("user-1", "extract_schedule")
    assert usage.cost_usd == pytest.approx(cost_usd(EXTRACTION_MODEL, 1200, 300))


def test_sends_images_as_image_blocks(client):
    upload(client, media_type="image/jpeg", content=b"\xff\xd8 fake jpeg")
    block = client.anthropic.beta.messages.calls[0]["messages"][0]["content"][0]
    assert block["type"] == "image"
    assert block["source"]["media_type"] == "image/jpeg"


def test_rejects_unsupported_files(client):
    response = upload(client, media_type="text/plain", content=b"hello")
    assert response.status_code == 422
    assert "photo" in response.json()["detail"]
    assert client.anthropic.beta.messages.calls == []


def test_rejects_empty_and_oversized_files(client, monkeypatch):
    assert upload(client, content=b"").status_code == 422
    monkeypatch.setattr(main, "MAX_UPLOAD_BYTES", 10)
    assert upload(client, content=b"x" * 11).status_code == 413


def test_unknown_document_kind_is_rejected(client):
    assert upload(client, kind="recipe").status_code == 422


def test_refusal_becomes_friendly_error(client):
    main.app.dependency_overrides[main.anthropic_client] = lambda: fake_client(stop_reason="refusal", parsed=None)
    response = upload(client)
    assert response.status_code == 422
    assert "declined" in response.json()["detail"]


def test_cost_uses_model_prices():
    assert cost_usd("claude-sonnet-5-5", 1_000_000, 1_000_000) == pytest.approx(12.0)
    assert cost_usd("claude-haiku-5-5", 1_000_000, 0) == pytest.approx(0.10)
