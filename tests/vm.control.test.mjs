// ============================================================
// VM — CONTROL FLOW + EXCEPTION + DATA + BẢNG TÍNH (tổng lực)
// Test bằng cách CHẠY scenario thật qua VM (adapters rỗng — chỉ control/data/table).
// Bao phủ: If · ForEach · While · Break · Continue · Call · Return · Throw ·
//          Try/Catch · Retry · biến đa tầng + toán · đọc/ghi Bảng tính (lẻ +
//          mảng/nhóm) · lồng sâu nhiều tầng · lặp số lần lớn.
//
// LƯU Ý ngữ nghĩa VM (đã kiểm chứng):
//   · Đọc biến trong bước phải là biểu thức `{{ tên }}` (chuỗi trần được coi
//     là literal, không eval).
//   · `set`/`math` dùng setClimbing → biến ghi TRONG if/loop chỉ leo tới biến
//     đã tồn tại ở tầng ngoài; vì vậy phải KHỞI TẠO biến trước khi ghi trong
//     thân if/loop nếu muốn đọc lại sau.
//   · RpaError.message có tiền tố "[PenAutoWeb] ".
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { VM } from '../src/core/vm/vm.js';

// ---------------- Harness ----------------
function newVM() {
  const events = [];
  const vm = new VM({
    adapters: {},
    logger: { debug() {}, info() {}, warn() {}, error() {} },
    storage: {},
    onEvent: (e) => events.push(e),
  });
  return { vm, events };
}

async function runMain(steps, { inputs = {}, scenarios = [] } = {}) {
  const { vm, events } = newVM();
  for (const s of scenarios) vm.register(s);
  vm.register({ id: 'main', inputs, steps });
  const result = await vm.run('main', inputs);
  return { result, vm, events, eventsFor: (t) => events.filter((e) => e.type === t) };
}

const sc = (id, steps, inputs = {}) => ({ id, inputs, steps });

// ---------------- Step factories ----------------
const setV = (v, value, valueType = 'number') => ({ type: 'set', mode: 'value', var: v, valueType, value });
const setE = (v, expr) => ({ type: 'set', mode: 'expression', var: v, expr });
const setFrom = (v, kind, expr, extra = {}) => ({ type: 'set', mode: 'from', var: v, source: { kind, expr, ...extra } });
const mathB = (v, op, value) => ({ type: 'math', mode: 'basic', var: v, op, value });
const mathE = (v, expr) => ({ type: 'math', mode: 'expression', var: v, expr });
const mathC = (v, op, left, right) => ({ type: 'math', mode: 'compare', var: v, op, left, right });
const mathF = (v, fn, args) => ({ type: 'math', mode: 'function', var: v, fn, args });
const ifStep = (cond, doSteps, defaultSteps) => ({ type: 'if', branches: [{ cond, do: doSteps }], default: defaultSteps || [] });
const feA = (list, as, doSteps, extra = {}) => ({ type: 'forEach', mode: 'array', array: { list, as, ...extra }, do: doSteps });
const feO = (expr, keyAs, valueAs, doSteps) => ({ type: 'forEach', mode: 'object', object: { expr, keyAs, valueAs }, do: doSteps });
const feR = (from, to, step, as, doSteps) => ({ type: 'forEach', mode: 'range', range: { from, to, step, as }, do: doSteps });
const feT = (count, as, doSteps) => ({ type: 'forEach', mode: 'times', times: { count, as }, do: doSteps });
const wCond = (cond, doSteps, maxIter = 10000) => ({ type: 'while', mode: 'condition', condition: { cond, maxIter }, do: doSteps });
const wDo = (cond, doSteps) => ({ type: 'while', mode: 'doWhile', doWhile: { cond }, do: doSteps });
const wUntil = (cond, doSteps) => ({ type: 'while', mode: 'until', until: { cond }, do: doSteps });
const brk = () => ({ type: 'break' });
const brkC = (cond) => ({ type: 'break', mode: 'conditional', conditional: { cond } });
const cont = () => ({ type: 'continue' });
const contC = (cond) => ({ type: 'continue', mode: 'conditional', conditional: { cond } });
const retVal = (value, valueType = 'number') => ({ type: 'return', mode: 'value', value: { valueType, value } });
const retVar = (name, valueType = 'number') => retVal('{{ ' + name + ' }}', valueType);
const retObj = (fields) => ({ type: 'return', mode: 'object', object: { fields: fields.map(([key, valueType, value]) => ({ key, valueType, value })) } });
const thrMsg = (error) => ({ type: 'throw', mode: 'message', message: { error } });
const thrStruct = (code, message, meta) => ({ type: 'throw', mode: 'structured', structured: { code, message, meta: meta || {} } });

// ---------------- Workbook / table factories ----------------
const wb = (cells = {}, rows = 20, cols = 10, hasHeader = false) => ({
  activeSheet: 'Sheet1',
  sheets: [{ name: 'Sheet1', rows, cols, hasHeader, cells }],
  namedRanges: {},
});
const wBind = (o) => ({ enabled: true, when: 'before', mode: 'setCell', sheet: 'Sheet1', name: o.name || 'w', ...o });
const rBind = (o) => ({ enabled: true, mode: 'cell', sheet: 'Sheet1', name: o.name || 'r', ...o });
const tableStep = (o) => ({ type: 'table', workbook: wb(), advanced: {}, ...o });
function cellOf(workbook, addr, sheet = 'Sheet1') {
  const s = workbook.sheets.find((x) => x.name === sheet);
  return s ? s.cells[addr] : undefined;
}

// ============================================================
describe('If — nhánh + mặc định + lồng nhau', () => {
  it('chọn đúng nhánh theo điều kiện (nhiều nhánh)', async () => {
    const steps = [
      setV('x', 5), setV('r', '', 'string'),
      { type: 'if', branches: [
        { cond: '{{ x > 10 }}', do: [setV('r', 'big', 'string')] },
        { cond: '{{ x > 0 }}', do: [setV('r', 'pos', 'string')] },
      ], default: [setV('r', 'other', 'string')] },
      retVar('r', 'string'),
    ];
    assert.equal((await runMain(steps)).result, 'pos');
  });

  it('rơi vào default khi không nhánh nào đúng', async () => {
    const steps = [
      setV('x', -1), setV('r', 0),
      { type: 'if', branches: [{ cond: '{{ x > 0 }}', do: [setV('r', 1)] }], default: [setV('r', 99)] },
      retVar('r'),
    ];
    assert.equal((await runMain(steps)).result, 99);
  });

  it('if lồng 3 tầng', async () => {
    const steps = [
      setV('a', 1), setV('b', 2), setV('c', 3), setV('out', 0),
      ifStep('{{ a == 1 }}', [
        ifStep('{{ b == 2 }}', [
          ifStep('{{ c == 3 }}', [setV('out', 7)], [setV('out', -1)]),
        ]),
      ]),
      retVar('out'),
    ];
    assert.equal((await runMain(steps)).result, 7);
  });

  it('then/else dạng cũ', async () => {
    const steps = [setV('x', 0), setV('r', 0), { type: 'if', cond: '{{ x > 0 }}', then: [setV('r', 1)], else: [setV('r', 2)] }, retVar('r')];
    assert.equal((await runMain(steps)).result, 2);
  });
});

// ============================================================
describe('ForEach — array/object/range/times + lồng nhau', () => {
  it('array + indexAs: cộng dồn + đếm', async () => {
    const steps = [
      setV('arr', [10, 20, 30, 40], 'json'),
      setV('sum', 0), setV('cnt', 0),
      feA('{{ arr }}', 'it', [mathB('sum', '+', '{{ it }}'), mathB('cnt', '+', 1)], { indexAs: 'i' }),
      retObj([['sum', 'number', '{{ sum }}'], ['cnt', 'number', '{{ cnt }}']]),
    ];
    assert.deepEqual((await runMain(steps)).result, { sum: 100, cnt: 4 });
  });

  it('array filter + limit + reverse', async () => {
    const steps = [
      setV('arr', [1, 2, 3, 4, 5, 6], 'json'),
      setV('out', '', 'string'),
      feA('{{ arr }}', 'it', [setE('out', 'out + it')], { filter: '{{ it % 2 == 0 }}', limit: 2, reverse: true }),
      retVar('out', 'string'),
    ];
    // chẵn: [2,4,6] → reverse [6,4,2] → limit 2 → [6,4] → "64"
    assert.equal((await runMain(steps)).result, '64');
  });

  it('object: lặp key/value', async () => {
    const steps = [
      setV('o', { a: 1, b: 2, c: 3 }, 'json'),
      setV('sum', 0), setV('keys', '', 'string'),
      feO('{{ o }}', 'k', 'v', [mathB('sum', '+', '{{ v }}'), setE('keys', 'keys + k')]),
      retObj([['sum', 'number', '{{ sum }}'], ['keys', 'string', '{{ keys }}']]),
    ];
    assert.deepEqual((await runMain(steps)).result, { sum: 6, keys: 'abc' });
  });

  it('range dương + âm', async () => {
    const steps = [
      setV('s1', 0), setV('s2', 0),
      feR(1, 5, 1, 'i', [mathB('s1', '+', '{{ i }}')]),
      feR(5, 1, -1, 'j', [mathB('s2', '+', '{{ j }}')]),
      retObj([['s1', 'number', '{{ s1 }}'], ['s2', 'number', '{{ s2 }}']]),
    ];
    assert.deepEqual((await runMain(steps)).result, { s1: 15, s2: 15 });
  });

  it('times: biến nhận chỉ số 0-based', async () => {
    const steps = [setV('sum', 0), feT(5, 'n', [mathB('sum', '+', '{{ n }}')]), retVar('sum')];
    assert.equal((await runMain(steps)).result, 10); // 0+1+2+3+4
  });

  it('NESTED forEach 40×25 = 1000 vòng + cộng dồn', async () => {
    const steps = [
      setV('total', 0),
      feT(40, 'i', [feT(25, 'j', [mathB('total', '+', 1)])]),
      retVar('total'),
    ];
    assert.equal((await runMain(steps)).result, 1000);
  });
});

// ============================================================
describe('While — condition/doWhile/until + lồng + guard', () => {
  it('condition: đếm tới 10', async () => {
    const steps = [setV('i', 0), wCond('{{ i < 10 }}', [mathB('i', '+', 1)]), retVar('i')];
    assert.equal((await runMain(steps)).result, 10);
  });

  it('doWhile: chạy ít nhất 1 lần', async () => {
    const steps = [setV('i', 0), setV('runs', 0), wDo('{{ i < 0 }}', [mathB('runs', '+', 1), mathB('i', '+', 1)]), retVar('runs')];
    assert.equal((await runMain(steps)).result, 1);
  });

  it('until: dừng khi điều kiện đúng', async () => {
    const steps = [setV('i', 0), wUntil('{{ i >= 4 }}', [mathB('i', '+', 1)]), retVar('i')];
    assert.equal((await runMain(steps)).result, 4);
  });

  it('while lồng: tổng 5×4', async () => {
    const steps = [
      setV('i', 0), setV('total', 0),
      wCond('{{ i < 5 }}', [
        setV('j', 0),
        wCond('{{ j < 4 }}', [mathB('total', '+', 1), mathB('j', '+', 1)]),
        mathB('i', '+', 1),
      ]),
      retVar('total'),
    ];
    assert.equal((await runMain(steps)).result, 20);
  });

  it('vượt maxIter → lỗi', async () => {
    await assert.rejects(() => runMain([wCond('{{ true }}', [setV('x', 1)], 3)]), /maxIter/);
  });
});

// ============================================================
describe('Break / Continue — simple + conditional + lồng', () => {
  it('break dừng vòng lặp', async () => {
    const steps = [setV('sum', 0), feT(100, 'n', [ifStep('{{ n == 5 }}', [brk()]), mathB('sum', '+', '{{ n }}')]), retVar('sum')];
    assert.equal((await runMain(steps)).result, 10); // 0..4
  });

  it('continue bỏ qua phần còn lại', async () => {
    const steps = [
      setV('sum', 0),
      feT(10, 'n', [ifStep('{{ n % 2 == 1 }}', [cont()]), mathB('sum', '+', '{{ n }}')]),
      retVar('sum'),
    ];
    assert.equal((await runMain(steps)).result, 20); // 0+2+4+6+8
  });

  it('conditional break/continue', async () => {
    const steps = [
      setV('even', 0),
      feT(10, 'n', [brkC('{{ n >= 8 }}'), contC('{{ n % 2 == 1 }}'), mathB('even', '+', 1)]),
      retVar('even'),
    ];
    assert.equal((await runMain(steps)).result, 4); // 0,2,4,6
  });

  it('break ở vòng trong KHÔNG thoát vòng ngoài', async () => {
    const steps = [
      setV('outerRuns', 0),
      feT(3, 'i', [mathB('outerRuns', '+', 1), feT(10, 'j', [brkC('{{ j == 1 }}')])]),
      retVar('outerRuns'),
    ];
    assert.equal((await runMain(steps)).result, 3);
  });

  it('break ngoài vòng lặp → lỗi', async () => {
    await assert.rejects(() => runMain([brk()]), /break ngoài vòng lặp/);
  });
});

// ============================================================
describe('Call Scenario — simple/output/chain/parallel + lồng', () => {
  const dual = sc('dual', [mathE('out', 'n * 2'), retVar('out')], { n: 1 });

  it('output: gọi và nhận kết quả qua `as`', async () => {
    const steps = [
      { type: 'call', mode: 'output', output: { scenario: 'dual', inputs: { n: 21 }, as: 'r' } },
      retVar('r'),
    ];
    assert.equal((await runMain(steps, { scenarios: [dual] })).result, 42);
  });

  it('output: dùng kết quả để tính tiếp', async () => {
    const steps = [
      { type: 'call', mode: 'output', output: { scenario: 'dual', inputs: { n: 5 }, as: 'r' } },
      mathE('r2', 'r + 1'),
      retVar('r2'),
    ];
    assert.equal((await runMain(steps, { scenarios: [dual] })).result, 11);
  });

  it('chain: nhiều scenario tuần tự', async () => {
    const inc = sc('inc', [mathE('out', 'x + 1'), retVar('out')], { x: 0 });
    const steps = [
      { type: 'call', mode: 'chain', chain: { steps: [
        { scenario: 'inc', inputs: { x: 10 }, as: 'a' },
        { scenario: 'inc', inputs: { x: '{{ a }}' }, as: 'b' },
      ], stopOnError: true } },
      retVar('b'),
    ];
    assert.equal((await runMain(steps, { scenarios: [inc] })).result, 12);
  });

  it('parallel: chạy song song + nhận mảng', async () => {
    const steps = [
      { type: 'call', mode: 'parallel', parallel: { calls: [
        { scenario: 'dual', inputs: { n: 1 } },
        { scenario: 'dual', inputs: { n: 2 } },
        { scenario: 'dual', inputs: { n: 3 } },
      ], as: 'rs', failFast: true } },
      retObj([['a', 'number', '{{ rs[0] }}'], ['b', 'number', '{{ rs[1] }}'], ['c', 'number', '{{ rs[2] }}']]),
    ];
    assert.deepEqual((await runMain(steps, { scenarios: [dual] })).result, { a: 2, b: 4, c: 6 });
  });

  it('NESTED 3 tầng: main → A → B → C', async () => {
    const C = sc('C', [mathE('out', 'v + 1'), retVar('out')], { v: 0 });
    const B = sc('B', [
      { type: 'call', mode: 'output', output: { scenario: 'C', inputs: { v: '{{ v }}' }, as: 'c' } },
      mathE('out', 'c * 10'),
      retVar('out'),
    ], { v: 0 });
    const A = sc('A', [
      { type: 'call', mode: 'output', output: { scenario: 'B', inputs: { v: '{{ v }}' }, as: 'b' } },
      mathE('out', 'b + 100'),
      retVar('out'),
    ], { v: 0 });
    const steps = [
      { type: 'call', mode: 'output', output: { scenario: 'A', inputs: { v: 4 }, as: 'r' } },
      retVar('r'),
    ];
    assert.equal((await runMain(steps, { scenarios: [C, B, A] })).result, 150); // (4+1)*10+100
  });

  it('ĐỆ QUY: giai thừa(6) = 720', async () => {
    const fact = sc('fact', [
      ifStep('{{ n <= 1 }}', [retVal(1)]),
      { type: 'call', mode: 'output', output: { scenario: 'fact', inputs: { n: '{{ n - 1 }}' }, as: 'sub' } },
      setE('prod', 'n * sub'),
      retVar('prod'),
    ], { n: 1 });
    const steps = [
      { type: 'call', mode: 'output', output: { scenario: 'fact', inputs: { n: 6 }, as: 'r' } },
      retVar('r'),
    ];
    assert.equal((await runMain(steps, { scenarios: [fact] })).result, 720);
  });
});

// ============================================================
describe('Return — value/object/conditional + thoát lồng', () => {
  it('return value/object', async () => {
    assert.equal((await runMain([setV('x', 9), retVar('x')])).result, 9);
    const r2 = await runMain([setV('a', 1), setV('b', 2), retObj([['a', 'number', '{{ a }}'], ['b', 'number', '{{ b }}']])]);
    assert.deepEqual(r2.result, { a: 1, b: 2 });
  });

  it('return conditional', async () => {
    const steps = [
      setV('err', 0),
      { type: 'return', mode: 'conditional', conditional: {
        cond: '{{ err != 0 }}',
        then: { valueType: 'string', value: 'fail' },
        else: { valueType: 'string', value: 'ok' },
      } },
    ];
    assert.equal((await runMain(steps)).result, 'ok');
  });

  it('return từ trong vòng lặp lồng → thoát ngay tới run()', async () => {
    const steps = [
      setV('found', 0),
      feT(100, 'i', [
        feT(100, 'j', [
          ifStep('{{ i == 3 && j == 2 }}', [setV('found', '{{ i * 100 + j }}'), retVar('found')]),
        ]),
      ]),
      retVal(-1),
    ];
    assert.equal((await runMain(steps)).result, 302);
  });
});

// ============================================================
describe('Throw + Try/Catch — 4 mode + lồng + finally', () => {
  it('try/simple: bắt lỗi, bind catchAs', async () => {
    const steps = [
      setV('msg', 'none', 'string'),
      { type: 'try', mode: 'simple', simple: { catchAs: 'err' },
        do: [thrStruct('E_CUSTOM', 'bùm {{ 1 + 1 }}')],
        catch: { do: [setE('msg', 'err.message')] } },
      retVar('msg', 'string'),
    ];
    assert.match((await runMain(steps)).result, /bùm 2/);
  });

  it('try/multiCatch: khớp theo code', async () => {
    const steps = [
      setV('which', '', 'string'),
      { type: 'try', mode: 'multiCatch', multiCatch: { catchers: [
        { matchCode: 'E_OTHER', as: 'e1', do: [setV('which', 'other', 'string')] },
        { matchCode: 'E_CUSTOM', as: 'e2', do: [setV('which', 'custom', 'string')] },
      ] },
        do: [thrStruct('E_CUSTOM', 'x')] },
      retVar('which', 'string'),
    ];
    assert.equal((await runMain(steps)).result, 'custom');
  });

  it('try/multiCatch: không khớp → ném lại', async () => {
    const steps = [
      { type: 'try', mode: 'multiCatch', multiCatch: { catchers: [{ matchCode: 'E_OTHER', as: 'e', do: [] }] },
        do: [thrStruct('E_CUSTOM', 'không bắt')] },
    ];
    await assert.rejects(() => runMain(steps), /không bắt/);
  });

  it('try/withFinally: finally chạy khi thành công', async () => {
    const steps = [
      setV('fin', 0),
      { type: 'try', mode: 'withFinally', withFinally: { catchAs: 'err', runFinallyOnSuccess: true },
        do: [setV('ok', 1)], catch: { do: [] }, finally: [mathB('fin', '+', 1)] },
      retVar('fin'),
    ];
    assert.equal((await runMain(steps)).result, 1);
  });

  it('try/withFinally: finally chạy khi lỗi + catch xử lý', async () => {
    const steps = [
      setV('fin', 0), setV('caught', 0),
      { type: 'try', mode: 'withFinally', withFinally: { catchAs: 'err', runFinallyOnSuccess: true },
        do: [thrMsg('lỗi X')], catch: { do: [mathB('caught', '+', 1)] }, finally: [mathB('fin', '+', 1)] },
      retObj([['caught', 'number', '{{ caught }}'], ['fin', 'number', '{{ fin }}']]),
    ];
    assert.deepEqual((await runMain(steps)).result, { caught: 1, fin: 1 });
  });

  it('try/retryCatch: thử lại rồi mới catch', async () => {
    const steps = [
      setV('tries', 0), setV('caught', '', 'string'),
      { type: 'try', mode: 'retryCatch', retryCatch: { retryTimes: 2, retryDelay: 0, catchAs: 'finalError' },
        do: [mathB('tries', '+', 1), thrStruct('E_FAIL', 'vẫn lỗi')],
        catch: { do: [setE('caught', 'finalError.message')] } },
      retObj([['tries', 'number', '{{ tries }}'], ['caught', 'string', '{{ caught }}']]),
    ];
    const r = (await runMain(steps)).result;
    assert.equal(r.tries, 3);            // body chạy 1 + retry 2
    assert.match(r.caught, /vẫn lỗi/);
  });

  it('return trong try → finally vẫn chạy rồi return', async () => {
    const steps = [
      setV('fin', 0),
      { type: 'try', mode: 'withFinally', withFinally: { catchAs: 'e' },
        do: [retVal(42)], catch: { do: [] }, finally: [mathB('fin', '+', 1)] },
      retVar('fin'),
    ];
    assert.equal((await runMain(steps)).result, 42);
  });

  it('try lồng: catch trong catch', async () => {
    const steps = [
      setV('depth', 0),
      { type: 'try', mode: 'simple', simple: { catchAs: 'e1' },
        do: [thrMsg('outer')],
        catch: { do: [
          mathB('depth', '+', 1),
          { type: 'try', mode: 'simple', simple: { catchAs: 'e2' },
            do: [thrMsg('inner')], catch: { do: [mathB('depth', '+', 1)] } },
        ] } },
      retVar('depth'),
    ];
    assert.equal((await runMain(steps)).result, 2);
  });
});

// ============================================================
describe('Retry — fixed/exponential/custom/until + retryIf + onRetry', () => {
  it('fixed: thất bại 2 lần rồi thành công', async () => {
    const steps = [
      setV('tries', 0),
      { type: 'retry', mode: 'fixed', fixed: { times: 5, delay: 0 }, do: [
        mathB('tries', '+', 1),
        ifStep('{{ tries < 3 }}', [thrMsg('chưa xong')]),
      ] },
      retVar('tries'),
    ];
    assert.equal((await runMain(steps)).result, 3);
  });

  it('fixed: hết lượt → ném lỗi cuối', async () => {
    await assert.rejects(() => runMain([
      { type: 'retry', mode: 'fixed', fixed: { times: 2, delay: 0 }, do: [thrMsg('luôn lỗi')] },
    ]), /luôn lỗi/);
  });

  it('exponential: baseDelay 0 (không chờ)', async () => {
    const steps = [
      setV('tries', 0),
      { type: 'retry', mode: 'exponential', exponential: { times: 3, baseDelay: 0, backoff: 2, maxDelay: 0, jitter: 0 }, do: [
        mathB('tries', '+', 1),
        ifStep('{{ tries < 4 }}', [thrMsg('x')]),
      ] },
      retVar('tries'),
    ];
    assert.equal((await runMain(steps)).result, 4);
  });

  it('custom delays', async () => {
    const steps = [
      setV('tries', 0),
      { type: 'retry', mode: 'custom', custom: { delays: [0, 0, 0], stopOnSuccess: true }, do: [
        mathB('tries', '+', 1),
        ifStep('{{ tries < 3 }}', [thrMsg('y')]),
      ] },
      retVar('tries'),
    ];
    assert.equal((await runMain(steps)).result, 3);
  });

  it('until: dừng khi điều kiện đúng sau vài lần', async () => {
    const steps = [
      setV('count', 0),
      { type: 'retry', mode: 'until', until: { cond: '{{ count >= 3 }}', maxAttempts: 10, interval: 0, timeout: 0 }, do: [
        mathB('count', '+', 1),
      ] },
      retVar('count'),
    ];
    assert.equal((await runMain(steps)).result, 3);
  });

  it('retryIf: không khớp code → ném ngay (không retry)', async () => {
    await assert.rejects(() => runMain([
      setV('tries', 0),
      { type: 'retry', mode: 'fixed', fixed: { times: 5, delay: 0 }, retryIf: '{{ error.code == "E_NET" }}', do: [
        mathB('tries', '+', 1),
        thrStruct('E_USER', 'không retry'),
      ] },
    ]), /không retry/);
  });

  it('onRetry: chạy mỗi lần thử lại + có error/$attempt', async () => {
    const steps = [
      setV('tries', 0), setV('retries', 0), setE('codes', '""'),
      { type: 'retry', mode: 'fixed', fixed: { times: 3, delay: 0 },
        onRetry: [mathB('retries', '+', 1), setE('codes', 'codes + error.code')],
        do: [
          mathB('tries', '+', 1),
          ifStep('{{ tries < 3 }}', [thrStruct('E_TMP', 't')]),
        ] },
      retObj([['tries', 'number', '{{ tries }}'], ['retries', 'number', '{{ retries }}'], ['codes', 'string', '{{ codes }}']]),
    ];
    assert.deepEqual((await runMain(steps)).result, { tries: 3, retries: 2, codes: 'E_TMPE_TMP' });
  });
});

// ============================================================
describe('Data — biến đa tầng + toán (đọc/ghi nhiều lớp)', () => {
  it('set value/expression/multi/from', async () => {
    const steps = [
      setV('a', 2), setV('b', 3),
      setE('c', 'a + b'),
      { type: 'set', mode: 'multi', assignments: [
        { var: 'd', valueType: 'number', value: '{{ c * 2 }}' },
        { var: 'e', valueType: 'string', value: 'x{{ a }}' },
      ] },
      setV('arr', [10, 20, 30], 'json'),
      setFrom('first', 'array_index', 'arr', { index: 1 }),
      setFrom('len', 'array_length', 'arr'),
      retObj([
        ['c', 'number', '{{ c }}'], ['d', 'number', '{{ d }}'], ['e', 'string', '{{ e }}'],
        ['first', 'number', '{{ first }}'], ['len', 'number', '{{ len }}'],
      ]),
    ];
    assert.deepEqual((await runMain(steps)).result, { c: 5, d: 10, e: 'x2', first: 20, len: 3 });
  });

  it('object đa tầng: đọc/ghi sâu', async () => {
    const steps = [
      setV('u', { profile: { name: 'An', stats: { score: 5 } } }, 'json'),
      setE('name', 'u.profile.name'),
      setE('score2', 'u.profile.stats.score + 1'),
      retObj([['name', 'string', '{{ name }}'], ['score2', 'number', '{{ score2 }}']]),
    ];
    assert.deepEqual((await runMain(steps)).result, { name: 'An', score2: 6 });
  });

  it('math basic/expression/function/compare', async () => {
    const steps = [
      setV('x', 10),
      mathB('x', '+', 5),      // 15
      mathB('x', '*', 2),      // 30
      mathB('x', '%', 7),      // 2
      mathE('y', 'x * x * x'), // 8
      mathF('s', 'sum', [1, 2, 3, 4]), // 10
      mathF('avg', 'avg', [2, 4, 6]),  // 4
      mathC('big', '>', '{{ y }}', 4), // true
      retObj([['x', 'number', '{{ x }}'], ['y', 'number', '{{ y }}'], ['s', 'number', '{{ s }}'], ['avg', 'number', '{{ avg }}'], ['big', 'boolean', '{{ big }}']]),
    ];
    assert.deepEqual((await runMain(steps)).result, { x: 2, y: 8, s: 10, avg: 4, big: true });
  });

  it('vòng lặp lồng ghi/đọc biến đa tầng', async () => {
    const steps = [
      setV('acc', 0),
      feT(5, 'i', [
        setV('inner', 0),
        feR(1, '{{ i }}', 1, 'j', [mathB('inner', '+', '{{ j }}')]), // i<1 → range rỗng
        mathB('acc', '+', '{{ inner }}'),
      ]),
      retVar('acc'),
    ];
    // i=0→0; i=1→1; i=2→3; i=3→6; i=4→10 → 20
    assert.equal((await runMain(steps)).result, 20);
  });
});

// ============================================================
describe('Bảng tính — ghi lẻ (cell) / ghi nhóm (object, range) / appendRow', () => {
  it('ghi 1 ô qua addr + xác nhận qua event workbook-changed', async () => {
    const { eventsFor } = await runMain([
      setV('v', 123),
      tableStep({ writeBindings: [wBind({ mode: 'setCell', addr: 'A1', data: '{{ v }}' })] }),
    ]);
    const ev = eventsFor('table.workbook-changed');
    assert.equal(ev.length, 1);
    assert.equal(cellOf(ev[0].workbook, 'A1'), 123);
  });

  it('ghi nhóm: object map (nhiều ô một lúc)', async () => {
    const { eventsFor } = await runMain([
      setV('a', 1), setV('b', 2), setV('c', 3),
      tableStep({ writeBindings: [wBind({ mode: 'setCell', data: { A1: '{{ a }}', B1: '{{ b }}', C1: '{{ c }}' } })] }),
    ]);
    const w = eventsFor('table.workbook-changed')[0].workbook;
    assert.deepEqual([cellOf(w, 'A1'), cellOf(w, 'B1'), cellOf(w, 'C1')], [1, 2, 3]);
  });

  it('ghi nhóm: range 2D (writeRange)', async () => {
    const grid = [['{{ 1 + 1 }}', 4], [6, '{{ 2 * 4 }}']];
    const { eventsFor } = await runMain([
      tableStep({ writeBindings: [wBind({ mode: 'writeRange', range: 'A1:B2', data: grid })] }),
    ]);
    const w = eventsFor('table.workbook-changed')[0].workbook;
    assert.deepEqual([cellOf(w, 'A1'), cellOf(w, 'B1'), cellOf(w, 'A2'), cellOf(w, 'B2')], [2, 4, 6, 8]);
  });

  it('appendRow: ghi 1 hàng vào cuối', async () => {
    const { eventsFor } = await runMain([
      setV('row', ['x', 'y', 'z'], 'json'),
      tableStep({ writeBindings: [wBind({ mode: 'appendRow', data: '{{ row }}' })] }),
    ]);
    const w = eventsFor('table.workbook-changed')[0].workbook;
    assert.deepEqual([cellOf(w, 'A1'), cellOf(w, 'B1'), cellOf(w, 'C1')], ['x', 'y', 'z']);
  });

  it('when=after: ghi sau khi đọc', async () => {
    const { eventsFor } = await runMain([
      setV('k', 77),
      tableStep({ writeBindings: [wBind({ when: 'after', mode: 'setCell', addr: 'D4', data: '{{ k }}' })] }),
    ]);
    assert.equal(cellOf(eventsFor('table.workbook-changed')[0].workbook, 'D4'), 77);
  });

  it('dryRun: KHÔNG ghi (không emit)', async () => {
    const { eventsFor } = await runMain([
      setV('v', 5),
      tableStep({ writeBindings: [wBind({ mode: 'setCell', addr: 'A1', data: '{{ v }}', dryRun: true })] }),
    ]);
    assert.equal(eventsFor('table.workbook-changed').length, 0);
  });

  it('strictWrite: binding lỗi → ném', async () => {
    await assert.rejects(() => runMain([
      tableStep({ advanced: { strictWrite: true }, writeBindings: [
        wBind({ mode: 'setCell', sheet: 'Missing', addr: 'A1', data: 1 }),
      ] }),
    ]), /Missing/);
  });
});

// ============================================================
describe('Bảng tính — đọc lẻ (cell) / đọc nhóm (row/col/range/dataRows/all)', () => {
  const seeded = wb({ A1: 10, B1: 20, C1: 30, A2: 40, B2: 50, C2: 60, A3: 70, B3: 80, C3: 90 }, 20, 5);

  it('đọc 1 ô (cell)', async () => {
    const steps = [tableStep({ workbook: seeded, readBindings: [rBind({ mode: 'cell', addr: 'B2', as: 'v' })] }), retVar('v')];
    assert.equal((await runMain(steps)).result, 50);
  });

  it('đọc nhiều ô (cell nhiều addr) → mảng', async () => {
    const steps = [tableStep({ workbook: seeded, readBindings: [rBind({ mode: 'cell', addr: 'A1, C1, A3', as: 'v' })] }), retVar('v', 'json')];
    assert.deepEqual((await runMain(steps)).result, [10, 30, 70]);
  });

  it('đọc theo hàng (row)', async () => {
    const steps = [tableStep({ workbook: seeded, readBindings: [rBind({ mode: 'row', addr: '2', as: 'v' })] }), retVar('v', 'json')];
    assert.deepEqual((await runMain(steps)).result, [40, 50, 60, '', '']);
  });

  it('đọc theo cột (col)', async () => {
    const steps = [tableStep({ workbook: wb({ A1: 1, A2: 2, A3: 3 }, 3, 2), readBindings: [rBind({ mode: 'col', addr: 'A', as: 'v' })] }), retVar('v', 'json')];
    assert.deepEqual((await runMain(steps)).result, [1, 2, 3]);
  });

  it('đọc vùng (range) → mảng 2D', async () => {
    const steps = [tableStep({ workbook: seeded, readBindings: [rBind({ mode: 'range', range: 'A1:B2', as: 'v' })] }), retVar('v', 'json')];
    assert.deepEqual((await runMain(steps)).result, [[10, 20], [40, 50]]);
  });

  it('đọc dataRows (bỏ hàng trống)', async () => {
    const steps = [tableStep({ workbook: seeded, readBindings: [rBind({ mode: 'dataRows', as: 'v' })] }), retVar('v', 'json')];
    const rows = (await runMain(steps)).result;
    assert.equal(rows.length, 3);
    assert.deepEqual(rows[0].slice(0, 3), [10, 20, 30]);
  });

  it('đọc all', async () => {
    const steps = [tableStep({ workbook: wb({ A1: 1, B1: 2, A2: 3, B2: 4 }, 2, 2), readBindings: [rBind({ mode: 'all', as: 'v' })] }), retVar('v', 'json')];
    assert.deepEqual((await runMain(steps)).result, [[1, 2], [3, 4]]);
  });
});

// ============================================================
describe('Bảng tính — TÍCH HỢP: ghi nhóm + đọc nhóm + tính toán lồng', () => {
  it('ghi range 20×10 = 200 ô rồi đọc lại', async () => {
    const grid = Array.from({ length: 20 }, (_, r) => Array.from({ length: 10 }, (_, c) => (r + 1) * (c + 1)));
    const steps = [
      setV('grid', grid, 'json'),
      tableStep({
        workbook: wb({}, 20, 10),
        writeBindings: [wBind({ mode: 'writeRange', range: 'A1:J20', data: '{{ grid }}' })],
        readBindings: [rBind({ mode: 'range', range: 'A1:J20', as: 'back' })],
      }),
      retObj([
        ['a11', 'number', '{{ back[0][0] }}'],
        ['j20', 'number', '{{ back[19][9] }}'],
        ['rows', 'number', '{{ back.length }}'],
        ['cols', 'number', '{{ back[0].length }}'],
      ]),
    ];
    assert.deepEqual((await runMain(steps)).result, { a11: 1, j20: 200, rows: 20, cols: 10 });
  });

  it('đọc nhóm → forEach tính tổng/max → ghi nhóm (object) → đọc lại', async () => {
    const seeded = wb({ A1: 1, B1: 2, C1: 3, A2: 4, B2: 5, C2: 6, A3: 7, B3: 8, C3: 9 }, 3, 3);
    const steps = [
      setV('sum', 0), setV('max', 0),
      tableStep({ workbook: seeded, readBindings: [rBind({ mode: 'range', range: 'A1:C3', as: 'grid' })] }),
      feA('{{ grid }}', 'row', [
        feA('{{ row }}', 'cell', [
          mathB('sum', '+', '{{ cell }}'),
          ifStep('{{ cell > max }}', [setE('max', 'cell')]),
        ]),
      ]),
      tableStep({
        workbook: wb({}, 3, 3),
        writeBindings: [wBind({ mode: 'setCell', data: { A1: '{{ sum }}', B1: '{{ max }}' } })],
        readBindings: [rBind({ mode: 'range', range: 'A1:B1', as: 'out' })],
      }),
      retVar('out', 'json'),
    ];
    assert.deepEqual((await runMain(steps)).result, [[45, 9]]);
  });

  it('mix mọi control: while → forEach → if → try → retry → ghi cell', async () => {
    const steps = [
      setV('i', 0), setV('okCount', 0), setV('errCount', 0),
      wCond('{{ i < 6 }}', [
        feA('{{ [1,2,3,4] }}', 'n', [
          ifStep('{{ n % 2 == 0 }}', [
            { type: 'try', mode: 'simple', simple: { catchAs: 'e' },
              do: [
                { type: 'retry', mode: 'fixed', fixed: { times: 2, delay: 0 }, do: [
                  ifStep('{{ false }}', [thrMsg('never')]),
                  mathB('okCount', '+', 1),
                ] },
              ],
              catch: { do: [mathB('errCount', '+', 1)] } },
          ], [
            { type: 'try', mode: 'simple', simple: { catchAs: 'e2' },
              do: [thrMsg('lẻ')], catch: { do: [mathB('errCount', '+', 1)] } },
          ]),
        ]),
        mathB('i', '+', 1),
      ]),
      tableStep({ writeBindings: [wBind({ mode: 'setCell', addr: 'A1', data: '{{ okCount }}' })] }),
      retObj([
        ['ok', 'number', '{{ okCount }}'],
        ['err', 'number', '{{ errCount }}'],
      ]),
    ];
    assert.deepEqual((await runMain(steps)).result, { ok: 12, err: 12 });
  });
});

// ============================================================
describe('VM — dialog custom: chuẩn hoá kind nút', () => {
  it('kind lạ → "ok"; thiếu kind → neutral; hợp lệ giữ nguyên', async () => {
    const captured = [];
    const vm = new VM({
      adapters: { web: { dialog: async (opt) => { captured.push(opt); return { button: 'b1' }; } } },
      logger: { debug() {}, info() {}, warn() {}, error() {} },
      storage: {}, onEvent() {},
    });
    vm.register({ id: 'main', steps: [{
      type: 'dialog', mode: 'custom',
      custom: { buttons: [
        { id: 'b1', label: 'A', kind: 'weird' },
        { id: 'b2', label: 'B' },
        { id: 'b3', label: 'C', kind: 'danger' },
      ] },
    }] });
    await vm.run('main', {});
    const btns = captured[0].custom.buttons;
    assert.equal(btns[0].kind, 'ok');
    assert.equal(btns[1].kind, undefined);
    assert.equal(btns[2].kind, 'danger');
  });
});
