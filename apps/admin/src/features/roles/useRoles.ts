import type { RoleDto } from '@fjkm/contracts';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../auth/AuthProvider';

export const ROLES_KEY = ['roles'] as const;

export function useRoles() {
  const { api } = useAuth();
  return useQuery({ queryKey: ROLES_KEY, queryFn: async ({ signal }) => (await api.get<RoleDto[]>('/roles', { signal })).data });
}
