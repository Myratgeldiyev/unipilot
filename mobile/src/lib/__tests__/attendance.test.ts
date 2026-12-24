import {
  absenceCount,
  attendanceLevel,
  attendanceMessage,
  pendingCheckIns,
  upcomingCheckInReminders,
  type AttendanceRecord,
} from '../attendance';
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

const course: Course = {
  id: 'calc',
  name: 'Calculus',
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

// Mondays and Wednesdays 09:00–10:50.
const sessions: CourseSession[] = [
  { id: 'mon', course_id: 'calc', user_id: 'u', weekday: 1, start_time: '09:00:00', end_time: '10:50:00', room: null, label: null },
  { id: 'wed', course_id: 'calc', user_id: 'u', weekday: 3, start_time: '09:00:00', end_time: '10:50:00', room: null, label: null },
];

const schedule = { semester, periods: [], courses: [course], sessions };

function record(sessionId: string, date: string, status: AttendanceRecord['status']): AttendanceRecord {
  return { id: `${sessionId}${date}`, user_id: 'u', course_id: 'calc', session_id: sessionId, occurred_on: date, status, created_at: '' };
}

describe('attendanceLevel', () => {
  it('follows the 3 / 4 / 5 rule for a limit of 5', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((n) => attendanceLevel(n, 5))).toEqual([
      'ok', 'ok', 'ok', 'warning', 'danger', 'barred', 'barred',
    ]);
  });

  it('scales with a custom limit', () => {
    expect(attendanceLevel(1, 3)).toBe('warning');
    expect(attendanceLevel(2, 3)).toBe('danger');
    expect(attendanceLevel(3, 3)).toBe('barred');
  });
});

describe('attendanceMessage', () => {
  it('counts down to the limit', () => {
    expect(attendanceMessage(2, 5)).toBe('3 absences left before the limit.');
    expect(attendanceMessage(4, 5)).toBe('One more absence and you reach the limit.');
    expect(attendanceMessage(5, 5)).toMatch(/limit reached/);
  });
});

describe('absenceCount', () => {
  it('counts only absences for the course', () => {
    const records = [
      record('mon', '2027-03-01', 'absent'),
      record('wed', '2027-03-03', 'attended'),
      { ...record('mon', '2027-03-08', 'absent'), course_id: 'other' },
    ];
    expect(absenceCount(records, 'calc')).toBe(1);
  });
});

describe('pendingCheckIns', () => {
  it('lists ended classes without an answer, newest first', () => {
    // Wednesday 3 March, 12:00 — Monday and Wednesday classes have both ended.
    const now = new Date(2027, 2, 3, 12, 0);
    const pending = pendingCheckIns(now, schedule, [record('mon', '2027-03-01', 'attended')]);
    expect(pending.map((o) => `${o.session.id} ${o.date}`)).toEqual([
      'wed 2027-03-03',
      'wed 2027-02-24',
      'mon 2027-02-22',
      'wed 2027-02-17',
    ]);
  });

  it('ignores a class that has not ended yet', () => {
    const now = new Date(2027, 2, 3, 10, 0);
    expect(pendingCheckIns(now, schedule, []).map((o) => o.date)).not.toContain('2027-03-03');
  });

  it('never looks before the semester start', () => {
    const now = new Date(2027, 1, 17, 12, 0);
    expect(pendingCheckIns(now, schedule, []).map((o) => o.date)).toEqual(['2027-02-17', '2027-02-15']);
  });
});

describe('upcomingCheckInReminders', () => {
  it('fires at the end of each upcoming class', () => {
    const now = new Date(2027, 2, 1, 10, 0); // Monday, during class
    const reminders = upcomingCheckInReminders(now, schedule, 3);
    expect(reminders.map((r) => r.fireAt)).toEqual([new Date(2027, 2, 1, 10, 50), new Date(2027, 2, 3, 10, 50)]);
  });

  it('skips classes that already ended', () => {
    const now = new Date(2027, 2, 1, 11, 0);
    expect(upcomingCheckInReminders(now, schedule, 1)).toEqual([]);
  });
});
