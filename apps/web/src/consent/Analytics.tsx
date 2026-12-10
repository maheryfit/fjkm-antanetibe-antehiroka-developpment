'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { GTAG_SCRIPT_URL } from '../config/analytics';
import { bindTracker } from '../lib/track';
import { useConsent } from './ConsentProvider';
import { clearMeasurementCookies } from './storage';

interface Props {
  measurementId: string;
  /** Nonce de la requête (politique de contenu) : le script chargé le porte. */
  nonce?: string | undefined;
  buttonEvent: string;
  buttonParam: string;
}

type GtagWindow = { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; [flag: string]: unknown };

/** Charge GA4 seulement quand l'accord est donné, et défait tout quand il est retiré. N'affiche rien. */
export function Analytics({ measurementId, nonce, buttonEvent, buttonParam }: Props) {
  const { choice } = useConsent();
  const pathname = usePathname();
  const granted = choice === 'granted';
  const disableFlag = `ga-disable-${measurementId}`;

  useEffect(() => {
    if (!granted) return;
    const w = window as unknown as GtagWindow;
    w[disableFlag] = false;
    w.dataLayer = w.dataLayer ?? [];
    const queue = w.dataLayer;
    // gtag.js ne reconnaît que des objets `arguments` dans la file : un tableau serait ignoré.
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      queue.push(arguments);
    };
    const script = document.createElement('script');
    script.async = true;
    script.src = `${GTAG_SCRIPT_URL}?id=${encodeURIComponent(measurementId)}`;
    if (nonce) script.nonce = nonce;
    document.head.append(script);
    w.gtag('js', new Date());
    w.gtag('config', measurementId, { send_page_view: false });

    const send = (name: string, params?: Record<string, unknown>) => w.gtag?.('event', name, params);
    bindTracker(send);
    const onClick = (event: MouseEvent) => {
      const marked = (event.target as Element | null)?.closest?.('[data-track]');
      const name = marked?.getAttribute('data-track');
      if (name) send(buttonEvent, { [buttonParam]: name });
    };
    document.addEventListener('click', onClick);

    return () => {
      document.removeEventListener('click', onClick);
      bindTracker(null);
      script.remove();
      w[disableFlag] = true;
      delete w.dataLayer;
      delete w.gtag;
      clearMeasurementCookies(document, window.location.hostname);
    };
  }, [granted, measurementId, nonce, buttonEvent, buttonParam, disableFlag]);

  useEffect(() => {
    if (!granted) return;
    (window as unknown as GtagWindow).gtag?.('event', 'page_view', { page_path: pathname, page_location: window.location.href, page_title: document.title });
  }, [granted, pathname]);

  return null;
}
