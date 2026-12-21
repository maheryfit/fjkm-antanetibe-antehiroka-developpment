'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { GTAG_SCRIPT_URL, GTM_SCRIPT_URL } from '../config/analytics';
import { bindTracker } from '../lib/track';
import { useConsent } from './ConsentProvider';
import { clearMeasurementCookies } from './storage';

interface Props {
  /** Identifiant de mesure GA4 (`G-…`), chargé directement. Ignoré quand `gtmId` est donné : la balise GA4 vit alors dans le conteneur. */
  measurementId?: string | undefined;
  /** Conteneur Google Tag Manager (`GTM-…`). */
  gtmId?: string | undefined;
  /** Nonce de la requête (politique de contenu) : le script chargé le porte. */
  nonce?: string | undefined;
  buttonEvent: string;
  buttonParam: string;
}

type GtagWindow = { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; [flag: string]: unknown };

/** Une mesure en cours : de quoi envoyer un évènement, une page vue, et tout défaire. */
interface Session {
  send: (name: string, params?: Record<string, unknown>) => void;
  pageView: (path: string) => void;
  stop: () => void;
}

/** Consent Mode v2 : tout est refusé par défaut ; seul le stockage de mesure est accordé, et seulement après l'accord du visiteur. */
const CONSENT_DEFAULT = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' };

/** `gtag()` : gtag.js et GTM ne reconnaissent que des objets `arguments` dans la file, un tableau serait ignoré. */
function installGtag(w: GtagWindow): unknown[] {
  w.dataLayer = w.dataLayer ?? [];
  const queue = w.dataLayer;
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    queue.push(arguments);
  };
  return queue;
}

function startGa4(w: GtagWindow, measurementId: string, nonce: string | undefined): Session {
  const disableFlag = `ga-disable-${measurementId}`;
  w[disableFlag] = false;
  installGtag(w);
  const script = document.createElement('script');
  script.async = true;
  script.src = `${GTAG_SCRIPT_URL}?id=${encodeURIComponent(measurementId)}`;
  if (nonce) script.nonce = nonce;
  document.head.append(script);
  w.gtag?.('js', new Date());
  w.gtag?.('config', measurementId, { send_page_view: false });
  return {
    send: (name, params) => w.gtag?.('event', name, params),
    pageView: (path) => w.gtag?.('event', 'page_view', { page_path: path, page_location: window.location.href, page_title: document.title }),
    stop: () => {
      script.remove();
      w[disableFlag] = true;
      delete w.dataLayer;
      delete w.gtag;
    },
  };
}

function startGtm(w: GtagWindow, gtmId: string, nonce: string | undefined): Session {
  const queue = installGtag(w);
  w.gtag?.('consent', 'default', CONSENT_DEFAULT);
  w.gtag?.('consent', 'update', { analytics_storage: 'granted' });
  queue.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const script = document.createElement('script');
  script.async = true;
  script.src = `${GTM_SCRIPT_URL}?id=${encodeURIComponent(gtmId)}`;
  if (nonce) script.nonce = nonce;
  document.head.append(script);
  // Un conteneur réagit à des évènements nommés dans la file, pas aux commandes gtag().
  return {
    send: (name, params) => void queue.push({ event: name, ...params }),
    pageView: (path) => void queue.push({ event: 'page_view', page_path: path, page_location: window.location.href, page_title: document.title }),
    stop: () => {
      w.gtag?.('consent', 'update', { analytics_storage: 'denied' });
      script.remove();
      delete w.dataLayer;
      delete w.gtag;
    },
  };
}

/** Charge la mesure (GA4, ou un conteneur GTM) seulement quand l'accord est donné, et défait tout quand il est retiré. N'affiche rien. */
export function Analytics({ measurementId, gtmId, nonce, buttonEvent, buttonParam }: Props) {
  const { choice } = useConsent();
  const pathname = usePathname();
  const granted = choice === 'granted';
  const session = useRef<Session | null>(null);

  useEffect(() => {
    if (!granted || (!gtmId && !measurementId)) return;
    const w = window as unknown as GtagWindow;
    const current = gtmId ? startGtm(w, gtmId, nonce) : startGa4(w, measurementId ?? '', nonce);
    session.current = current;

    bindTracker(current.send);
    const onClick = (event: MouseEvent) => {
      const marked = (event.target as Element | null)?.closest?.('[data-track]');
      const name = marked?.getAttribute('data-track');
      if (name) current.send(buttonEvent, { [buttonParam]: name });
    };
    document.addEventListener('click', onClick);

    return () => {
      document.removeEventListener('click', onClick);
      bindTracker(null);
      current.stop();
      session.current = null;
      clearMeasurementCookies(document, window.location.hostname);
    };
  }, [granted, measurementId, gtmId, nonce, buttonEvent, buttonParam]);

  useEffect(() => {
    if (!granted) return;
    session.current?.pageView(pathname);
  }, [granted, pathname]);

  return null;
}
