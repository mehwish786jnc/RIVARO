import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AssessmentView,
  AttemptView,
  AttemptResultView,
  AssessmentListItemView,
  SaveAnswersInput,
  SubmitAttemptInput,
} from '@rivaro/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';

const keys = {
  assessment: (topicId: string) => ['assessment', topicId] as const,
  attempt: (attemptId: string) => ['attempt', attemptId] as const,
  list: ['assessments'] as const,
};

/** The assessment overview for a topic (null until one is generated). */
export function useAssessment(topicId: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: keys.assessment(topicId ?? 'none'),
    enabled: isAuthenticated && Boolean(topicId),
    queryFn: async () => {
      const { data } = await api.get<{ assessment: AssessmentView | null }>(
        `/topics/${topicId}/assessment`,
      );
      return data.assessment;
    },
  });
}

/** Generates (or regenerates) the assessment. Slow — triggers AI. */
export function useGenerateAssessment(topicId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { questionCount?: number; regenerate?: boolean } = {}) => {
      const { data } = await api.post<{ assessment: AssessmentView }>(
        `/topics/${topicId}/assessment`,
        body,
      );
      return data.assessment;
    },
    onSuccess: (assessment) => qc.setQueryData(keys.assessment(topicId), assessment),
  });
}

/** Starts a new attempt or resumes the in-progress one. */
export function useStartAttempt(topicId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ attempt: AttemptView }>(
        `/topics/${topicId}/assessment/attempts`,
      );
      return data.attempt;
    },
    onSuccess: (attempt) => {
      qc.setQueryData(keys.attempt(attempt.id), { attempt });
    },
  });
}

/** Loads an attempt: in-progress (`attempt`) or submitted results (`result`). */
export function useAttempt(attemptId: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: keys.attempt(attemptId ?? 'none'),
    enabled: isAuthenticated && Boolean(attemptId),
    queryFn: async () => {
      const { data } = await api.get<{ attempt?: AttemptView; result?: AttemptResultView }>(
        `/attempts/${attemptId}`,
      );
      return data;
    },
  });
}

/** Autosaves the current answers for an in-progress attempt (resume support). */
export function useSaveAnswers(attemptId: string) {
  return useMutation({
    mutationFn: async (body: SaveAnswersInput) => {
      const { data } = await api.put<{ attempt: AttemptView }>(
        `/attempts/${attemptId}/answers`,
        body,
      );
      return data.attempt;
    },
  });
}

/** Submits an attempt for server-authoritative scoring. */
export function useSubmitAttempt(attemptId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: SubmitAttemptInput) => {
      const { data } = await api.post<{ result: AttemptResultView }>(
        `/attempts/${attemptId}/submit`,
        body,
      );
      return data.result;
    },
    onSuccess: (result) => {
      qc.setQueryData(keys.attempt(attemptId), { result });
      qc.invalidateQueries({ queryKey: keys.assessment(result.topicId) });
      qc.invalidateQueries({ queryKey: keys.list });
      // Topic status may have changed (COMPLETED / NEEDS_REVISION).
      qc.invalidateQueries({ queryKey: ['plan'] });
      qc.invalidateQueries({ queryKey: ['topic', result.topicId] });
    },
  });
}

/** Lists every assessment the user has (the `/assessments` hub). */
export function useAssessments() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: keys.list,
    enabled: isAuthenticated,
    queryFn: async () => {
      const { data } = await api.get<{ assessments: AssessmentListItemView[] }>('/assessments');
      return data.assessments;
    },
  });
}
