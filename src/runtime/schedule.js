// ============================================================
// PenAutoWeb — runtime/schedule.js
// ⭐ v3.100.0 — LẬP LỊCH CHẠY SCENARIO
//   · Registry lịch trong storage (prefix "paw:schedule:", index
//     riêng "paw:schedules" — KHÔNG trùng prefix để list() không
//     lẫn index vào kết quả).
//   · 2 mode: once (when — epoch ms) / interval (periodMinutes).
//   · Đồng bộ chrome.alarms qua hooks (background wire) — module
//     này KHÔNG đụng chrome API → test được trong Node.
//   · markFired: once tự disable sau khi chạy; interval cập nhật
//     nextRunAt và alarm periodic tự tiếp tục.
//   · rebuild(): tự hàn gắn alarm sau browser restart (alarms bị
//     Chrome xoá khi browser đóng) — once quá hạn được clamp về
//     now + 60s thay vì bỏ rơi.
// ============================================================

import { k, LIMITS } from "../shared/constants.js";

export const SCHEDULE_ALARM_PREFIX = "paw.sched:";
export const SCHEDULE_INDEX_KEY = "paw:schedules";
export const SCHEDULE_ONCE_PAST_CLAMP_MS = 60_000;

export const SCHEDULE_ERR = Object.freeze({
  MISSING_ID:       "SCHEDULE_MISSING_ID",
  MISSING_SCENARIO: "SCHEDULE_MISSING_SCENARIO",
  BAD_MODE:         "SCHEDULE_BAD_MODE",
  BAD_WHEN:         "SCHEDULE_BAD_WHEN",
  BAD_PERIOD:       "SCHEDULE_BAD_PERIOD",
  LIMIT:            "SCHEDULE_LIMIT"
});

function scheduleError(message, code) {
  const e = new Error(message);
  e.code = code;
  return e;
}

/**
 * Validate + normalize input từ UI (put).
 * @param {Object<string, any>} raw
 * @param {number} [now]
 * @returns {Object<string, any>} entry chuẩn hoá
 * @throws {Error} code SCHEDULE_* nếu không hợp lệ
 */
export function normalizeSchedule(raw, now = Date.now()) {
  if (!raw || typeof raw !== "object") {
    throw scheduleError("Lịch: dữ liệu không hợp lệ", SCHEDULE_ERR.MISSING_ID);
  }
  const id = String(raw.id || "").trim();
  if (!id) throw scheduleError("Lịch: thiếu id", SCHEDULE_ERR.MISSING_ID);
  const scenarioId = String(raw.scenarioId || "").trim();
  if (!scenarioId) throw scheduleError("Lịch: thiếu scenarioId", SCHEDULE_ERR.MISSING_SCENARIO);

  const mode = raw.mode === "interval" ? "interval" : raw.mode === "once" ? "once" : null;
  if (!mode) throw scheduleError("Lịch: mode phải là once|interval", SCHEDULE_ERR.BAD_MODE);

  const entry = {
    id,
    scenarioId,
    mode,
    enabled: raw.enabled !== false,
    inputs: (raw.inputs && typeof raw.inputs === "object" && !Array.isArray(raw.inputs))
      ? { ...raw.inputs }
      : {},
    createdAt: Number(raw.createdAt) || now,
    lastRunAt: Number(raw.lastRunAt) || null,
    nextRunAt: Number(raw.nextRunAt) || null,
    runCount: Math.max(0, Number(raw.runCount) || 0)
  };

  if (mode === "once") {
    const when = Number(raw.when);
    if (!Number.isFinite(when) || when <= now) {
      throw scheduleError("Lịch (once): when phải ở tương lai", SCHEDULE_ERR.BAD_WHEN);
    }
    entry.when = when;
    entry.nextRunAt = when;
  } else {
    const periodMinutes = Number(raw.periodMinutes);
    if (!Number.isInteger(periodMinutes)
        || periodMinutes < 1
        || periodMinutes > LIMITS.SCHEDULE_MAX_PERIOD_MINUTES) {
      throw scheduleError(
        `Lịch (interval): periodMinutes phải là số nguyên 1–${LIMITS.SCHEDULE_MAX_PERIOD_MINUTES}`,
        SCHEDULE_ERR.BAD_PERIOD
      );
    }
    entry.periodMinutes = periodMinutes;
    entry.nextRunAt = now + periodMinutes * 60_000;
  }

  return entry;
}

/**
 * Registry lịch — storage + chrome.alarms hooks.
 */
export class ScheduleRegistry {
  /**
   * @param {Object<string, any>} storage — IStorage
   * @param {Object<string, any>} [hooks]
   *   · createAlarm(name, spec) => Promise|void — spec { when } | { periodInMinutes, delayInMinutes }
   *   · clearAlarm(name) => Promise|void
   *   · getAlarm(name) => Promise<boolean> — alarm đang tồn tại?
   */
  constructor(storage, hooks = {}) {
    this.storage = storage;
    this.hooks = hooks;
  }

  _alarmName(id) { return SCHEDULE_ALARM_PREFIX + id; }

  async _loadIndex() {
    const raw = await this.storage.get(SCHEDULE_INDEX_KEY);
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : [];
  }

  async _saveIndex(ids) {
    await this.storage.set(SCHEDULE_INDEX_KEY, [...new Set(ids)]);
  }

  async _createAlarm(entry) {
    if (typeof this.hooks.createAlarm !== "function") return;
    await this.hooks.createAlarm(this._alarmName(entry.id), this._alarmSpec(entry));
  }

  async _clearAlarm(id) {
    if (typeof this.hooks.clearAlarm !== "function") return;
    await this.hooks.clearAlarm(this._alarmName(id));
  }

  async _hasAlarm(id) {
    if (typeof this.hooks.getAlarm !== "function") return true; // không hook → giả định có
    return !!(await this.hooks.getAlarm(this._alarmName(id)));
  }

  _alarmSpec(entry) {
    if (entry.mode === "once") return { when: entry.when };
    // delayInMinutes ≥ 1 (Chrome < 120 chưa cho phép 0.5)
    return { periodInMinutes: entry.periodMinutes, delayInMinutes: 1 };
  }

  async list() {
    const ids = await this._loadIndex();
    const out = [];
    for (const id of ids) {
      const raw = await this.storage.get(k("schedule:" + id));
      if (raw && raw.id === id) out.push(raw);
    }
    out.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    return out;
  }

  async get(id) {
    const raw = await this.storage.get(k("schedule:" + id));
    return (raw && raw.id === id) ? raw : null;
  }

  /**
   * Thêm/cập nhật lịch (input từ UI → normalize).
   * @returns {Promise<Object<string, any>>} entry đã lưu
   */
  async put(raw) {
    const entry = normalizeSchedule(raw);
    const ids = await this._loadIndex();
    if (!ids.includes(entry.id) && ids.length >= LIMITS.SCHEDULE_MAX_ENTRIES) {
      throw scheduleError(
        `Lịch: tối đa ${LIMITS.SCHEDULE_MAX_ENTRIES} lịch`,
        SCHEDULE_ERR.LIMIT
      );
    }
    await this.storage.set(k("schedule:" + entry.id), entry);
    if (!ids.includes(entry.id)) {
      ids.push(entry.id);
      await this._saveIndex(ids);
    }
    if (entry.enabled) await this._createAlarm(entry);
    else await this._clearAlarm(entry.id);
    return entry;
  }

  async remove(id) {
    await this.storage.remove(k("schedule:" + id));
    const ids = await this._loadIndex();
    await this._saveIndex(ids.filter((x) => x !== id));
    await this._clearAlarm(id);
  }

  async setEnabled(id, enabled) {
    const entry = await this.get(id);
    if (!entry) return null;
    entry.enabled = !!enabled;
    await this.storage.set(k("schedule:" + id), entry);
    if (entry.enabled) await this._createAlarm(entry);
    else await this._clearAlarm(id);
    return entry;
  }

  /**
   * Ghi nhận 1 lần chạy (onAlarm). once → tự disable.
   * @returns {Promise<Object<string, any>|null>} entry sau cập nhật
   */
  async markFired(id, now = Date.now()) {
    const entry = await this.get(id);
    if (!entry) return null;
    entry.runCount = (entry.runCount || 0) + 1;
    entry.lastRunAt = now;
    if (entry.mode === "once") {
      entry.enabled = false;
      entry.nextRunAt = null;
    } else {
      entry.nextRunAt = now + entry.periodMinutes * 60_000;
    }
    await this.storage.set(k("schedule:" + id), entry);
    if (!entry.enabled) await this._clearAlarm(id);
    return entry;
  }

  /**
   * Hàn gắn alarm sau SW restart / browser restart.
   * Alarm còn nguyên → giữ; mất → tạo lại. Once quá hạn
   * (browser đóng khi đến giờ) → clamp now + 60s để vẫn chạy.
   */
  async rebuild(now = Date.now()) {
    const entries = await this.list();
    for (const entry of entries) {
      if (!entry.enabled) continue;
      if (await this._hasAlarm(entry.id)) continue;
      if (entry.mode === "once" && entry.when <= now) {
        entry.when = now + SCHEDULE_ONCE_PAST_CLAMP_MS;
        entry.nextRunAt = entry.when;
        await this.storage.set(k("schedule:" + entry.id), entry);
      }
      await this._createAlarm(entry);
    }
  }
}
