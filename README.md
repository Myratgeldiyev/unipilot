# UniPilot

An AI-powered university assistant: schedule, attendance, exams, grades and course files, with a Claude-based assistant on top.

- Product spec: [docs/SPEC.md](docs/SPEC.md)
- Phase plan: [docs/PLAN.md](docs/PLAN.md)
- Decisions log: [docs/DECISIONS.md](docs/DECISIONS.md)
- Morning handoff (TR): [docs/MORNING.md](docs/MORNING.md)

## Features

- **Schedule** — semester, courses, weekly class times, holidays; Today and a weekly Calendar
- **Attendance** — end-of-class check-ins (notification buttons or Today), per-course absence limits with warnings
- **Grades** — weighted grade parts from a template, homework and exam items, letter scales per course, projected GPA, "what you need"
- **Files** — slides, PDFs, photos per course; full-text search; AI course suggestion for unsorted uploads
- **AI document reader** — import a schedule, syllabus or academic calendar from a photo or PDF, review, save
- **Assistant** — chat over your data with tools: adds things directly (with Undo), proposes edits/deletes (Confirm), cites your files, remembers you
- **Study plans** — exam prep sessions around your classes, placed on the calendar
- **Coach** — morning summary, exam and deadline reminders with quiet hours, a daily priorities note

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
