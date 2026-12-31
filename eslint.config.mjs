import { imports } from './scripts/contracts.mjs';
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

export default defineConfig(
  {
    files: ['{packages,apps}/*/src/**/*.{js,ts,mjs}'],
    plugins: { architecture: { rules: { import: imports } } },
    rules: { 'architecture/import': 'error' },
  },
  {
    files: ['packages/{core,converter}/src/**/*.{js,ts,mjs}'],
    ignores: ['packages/core/src/browser.ts', 'packages/core/src/node.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          globals: [
            'Date',
            ...Object.keys(globals.browser).filter(
              (key) => !['TextEncoder', 'TextDecoder'].includes(key) && !(key in globals.es2025),
            ),
          ],
          checkGlobalObject: true,
        },
      ],
    },
  },
  globalIgnores(['**/dist/**', '**/coverage/**', '**/fixtures/**']),
  { files: ['**/test/browser.mjs'], languageOptions: { globals: globals.browser } },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.ts'],
    extends: [ts.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        project: ['packages/*/tsconfig*.json', 'apps/*/tsconfig*.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
);
