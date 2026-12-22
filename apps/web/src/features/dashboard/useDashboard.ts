import { useQuery } from '@tanstack/react-query';
import type { DashboardView } from '@rivaro/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/features/auth/AuthProvider';

/** The aggregated dashboard payload — every metric is computed server-side. */
export function useDashboard() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['dashboard'],
    enabled: isAuthenticated,
    queryFn: async () => {
      const { data } = await api.get<{ dashboard: DashboardView }>('/dashboard');
      return data.dashboard;
    },
  });
}
