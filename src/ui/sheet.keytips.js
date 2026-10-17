// ============================================================
// PenAutoWeb — Sheet IDE: KeyTips cấp tab (v3.68.0 · P7c)
// Alt → hiện badge chữ cái trên tab (Excel 2021), gõ chữ để mở tab.
// ============================================================

const KEYTIPS = {
    file: "F",
    home: "H",
    insert: "N",
    pagelayout: "P",
    formulas: "M",
    data: "A",
    review: "R",
    view: "W",
    help: "Y",
    penautoweb: "B"
};

let visible = false;

/** KeyTip của tab ("" nếu không có). */
export function keytipFor(tabId) {
    return KEYTIPS[tabId] || "";
}

function tabButtons() {
    const nodes = document.querySelectorAll(".ribbon-tab, .ribbon-file-tab");
    const out = [];
    for (const el of nodes) {
        const id = el.dataset.ribbonTab || (el.id === "btnFileTab" ? "file" : "");
        if (id) out.push({ el, id });
    }
    return out;
}

export function isKeytipsVisible() {
    return visible;
}

/** Hiện badge KeyTip trên các tab. */
export function showKeytips() {
    if (visible) return;
    visible = true;
    for (const { el, id } of tabButtons()) {
        const k = keytipFor(id);
        if (!k) continue;
        const badge = document.createElement("span");
        badge.className = "keytip-badge";
        badge.dataset.keytip = k;
        badge.textContent = k;
        el.appendChild(badge);
    }
    document.body.classList.add("keytips-on");
}

/** Ẩn toàn bộ badge KeyTip. */
export function hideKeytips() {
    visible = false;
    document.querySelectorAll(".keytip-badge").forEach((b) => b.remove());
    document.body.classList.remove("keytips-on");
}

/** Kích hoạt tab theo chữ cái KeyTip. */
export function activateKeytip(letter) {
    const k = String(letter || "").toUpperCase();
    const hit = tabButtons().find((x) => keytipFor(x.id) === k);
    if (!hit) return false;
    hideKeytips();
    hit.el.click();
    return true;
}

// ─── Keyboard ────────────────────────────────────────────────
document.addEventListener("keydown", (e) => {
    if (e.key === "Alt" && !e.ctrlKey && !e.shiftKey && !e.metaKey) {
        e.preventDefault();
        if (visible) hideKeytips();
        else showKeytips();
        return;
    }
    if (!visible) return;
    if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        hideKeytips();
        return;
    }
    if (/^[a-z]$/i.test(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (!activateKeytip(e.key)) hideKeytips();
        return;
    }
    if (e.key !== "Alt") hideKeytips();
}, true);
document.addEventListener("keyup", (e) => {
    if (e.key === "Alt") e.preventDefault();
}, true);
document.addEventListener("mousedown", () => {
    if (visible) hideKeytips();
}, true);
