from fastapi import FastAPI

from app.config import settings

app = FastAPI(title="UniPilot API", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "environment": settings.environment}
