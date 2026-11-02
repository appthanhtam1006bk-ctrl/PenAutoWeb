// ============================================================
// PenAutoWeb — Vault.getSync (v3.99.0)
// Test đọc credential đồng bộ cho expression runtime.
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Vault, VAULT_ERR } from '../src/shared/vault.js';
import { memStorage } from './helpers.mjs';

function installChromeSession() {
  const session = new Map();
  globalThis.chrome = globalThis.chrome || {};
  globalThis.chrome.storage = globalThis.chrome.storage || {};
  globalThis.chrome.storage.session = {
    get: async (k) => ({ [k]: session.get(k) ?? null }),
    set: async (o) => { for (const [k, v] of Object.entries(o)) session.set(k, v); },
    remove: async (k) => { session.delete(k); },
  };
  return session;
}

describe('Vault getSync', () => {
  it('chưa unlock → ném VAULT_LOCKED', () => {
    installChromeSession();
    const v = new Vault(memStorage());
    try {
      v.getSync('x');
      assert.fail('phải ném');
    } catch (e) {
      assert.equal(e.code, VAULT_ERR.LOCKED);
    }
  });

  it('unlock rồi → đọc đúng giá trị (đồng bộ)', async () => {
    installChromeSession();
    const st = memStorage();
    const v = new Vault(st);
    await v.unlock('pass123');
    await v.put('login', { username: 'u', password: 'p' });
    assert.deepEqual(v.getSync('login'), { username: 'u', password: 'p' });
    assert.equal(v.getSync('missing'), null);
  });

  it('lock lại → ném VAULT_LOCKED', async () => {
    installChromeSession();
    const st = memStorage();
    const v = new Vault(st);
    await v.unlock('pass123');
    await v.put('x', 'secret');
    assert.equal(v.getSync('x'), 'secret');
    await v.lock();
    try {
      v.getSync('x');
      assert.fail('phải ném');
    } catch (e) {
      assert.equal(e.code, VAULT_ERR.LOCKED);
    }
  });
});
