import {
  cancellingPeriodOn,
  classStatus,
  classesOn,
  formatTime,
  isoWeekday,
  minutesToTime,
  parseISODate,
  startOfWeek,
  timeToMinutes,
  toISODate,
  weekDates,
  type Course,
  type CourseSession,
  type Semester,
  type SemesterPeriod,
} from '../schedule';

const semester: Semester = {
  id: 'sem',
  user_id: 'u',
  name: 'Spring 2027',
  start_date: '2027-02-15',
  end_date: '2027-06-04',
  archived_at: null,
  created_at: '',
};

function course(id: string, name: string): Course {
  return {
    id,
    name,
    user_id: 'u',
    semester_id: 'sem',
    code: null,
    instructor: null,
    credits: null,
    color: null,
    absence_limit: 5,
    letter_scale: null,
    created_at: '',
  };
}

function session(id: string, courseId: string, weekday: number, start: string, end: string): CourseSession {
  return { id, course_id: courseId, user_id: 'u', weekday, start_time: start, end_time: end, room: null, label: null };
}

function period(kind: SemesterPeriod['kind'], start: string, end: string): SemesterPeriod {
  return { id: kind, user_id: 'u', semester_id: 'sem', kind, name: kind, start_date: start, end_date: end };
}

const courses = [course('calc', 'Calculus'), course('phys', 'Physics')];
const sessions = [
  session('s1', 'phys', 1, '13:00:00', '14:50:00'),
  session('s2', 'calc', 1, '09:00:00', '10:50:00'),
  session('s3', 'calc', 3, '09:00:00', '10:50:00'),
];

describe('date helpers', () => {
  it('round-trips ISO dates in local time', () => {
    expect(toISODate(parseISODate('2027-03-01'))).toBe('2027-03-01');
  });

  it('numbers weekdays Monday = 1 through Sunday = 7', () => {
    expect(isoWeekday(parseISODate('2027-03-01'))).toBe(1); // Monday
    expect(isoWeekday(parseISODate('2027-03-07'))).toBe(7); // Sunday
  });

  it('starts weeks on Monday, including when today is Sunday', () => {
    expect(toISODate(startOfWeek(parseISODate('2027-03-07')))).toBe('2027-03-01');
    expect(weekDates(parseISODate('2027-03-03')).map(toISODate)).toEqual([
      '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06', '2027-03-07',
    ]);
  });

  it('converts between Postgres times and minutes', () => {
    expect(timeToMinutes('09:30:00')).toBe(570);
    expect(minutesToTime(570)).toBe('09:30:00');
    expect(formatTime('13:05:00')).toBe('13:05');
  });
});

describe('classesOn', () => {
  const data = { semester, periods: [], courses, sessions };

  it('lists the day’s classes sorted by start time', () => {
    const result = classesOn(parseISODate('2027-03-01'), data);
    expect(result.map((o) => o.course.name)).toEqual(['Calculus', 'Physics']);
    expect(result[0].date).toBe('2027-03-01');
  });

  it('returns nothing outside the semester or without a semester', () => {
    expect(classesOn(parseISODate('2027-02-08'), data)).toEqual([]);
    expect(classesOn(parseISODate('2027-03-01'), { ...data, semester: null })).toEqual([]);
  });

  it('cancels classes on holidays and breaks but not in exam weeks', () => {
    const day = parseISODate('2027-03-01');
    expect(classesOn(day, { ...data, periods: [period('holiday', '2027-03-01', '2027-03-01')] })).toEqual([]);
    expect(classesOn(day, { ...data, periods: [period('break', '2027-02-27', '2027-03-05')] })).toEqual([]);
    expect(classesOn(day, { ...data, periods: [period('exam_week', '2027-03-01', '2027-03-05')] })).toHaveLength(2);
  });

  it('skips sessions whose course no longer exists', () => {
    const orphan = session('s4', 'gone', 1, '08:00:00', '08:50:00');
    expect(classesOn(parseISODate('2027-03-01'), { ...data, sessions: [...sessions, orphan] })).toHaveLength(2);
  });
});

describe('cancellingPeriodOn', () => {
  it('matches the first and last day of a period', () => {
    const holiday = period('holiday', '2027-04-23', '2027-04-24');
    expect(cancellingPeriodOn('2027-04-23', [holiday])).toBe(holiday);
    expect(cancellingPeriodOn('2027-04-24', [holiday])).toBe(holiday);
    expect(cancellingPeriodOn('2027-04-25', [holiday])).toBeUndefined();
  });
});

describe('classStatus', () => {
  const [calc] = classesOn(parseISODate('2027-03-01'), { semester, periods: [], courses, sessions });

  it('is upcoming before start, now during, past after end', () => {
    expect(classStatus(calc, new Date(2027, 2, 1, 8, 59))).toBe('upcoming');
    expect(classStatus(calc, new Date(2027, 2, 1, 9, 0))).toBe('now');
    expect(classStatus(calc, new Date(2027, 2, 1, 10, 49))).toBe('now');
    expect(classStatus(calc, new Date(2027, 2, 1, 10, 50))).toBe('past');
  });

  it('compares by date on other days', () => {
    expect(classStatus(calc, new Date(2027, 1, 28, 23, 0))).toBe('upcoming');
    expect(classStatus(calc, new Date(2027, 2, 2, 7, 0))).toBe('past');
  });
});
