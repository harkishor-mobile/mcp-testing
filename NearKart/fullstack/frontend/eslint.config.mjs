import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypeScript from 'eslint-config-next/typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    ignores: ['.next/**', 'node_modules/**', 'out/**', 'next-env.d.ts'],
  },
  {
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // User-facing text belongs in src/config/strings.ts.
    files: ['src/**/*.tsx'],
    // Temporary design demo, replaced by the NK-12 landing page.
    ignores: ['src/components/home/design-system-preview.tsx'],
    rules: {
      'react/jsx-no-literals': ['error', { allowedStrings: ['.', '·'] }],
    },
  },
];

export default eslintConfig;
