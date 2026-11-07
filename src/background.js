// ============================================================
// PenAutoWeb — background.js
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Keep-alive alarm — self-reschedule 20s khi flow active
//     (giải quyết MV3 SW idle kill giữa flow dài)
//   · onSuspend/onSuspendCanceled — flush pending storage
//   · Logger dùng v3.18.0 (batch sink + streaming)
//   · Storage dùng ChromeStorage v3.18.0 (queueSet + flush)
//   · webRequest listener: fix timer leak + bound netWaiters
//   · WAIT_NET có check method/statusCode
//   · Event batching khi flow chạy nhanh (tùy chọn)
//   · Wire KEEP_ALIVE / CHECKPOINT_FLUSH / STORAGE_FLUSH từ bridge
//   · onSuspend → scheduler.dispose() để flush checkpoint
// ⭐ v3.100.0 — SCHEDULE: alarms cho lịch chạy scenario
// ⭐ v3.101.0 — RECORDER: phiên ghi thao tác (storage.session)
// ============================================================

import { Logger } from "./shared/logger.js";
import { ChromeStorage } from "./adapters/chrome/ChromeStorage.js";
import { ChromeNet } from "./adapters/chrome/ChromeNet.js";
import { WebRouter } from "./adapters/chrome/WebRouter.js";
import { Scheduler } from "./runtime/scheduler.js";
import { ScheduleRegistry, SCHEDULE_ALARM_PREFIX } from "./runtime/schedule.js";
import { bindUIHandlers } from "./platform/chrome/bridge.js";
import { isUsableTabUrl, pickUsableTab } from "./platform/chrome/tabTarget.js";
import { downloadBase64, downloadText } from "./platform/chrome/Downloader.js";
import { Vault, VAULT_ERR } from "./shared/vault.js";
import { MSG, k, LIMITS, STORAGE_KEYS } from "./shared/constants.js";
import { setVaultProvider } from "./core/expression/evaluator.js";
import { markSensitive } from "./shared/sensitive.js";

// ============================================================
// KHỞI TẠO
// ============================================================
const logger = new Logger("debug");
const storage = new ChromeStorage({ logger });
const net = new ChromeNet({ logger });
const vault = new Vault(storage);

// ⭐ v3.99.0 — Vault ↔ runtime: expression `{{ vault('key') }}`
//   đọc credential đồng bộ qua provider; giá trị trả về được
//   đánh dấu nhạy cảm → redact ở checkpoint/event (không log secret).
//   Warm-up cache khi SW khởi động: nếu session passphrase còn
//   (SW restart giữa phiên), flow chạy được ngay không cần re-unlock.
setVaultProvider((name) => markSensitive(vault.getSync(name)));
vault.rehydrate().catch(() => {});

// ⭐ v3.100.0 — Lập lịch chạy scenario qua chrome.alarms
//   Registry lưu storage; hooks wire chrome.alarms. Alarm tồn tại
//   độc lập với SW lifecycle → fire được cả khi SW đang ngủ.
const scheduleRegistry = new ScheduleRegistry(storage, {
  createAlarm: async (name, spec) => { chrome.alarms.create(name, spec); },
  clearAlarm: async (name) => { chrome.alarms.clear(name); },
  getAlarm: async (name) => !!(await chrome.alarms.get(name))
});

// ============================================================
// RECORDER (v3.101.0) — phiên ghi thao tác người dùng
//   Phiên lưu storage.session → sống sót qua SW restart
//   (không ghi đĩa; mất khi đóng trình duyệt — chấp nhận).
//   Content chỉ bắt sự kiện; conversion → steps nằm ở designer
//   (core/recorder/convert.js — 1 nguồn, test được trong Node).
// ============================================================
let recSession = null;   // {tabId, startedAt, lastUrl, events, count, endedAt?}
let recPersistTimer = null;

const REC_SESSION_KEY = STORAGE_KEYS.REC_SESSION;
const REC_CONTENT_FILES = [
  "src/content/namespace.js",
  "src/content/selector.js",
  "src/content/actions.js",
  "src/content/bootstrap.js",
  "src/content/recorder.js"
];

async function recPersist() {
  try {
    if (recSession) await chrome.storage.session.set({ [REC_SESSION_KEY]: recSession });
    else await chrome.storage.session.remove(REC_SESSION_KEY);
  } catch {}
}

function recSchedulePersist() {
  if (recPersistTimer) clearTimeout(recPersistTimer);
  recPersistTimer = setTimeout(() => { recPersistTimer = null; recPersist(); }, 400);
}

async function recSendToTab(tabId, cmd) {
  try {
    return await chrome.tabs.sendMessage(
      tabId, { type: MSG.CS_ACTION, cmd, args: {} }, { frameId: 0 }
    );
  } catch { return null; }
}

async function recArm(tabId) {
  if (!recSession) return;
  let resp = await recSendToTab(tabId, "rec.start");
  let ok = !!(resp && resp.ok);
  if (!ok) {
    // Content chưa load (tab đang tải / page không có content script)
    try {
      await chrome.scripting.executeScript({
        target: { tabId, frameIds: [0] }, files: REC_CONTENT_FILES
      });
      resp = await recSendToTab(tabId, "rec.start");
      ok = !!(resp && resp.ok);
    } catch { ok = false; }
  }
  if (ok) logger.debug(`[recorder] armed tab ${tabId}`);
  else logger.warn(`[recorder] không ghi được trên tab ${tabId}`);
  return ok;
}

async function recLoad() {
  try {
    const o = await chrome.storage.session.get(REC_SESSION_KEY);
    const s = /** @type {any} */ (o && o[REC_SESSION_KEY]);
    if (s && s.tabId && Array.isArray(s.events)) {
      recSession = s;
      logger.debug(`[recorder] khôi phục phiên ghi: ${s.events.length} sự kiện (tab ${s.tabId})`);
    }
  } catch {}
}

// ============================================================
// ACTION CLICK — mở Designer
// ============================================================
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL("src/ui/designer.html") });
});

// ============================================================
// TAB MANAGEMENT
// ============================================================
let activeTabId = null;
const ACTIVE_TAB_KEY = STORAGE_KEYS.ACTIVE_TAB;

// ⭐ v3.108: nhớ tab đích qua storage.session — SW bị Chrome cho ngủ
// không còn làm mất tab (record/run trước đây nhận null → tabs.get lỗi).
async function rememberActiveTab(id) {
  activeTabId = Number.isInteger(id) ? id : null;
  try {
    if (activeTabId != null) await chrome.storage.session.set({ [ACTIVE_TAB_KEY]: activeTabId });
    else await chrome.storage.session.remove(ACTIVE_TAB_KEY);
  } catch {}
}

chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId, (t) => {
    if (chrome.runtime.lastError || !t) return;
    if (isUsableTabUrl(t.url)) {
      rememberActiveTab(tabId);
      logger.debug(`activeTabId = ${tabId} (${t.url})`);
    }
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === activeTabId) {
    logger.warn(`Tab ${tabId} đã đóng → activeTabId = null`);
    rememberActiveTab(null);
  }
  if (recSession && recSession.tabId === tabId && !recSession.endedAt) {
    recSession.endedAt = Date.now();
    recSchedulePersist();
    logger.warn(`[recorder] tab ${tabId} đóng — phiên ghi dừng (giữ ${recSession.events.length} sự kiện)`);
  }
});

/** Khôi phục tab đích sau SW restart: ưu tiên tab đã nhớ còn sống,
 *  nếu không thì tab web dùng gần nhất. */
async function restoreActiveTab() {
  let saved = null;
  try {
    const o = await chrome.storage.session.get(ACTIVE_TAB_KEY);
    if (o && Number.isInteger(o[ACTIVE_TAB_KEY])) saved = o[ACTIVE_TAB_KEY];
  } catch {}
  if (saved != null) {
    try {
      const t = await chrome.tabs.get(saved);
      if (t && isUsableTabUrl(t.url)) activeTabId = saved;
    } catch {}
  }
  return refreshActiveTab();
}

async function refreshActiveTab() {
  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const t = tabs[0];
    if (t && isUsableTabUrl(t.url)) {
      await rememberActiveTab(t.id);
      logger.debug(`refreshActiveTab → ${activeTabId} (${t.url})`);
      return activeTabId;
    }
    // Tab active là Designer/extension (hoặc không có) → chọn tab web
    // đã nhớ / dùng gần nhất thay vì trả null (v3.108).
    const all = await chrome.tabs.query({});
    const picked = pickUsableTab(all, activeTabId);
    if (picked != null) {
      await rememberActiveTab(picked);
      logger.debug(`refreshActiveTab → fallback ${picked}`);
      return activeTabId;
    }
    logger.warn(`refreshActiveTab: không có tab web nào (active=${t ? t.url : "none"})`);
    await rememberActiveTab(null);
  } catch (e) {
    logger.warn("refreshActiveTab lỗi: " + e.message);
  }
  return activeTabId;
}

async function setActiveTab(tabId) {
  try {
    const t = await chrome.tabs.get(tabId);
    if (!t) return false;
    if (!isUsableTabUrl(t.url)) {
      logger.warn(`setActiveTab: tab ${tabId} không dùng được`);
      return false;
    }
    await rememberActiveTab(t.id);
    return true;
  } catch (e) {
    logger.warn("setActiveTab lỗi: " + e.message);
    return false;
  }
}

restoreActiveTab().catch(() => {});

// ============================================================
// WEB ROUTER POOL THEO TAB
// ============================================================
let routerCache = { tabId: null, router: null };

function getRouter() {
  if (!activeTabId) throw new Error("Chưa có tab active cho PenAutoWeb");
  if (routerCache.tabId !== activeTabId) {
    if (routerCache.router) {
      routerCache.router.dispose().catch(() => {});
    }
    routerCache = {
      tabId: activeTabId,
      router: new WebRouter({ tabId: activeTabId, logger })
    };
    logger.debug(`WebRouter mới cho tab ${activeTabId}`);
  }
  return routerCache.router;
}

const webProxy = new Proxy({}, {
  get: (_, prop) => (...args) => {
    const r = getRouter();
    const fn = r[prop];
    if (typeof fn !== "function") throw new Error("WebRouter không có: " + String(prop));
    return fn.apply(r, args);
  }
});

// ============================================================
// ADAPTERS
// ============================================================
const adapters = {
  web: webProxy,
  net
};

// ============================================================
// WORKBOOK PERSIST
// ============================================================
async function persistWorkbook({ flowId, scenarioId, blockId, workbook }) {
  if (!scenarioId || !blockId || !workbook) {
    logger.warn(
      `[persist] thiếu field — flow=${flowId} sc=${scenarioId} block=${blockId}`
    );
    return;
  }

  const scKey = k("scenario:" + scenarioId);
  const sc = /** @type {any} */ (await storage.get(scKey));
  if (!sc || !Array.isArray(sc.steps)) {
    logger.warn(`[persist] scenario invalid (${scenarioId})`);
    return;
  }

  let updated = false;
  const walk = (steps) => {
    for (const st of steps || []) {
      if (updated) return;
      if (st.type === "table" && st.__blockId === blockId) {
        st.workbook = workbook;
        updated = true;
        return;
      }
      for (const sub of ["then", "else", "do", "finally"]) {
        if (Array.isArray(st[sub])) walk(st[sub]);
        if (updated) return;
      }
      if (st.catch && Array.isArray(st.catch.do)) {
        walk(st.catch.do);
        if (updated) return;
      }
      if (Array.isArray(st.cases)) {
        for (const c of st.cases) {
          if (Array.isArray(c.do)) walk(c.do);
          if (updated) return;
        }
      }
      if (Array.isArray(st.branches)) {
        for (const b of st.branches) {
          if (Array.isArray(b.do)) walk(b.do);
          if (updated) return;
        }
      }
      if (st.multiCatch && Array.isArray(st.multiCatch.catchers)) {
        for (const c of st.multiCatch.catchers) {
          if (Array.isArray(c.do)) walk(c.do);
          if (updated) return;
        }
      }
    }
  };
  walk(sc.steps);

  if (!updated) {
    logger.warn(`[persist] block ${blockId} không tồn tại trong ${scenarioId}`);
    return;
  }

  await storage.set(scKey, sc);
  logger.debug(`[persist] OK ${scenarioId}::${blockId}`);

  // ─── Update registry ───
  try { scheduler.register(sc); } catch {}

  // ─── Update session editing (nếu Sheet IDE đang mở) ───
  try {
    const sess = await chrome.storage.session.get("paw:sheet:editing");
    const editing = /** @type {any} */ (sess["paw:sheet:editing"]);
    if (editing && editing.scenarioId === scenarioId && editing.blockId === blockId) {
      await chrome.storage.session.set({
        "paw:sheet:editing": { ...editing, workbook, ts: Date.now() }
      });
      chrome.runtime.sendMessage({
        type: MSG.SHEET_UPDATED,
        source: "runtime",
        scenarioId, blockId, workbook,
        ts: Date.now()
      }).catch(() => {});
    }
  } catch {}
}

// ============================================================
// SCHEDULER
// ============================================================
const scheduler = new Scheduler({
  adapters,
  logger,
  storage,
  onEvent: (e) => {
    chrome.runtime.sendMessage({ type: MSG.EVT, event: e }).catch(() => {});
    // Auto reschedule keep-alive khi flow vẫn còn
    if (e && (e.type === "flow.start" || e.type === "queue.add")) {
      scheduleKeepAlive();
    }
    if (e && (e.type === "flow.end" || e.type === "flow.error")) {
      // Kiểm tra queue → reschedule hoặc dừng
      if (scheduler.hasPending()) scheduleKeepAlive();
      else cancelKeepAlive();
    }
  },
  onWorkbookChange: persistWorkbook
});

scheduler.setGlobalErrorHandler(async (err, { item }) => {
  logger.error(`Flow ${item.id} lỗi: ${err.message} (code=${err.code || "?"})`);
});

// ============================================================
// KEEP-ALIVE — self-rescheduling alarm
// MV3 min periodInMinutes = 0.5 (30s) — dùng when để hẹn
// chính xác 20s (LIMITS.KEEP_ALIVE_INTERVAL_MS)
// ============================================================
const KEEP_ALIVE_NAME = "paw.keepAlive";

function scheduleKeepAlive() {
  try {
    chrome.alarms.create(KEEP_ALIVE_NAME, {
      when: Date.now() + LIMITS.KEEP_ALIVE_INTERVAL_MS
    });
  } catch (e) {
    logger.warn(`scheduleKeepAlive fail: ${e.message}`);
  }
}

function cancelKeepAlive() {
  try { chrome.alarms.clear(KEEP_ALIVE_NAME); } catch {}
}

chrome.alarms.onAlarm.addListener(async (a) => {
  if (!a || a.name !== KEEP_ALIVE_NAME) return;

  // Touch storage → đảm bảo SW giữ được active trong 30s tiếp
  try { await chrome.storage.session.get("__paw_ka_touch"); } catch {}
  try { await chrome.storage.session.set({ "__paw_ka_touch": Date.now() }); } catch {}

  // Process queue
  if (scheduler.hasPending() && !scheduler.hasRunningFlow()) {
    scheduler.tick();
  }

  // Reschedule nếu vẫn bận
  if (!scheduler.isIdle()) {
    scheduleKeepAlive();
  }
});

// ============================================================
// SCHEDULE ALARM (v3.100.0) — fire lịch đã đặt
// ============================================================
chrome.alarms.onAlarm.addListener(async (a) => {
  if (!a || !a.name || !a.name.startsWith(SCHEDULE_ALARM_PREFIX)) return;
  const id = a.name.slice(SCHEDULE_ALARM_PREFIX.length);
  try {
    const entry = await scheduleRegistry.get(id);
    if (!entry || !entry.enabled) return;

    // Self-healing: scenario có thể chưa nạp (SW vừa dậy) hoặc đã xóa
    if (!scheduler.has(entry.scenarioId)) {
      const raw = /** @type {any} */ (await storage.get(k("scenario:" + entry.scenarioId)));
      if (raw && raw.id) scheduler.register(raw);
    }
    if (!scheduler.has(entry.scenarioId)) {
      logger.warn(`[schedule] ${id}: scenario ${entry.scenarioId} không tồn tại — bỏ qua`);
      await scheduleRegistry.markFired(id); // once → disable, tránh lặp lỗi
      return;
    }

    await refreshActiveTab();
    scheduler.enqueue(entry.scenarioId, entry.inputs || {});
    scheduleKeepAlive();
    Promise.resolve().then(() => scheduler.tick());
    await scheduleRegistry.markFired(id);
  } catch (e) {
    logger.error(`[schedule] ${id} lỗi: ${e.message}`);
  }
});

// ============================================================
// TICK ALARM (backup, tần suất thấp — cho queue khi không flow)
// ============================================================
chrome.alarms.create("paw.tick", { periodInMinutes: 1 });

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name !== "paw.tick") return;
  if (scheduler.hasPending() && !scheduler.hasRunningFlow()) {
    scheduler.tick();
  }
});

// ============================================================
// SUSPEND — flush mọi pending write
// ============================================================
chrome.runtime.onSuspend.addListener(() => {
  logger.info("SW suspend — flushing pending data");
  try { storage.flush(); } catch {}
  try { scheduler.flushCheckpoints(); } catch {}
  try { logger.flush(); } catch {}
});

chrome.runtime.onSuspendCanceled.addListener(() => {
  logger.debug("SW suspend canceled");
});

// ============================================================
// WAITNET QUA WEBREQUEST
// ============================================================
const netWaiters = new Set();
const NET_WAITERS_MAX = LIMITS.NET_MAX_LISTENERS;

chrome.webRequest.onCompleted.addListener((d) => {
  if (netWaiters.size === 0) return;

  for (const w of [...netWaiters]) {
    try {
      if (!w.re.test(d.url)) continue;
      if (w.method && w.method !== "any" && w.method !== d.method) continue;
      if (w.statusCode && !w.statusRe.test(String(d.statusCode))) continue;

      netWaiters.delete(w);
      if (w.timer) clearTimeout(w.timer);
      w.resolve({ url: d.url, statusCode: d.statusCode, method: d.method });
    } catch {}
  }
}, { urls: ["<all_urls>"] });

// ============================================================
// MESSAGE HANDLERS
// ============================================================
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;
  if (msg.target === "offscreen") return;

  // ════════════ SCREENSHOT ════════════
  if (msg.type === MSG.SCREENSHOT) {
    chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        return sendResponse({ ok: false, error: chrome.runtime.lastError.message });
      }
      sendResponse({ ok: true, dataUrl });
    });
    return true;
  }

  // ════════════ WAIT_NET ════════════
  if (msg.type === MSG.WAIT_NET) {
    const timeout = (msg.opt && msg.opt.timeout) || 30000;
    const method = (msg.opt && msg.opt.method) || "any";
    const statusCode = (msg.opt && msg.opt.statusCode) || "";

    // Bound — tránh leak
    if (netWaiters.size >= NET_WAITERS_MAX) {
      const first = netWaiters.values().next().value;
      if (first) {
        netWaiters.delete(first);
        if (first.timer) clearTimeout(first.timer);
        try { first.reject(new Error("waitNet evicted (max listeners)")); } catch {}
      }
    }

    let re;
    try { re = new RegExp(msg.pattern); }
    catch (e) {
      return sendResponse({ ok: false, error: "waitNet pattern lỗi: " + e.message });
    }
    let statusRe = null;
    if (statusCode) {
      try { statusRe = new RegExp(statusCode); }
      catch (e) {
        return sendResponse({ ok: false, error: "waitNet statusCode regex lỗi: " + e.message });
      }
    }

    const waiter = {
      re, method, statusCode, statusRe,
      resolve: null, reject: null, timer: null
    };

    waiter.timer = setTimeout(() => {
      netWaiters.delete(waiter);
      try { sendResponse({ ok: false, error: "waitNet timeout: " + msg.pattern }); } catch {}
    }, timeout + 500);

    waiter.resolve = (info) => {
      if (waiter.timer) clearTimeout(waiter.timer);
      try { sendResponse({ ok: true, info }); } catch {}
    };
    waiter.reject = (e) => {
      if (waiter.timer) clearTimeout(waiter.timer);
      try { sendResponse({ ok: false, error: e.message }); } catch {}
    };

    netWaiters.add(waiter);
    return true;
  }

  // ════════════ CS_READY ════════════
  if (msg.type === MSG.CS_READY) {
    logger.debug(`CS ready: ${msg.url}`);
    // Recorder: page mới load trong tab đang ghi → navigate event + re-arm
    if (recSession && sender.tab && sender.tab.id === recSession.tabId) {
      if (typeof msg.url === "string" && msg.url && msg.url !== recSession.lastUrl) {
        recSession.lastUrl = msg.url;
        recSession.events.push({
          kind: "navigate", fp: null, value: "", extra: {},
          url: msg.url, ts: Date.now()
        });
        recSession.count = recSession.events.length;
        recSchedulePersist();
        logger.debug(`[recorder] navigate → ${msg.url}`);
      }
      recArm(recSession.tabId).catch(() => {});
    }
    return;
  }

  // ════════════ REC_EVENT (content → SW, fire-and-forget) ════════════
  if (msg.type === MSG.REC_EVENT) {
    if (recSession && sender.tab && sender.tab.id === recSession.tabId && !recSession.endedAt) {
      if (recSession.events.length >= LIMITS.REC_MAX_EVENTS) {
        logger.warn(`[recorder] đạt cap ${LIMITS.REC_MAX_EVENTS} sự kiện — bỏ qua thêm`);
      } else {
        recSession.events.push({
          kind: msg.kind,
          fp: msg.fp || null,
          value: msg.value == null ? "" : msg.value,
          extra: msg.extra || {},
          url: msg.url || "",
          ts: msg.ts || Date.now()
        });
        recSession.count = recSession.events.length;
        recSchedulePersist();
      }
      scheduleKeepAlive();
    }
    return;
  }

  // ════════════ KEEP_ALIVE (từ UI) ════════════
  if (msg.type === MSG.KEEP_ALIVE) {
    scheduleKeepAlive();
    return sendResponse({ ok: true, alive: true, ts: Date.now() });
  }

  // ════════════ VAULT + FILE + SHEET ════════════
  (async () => {
    try {
      // ──────── VAULT ────────
      if (msg.type === MSG.VAULT_UNLOCK) {
        const data = await vault.unlock(msg.passphrase);
        return sendResponse({ ok: true, keys: Object.keys(data) });
      }
      if (msg.type === MSG.VAULT_LOCK) {
        await vault.lock();
        return sendResponse({ ok: true });
      }
      if (msg.type === MSG.VAULT_LIST) {
        return sendResponse({ ok: true, keys: await vault.list() });
      }
      if (msg.type === MSG.VAULT_PUT) {
        await vault.put(msg.name, msg.value);
        return sendResponse({ ok: true });
      }
      if (msg.type === MSG.VAULT_GET) {
        return sendResponse({ ok: true, value: await vault.get(msg.name) });
      }
      if (msg.type === MSG.VAULT_REMOVE) {
        await vault.remove(msg.name);
        return sendResponse({ ok: true });
      }
      if (msg.type === MSG.VAULT_REHYDRATE) {
        try {
          await vault.rehydrate();
          return sendResponse({ ok: true });
        } catch (e) {
          return sendResponse({ ok: false, error: e.message });
        }
      }
      if (msg.type === MSG.VAULT_CHANGE_PASS) {
        if (!msg.oldPass || !msg.newPass) {
          return sendResponse({ ok: false, error: "Thiếu passphrase cũ hoặc mới" });
        }
        await vault.changePassphrase(msg.oldPass, msg.newPass);
        return sendResponse({ ok: true });
      }
      if (msg.type === MSG.VAULT_CLEAR) {
        await vault.clear();
        logger.warn("Vault: đã xóa toàn bộ credentials");
        return sendResponse({ ok: true });
      }

      // ──────── SCHEDULE (v3.100.0) ────────
      if (msg.type === MSG.SCHEDULE_LIST) {
        return sendResponse({ ok: true, schedules: await scheduleRegistry.list() });
      }
      if (msg.type === MSG.SCHEDULE_PUT) {
        if (!msg.schedule || typeof msg.schedule !== "object") {
          return sendResponse({ ok: false, error: "SCHEDULE_PUT: thiếu schedule" });
        }
        try {
          const entry = await scheduleRegistry.put(msg.schedule);
          return sendResponse({ ok: true, schedule: entry });
        } catch (e) {
          return sendResponse({ ok: false, error: e.message });
        }
      }
      if (msg.type === MSG.SCHEDULE_REMOVE) {
        if (!msg.id) return sendResponse({ ok: false, error: "SCHEDULE_REMOVE: thiếu id" });
        await scheduleRegistry.remove(msg.id);
        return sendResponse({ ok: true });
      }
      if (msg.type === MSG.SCHEDULE_RUN_NOW) {
        if (!msg.id) return sendResponse({ ok: false, error: "SCHEDULE_RUN_NOW: thiếu id" });
        const entry = await scheduleRegistry.get(msg.id);
        if (!entry) return sendResponse({ ok: false, error: "Lịch không tồn tại: " + msg.id });
        if (!scheduler.has(entry.scenarioId)) {
          return sendResponse({ ok: false, error: "Scenario không tồn tại: " + entry.scenarioId });
        }
        await refreshActiveTab();
        const flowId = scheduler.enqueue(entry.scenarioId, entry.inputs || {});
        scheduleKeepAlive();
        Promise.resolve().then(() => scheduler.tick());
        return sendResponse({ ok: true, flowId });
      }

      // ──────── RECORDER (v3.101.0) ────────
      if (msg.type === MSG.REC_START) {
        if (recSession && !recSession.endedAt) {
          return sendResponse({ ok: false, error: "Đang có phiên ghi — dừng phiên cũ trước" });
        }
        let tabId = Number(msg.tabId);
        if (!Number.isInteger(tabId) || tabId <= 0) tabId = await refreshActiveTab();
        if (!Number.isInteger(tabId) || tabId <= 0) {
          return sendResponse({
            ok: false,
            error: "Chưa có tab web nào để ghi — mở trang web cần ghi rồi thử lại"
          });
        }
        try {
          const t = await chrome.tabs.get(tabId);
          if (!t || !isUsableTabUrl(t.url)) {
            return sendResponse({ ok: false, error: "Tab đích không ghi được (chrome://, extension...)" });
          }
          recSession = {
            tabId,
            startedAt: Date.now(),
            lastUrl: t.url || "",
            events: [],
            count: 0,
            endedAt: null
          };

          const armed = await recArm(tabId);
          if (!armed) {
            // Không arm được → bỏ phiên ngay, tránh kẹt "Đang có phiên ghi"
            recSession = null;
            await recPersist();
            return sendResponse({
              ok: false,
              error: "Không ghi được trên tab này (content script chưa sẵn sàng)"
            });
          }
          await recPersist();
          scheduleKeepAlive();
          return sendResponse({ ok: true, tabId });
        } catch (e) {
          recSession = null;
          await recPersist();
          return sendResponse({ ok: false, error: e.message });
        }
      }
      if (msg.type === MSG.REC_STOP) {
        const sess = recSession;
        if (sess && !sess.endedAt) {
          // ⭐ v3.108: content flush input còn trong debounce và trả về
          // trong response — Dừng ngay sau khi gõ không mất giá trị cuối.
          let flushed = [];
          try {
            const resp = await chrome.tabs.sendMessage(
              sess.tabId, { type: MSG.CS_ACTION, cmd: "rec.stop", args: {} }, { frameId: 0 }
            );
            if (resp && resp.ok && resp.value && Array.isArray(resp.value.flushed)) {
              flushed = resp.value.flushed;
            }
          } catch {}
          for (const ev of flushed) {
            if (!ev || !ev.kind) continue;
            if (sess.events.length >= LIMITS.REC_MAX_EVENTS) break;
            sess.events.push({
              kind: ev.kind,
              fp: ev.fp || null,
              value: ev.value == null ? "" : ev.value,
              extra: ev.extra || {},
              url: ev.url || "",
              ts: ev.ts || Date.now()
            });
          }
          sess.count = sess.events.length;
        }
        recSession = null;
        await recPersist();
        return sendResponse({
          ok: true,
          events: sess ? sess.events : [],
          startedAt: sess ? sess.startedAt : null,
          tabId: sess ? sess.tabId : null
        });
      }
      if (msg.type === MSG.REC_STATE) {
        if (!recSession) return sendResponse({ ok: true, session: null });
        return sendResponse({
          ok: true,
          session: {
            tabId: recSession.tabId,
            startedAt: recSession.startedAt,
            count: recSession.count,
            lastUrl: recSession.lastUrl,
            endedAt: recSession.endedAt || null
          }
        });
      }
      if (msg.type === MSG.REC_CLEAR) {
        recSession = null;

        await recPersist();
        return sendResponse({ ok: true });
      }

      // ──────── FILE MANAGEMENT ────────
      if (msg.type === MSG.FILE_LIST) {
        const keys = await storage.list("paw:file:");
        const files = [];
        // ⭐ v3.18.0 — batch getMany
        const kv = typeof storage.getMany === "function"
          ? await storage.getMany(keys)
          : null;
        if (kv) {
          for (const key of keys) {
            const data = kv[key];
            const name = key.replace("paw:file:", "");
            const size = typeof data === "string"
              ? data.length
              : JSON.stringify(data).length;
            files.push({ name, key, size });
          }
        } else {
          for (const key of keys) {
            const data = await storage.get(key);
            const name = key.replace("paw:file:", "");
            const size = typeof data === "string"
              ? data.length
              : JSON.stringify(data).length;
            files.push({ name, key, size });
          }
        }
        files.sort((a, b) => a.name.localeCompare(b.name));
        return sendResponse({ ok: true, files });
      }

      if (msg.type === MSG.FILE_GET) {
        if (!msg.name) return sendResponse({ ok: false, error: "Thiếu tên file" });
        const data = /** @type {any} */ (await storage.get("paw:file:" + msg.name));
        if (data == null) return sendResponse({ ok: false, error: "File không tồn tại: " + msg.name });
        return sendResponse({ ok: true, data });
      }

      if (msg.type === MSG.FILE_PUT) {
        if (!msg.name) return sendResponse({ ok: false, error: "Thiếu tên file" });
        await storage.set("paw:file:" + msg.name, msg.data);
        return sendResponse({ ok: true, name: msg.name });
      }

      if (msg.type === MSG.FILE_REMOVE) {
        if (!msg.name) return sendResponse({ ok: false, error: "Thiếu tên file" });
        await storage.remove("paw:file:" + msg.name);
        return sendResponse({ ok: true });
      }

      if (msg.type === MSG.FILE_UPLOAD) {
        if (!msg.name || msg.data == null) {
          return sendResponse({ ok: false, error: "Thiếu name hoặc data" });
        }
        await storage.set("paw:file:" + msg.name, msg.data);
        const sizeKB = (msg.data.length / 1024).toFixed(1);
        logger.info(`Đã upload: ${msg.name} (${sizeKB} KB)`);
        return sendResponse({ ok: true, name: msg.name, size: msg.data.length });
      }

      if (msg.type === MSG.FILE_DOWNLOAD) {
        if (!msg.name) return sendResponse({ ok: false, error: "Thiếu tên file" });
        const data = /** @type {any} */ (await storage.get("paw:file:" + msg.name));
        if (data == null) return sendResponse({ ok: false, error: "File không tồn tại: " + msg.name });

        const ext = (msg.name.split(".").pop() || "").toLowerCase();
        let mime = "application/octet-stream";
        if (ext === "csv")       mime = "text/csv";
        else if (ext === "txt")  mime = "text/plain";
        else if (ext === "json") mime = "application/json";
        else if (ext === "xlsx") mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        else if (ext === "xls")  mime = "application/vnd.ms-excel";
        else if (ext === "ods")  mime = "application/vnd.oasis.opendocument.spreadsheet";

        const isText = ["csv", "txt", "json"].includes(ext);
        try {
          const downloadId = isText
            ? await downloadText(data, msg.name, mime)
            : await downloadBase64(data, msg.name, mime);
          logger.info(`Đã tải xuống: ${msg.name} (id=${downloadId})`);
          return sendResponse({ ok: true, name: msg.name, downloadId });
        } catch (e) {
          logger.error(`Download fail ${msg.name}: ${e.message}`);
          return sendResponse({ ok: false, error: e.message });
        }
      }

      // ──────── SHEET SYNC ────────
      if (msg.type === MSG.SHEET_PUT_EDITING) {
        await chrome.storage.session.set({
          "paw:sheet:editing": {
            scenarioId: msg.scenarioId,
            blockId: msg.blockId,
            workbook: msg.workbook || null,
            ts: Date.now()
          }
        });
        return sendResponse({ ok: true });
      }
      if (msg.type === MSG.SHEET_GET_EDITING) {
        const o = await chrome.storage.session.get("paw:sheet:editing");
        return sendResponse({ ok: true, data: o["paw:sheet:editing"] || null });
      }
      if (msg.type === MSG.SHEET_CLEAR_EDITING) {
        await chrome.storage.session.remove("paw:sheet:editing");
        return sendResponse({ ok: true });
      }

      if (msg.type === MSG.SHEET_UPDATE) {
        const payload = {
          source: "sheet-ide",
          scenarioId: msg.scenarioId,
          blockId: msg.blockId,
          workbook: msg.workbook || null,
          ts: Date.now()
        };
        await chrome.storage.session.set({ "paw:sheet:update": payload });
        chrome.runtime.sendMessage({ type: MSG.SHEET_UPDATED, ...payload }).catch(() => {});
        return sendResponse({ ok: true });
      }
      if (msg.type === MSG.SHEET_GET_UPDATE) {
        const o = await chrome.storage.session.get("paw:sheet:update");
        return sendResponse({ ok: true, data: o["paw:sheet:update"] || null });
      }
      if (msg.type === MSG.SHEET_CLEAR_UPDATE) {
        await chrome.storage.session.remove("paw:sheet:update");
        return sendResponse({ ok: true });
      }

    } catch (e) {
      // Phân loại lỗi Vault
      if (e && e.code === VAULT_ERR.LOCKED) {
        try { sendResponse({ ok: false, error: e.message, vaultLocked: true }); } catch {}
        return;
      }
      if (e && e.code === VAULT_ERR.BAD_PASS) {
        logger.warn("Vault: " + e.message);
        try { sendResponse({ ok: false, error: e.message, badPass: true }); } catch {}
        return;
      }

      logger.error("Message handler lỗi: " + e.message);
      try { sendResponse({ ok: false, error: e.message }); } catch {}
    }
  })();

  return true;
});

// ============================================================
// BIND UI HANDLERS
// ============================================================
bindUIHandlers(scheduler, logger, storage, {
  refreshActiveTab,
  setActiveTab,
  scheduleKeepAlive
});

// ============================================================
// BOOT — nạp scenarios vào registry
// ============================================================
(async () => {
  try {
    const prefix = k("scenario:");
    const keys = await storage.list(prefix);
    if (keys.length > 0) {
      // Batch load
      const kv = typeof storage.getMany === "function"
        ? await storage.getMany(keys)
        : await (async () => {
            const out = {};
            for (const kk of keys) { try { out[kk] = await storage.get(kk); } catch {} }
            return out;
          })();
      let n = 0;
      for (const key of keys) {
        const sc = kv[key];
        if (sc && sc.id) { scheduler.register(sc); n++; }
      }
      logger.info(`Đã nạp ${n} scenario vào registry.`);
    } else {
      logger.info("Chưa có scenario nào trong storage");
    }
  } catch (e) {
    logger.error("Boot load scenarios lỗi: " + e.message);
  }

  // ⭐ v3.100.0 — đồng bộ lịch với chrome.alarms (tự hàn gắn
  // alarm bị mất sau browser restart)
  try {
    await scheduleRegistry.rebuild();
  } catch (e) {
    logger.warn("Schedule rebuild lỗi: " + e.message);
  }

  // ⭐ v3.101.0 — khôi phục phiên ghi nếu SW bị kill giữa chừng
  try {
    await recLoad();
    if (recSession && !recSession.endedAt) {
      recArm(recSession.tabId).catch(() => {});
    }
  } catch (e) {
    logger.warn("Recorder restore lỗi: " + e.message);
  }
})();

logger.info("PenAutoWeb background sẵn sàng.");