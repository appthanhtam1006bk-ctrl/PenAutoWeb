// ============================================================
// PenAutoWeb — Designer Store (event-bus + render scheduler)
// ⭐ v3.20.1 (P3 refactor master — additive, backward-compat).
//
// Vai trò:
//   · Thay thế dần cơ chế setHooks() rời rạc (panels/table mỗi bên
//     1 object hooks riêng) bằng 1 event-bus tập trung.
//   · Coalesce các lệnh render dày (keydown/select/input/palette)
//     về 1 frame (~32ms), giữ render log RAF-batch như cũ.
//
// Contract bất dịch:
//   · setHooks() ở panels/table VẪN hoạt động — store chỉ là lớp
//     bổ sung, không xóa API cũ.
//   · renderAll sync cũ được giữ dưới tên renderAllNow; bản
//     coalesced dùng cho các đường gọi tần suất cao.
// ============================================================

const _listeners = new Map(); // evt -> Set<fn>

export function on(evt, fn) {
  if (typeof fn !== "function") return () => {};
  if (!_listeners.has(evt)) _listeners.set(evt, new Set());
  _listeners.get(evt).add(fn);
  return () => _listeners.get(evt)?.delete(fn);
}

export function emit(evt, payload) {
  const set = _listeners.get(evt);
  if (!set || !set.size) return;
  for (const fn of [...set]) {
    try { fn(payload); }
    catch (e) { console.warn("[store] listener lỗi:", evt, e); }
  }
}

// ─── Render scheduler (coalesce theo kind) ───
const _pending = new Map(); // kind -> { timer, fn }

export function scheduleRender(kind, fn, ms = 32) {
  const prev = _pending.get(kind);
  if (prev) clearTimeout(prev.timer);
  _pending.set(kind, {
    fn,
    timer: setTimeout(() => {
      _pending.delete(kind);
      try { fn(); }
      catch (e) { console.warn("[store] render lỗi:", kind, e); }
    }, ms),
  });
}

export function flushRender(kind) {
  if (kind) {
    const p = _pending.get(kind);
    if (!p) return;
    clearTimeout(p.timer);
    _pending.delete(kind);
    p.fn();
    return;
  }
  for (const [k, p] of [..._pending]) {
    clearTimeout(p.timer);
    _pending.delete(k);
    try { p.fn(); }
    catch (e) { console.warn("[store] render lỗi:", k, e); }
  }
}

export function hasPendingRender(kind) {
  if (kind) return _pending.has(kind);
  return _pending.size > 0;
}
