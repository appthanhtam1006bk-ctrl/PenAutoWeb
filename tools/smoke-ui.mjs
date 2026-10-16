#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: smoke-ui (S2/P1)
// Nạp đồ thị module Sheet IDE dưới DOM/chrome stub (không cần trình duyệt)
// để bắt lỗi import/đăng ký hook mà test text không phủ.
//   · sheet.core export đủ name sheet.js import
//   · sheet.js load + chạy INIT (render) không lỗi
//   · hooks registry H nạp đủ 16 hook function
// Zero-dependency — chỉ Node built-in.
// ============================================================
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const UI = join(ROOT, 'src', 'ui');

// ---- DOM / chrome stubs ----
function fakeEl() {
  const t = {
    value: '', checked: false, hidden: false, dataset: {}, style: {}, textContent: '', innerHTML: '',
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  };
  return new Proxy(t, {
    get(o, p) {
      if (p in o) return o[p];
      if (p === 'classList') return o.classList;
      if (p === 'parentNode') return fakeEl();
      if (p === 'querySelector') return () => fakeEl();
      if (p === 'querySelectorAll') return () => [];
      if (p === 'closest') return () => null;
      if (p === 'getBoundingClientRect') return () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
      return (..._a) => fakeEl();
    },
    set(o, p, v) { o[p] = v; return true; },
  });
}
globalThis.document = {
  getElementById: () => fakeEl(), querySelector: () => null, querySelectorAll: () => [],
  createElement: () => fakeEl(), addEventListener() {}, removeEventListener() {},
  documentElement: fakeEl(),
  body: fakeEl(), activeElement: null, execCommand() { return true; },
};
globalThis.window = { innerWidth: 1200, innerHeight: 800, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
try { Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async () => {}, readText: async () => '' } }, configurable: true }); } catch {}
globalThis.chrome = {
  runtime: { sendMessage: (_m, cb) => cb && cb({ ok: false }), onMessage: { addListener() {} }, lastError: null },
  storage: { local: { get: async () => ({}), set: async () => {}, remove: async () => {} }, session: { get: async () => ({}), set: async () => {}, remove: async () => {} } },
  downloads: { onChanged: { addListener() {} } },
};
globalThis.addEventListener = () => {};
globalThis.confirm = () => false; globalThis.prompt = () => null;

const fail = [];
const ok = m => console.log('  ✓ ' + m);
const bad = m => { fail.push(m); console.log('  ✗ ' + m); };

try {
  const core = await import(pathToFileURL(join(UI, 'sheet.core.js')).href);
  const sheetSrc = readFileSync(join(UI, 'sheet.js'), 'utf8');
  const m = sheetSrc.match(/import\s*\{([^}]*)\}\s*from\s*"\.\/sheet\.core\.js";/);
  const wanted = m[1].split(',').map(s => s.trim()).filter(Boolean);
  const miss = wanted.filter(n => !(n in core));
  miss.length ? bad('core thiếu export: ' + miss.join(', ')) : ok(`core export đủ ${wanted.length}/${wanted.length} name sheet.js cần`);
} catch (e) { bad('nạp sheet.core.js lỗi: ' + e.message); }

try {
  await import(pathToFileURL(join(UI, 'sheet.js')).href);
  const { H } = await import(pathToFileURL(join(UI, 'sheet.hooks.js')).href);
  const expect = ['renderSheetTabs', 'renderFormulaBar', 'renderToolbarState', 'updateStatusMeta', 'updateSelectionStats', 'updateUndoButtons', 'showWarnings', 'refreshMiniToolbar', 'hiddenRanges', 'fxClassFor', 'updateAutocompleteFromInput', 'updateFormulaTip', 'onEditKey', 'commitEdit', 'clearFxRefs', 'hideFormulaTip'];
  const miss = expect.filter(k => typeof H[k] !== 'function');
  miss.length ? bad('H thiếu hook: ' + miss.join(', ')) : ok(`sheet.js load OK · H nạp đủ ${expect.length}/${expect.length} hook`);
} catch (e) { bad('nạp sheet.js lỗi: ' + e.message); }

for (const [file, api] of [
  ['sheet.io.js', ['send', 'reloadFromScenario', 'loadEditingSession']],
  ['sheet.history.js', ['markDirty', 'pushHistory', 'undo', 'redo', 'saveToDesigner']],
  ['sheet.edit.js', ['commitEdit', 'beginEdit', 'coerce']],
  ['sheet.interaction.js', ['refreshMiniToolbar']],
  ['sheet.layout.js', ['renderSheetTabs', 'switchSheet']],
]) {
  try {
    const mod = await import(pathToFileURL(join(UI, file)).href);
    const miss = api.filter(k => !(k in mod));
    miss.length ? bad(`${file} thiếu API: ${miss.join(', ')}`) : ok(`${file} export đủ (${api.length})`);
  } catch (e) { bad(`nạp ${file} lỗi: ${e.message}`); }
}

if (fail.length === 0) { console.log('\n[smoke-ui] PASS'); process.exit(0); }
console.error(`\n[smoke-ui] FAIL — ${fail.length} lỗi.`);
process.exit(1);
