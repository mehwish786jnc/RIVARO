import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserProfile, UpdateProfileInput } from '@rivaro/shared';
import { api } from '@/lib/api';
import { useAuth } from './AuthProvider';

/** Fetches the authenticated user's profile from the API (/api/auth/me). */
export function useProfile() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['profile'],
    enabled: isAuthenticated,
    queryFn: async () => {
      const { data } = await api.get<{ user: UserProfile }>('/auth/me');
      return data.user;
    },
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdateProfileInput) => {
      const { data } = await api.put<{ user: UserProfile }>('/auth/me', input);
      return data.user;
    },
    onSuccess: (user) => qc.setQueryData(['profile'], user),
  });
}
