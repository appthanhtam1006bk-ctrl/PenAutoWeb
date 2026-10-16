// ============================================================
// PenAutoWeb — INet (contract) · interface Network adapter
// ============================================================
export class INet {
  async request(opts) { throw new Error("INet.request chưa cài"); }
  async intercept(pattern, handler) { throw new Error("INet.intercept chưa cài"); }
  async waitResponse(pattern, opt) { throw new Error("INet.waitResponse chưa cài"); }
}