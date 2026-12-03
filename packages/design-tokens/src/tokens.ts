/** Source unique des jetons (DESIGN.md §2) : le CSS est généré à partir de cet objet, qui sert aussi de miroir TS. */
const statusBackground = (status: string) => `color-mix(in srgb, var(${status}) 12%, var(--color-surface))`;

export const tokens = {
  base: {
    // primitifs (issus des prototypes)
    '--palette-brown-700': '#4E3421',
    '--palette-brown-600': '#6B4A2F',
    '--palette-teal-700': '#245549',
    '--palette-teal-600': '#2F6B5E',
    '--palette-teal-500': '#18917A',
    '--palette-sand-50': '#FAF7F0',
    '--palette-sand-100': '#F0EBE0',
    '--palette-sand-300': '#E0D8C6',
    '--palette-sand-600': '#8A8374',
    '--palette-ink-900': '#2C2A24',
    '--palette-ink-600': '#5C574B',
    '--palette-white': '#FFFFFF',
    '--palette-green-700': '#1E6B52',
    '--palette-red-700': '#A3321F',
    '--palette-amber-700': '#8A5A00',

    // sémantiques : les composants n'utilisent que ceux-ci
    '--color-background': 'var(--palette-sand-50)',
    '--color-surface': 'var(--palette-white)',
    '--color-surface-muted': 'var(--palette-sand-100)',
    '--color-border': 'var(--palette-sand-300)',
    '--color-border-control': 'var(--palette-sand-600)',
    '--color-text': 'var(--palette-ink-900)',
    '--color-text-muted': 'var(--palette-ink-600)',
    '--color-brand': 'var(--palette-brown-600)',
    '--color-brand-strong': 'var(--palette-brown-700)',
    '--color-action': 'var(--palette-teal-600)',
    '--color-action-strong': 'var(--palette-teal-700)',
    '--color-action-accent': 'var(--palette-teal-500)',
    '--color-success': 'var(--palette-green-700)',
    '--color-success-text': 'var(--palette-green-700)',
    '--color-success-bg': statusBackground('--color-success'),
    '--color-danger': 'var(--palette-red-700)',
    '--color-danger-text': 'var(--palette-red-700)',
    '--color-danger-bg': statusBackground('--color-danger'),
    '--color-warning': 'var(--palette-amber-700)',
    '--color-warning-text': 'var(--palette-amber-700)',
    '--color-warning-bg': statusBackground('--color-warning'),
    '--color-focus-ring': 'var(--palette-teal-500)',
    '--color-overlay': 'rgb(44 42 36 / 0.45)',
    '--color-on-action': 'var(--palette-white)',

    // typographie
    '--font-display': 'var(--font-lora, "Lora"), Georgia, "Times New Roman", serif',
    '--font-body': 'var(--font-open-sans, "Open Sans"), system-ui, -apple-system, "Segoe UI", sans-serif',
    '--text-xs': '0.75rem',
    '--text-sm': '0.875rem',
    '--text-md': '1rem',
    '--text-lg': '1.25rem',
    '--text-xl': '1.5rem',
    '--text-2xl': '2rem',
    '--text-hero': 'clamp(2.25rem, 5vw, 3.75rem)',
    '--leading-xs': '1.4',
    '--leading-sm': '1.5',
    '--leading-md': '1.6',
    '--leading-lg': '1.4',
    '--leading-xl': '1.3',
    '--leading-2xl': '1.2',
    '--leading-hero': '1.1',
    '--leading-story': '1.7',

    // espacement (grille de 4 px)
    '--space-1': '0.25rem',
    '--space-2': '0.5rem',
    '--space-3': '0.75rem',
    '--space-4': '1rem',
    '--space-5': '1.5rem',
    '--space-6': '2rem',
    '--space-7': '3rem',
    '--space-8': '6rem',

    // rayons, bordures, ombres
    '--radius-xs': '4px',
    '--radius-sm': '8px',
    '--radius-md': '16px',
    '--radius-pill': '999px',
    '--border-width': '1px',
    '--border-width-strong': '2px',
    '--shadow-0': 'none',
    '--shadow-1': '0 1px 2px rgb(44 42 36 / 0.08)',
    '--shadow-2': '0 8px 24px rgb(44 42 36 / 0.14)',
    '--shadow-3': '0 16px 48px rgb(44 42 36 / 0.2)',

    // mouvement
    '--duration-fast': '120ms',
    '--duration-base': '200ms',
    '--duration-slow': '360ms',
    '--duration-spin': '700ms',
    '--ease-standard': 'cubic-bezier(0.2, 0, 0, 1)',
    '--ease-emphasized': 'cubic-bezier(0.3, 0, 0, 1.2)',

    // disposition et composants
    '--bp-sm': '640px',
    '--bp-md': '960px',
    '--bp-lg': '1280px',
    '--content-max': '1200px',
    '--control-height-sm': '36px',
    '--control-height-md': '44px',

    // palette des données : ordre fixe, jamais cyclé
    '--chart-1': '#18917A',
    '--chart-2': '#B4682B',
    '--chart-3': '#3B7FC4',
    '--chart-4': '#D29A1E',
    '--chart-5': '#7A5BC7',
    '--chart-6': '#C4503A',
    '--chart-other': '#9A9486',
  },
  reducedMotion: {
    '--duration-fast': '0ms',
    '--duration-base': '0ms',
    '--duration-slow': '0ms',
  },
} as const;

export type Tokens = typeof tokens;
