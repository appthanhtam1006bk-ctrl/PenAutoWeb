// ============================================================
// VM — CẤU TRÚC MODULE SAU KHI TÁCH (v3.103.0, TECH_DEBT §1)
//   vm.js (2.238 dòng) → vm.control.js (VMControl) + vm.table.js
//   (VMTable) + helper module-level → vm.helpers.js.
//   Chuỗi kế thừa: VMWeb ← VMControl ← VMTable ← VM.
// Test bảo vệ 3 điều:
//   1) dispatch đa module vẫn chạy (method ở module này gọi `this.`
//      của module khác — rủi ro lớn nhất của tách class).
//   2) helper dùng chung là MỘT bản thể (WeakMap step-meta chia sẻ
//      giữa vm.js và vm.table.js → không được nhân bản).
//   3) không có bản sao method / không vòng import.
// Không kiểm tra nội dung thuật toán (đã có vm.control/flat/wrap/web).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { VM } from '../src/core/vm/vm.js';
import { VMTable } from '../src/core/vm/vm.table.js';
import { VMControl } from '../src/core/vm/vm.control.js';
import { VMWeb } from '../src/core/vm/vm.web.js';
import { Scope } from '../src/core/vm/scope.js';
import {
  _setStepMeta, _getStepMeta, looksWrapped, THROW_PRESET_CODES, THROW_PRESET_MESSAGES,
  makeRowCtx, compareValues, getSortKey, splitAddrs, coerceForCell,
  normalizeWritePayload, makeEmptyWorkbook, findNextRow
} from '../src/core/vm/vm.helpers.js';

const here = (f) => fileURLToPath(new URL('../src/core/vm/' + f, import.meta.url));
const src = (f) => readFileSync(here(f), 'utf8');

// ---------------- Harness (adapters rỗng: chỉ control + table) ----------------
function newVM() {
  const events = [];
  const vm = new VM({
    adapters: {},
    logger: { debug() {}, info() {}, warn() {}, error() {} },
    storage: {},
    onEvent: (e) => events.push(e)
  });
  return { vm, events };
}
async function runMain(steps) {
  const { vm, events } = newVM();
  vm.register({ id: 'main', inputs: {}, steps });
  const result = await vm.run('main', {});
  return { result, vm, events };
}
const setV = (v, value, valueType = 'number') =>
  ({ type: 'set', mode: 'value', var: v, valueType, value });
const mathB = (v, op, value) => ({ type: 'math', mode: 'basic', var: v, op, value });
const ifStep = (cond, doSteps) =>
  ({ type: 'if', branches: [{ cond, do: doSteps }], default: [] });
const thrMsg = (error) => ({ type: 'throw', mode: 'message', message: { error } });
const feA = (list, as, doSteps) =>
  ({ type: 'forEach', mode: 'array', array: { list, as }, do: doSteps });
const retVal = (value, valueType = 'number') =>
  ({ type: 'return', mode: 'value', value: { valueType, value } });
const wb = (cells = {}) => ({
  activeSheet: 'Sheet1',
  sheets: [{ name: 'Sheet1', rows: 20, cols: 10, hasHeader: false, cells }],
  namedRanges: {}
});
const tableStep = (o) => ({ type: 'table', workbook: wb(), advanced: {}, ...o });

// ============================================================
describe('VM · chuỗi kế thừa sau khi tách module', () => {
  it('VM ← VMTable ← VMControl ← VMWeb', () => {
    assert.equal(Object.getPrototypeOf(VM), VMTable);
    assert.equal(Object.getPrototypeOf(VMTable), VMControl);
    assert.equal(Object.getPrototypeOf(VMControl), VMWeb);
    assert.equal(Object.getPrototypeOf(VMWeb), Function.prototype);
  });

  it('instance VM vẫn instanceof đầy đủ các lớp', () => {
    const { vm } = newVM();
    assert.ok(vm instanceof VM && vm instanceof VMTable &&
      vm instanceof VMControl && vm instanceof VMWeb);
  });

  it('method nằm ĐÚNG lớp: control ở VMControl, table ở VMTable, lõi ở VM', () => {
    const own = (C) => new Set(Object.getOwnPropertyNames(C.prototype));
    const ctrl = own(VMControl);
    const table = own(VMTable);
    const core = own(VM);
    for (const m of ['_runForEachStep', '_runWhileStep', '_runTryStep',
      '_runRetryStep', '_runCallStep', '_runThrowStep', '_runIfStep',
      '_runBreakStep', '_runContinueStep', '_runReturnStep']) {
      assert.ok(ctrl.has(m), `${m} phải thuộc VMControl`);
      assert.ok(!core.has(m) && !table.has(m), `${m} không được bị sao chép`);
    }
    for (const m of ['_runTableStep', '_applyReadBinding', '_applyWriteBinding']) {
      assert.ok(table.has(m), `${m} phải thuộc VMTable`);
      assert.ok(!ctrl.has(m) && !core.has(m), `${m} không được bị sao chép`);
    }
    for (const m of ['run', 'runSteps', 'ctx', 'register', 'abort']) {
      assert.ok(core.has(m), `${m} phải ở lại vm.js (lớp lõi)`);
    }
  });

  it('không có method bị trùng tên trên 2 lớp của chuỗi', () => {
    const seen = new Map();
    for (const C of [VM, VMTable, VMControl, VMWeb]) {
      for (const n of Object.getOwnPropertyNames(C.prototype)) {
        if (n === 'constructor') continue;
        assert.ok(!seen.has(n), `method "${n}" xuất hiện ở cả ${seen.get(n)} và ${C.name}`);
        seen.set(n, C.name);
      }
    }
  });

  it('vm.js gọn lại: không còn chứa thân method control/table', () => {
    const s = src('vm.js');
    assert.ok(!/^ {2}(async )?_runForEachStep\(/m.test(s), 'vm.js vẫn định nghĩa _runForEachStep');
    assert.ok(!/^ {2}_runTableStep\(/m.test(s), 'vm.js vẫn định nghĩa _runTableStep');
    assert.ok(/export class VM extends VMTable/.test(s));
    assert.ok(s.split('\n').length < 700, 'vm.js phải dưới 700 dòng');
  });

  it('vm.helpers.js không import module VM → chống vòng import', () => {
    const s = src('vm.helpers.js');
    for (const bad of ['./vm.js', './vm.web.js', './vm.control.js', './vm.table.js']) {
      assert.ok(!s.includes(`"${bad}"`), `vm.helpers.js không được import ${bad}`);
    }
  });
});

// ============================================================
describe('VM · helper module-level dùng chung (vm.helpers.js)', () => {
  it('step meta: cùng một WeakMap cho mọi module', () => {
    const step = { type: 'log', mode: 'message' };
    assert.equal(_getStepMeta(step), null);
    _setStepMeta(step, { stepIndex: 3, key: 's:flow:3', type: 'log' });
    assert.deepEqual(_getStepMeta(step), { stepIndex: 3, key: 's:flow:3', type: 'log' });
    _setStepMeta(null, { x: 1 });                       // không crash
    assert.equal(_getStepMeta('not-an-object'), null);
    assert.equal(_getStepMeta(step).key, 's:flow:3');   // không bị ghi đè
  });

  it('looksWrapped + throw preset (frozen)', () => {
    assert.equal(looksWrapped('{{ a + b }}'), true);
    assert.equal(looksWrapped('a + b'), false);
    assert.equal(looksWrapped(null), false);
    assert.equal(THROW_PRESET_CODES.timeout, 'E_TIMEOUT');
    assert.equal(THROW_PRESET_CODES.validation, 'E_USER');
    assert.equal(typeof THROW_PRESET_MESSAGES.user, 'string');
    assert.ok(Object.isFrozen(THROW_PRESET_CODES) && Object.isFrozen(THROW_PRESET_MESSAGES));
  });

  it('coerceForCell: number/bool/const/ chuỗi dài', () => {
    assert.equal(coerceForCell('42'), 42);
    assert.equal(coerceForCell('3.5'), 3.5);
    assert.equal(coerceForCell('true'), true);
    assert.equal(coerceForCell('FALSE'), false);
    assert.equal(coerceForCell('=SUM(A1:A2)'), '=SUM(A1:A2)');
    assert.equal(coerceForCell('1234567890123456789'), '1234567890123456789');
    assert.equal(coerceForCell('x'.repeat(600)).length, 500);
    assert.equal(coerceForCell(null), '');
  });

  it('normalizeWritePayload: scalar / cell= / range= / JSON', () => {
    assert.deepEqual(normalizeWritePayload({ a: 1 }), { kind: 'object', value: { a: 1 } });
    assert.deepEqual(normalizeWritePayload([[1, 2]]), { kind: 'grid', value: [[1, 2]] });
    assert.deepEqual(normalizeWritePayload('A1 = 5'), { kind: 'cellExpr', addr: 'A1', value: '5' });
    assert.deepEqual(normalizeWritePayload('A1:B2 = 7'),
      { kind: 'rangeExpr', range: 'A1:B2', value: '7' });
    assert.deepEqual(normalizeWritePayload('[1,2,3]'), { kind: 'grid', value: [1, 2, 3] });
    assert.deepEqual(normalizeWritePayload('{"A1": 1}'), { kind: 'object', value: { A1: 1 } });
    assert.deepEqual(normalizeWritePayload('chữ thường'), { kind: 'scalar', value: 'chữ thường' });
  });

  it('splitAddrs / compareValues / getSortKey', () => {
    assert.deepEqual(splitAddrs('A1, B2\nC3; D4  '), ['A1', 'B2', 'C3', 'D4']);
    assert.deepEqual(splitAddrs(''), []);
    assert.ok(compareValues(2, 10) < 0);                 // so số, không so chuỗi
    assert.equal(compareValues('', 'x'), 1);             // rỗng xuống cuối
    assert.equal(compareValues(null, null), 0);
    assert.ok(compareValues('a', 'b') < 0);
    assert.equal(getSortKey({ B: 7 }, 'B'), 7);
    assert.equal(getSortKey([1, 2, 3], 'C'), 3);         // row mảng → cột letter
    assert.equal(getSortKey(null, 'A'), null);
  });

  it('makeEmptyWorkbook / findNextRow', () => {
    const w = makeEmptyWorkbook();
    assert.equal(w.activeSheet, 'Sheet1');
    assert.equal(w.sheets.length, 1);
    assert.equal(findNextRow(w.sheets[0]), 0);
    w.sheets[0].cells.A5 = 1;
    w.sheets[0].cells.B12 = 2;
    assert.equal(findNextRow(w.sheets[0]), 12);
  });

  it('makeRowCtx: thêm row + named range, vẫn thấy biến scope', () => {
    const { vm } = newVM();
    const scope = new Scope(null, { total: 9 });
    const ctx = makeRowCtx(vm, scope, { name: 'Pen', qty: 2 }, wb({ A1: 1 }));
    assert.deepEqual(ctx.row, { name: 'Pen', qty: 2 });
    assert.equal(ctx.total, 9);                          // proxy → scope.get
    assert.equal(ctx.nr.khongTonTai, undefined);         // named range không có → undefined
    assert.equal('row' in ctx, true);
  });
});

// ============================================================
describe('VM · dispatch xuyên module (điều hành thật)', () => {
  it('forEach (VMControl) ghi bảng tính (VMTable) từng phần tử', async () => {
    const { result } = await runMain([
      tableStep({
        writeBindings: [{
          enabled: true, when: 'before', mode: 'setCell', sheet: 'Sheet1', name: 'w',
          addr: 'B2', data: '{{ 6 * 7 }}'
        }],
        readBindings: [{ enabled: true, mode: 'cell', sheet: 'Sheet1', name: 'r', addr: 'B2', as: 'got' }]
      }),
      feA([1, 2, 3], 'n', [setV('sum', 0)]),
      retVal('{{ got }}')
    ]);
    assert.equal(result, 42);
  });

  it('try/catch (VMControl) bắt lỗi RpaError từ table step (VMTable)', async () => {
    const { result } = await runMain([
      setV('flag', 0),
      {
        type: 'try', mode: 'simple', simple: { catchAs: 'err' },
        do: [tableStep({
          advanced: { strictWrite: true },
          writeBindings: [{
            enabled: true, when: 'before', mode: 'setCell', sheet: 'Sheet1',
            name: 'bad', addr: 'KHONG-HOP-LE', data: '1'
          }]
        })],
        catch: { do: [setV('flag', 1)] }
      },
      retVal('{{ flag }}')
    ]);
    assert.equal(result, 1);
  });

  it('retry (VMControl) chạy lại table step tới khi điều kiện đúng', async () => {
    const { result } = await runMain([
      setV('n', 0),
      {
        type: 'retry', mode: 'fixed', fixed: { times: 3, delay: 0 },
        do: [
          mathB('n', '+', 1),
          tableStep({
            writeBindings: [{
              enabled: true, when: 'before', mode: 'setCell', sheet: 'Sheet1',
              name: 'w', addr: 'C3', data: '{{ n }}'
            }],
            readBindings: [{
              enabled: true, mode: 'cell', sheet: 'Sheet1', name: 'r', addr: 'C3', as: 'v'
            }]
          }),
          ifStep('{{ n < 2 }}', [thrMsg('chưa đủ')])
        ]
      },
      retVal('{{ n }}')
    ]);
    assert.equal(result, 2);
  });

  it('call (VMControl) chạy scenario con có bảng tính', async () => {
    const child = {
      id: 'child',
      inputs: {},
      steps: [tableStep({
        writeBindings: [{
          enabled: true, when: 'before', mode: 'setCell', sheet: 'Sheet1',
          name: 'w', addr: 'A1', data: '{{ 40 + 59 }}'
        }],
        readBindings: [{ enabled: true, mode: 'cell', sheet: 'Sheet1', name: 'r', addr: 'A1', as: 'x' }]
      }), retVal('{{ x }}')]
    };
    const { vm } = newVM();
    vm.register(child);
    vm.register({
      id: 'main',
      inputs: {},
      steps: [{ type: 'call', mode: 'output', output: { scenario: 'child', inputs: {}, as: 'y' } },
        retVal('{{ y }}')]
    });
    assert.equal(await vm.run('main', {}), 99);
  });

  it('event step vẫn sinh key hợp lệ (WeakMap meta qua 2 module)', async () => {
    const { vm, events } = newVM();
    vm.register({
      id: 'main', inputs: {},
      steps: [setV('a', 1), tableStep({ readBindings: [], writeBindings: [] }), feA([1], 'i', [])]
    });
    await vm.run('main', {});
    const ends = events.filter(e => e.type === 'step.end');
    assert.equal(ends.length, 3);
    for (const e of ends) assert.match(e.key, /^s:/, 'step key phải giữ format s:<flowId>:<seq>');
    assert.deepEqual(new Set(ends.map(e => e.key)).size, 3, 'key phải unique');
  });
});
