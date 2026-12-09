import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const fromConfig = 'Lire cette valeur depuis config/ (SETUP.md §2).';

// esquery refuse une barre oblique nue dans l'expression d'un sélecteur : / la remplace.
const restrictedSyntax = [
  { selector: "MemberExpression[object.type='MetaProperty'][property.name='env']", message: fromConfig },
  { selector: 'Literal[value=/^https?:\\u002F\\u002F/]', message: fromConfig },
  { selector: 'TemplateElement[value.raw=/^https?:\\u002F\\u002F/]', message: fromConfig },
  { selector: 'Literal[value=/localhost/]', message: fromConfig },
  { selector: 'Literal[value=/^(\\d{1,3}\\.){3}\\d{1,3}$/]', message: fromConfig },
  { selector: 'Literal[value=/^(__Host-|__Secure-)?fjkm_(at|rt)$/]', message: fromConfig },
  { selector: 'Property[key.name=/^port$/i] > Literal[raw=/^\\d+$/]', message: fromConfig },
  { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'HTML brut interdit (AGENTS.md §4.2).' },
];

const noLocaleCode = { selector: 'Literal[value=/^(mg|fr|en)$/]', message: 'Lire la langue dans la table languages ou UI_LOCALES (AGENTS.md §4.8).' };
const noVisibleText = { selector: 'JSXText[value=/[A-Za-z]/]', message: 'Texte d’interface : passer par @fjkm/i18n.' };

// Code où aucun nombre littéral ne doit traîner : une limite, une durée ou une taille vient de config/ (.env, defaults.ts)
// ou d'une constante nommée et commentée. 0, 1 et 2 restent permis (indices, pas, paires).
const NO_INLINE_NUMBERS = [
  'apps/api/src/modules/analytics/**',
  'apps/api/src/modules/translations/**',
  'apps/api/src/middleware/cors.ts',
  'packages/contracts/src/analytics.ts',
  'apps/web/src/consent/**',
  'apps/web/src/lib/track.ts',
  'apps/admin/src/features/dashboard/**',
];
const noInlineNumbers = {
  '@typescript-eslint/no-magic-numbers': [
    'error',
    { ignore: [0, 1, 2, -1], ignoreArrayIndexes: true, ignoreDefaultValues: true, ignoreEnums: true, ignoreNumericLiteralTypes: true, ignoreReadonlyClassProperties: true, ignoreTypeIndexes: true, enforceConst: true },
  ],
};

export default tseslint.config(
  {
    ignores: [
      'fjkm-antanetibe/**',
      'fjkm-backoffice/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      '**/next-env.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    rules: {
      'no-restricted-properties': ['error', { object: 'process', property: 'env', message: fromConfig }],
      'no-restricted-syntax': ['error', ...restrictedSyntax, noLocaleCode],
    },
  },
  {
    files: ['apps/*/src/**/*.tsx', 'packages/ui/src/**/*.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...restrictedSyntax, noLocaleCode, noVisibleText] },
  },
  {
    // Seuls endroits qui énumèrent des langues : listes de référence et fichiers de messages.
    files: ['apps/api/src/db/seed/**', 'packages/contracts/src/translations.ts', 'packages/i18n/**'],
    rules: { 'no-restricted-syntax': ['error', ...restrictedSyntax] },
  },
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly', URL: 'readonly' } },
  },
  { files: NO_INLINE_NUMBERS, rules: noInlineNumbers },
  {
    files: ['**/config/**', '**/*.test.{ts,tsx}', '**/tests/**', 'e2e/**', '**/*.config.{ts,js,mjs}'],
    rules: { 'no-restricted-properties': 'off', 'no-restricted-syntax': 'off', '@typescript-eslint/no-magic-numbers': 'off' },
  },
);
