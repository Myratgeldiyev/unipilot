import {
  examComponentKind,
  isISODate,
  newAssessments,
  planCalendarImport,
  planScheduleImport,
  planSyllabusImport,
  toDueAt,
  toPgTime,
  workKind,
  type ScheduleExtraction,
  type SyllabusExtraction,
} from '../document-import';
import type { Assessment } from '../grades';
import type { Course, CourseSession, SemesterPeriod } from '../schedule';

const calc: Course = {
  id: 'calc',
  name: 'Calculus I',
  code: 'MATH 101',
  user_id: 'u',
  semester_id: 'sem',
  instructor: null,
  credits: 4,
  color: null,
  absence_limit: 5,
  letter_scale: null,
  created_at: '',
};

const existingSession: CourseSession = {
  id: 's1',
  course_id: 'calc',
  user_id: 'u',
  weekday: 1,
  start_time: '09:00:00',
  end_time: '10:50:00',
  room: null,
  label: null,
};

describe('helpers', () => {
  it('validates real calendar dates', () => {
    expect(isISODate('2027-02-28')).toBe(true);
    expect(isISODate('2027-02-30')).toBe(false);
    expect(isISODate('28.02.2027')).toBe(false);
    expect(isISODate(null)).toBe(false);
  });

  it('normalizes times to Postgres format', () => {
    expect(toPgTime('9:05')).toBe('09:05:00');
    expect(toPgTime('13.30')).toBe('13:30:00');
    expect(toPgTime('25:00')).toBeNull();
    expect(toPgTime('noon')).toBeNull();
  });

  it('builds due timestamps with a fallback time', () => {
    expect(toDueAt('2027-03-10', null, '23:59')).toBe(new Date(2027, 2, 10, 23, 59).toISOString());
    expect(toDueAt('2027-03-10', '14:00', '23:59')).toBe(new Date(2027, 2, 10, 14, 0).toISOString());
    expect(toDueAt(null, '14:00', '23:59')).toBeNull();
  });

  it('sorts exams and work into grade parts', () => {
    expect(examComponentKind('Final Exam')).toBe('final');
    expect(examComponentKind('Bütünleme')).toBe('final');
    expect(examComponentKind('Midterm 2')).toBe('midterm');
    expect(workKind('Term Project').componentKind).toBe('project');
    expect(workKind('Deney 3').componentKind).toBe('lab');
    expect(workKind('HW 4').componentKind).toBe('homework');
  });
});

describe('planScheduleImport', () => {
  const extraction: ScheduleExtraction = {
    notes: null,
    courses: [
      {
        name: 'Calculus 1',
        code: 'math 101',
        instructor: null,
        credits: null,
        sessions: [
          { weekday: 1, start_time: '09:00', end_time: '10:50', room: 'B204', label: null }, // already exists
          { weekday: 3, start_time: '9:00', end_time: '10:50', room: ' B204 ', label: '' },
          { weekday: 8, start_time: '09:00', end_time: '10:00', room: null, label: null }, // bad weekday
        ],
      },
      {
        name: 'Physics I',
        code: null,
        instructor: 'Dr. Kaya',
        credits: 3,
        sessions: [
          { weekday: 2, start_time: '13:00', end_time: '12:00', room: null, label: null }, // ends before start
          { weekday: 2, start_time: '13:00', end_time: '14:50', room: null, label: 'Lab' },
          { weekday: 2, start_time: '13:00', end_time: '14:50', room: null, label: 'Lab' }, // duplicate
        ],
      },
      { name: '  ', code: null, instructor: null, credits: null, sessions: [] },
    ],
  };

  it('matches existing courses by code and adds only missing, valid class times', () => {
    const [math, physics] = planScheduleImport(extraction, [calc], [existingSession]);

    expect(math.existingCourseId).toBe('calc');
    expect(math.sessions).toEqual([
      { weekday: 3, start_time: '09:00:00', end_time: '10:50:00', room: 'B204', label: null },
    ]);
    expect(math.skipped).toBe(2);

    expect(physics.existingCourseId).toBeNull();
    expect(physics.sessions).toHaveLength(1);
    expect(physics.skipped).toBe(2);
  });

  it('drops courses without a name', () => {
    expect(planScheduleImport(extraction, [], [])).toHaveLength(2);
  });
});

describe('planSyllabusImport', () => {
  const syllabus: SyllabusExtraction = {
    course_name: 'Calculus I',
    course_code: 'MATH 101',
    instructor: null,
    credits: 4,
    absence_limit: 0,
    grade_components: [
      { name: 'Midterm', kind: 'midterm', weight: 30 },
      { name: 'Homework', kind: 'homework', weight: 20 },
      { name: 'Final', kind: 'final', weight: 50 },
    ],
    exams: [
      { title: 'Midterm', date: '2027-04-07', time: '10:00', location: 'Hall A' },
      { title: 'Final', date: null, time: null, location: null },
    ],
    assignments: [{ title: 'HW 1', date: '2027-03-01', time: null, location: null }],
    notes: null,
  };

  it('keeps complete weights and turns dated items into drafts', () => {
    const plan = planSyllabusImport(syllabus);
    expect(plan.credits).toBe(4);
    expect(plan.absenceLimit).toBeNull(); // 0 is not a usable limit
    expect(plan.componentsComplete).toBe(true);
    expect(plan.assessments.map((a) => [a.title, a.componentKind, a.due_at !== null])).toEqual([
      ['Midterm', 'midterm', true],
      ['Final', 'final', false],
      ['HW 1', 'homework', true],
    ]);
  });

  it('flags weights that do not add up to 100%', () => {
    const plan = planSyllabusImport({ ...syllabus, grade_components: syllabus.grade_components.slice(0, 2) });
    expect(plan.componentsComplete).toBe(false);
  });

  it('skips items the course already has', () => {
    const plan = planSyllabusImport(syllabus);
    const existing = [{ title: 'hw 1' } as Assessment];
    expect(newAssessments(plan.assessments, existing).map((a) => a.title)).toEqual(['Midterm', 'Final']);
  });
});

describe('planCalendarImport', () => {
  const existing: SemesterPeriod[] = [
    { id: 'p', user_id: 'u', semester_id: 'sem', kind: 'holiday', name: 'Republic Day', start_date: '2026-10-29', end_date: '2026-10-29' },
  ];

  it('keeps valid new periods and the semester dates', () => {
    const plan = planCalendarImport(
      {
        semester_name: 'Fall 2026',
        semester_start: '2026-09-21',
        semester_end: '2027-01-15',
        periods: [
          { kind: 'holiday', name: 'Republic Day', start_date: '2026-10-29', end_date: '2026-10-29' }, // exists
          { kind: 'exam_week', name: 'Midterms', start_date: '2026-11-09', end_date: '2026-11-13' },
          { kind: 'break', name: 'Bad', start_date: '2026-12-10', end_date: '2026-12-01' }, // reversed
        ],
        notes: null,
      },
      existing,
    );
    expect(plan.start).toBe('2026-09-21');
    expect(plan.end).toBe('2027-01-15');
    expect(plan.periods.map((p) => p.name)).toEqual(['Midterms']);
    expect(plan.skipped).toBe(2);
  });

  it('drops an end date before the start date', () => {
    const plan = planCalendarImport(
      { semester_name: null, semester_start: '2027-02-15', semester_end: '2027-01-01', periods: [], notes: null },
      [],
    );
    expect(plan.end).toBeNull();
  });
});
