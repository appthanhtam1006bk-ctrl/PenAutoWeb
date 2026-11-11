// ============================================================
// PenAutoWeb — IWeb interface
// ⭐ v3.12: thêm method waitAny (chờ N selector — race)
// ⭐ v3.13: thêm method wait (master — 4 mode: element/nav/net/any)
//           giữ 4 legacy methods (waitFor/waitNav/waitNet/waitAny)
//           cho backward compat scenario cũ
// ⭐ v3.17.0: thêm method dialog(opt) — tương tác người dùng
//             5 mode: notify (non-blocking) / alert / confirm /
//                     prompt / custom (blocking)
//             Return:
//               · notify   → undefined
//               · alert    → true
//               · confirm  → boolean
//               · prompt   → string | null
//               · custom   → { button, index, value? } | null
// ============================================================

export class IWeb {
  // ============================================================
  // NAVIGATION
  // ============================================================
  /** @returns {Promise<any>} */
  async navigate(url, opt) { throw new Error("IWeb.navigate chưa cài"); }

  // ============================================================
  // ELEMENT INTERACTION
  // ============================================================
  /** @returns {Promise<any>} */
  async click(selector, opt) { throw new Error("IWeb.click chưa cài"); }
  /** @returns {Promise<any>} */
  async input(selector, value, opt) { throw new Error("IWeb.input chưa cài"); }
  /** @returns {Promise<any>} */
  async select(selector, value, opt) { throw new Error("IWeb.select chưa cài"); }
  /** @returns {Promise<any>} */
  async check(selector, value, opt) { throw new Error("IWeb.check chưa cài"); }
  /** @returns {Promise<any>} */
  async hover(selector, opt) { throw new Error("IWeb.hover chưa cài"); }
  /** @returns {Promise<any>} */
  async scroll(selector, opt) { throw new Error("IWeb.scroll chưa cài"); }
  /** @returns {Promise<any>} */
  async upload(selector, path, opt) { throw new Error("IWeb.upload chưa cài"); }

  // ============================================================
  // ⭐ v3.13 — WAIT MASTER (4 mode: element/nav/net/any)
  // ============================================================
  /**
   * Chờ theo mode — dispatch nội bộ đến method tương ứng.
   *
   * @param {Object<string, any>} args — { mode, ...mode-specific fields, timeout }
   *   · mode="element" → { selector, index?, state? }
   *   · mode="nav"     → { waitUntil? }
   *   · mode="net"     → { urlPattern, method?, statusCode? }
   *   · mode="any"     → { selectors[], strategy?, interval?, ... }
   * @param {Object<string, any>} [opt] - { trusted?, timeout? }
   * @returns {Promise<*>}
   */
  /** @returns {Promise<any>} */
  async wait(args, opt) { throw new Error("IWeb.wait chưa cài"); }

  // ============================================================
  // LEGACY WAIT METHODS (backward compat v3.12)
  // ============================================================
  /** @returns {Promise<any>} */
  async waitFor(selector, opt) { throw new Error("IWeb.waitFor chưa cài"); }
  /** @returns {Promise<any>} */
  async waitNav(opt) { throw new Error("IWeb.waitNav chưa cài"); }
  /** @returns {Promise<any>} */
  async waitNet(pattern, opt) { throw new Error("IWeb.waitNet chưa cài"); }
  /** @returns {Promise<any>} */
  async waitAny(args, opt) { throw new Error("IWeb.waitAny chưa cài"); }

  // ============================================================
  // EXTRACT
  // ============================================================
  /** @returns {Promise<any>} */
  async extract(selector, opt) { throw new Error("IWeb.extract chưa cài"); }

  // ============================================================
  // OUTPUT
  // ============================================================
  /** @returns {Promise<any>} */
  async screenshot(opt) { throw new Error("IWeb.screenshot chưa cài"); }

  // ============================================================
  // ⭐ v3.17.0 — DIALOG (5 mode — Tương tác người dùng)
  // ============================================================
  /**
   * Hiển thị dialog tương tác người dùng trên tab đích.
   *
   * Routing: LUÔN chạy qua DOM adapter (content script overlay).
   * Không qua CDP — vì cần inject overlay DOM vào page + bind event.
   *
   * 5 mode:
   *   · notify  — non-blocking toast (return ngay undefined)
   *   · alert   — blocking, 1 nút OK → return true
   *   · confirm — blocking, OK/Cancel → return boolean
   *   · prompt  — blocking, input + OK/Cancel → return string | null
   *   · custom  — blocking, N nút (≤5) + input optional
   *               → return { button, index, value? } | null
   *
   * @param {Object<string, any>} opt
   *   Shared:
   *     · mode          — "notify" | "alert" | "confirm" | "prompt" | "custom"
   *     · surface       — "page" (v1 chỉ support page)
   *     · timeout       — ms (0 = vô hạn); blocking modes mặc định 60000
   *     · defaultValue  — trả về khi timeout
   *   Mode-specific (nested theo mode):
   *     · notify   — { kind, title, message, icon, duration, actions[] }
   *     · alert    — { title, message, icon, okLabel }
   *     · confirm  — { title, message, icon, okLabel, cancelLabel,
   *                    okKind, cancelKind }
   *     · prompt   — { title, message, icon, placeholder,
   *                    initialValue, password, okLabel, cancelLabel }
   *     · custom   — { title, message, icon, buttons[],
   *                    input: { enabled, placeholder, initialValue, password },
   *                    closeOnEsc }
   *
   * @returns {Promise<*>} — result theo mode (xem trên)
   * @throws {RpaError}
   *   · E_SELECTOR  — tab đóng / content script không phản hồi
   *   · E_TIMEOUT   — timeout khi chờ user (nếu blocking)
   *   · E_USER      — mode không hợp lệ / tham số sai
   *   · E_INTERNAL  — lỗi render overlay
   */
  /** @returns {Promise<any>} */
  async dialog(opt) { throw new Error("IWeb.dialog chưa cài"); }

  // ============================================================
  // ⭐ v3.112.0 — SCRIPT (JS / TS / App)
  // ============================================================
  /**
   * Chạy mã JS (hoặc app HTML+CSS+JS) trong tab đích.
   *
   * Routing theo `opt.world`:
   *   · "page"     — bắt buộc CDP Runtime.evaluate (CSP-exempt)
   *   · "auto"     — ưu tiên CDP, fallback content script
   *   · "isolated" — content script (new Function)
   *
   * @param {Object<string, any>} opt
   *   · mode      — "script" | "app"
   *   · code      — JS source (mode=script)
   *   · app       — { html, css, code, mount, selector, keepAlive } (mode=app)
   *   · args      — object truyền vào ctx.args
   *   · world     — "auto" | "page" | "isolated"
   *   · await     — boolean, chờ Promise kết quả
   *   · timeout   — ms
   *   · keepAlive — boolean (app mode, không chờ/cleanup)
   *
   * @returns {Promise<any>} — giá trị trả về (đã serialize)
   * @throws {RpaError} E_TIMEOUT | E_USER | E_INTERNAL
   */
  /** @returns {Promise<any>} */
  async runScript(opt) { throw new Error("IWeb.runScript chưa cài"); }
}