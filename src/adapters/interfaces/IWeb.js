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
  async navigate(url, opt) { throw new Error("IWeb.navigate chưa cài"); }

  // ============================================================
  // ELEMENT INTERACTION
  // ============================================================
  async click(selector, opt) { throw new Error("IWeb.click chưa cài"); }
  async input(selector, value, opt) { throw new Error("IWeb.input chưa cài"); }
  async select(selector, value, opt) { throw new Error("IWeb.select chưa cài"); }
  async check(selector, value, opt) { throw new Error("IWeb.check chưa cài"); }
  async hover(selector, opt) { throw new Error("IWeb.hover chưa cài"); }
  async scroll(selector, opt) { throw new Error("IWeb.scroll chưa cài"); }
  async upload(selector, path, opt) { throw new Error("IWeb.upload chưa cài"); }

  // ============================================================
  // ⭐ v3.13 — WAIT MASTER (4 mode: element/nav/net/any)
  // ============================================================
  /**
   * Chờ theo mode — dispatch nội bộ đến method tương ứng.
   *
   * @param {object} args — { mode, ...mode-specific fields, timeout }
   *   · mode="element" → { selector, index?, state? }
   *   · mode="nav"     → { waitUntil? }
   *   · mode="net"     → { urlPattern, method?, statusCode? }
   *   · mode="any"     → { selectors[], strategy?, interval?, ... }
   * @param {object} [opt] — { trusted?, timeout? }
   * @returns {Promise<*>}
   */
  async wait(args, opt) { throw new Error("IWeb.wait chưa cài"); }

  // ============================================================
  // LEGACY WAIT METHODS (backward compat v3.12)
  // ============================================================
  async waitFor(selector, opt) { throw new Error("IWeb.waitFor chưa cài"); }
  async waitNav(opt) { throw new Error("IWeb.waitNav chưa cài"); }
  async waitNet(pattern, opt) { throw new Error("IWeb.waitNet chưa cài"); }
  async waitAny(args, opt) { throw new Error("IWeb.waitAny chưa cài"); }

  // ============================================================
  // EXTRACT
  // ============================================================
  async extract(selector, opt) { throw new Error("IWeb.extract chưa cài"); }

  // ============================================================
  // OUTPUT
  // ============================================================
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
   * @param {object} opt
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
  async dialog(opt) { throw new Error("IWeb.dialog chưa cài"); }
}