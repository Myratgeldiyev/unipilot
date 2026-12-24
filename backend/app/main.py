import logging
from datetime import UTC, date, datetime
from functools import lru_cache
from typing import Annotated, Literal

import anthropic
import httpx
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status
from pydantic import BaseModel, Field

from app.assistant import ChatError, cancel_action, confirm_action, run_chat, undo_action
from app.auth import CurrentUser, current_user
from app.coach import CoachError, daily_brief
from app.config import settings
from app.extraction import DocumentKind, ExtractionError, Usage, extract
from app.indexing import IndexingError, index_file
from app.study_plan import PlanError, make_study_plan
from app.supabase_user import SupabaseError, UserSupabase

logger = logging.getLogger(__name__)

MAX_UPLOAD_BYTES = 20 * 1024 * 1024

app = FastAPI(title="UniPilot API", version="0.1.0")


@lru_cache
def anthropic_client() -> anthropic.AsyncAnthropic:
    return anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key or None)


async def record_usage(user: CurrentUser, feature: str, usage: Usage) -> None:
    """Log a Claude call for the spend tracker. Uses the user's token, so RLS applies."""
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            await client.post(
                f"{settings.supabase_url}/rest/v1/ai_usage",
                headers={
                    "apikey": settings.supabase_publishable_key,
                    "Authorization": f"Bearer {user.access_token}",
                    "Prefer": "return=minimal",
                },
                json={
                    "feature": feature,
                    "model": usage.model,
                    "input_tokens": usage.input_tokens,
                    "output_tokens": usage.output_tokens,
                    "cost_usd": round(usage.cost_usd, 6),
                },
            )
    except httpx.HTTPError:
        # Spend tracking must never fail the user's request.
        logger.warning("Could not record AI usage", exc_info=True)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "environment": settings.environment}


@app.post("/extract/{kind}")
async def extract_document(
    kind: DocumentKind,
    file: Annotated[UploadFile, File()],
    user: Annotated[CurrentUser, Depends(current_user)],
    client: Annotated[anthropic.AsyncAnthropic, Depends(anthropic_client)],
) -> dict:
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Files must be 20 MB or smaller.")
    if not data:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "The file is empty.")

    try:
        result, usage = await extract(client, kind, data, file.content_type or "", date.today())
    except ExtractionError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error

    await record_usage(user, f"extract_{kind}", usage)
    return {"kind": kind, "data": result.model_dump()}


def user_supabase(user: Annotated[CurrentUser, Depends(current_user)]) -> UserSupabase:
    return UserSupabase(user.access_token)


@app.post("/files/{file_id}/index")
async def index_course_file(
    file_id: str,
    user: Annotated[CurrentUser, Depends(current_user)],
    supabase: Annotated[UserSupabase, Depends(user_supabase)],
    client: Annotated[anthropic.AsyncAnthropic, Depends(anthropic_client)],
) -> dict:
    """Read an uploaded file's text so the assistant can search it, and suggest a course for unsorted files."""
    try:
        result, usages = await index_file(file_id, supabase, client)
    except LookupError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "File not found.") from error
    except IndexingError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
    except SupabaseError as error:
        logger.warning("Supabase call failed while indexing %s: %s", file_id, error)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not reach your files. Try again.") from error

    for feature, usage in usages:
        await record_usage(user, feature, usage)
    return result


class ChatRequest(BaseModel):
    message: str = Field(max_length=4000)
    conversation_id: str | None = None


@app.post("/chat")
async def chat(
    body: ChatRequest,
    user: Annotated[CurrentUser, Depends(current_user)],
    supabase: Annotated[UserSupabase, Depends(user_supabase)],
    client: Annotated[anthropic.AsyncAnthropic, Depends(anthropic_client)],
) -> dict:
    try:
        result, usage = await run_chat(client, supabase, body.conversation_id, body.message, date.today())
    except ChatError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
    except SupabaseError as error:
        logger.warning("Supabase call failed during chat: %s", error)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not reach your data. Try again.") from error
    await record_usage(user, "chat", usage)
    return result


ACTION_HANDLERS = {"confirm": confirm_action, "cancel": cancel_action, "undo": undo_action}


@app.post("/chat/actions/{action_id}/{verb}")
async def resolve_action(
    action_id: str,
    verb: Literal["confirm", "cancel", "undo"],
    supabase: Annotated[UserSupabase, Depends(user_supabase)],
) -> dict:
    """Confirm or cancel a change the assistant proposed, or undo one it made."""
    try:
        return await ACTION_HANDLERS[verb](supabase, action_id)
    except LookupError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Action not found.") from error
    except ChatError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error
    except SupabaseError as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not reach your data. Try again.") from error


@app.post("/study-plan/{assessment_id}")
async def study_plan(
    assessment_id: str,
    user: Annotated[CurrentUser, Depends(current_user)],
    supabase: Annotated[UserSupabase, Depends(user_supabase)],
    client: Annotated[anthropic.AsyncAnthropic, Depends(anthropic_client)],
) -> dict:
    """Draft study sessions for an exam. Nothing is saved until the student accepts the plan."""
    try:
        plan, usage = await make_study_plan(client, supabase, assessment_id, datetime.now(UTC))
    except LookupError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Exam not found.") from error
    except PlanError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
    except SupabaseError as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not reach your data. Try again.") from error
    await record_usage(user, "study_plan", usage)
    return plan


@app.post("/coach/brief")
async def coach_brief(
    user: Annotated[CurrentUser, Depends(current_user)],
    supabase: Annotated[UserSupabase, Depends(user_supabase)],
    client: Annotated[anthropic.AsyncAnthropic, Depends(anthropic_client)],
) -> dict:
    """Today's coach note. The app caches it for the day."""
    try:
        brief, usage = await daily_brief(client, supabase, date.today())
    except CoachError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
    except SupabaseError as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not reach your data. Try again.") from error
    await record_usage(user, "coach_brief", usage)
    return brief
