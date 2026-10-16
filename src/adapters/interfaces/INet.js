// ============================================================
// PenAutoWeb — INet (contract) · interface Network adapter
// ============================================================
export class INet {
  /** @returns {Promise<any>} */
  async request(opts) { throw new Error("INet.request chưa cài"); }
  /** @returns {Promise<any>} */
  async intercept(pattern, handler) { throw new Error("INet.intercept chưa cài"); }
  /** @returns {Promise<any>} */
  async waitResponse(pattern, opt) { throw new Error("INet.waitResponse chưa cài"); }
}