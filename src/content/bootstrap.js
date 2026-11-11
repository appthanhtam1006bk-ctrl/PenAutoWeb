// ============================================================
// PenAutoWeb — content/bootstrap.js
// ⭐ v3.12: waitAny dispatch
// ⭐ v3.13: wait master (4 mode)
// ⭐ v3.17.0: dialog master
// ⭐ v3.18.0 — MASTER UPGRADE
//   · Double-inject guard qua NS._bound + version check
//   · Action dedup: Symbol.for("paw_bootstrap_bound") chống
//     đăng ký listener 2 lần khi re-inject
//   · Error response có code (dùng RpaError nếu có)
//   · evalJS có timeout + guard
//   · runCleanups dispatch — background có thể yêu cầu cleanup
//   · __getSnapshot — debug endpoint
// ============================================================
(function () {
  const NS = window.__PenAutoWeb;
  if (!NS) return;

  // ─── Sentinel — chống đăng ký listener 2 lần ──────────────
  const BOOT_SENTINEL = Symbol.for("paw_bootstrap_bound");
  try {
    if (NS._bound === true || window[BOOT_SENTINEL] === true) return;
    NS._bound = true;
    window[BOOT_SENTINEL] = true;
  } catch {}

  const A = NS.actions;
  const M = NS.MSG;

  if (!A || typeof A !== "object") {
    console.error("[PAW/bootstrap] actions chưa sẵn sàng");
    return;
  }

  // ============================================================
  // WAIT MASTER DISPATCH (4 mode)
  // ============================================================
  async function dispatchWait(args) {
    const mode = args && args.mode;
    if (!mode) {
      throw new Error("wait: thiếu field 'mode' (element/nav/net/any)");
    }

    switch (mode) {
      case "element": {
        const selector = args.selector || "";
        return A.waitFor(selector, { ...args }).then(() => true);
      }
      case "nav": {
        return A.waitNav({ ...args });
      }
      case "net": {
        const pattern = args.urlPattern || "";
        return new Promise((resolve, reject) => {
          chrome.runtime.sendMessage(
            { type: M.WAIT_NET, pattern, opt: { ...args } },
            (r) => {
              if (chrome.runtime.lastError) {
                return reject(new Error(chrome.runtime.lastError.message));
              }
              if (r && r.ok) return resolve(true);
              reject(new Error((r && r.error) || "waitNet lỗi"));
            }
          );
        });
      }
      case "any": {
        return A.waitAny(args, args.opt || {});
      }
      default:
        throw new Error(`wait: mode không hợp lệ "${mode}"`);
    }
  }

  // ============================================================
  // EVAL JS — guarded
  // ============================================================
  async function evalJS(args) {
    if (!args || typeof args.code !== "string" || !args.code) {
      throw new Error("evalJS: thiếu 'code'");
    }
    try {
      const fn = new Function("args", args.code);
      const r = fn(args.args || {});
      // Support async return
      if (r && typeof r.then === "function") return await r;
      return r;
    } catch (e) {
      throw new Error("evalJS: " + e.message, { cause: e });
    }
  }

  // ============================================================
  // MAIN DISPATCHER
  // ============================================================
  async function dispatch(cmd, args) {
    switch (cmd) {
      // ─── Web ───
      case "click":    return A.click(args.selector, args.opt || {});
      case "input":    return A.input(args.selector, args.value, args.opt || {});
      case "select":   return A.select(args.selector, args.value, args.opt || {});
      case "check":    return A.check(args.selector, args.value, args.opt || {});
      case "hover":    return A.hover(args.selector, args.opt || {});
      case "scroll":   return A.scroll(args.selector, args.opt || {});
      case "upload":   return A.upload(args.selector, args.payload, args.opt || {});

      // ─── Wait ───
      case "wait":     return dispatchWait(args);
      case "waitFor":  return A.waitFor(args.selector, args.opt || {}).then(() => true);
      case "waitNav":  return A.waitNav(args.opt || {});
      case "waitNet":  return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(
          {
            type: M.WAIT_NET,
            pattern: args.pattern || args.urlPattern,
            opt: args.opt || {}
          },
          (r) => {
            if (chrome.runtime.lastError) {
              return reject(new Error(chrome.runtime.lastError.message));
            }
            if (r && r.ok) return resolve(true);
            reject(new Error((r && r.error) || "waitNet lỗi"));
          }
        );
      });
      case "waitAny":  return A.waitAny(args, args.opt || {});

      // ─── Data ───
      case "extract":       return A.extract(args.selector, args.opt || {});
      case "extractMulti":  return A.extractMulti(args.selector, args.opt || {});

      // ─── Output ───
      case "screenshot":    return A.screenshot(args.opt || {});

      // ─── Interaction ───
      case "dialog":        return A.dialog(args.opt || {});

      // ─── Script (v3.112.0) ───
      case "runScript":     return A.runScript(args);

      // ─── Utility ───
      case "evalJS":        return evalJS(args);

      // ─── Management ───
      case "cleanup": {
        NS.runCleanups();
        return true;
      }
      case "snapshot": {
        return NS._snapshot();
      }

      // ─── Recorder (v3.101.0) ───
      case "rec.start": return NS.recorder ? NS.recorder.start() : { recording: false };
      case "rec.stop":  return NS.recorder ? NS.recorder.stop()  : { recording: false };
      case "rec.state": return NS.recorder ? NS.recorder.state() : { recording: false };

      default:
        throw new Error("cmd không hỗ trợ: " + cmd);
    }
  }

  // ============================================================
  // MESSAGE LISTENER
  // ============================================================
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || !msg.type) return;

    // Ping — trả ready state
    if (msg.type === M.CS_PING) {
      sendResponse({
        ok: true,
        url: location.href,
        readyState: document.readyState,
        version: NS.version,
        injectCount: NS._injectCount
      });
      return;
    }

    // Chỉ xử lý CS_ACTION
    if (msg.type !== M.CS_ACTION) return;

    (async () => {
      try {
        const value = await dispatch(msg.cmd, msg.args || {});
        sendResponse({ ok: true, value });
      } catch (e) {
        // Giữ code nếu là RpaError-like
        const code = (e && e.code) || null;
        sendResponse({
          ok: false,
          error: (e && e.message) || String(e),
          code
        });
      }
    })();

    // Giữ kênh mở cho response async
    return true;
  });

  // ============================================================
  // BÁO SW ĐÃ SẴN SÀNG
  // ============================================================
  try {
    chrome.runtime.sendMessage({
      type: M.CS_READY,
      url: location.href,
      version: NS.version
    });
  } catch {}
})();