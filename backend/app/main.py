import logging
from datetime import date
from functools import lru_cache
from typing import Annotated

import anthropic
import httpx
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status

from app.auth import CurrentUser, current_user
from app.config import settings
from app.extraction import DocumentKind, ExtractionError, Usage, extract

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
