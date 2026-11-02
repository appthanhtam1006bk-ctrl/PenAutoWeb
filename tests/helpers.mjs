// ============================================================
// PenAutoWeb — Test helpers (dùng chung cho tests/)
// Zero-dependency: chỉ dùng node:test + node:assert/strict.
// ============================================================

/** Chuẩn hoá id random (b-*, br-*, r-*, ...) để so sánh deep-equal. */
export function normIds(o) {
  return JSON.parse(JSON.stringify(o, (k, v) => (k === 'id' ? '*' : v)));
}

export const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Storage in-memory cho Checkpoint (get/set/list/setMany). */
export function memStorage() {
  const map = new Map();
  return {
    _map: map,
    get: async (k) => (map.has(k) ? map.get(k) : null),
    set: async (k, v) => { if (v == null) map.delete(k); else map.set(k, v); },
    list: async (p) => [...map.keys()].filter((k) => k.startsWith(p)),
    setMany: async (kv) => { for (const [k, v] of Object.entries(kv)) map.set(k, v); },
    remove: async (k) => { map.delete(k); },
    getMany: async (keys) => {
      const out = {};
      for (const k of keys) if (map.has(k)) out[k] = map.get(k);
      return out;
    },
  };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fakeEl() {
  return new Proxy(
    { _pawBound: false, value: '', checked: false, dataset: {}, style: {} },
    {
      get(t, p) {
        if (p in t) return t[p];
        if (p === 'classList') return { add() {}, remove() {}, toggle() {}, contains() { return false; } };
        if (p === 'querySelector') return () => fakeEl();
        if (p === 'querySelectorAll') return () => [];
        if (p === 'closest') return () => null;
        if (p === 'getBoundingClientRect') return () => ({ right: 0, top: 0 });
        if (p === Symbol.toPrimitive) return () => '';
        return (...a) => fakeEl();
      },
      set(t, p, v) { t[p] = v; return true; },
    }
  );
}

/**
 * Stub DOM + chrome tối thiểu để gọi render/bind fns.
 * Gọi 1 lần ở đầu file test cần DOM (trước khi invoke, import thì không cần).
 */
export function installDom() {
  globalThis.document = globalThis.document || {
    getElementById: () => fakeEl(),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => fakeEl(),
    addEventListener() {},
    body: fakeEl(),
    activeElement: null,
  };
  globalThis.window = globalThis.window || { innerWidth: 100, innerHeight: 100 };
  globalThis.prompt = globalThis.prompt || (() => null);
  globalThis.confirm = globalThis.confirm || (() => false);
  globalThis.chrome = globalThis.chrome || { runtime: { sendMessage: (m, cb) => cb && cb({ ok: true }) } };
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: { clipboard: { writeText: async () => {} } },
      configurable: true,
    });
  } catch {}
}

/** Hooks stub cho panels (renderAll/Table, toast, log...). */
export function panelHooks(overrides = {}) {
  return {
    renderAll() {}, renderTable() {}, setMasterStatus() {},
    toastOk() {}, toastWarn() {}, toastErr() {}, toastInfo() {},
    log() {}, openFilePicker() {}, forceCommit() {},
    compileScenario: () => ({ steps: [] }), showInfoDialog() {},
    ...overrides,
  };
}
