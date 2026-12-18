'use client';

/* Browser behaviour of the prototype's home page (fjkm-antanetibe/src/main.js and motion.js), fed with API data. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PublicPhoto } from '@fjkm/contracts';
import { sceneIdleTimeoutMs } from '../../config/scenes';
import { Link } from '../../i18n/navigation';
import { whenIdle } from '../../motion/idle';
import type { TimelineApi } from '../../motion/scenes/timeline.js';
import { useReducedMotion } from '../../motion/useReducedMotion';
import { useScene } from '../../motion/useScene';

export interface HomeEntry {
  id: string;
  label: string;
  text: string;
  lang: string | undefined;
}

const loadTimeline = () => import('../../motion/scenes/timeline.js');

interface FriseProps {
  items: (HomeEntry & { stage: number })[];
  stages: readonly { year: string; label: string }[];
  base: string;
  more: string;
  noChurch: string;
}

/** The building timeline: the 3D church follows the milestone in the middle of the screen. */
export function Frise({ items, stages, base, more, noChurch }: FriseProps) {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const scene = useRef<TimelineApi | null>(null);
  const stage = items[active]?.stage ?? -1;
  const latestStage = useRef(stage);

  const onReady = useCallback((ready: TimelineApi) => {
    scene.current = ready;
    ready.setStage(latestStage.current);
    const follow = () => {
      const box = list.current?.getBoundingClientRect();
      if (box && box.height > 0) ready.setProgress(Math.min(1, Math.max(0, (window.innerHeight - box.top) / (box.height + window.innerHeight))));
    };
    follow();
    window.addEventListener('scroll', follow, { passive: true });
    return () => {
      window.removeEventListener('scroll', follow);
      scene.current = null;
    };
  }, []);
  const { host, canvas } = useScene({ load: loadTimeline, onReady });

  useEffect(() => {
    latestStage.current = stage;
    scene.current?.setStage(stage);
  }, [stage]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !list.current) return undefined;
    const rows = [...list.current.children];
    const middle = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(rows.indexOf(entry.target));
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const row of rows) middle.observe(row);
    return () => middle.disconnect();
  }, [items.length]);

  const current = stages[stage];
  return (
    <div className="wrap frise__grid">
      <div ref={host} className="frise__scene">
        <canvas ref={canvas} aria-hidden="true" />
        <div className="fallback" aria-hidden="true">
          <img src="/images/tour-chantier.jpg" alt="" loading="lazy" />
        </div>
        <p className="frise__label" aria-live="polite">
          <strong>{current?.year ?? items[active]?.label}</strong>
          <span>{current?.label ?? noChurch}</span>
        </p>
      </div>
      <ol className="frise__list" ref={list}>
        {items.map((item, index) => (
          <li key={item.id} className={index === active ? 'ms is-active' : 'ms'} lang={item.lang}>
            <h3 className="ms__year">
              <Link className="yearlink" href={`${base}/${item.id}`} data-loader-title={item.label}>
                {item.label}
              </Link>
            </h3>
            <p className="ms__text">{item.text}</p>
            <Link className="ms__more" href={`${base}/${item.id}`} data-loader-title={item.label}>
              {more}
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

interface HistoryProps {
  items: (HomeEntry & { category: string | null })[];
  categories: readonly { slug: string; label: string }[];
  base: string;
  more: string;
  filter: string;
  all: string;
}

/** The "life of the town and church" list, with its category chips. */
export function History({ items, categories, base, more, filter, all }: HistoryProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const used = categories.filter((category) => items.some((item) => item.category === category.slug));
  const labels = new Map(categories.map((category) => [category.slug, category.label]));
  return (
    <>
      {used.length > 1 && (
        <div className="hist__filters" role="group" aria-label={filter}>
          {[{ slug: null, label: all }, ...used].map((category) => (
            <button key={category.slug ?? ''} type="button" className="chip" aria-pressed={selected === category.slug} onClick={() => setSelected(category.slug)}>
              {category.label}
            </button>
          ))}
        </div>
      )}
      <ol className="hist__list">
        {items.map((item) => (
          <li key={item.id} className="hs" lang={item.lang} hidden={selected !== null && item.category !== selected}>
            <h3 className="hs__year">
              <Link className="yearlink" href={`${base}/${item.id}`} data-loader-title={item.label}>
                {item.label}
              </Link>
            </h3>
            <div>
              {item.category && <p className="hs__tag">{labels.get(item.category)}</p>}
              <p className="hs__text">{item.text}</p>
              <Link className="hs__more" href={`${base}/${item.id}`} data-loader-title={item.label}>
                {more}
              </Link>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

/** Starts the prototype's scroll animations on this page and undoes them when leaving. */
export function HomeMotion() {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return undefined;
    let cancelled = false;
    let revert = () => {};
    // After the page has loaded and the browser is idle: the animations are the same, they just never compete with the first paint.
    const cancelIdle = whenIdle(() => {
      void Promise.all([import('gsap'), import('../../motion/prototype-motion.js')])
        .then(([{ gsap }, motion]) => {
          if (cancelled) return;
          const context = gsap.context(() => motion.initMotion());
          revert = () => context.revert();
        })
        // A failed animation never hides content: the page is complete without it.
        .catch((error: unknown) => window.reportError?.(error));
    }, sceneIdleTimeoutMs);
    return () => {
      cancelled = true;
      cancelIdle();
      revert();
    };
  }, [reduced]);
  return null;
}

/** Unveils photos and draws rules on the inner pages (prototype `detailMotion`). */
export function DetailMotion() {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return undefined;
    let cancelled = false;
    let stop = () => {};
    const cancelIdle = whenIdle(() => {
      void import('../../motion/prototype-motion.js')
        .then((motion) => {
          if (cancelled) return;
          motion.detailMotion();
          stop = () => motion.killDetailMotion();
        })
        .catch((error: unknown) => window.reportError?.(error));
    }, sceneIdleTimeoutMs);
    return () => {
      cancelled = true;
      cancelIdle();
      stop();
    };
  }, [reduced]);
  return null;
}

/** Photos of an inner page; one click opens the large picture. */
export function Gallery({ photos, label, zoom, sizes }: { photos: readonly PublicPhoto[]; label: string; zoom: string; sizes: string }) {
  const [open, setOpen] = useState<PublicPhoto | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal?.();
  }, [open]);
  if (photos.length === 0) return null;
  return (
    <div className="dphotos" role="group" aria-label={label}>
      {photos.map((photo) => (
        <figure className="dphoto" key={photo.url}>
          <button type="button" className="dphoto__btn" aria-label={`${zoom} ${photo.alt ?? photo.caption ?? ''}`.trim()} onClick={() => setOpen(photo)}>
            <img
              src={photo.url}
              srcSet={[...photo.variants.map((variant) => `${variant.url} ${variant.width}w`), `${photo.url} ${photo.width}w`].join(', ')}
              sizes={sizes}
              width={photo.width}
              height={photo.height}
              alt={photo.alt ?? ''}
              loading="lazy"
              decoding="async"
            />
          </button>
          {photo.caption && <figcaption className="cap">{photo.caption}</figcaption>}
        </figure>
      ))}
      <dialog ref={dialog} className="lightbox" onClick={() => dialog.current?.close()} onClose={() => setOpen(null)}>
        {open && (
          <>
            <img src={open.url} alt={open.alt ?? ''} />
            <p className="cap">{open.caption}</p>
          </>
        )}
      </dialog>
    </div>
  );
}
