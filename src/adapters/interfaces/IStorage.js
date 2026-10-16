// ============================================================
// PenAutoWeb — IStorage (contract) · interface Storage adapter
// ============================================================
export class IStorage {
  /** @returns {Promise<any>} */
  async get(key) { throw new Error("IStorage.get chưa cài"); }
  /** @returns {Promise<any>} */
  async set(key, value) { throw new Error("IStorage.set chưa cài"); }
  /** @returns {Promise<any>} */
  async setMany(kv) { throw new Error("IStorage.setMany chưa cài"); }
  /** @returns {Promise<any>} */
  async tx(fn) { throw new Error("IStorage.tx chưa cài"); }
  /** @returns {Promise<any>} */
  async list(prefix) { throw new Error("IStorage.list chưa cài"); }
  /** @returns {Promise<any>} */
  async remove(key) { throw new Error("IStorage.remove chưa cài"); }
}