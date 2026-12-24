/**
 * The proactive coach's reminders: morning summaries and critical alerts, worked out on the device
 * and scheduled as local notifications. Pure functions so they can be tested.
 */
import type { Assessment } from './grades';
import {
  addDays,
  classesOn,
  formatTime,
  timeToMinutes,
  toISODate,
  type Course,
  type CourseSession,
  type Semester,
  type SemesterPeriod,
} from './schedule';

type ScheduleData = {
  semester: Semester | null;
  periods: SemesterPeriod[];
  courses: Course[];
  sessions: CourseSession[];
};

export type CoachSettings = {
  /** Minutes before the first class for the morning summary. */
  leadMinutes: number;
  /** "HH:MM:SS" — summary time on days without classes. */
  fallbackTime: string;
  quietStart: string | null;
  quietEnd: string | null;
};

export type Reminder = { id: string; fireAt: Date; title: string; body: string };

function at(day: Date, time: string): Date {
  const minutes = timeToMinutes(time);
  const result = new Date(day);
  result.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return result;
}

function minutesOfDay(date: Date) {
  return date.getHours() * 60 + date.getMinutes();
}

/**
 * Move a time that falls in quiet hours to the moment they end. Handles windows that cross midnight
 * (e.g. 23:00–07:00).
 */
export function outsideQuietHours(fireAt: Date, start: string | null, end: string | null): Date {
  if (!start || !end) return fireAt;
  const from = timeToMinutes(start);
  const to = timeToMinutes(end);
  if (from === to) return fireAt;

  const minute = minutesOfDay(fireAt);
  const crossesMidnight = from > to;
  const inQuiet = crossesMidnight ? minute >= from || minute < to : minute >= from && minute < to;
  if (!inQuiet) return fireAt;

  const endOfQuiet = at(fireAt, end);
  // In a window crossing midnight, the evening part ends tomorrow morning.
  return crossesMidnight && minute >= from ? addDays(endOfQuiet, 1) : endOfQuiet;
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function dueLabel(assessment: Assessment) {
  return new Date(assessment.due_at!).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** Morning summary text for one day. */
export function morningSummary(day: Date, schedule: ScheduleData, assessments: Assessment[]): { title: string; body: string } {
  const classes = classesOn(day, schedule);
  const iso = toISODate(day);
  const dueToday = assessments.filter(
    (item) => item.due_at && toISODate(new Date(item.due_at)) === iso && (item.kind === 'exam' ? item.score === null : !item.submitted),
  );
  const exams = dueToday.filter((item) => item.kind === 'exam');
  const work = dueToday.filter((item) => item.kind !== 'exam');

  const parts: string[] = [];
  if (classes.length > 0) {
    const first = classes[0];
    parts.push(`${plural(classes.length, 'class')}, first ${first.course.name} at ${formatTime(first.session.start_time)}.`);
  } else {
    parts.push('No classes today.');
  }
  if (exams.length > 0) parts.push(`Exam: ${exams.map((e) => `${e.title} at ${dueLabel(e)}`).join(', ')}.`);
  if (work.length > 0) parts.push(`Due today: ${work.map((w) => w.title).join(', ')}.`);

  return { title: exams.length > 0 ? 'Exam day — good luck' : 'Your day', body: parts.join(' ') };
}

/** When the morning summary fires: lead time before the first class, or the fallback time. */
export function morningSummaryTime(day: Date, schedule: ScheduleData, settings: CoachSettings): Date {
  const classes = classesOn(day, schedule);
  if (classes.length === 0) return at(day, settings.fallbackTime);
  const first = timeToMinutes(classes[0].session.start_time) - settings.leadMinutes;
  const result = new Date(day);
  result.setHours(0, 0, 0, 0);
  result.setMinutes(Math.max(first, 6 * 60)); // never before 06:00
  return result;
}

/** All coach reminders for the next `days` days, in quiet-hour-safe times, soonest first. */
export function coachReminders(
  now: Date,
  schedule: ScheduleData,
  assessments: Assessment[],
  settings: CoachSettings,
  days: number,
): Reminder[] {
  const reminders: Reminder[] = [];
  const coursesById = new Map(schedule.courses.map((course) => [course.id, course]));
  const courseName = (item: Assessment) => coursesById.get(item.course_id)?.name ?? '';

  for (let offset = 0; offset < days; offset++) {
    const day = addDays(now, offset);
    reminders.push({
      id: `summary-${toISODate(day)}`,
      fireAt: morningSummaryTime(day, schedule, settings),
      ...morningSummary(day, schedule, assessments),
    });
  }

  for (const item of assessments) {
    if (!item.due_at || !coursesById.has(item.course_id)) continue;
    const due = new Date(item.due_at);
    if (item.kind === 'exam') {
      if (item.score !== null) continue;
      for (const daysBefore of [3, 1]) {
        const fireAt = at(addDays(due, -daysBefore), '19:00:00');
        reminders.push({
          id: `exam-${item.id}-${daysBefore}`,
          fireAt,
          title: daysBefore === 1 ? `${item.title} is tomorrow` : `${item.title} in 3 days`,
          body: `${courseName(item)} · ${due.toLocaleDateString('en-US', { weekday: 'long' })} at ${dueLabel(item)}`,
        });
      }
    } else if (!item.submitted) {
      reminders.push({
        id: `due-${item.id}-eve`,
        fireAt: at(addDays(due, -1), '18:00:00'),
        title: `${item.title} is due tomorrow`,
        body: `${courseName(item)} · due at ${dueLabel(item)}`,
      });
      reminders.push({
        id: `due-${item.id}-3h`,
        fireAt: new Date(due.getTime() - 3 * 60 * 60 * 1000),
        title: `${item.title} is due in 3 hours`,
        body: `${courseName(item)} · due at ${dueLabel(item)}`,
      });
    }
  }

  const horizon = addDays(now, days);
  return reminders
    .map((reminder) => ({ ...reminder, fireAt: outsideQuietHours(reminder.fireAt, settings.quietStart, settings.quietEnd) }))
    .filter((reminder) => reminder.fireAt > now && reminder.fireAt < horizon)
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}
