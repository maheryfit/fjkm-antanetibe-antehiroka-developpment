const useToken = 'Utiliser un jeton de packages/design-tokens (DESIGN.md §9.3).';

export default {
  ignoreFiles: ['fjkm-antanetibe/**', 'fjkm-backoffice/**', 'packages/design-tokens/**', '**/dist/**', '**/.next/**'],
  rules: {
    'color-no-hex': [true, { message: useToken }],
    'color-named': ['never', { message: useToken }],
    'function-disallowed-list': [['rgb', 'rgba', 'hsl', 'hsla'], { message: useToken }],
    'property-disallowed-list': [
      ['left', 'right', '/^(margin|padding|border)-(left|right)/'],
      { message: 'Propriétés logiques (inline-start / inline-end) : DESIGN.md §2.11.' },
    ],
    'declaration-property-value-disallowed-list': [
      { 'text-align': ['left', 'right'], 'border-radius': ['/^(?!var\\()/'], 'box-shadow': ['/^(?!var\\(|none)/'] },
      { message: useToken },
    ],
  },
};
