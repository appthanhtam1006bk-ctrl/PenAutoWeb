// ============================================================
// PenAutoWeb — platform/chrome/bridge.js
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Thêm handler CHECKPOINT_FLUSH — force flush pending batch
//   · LIST_CHECKPOINTS trả metadata đầy đủ (stepIndex, ts)
//   · STORAGE_FLUSH — force flush storage write queue
//   · CLEAR_QUEUE tích hợp abort (đã có từ v3.6.1)
//   · KEEP_ALIVE fallback (nếu msg lạc vào bridge — defensive)
//   · Giữ 100% CORE API
// ============================================================

import { MSG, k } from "../../shared/constants.js";

/**
 * Bridge giữa UI (popup, options, designer) và background service worker.
 *
 * Message UI → SW (CORE set):
 *   RUN_SCENARIO / RUN_INLINE / ABORT_SCENARIO / CLEAR_QUEUE
 *   LIST_SCENARIOS / SAVE_SCENARIO / DELETE_SCENARIO
 *   GET_LOG / CLEAR_LOG / GET_STATE
 *   LIST_CHECKPOINTS / GET_CHECKPOINT / CLEAR_CHECKPOINT
 *   CHECKPOINT_FLUSH                    ⭐ v3.18.0
 *   STORAGE_FLUSH                       ⭐ v3.18.0
 *   KEEP_ALIVE                          ⭐ v3.18.0 (fallback)
 *
 * Message khác (vault, sheet, waitNet, screenshot, cs.ready, file)
 * do listener riêng trong background.js xử lý — bridge KHÔNG đụng vào.
 *
 * @param {Object<string, any>} scheduler — Scheduler instance
 * @param {Object<string, any>} logger    — Logger
 * @param {Object<string, any>} storage   — IStorage
 * @param {Object<string, any>} hooks     — { refreshActiveTab, setActiveTab, scheduleKeepAlive? }
 */
export function bindUIHandlers(scheduler, logger, storage, hooks = {}) {
  const CORE = new Set([
    MSG.RUN_SCENARIO,
    MSG.RUN_INLINE,
    MSG.ABORT_SCENARIO,
    MSG.CLEAR_QUEUE,
    MSG.LIST_SCENARIOS,
    MSG.SAVE_SCENARIO,
    MSG.DELETE_SCENARIO,
    MSG.GET_LOG,
    MSG.CLEAR_LOG,
    MSG.GET_STATE,
    MSG.LIST_CHECKPOINTS,
    MSG.GET_CHECKPOINT,
    MSG.CLEAR_CHECKPOINT,
    MSG.CHECKPOINT_FLUSH,   // ⭐ v3.18.0
    MSG.STORAGE_FLUSH,      // ⭐ v3.18.0
    MSG.KEEP_ALIVE          // ⭐ v3.18.0 — fallback handler
  ]);

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || !msg.type) return;
    if (!CORE.has(msg.type)) return;

    (async () => {
      try {
        switch (msg.type) {

          // ==================== RUN ====================
          case MSG.RUN_SCENARIO: {
            if (msg.tabId && typeof hooks.setActiveTab === "function") {
              const ok = await hooks.setActiveTab(msg.tabId);
              logger.info(
                `Chạy theo tab chỉ định: ${msg.tabId} (${ok ? "OK" : "không hợp lệ"})`
              );
            } else if (typeof hooks.refreshActiveTab === "function") {
              await hooks.refreshActiveTab();
            }

            const opts = {};
            if (msg.resumeFromFlowId)     opts.resumeFromFlowId = msg.resumeFromFlowId;
            if (msg.resumeFromCheckpoint) opts.resumeFromCheckpoint = msg.resumeFromCheckpoint;
            if (msg.flowId)               opts.flowId = msg.flowId;

            const flowId = scheduler.enqueue(msg.scenarioId, msg.inputs || {}, opts);
            sendResponse({ ok: true, flowId });

            // Schedule keep-alive ngay khi có flow mới
            if (typeof hooks.scheduleKeepAlive === "function") {
              try { hooks.scheduleKeepAlive(); } catch {}
            }

            Promise.resolve().then(() => scheduler.tick());
            return;
          }

          case MSG.RUN_INLINE: {
            if (!msg.scenario || !Array.isArray(msg.scenario.steps)) {
              sendResponse({ ok: false, error: "RUN_INLINE: thiếu scenario.steps" });
              return;
            }
            if (msg.tabId && typeof hooks.setActiveTab === "function") {
              const ok = await hooks.setActiveTab(msg.tabId);
              logger.info(
                `Chạy inline theo tab chỉ định: ${msg.tabId} (${ok ? "OK" : "không hợp lệ"})`
              );
            } else if (typeof hooks.refreshActiveTab === "function") {
              await hooks.refreshActiveTab();
            }

            const opts = {};
            if (msg.resumeFromFlowId)     opts.resumeFromFlowId = msg.resumeFromFlowId;
            if (msg.resumeFromCheckpoint) opts.resumeFromCheckpoint = msg.resumeFromCheckpoint;
            if (msg.flowId)               opts.flowId = msg.flowId;

            const flowId = scheduler.enqueueScenario(
              msg.scenario,
              msg.inputs || msg.scenario.inputs || {},
              opts
            );
            sendResponse({ ok: true, flowId });

            if (typeof hooks.scheduleKeepAlive === "function") {
              try { hooks.scheduleKeepAlive(); } catch {}
            }

            Promise.resolve().then(() => scheduler.tick());
            return;
          }

          case MSG.ABORT_SCENARIO: {
            scheduler.abort();
            sendResponse({ ok: true });
            return;
          }

          case MSG.CLEAR_QUEUE: {
            const removed = scheduler.clearQueue();
            if (msg.abortRunning && typeof scheduler.abort === "function") {
              scheduler.abort();
            }
            logger.info(
              `Đã xóa ${removed} item khỏi queue` +
              (msg.abortRunning ? " + dừng flow đang chạy" : "")
            );
            sendResponse({ ok: true, removed });
            return;
          }

          // ==================== SCENARIO CRUD ====================
          case MSG.LIST_SCENARIOS: {
            const ids = await storage.list(k("scenario:"));
            const items = [];
            // ⭐ v3.18.0 — batch getMany
            const kv = typeof storage.getMany === "function"
              ? await storage.getMany(ids)
              : await _fallbackGetMany(storage, ids);
            for (const id of ids) {
              const sc = kv[id];
              if (sc && sc.id) items.push(sc);
            }
            items.sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id));
            sendResponse({ ok: true, items });
            return;
          }

          case MSG.SAVE_SCENARIO: {
            const sc = msg.scenario;
            if (!sc || !sc.id) {
              sendResponse({ ok: false, error: "SAVE_SCENARIO: thiếu scenario.id" });
              return;
            }
            await storage.set(k("scenario:" + sc.id), sc);
            scheduler.register(sc);
            logger.debug(`Đã lưu scenario: ${sc.id}`);
            sendResponse({ ok: true, id: sc.id });
            return;
          }

          case MSG.DELETE_SCENARIO: {
            if (!msg.scenarioId) {
              sendResponse({ ok: false, error: "DELETE_SCENARIO: thiếu scenarioId" });
              return;
            }
            await storage.remove(k("scenario:" + msg.scenarioId));
            scheduler.unregister(msg.scenarioId);
            logger.debug(`Đã xóa scenario: ${msg.scenarioId}`);
            sendResponse({ ok: true });
            return;
          }

          // ==================== LOG ====================
          case MSG.GET_LOG: {
            sendResponse({ ok: true, items: logger.dump() });
            return;
          }

          case MSG.CLEAR_LOG: {
            logger.clear();
            sendResponse({ ok: true });
            return;
          }

          // ==================== STATE ====================
          case MSG.GET_STATE: {
            const st = typeof scheduler.getState === "function"
              ? scheduler.getState()
              : { running: null, queue: scheduler.queue };
            sendResponse({ ok: true, ...st });
            return;
          }

          // ==================== CHECKPOINT ====================
          case MSG.LIST_CHECKPOINTS: {
            if (typeof scheduler.listCheckpointFlowIds !== "function") {
              sendResponse({ ok: true, items: [] });
              return;
            }
            const items = await scheduler.listCheckpointFlowIds();
            sendResponse({ ok: true, items });
            return;
          }

          case MSG.GET_CHECKPOINT: {
            if (!msg.flowId) {
              sendResponse({ ok: false, error: "GET_CHECKPOINT: thiếu flowId" });
              return;
            }
            const ckpt = await scheduler.getCheckpoint(msg.flowId);
            sendResponse({ ok: true, data: ckpt || null });
            return;
          }

          case MSG.CLEAR_CHECKPOINT: {
            if (!msg.flowId) {
              sendResponse({ ok: false, error: "CLEAR_CHECKPOINT: thiếu flowId" });
              return;
            }
            await scheduler.clearCheckpoint(msg.flowId);
            logger.debug(`Đã xóa checkpoint: ${msg.flowId}`);
            sendResponse({ ok: true });
            return;
          }

          // ⭐ v3.18.0 — force flush pending checkpoint batch
          case MSG.CHECKPOINT_FLUSH: {
            if (typeof scheduler.flushCheckpoints === "function") {
              await scheduler.flushCheckpoints();
            }
            const pending = typeof scheduler.getCheckpointPendingCount === "function"
              ? scheduler.getCheckpointPendingCount()
              : 0;
            sendResponse({ ok: true, pending });
            return;
          }

          // ⭐ v3.18.0 — force flush storage write queue (non-critical)
          case MSG.STORAGE_FLUSH: {
            if (typeof storage.flush === "function") {
              await storage.flush();
            }
            sendResponse({ ok: true });
            return;
          }

          // ⭐ v3.18.0 — keep-alive fallback (nếu msg lạc vào bridge)
          case MSG.KEEP_ALIVE: {
            sendResponse({ ok: true, alive: true, ts: Date.now() });
            return;
          }

          // ==================== FALLBACK ====================
          default: {
            sendResponse({ ok: false, error: "Bridge không hỗ trợ: " + msg.type });
            return;
          }
        }
      } catch (e) {
        logger.error("Bridge handler lỗi: " + e.message);
        try { sendResponse({ ok: false, error: e.message }); } catch {}
      }
    })();

    return true;
  });
}

// ============================================================
// HELPERS
// ============================================================
async function _fallbackGetMany(storage, keys) {
  const out = {};
  for (const key of keys) {
    try { out[key] = await storage.get(key); } catch {}
  }
  return out;
}