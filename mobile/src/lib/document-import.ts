/**
 * Turn what the AI read from a document into concrete changes, before the user confirms them.
 * Everything here is pure so it can be tested without a network.
 */
import type { Assessment, AssessmentKind, GradeComponent, GradeComponentKind } from './grades';
import type { Course, CourseSession, SemesterPeriod } from './schedule';

// ---- Shapes returned by the backend (mirror backend/app/extraction.py) ----

export type ExtractedSession = {
  weekday: number;
  start_time: string;
  end_time: string;
  room: string | null;
  label: string | null;
};

export type ExtractedCourse = {
  name: string;
  code: string | null;
  instructor: string | null;
  credits: number | null;
  sessions: ExtractedSession[];
};

export type ScheduleExtraction = { courses: ExtractedCourse[]; notes: string | null };

export type ExtractedDatedItem = { title: string; date: string | null; time: string | null; location: string | null };

export type SyllabusExtraction = {
  course_name: string | null;
  course_code: string | null;
  instructor: string | null;
  credits: number | null;
  absence_limit: number | null;
  grade_components: { name: string; kind: GradeComponentKind; weight: number }[];
  exams: ExtractedDatedItem[];
  assignments: ExtractedDatedItem[];
  notes: string | null;
};

export type ExtractedPeriod = { kind: SemesterPeriod['kind']; name: string; start_date: string; end_date: string };

export type CalendarExtraction = {
  semester_name: string | null;
  semester_start: string | null;
  semester_end: string | null;
  periods: ExtractedPeriod[];
  notes: string | null;
};

export type DocumentKind = 'schedule' | 'syllabus' | 'academic_calendar';

// ---- Validation helpers ----

export function isISODate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/** "9:05" or "09:05" → "09:05:00" (Postgres time), or null if it isn't a valid time. */
export function toPgTime(value: string | null | undefined): string | null {
  const match = value?.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!match) return null;
  const [h, m] = [Number(match[1]), Number(match[2])];
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
}

function normalize(text: string | null | undefined) {
  return (text ?? '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
}

// ---- Schedule ----

export type SessionDraft = {
  weekday: number;
  start_time: string;
  end_time: string;
  room: string | null;
  label: string | null;
};

export type CoursePlan = {
  extracted: ExtractedCourse;
  /** Set when the course already exists; only its missing class times are added. */
  existingCourseId: string | null;
  sessions: SessionDraft[];
  /** Meetings the AI returned that were invalid or already exist. */
  skipped: number;
};

function matchCourse(extracted: { name: string | null; code: string | null }, courses: Course[]) {
  const code = normalize(extracted.code);
  const name = normalize(extracted.name);
  return (
    (code ? courses.find((course) => normalize(course.code) === code) : undefined) ??
    (name ? courses.find((course) => normalize(course.name) === name) : undefined)
  );
}

export function planScheduleImport(
  extraction: ScheduleExtraction,
  courses: Course[],
  sessions: CourseSession[],
): CoursePlan[] {
  return extraction.courses
    .filter((course) => course.name.trim())
    .map((extracted) => {
      const existing = matchCourse(extracted, courses);
      const taken = new Set(
        sessions
          .filter((session) => session.course_id === existing?.id)
          .map((session) => `${session.weekday}|${session.start_time}`),
      );

      const drafts: SessionDraft[] = [];
      for (const session of extracted.sessions) {
        const start = toPgTime(session.start_time);
        const end = toPgTime(session.end_time);
        const key = `${session.weekday}|${start}`;
        const valid = Number.isInteger(session.weekday) && session.weekday >= 1 && session.weekday <= 7;
        if (!valid || !start || !end || end <= start || taken.has(key)) continue;
        taken.add(key);
        drafts.push({
          weekday: session.weekday,
          start_time: start,
          end_time: end,
          room: session.room?.trim() || null,
          label: session.label?.trim() || null,
        });
      }

      return {
        extracted,
        existingCourseId: existing?.id ?? null,
        sessions: drafts,
        skipped: extracted.sessions.length - drafts.length,
      };
    });
}

// ---- Syllabus ----

export type AssessmentDraft = {
  title: string;
  kind: AssessmentKind;
  componentKind: GradeComponentKind;
  due_at: string | null;
  location: string | null;
};

export type SyllabusPlan = {
  credits: number | null;
  absenceLimit: number | null;
  components: { name: string; kind: GradeComponentKind; weight: number }[];
  /** True when the syllabus weights add up to 100%, so they can safely replace the current parts. */
  componentsComplete: boolean;
  assessments: AssessmentDraft[];
};

/** Local date + optional time → ISO timestamp. Dates without a time default to 23:59 for work, 09:00 for exams. */
export function toDueAt(date: string | null, time: string | null, fallbackTime: string): string | null {
  if (!isISODate(date)) return null;
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = (toPgTime(time) ?? fallbackTime).split(':').map(Number);
  return new Date(y, m - 1, d, h, min).toISOString();
}

export function examComponentKind(title: string): GradeComponentKind {
  return /final|makeup|make-up|bütünleme|butunleme/i.test(title) ? 'final' : 'midterm';
}

export function workKind(title: string): { kind: AssessmentKind; componentKind: GradeComponentKind } {
  if (/project|proje/i.test(title)) return { kind: 'project', componentKind: 'project' };
  if (/lab|experiment|deney/i.test(title)) return { kind: 'lab', componentKind: 'lab' };
  if (/quiz/i.test(title)) return { kind: 'quiz', componentKind: 'quiz' };
  return { kind: 'homework', componentKind: 'homework' };
}

export function planSyllabusImport(extraction: SyllabusExtraction): SyllabusPlan {
  const components = extraction.grade_components.filter(
    (component) => component.name.trim() && component.weight >= 0 && component.weight <= 100,
  );
  const total = components.reduce((sum, component) => sum + component.weight, 0);

  const exams = extraction.exams.map<AssessmentDraft>((exam) => ({
    title: exam.title.trim(),
    kind: 'exam',
    componentKind: examComponentKind(exam.title),
    due_at: toDueAt(exam.date, exam.time, '09:00'),
    location: exam.location?.trim() || null,
  }));
  const work = extraction.assignments.map<AssessmentDraft>((item) => ({
    title: item.title.trim(),
    ...workKind(item.title),
    due_at: toDueAt(item.date, item.time, '23:59'),
    location: null,
  }));

  return {
    credits: extraction.credits !== null && extraction.credits > 0 ? extraction.credits : null,
    absenceLimit:
      extraction.absence_limit !== null && Number.isInteger(extraction.absence_limit) && extraction.absence_limit > 0
        ? extraction.absence_limit
        : null,
    components,
    componentsComplete: components.length > 0 && Math.abs(total - 100) < 0.01,
    assessments: [...exams, ...work].filter((item) => item.title),
  };
}

/** Which existing part each new item belongs to (first part of the matching kind), or null to skip linking. */
export function componentFor(kind: GradeComponentKind, components: GradeComponent[]): GradeComponent | null {
  return components.find((component) => component.kind === kind) ?? null;
}

/** Items already on the course (same title, case-insensitive) are not added twice. */
export function newAssessments(drafts: AssessmentDraft[], existing: Assessment[]): AssessmentDraft[] {
  const titles = new Set(existing.map((item) => normalize(item.title)));
  return drafts.filter((draft) => !titles.has(normalize(draft.title)));
}

// ---- Academic calendar ----

export type CalendarPlan = {
  semesterName: string | null;
  start: string | null;
  end: string | null;
  periods: ExtractedPeriod[];
  skipped: number;
};

export function planCalendarImport(extraction: CalendarExtraction, existing: SemesterPeriod[]): CalendarPlan {
  const taken = new Set(existing.map((period) => `${normalize(period.name)}|${period.start_date}`));
  const periods = extraction.periods.filter((period) => {
    const key = `${normalize(period.name)}|${period.start_date}`;
    const valid =
      period.name.trim() && isISODate(period.start_date) && isISODate(period.end_date) && period.end_date >= period.start_date;
    if (!valid || taken.has(key)) return false;
    taken.add(key);
    return true;
  });

  const start = isISODate(extraction.semester_start) ? extraction.semester_start : null;
  const end = isISODate(extraction.semester_end) ? extraction.semester_end : null;

  return {
    semesterName: extraction.semester_name?.trim() || null,
    start,
    end: start && end && end < start ? null : end,
    periods,
    skipped: extraction.periods.length - periods.length,
  };
}
