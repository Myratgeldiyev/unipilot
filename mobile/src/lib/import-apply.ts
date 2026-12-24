/** Save confirmed document-import results. Pure planning lives in document-import.ts. */
import { createCourse, currentUserId, queryKeys, unwrap, unwrapMaybe } from './data';
import { componentFor, type CalendarPlan, type CoursePlan, type SyllabusPlan, type AssessmentDraft } from './document-import';
import type { GradeComponent } from './grades';
import { queryClient } from './query-client';
import type { Course, Semester } from './schedule';
import { supabase } from './supabase';
import { COURSE_COLORS } from '@/theme';

export async function applySchedule(semesterId: string, plans: CoursePlan[], existingCount: number) {
  const user_id = await currentUserId();

  for (const [index, plan] of plans.entries()) {
    const courseId =
      plan.existingCourseId ??
      (
        await createCourse({
          semester_id: semesterId,
          name: plan.extracted.name.trim(),
          code: plan.extracted.code?.trim() || null,
          instructor: plan.extracted.instructor?.trim() || null,
          credits: plan.extracted.credits && plan.extracted.credits > 0 ? plan.extracted.credits : null,
          // Spread new courses across the palette so they are easy to tell apart.
          color: COURSE_COLORS[(existingCount + index) % COURSE_COLORS.length].hex,
        })
      ).id;

    if (plan.sessions.length > 0) {
      unwrapMaybe(
        await supabase
          .from('course_sessions')
          .insert(plan.sessions.map((session) => ({ ...session, course_id: courseId, user_id }))),
      );
    }
  }

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.courses(semesterId) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.sessions }),
    queryClient.invalidateQueries({ queryKey: queryKeys.components }),
  ]);
}

type SyllabusChoices = {
  replaceComponents: boolean;
  applyCredits: boolean;
  applyAbsenceLimit: boolean;
  assessments: AssessmentDraft[];
};

export async function applySyllabus(course: Course, plan: SyllabusPlan, choices: SyllabusChoices) {
  const user_id = await currentUserId();

  const courseUpdate: { credits?: number; absence_limit?: number } = {};
  if (choices.applyCredits && plan.credits !== null) courseUpdate.credits = plan.credits;
  if (choices.applyAbsenceLimit && plan.absenceLimit !== null) courseUpdate.absence_limit = plan.absenceLimit;
  if (Object.keys(courseUpdate).length > 0) {
    unwrapMaybe(await supabase.from('courses').update(courseUpdate).eq('id', course.id));
  }

  let components: GradeComponent[] = unwrap(
    await supabase.from('grade_components').select('*').eq('course_id', course.id).order('position'),
  );

  if (choices.replaceComponents && plan.components.length > 0) {
    // Deleting a part unlinks its items (component_id is set null), so nothing else is lost.
    unwrapMaybe(await supabase.from('grade_components').delete().eq('course_id', course.id));
    components = unwrap(
      await supabase
        .from('grade_components')
        .insert(plan.components.map((part, position) => ({ ...part, position, course_id: course.id, user_id })))
        .select(),
    );
  }

  if (choices.assessments.length > 0) {
    unwrapMaybe(
      await supabase.from('assessments').insert(
        choices.assessments.map((draft) => ({
          course_id: course.id,
          user_id,
          component_id: componentFor(draft.componentKind, components)?.id ?? null,
          kind: draft.kind,
          title: draft.title,
          due_at: draft.due_at,
          location: draft.location,
        })),
      ),
    );
  }

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.courses(course.semester_id) }),
    queryClient.invalidateQueries({ queryKey: queryKeys.components }),
    queryClient.invalidateQueries({ queryKey: queryKeys.assessments }),
  ]);
}

type CalendarChoices = { applyDates: boolean; periods: CalendarPlan['periods'] };

/** Update the active semester's dates (or create the semester) and add holidays, breaks and exam weeks. */
export async function applyCalendar(semester: Semester | null, plan: CalendarPlan, choices: CalendarChoices) {
  const user_id = await currentUserId();
  let target = semester;

  if (!target) {
    if (!plan.start || !plan.end) throw new Error('The calendar has no semester dates. Set up the semester first.');
    target = unwrap(
      await supabase
        .from('semesters')
        .insert({ user_id, name: plan.semesterName ?? 'Semester', start_date: plan.start, end_date: plan.end })
        .select()
        .single(),
    );
  } else if (choices.applyDates && (plan.start || plan.end)) {
    const start = plan.start ?? target.start_date;
    const end = plan.end ?? target.end_date;
    if (end >= start) {
      unwrapMaybe(await supabase.from('semesters').update({ start_date: start, end_date: end }).eq('id', target.id));
    }
  }

  if (choices.periods.length > 0) {
    const semesterId = target.id;
    unwrapMaybe(
      await supabase
        .from('semester_periods')
        .insert(choices.periods.map((period) => ({ ...period, semester_id: semesterId, user_id }))),
    );
  }

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.activeSemester }),
    queryClient.invalidateQueries({ queryKey: queryKeys.periods(target.id) }),
  ]);
}
