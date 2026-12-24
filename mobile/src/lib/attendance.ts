import type { Tables } from './database.types';
import {
  addDays,
  classStatus,
  classesOn,
  parseISODate,
  timeToMinutes,
  toISODate,
  type ClassOccurrence,
  type Course,
  type CourseSession,
  type Semester,
  type SemesterPeriod,
} from './schedule';

export type AttendanceRecord = Tables<'attendance_records'>;

type ScheduleData = {
  semester: Semester | null;
  periods: SemesterPeriod[];
  courses: Course[];
  sessions: CourseSession[];
};

/** How far back Today asks about classes you haven't checked in to. */
export const CHECK_IN_LOOKBACK_DAYS = 14;

export function absenceCount(records: AttendanceRecord[], courseId: string): number {
  return records.filter((record) => record.course_id === courseId && record.status === 'absent').length;
}

export type AttendanceLevel = 'ok' | 'warning' | 'danger' | 'barred';

/**
 * With the default limit of 5: 3 absences warn (yellow), 4 is one away (red), 5 bars you from the final.
 */
export function attendanceLevel(absences: number, limit: number): AttendanceLevel {
  if (absences >= limit) return 'barred';
  if (absences >= limit - 1) return 'danger';
  if (absences >= limit - 2) return 'warning';
  return 'ok';
}

export function attendanceMessage(absences: number, limit: number): string {
  const left = limit - absences;
  if (left <= 0) return 'Absence limit reached — you may not be allowed to take the final.';
  if (left === 1) return 'One more absence and you reach the limit.';
  return `${left} absences left before the limit.`;
}

function recordKey(sessionId: string, date: string) {
  return `${sessionId}|${date}`;
}

/** Classes that already ended in the last two weeks and have no attendance answer yet, newest first. */
export function pendingCheckIns(now: Date, schedule: ScheduleData, records: AttendanceRecord[]): ClassOccurrence[] {
  if (!schedule.semester) return [];
  const answered = new Set(records.map((record) => recordKey(record.session_id, record.occurred_on)));

  const earliest = toISODate(addDays(now, -CHECK_IN_LOOKBACK_DAYS));
  const start = schedule.semester.start_date > earliest ? schedule.semester.start_date : earliest;

  const pending: ClassOccurrence[] = [];
  for (let day = parseISODate(start); toISODate(day) <= toISODate(now); day = addDays(day, 1)) {
    for (const occurrence of classesOn(day, schedule)) {
      if (classStatus(occurrence, now) !== 'past') continue;
      if (answered.has(recordKey(occurrence.session.id, occurrence.date))) continue;
      pending.push(occurrence);
    }
  }
  return pending.reverse();
}

export type CheckInReminder = { occurrence: ClassOccurrence; fireAt: Date };

/** One reminder at the end of every class in the next `days` days (holidays already excluded). */
export function upcomingCheckInReminders(now: Date, schedule: ScheduleData, days: number): CheckInReminder[] {
  const reminders: CheckInReminder[] = [];
  for (let offset = 0; offset < days; offset++) {
    const day = addDays(now, offset);
    for (const occurrence of classesOn(day, schedule)) {
      const fireAt = parseISODate(occurrence.date);
      const end = timeToMinutes(occurrence.session.end_time);
      fireAt.setHours(Math.floor(end / 60), end % 60, 0, 0);
      if (fireAt > now) reminders.push({ occurrence, fireAt });
    }
  }
  return reminders;
}
