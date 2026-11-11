// blockDefs.migrate — registry generic + fixed-point + bảo toàn dữ liệu flat.
// Hồi quy cho fix v3.20.2 (7 dòng delete va chạm tên sub-object).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as bd from '../src/ui/blockDefs.js';
import { eq } from './helpers.mjs';

const FLATS = {
  click: { type: 'click', selector: '#b' },
  input: { type: 'input', selector: '#u', value: 'v' },
  forEach: { type: 'forEach', array: { expr: '{{xs}}' } },
  while: { type: 'while', cond: '{{c}}' },
  break: { type: 'break' },
  continue: { type: 'continue', cond: '{{x}}' },
  call: { type: 'call', scenario: 'a.b' },
  return: { type: 'return', value: 1 },
  throw: { type: 'throw', message: 'boom' },
  try: { type: 'try', do: [] },
  retry: { type: 'retry', times: 2 },
  navigate: { type: 'navigate', url: 'https://x.com' },
  select: { type: 'select', selector: '#s', value: 'v' },
  check: { type: 'check', selector: '#c' },
  hover: { type: 'hover', selector: '#h' },
  scroll: { type: 'scroll', action: 'bottom' },
  upload: { type: 'upload', selector: '#f', path: 'a.csv' },
  screenshot: { type: 'screenshot', mode: 'viewport' },
  sleep: { type: 'sleep', ms: 100 },
  log: { type: 'log', message: 'hi' },
  dialog: { type: 'dialog', mode: 'confirm', title: 'T' },
  script: { type: 'script', code: 'return 1;' },
};

describe('migrate-registry', () => {
  it('đủ 22 type', () => {
    assert.equal(Object.keys(bd.MIGRATE_REGISTRY).length, 22);
  });

  for (const [type, flat] of Object.entries(FLATS)) {
    it(`generic ≡ per-type: ${type}`, () => {
      const entry = bd.MIGRATE_REGISTRY[type];
      assert.ok(entry, 'thiếu registry');
      assert.deepEqual(
        bd.migrateFlatToNested(JSON.parse(JSON.stringify(flat))),
        entry.migrate(JSON.parse(JSON.stringify(flat)))
      );
    });

    it(`fixed-point: ${type}`, () => {
      const once = bd.migrateFlatToNested(JSON.parse(JSON.stringify(flat)));
      assert.ok(bd.isNestedStep(once));
      assert.ok(eq(bd.migrateFlatToNested(JSON.parse(JSON.stringify(once))), once));
    });
  }

  it('type ngoài registry pass-through', () => {
    const s = { type: 'table', foo: 1 };
    assert.ok(eq(bd.migrateFlatToNested({ ...s }), s));
    assert.equal(bd.isNestedStep(s), true);
    assert.equal(bd.isNestedStep(null), true);
  });
});

describe('migrate-bao-toan-du-lieu-flat (v3.20.2)', () => {
  it('return giữ value', () => {
    const r = bd.migrateFlatToNested({ type: 'return', value: 1 });
    assert.equal(r.mode, 'value');
    assert.equal(r.value.value, 1);
    assert.equal(r.value.valueType, 'number');
  });
  it('select giữ value', () => {
    const s = bd.migrateFlatToNested({ type: 'select', selector: '#s', value: 'v' });
    assert.equal(s.mode, 'value');
    assert.equal(s.value.value, 'v');
    assert.equal(s.value.selector, '#s');
  });
  it('screenshot giữ fullpage', () => {
    const s = bd.migrateFlatToNested({ type: 'screenshot', fullpage: true, as: 'shot' });
    assert.equal(s.mode, 'fullpage');
    assert.equal(s.fullpage.as, 'shot');
  });
  it('log giữ message', () => {
    const l = bd.migrateFlatToNested({ type: 'log', level: 'warn', message: 'hi' });
    assert.equal(l.mode, 'message');
    assert.equal(l.message.message, 'hi');
    assert.equal(l.message.level, 'warn');
  });
  it('input/check không mất dữ liệu (đối chứng)', () => {
    const i = bd.migrateFlatToNested({ type: 'input', selector: '#u', value: 'hello' });
    assert.equal(i.text.value, 'hello');
    const c = bd.migrateFlatToNested({ type: 'check', selector: '#c', value: false });
    assert.equal(c.simple.action, 'uncheck');
  });
});
