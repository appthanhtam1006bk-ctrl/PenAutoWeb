// ============================================================
// PenAutoWeb — ScheduleRegistry (v3.100.0)
// Test normalize + registry storage/alarm hooks (không chrome API).
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ScheduleRegistry, normalizeSchedule, SCHEDULE_ERR,
  SCHEDULE_ALARM_PREFIX, SCHEDULE_INDEX_KEY
} from '../src/runtime/schedule.js';
import { memStorage } from './helpers.mjs';

const NOW = 1_800_000_000_000; // cố định cho test deterministic

const onceRaw = (over = {}) => ({
  id: 's1', scenarioId: 'sc1', mode: 'once', when: NOW + 3600_000, ...over
});
const intervalRaw = (over = {}) => ({
  id: 's2', scenarioId: 'sc2', mode: 'interval', periodMinutes: 5, ...over
});

function alarmHooks() {
  const created = [];
  const cleared = [];
  const existing = new Set();
  return {
    created, cleared, existing,
    hooks: {
      createAlarm: async (name, spec) => { created.push([name, spec]); existing.add(name); },
      clearAlarm: async (name) => { cleared.push(name); existing.delete(name); },
      getAlarm: async (name) => existing.has(name)
    }
  };
}

// ─────────────── NORMALIZE ───────────────
describe('normalizeSchedule', () => {
  it('once hợp lệ → entry đầy đủ', () => {
    const e = normalizeSchedule(onceRaw(), NOW);
    assert.equal(e.id, 's1');
    assert.equal(e.mode, 'once');
    assert.equal(e.when, NOW + 3600_000);
    assert.equal(e.nextRunAt, e.when);
    assert.equal(e.enabled, true);
    assert.deepEqual(e.inputs, {});
    assert.equal(e.runCount, 0);
  });

  it('interval hợp lệ → nextRunAt = now + period', () => {
    const e = normalizeSchedule(intervalRaw(), NOW);
    assert.equal(e.mode, 'interval');
    assert.equal(e.periodMinutes, 5);
    assert.equal(e.nextRunAt, NOW + 5 * 60_000);
  });

  it('enabled=false + inputs giữ nguyên', () => {
    const e = normalizeSchedule(onceRaw({ enabled: false, inputs: { a: 1 } }), NOW);
    assert.equal(e.enabled, false);
    assert.deepEqual(e.inputs, { a: 1 });
  });

  it('inputs không phải object → {}', () => {
    assert.deepEqual(normalizeSchedule(onceRaw({ inputs: [1, 2] }), NOW).inputs, {});
    assert.deepEqual(normalizeSchedule(onceRaw({ inputs: 'x' }), NOW).inputs, {});
  });

  it('thiếu id → MISSING_ID', () => {
    assert.throws(() => normalizeSchedule({ scenarioId: 'sc', mode: 'once', when: NOW + 1 }, NOW),
      (e) => e.code === SCHEDULE_ERR.MISSING_ID);
  });

  it('thiếu scenarioId → MISSING_SCENARIO', () => {
    assert.throws(() => normalizeSchedule({ id: 's', mode: 'once', when: NOW + 1 }, NOW),
      (e) => e.code === SCHEDULE_ERR.MISSING_SCENARIO);
  });

  it('mode lạ/thiếu → BAD_MODE', () => {
    assert.throws(() => normalizeSchedule(onceRaw({ mode: 'daily' }), NOW),
      (e) => e.code === SCHEDULE_ERR.BAD_MODE);
    assert.throws(() => normalizeSchedule({ id: 's', scenarioId: 'sc' }, NOW),
      (e) => e.code === SCHEDULE_ERR.BAD_MODE);
  });

  it('once: thiếu when / when quá khứ → BAD_WHEN', () => {
    assert.throws(() => normalizeSchedule({ id: 's', scenarioId: 'sc', mode: 'once' }, NOW),
      (e) => e.code === SCHEDULE_ERR.BAD_WHEN);
    assert.throws(() => normalizeSchedule(onceRaw({ when: NOW - 1 }), NOW),
      (e) => e.code === SCHEDULE_ERR.BAD_WHEN);
    assert.throws(() => normalizeSchedule(onceRaw({ when: 'abc' }), NOW),
      (e) => e.code === SCHEDULE_ERR.BAD_WHEN);
  });

  it('interval: period < 1 / lẻ / vượt cap → BAD_PERIOD', () => {
    assert.throws(() => normalizeSchedule(intervalRaw({ periodMinutes: 0 }), NOW),
      (e) => e.code === SCHEDULE_ERR.BAD_PERIOD);
    assert.throws(() => normalizeSchedule(intervalRaw({ periodMinutes: 1.5 }), NOW),
      (e) => e.code === SCHEDULE_ERR.BAD_PERIOD);
    assert.throws(() => normalizeSchedule(intervalRaw({ periodMinutes: 999999 }), NOW),
      (e) => e.code === SCHEDULE_ERR.BAD_PERIOD);
    assert.throws(() => normalizeSchedule({ id: 's', scenarioId: 'sc', mode: 'interval' }, NOW),
      (e) => e.code === SCHEDULE_ERR.BAD_PERIOD);
  });
});

// ─────────────── REGISTRY ───────────────
describe('ScheduleRegistry', () => {
  it('put → lưu storage + index + tạo alarm đúng spec', async () => {
    const st = memStorage();
    const { hooks, created } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);

    const e = await reg.put(onceRaw(), NOW);
    assert.equal(e.id, 's1');

    const saved = await st.get('paw:schedule:s1');
    assert.equal(saved.id, 's1');
    assert.deepEqual(await st.get(SCHEDULE_INDEX_KEY), ['s1']);
    assert.equal(created.length, 1);
    assert.equal(created[0][0], SCHEDULE_ALARM_PREFIX + 's1');
    assert.deepEqual(created[0][1], { when: NOW + 3600_000 });
  });

  it('put interval → alarm periodInMinutes + delayInMinutes', async () => {
    const st = memStorage();
    const { hooks, created } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    await reg.put(intervalRaw(), NOW);
    const spec = created[0][1];
    assert.equal(spec.periodInMinutes, 5);
    assert.equal(spec.delayInMinutes, 1);
  });

  it('put disabled → không tạo alarm', async () => {
    const st = memStorage();
    const { hooks, created } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    await reg.put(onceRaw({ enabled: false }), NOW);
    assert.equal(created.length, 0);
  });

  it('list → sort theo createdAt', async () => {
    const st = memStorage();
    const reg = new ScheduleRegistry(st, alarmHooks().hooks);
    await reg.put(onceRaw({ id: 'b', createdAt: 200 }), NOW);
    await reg.put(onceRaw({ id: 'a', createdAt: 100 }), NOW);
    const list = await reg.list();
    assert.deepEqual(list.map((x) => x.id), ['a', 'b']);
  });

  it('list bỏ qua entry hỏng (id không khớp)', async () => {
    const st = memStorage();
    await st.set(SCHEDULE_INDEX_KEY, ['ghost']);
    await st.set('paw:schedule:ghost', { id: 'khac' });
    const reg = new ScheduleRegistry(st, alarmHooks().hooks);
    assert.deepEqual(await reg.list(), []);
  });

  it('get: có / không có', async () => {
    const st = memStorage();
    const reg = new ScheduleRegistry(st, alarmHooks().hooks);
    await reg.put(onceRaw(), NOW);
    assert.equal((await reg.get('s1')).id, 's1');
    assert.equal(await reg.get('nope'), null);
  });

  it('setEnabled(false) → clearAlarm; (true) → tạo lại', async () => {
    const st = memStorage();
    const { hooks, created, cleared } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    await reg.put(onceRaw(), NOW);

    await reg.setEnabled('s1', false);
    assert.equal((await reg.get('s1')).enabled, false);
    assert.equal(cleared.length, 1);

    await reg.setEnabled('s1', true);
    assert.equal(created.length, 2, 'tạo lại alarm khi bật');
  });

  it('remove → xoá key + index + clearAlarm', async () => {
    const st = memStorage();
    const { hooks, cleared } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    await reg.put(onceRaw(), NOW);
    await reg.remove('s1');
    assert.equal(await st.get('paw:schedule:s1'), null);
    assert.deepEqual(await st.get(SCHEDULE_INDEX_KEY), []);
    assert.equal(cleared[0], SCHEDULE_ALARM_PREFIX + 's1');
  });

  it('vượt SCHEDULE_MAX_ENTRIES → LIMIT', async () => {
    const st = memStorage();
    const reg = new ScheduleRegistry(st, alarmHooks().hooks);
    for (let i = 0; i < 20; i++) {
      await reg.put(onceRaw({ id: 's' + i }), NOW);
    }
    await assert.rejects(
      () => reg.put(onceRaw({ id: 'overflow' }), NOW),
      (e) => e.code === SCHEDULE_ERR.LIMIT
    );
  });

  it('put cập nhật lịch cũ không tăng index', async () => {
    const st = memStorage();
    const reg = new ScheduleRegistry(st, alarmHooks().hooks);
    await reg.put(onceRaw(), NOW);
    await reg.put(onceRaw({ when: NOW + 7200_000 }), NOW);
    assert.deepEqual(await st.get(SCHEDULE_INDEX_KEY), ['s1']);
    assert.equal((await reg.get('s1')).when, NOW + 7200_000);
  });
});

// ─────────────── MARKFIRED ───────────────
describe('markFired', () => {
  it('once → disable + clearAlarm + runCount/lastRunAt', async () => {
    const st = memStorage();
    const { hooks, cleared } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    await reg.put(onceRaw(), NOW);

    const e = await reg.markFired('s1', NOW + 1000);
    assert.equal(e.enabled, false);
    assert.equal(e.runCount, 1);
    assert.equal(e.lastRunAt, NOW + 1000);
    assert.equal(e.nextRunAt, null);
    assert.equal(cleared.length, 1);
  });

  it('interval → vẫn enabled + nextRunAt dịch 1 chu kỳ', async () => {
    const st = memStorage();
    const { hooks, cleared } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    await reg.put(intervalRaw(), NOW);

    const e = await reg.markFired('s2', NOW + 1000);
    assert.equal(e.enabled, true);
    assert.equal(e.nextRunAt, NOW + 1000 + 5 * 60_000);
    assert.equal(cleared.length, 0, 'alarm periodic không bị clear');
  });

  it('markFired lịch không tồn tại → null', async () => {
    const reg = new ScheduleRegistry(memStorage(), alarmHooks().hooks);
    assert.equal(await reg.markFired('ghost'), null);
  });
});

// ─────────────── REBUILD ───────────────
describe('rebuild', () => {
  it('alarm mất → tạo lại; còn nguyên → giữ', async () => {
    const st = memStorage();
    const { hooks, created, existing } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    await reg.put(onceRaw({ id: 'ok' }), NOW);      // alarm tồn tại
    await reg.put(onceRaw({ id: 'lost' }), NOW);    // alarm tồn tại…
    existing.delete(SCHEDULE_ALARM_PREFIX + 'lost'); // …nhưng bị Chrome xoá

    await reg.rebuild(NOW);
    const names = created.map((c) => c[0]);
    assert.equal(names.filter((n) => n.endsWith(':lost')).length, 2, 'lost được tạo lại');
    assert.equal(names.filter((n) => n.endsWith(':ok')).length, 1, 'ok không tạo trùng');
  });

  it('once quá hạn + mất alarm → clamp now + 60s', async () => {
    const st = memStorage();
    const { hooks, existing } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    // when hợp lệ tại thời điểm đặt (NOW-2h) nhưng quá hạn lúc rebuild (NOW)
    await reg.put(onceRaw({ id: 'past', when: NOW - 5000 }), NOW - 7200_000);
    existing.delete(SCHEDULE_ALARM_PREFIX + 'past');

    await reg.rebuild(NOW);
    const e = await reg.get('past');
    assert.equal(e.when, NOW + 60_000, 'clamp về now + 60s');
    assert.equal(e.nextRunAt, e.when);
    assert.equal(e.enabled, true, 'vẫn enabled để chạy bù');
  });

  it('disabled → không tạo alarm', async () => {
    const st = memStorage();
    const { hooks, created, existing } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    await reg.put(onceRaw({ id: 'off', enabled: false }), NOW);
    existing.delete(SCHEDULE_ALARM_PREFIX + 'off');

    await reg.rebuild(NOW);
    assert.equal(created.length, 0);
  });

  it('interval mất alarm → tạo lại periodInMinutes', async () => {
    const st = memStorage();
    const { hooks, created, existing } = alarmHooks();
    const reg = new ScheduleRegistry(st, hooks);
    await reg.put(intervalRaw({ id: 'iv' }), NOW);
    existing.delete(SCHEDULE_ALARM_PREFIX + 'iv');

    await reg.rebuild(NOW);
    const spec = created.find((c) => c[0].endsWith(':iv'))[1];
    assert.equal(spec.periodInMinutes, 5);
    assert.equal(spec.delayInMinutes, 1);
  });
});
