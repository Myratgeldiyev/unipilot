# UniPilot — Phase Plan

Each phase ends with tests passing, an iPhone demo, user approval, and a commit.

| # | Phase | Delivers |
|---|---|---|
| 0 | Foundation | Monorepo, Expo app (TypeScript), FastAPI skeleton, Supabase project + schema migrations, CI, env/secrets |
| 1 | Shell & auth | Email/password auth, iOS-style design system, dark/light theme, 5-tab navigation with empty screens |
| 2 | Semester & schedule | Semester, courses, weekly sessions (manual entry), Today + Calendar views, offline cache |
| 3 | Document reader | First Railway deploy of the backend. Upload schedule / syllabus / academic calendar → Claude extraction → review & confirm screens; holidays, credits, grade weights |
| 4 | Attendance | End-of-class notifications, Yes/No logging, per-course counters, 3/4/5 warnings, holiday skip |
| 5 | Grades | Components from template, homework items, exams, manual scores, letter scale, semester GPA, "what do I need" calculator |
| 6 | Files | Upload + camera + share sheet, AI course suggestion, text extraction, embeddings in pgvector |
| 7 | Chat assistant | Tool-using agent over user data, create/undo + confirm on update/delete, chat history, personal memory |
| 8 | Study buddy | Cited answers from files, exam prep plan written to calendar |
| 9 | Proactive coach | Scheduled morning summary, critical alerts, quiet hours |
| 10 | Polish & release | Model routing + cost tracking, error states, performance, TestFlight build |

## Notes

- Expo Go is enough for phases 0–5. The share sheet (phase 6) and reliable push notifications (phase 9) need an
  Expo **development build**. Installing that on an iPhone, and TestFlight, requires an Apple Developer account ($99/year).
- Secrets (Anthropic key, Supabase service key) live only on the backend, never in the mobile app.
