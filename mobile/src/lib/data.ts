import { useMutation, useQuery } from '@tanstack/react-query';

import type { AttendanceRecord } from './attendance';
import type { TablesInsert, TablesUpdate } from './database.types';
import { parseGradeTemplate, type Assessment, type GradeComponent } from './grades';
import { queryClient } from './query-client';
import type { Course, CourseSession, Semester, SemesterPeriod } from './schedule';
import { supabase } from './supabase';

export const queryKeys = {
  profile: ['profile'] as const,
  activeSemester: ['semester', 'active'] as const,
  periods: (semesterId: string) => ['periods', semesterId] as const,
  courses: (semesterId: string) => ['courses', semesterId] as const,
  sessions: ['sessions'] as const,
  attendance: ['attendance'] as const,
  components: ['grade_components'] as const,
  assessments: ['assessments'] as const,
};

export async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('You are signed out. Sign in again to save changes.');
  return id;
}

type Result<T> = { data: T; error: { message: string } | null };

/** A row or list that must exist. */
export function unwrap<T>({ data, error }: Result<T>): NonNullable<T> {
  if (error) throw new Error(error.message);
  if (data === null || data === undefined) throw new Error('The server returned no data.');
  return data;
}

/** A row that may legitimately be missing. */
export function unwrapMaybe<T>({ data, error }: Result<T>): T {
  if (error) throw new Error(error.message);
  return data;
}

// ---- Reads ----

export function useProfile() {
  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: async () => unwrap(await supabase.from('profiles').select('*').single()),
  });
}

export function useActiveSemester() {
  return useQuery({
    queryKey: queryKeys.activeSemester,
    queryFn: async (): Promise<Semester | null> =>
      unwrapMaybe(await supabase.from('semesters').select('*').is('archived_at', null).maybeSingle()),
  });
}

export function usePeriods(semesterId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.periods(semesterId ?? ''),
    enabled: !!semesterId,
    queryFn: async (): Promise<SemesterPeriod[]> =>
      unwrap(
        await supabase.from('semester_periods').select('*').eq('semester_id', semesterId!).order('start_date'),
      ),
  });
}

export function useCourses(semesterId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.courses(semesterId ?? ''),
    enabled: !!semesterId,
    queryFn: async (): Promise<Course[]> =>
      unwrap(await supabase.from('courses').select('*').eq('semester_id', semesterId!).order('name')),
  });
}

export function useSessions() {
  return useQuery({
    queryKey: queryKeys.sessions,
    queryFn: async (): Promise<CourseSession[]> =>
      unwrap(await supabase.from('course_sessions').select('*').order('weekday').order('start_time')),
  });
}

/** Everything the Today and Calendar screens need, scoped to the active semester. */
export function useSchedule() {
  const semesterQuery = useActiveSemester();
  const semester = semesterQuery.data ?? null;
  const periodsQuery = usePeriods(semester?.id);
  const coursesQuery = useCourses(semester?.id);
  const sessionsQuery = useSessions();

  const courses = coursesQuery.data ?? [];
  const courseIds = new Set(courses.map((course) => course.id));

  return {
    semester,
    periods: periodsQuery.data ?? [],
    courses,
    sessions: (sessionsQuery.data ?? []).filter((session) => courseIds.has(session.course_id)),
    isLoading: semesterQuery.isLoading || (!!semester && (coursesQuery.isLoading || sessionsQuery.isLoading)),
    error: semesterQuery.error ?? coursesQuery.error ?? sessionsQuery.error ?? periodsQuery.error,
    refetch: () => Promise.all([semesterQuery.refetch(), periodsQuery.refetch(), coursesQuery.refetch(), sessionsQuery.refetch()]),
  };
}

// ---- Writes ----

type SemesterInput = Pick<TablesInsert<'semesters'>, 'name' | 'start_date' | 'end_date'>;

export function useSaveSemester() {
  return useMutation({
    mutationFn: async ({ id, ...values }: SemesterInput & { id?: string }) => {
      if (id) return unwrap(await supabase.from('semesters').update(values).eq('id', id).select().single());
      const user_id = await currentUserId();
      return unwrap(await supabase.from('semesters').insert({ ...values, user_id }).select().single());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.activeSemester }),
  });
}

export type CourseInput = Omit<TablesInsert<'courses'>, 'id' | 'user_id' | 'created_at'>;

/** Insert a course and give it the user's grade template (Midterm 15%, Homework 15%, …). */
export async function createCourse(values: CourseInput): Promise<Course> {
  const user_id = await currentUserId();
  const course = unwrap(await supabase.from('courses').insert({ ...values, user_id }).select().single());

  const profile = unwrapMaybe(await supabase.from('profiles').select('grade_template').maybeSingle());
  const template = parseGradeTemplate(profile?.grade_template);
  if (template.length > 0) {
    unwrapMaybe(
      await supabase.from('grade_components').insert(
        template.map((entry, position) => ({ ...entry, position, course_id: course.id, user_id })),
      ),
    );
  }
  return course;
}

export function useSaveCourse() {
  return useMutation({
    mutationFn: async ({ id, ...values }: CourseInput & { id?: string }) => {
      if (id) {
        const update: TablesUpdate<'courses'> = values;
        return unwrap(await supabase.from('courses').update(update).eq('id', id).select().single());
      }
      return createCourse(values);
    },
    onSuccess: (course) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.courses(course.semester_id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.components });
    },
  });
}

export function useDeleteCourse() {
  return useMutation({
    mutationFn: async (course: Course) => {
      unwrapMaybe(await supabase.from('courses').delete().eq('id', course.id));
      return course;
    },
    onSuccess: (course) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.courses(course.semester_id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.sessions });
    },
  });
}

export type SessionInput = Omit<TablesInsert<'course_sessions'>, 'id' | 'user_id'>;

export function useSaveSession() {
  return useMutation({
    mutationFn: async ({ id, ...values }: SessionInput & { id?: string }) => {
      if (id) return unwrap(await supabase.from('course_sessions').update(values).eq('id', id).select().single());
      const user_id = await currentUserId();
      return unwrap(await supabase.from('course_sessions').insert({ ...values, user_id }).select().single());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sessions }),
  });
}

export function useDeleteSession() {
  return useMutation({
    mutationFn: async (id: string) => {
      unwrapMaybe(await supabase.from('course_sessions').delete().eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sessions }),
  });
}

// ---- Attendance ----

export function useAttendance() {
  return useQuery({
    queryKey: queryKeys.attendance,
    queryFn: async (): Promise<AttendanceRecord[]> =>
      unwrap(await supabase.from('attendance_records').select('*').order('occurred_on', { ascending: false })),
  });
}

export type AttendanceInput = Pick<AttendanceRecord, 'course_id' | 'session_id' | 'occurred_on' | 'status'>;

/** Insert or change the answer for one class meeting. Also used by notification actions. */
export async function recordAttendance(input: AttendanceInput) {
  const user_id = await currentUserId();
  unwrapMaybe(
    await supabase
      .from('attendance_records')
      .upsert({ ...input, user_id }, { onConflict: 'session_id,occurred_on' }),
  );
  await queryClient.invalidateQueries({ queryKey: queryKeys.attendance });
}

export function useRecordAttendance() {
  return useMutation({ mutationFn: recordAttendance });
}

export function useClearAttendance() {
  return useMutation({
    mutationFn: async (id: string) => {
      unwrapMaybe(await supabase.from('attendance_records').delete().eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.attendance }),
  });
}

// ---- Grades ----

export function useGradeComponents() {
  return useQuery({
    queryKey: queryKeys.components,
    queryFn: async (): Promise<GradeComponent[]> =>
      unwrap(await supabase.from('grade_components').select('*').order('position')),
  });
}

export function useAssessments() {
  return useQuery({
    queryKey: queryKeys.assessments,
    queryFn: async (): Promise<Assessment[]> =>
      unwrap(await supabase.from('assessments').select('*').order('due_at', { nullsFirst: false })),
  });
}

export type ComponentInput = Omit<TablesInsert<'grade_components'>, 'id' | 'user_id'>;

export function useSaveComponent() {
  return useMutation({
    mutationFn: async ({ id, ...values }: ComponentInput & { id?: string }) => {
      if (id) return unwrap(await supabase.from('grade_components').update(values).eq('id', id).select().single());
      const user_id = await currentUserId();
      return unwrap(await supabase.from('grade_components').insert({ ...values, user_id }).select().single());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.components }),
  });
}

export function useDeleteComponent() {
  return useMutation({
    mutationFn: async (id: string) => {
      unwrapMaybe(await supabase.from('grade_components').delete().eq('id', id));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.components });
      queryClient.invalidateQueries({ queryKey: queryKeys.assessments });
    },
  });
}

export type AssessmentInput = Omit<TablesInsert<'assessments'>, 'id' | 'user_id' | 'created_at'>;

export function useSaveAssessment() {
  return useMutation({
    mutationFn: async ({ id, ...values }: AssessmentInput & { id?: string }) => {
      if (id) return unwrap(await supabase.from('assessments').update(values).eq('id', id).select().single());
      const user_id = await currentUserId();
      return unwrap(await supabase.from('assessments').insert({ ...values, user_id }).select().single());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.assessments }),
  });
}

export function useDeleteAssessment() {
  return useMutation({
    mutationFn: async (id: string) => {
      unwrapMaybe(await supabase.from('assessments').delete().eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.assessments }),
  });
}

// ---- Profile ----

export function useUpdateProfile() {
  return useMutation({
    mutationFn: async (values: TablesUpdate<'profiles'>) => {
      const id = await currentUserId();
      return unwrap(await supabase.from('profiles').update(values).eq('id', id).select().single());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
  });
}

/** Archive the active semester so a new one can be created. Its data stays in the database. */
export function useArchiveSemester() {
  return useMutation({
    mutationFn: async (semesterId: string) => {
      unwrapMaybe(
        await supabase.from('semesters').update({ archived_at: new Date().toISOString() }).eq('id', semesterId),
      );
    },
    onSuccess: async () => {
      // Clear it right away so the new-semester form never opens on the archived one.
      queryClient.setQueryData(queryKeys.activeSemester, null);
      await queryClient.invalidateQueries();
    },
  });
}
