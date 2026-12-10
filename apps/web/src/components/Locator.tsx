import { useTranslations } from 'next-intl';

/* Drawing of the surroundings, copied from the prototype. The landmarks are a fixed sketch, not editorial data. */
const LANDMARKS = [
  { name: 'Club Nautique d’Ivato', x: 500, y: 320, textX: 500, textY: 348, distanceY: 368, anchor: 'middle', key: 'east' },
  { name: 'Pause Café', x: 180, y: 320, textX: 180, textY: 348, distanceY: 368, anchor: 'middle', key: 'west' },
  { name: 'Orientis', x: 196, y: 196, textX: 196, textY: 178, distanceY: 156, anchor: 'middle', key: 'northWest' },
  { name: 'Phô Resto', x: 320, y: 46, textX: 306, textY: 50, distanceY: 72, anchor: 'end', key: 'north' },
] as const;

export function Locator({ name }: { name: string }) {
  const t = useTranslations('landing.map');
  return (
    <svg className="locator" id="locator" viewBox="0 0 640 640" role="img" aria-labelledby="loc-t loc-d">
      <title id="loc-t">{t('drawing', { name })}</title>
      <desc id="loc-d">{t('drawingText')}</desc>
      <defs>
        <pattern id="loc-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="var(--color-border)" />
        </pattern>
      </defs>
      <rect x="1" y="1" width="638" height="638" rx="16" fill="var(--color-background)" stroke="var(--color-border)" strokeWidth="2" />
      <rect x="1" y="1" width="638" height="638" rx="16" fill="url(#loc-dots)" />
      <g className="loc__rings" fill="none" stroke="var(--color-border-control)" strokeWidth="1.5">
        <circle cx="320" cy="320" r="90" />
        <circle cx="320" cy="320" r="180" />
        <circle cx="320" cy="320" r="270" />
      </g>
      <g className="loc__ringlbl" fontSize="16" fill="var(--color-text-muted)" textAnchor="middle">
        <text x="320" y="436">{t('ring', { metres: 200 })}</text>
        <text x="320" y="526">{t('ring', { metres: 400 })}</text>
        <text x="320" y="616">{t('ring', { metres: 600 })}</text>
      </g>
      <g className="loc__dir" stroke="var(--color-action)" strokeWidth="2" strokeDasharray="3 7" strokeLinecap="round">
        <line x1="320" y1="320" x2="402" y2="30" />
        <line x1="320" y1="320" x2="553" y2="509" />
      </g>
      <g className="loc__dirlbl" fontSize="19" fontWeight="600" fill="var(--color-action)">
        <text x="414" y="36">{t('ivato')}</text>
        <text x="628" y="532" textAnchor="end">
          {t('tana')}
        </text>
      </g>
      <g className="loc__lm" fontSize="18" fill="var(--color-text)">
        {LANDMARKS.map((mark) => (
          <g className="lm" key={mark.name} textAnchor={mark.anchor}>
            <line x1="320" y1="320" x2={mark.x} y2={mark.y} stroke="var(--color-border-control)" />
            <circle cx={mark.x} cy={mark.y} r="6" fill="var(--color-brand)" />
            <text x={mark.textX} y={mark.textY}>
              {mark.name}
            </text>
            <text x={mark.textX} y={mark.distanceY} className="loc__sm">
              {t(mark.key)}
            </text>
          </g>
        ))}
      </g>
      <g className="loc__n" transform="translate(590 74)">
        <circle r="22" fill="var(--color-background)" stroke="var(--color-border-control)" strokeWidth="1.5" />
        <path d="M0 -15 L7 6 L0 2 L-7 6Z" fill="var(--color-brand)" />
        <text y="-15" fontSize="11" fontWeight="700" textAnchor="middle" fill="var(--color-brand)">
          {t('northMark')}
        </text>
      </g>
      <g className="loc__pin" transform="translate(320 320)">
        <circle className="loc__pulse" r="12" fill="none" stroke="var(--color-action)" strokeWidth="2" />
        <ellipse cy="2" rx="12" ry="4" fill="var(--color-text)" opacity=".18" />
        <g className="loc__drop">
          <path d="M0 0 C-10 -14 -17 -21 -17 -31 A17 17 0 1 1 17 -31 C17 -21 10 -14 0 0Z" fill="var(--color-action)" />
          <path d="M0 -40 V-23 M-6 -34 H6" stroke="var(--color-background)" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      </g>
      <text className="loc__name" x="320" y="400" textAnchor="middle" fontSize="21" fontWeight="700" fill="var(--color-brand)">
        {name}
      </text>
    </svg>
  );
}
