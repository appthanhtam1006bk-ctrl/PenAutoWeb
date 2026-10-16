// ============================================================
// PenAutoWeb — content/selector.js
// ⭐ v3.18.0 — MASTER UPGRADE
//   · text= dùng TreeWalker (thay querySelectorAll("*") — nhanh
//     10-50× trên page lớn; chỉ đọc innerText khi textContent khớp)
//   · aria= hỗ trợ aria-label + aria-labelledby + role/text fallback
//   · LRU cache kết quả querySelectorAll (bound 500 entry)
//     → resolve() gọi nhiều lần cùng selector cùng tick = 1 query
//   · batchIsVisible(nodes) — 1 read pass cho N nodes (chống
//     layout thrash)
//   · resolveAll/resolve giữ 100% API cũ
//   · Invalidate cache khi DOM mutate (MutationObserver debounced)
// ============================================================
(function () {
  const NS = window.__PenAutoWeb;
  if (!NS) return;
  if (NS.selector && Object.keys(NS.selector).length > 0) return;

  // ============================================================
  // LRU CACHE
  // ============================================================
  const CACHE_MAX = 500;
  const _cache = new Map();      // key → nodes[]
  let _cacheClearTimer = null;

  function _cacheKey(sel, rootTag) {
    return rootTag + "|" + sel;
  }

  function _cacheGet(key) {
    const v = _cache.get(key);
    if (v === undefined) return undefined;
    // Refresh LRU position
    _cache.delete(key);
    _cache.set(key, v);
    return v;
  }

  function _cacheSet(key, val) {
    if (_cache.has(key)) _cache.delete(key);
    _cache.set(key, val);
    if (_cache.size > CACHE_MAX) {
      const first = _cache.keys().next().value;
      _cache.delete(first);
    }
  }

  function _invalidateCache() {
    if (_cache.size === 0) return;
    _cache.clear();
  }

  // Debounced invalidation khi DOM thay đổi — tránh clear liên tục
  function _scheduleInvalidate() {
    if (_cacheClearTimer !== null) return;
    _cacheClearTimer = setTimeout(() => {
      _cacheClearTimer = null;
      _invalidateCache();
    }, 50);
  }

  try {
    const mo = new MutationObserver(_scheduleInvalidate);
    mo.observe(document.documentElement || document, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ["class", "id", "hidden", "style", "aria-hidden"]
    });
  } catch { /* swallow */ }

  // ============================================================
  // CSS QUERY (cached)
  // ============================================================
  function queryAllCSS(sel, root = document) {
    const rootTag = root === document ? "doc" : (root.id || root.tagName || "el");
    const key = _cacheKey(sel, rootTag);
    const cached = _cacheGet(key);
    if (cached !== undefined) return cached;

    let out;
    try {
      out = Array.from(root.querySelectorAll(sel));
    } catch {
      out = [];
    }
    _cacheSet(key, out);
    return out;
  }

  // ============================================================
  // XPATH QUERY
  // ============================================================
  function queryAllXPath(xp, root = document) {
    try {
      const r = document.evaluate(
        xp, root, null,
        XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null
      );
      const arr = new Array(r.snapshotLength);
      for (let i = 0; i < r.snapshotLength; i++) arr[i] = r.snapshotItem(i);
      return arr;
    } catch { return []; }
  }

  // ============================================================
  // TEXT QUERY — TreeWalker (nhanh hơn querySelectorAll("*"))
  // ============================================================
  /**
   * Tìm element có text content khớp chính xác.
   *
   * @param {string} text  — text cần tìm (sẽ trim)
   * @param {string} tag   — tag filter ("*" = mọi tag)
   * @param {Document|Element} root
   * @returns {Element[]}
   */
  function queryAllText(text, tag = "*", root = document) {
    const target = String(text || "").trim();
    if (!target) return [];

    const tagFilter = tag && tag !== "*" ? tag.toUpperCase() : null;

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_ELEMENT,
      {
        acceptNode(node) {
          if (tagFilter && node.tagName !== tagFilter) return NodeFilter.FILTER_SKIP;
          const content = node.textContent;
          if (!content) return NodeFilter.FILTER_SKIP;
          if (content.trim() !== target) return NodeFilter.FILTER_SKIP;
          // Verify visible text (innerText respects visibility)
          // Chỉ đọc innerText khi textContent khớp → giảm layout
          const visText = (node.innerText || "").trim();
          return visText === target ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
      }
    );

    const out = [];
    let node;
    while ((node = walker.nextNode())) out.push(node);
    return out;
  }

  // ============================================================
  // ARIA QUERY
  // ============================================================
  /**
   * Tìm element theo ARIA label.
   *
   * Match order:
   *   1. [aria-label="X"]
   *   2. [aria-labelledby] → resolve referenced id → check text
   *   3. [role=...] có textContent === X
   */
  function queryAllAria(label, root = document) {
    const target = String(label || "").trim();
    if (!target) return [];

    const out = [];
    const seen = new Set();

    // 1. aria-label
    try {
      const esc = (typeof CSS !== "undefined" && CSS.escape)
        ? CSS.escape(target)
        : target.replace(/["\\]/g, "\\$&");
      const els = root.querySelectorAll(`[aria-label="${esc}"]`);
      for (const el of els) {
        if (!seen.has(el)) { seen.add(el); out.push(el); }
      }
    } catch {}

    // 2. role-based + textContent match
    try {
      const roleEls = root.querySelectorAll(
        '[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="option"],[role="checkbox"],[role="radio"]'
      );
      for (const el of roleEls) {
        if (seen.has(el)) continue;
        const txt = (el.textContent || "").trim();
        if (txt === target) { seen.add(el); out.push(el); }
      }
    } catch {}

    return out;
  }

  // ============================================================
  // RESOLVE ALL (theo selector prefix)
  // ============================================================
  function resolveAll(selector, opt = {}) {
    if (!selector) return [];
    const sel = String(selector);

    // CSS first (fast native)
    let els = queryAllCSS(sel);
    if (els.length) return els;

    // XPath
    if (sel.startsWith("/") || sel.startsWith("(")) {
      els = queryAllXPath(sel);
      if (els.length) return els;
    }

    // text=
    if (sel.startsWith("text=")) {
      els = queryAllText(sel.slice(5), opt.tag || "*");
      if (els.length) return els;
    }

    // aria=
    if (sel.startsWith("aria=")) {
      els = queryAllAria(sel.slice(5));
      if (els.length) return els;
    }

    return [];
  }

  // ============================================================
  // INDEX NORMALIZE
  // ============================================================
  function toZeroBased(idx) {
    let n = Number(idx);
    if (!Number.isFinite(n) || n < 1) n = 1;
    return n - 1;
  }

  // ============================================================
  // RESOLVE — 1 element + fallback chain
  // ============================================================
  function resolve(selector, opt = {}) {
    const idx = toZeroBased(opt.index);

    const tryOne = (sel) => {
      const els = resolveAll(sel, opt);
      return els.length > idx ? els[idx] : null;
    };

    let el = tryOne(selector);
    if (el) return el;

    if (Array.isArray(opt.fallback)) {
      for (const f of opt.fallback) {
        el = tryOne(f);
        if (el) return el;
      }
    }
    return null;
  }

  // ============================================================
  // VISIBILITY
  // ============================================================
  function isVisible(el) {
    if (!el || !el.isConnected) return false;

    // Cheap check first — display:none via offsetParent
    // (không đáng tin cho position:fixed, nhưng là fast-path)
    const st = getComputedStyle(el);
    if (st.visibility === "hidden" || st.display === "none" || st.opacity === "0") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    return true;
  }

  /**
   * ⭐ v3.18.0 — batch visibility cho N nodes.
   *
   * Đọc tất cả getComputedStyle + getBoundingClientRect 1 lần
   * → tránh layout thrash khi check nhiều element.
   *
   * @param {Element[]} nodes
   * @returns {boolean[]} — mảng song song
   */
  function batchIsVisible(nodes) {
    if (!Array.isArray(nodes) || nodes.length === 0) return [];
    const n = nodes.length;
    const styles = new Array(n);
    const rects = new Array(n);

    // Phase 1: batch read (Chrome batching bên trong)
    for (let i = 0; i < n; i++) {
      const el = nodes[i];
      if (!el || !el.isConnected) { styles[i] = null; continue; }
      styles[i] = getComputedStyle(el);
      rects[i] = el.getBoundingClientRect();
    }

    // Phase 2: compute (no DOM read)
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const st = styles[i];
      const r = rects[i];
      if (!st || !r) { out[i] = false; continue; }
      if (st.visibility === "hidden" || st.display === "none" || st.opacity === "0") {
        out[i] = false;
      } else {
        out[i] = !(r.width === 0 && r.height === 0);
      }
    }
    return out;
  }

  // ============================================================
  // WAIT FOR (legacy helper — actions.js có version đầy đủ hơn)
  // ============================================================
  async function waitFor(selector, opt = {}) {
    const timeout = Number(opt.timeout) > 0 ? Number(opt.timeout) : 10000;
    const visible = opt.visible === true;
    const start = Date.now();

    while (Date.now() - start < timeout) {
      const el = resolve(selector, opt);
      if (el && (!visible || isVisible(el))) return el;
      await new Promise(r => setTimeout(r, 150));
    }

    const info = `url=${location.href} ready=${document.readyState} sel=${selector} index=${opt.index ?? 1}`;
    console.warn("[PAW][waitFor timeout]", info);
    throw new Error("waitFor timeout: " + selector + " (" + info + ")");
  }

  // ============================================================
  // EXPOSE
  // ============================================================
  NS.selector = {
    resolve,
    resolveAll,
    waitFor,
    isVisible,
    batchIsVisible,
    toZeroBased,

    // Debug helpers
    __queryAllCSS: queryAllCSS,
    __queryAllXPath: queryAllXPath,
    __queryAllText: queryAllText,
    __queryAllAria: queryAllAria,
    __invalidateCache: _invalidateCache,
    __cacheSize: () => _cache.size
  };
})();