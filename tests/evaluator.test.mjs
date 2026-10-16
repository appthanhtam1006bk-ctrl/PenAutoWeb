// expression evaluator — {{ }} an toàn, không eval().
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, compileExpr, clearExprCache, getExprStats } from '../src/core/expression/evaluator.js';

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
