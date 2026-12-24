"""In-memory stand-ins for Supabase (PostgREST filters used by the app) and the Claude client."""

import itertools
from types import SimpleNamespace

_ids = itertools.count(1)


class FakeSupabase:
    def __init__(self, tables=None, rpc_results=None):
        self.tables = {name: [dict(row) for row in rows] for name, rows in (tables or {}).items()}
        self.rpc_results = rpc_results or {}
        self.rpc_calls = []

    def _rows(self, table):
        return self.tables.setdefault(table, [])

    @staticmethod
    def _matches(row, key, condition):
        if condition == "is.null":
            return row.get(key) is None
        if condition.startswith("eq."):
            return str(row.get(key)) == condition[3:]
        if condition.startswith("in.("):
            values = [v for v in condition[4:-1].split(",") if v]
            return str(row.get(key)) in values
        return True

    async def select(self, table, params):
        rows = [
            dict(row)
            for row in self._rows(table)
            if all(self._matches(row, key, value) for key, value in params.items()
                   if key not in {"select", "order", "limit", "or"})
        ]
        if str(params.get("order", "")).endswith(".desc"):
            rows.reverse()
        if "limit" in params:
            rows = rows[: int(params["limit"])]
        return rows

    async def insert(self, table, row):
        stored = {"id": f"{table}-{next(_ids)}", **row}
        self._rows(table).append(stored)
        return dict(stored)

    async def update(self, table, record_id, values):
        for row in self._rows(table):
            if row["id"] == record_id:
                row.update(values)
                return dict(row)
        return None

    async def delete(self, table, record_id):
        self.tables[table] = [row for row in self._rows(table) if row["id"] != record_id]

    async def rpc(self, function, args):
        self.rpc_calls.append((function, args))
        return self.rpc_results.get(function, [])

    def get(self, table, record_id):
        return next((row for row in self._rows(table) if row["id"] == record_id), None)


def text_block(text):
    return SimpleNamespace(type="text", text=text)


def tool_use_block(block_id, name, arguments):
    return SimpleNamespace(type="tool_use", id=block_id, name=name, input=arguments)


class FakeClaude:
    """Replays scripted responses to messages.create()."""

    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls = []
        self.messages = self

    async def create(self, **kwargs):
        # Copy the message list: the loop keeps appending to the same list object.
        self.calls.append({**kwargs, "messages": list(kwargs["messages"])})
        content, stop_reason = self.responses.pop(0)
        return SimpleNamespace(
            content=content,
            stop_reason=stop_reason,
            model=kwargs["model"],
            usage=SimpleNamespace(input_tokens=500, output_tokens=50),
        )
