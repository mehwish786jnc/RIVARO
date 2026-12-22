import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PreparationPlanView, TopicView, TopicStatus } from '@rivaro/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';

const keys = {
  plan: (jdId: string) => ['plan', jdId] as const,
  topic: (topicId: string) => ['topic', topicId] as const,
};

/** Request bodies use string dates (YYYY-MM-DD); the API coerces them. */
export interface GeneratePlanBody {
  startDate?: string;
  interviewDate?: string;
  dailyHours?: number;
  regenerateTopics?: boolean;
}
export interface UpdatePlanBody {
  startDate?: string;
  interviewDate?: string;
  dailyHours?: number;
}

/** Loads the roadmap for a job description (null until one is generated). */
export function usePlan(jdId: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: keys.plan(jdId ?? 'none'),
    enabled: isAuthenticated && Boolean(jdId),
    queryFn: async () => {
      const { data } = await api.get<{ plan: PreparationPlanView | null }>(`/jd/${jdId}/plan`);
      return data.plan;
    },
  });
}

/** Generates (or regenerates) the roadmap. Slow — triggers AI on first run. */
export function useGeneratePlan(jdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: GeneratePlanBody = {}) => {
      const { data } = await api.post<{ plan: PreparationPlanView }>(`/jd/${jdId}/plan`, body);
      return data.plan;
    },
    onSuccess: (plan) => {
      qc.setQueryData(keys.plan(jdId), plan);
    },
  });
}

export function useUpdatePlan(jdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: UpdatePlanBody) => {
      const { data } = await api.put<{ plan: PreparationPlanView }>(`/jd/${jdId}/plan`, body);
      return data.plan;
    },
    onSuccess: (plan) => qc.setQueryData(keys.plan(jdId), plan),
  });
}

export function useReplan(jdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ plan: PreparationPlanView }>(`/jd/${jdId}/plan/replan`);
      return data.plan;
    },
    onSuccess: (plan) => qc.setQueryData(keys.plan(jdId), plan),
  });
}

/** Loads one topic with its subtopics and any generated learning content. */
export function useTopic(topicId: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: keys.topic(topicId ?? 'none'),
    enabled: isAuthenticated && Boolean(topicId),
    queryFn: async () => {
      const { data } = await api.get<{ topic: TopicView }>(`/topics/${topicId}`);
      return data.topic;
    },
  });
}

/** Generates learning content for a topic (lazy, slow). */
export function useGenerateLearning(topicId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (force: boolean) => {
      const { data } = await api.post<{ topic: TopicView }>(
        `/topics/${topicId}/learn${force ? '?force=true' : ''}`,
      );
      return data.topic;
    },
    onSuccess: (topic) => {
      qc.setQueryData(keys.topic(topicId), topic);
      // Status may have moved to IN_PROGRESS — refresh any roadmap views.
      qc.invalidateQueries({ queryKey: ['plan'] });
    },
  });
}

export function useSetTopicProgress(topicId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (status: TopicStatus) => {
      const { data } = await api.put<{ topic: TopicView }>(`/topics/${topicId}/progress`, {
        status,
      });
      return data.topic;
    },
    onSuccess: (topic) => {
      qc.setQueryData(keys.topic(topicId), topic);
      qc.invalidateQueries({ queryKey: ['plan'] });
    },
  });
}
