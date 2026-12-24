import {
  componentScore,
  courseGrade,
  DEFAULT_LETTER_SCALE,
  formatScore,
  letterFor,
  parseGradeTemplate,
  parseLetterScale,
  requiredScore,
  semesterGpa,
  letterScaleProblem,
  templateProblem,
  US_LETTER_SCALE,
  upcomingAssessments,
  type Assessment,
  type GradeComponent,
} from '../grades';

function component(id: string, kind: GradeComponent['kind'], weight: number, score: number | null = null): GradeComponent {
  return { id, course_id: 'c', user_id: 'u', name: id, kind, weight, score, position: 0 };
}

function item(id: string, componentId: string, score: number | null, max = 100, replaces: string | null = null): Assessment {
  return {
    id,
    component_id: componentId,
    course_id: 'c',
    user_id: 'u',
    kind: 'homework',
    title: id,
    due_at: null,
    location: null,
    submitted: score !== null,
    score,
    max_score: max,
    replaces_assessment_id: replaces,
    created_at: '',
  };
}

// The user's usual template: Midterm 15, Homework 15, Attendance 10, Class performance 10, Final 50.
const template = [
  component('midterm', 'midterm', 15),
  component('homework', 'homework', 15),
  component('attendance', 'attendance', 10),
  component('performance', 'class_performance', 10),
  component('final', 'final', 50),
];

describe('componentScore', () => {
  it('averages scored items as percentages', () => {
    const items = [item('hw1', 'homework', 80), item('hw2', 'homework', 18, 20), item('hw3', 'homework', null)];
    expect(componentScore(template[1], items)).toBe(85); // (80 + 90) / 2
  });

  it('uses the score typed on the component when it has no scored items', () => {
    expect(componentScore(component('attendance', 'attendance', 10, 95), [])).toBe(95);
    expect(componentScore(template[0], [])).toBeNull();
  });

  it('lets a makeup exam replace the original score', () => {
    const items = [item('mid', 'midterm', 40), item('makeup', 'midterm', 75, 100, 'mid')];
    expect(componentScore(template[0], items)).toBe(75);
  });

  it('keeps the original when the makeup has no score yet', () => {
    const items = [item('mid', 'midterm', 40), item('makeup', 'midterm', null, 100, 'mid')];
    expect(componentScore(template[0], items)).toBe(40);
  });
});

describe('courseGrade', () => {
  it('weights graded components and reports the average so far', () => {
    const components = [...template];
    components[2] = component('attendance', 'attendance', 10, 100);
    const items = [item('mid', 'midterm', 70), item('hw1', 'homework', 90)];
    const grade = courseGrade(components, items);

    // 15×0.70 + 15×0.90 + 10×1.00 = 10.5 + 13.5 + 10 = 34 points out of 40 graded.
    expect(grade.earned).toBeCloseTo(34);
    expect(grade.gradedWeight).toBe(40);
    expect(grade.totalWeight).toBe(100);
    expect(grade.average).toBeCloseTo(85);
  });

  it('has no average before anything is graded', () => {
    expect(courseGrade(template, []).average).toBeNull();
  });
});

describe('requiredScore', () => {
  const grade = { earned: 34, gradedWeight: 40, totalWeight: 100, average: 85 };

  it('computes the average needed on the remaining 60 points', () => {
    const result = requiredScore(grade, 80);
    expect(result.status).toBe('possible');
    if (result.status === 'possible') expect(result.score).toBeCloseTo(76.67, 1); // (80 − 34) / 60
  });

  it('reports secured, impossible and nothing-left', () => {
    expect(requiredScore(grade, 30)).toEqual({ status: 'secured' });
    expect(requiredScore(grade, 95)).toEqual({ status: 'impossible' });
    expect(requiredScore({ earned: 70, gradedWeight: 100, totalWeight: 100, average: 70 }, 80)).toEqual({
      status: 'nothing-left',
    });
  });
});

describe('letter scale', () => {
  it('maps scores to the AA–FF scale with inclusive minimums', () => {
    expect(letterFor(90, DEFAULT_LETTER_SCALE).letter).toBe('AA');
    expect(letterFor(89.9, DEFAULT_LETTER_SCALE).letter).toBe('BA');
    expect(letterFor(60, DEFAULT_LETTER_SCALE).letter).toBe('DD');
    expect(letterFor(12, DEFAULT_LETTER_SCALE).letter).toBe('FF');
  });

  it('parses a stored scale and sorts it high to low', () => {
    const scale = parseLetterScale([
      { letter: 'B', min: 70, points: 3 },
      { letter: 'A', min: 85, points: 4 },
      { letter: 'F', min: 0, points: 0 },
    ]);
    expect(scale.map((grade) => grade.letter)).toEqual(['A', 'B', 'F']);
  });

  it('falls back to AA–FF for unusable JSON', () => {
    expect(parseLetterScale(null)).toBe(DEFAULT_LETTER_SCALE);
    expect(parseLetterScale([{ nope: true }])).toBe(DEFAULT_LETTER_SCALE);
  });
});

describe('parseGradeTemplate', () => {
  it('keeps valid entries and drops unknown kinds', () => {
    expect(
      parseGradeTemplate([
        { name: 'Midterm', kind: 'midterm', weight: 15 },
        { name: 'Bogus', kind: 'nonsense', weight: 10 },
      ]),
    ).toEqual([{ name: 'Midterm', kind: 'midterm', weight: 15 }]);
  });
});

describe('semesterGpa', () => {
  it('weights letter points by credits and skips ungraded or creditless courses', () => {
    const gpa = semesterGpa([
      { credits: 4, average: 92, scale: DEFAULT_LETTER_SCALE }, // AA 4.0
      { credits: 2, average: 81, scale: DEFAULT_LETTER_SCALE }, // BB 3.0
      { credits: 3, average: null, scale: DEFAULT_LETTER_SCALE },
      { credits: null, average: 50, scale: DEFAULT_LETTER_SCALE },
    ]);
    expect(gpa).toBeCloseTo((4 * 4 + 2 * 3) / 6);
  });

  it('is null with no graded courses', () => {
    expect(semesterGpa([])).toBeNull();
  });
});

describe('formatScore', () => {
  it('shows whole numbers plainly and others to one decimal', () => {
    expect(formatScore(85)).toBe('85');
    expect(formatScore(76.666)).toBe('76.7');
  });
});

describe('upcomingAssessments', () => {
  const now = new Date('2027-03-01T12:00:00Z');
  const due = (id: string, iso: string, extra: Partial<Assessment> = {}) => ({
    ...item(id, 'homework', null),
    submitted: false,
    due_at: iso,
    ...extra,
  });

  it('keeps unsubmitted work and ungraded exams in the window, soonest first', () => {
    const result = upcomingAssessments(
      [
        due('later', '2027-03-05T10:00:00Z'),
        due('soon', '2027-03-02T10:00:00Z'),
        due('done', '2027-03-03T10:00:00Z', { submitted: true }),
        due('exam', '2027-03-04T10:00:00Z', { kind: 'exam', submitted: true }),
        due('graded-exam', '2027-03-04T10:00:00Z', { kind: 'exam', score: 80 }),
        due('past', '2027-02-28T10:00:00Z'),
        due('far', '2027-03-20T10:00:00Z'),
      ],
      now,
      7,
    );
    expect(result.map((a) => a.id)).toEqual(['soon', 'exam', 'later']);
  });
});

describe('letterScaleProblem', () => {
  it('accepts both presets', () => {
    expect(letterScaleProblem(DEFAULT_LETTER_SCALE)).toBeNull();
    expect(letterScaleProblem(US_LETTER_SCALE)).toBeNull();
  });

  it('rejects broken scales', () => {
    expect(letterScaleProblem([{ letter: 'A', min: 0, points: 4 }])).toMatch(/at least two/);
    expect(letterScaleProblem([{ letter: 'A', min: 90, points: 4 }, { letter: 'a', min: 0, points: 0 }])).toMatch(/unique/);
    expect(letterScaleProblem([{ letter: 'A', min: 90, points: 4 }, { letter: 'F', min: 10, points: 0 }])).toMatch(/start at 0/);
    expect(letterScaleProblem([{ letter: 'A', min: 90, points: 2 }, { letter: 'F', min: 0, points: 3 }])).toMatch(/fewer points/);
    expect(letterScaleProblem([{ letter: 'A', min: 50, points: 4 }, { letter: 'B', min: 50, points: 3 }, { letter: 'F', min: 0, points: 0 }])).toMatch(/same minimum/);
  });
});

describe('templateProblem', () => {
  it('requires names and weights adding up to 100', () => {
    expect(templateProblem([{ name: 'Midterm', kind: 'midterm', weight: 40 }, { name: 'Final', kind: 'final', weight: 60 }])).toBeNull();
    expect(templateProblem([{ name: 'Midterm', kind: 'midterm', weight: 40 }])).toBe('Weights add up to 40%, not 100%.');
    expect(templateProblem([{ name: ' ', kind: 'final', weight: 100 }])).toMatch(/name/);
    expect(templateProblem([])).toMatch(/at least one/);
  });
});
