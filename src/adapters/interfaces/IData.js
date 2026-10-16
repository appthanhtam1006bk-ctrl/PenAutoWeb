// ============================================================
// PenAutoWeb — IData (contract) · interface Data adapter
// ============================================================
export class IData {
  /** @returns {Promise<any>} */
  async readExcel(path, opt) { throw new Error("IData.readExcel chưa cài"); }
  /** @returns {Promise<any>} */
  async writeExcel(path, rows, opt) { throw new Error("IData.writeExcel chưa cài"); }
  /** @returns {Promise<any>} */
  async readJSON(path) { throw new Error("IData.readJSON chưa cài"); }
  /** @returns {Promise<any>} */
  async saveState(key, value) { throw new Error("IData.saveState chưa cài"); }
  /** @returns {Promise<any>} */
  async checkpoint(id, state) { throw new Error("IData.checkpoint chưa cài"); }
}