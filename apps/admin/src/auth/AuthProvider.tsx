import type { Me } from '@fjkm/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Api, SignOutReason } from '../api/client';
import type { SessionChannel } from './session-channel';

type State = { status: 'loading' } | { status: 'anonymous'; reason?: SignOutReason } | { status: 'signedIn'; me: Me };

export interface AuthContextValue {
  status: State['status'];
  me: Me | undefined;
  reason: SignOutReason | undefined;
  api: Api;
  signIn: (input: { email: string; password: string; remember: boolean }) => Promise<void>;
  signOut: () => Promise<void>;
  /** Profil renvoyé par l'API après un changement (langue). */
  updateMe: (me: Me) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AuthProvider absent');
  return value;
}

export function AuthProvider({
  api,
  channel,
  heartbeatSeconds,
  children,
}: {
  api: Api;
  channel: SessionChannel;
  heartbeatSeconds: number;
  children: ReactNode;
}) {
  const queries = useQueryClient();
  const [state, setState] = useState<State>({ status: 'loading' });
  const signed = useRef(false);
  // Change à chaque connexion ou déconnexion : une réponse partie avant est ignorée.
  const epoch = useRef(0);

  const apply = useCallback(
    (me: Me) => {
      api.setCsrf(me.csrfToken);
      signed.current = true;
      setState({ status: 'signedIn', me });
    },
    [api],
  );

  /** Plus aucune donnée privée en mémoire. */
  const forget = useCallback(
    (reason?: SignOutReason) => {
      epoch.current += 1;
      signed.current = false;
      api.setCsrf(null);
      void queries.cancelQueries();
      queries.clear();
      setState({ status: 'anonymous', ...(reason && { reason }) });
    },
    [api, queries],
  );

  const load = useCallback(() => {
    const started = epoch.current;
    const current = () => epoch.current === started;
    return api.get<Me>('/auth/me').then(
      ({ data }) => {
        if (current()) apply(data);
      },
      () => {
        // Session déjà ouverte : une panne attend la prochaine pulsation, une révocation passe par onSignedOut.
        if (current() && !signed.current) forget();
      },
    );
  }, [api, apply, forget]);

  useEffect(() => void load(), [load]);

  useEffect(() => channel.subscribe(forget), [channel, forget]);

  useEffect(
    () =>
      api.onSignedOut((reason) => {
        if (!signed.current) return;
        channel.broadcast(reason);
        forget(reason);
      }),
    [api, channel, forget],
  );

  const open = state.status === 'signedIn';
  useEffect(() => {
    if (!open) return;
    const verify = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const timer = setInterval(verify, heartbeatSeconds * 1000);
    document.addEventListener('visibilitychange', verify);
    window.addEventListener('focus', verify);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', verify);
      window.removeEventListener('focus', verify);
    };
  }, [open, load, heartbeatSeconds]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      me: state.status === 'signedIn' ? state.me : undefined,
      reason: state.status === 'anonymous' ? state.reason : undefined,
      api,
      updateMe: apply,
      async signIn(input) {
        const { data } = await api.post<Me>('/auth/login', input);
        epoch.current += 1;
        queries.clear();
        apply(data);
      },
      async signOut() {
        // La déconnexion locale a lieu même si l'API ne répond pas (AUTH §4.3).
        await api.post('/auth/logout').catch(() => undefined);
        channel.broadcast('user');
        forget('user');
      },
    }),
    [state, api, queries, apply, channel, forget],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
