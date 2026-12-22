import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { JobDescriptionView, UpdateAnalysisInput } from '@rivaro/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';

const keys = {
  all: ['jd'] as const,
  detail: (id: string) => ['jd', id] as const,
};

export interface CreateJDInput {
  file?: File | null;
  title?: string;
  company?: string;
  interviewDate?: string; // YYYY-MM-DD
  dailyHours?: number;
  rawText?: string;
}

/** Lists the current user's job descriptions. */
export function useJobDescriptions() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: keys.all,
    enabled: isAuthenticated,
    queryFn: async () => {
      const { data } = await api.get<{ jobDescriptions: JobDescriptionView[] }>('/jd');
      return data.jobDescriptions;
    },
  });
}

/** Loads one job description with its full text and analysis. */
export function useJobDescription(id: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: keys.detail(id ?? 'none'),
    enabled: isAuthenticated && Boolean(id),
    queryFn: async () => {
      const { data } = await api.get<{ jobDescription: JobDescriptionView }>(`/jd/${id}`);
      return data.jobDescription;
    },
  });
}

/** Creates a JD from a file upload or pasted text (multipart). */
export function useCreateJD() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateJDInput) => {
      const form = new FormData();
      if (input.file) form.append('file', input.file);
      if (input.title) form.append('title', input.title);
      if (input.company) form.append('company', input.company);
      if (input.interviewDate) form.append('interviewDate', input.interviewDate);
      if (input.dailyHours != null) form.append('dailyHours', String(input.dailyHours));
      if (input.rawText) form.append('rawText', input.rawText);
      const { data } = await api.post<{ jobDescription: JobDescriptionView }>('/jd', form);
      return data.jobDescription;
    },
    onSuccess: (jd) => {
      qc.invalidateQueries({ queryKey: keys.all });
      qc.setQueryData(keys.detail(jd.id), jd);
    },
  });
}

export function useDeleteJD() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/jd/${id}`);
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

/** Runs (or re-runs) AI analysis. Slow — the UI shows a dedicated pending state. */
export function useAnalyzeJD(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ jobDescription: JobDescriptionView }>(
        `/jd/${id}/analyze`,
      );
      return data.jobDescription;
    },
    onSuccess: (jd) => {
      qc.setQueryData(keys.detail(id), jd);
      qc.invalidateQueries({ queryKey: keys.all });
    },
  });
}

export function useUpdateAnalysis(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdateAnalysisInput) => {
      const { data } = await api.put<{ jobDescription: JobDescriptionView }>(
        `/jd/${id}/analysis`,
        input,
      );
      return data.jobDescription;
    },
    onSuccess: (jd) => {
      qc.setQueryData(keys.detail(id), jd);
      qc.invalidateQueries({ queryKey: keys.all });
    },
  });
}

export function useApproveAnalysis(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ jobDescription: JobDescriptionView }>(
        `/jd/${id}/analysis/approve`,
      );
      return data.jobDescription;
    },
    onSuccess: (jd) => {
      qc.setQueryData(keys.detail(id), jd);
      qc.invalidateQueries({ queryKey: keys.all });
    },
  });
}
