// ============================================================
// PenAutoWeb — ESLint flat config (ESLint 10)
// Mục tiêu: bắt lỗi logic (no-undef, no-unused-vars, ...) mà 8 gate tĩnh
// không phủ. Chỉ áp cho src/ (browser + web-extensions) và tools/tests (node).
//   npm run lint
// ============================================================
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/**', '*.min.js'] },

  js.configs.recommended,

  // ---- Runtime extension: browser + web-extensions ----
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.webextensions },
    },
  },

  // ---- Content scripts (IIFE cổ điển, không phải module) ----
  {
    files: ['src/content/*.js'],
    languageOptions: { sourceType: 'script' },
  },

  // ---- Tooling + test: Node ----
  {
    files: ['tools/**/*.mjs', 'tests/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },

  // ---- Tinh chỉnh (ratchet: bật lỗi dần, không phá diff lớn) ----
  {
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-useless-assignment': 'warn',
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-prototype-builtins': 'warn',
      'no-fallthrough': 'warn',
      'no-useless-escape': 'warn',
      'no-cond-assign': ['error', 'except-parens'],
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-control-regex': 'warn',
      'no-async-promise-executor': 'warn',
    },
  },
];
