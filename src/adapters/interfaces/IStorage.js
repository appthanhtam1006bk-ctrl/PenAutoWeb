// ============================================================
// PenAutoWeb — IStorage (contract) · interface Storage adapter
// ============================================================
export class IStorage {
  async get(key) { throw new Error("IStorage.get chưa cài"); }
  async set(key, value) { throw new Error("IStorage.set chưa cài"); }
  async tx(fn) { throw new Error("IStorage.tx chưa cài"); }
  async list(prefix) { throw new Error("IStorage.list chưa cài"); }
  async remove(key) { throw new Error("IStorage.remove chưa cài"); }
}