import type { Tables } from './database.types';

export type Semester = Tables<'semesters'>;
export type SemesterPeriod = Tables<'semester_periods'>;
export type Course = Tables<'courses'>;
export type CourseSession = Tables<'course_sessions'>;

export type ClassOccurrence = {
  session: CourseSession;
  course: Course;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
};

export const WEEKDAYS = [
  { value: 1, short: 'Mo', long: 'Monday' },
  { value: 2, short: 'Tu', long: 'Tuesday' },
  { value: 3, short: 'We', long: 'Wednesday' },
  { value: 4, short: 'Th', long: 'Thursday' },
  { value: 5, short: 'Fr', long: 'Friday' },
  { value: 6, short: 'Sa', long: 'Saturday' },
  { value: 7, short: 'Su', long: 'Sunday' },
] as const;

// Dates are handled as local calendar days; the database stores them as YYYY-MM-DD.
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** 1 = Monday … 7 = Sunday, matching course_sessions.weekday. */
export function isoWeekday(date: Date): number {
  return ((date.getDay() + 6) % 7) + 1;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function startOfWeek(date: Date): Date {
  const monday = addDays(date, 1 - isoWeekday(date));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export function weekDates(date: Date): Date[] {
  const monday = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Postgres `time` ("09:30:00") to minutes after midnight. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** "09:30:00" → "09:30". */
export function formatTime(time: string): string {
  return time.slice(0, 5);
}

/** Minutes after midnight to Postgres `time`. */
export function minutesToTime(minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}:00`;
}

export function isWithin(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

/** Holidays and breaks cancel classes; exam weeks are shown but do not cancel them. */
export function cancellingPeriodOn(date: string, periods: SemesterPeriod[]): SemesterPeriod | undefined {
  return periods.find(
    (period) => period.kind !== 'exam_week' && isWithin(date, period.start_date, period.end_date),
  );
}

export function periodsOn(date: string, periods: SemesterPeriod[]): SemesterPeriod[] {
  return periods.filter((period) => isWithin(date, period.start_date, period.end_date));
}

type ScheduleData = {
  semester: Semester | null;
  periods: SemesterPeriod[];
  courses: Course[];
  sessions: CourseSession[];
};

export function classesOn(day: Date, { semester, periods, courses, sessions }: ScheduleData): ClassOccurrence[] {
  if (!semester) return [];
  const date = toISODate(day);
  if (!isWithin(date, semester.start_date, semester.end_date)) return [];
  if (cancellingPeriodOn(date, periods)) return [];

  const weekday = isoWeekday(day);
  const coursesById = new Map(courses.map((course) => [course.id, course]));

  return sessions
    .filter((session) => session.weekday === weekday)
    .flatMap((session) => {
      const course = coursesById.get(session.course_id);
      return course ? [{ session, course, date }] : [];
    })
    .sort((a, b) => timeToMinutes(a.session.start_time) - timeToMinutes(b.session.start_time));
}

export type ClassStatus = 'past' | 'now' | 'upcoming';

export function classStatus(occurrence: ClassOccurrence, now: Date): ClassStatus {
  const today = toISODate(now);
  if (occurrence.date < today) return 'past';
  if (occurrence.date > today) return 'upcoming';

  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes >= timeToMinutes(occurrence.session.end_time)) return 'past';
  if (minutes >= timeToMinutes(occurrence.session.start_time)) return 'now';
  return 'upcoming';
}

export function weekdayName(weekday: number): string {
  return WEEKDAYS.find((day) => day.value === weekday)?.long ?? '';
}
