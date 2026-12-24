from dataclasses import dataclass

import httpx
from fastapi import Header, HTTPException, status

from app.config import settings


@dataclass(frozen=True)
class CurrentUser:
    id: str
    access_token: str


async def current_user(authorization: str = Header(default="")) -> CurrentUser:
    """Resolve the Supabase user behind the mobile app's access token.

    Asking Supabase Auth to validate the token keeps this correct across key rotations
    and works with both legacy and asymmetric JWT signing keys.
    """
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in to use this feature.")

    async with httpx.AsyncClient(timeout=10) as client:
        response = await client.get(
            f"{settings.supabase_url}/auth/v1/user",
            headers={"apikey": settings.supabase_publishable_key, "Authorization": f"Bearer {token}"},
        )
    if response.status_code != 200:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Your session expired. Sign in again.")
    return CurrentUser(id=response.json()["id"], access_token=token)
