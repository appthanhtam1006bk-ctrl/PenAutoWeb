// ============================================================
// PenAutoWeb — ESLint flat config (ESLint 10)
// Mục tiêu: bắt lỗi logic (no-undef, no-unused-vars, ...) mà các gate tĩnh
// không phủ. Áp cho src/ (browser + web-extensions) và tools/tests (node).
//   npm run lint            → gate: 0 error
//   npm run lint -- --fix   → tự xoá import thừa (unused-imports)
// ============================================================
import js from '@eslint/js';
import globals from 'globals';
import unusedImports from 'eslint-plugin-unused-imports';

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

  // ---- Import thừa (autofix) + biến/hàm không dùng ----
  {
    plugins: { 'unused-imports': unusedImports },
    rules: {
      'no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': ['warn', {
        // Không soi THAM SỐ: nhiều chữ ký đồng nhất (interface stub IWeb/IData/…,
        // handler sự kiện `(scope, ev)`, callback `(ctx)`). Vẫn soi BIẾN/HÀM dùng
        // không hết — nơi dead code thật sự xuất hiện.
        args: 'none', vars: 'all', varsIgnorePattern: '^_', caughtErrors: 'none',
      }],
    },
  },

  // ---- Tinh chỉnh (ratchet: bật lỗi dần, không phá diff lớn) ----
  {
    rules: {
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
