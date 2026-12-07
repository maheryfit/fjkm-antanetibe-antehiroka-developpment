import { canDo, type ActionId, type ModuleId } from '@fjkm/contracts';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { SignOutReason } from '../api/client';
import { useAuth } from './AuthProvider';

function loginPath(from: string, reason: SignOutReason | undefined): string {
  // Après une déconnexion voulue, on ne retient ni la page ni la raison.
  if (reason === 'user') return '/login';
  const query = new URLSearchParams({ ...(from !== '/' && { next: from }), ...(reason && { reason }) }).toString();
  return query ? `/login?${query}` : '/login';
}

/** Confort d'affichage seulement : le serveur décide (AUTH §6.3). */
export function Guard({
  permission,
  forbidden = null,
  pending = null,
  children,
}: {
  permission?: { module: ModuleId; action: ActionId };
  forbidden?: ReactNode;
  pending?: ReactNode;
  children: ReactNode;
}) {
  const { status, me, reason } = useAuth();
  const location = useLocation();
  if (status === 'loading') return pending;
  if (status === 'anonymous') return <Navigate replace to={loginPath(`${location.pathname}${location.search}`, reason)} />;
  if (permission && !canDo(me?.permissions, permission.module, permission.action)) return forbidden;
  return children;
}
