import { coachReminders, morningSummary, morningSummaryTime, outsideQuietHours, type CoachSettings } from '../coach';
import type { Assessment } from '../grades';
import type { Course, CourseSession, Semester } from '../schedule';

const semester: Semester = {
  id: 'sem',
  user_id: 'u',
  name: 'Spring 2027',
  start_date: '2027-02-15',
  end_date: '2027-06-04',
  archived_at: null,
  created_at: '',
};

const calc: Course = {
  id: 'calc',
  name: 'Calculus I',
  user_id: 'u',
  semester_id: 'sem',
  code: null,
  instructor: null,
  credits: 4,
  color: null,
  absence_limit: 5,
  letter_scale: null,
  created_at: '',
};

const monday: CourseSession = {
  id: 'mon',
  course_id: 'calc',
  user_id: 'u',
  weekday: 1,
  start_time: '09:00:00',
  end_time: '10:50:00',
  room: null,
  label: null,
};

const schedule = { semester, periods: [], courses: [calc], sessions: [monday] };
const settings: CoachSettings = { leadMinutes: 60, fallbackTime: '09:00:00', quietStart: null, quietEnd: null };

function assessment(overrides: Partial<Assessment>): Assessment {
  return {
    id: 'a',
    course_id: 'calc',
    component_id: null,
    user_id: 'u',
    kind: 'homework',
    title: 'HW 3',
    due_at: null,
    location: null,
    submitted: false,
    score: null,
    max_score: 100,
    replaces_assessment_id: null,
    created_at: '',
    ...overrides,
  };
}

describe('outsideQuietHours', () => {
  it('moves times inside an overnight window to its end', () => {
    expect(outsideQuietHours(new Date(2027, 2, 1, 23, 30), '23:00:00', '07:00:00')).toEqual(new Date(2027, 2, 2, 7, 0));
    expect(outsideQuietHours(new Date(2027, 2, 2, 6, 0), '23:00:00', '07:00:00')).toEqual(new Date(2027, 2, 2, 7, 0));
  });

  it('leaves other times and unset windows alone', () => {
    const noon = new Date(2027, 2, 1, 12, 0);
    expect(outsideQuietHours(noon, '23:00:00', '07:00:00')).toBe(noon);
    expect(outsideQuietHours(noon, null, null)).toBe(noon);
  });

  it('handles a same-day window', () => {
    expect(outsideQuietHours(new Date(2027, 2, 1, 14, 0), '13:00:00', '15:00:00')).toEqual(new Date(2027, 2, 1, 15, 0));
  });
});

describe('morning summary', () => {
  it('fires an hour before the first class, or at the fallback time', () => {
    expect(morningSummaryTime(new Date(2027, 2, 1), schedule, settings)).toEqual(new Date(2027, 2, 1, 8, 0));
    expect(morningSummaryTime(new Date(2027, 2, 2), schedule, settings)).toEqual(new Date(2027, 2, 2, 9, 0));
  });

  it('never fires before 06:00', () => {
    const early = { ...schedule, sessions: [{ ...monday, start_time: '06:30:00', end_time: '07:20:00' }] };
    expect(morningSummaryTime(new Date(2027, 2, 1), early, settings)).toEqual(new Date(2027, 2, 1, 6, 0));
  });

  it('lists classes, exams and work due', () => {
    const items = [
      assessment({ id: 'hw', title: 'HW 3', due_at: new Date(2027, 2, 1, 23, 59).toISOString() }),
      assessment({ id: 'ex', title: 'Quiz Exam', kind: 'exam', due_at: new Date(2027, 2, 1, 14, 0).toISOString() }),
    ];
    const summary = morningSummary(new Date(2027, 2, 1), schedule, items);
    expect(summary.title).toBe('Exam day — good luck');
    expect(summary.body).toBe('1 class, first Calculus I at 09:00. Exam: Quiz Exam at 14:00. Due today: HW 3.');
    expect(morningSummary(new Date(2027, 2, 2), schedule, []).body).toBe('No classes today.');
  });
});

describe('coachReminders', () => {
  it('schedules exam and deadline alerts in the window, soonest first', () => {
    const now = new Date(2027, 2, 1, 7, 0);
    const items = [
      assessment({ id: 'hw', due_at: new Date(2027, 2, 3, 23, 59).toISOString() }),
      assessment({ id: 'mid', kind: 'exam', title: 'Midterm', due_at: new Date(2027, 2, 5, 10, 0).toISOString() }),
      assessment({ id: 'done', submitted: true, due_at: new Date(2027, 2, 2, 12, 0).toISOString() }),
    ];
    const ids = coachReminders(now, schedule, items, settings, 7).map((r) => r.id);

    expect(ids).toContain('due-hw-eve');
    expect(ids).toContain('due-hw-3h');
    expect(ids).toContain('exam-mid-3');
    expect(ids).toContain('exam-mid-1');
    expect(ids.some((id) => id.startsWith('due-done'))).toBe(false);
    expect(ids[0]).toBe('summary-2027-03-01'); // today 08:00 is the first one after 07:00
  });

  it('skips reminders already in the past', () => {
    const now = new Date(2027, 2, 1, 9, 0); // after today's summary
    const ids = coachReminders(now, schedule, [], settings, 2).map((r) => r.id);
    expect(ids).toEqual(['summary-2027-03-02']);
  });
});
