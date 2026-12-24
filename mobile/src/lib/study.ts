import { useMutation, useQuery } from '@tanstack/react-query';

import { currentUserId, unwrap, unwrapMaybe } from './data';
import type { Tables } from './database.types';
import { queryClient } from './query-client';
import { supabase } from './supabase';

export type StudySession = Tables<'study_sessions'>;

export type PlannedSession = {
  date: string;
  start_time: string;
  duration_minutes: number;
  topic: string;
  tasks: string;
};

export type StudyPlan = {
  assessment_id: string;
  course_id: string;
  summary: string;
  sessions: PlannedSession[];
};

const studyKey = ['study_sessions'] as const;

export function useStudySessions() {
  return useQuery({
    queryKey: studyKey,
    queryFn: async (): Promise<StudySession[]> =>
      unwrap(await supabase.from('study_sessions').select('*').order('study_date').order('start_time')),
  });
}

/** Save an accepted plan. Replaces any earlier plan for the same exam. */
export function useSavePlan() {
  return useMutation({
    mutationFn: async ({ plan, sessions }: { plan: StudyPlan; sessions: PlannedSession[] }) => {
      const user_id = await currentUserId();
      unwrapMaybe(await supabase.from('study_sessions').delete().eq('assessment_id', plan.assessment_id));
      if (sessions.length === 0) return;
      unwrapMaybe(
        await supabase.from('study_sessions').insert(
          sessions.map((session) => ({
            user_id,
            course_id: plan.course_id,
            assessment_id: plan.assessment_id,
            study_date: session.date,
            start_time: `${session.start_time}:00`,
            duration_minutes: session.duration_minutes,
            topic: session.topic,
            tasks: session.tasks || null,
          })),
        ),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: studyKey }),
  });
}

export function useToggleStudyDone() {
  return useMutation({
    mutationFn: async (session: StudySession) => {
      unwrapMaybe(await supabase.from('study_sessions').update({ done: !session.done }).eq('id', session.id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: studyKey }),
  });
}

export function useDeleteStudySession() {
  return useMutation({
    mutationFn: async (id: string) => {
      unwrapMaybe(await supabase.from('study_sessions').delete().eq('id', id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: studyKey }),
  });
}
