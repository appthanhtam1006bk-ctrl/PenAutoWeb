// Smoke: xác nhận `node --test tests/` phát hiện file .test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('test-infra', () => {
  it('discovery hoạt động', () => {
    assert.equal(1 + 1, 2);
  });
});
