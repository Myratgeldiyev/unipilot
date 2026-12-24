# UniPilot — Product Spec

A personal AI-powered university assistant. One student first; architecture must allow opening to other students later.

## Platform & stack

| Area | Decision |
|---|---|
| Mobile | React Native (Expo), iOS + Android, single iOS-style design on both |
| Primary test device | iPhone |
| Backend | Python, FastAPI, hosted on Railway |
| Data | Supabase: Postgres, Storage (files), pgvector (retrieval) |
| Offline | Local cache on device, syncs with cloud |
| Auth | Email + password (Supabase Auth) |
| LLM | Claude (Anthropic). Haiku for simple tasks, Sonnet for hard ones. Prompt caching. |
| AI budget | ~$5–15/month, in-app spend tracking |
| UI language | English only |
| Theme | Dark + light mode |
| Repo | Monorepo: `mobile/`, `backend/`, `docs/` — **public** GitHub repo, so secrets never committed |

## Navigation

Bottom tabs: **Today · Courses · AI · Calendar · Profile**

- **Today** — coach card, today's classes, upcoming deadlines and exams
- **Courses** — per course: schedule, attendance, grade components, homework, files
- **AI** — chat with history
- **Calendar** — weekly schedule, exams, deadlines, holidays
- **Profile** — settings, absence limit default, grade template, letter scale, AI memory, AI spend

## Semester

- Only the current semester is tracked. Past semesters are archived (read-only), no cumulative GPA.
- Semester start/end, holidays and exam weeks come from the academic calendar PDF (AI-extracted, user confirms).

## Schedule

- Upload a photo/PDF of the schedule → AI extracts course, day, start/end time, room, instructor → user reviews and confirms.
- Manual entry is always available.
- Weekly recurring sessions, skipped on holidays.

## Attendance

- When a class session ends, a notification asks "Did you attend?" (Yes / No).
- Counted per **session** (one class meeting = one session, regardless of hours).
- Per-course counter. Default limit **5 absences** = barred from the final. Limit editable per course.
- Warnings: 3 absences → yellow, 4 → red, 5 → barred.
- No prompts on holidays.

## Grades

- Each course has weighted **grade components**. New courses get the user's template:
  Midterm 15% · Homework 15% · Attendance 10% · Class performance 10% · Final 50%.
  AI adjusts from the syllabus; user can add/remove/re-weight. Warn if weights ≠ 100%.
- **Homework**: each assignment is its own item (title, due date, submitted, score). The Homework component is the average.
  Other multi-item components (experiment/lab, project) work the same way if added.
- **Attendance** and **Class performance** scores are entered manually.
- Exams (midterm(s), final, makeup) have dates and scores.
- Letter scale: default AA/BA/BB/CB/CC/DC/DD/FF on 4.0, editable per course.
- Semester GPA: credit-weighted, 4.0 scale. Credits extracted by AI, editable.
- "What do I need on the final?" calculator per course.

## Files

- Upload only (no in-app note editor): slides, PDFs, photos.
- Sources: in-app picker, camera, and the OS share sheet.
- AI suggests which course a file belongs to.
- Files are indexed for retrieval (text extraction + embeddings in pgvector).

## AI layer (built by us on top of Claude)

1. **Chat assistant** — answers questions about the user's data and acts on it via tools.
   - Create: allowed directly, shown to user, with Undo.
   - Update / delete: requires confirmation.
2. **Document reader** — extracts structured data from schedules, syllabi, academic calendars and announcements
   (dates, weights, credits, deadlines) into the app, for user confirmation.
3. **Study buddy**
   - Cited answers from the user's own files ("Lecture 5, slide 14").
   - Exam prep plan: daily plan based on days left, placed on the calendar.
4. **Proactive coach**
   - Morning summary 1 hour before the first class (09:00 on days without class), time editable.
   - Critical alerts: exam approaching, deadline tomorrow, absence limit nearing.
   - Quiet hours configurable.
5. **Memory** — chat history plus personal memory (preferences, weak subjects). Viewable and deletable in Profile.

Out of scope: flashcards, quizzes, cumulative GPA, in-app note editor, LMS integration.

## Development workflow

Phase by phase. Each phase: implement → tests pass → user demos on iPhone → user approves → commit.
The first release includes all four AI roles.
