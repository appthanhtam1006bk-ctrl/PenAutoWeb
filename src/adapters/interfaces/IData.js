// ============================================================
// PenAutoWeb — IData (contract) · interface Data adapter
// ============================================================
export class IData {
  async readExcel(path, opt) { throw new Error("IData.readExcel chưa cài"); }
  async writeExcel(path, rows, opt) { throw new Error("IData.writeExcel chưa cài"); }
  async readJSON(path) { throw new Error("IData.readJSON chưa cài"); }
  async saveState(key, value) { throw new Error("IData.saveState chưa cài"); }
  async checkpoint(id, state) { throw new Error("IData.checkpoint chưa cài"); }
}