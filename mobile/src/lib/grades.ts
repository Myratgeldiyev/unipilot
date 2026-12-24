import type { Enums, Json, Tables } from './database.types';

export type GradeComponent = Tables<'grade_components'>;
export type Assessment = Tables<'assessments'>;
export type GradeComponentKind = Enums<'grade_component_kind'>;
export type AssessmentKind = Enums<'assessment_kind'>;

export type LetterGrade = { letter: string; min: number; points: number };
export type TemplateComponent = { name: string; kind: GradeComponentKind; weight: number };

export const COMPONENT_KINDS: { value: GradeComponentKind; label: string }[] = [
  { value: 'midterm', label: 'Midterm' },
  { value: 'final', label: 'Final' },
  { value: 'homework', label: 'Homework' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'class_performance', label: 'Class performance' },
  { value: 'project', label: 'Project' },
  { value: 'lab', label: 'Lab / Experiment' },
  { value: 'quiz', label: 'Quiz' },
  { value: 'other', label: 'Other' },
];

/** The kind of item a component collects, e.g. a Homework component holds homework assignments. */
export function assessmentKindFor(kind: GradeComponentKind): AssessmentKind {
  switch (kind) {
    case 'midterm':
    case 'final':
      return 'exam';
    case 'homework':
    case 'project':
    case 'lab':
    case 'quiz':
      return kind;
    default:
      return 'other';
  }
}

/** Attendance and class performance are one score from the instructor, not a list of items. */
export function isSingleScoreKind(kind: GradeComponentKind): boolean {
  return kind === 'attendance' || kind === 'class_performance';
}

export const DEFAULT_LETTER_SCALE: LetterGrade[] = [
  { letter: 'AA', min: 90, points: 4.0 },
  { letter: 'BA', min: 85, points: 3.5 },
  { letter: 'BB', min: 80, points: 3.0 },
  { letter: 'CB', min: 75, points: 2.5 },
  { letter: 'CC', min: 70, points: 2.0 },
  { letter: 'DC', min: 65, points: 1.5 },
  { letter: 'DD', min: 60, points: 1.0 },
  { letter: 'FF', min: 0, points: 0.0 },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Read a letter scale from JSON, sorted high to low. Falls back to AA–FF if the JSON is unusable. */
export function parseLetterScale(json: Json | null | undefined): LetterGrade[] {
  if (!Array.isArray(json)) return DEFAULT_LETTER_SCALE;
  const scale = json.flatMap((entry) =>
    isRecord(entry) &&
    typeof entry.letter === 'string' &&
    typeof entry.min === 'number' &&
    typeof entry.points === 'number'
      ? [{ letter: entry.letter, min: entry.min, points: entry.points }]
      : [],
  );
  return scale.length > 0 ? scale.sort((a, b) => b.min - a.min) : DEFAULT_LETTER_SCALE;
}

export function parseGradeTemplate(json: Json | null | undefined): TemplateComponent[] {
  if (!Array.isArray(json)) return [];
  const kinds = new Set(COMPONENT_KINDS.map((kind) => kind.value));
  return json.flatMap((entry) =>
    isRecord(entry) &&
    typeof entry.name === 'string' &&
    typeof entry.weight === 'number' &&
    typeof entry.kind === 'string' &&
    kinds.has(entry.kind as GradeComponentKind)
      ? [{ name: entry.name, kind: entry.kind as GradeComponentKind, weight: entry.weight }]
      : [],
  );
}

export function letterFor(score: number, scale: LetterGrade[]): LetterGrade {
  return scale.find((grade) => score >= grade.min) ?? scale[scale.length - 1];
}

function percent(assessment: Assessment): number {
  return ((assessment.score ?? 0) / assessment.max_score) * 100;
}

/**
 * Score (0–100) of one component: the average of its scored items, or the score typed directly on
 * the component when it has none. A makeup exam replaces the score of the exam it points to.
 */
export function componentScore(component: GradeComponent, assessments: Assessment[]): number | null {
  const items = assessments.filter((item) => item.component_id === component.id);
  const replaced = new Set(
    items.filter((item) => item.replaces_assessment_id && item.score !== null).map((item) => item.replaces_assessment_id),
  );
  const counted = items.filter((item) => item.score !== null && !replaced.has(item.id));

  if (counted.length > 0) {
    return counted.reduce((sum, item) => sum + percent(item), 0) / counted.length;
  }
  return component.score;
}

export type CourseGrade = {
  /** Points earned out of 100 so far (weight × score). */
  earned: number;
  /** Total weight of components that have a score. */
  gradedWeight: number;
  /** Total weight of all components; should be 100. */
  totalWeight: number;
  /** Average over graded work only, 0–100, or null when nothing is graded yet. */
  average: number | null;
};

export function courseGrade(components: GradeComponent[], assessments: Assessment[]): CourseGrade {
  let earned = 0;
  let gradedWeight = 0;
  let totalWeight = 0;

  for (const component of components) {
    totalWeight += component.weight;
    const score = componentScore(component, assessments);
    if (score === null) continue;
    earned += (component.weight * score) / 100;
    gradedWeight += component.weight;
  }

  return {
    earned,
    gradedWeight,
    totalWeight,
    average: gradedWeight > 0 ? (earned / gradedWeight) * 100 : null,
  };
}

export type Requirement =
  | { status: 'secured' }
  | { status: 'possible'; score: number }
  | { status: 'impossible' }
  | { status: 'nothing-left' };

/** Average score needed on every ungraded component to finish with at least `target` points. */
export function requiredScore(grade: CourseGrade, target: number): Requirement {
  const remaining = grade.totalWeight - grade.gradedWeight;
  if (grade.earned >= target) return { status: 'secured' };
  if (remaining <= 0) return { status: 'nothing-left' };

  const score = ((target - grade.earned) / remaining) * 100;
  return score > 100 ? { status: 'impossible' } : { status: 'possible', score };
}

export type GpaEntry = { credits: number | null; average: number | null; scale: LetterGrade[] };

/** Credit-weighted GPA over courses that have both credits and some graded work. */
export function semesterGpa(entries: GpaEntry[]): number | null {
  let points = 0;
  let credits = 0;
  for (const entry of entries) {
    if (entry.average === null || !entry.credits) continue;
    points += letterFor(entry.average, entry.scale).points * entry.credits;
    credits += entry.credits;
  }
  return credits > 0 ? points / credits : null;
}

export function formatScore(score: number): string {
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

/** Unsubmitted homework and ungraded exams due from now through the next `days` days, soonest first. */
export function upcomingAssessments(assessments: Assessment[], now: Date, days: number): Assessment[] {
  const end = new Date(now);
  end.setDate(end.getDate() + days);
  return assessments
    .filter((item) => {
      if (!item.due_at) return false;
      const due = new Date(item.due_at);
      if (due < now || due > end) return false;
      return item.kind === 'exam' ? item.score === null : !item.submitted;
    })
    .sort((a, b) => a.due_at!.localeCompare(b.due_at!));
}

export const US_LETTER_SCALE: LetterGrade[] = [
  { letter: 'A', min: 93, points: 4.0 },
  { letter: 'A-', min: 90, points: 3.7 },
  { letter: 'B+', min: 87, points: 3.3 },
  { letter: 'B', min: 83, points: 3.0 },
  { letter: 'B-', min: 80, points: 2.7 },
  { letter: 'C+', min: 77, points: 2.3 },
  { letter: 'C', min: 73, points: 2.0 },
  { letter: 'C-', min: 70, points: 1.7 },
  { letter: 'D+', min: 67, points: 1.3 },
  { letter: 'D', min: 60, points: 1.0 },
  { letter: 'F', min: 0, points: 0.0 },
];

/** Problems with a letter scale, or null when it can be saved. */
export function letterScaleProblem(scale: LetterGrade[]): string | null {
  if (scale.length < 2) return 'Add at least two letters.';
  if (scale.some((grade) => !grade.letter.trim())) return 'Every row needs a letter.';
  if (new Set(scale.map((grade) => grade.letter.trim().toUpperCase())).size !== scale.length) return 'Letters must be unique.';
  if (scale.some((grade) => grade.min < 0 || grade.min > 100)) return 'Minimum scores must be between 0 and 100.';
  if (scale.some((grade) => grade.points < 0 || grade.points > 4.5)) return 'Points must be between 0 and 4.5.';
  const sorted = [...scale].sort((a, b) => b.min - a.min);
  if (new Set(sorted.map((grade) => grade.min)).size !== sorted.length) return 'Two letters have the same minimum.';
  if (sorted[sorted.length - 1].min !== 0) return 'The lowest letter must start at 0.';
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].points > sorted[i - 1].points) return 'A higher score cannot give fewer points.';
  }
  return null;
}

/** Problems with a grade template, or null when it can be saved. */
export function templateProblem(parts: TemplateComponent[]): string | null {
  if (parts.length === 0) return 'Add at least one grade part.';
  if (parts.some((part) => !part.name.trim())) return 'Every part needs a name.';
  if (parts.some((part) => part.weight < 0 || part.weight > 100)) return 'Weights must be between 0 and 100.';
  const total = parts.reduce((sum, part) => sum + part.weight, 0);
  return Math.abs(total - 100) > 0.01 ? `Weights add up to ${formatScore(total)}%, not 100%.` : null;
}

/** A course's own letter scale, or the student's default when the course has none. */
export function effectiveLetterScale(courseScale: Json | null, defaultScale: Json | null | undefined): LetterGrade[] {
  return parseLetterScale(courseScale ?? defaultScale ?? null);
}
