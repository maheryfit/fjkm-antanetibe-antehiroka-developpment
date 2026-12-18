'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { parseChoice, removeChoice, writeChoice, type Choice } from './storage';

interface ConsentValue {
  choice: Choice;
  /** Le cookie a été lu : avant, le bandeau ne s'affiche pas (pas de clignotement). */
  ready: boolean;
  /** Une mesure est configurée et son accord est exigé. */
  required: boolean;
  grant: () => void;
  deny: () => void;
  reset: () => void;
}

const ConsentContext = createContext<ConsentValue | null>(null);
const isSecure = () => window.location.protocol === 'https:';

interface Props {
  /** Une mesure est configurée (identifiant GA4) ; sinon rien ne se passe. */
  enabled: boolean;
  /** Faux ⇒ la mesure part sans bandeau (déploiement privé). */
  consentRequired: boolean;
  cookie: { name: string; days: number };
  /**
   * Choix déjà lu par le serveur dans le cookie de la requête : le bandeau est alors rendu dans le HTML, sans attendre
   * l'hydratation (c'est lui, quand il s'affiche, qui détermine le LCP). Absent ⇒ le cookie est lu dans le navigateur.
   */
  initialChoice?: Choice;
  children: ReactNode;
}

export function ConsentProvider({ enabled, consentRequired, cookie, initialChoice, children }: Props) {
  const required = enabled && consentRequired;
  const [choice, setChoice] = useState<Choice>(required ? (initialChoice ?? 'unknown') : enabled ? 'granted' : 'denied');
  const [ready, setReady] = useState(!required || initialChoice !== undefined);

  useEffect(() => {
    if (!required || initialChoice !== undefined) return;
    setChoice(parseChoice(document.cookie, cookie.name));
    setReady(true);
  }, [required, initialChoice, cookie.name]);

  const decide = useCallback(
    (next: 'granted' | 'denied') => {
      writeChoice(document, cookie.name, next, cookie.days, isSecure());
      setChoice(next);
    },
    [cookie.name, cookie.days],
  );
  const grant = useCallback(() => decide('granted'), [decide]);
  const deny = useCallback(() => decide('denied'), [decide]);
  const reset = useCallback(() => {
    removeChoice(document, cookie.name, isSecure());
    setChoice('unknown');
  }, [cookie.name]);

  const value = useMemo(() => ({ choice, ready, required, grant, deny, reset }), [choice, ready, required, grant, deny, reset]);
  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

export function useConsent(): ConsentValue {
  const value = useContext(ConsentContext);
  if (!value) throw new Error('useConsent doit être utilisé sous ConsentProvider');
  return value;
}
