// expression evaluator — {{ }} an toàn, không eval().
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, compileExpr, clearExprCache, getExprStats, setVaultProvider } from '../src/core/expression/evaluator.js';

const CTX = { a: 1, b: 2, name: 'An', user: { age: 30 }, items: [10, 20], flag: true };

describe('toán tử', () => {
  it('số học', () => assert.equal(evaluate('{{ a + b * 2 }}', CTX), 5));
  it('so sánh + ternary', () => assert.equal(evaluate('{{ a > b ? "big" : "small" }}', CTX), 'small'));
  it('boolean', () => assert.equal(evaluate('{{ flag && a < b }}', CTX), true));
});

describe('nội suy chuỗi', () => {
  it('multi-expression', () => assert.equal(evaluate('Tong {{ a }}-{{ b }}', CTX), 'Tong 1-2'));
  it('không có {{ }} trả nguyên', () => assert.equal(evaluate('khong co gi', CTX), 'khong co gi'));
  it('non-string passthrough', () => {
    assert.equal(evaluate(42, CTX), 42);
    assert.equal(evaluate(null, CTX), null);
  });
  it('deep eval object/array', () => {
    assert.deepEqual(evaluate({ x: '{{ a }}', y: ['{{ b }}'] }, CTX), { x: 1, y: [2] });
  });
});

describe('truy cập + whitelist fn', () => {
  it('nested path', () => assert.equal(evaluate('{{ user.age }}', CTX), 30));
  it('member length', () => assert.equal(evaluate('{{ items.length }}', CTX), 2));
  it('upper/len', () => {
    assert.equal(evaluate('{{ upper(name) }}', CTX), 'AN');
    assert.equal(evaluate('{{ len(items) }}', CTX), 2);
  });
  it('path missing → undefined (không throw)', () => {
    assert.equal(evaluate('{{ user.missing.deep }}', CTX), undefined);
  });
});

describe('bảo mật + cache', () => {
  it('hàm ngoài whitelist throw', () => {
    assert.throws(() => evaluate('{{ nosuchfn(a) }}', CTX), /không được phép/);
  });
  it('cú pháp sai throw', () => {
    assert.throws(() => evaluate('{{ a + }}', CTX));
  });
  it('AST cache trả cùng ref', () => {
    clearExprCache();
    assert.ok(compileExpr('a+1') === compileExpr('a+1'));
  });
  it('stats bounded đúng LIMITS', () => {
    const s = getExprStats();
    assert.equal(s.astMax, 2000);
    assert.equal(s.pathMax, 1000);
  });
});

describe('vault() (v3.99.0)', () => {
  it('không có provider → throw rõ ràng', () => {
    assert.throws(() => evaluate('{{ vault("db") }}', CTX), /provider/);
  });
  it('provider trả giá trị (kể cả null khi miss)', () => {
    setVaultProvider((name) => (name === 'db' ? 'sekret' : null));
    try {
      assert.equal(evaluate('{{ vault("db") }}', CTX), 'sekret');
      assert.equal(evaluate('{{ vault("miss") }}', CTX), null);
    } finally {
      setVaultProvider(null);
    }
  });
  it('provider ném lỗi → lỗi lan truyền nguyên văn', () => {
    setVaultProvider(() => { throw new Error('vault boom'); });
    try {
      assert.throws(() => evaluate('{{ vault("db") }}', CTX), /vault boom/);
    } finally {
      setVaultProvider(null);
    }
  });
  it('kết quả vault() dùng được trong biểu thức', () => {
    setVaultProvider(() => ({ pass: 'abc123' }));
    try {
      assert.equal(evaluate('{{ vault("db").pass }}', CTX), 'abc123');
      assert.equal(evaluate('{{ len(vault("db").pass) }}', CTX), 6);
    } finally {
      setVaultProvider(null);
    }
  });
});

describe('index postfix a[i] (khôi phục tính năng "Phần tử mảng [i]")', () => {
  it('items[0], items[1]', () => {
    assert.equal(evaluate('{{ items[0] }}', CTX), 10);
    assert.equal(evaluate('{{ items[1] }}', CTX), 20);
  });
  it('index là biểu thức + index lồng', () => {
    const c = { ...CTX, rows: [[1, 2], [3, 4]] };
    assert.equal(evaluate('{{ items[a - 1] }}', c), 10); // a = 1 → items[0]
    assert.equal(evaluate('{{ rows[1][0] }}', c), 3);
    assert.equal(evaluate('{{ rows[rows.length - 1][1] }}', c), 4);
  });
  it('ngoài biên / null-safe → undefined (không throw)', () => {
    assert.equal(evaluate('{{ items[9] }}', CTX), undefined);
    assert.equal(evaluate('{{ missing[0] }}', CTX), undefined);
    assert.equal(evaluate('{{ missing[0][1] }}', CTX), undefined);
  });
  it('index trong phép toán + ternary', () => {
    assert.equal(evaluate('{{ items[0] + items[1] }}', CTX), 30);
    assert.equal(evaluate('{{ items[0] > items[1] ? "x" : "y" }}', CTX), 'y');
  });
});

