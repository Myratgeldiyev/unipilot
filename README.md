# UniPilot

An AI-powered university assistant: schedule, attendance, exams, grades and course files, with a Claude-based assistant on top.

- Product spec: [docs/SPEC.md](docs/SPEC.md)
- Phase plan: [docs/PLAN.md](docs/PLAN.md)
- Decisions log: [docs/DECISIONS.md](docs/DECISIONS.md)

Monorepo: `mobile/` (Expo, React Native) · `backend/` (FastAPI) · `docs/`

## Running locally

```sh
# Backend (needs ANTHROPIC_API_KEY in backend/.env for document reading)
cd backend && python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000

# Mobile (set EXPO_PUBLIC_API_URL in mobile/.env to http://<your Mac's LAN IP>:8000)
cd mobile && npm install && npx expo start
```

Tests: `cd backend && .venv/bin/pytest` · `cd mobile && npx jest`
