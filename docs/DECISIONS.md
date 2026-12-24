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
