import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'dev-dist', 'src/api/schema.d.ts', 'playwright-report', 'test-results'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2023, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true, allowExportNames: ['Component', 'loader'] }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // react-hook-form's watch() and TanStack Table are known to opt out of the React Compiler; that is expected here.
      'react-hooks/incompatible-library': 'off',
    },
  },
  {
    // Route pages are lazy modules whose `Component` export is loaded by the router, and shared UI files pair a
    // component with its hook or variants; fast-refresh granularity is a dev nicety, not worth splitting these files.
    files: ['src/features/**/pages/**/*.tsx', 'src/features/*/index.ts', 'src/features/**/components/*.tsx', 'src/shared/components/**/*.tsx', 'src/app/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // Features share code only through shared/, api/, stores/ and another feature's public index.ts
    // (design: feature folders, no deep cross-feature imports). The app shell and router may import pages.
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { regex: '^@/features/[^/]+/.+', message: "Import another feature through its public index (e.g. '@/features/payments')." },
            { regex: '^\\.\\./\\.\\./', message: 'Use the @/ alias for imports outside this feature.' },
          ],
        },
      ],
    },
  },
);
