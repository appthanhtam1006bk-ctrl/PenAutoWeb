// Golden fixtures — khóa byte-output của migrate/decompile.
// Thêm/sửa fixture khi đổi hành vi có chủ đích; refactor thuần túy
// KHÔNG được làm file này đỏ (chứng minh không đổi hành vi).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as bd from '../src/ui/blockDefs.js';
import { decompileStep } from '../src/ui/designer.core.js';
import { normIds } from './helpers.mjs';

const FX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const load = (n) => JSON.parse(fs.readFileSync(path.join(FX, n), 'utf8'));

function checkMeta(t, label) {
  assert.equal(t.$schema, 'penautoweb/test-fixture/1.0', label);
  assert.equal(t.tool, 'PenAutoWeb', label);
  assert.ok(t.version, label);
}

describe('golden migrate (flat → nested)', () => {
  const input = load('flat-steps.json');
  const expected = load('expected-migrate.json');
  checkMeta(input, 'flat-steps');
  checkMeta(expected, 'expected-migrate');
  for (const [k, v] of Object.entries(input.cases)) {
    it(`migrate ${k}`, () => {
      const got = normIds(bd.migrateFlatToNested(JSON.parse(JSON.stringify(v))));
      assert.deepEqual(got, expected.cases[k]);
    });
  }
});

describe('golden decompile (nested → block)', () => {
  const input = load('nested-steps.json');
  const expected = load('expected-decompile.json');
  checkMeta(input, 'nested-steps');
  checkMeta(expected, 'expected-decompile');
  for (const [k, v] of Object.entries(input.cases)) {
    it(`decompile ${k}`, () => {
      const got = normIds(decompileStep(JSON.parse(JSON.stringify(v))));
      assert.deepEqual(got, expected.cases[k]);
    });
  }
});

describe('golden legacy shapes', () => {
  const input = load('legacy-steps.json');
  const expected = load('expected-legacy.json');
  checkMeta(input, 'legacy-steps');
  checkMeta(expected, 'expected-legacy');
  for (const c of input.cases) {
    it(`legacy ${c.in.type} → ${c.expect}`, () => {
      const got = normIds(decompileStep(JSON.parse(JSON.stringify(c.in))));
      assert.equal(got.type, c.expect);
      assert.deepEqual(got, expected.cases[c.in.type]);
    });
  }
});
