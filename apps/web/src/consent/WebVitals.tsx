'use client';

import { useReportWebVitals } from 'next/web-vitals';
import { track } from '../lib/track';

const REPORTED = new Set(['LCP', 'INP', 'CLS', 'FCP', 'TTFB']);
/** GA4 n'additionne que des entiers : le CLS, sans unité et inférieur à 1, est envoyé en millièmes. */
const CLS_SCALE = 1000;

/**
 * Performances réelles (LP-18), avec le module que Next embarque. `track` ne fait rien tant que l'accord n'est pas donné.
 */
export function WebVitals() {
  useReportWebVitals((metric) => {
    if (!REPORTED.has(metric.name)) return;
    track('web_vitals', {
      metric_name: metric.name,
      value: Math.round(metric.name === 'CLS' ? metric.value * CLS_SCALE : metric.value),
      metric_id: metric.id,
      metric_rating: metric.rating,
    });
  });
  return null;
}
