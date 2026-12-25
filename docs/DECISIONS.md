# Decisions log

Choices made while the user was away (2026-12-25, overnight run). Each one is easy to change — review and veto.

| # | Phase | Decision | Why |
|---|---|---|---|
| 1 | 1 | Accent color is monochrome: black in light mode, white in dark mode (user request) | User changed from blue to black; white in dark mode keeps buttons visible |
| 2 | 2 | Offline cache = TanStack Query persisted to on-device storage. Reads work offline; writes need a connection and show an error if offline | Full offline write queue is a lot of complexity for a single user; can add later |
| 3 | 2 | Weekday picker uses two-letter labels (Mo … Su) | Seven segments must fit on small iPhones |
| 4 | 2 | Course colors come from a fixed set of 10 iOS system colors | Calendar/Today need to tell courses apart; the rest of the UI stays monochrome |
| 5 | 2 | Creating a semester is the first step; Today shows a "Set up your semester" card until one exists | Every course belongs to a semester |
| 6 | 2 | Holidays and breaks cancel classes; exam weeks are shown on the calendar but do not cancel classes | Many universities still hold classes in midterm weeks; a "no classes" exam week can be entered as a break |
| 7 | 2 | Class times are picked in 5-minute steps; a new class time defaults to Monday 09:00–10:50 | Common Turkish university slot (50-min lessons with a break) |
| 8 | 2 | Deleting a course deletes its class times, attendance and grades (with a confirmation) | Matches the database's cascade rules; a course without its data is meaningless |
| 9 | 4 | Check-in reminders are local notifications scheduled for the next 14 days of classes (rescheduled whenever the app opens or the schedule changes), capped at 50 | iOS allows 64 pending local notifications; one-shot reminders can skip holidays, weekly repeats cannot |
| 10 | 4 | Notification buttons "I attended" / "I missed it" record the answer without opening the app; Today also lists every unanswered class from the last 14 days | Background actions are not guaranteed to run, so Today is the reliable fallback |
| 11 | 4 | Class check-in reminders are off until turned on in Profile (asks for permission then) | Permission prompts work better when the user asks for the feature |
| 12 | 4 | An absence counts per class meeting, per course: 3 = "Careful" (yellow), 4 = "At risk" (red), 5 = "Limit reached" with the default limit 5 | User rule: 5 missed meetings in a course bars you from its final |
| 13 | 5 | New courses automatically get the grade template from the profile (Midterm 15, Homework 15, Attendance 10, Class performance 10, Final 50); each course's parts can be renamed, re-weighted, added or deleted | User asked for a template plus per-course editing |
| 14 | 5 | A part's score = average of its graded items (as % of each item's max). With no items, the score typed on the part is used — so a single midterm can be entered either way | Keeps one model for homework lists and one-off exams |
| 15 | 5 | "Projected GPA" uses the average of graded work so far in each course with credits; "What you need" assumes the same average on all remaining parts | Simple, explainable projections; refine later |
| 16 | 5 | ~~Editing the grade template and the default letter scale is not built yet~~ — built in phase 10: Profile → Grades, and Letter Scale per course | Spec: template + per-course adjustable scale |
| 17 | 3 | Documents are read by Claude Sonnet 5.5 with structured output (validated Pydantic schemas); refusals fall back to another model automatically (server-side fallback) | User chose "Haiku for simple, Sonnet for hard"; reading documents is the hard, rare case |
| 18 | 3 | The backend checks the user's Supabase access token and writes usage rows with that same token, so it needs no Supabase secret key yet | Smaller blast radius; RLS still applies to everything the backend writes |
| 19 | 3 | Every Claude call is logged to `ai_usage` (model, tokens, USD cost) for the spend tracker | Budget is ~$5–15/month |
| 20 | 3 | Imports never save directly: the user reviews a list with switches, then taps Save. Existing courses are matched by code, then name; only missing class times are added | AI can misread; duplicates are worse than a skipped row |
| 21 | 3 | A syllabus replaces the course's grade parts only when its weights add up to 100% (and the user leaves the switch on) | Protects a correct setup from a partial reading |
| 22 | 3 | Railway deploy is prepared (`backend/railway.json`) but not run: there is no Anthropic API key yet, and Railway costs money | Deploy together in the morning once the key exists |
| 23 | 6 | File search uses PostgreSQL full-text search ('simple' dictionary for English + Turkish), not embeddings | Embeddings need another paid provider and key; keyword search is enough for citing slides. pgvector can be added later |
| 24 | 6 | Photos of slides/notes are transcribed by Claude Haiku 5.5; PDF, PowerPoint, Word and text files are read on the server without AI | Cheapest path that still makes photos searchable |
| 25 | 6 | Files uploaded to "Unsorted files" get an AI course suggestion (Haiku 5.5), offered as a one-tap move | Spec: AI guesses the course; the user stays in control |
| 26 | 6 | The iOS share sheet ("Share to UniPilot") is not built yet | It needs an Expo development build, which needs the Apple Developer account |
| 27 | 6 | Files live in a private Storage bucket under each user's folder; they are opened through 10-minute signed links | Nothing is publicly reachable |
| 28 | 7 | The chat assistant runs on Claude Haiku 5.5 with a manual tool loop (max 8 tool rounds per message) | Cheapest model for frequent use; keeps the monthly AI cost inside the budget |
| 29 | 7 | Each message carries a fresh snapshot of the semester (courses, class times, grade parts, absences, assessments from the last 30 days on, memories) instead of letting the AI query table by table | One round trip, fewer tool calls, and the history prefix stays cacheable |
| 30 | 7 | The assistant can add exams/homework, class times, holidays, attendance and memories directly (with Undo); scores, edits and deletes are proposals with Confirm / Cancel | Spec decision: creating is free, changing/deleting needs confirmation |
| 31 | 7 | Chat history is stored as plain text messages; tool calls inside a turn are not replayed in later turns | Simpler and cheaper; the context snapshot already reflects any changes |
| 32 | 7 | Profile shows "AI cost this month" from the usage log and the assistant's memories, each deletable | Spec: in-app spend tracking and viewable memory |
| 33 | 8 | Exam prep plans are drafted by Claude Sonnet 5.5 from the exam date, weekly classes, other planned study, memories and excerpts of the course's files; the student reviews them with switches before "Add to Calendar" | Planning is the hard, rare case; nothing lands in the calendar unreviewed |
| 34 | 8 | Plans are 30–120 min sessions, at most 2 a day, 08:00–23:00, up to the day before the exam; a new plan for the same exam replaces the old one | Keeps plans realistic and avoids duplicates |
| 35 | 8 | Study sessions show in Today ("Study today", tap to mark done) and in Calendar | Spec: the plan is placed on the calendar |
| 36 | 9 | Coach reminders are local notifications computed on the phone for the next 7 days (morning summary, exam in 3 days and tomorrow at 19:00, homework due tomorrow at 18:00 and 3 hours before), off until turned on in Profile | Works in Expo Go without a push server; reliable remote push needs the Apple account later |
| 37 | 9 | Reminders that fall in quiet hours are moved to when quiet hours end (default window 23:00–07:00 when turned on) | Spec: configurable quiet hours |
| 38 | 9 | The daily coach note on Today is one Claude Haiku 5.5 call per day, cached for the day; it hides itself if the server can't be reached | Proactive AI at near-zero cost |
| 39 | 9 | Morning summary lead time choices: 30 min, 1 h (default), 1.5 h before the first class; never before 06:00 | Spec default was 1 hour; editable in Profile |
| 40 | 10 | "Start New Semester" archives the current one (its data stays in the database, hidden from the app) and opens the new-semester form | Spec: only the current semester is tracked, old ones are archived |
| 41 | 10 | Letter scale presets: AA–FF (Turkish) and A–F with +/− (US); a course with no scale of its own uses the default from Profile | Spec: scale adjustable per course |
| 42 | 10 | Pull to refresh on every tab; a notice appears when the server can't be reached and saved data is shown | Offline-friendly behavior |
| 43 | 10 | Every table's `user_id` now defaults to the signed-in user (`auth.uid()`); RLS still checks it | An end-to-end run against the real database showed the assistant's add tools failing (403) because the original tables had no default |
