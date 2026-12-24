"""Supabase calls made on behalf of the signed-in user, with their own token, so RLS applies."""

import httpx

from app.config import settings

BUCKET = "course-files"


class SupabaseError(Exception):
    pass


class UserSupabase:
    def __init__(self, access_token: str):
        self._headers = {
            "apikey": settings.supabase_publishable_key,
            "Authorization": f"Bearer {access_token}",
        }

    async def _request(self, method: str, path: str, **kwargs) -> httpx.Response:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.request(
                method, f"{settings.supabase_url}{path}", headers={**self._headers, **kwargs.pop("headers", {})}, **kwargs
            )
        if response.status_code >= 400:
            raise SupabaseError(f"{method} {path} failed with {response.status_code}")
        return response

    async def get_file(self, file_id: str) -> dict | None:
        response = await self._request("GET", "/rest/v1/course_files", params={"id": f"eq.{file_id}", "select": "*"})
        rows = response.json()
        return rows[0] if rows else None

    async def download(self, storage_path: str) -> bytes:
        response = await self._request("GET", f"/storage/v1/object/authenticated/{BUCKET}/{storage_path}")
        return response.content

    async def list_courses(self) -> list[dict]:
        response = await self._request(
            "GET",
            "/rest/v1/courses",
            params={"select": "id,name,code,semester_id,semesters!inner(archived_at)", "semesters.archived_at": "is.null"},
        )
        return response.json()

    async def update_file(self, file_id: str, values: dict) -> None:
        await self._request(
            "PATCH", "/rest/v1/course_files", params={"id": f"eq.{file_id}"}, json=values, headers={"Prefer": "return=minimal"}
        )

    async def replace_chunks(self, file_id: str, chunks: list[dict]) -> None:
        await self._request("DELETE", "/rest/v1/file_chunks", params={"file_id": f"eq.{file_id}"})
        # Insert in batches to keep request bodies small.
        for start in range(0, len(chunks), 200):
            await self._request(
                "POST", "/rest/v1/file_chunks", json=chunks[start : start + 200], headers={"Prefer": "return=minimal"}
            )

    # ---- Generic table access for the assistant's tools ----

    async def select(self, table: str, params: dict) -> list[dict]:
        response = await self._request("GET", f"/rest/v1/{table}", params=params)
        return response.json()

    async def insert(self, table: str, row: dict) -> dict:
        response = await self._request(
            "POST", f"/rest/v1/{table}", json=row, headers={"Prefer": "return=representation"}
        )
        return response.json()[0]

    async def update(self, table: str, record_id: str, values: dict) -> dict | None:
        response = await self._request(
            "PATCH",
            f"/rest/v1/{table}",
            params={"id": f"eq.{record_id}"},
            json=values,
            headers={"Prefer": "return=representation"},
        )
        rows = response.json()
        return rows[0] if rows else None

    async def delete(self, table: str, record_id: str) -> None:
        await self._request("DELETE", f"/rest/v1/{table}", params={"id": f"eq.{record_id}"})

    async def rpc(self, function: str, args: dict) -> list[dict]:
        response = await self._request("POST", f"/rest/v1/rpc/{function}", json=args)
        return response.json()
