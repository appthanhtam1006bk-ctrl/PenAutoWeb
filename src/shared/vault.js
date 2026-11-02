// ============================================================
// PenAutoWeb — vault.js
// ============================================================

import { encryptJSON, decryptJSON } from "./crypto.js";

const SESSION_PASS_KEY = "paw:vault.pass";
const STORAGE_DATA_KEY = "paw:vault.data";

// ⭐ Error codes cho vault — dùng để background phân loại log level
//    VAULT_LOCKED   → trạng thái bình thường (chưa unlock), không log error
//    VAULT_BAD_PASS → passphrase sai (có thể log warn)
export const VAULT_ERR = {
  LOCKED: "VAULT_LOCKED",
  BAD_PASS: "VAULT_BAD_PASS"
};

// ⭐ Helper tạo Error có code (để background phân loại)
function makeVaultError(message, code) {
  return Object.assign(new Error(message), { code });
}

export class Vault {
  /**
   * @param {import("../adapters/interfaces/IStorage.js").IStorage} storage - adapter ChromeStorage hoặc MemoryStorage
   */
  constructor(storage) {
    this.storage = storage;
    this._cache = null;
  }

  // ============================================================
  // SESSION HELPERS
  // ============================================================
  async _getSessionPass() {
    try {
      const o = await chrome.storage.session.get(SESSION_PASS_KEY);
      return o[SESSION_PASS_KEY] || null;
    } catch {
      return null;
    }
  }

  async _setSessionPass(passphrase) {
    await chrome.storage.session.set({ [SESSION_PASS_KEY]: passphrase });
  }

  async _clearSessionPass() {
    try {
      await chrome.storage.session.remove(SESSION_PASS_KEY);
    } catch {}
  }

  // ============================================================
  // AUTO RE-UNLOCK
  // ============================================================
  /**
   * Đảm bảo `_cache` sẵn sàng. Nếu null (SW restart), tự động
   * re-unlock từ passphrase trong session storage.
   *
   * @throws {Error} với code "VAULT_LOCKED" nếu không có passphrase session
   * @throws {Error} với code "VAULT_LOCKED" nếu decrypt vault data thất bại
   *                 (pass sai / vault hỏng) — sau khi đã clear session
   */
  async _ensureUnlocked() {
    if (this._cache != null) return;

    const pass = await this._getSessionPass();
    if (!pass) {
      // ⭐ VAULT_LOCKED — không phải lỗi thực sự, chỉ là chưa unlock
      throw makeVaultError("Vault chưa unlock", VAULT_ERR.LOCKED);
    }

    // Có passphrase → load + decrypt vault data
    const blob = await this.storage.get(STORAGE_DATA_KEY);
    if (!blob) {
      // Vault mới nhưng pass đã có trong session (SW restart ngay
      // sau khi unlock lần đầu, chưa kịp flush) → cache = {}
      this._cache = {};
      return;
    }

    try {
      this._cache = await decryptJSON(blob, pass);
    } catch (e) {
      // Pass sai hoặc vault hỏng → clear session để không loop lỗi
      this._cache = null;
      await this._clearSessionPass();
      // ⭐ Đây là trường hợp "session có pass nhưng decrypt fail" — 
      //    hiếm gặp, coi như LOCKED (buộc user unlock lại)
      throw makeVaultError("Vault chưa unlock", VAULT_ERR.LOCKED);
    }
  }

  /**
   * Public API cho UI gọi khi muốn chủ động rehydrate cache
   * sau SW restart. Thường không cần gọi — mọi method đã tự
   * gọi `_ensureUnlocked()`.
   */
  async rehydrate() {
    await this._ensureUnlocked();
    return this._cache;
  }

  // ============================================================
  // UNLOCK / LOCK
  // ============================================================
  /**
   * Mở vault bằng passphrase. Nếu vault chưa tồn tại → tạo mới.
   *
   * @param {string} passphrase
   * @returns {Promise<object>} cache (dict các credential)
   * @throws {Error} với code "VAULT_BAD_PASS" nếu passphrase sai
   */
  async unlock(passphrase) {
    if (!passphrase) {
      throw makeVaultError("Passphrase trống", VAULT_ERR.BAD_PASS);
    }

    const blob = await this.storage.get(STORAGE_DATA_KEY);

    // Vault mới — chưa có data
    if (!blob) {
      await this._setSessionPass(passphrase);
      this._cache = {};
      await this._flush();               // tạo vault rỗng trên storage
      return {};
    }

    // Vault đã có — decrypt
    try {
      this._cache = await decryptJSON(blob, passphrase);
      await this._setSessionPass(passphrase);
      return this._cache;
    } catch (e) {
      this._cache = null;
      // ⭐ BAD_PASS — passphrase sai (hoặc vault hỏng)
      throw makeVaultError("Passphrase sai hoặc vault hỏng", VAULT_ERR.BAD_PASS);
    }
  }

  /**
   * Khoá vault — xoá cache + session pass. Yêu cầu unlock lại
   * từ đầu để dùng.
   */
  async lock() {
    this._cache = null;
    await this._clearSessionPass();
  }

  /**
   * Kiểm tra vault có đang dùng được không.
   * Check cả session pass — nếu SW vừa restart, `_cache` null
   * nhưng session pass vẫn còn → thực tế vẫn dùng được.
   */
  async isUnlocked() {
    if (this._cache != null) return true;
    const pass = await this._getSessionPass();
    return !!pass;
  }

  /**
   * Phiên bản sync — chỉ check cache, không đọc session.
   * Dùng cho UI hiển thị nhanh khi biết chắc SW vừa mới chạy.
   */
  isUnlockedSync() {
    return this._cache != null;
  }

  // ============================================================
  // FLUSH (lưu xuống storage)
  // ============================================================
  async _flush() {
    const pass = await this._getSessionPass();
    if (!pass) {
      // ⭐ Defensive — gọi flush khi chưa unlock là lỗi lập trình
      throw makeVaultError("Vault chưa unlock", VAULT_ERR.LOCKED);
    }
    const blob = await encryptJSON(this._cache || {}, /** @type {string} */ (pass));
    await this.storage.set(STORAGE_DATA_KEY, blob);
  }

  // ============================================================
  // PUBLIC API — mọi method dùng _ensureUnlocked()
  // ============================================================
  /**
   * Danh sách tên các credential (keys).
   * @returns {Promise<string[]>}
   * @throws {Error} code "VAULT_LOCKED" nếu chưa unlock
   */
  async list() {
    await this._ensureUnlocked();
    return Object.keys(this._cache);
  }

  /**
   * Lưu / cập nhật 1 credential.
   * @param {string} name
   * @param {any} value - thường là { username, password }
   */
  async put(name, value) {
    if (!name || typeof name !== "string") {
      throw new Error("Tên credential không hợp lệ");
    }
    await this._ensureUnlocked();
    this._cache[name] = value;
    await this._flush();
  }

  /**
   * Lấy giá trị 1 credential.
   * @returns {Promise<any|null>}
   */
  async get(name) {
    await this._ensureUnlocked();
    return this._cache[name] || null;
  }

  /**
   * ⭐ v3.99.0 — Đọc credential ĐỒNG BỘ từ cache.
   * Dùng cho expression `{{ vault('key') }}` trong runtime VM
   * (evaluator là sync). Cache phải ấm: background gọi rehydrate()
   * khi SW khởi động; nếu chưa → ném VAULT_LOCKED.
   * @param {string} name
   * @returns {any|null}
   * @throws {Error} code "VAULT_LOCKED" nếu cache chưa sẵn sàng
   */
  getSync(name) {
    if (this._cache == null) {
      throw makeVaultError("Vault chưa unlock", VAULT_ERR.LOCKED);
    }
    return (name in this._cache) ? this._cache[name] : null;
  }

  /**
   * Xoá 1 credential.
   */
  async remove(name) {
    await this._ensureUnlocked();
    if (!(name in this._cache)) return false;
    delete this._cache[name];
    await this._flush();
    return true;
  }

  /**
   * Xoá toàn bộ credential + vault data.
   * Yêu cầu unlocked (để tránh xoá nhầm).
   */
  async clear() {
    await this._ensureUnlocked();
    this._cache = {};
    await this._flush();
  }

  /**
   * Đổi passphrase — decrypt với pass cũ, encrypt lại với pass mới,
   * update session.
   * @throws {Error} code "VAULT_BAD_PASS" nếu pass cũ sai
   */
  async changePassphrase(oldPass, newPass) {
    if (!newPass) throw new Error("Passphrase mới không được trống");

    const blob = await this.storage.get(STORAGE_DATA_KEY);
    if (!blob) throw new Error("Vault trống — không cần đổi pass");

    let data;
    try {
      data = await decryptJSON(blob, oldPass);
    } catch {
      // ⭐ Pass cũ sai — phân loại rõ để caller xử lý
      throw makeVaultError("Passphrase cũ sai", VAULT_ERR.BAD_PASS);
    }

    // Re-encrypt với pass mới + update session
    const newBlob = await encryptJSON(data, newPass);
    await this.storage.set(STORAGE_DATA_KEY, newBlob);
    await this._setSessionPass(newPass);
    this._cache = data;
    return true;
  }
}