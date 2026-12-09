'use client';

import { useEffect } from 'react';
import { legacyHashPath } from '../legacy/hash';

/** Les anciens liens du prototype sont des ancres : seul le navigateur les voit. */
export function LegacyHashRedirect({ locale }: { locale: string }) {
  useEffect(() => {
    const path = legacyHashPath(window.location.hash, locale);
    if (path) window.location.replace(path);
  }, [locale]);
  return null;
}
