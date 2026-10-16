// ============================================================
// PenAutoWeb — ChromeNet
// ⭐ v3.18.0 — MASTER UPGRADE
//   · waitResponse → webRequest qua background (MSG.WAIT_NET)
//     Thay thế polling fetch mỗi 500ms (60 requests thừa trong
//     30s timeout) bằng single-shot message → 0 traffic giả.
//   · AbortController native cho fetch timeout (thay Promise.race)
//   · Structured response: { ok, status, statusText, url,
//     headers, text, json }
//   · intercept() giữ placeholder (cần CDP — Phase 4)
//   · Giữ 100% API: request, intercept, waitResponse, waitNet
// ============================================================

import { INet } from "../interfaces/INet.js";
import { MSG, LIMITS } from "../../shared/constants.js";
import { RpaError, ErrCode } from "../../core/exception/errors.js";

export class ChromeNet extends INet {
  /**
   * @param {Object<string, any>} [opts]
   *   · logger?: Logger
   *   · defaultTimeout?: number — ms (mặc định LIMITS.NET_DEFAULT_TIMEOUT_MS)
   */
  constructor(opts = {}) {
    super();
    this.logger = opts.logger || null;
    this.defaultTimeout = Number.isFinite(opts.defaultTimeout) && opts.defaultTimeout > 0
      ? opts.defaultTimeout
      : LIMITS.NET_DEFAULT_TIMEOUT_MS;
  }

  // ============================================================
  // REQUEST — fetch với AbortController timeout
  // ============================================================
  /**
   * @param {Object<string, any>} opts
   *   · url          — string (bắt buộc)
   *   · method?      — "GET" | "POST" | ... (default "GET")
   *   · headers?     — object
   *   · body?        — string | Blob | FormData
   *   · credentials? — "include" | "omit" | "same-origin" (default "include")
   *   · timeout?     — ms (default this.defaultTimeout)
   * @returns {Promise<{
   *   ok: boolean, status: number, statusText: string, url: string,
   *   headers: Array<[string,string]>, text: string, json: any
   * }>}
   * @throws {RpaError} E_USER (thiếu url) | E_TIMEOUT | E_NET
   */
  async request({ url, method = "GET", headers = {}, body, credentials = "include", timeout } = {}) {
    if (!url) {
      throw new RpaError(ErrCode.USER, "ChromeNet.request: thiếu url");
    }

    const timeoutMs = Number.isFinite(timeout) && timeout > 0
      ? timeout
      : this.defaultTimeout;

    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      try { ctrl.abort(); } catch {}
    }, timeoutMs);

    try {
      const res = await fetch(url, {
        method,
        headers,
        body,
        credentials,
        signal: ctrl.signal
      });

      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch {}

      return {
        ok: res.ok,
        status: res.status,
        statusText: res.statusText,
        url: res.url,
        headers: [...res.headers.entries()],
        text,
        json
      };
    } catch (e) {
      if (e && e.name === "AbortError") {
        throw new RpaError(
          ErrCode.TIMEOUT,
          `ChromeNet.request timeout: ${url} (${timeoutMs}ms)`
        );
      }
      throw new RpaError(
        ErrCode.NET,
        `ChromeNet.request fail: ${url} — ${e.message}`,
        { cause: e }
      );
    } finally {
      clearTimeout(timer);
    }
  }

  // ============================================================
  // INTERCEPT — placeholder (cần CDP — Phase 4)
  // ============================================================
  async intercept() {
    throw new RpaError(
      ErrCode.USER,
      "ChromeNet.intercept chưa hỗ trợ — cần CDP (Phase 4)"
    );
  }

  // ============================================================
  // WAIT RESPONSE — delegate sang background webRequest
  // ============================================================
  /**
   * ⭐ v3.18.0: 1 message tới background SW → listener
   * chrome.webRequest.onCompleted sẽ resolve ngay khi request HTTP
   * thực tế match pattern.
   *
   * Lợi ích so với bản cũ (polling fetch mỗi 500ms):
   *   · Không tạo traffic giả (trước: 60 fetch / 30s timeout → 0)
   *   · Match đúng request thật của page (không phải fetch giả)
   *   · NIC có thể idle → tiết kiệm pin
   *
   * Lưu ý: method/statusCode được truyền qua opt nhưng background
   * hiện chỉ filter theo URL pattern (giữ tương thích cũ). Có thể
   * nâng cấp filter trong background.js sau.
   */
  async waitResponse(pattern, opt = {}) {
    return this.waitNet(pattern, opt);
  }

  /**
   * @param {string} pattern — regex URL pattern
   * @param {Object<string, any>} [opt]
   *   · method?      — "any" | "GET" | "POST" | ...
   *   · statusCode?  — regex string
   *   · timeout?     — ms
   * @returns {Promise<{url:string,statusCode:number,method:string}|true>}
   */
  async waitNet(pattern, opt = {}) {
    if (!pattern) {
      throw new RpaError(ErrCode.USER, "ChromeNet.waitNet: thiếu pattern");
    }

    const timeoutMs = Number.isFinite(Number(opt.timeout)) && Number(opt.timeout) > 0
      ? Number(opt.timeout)
      : this.defaultTimeout;

    return new Promise((resolve, reject) => {
      let done = false;

      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        reject(new RpaError(
          ErrCode.TIMEOUT,
          `ChromeNet.waitNet timeout: ${pattern} (${timeoutMs}ms)`
        ));
      }, timeoutMs + 500);

      try {
        chrome.runtime.sendMessage(
          {
            type: MSG.WAIT_NET,
            pattern,
            opt: {
              method: opt.method || "any",
              statusCode: opt.statusCode || "",
              timeout: timeoutMs
            }
          },
          (r) => {
            if (done) return;
            done = true;
            clearTimeout(timer);

            if (chrome.runtime.lastError) {
              return reject(new RpaError(
                ErrCode.NET,
                chrome.runtime.lastError.message
              ));
            }
            if (r && r.ok) return resolve(r.info || true);

            reject(new RpaError(
              ErrCode.NET,
              (r && r.error) || "waitNet lỗi"
            ));
          }
        );
      } catch (e) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(new RpaError(ErrCode.NET, e.message, { cause: e }));
      }
    });
  }
}