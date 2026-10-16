// ============================================================
// PenAutoWeb — schema validators DIALOG (notify/alert/confirm/prompt/custom)
//   ⭐ v3.45.0 — tách khỏi schema.js.
// ============================================================

import {
  VALID_DIALOG_MODES,
  VALID_DIALOG_SURFACES,
  VALID_DIALOG_BUTTON_KINDS,
  VALID_DIALOG_NOTIFY_KINDS,
  VALID_DIALOG_OK_KINDS,
  MAX_DIALOG_ACTIONS,
  MAX_DIALOG_BUTTONS,
  MIN_DIALOG_BUTTONS,
  IDENTIFIER_RE,
} from "./schema.constants.js";

// ============================================================
// ⭐ v3.17.0 — PRIVATE VALIDATORS CHO DIALOG
// ============================================================

/**
 * Detect nested shape — có ít nhất 1 sub-object mode.
 */
function isDialogNestedShape(step) {
  const MODES = ["notify", "alert", "confirm", "prompt", "custom"];
  for (const m of MODES) {
    const sub = step[m];
    if (sub && typeof sub === "object" && !Array.isArray(sub)) return true;
  }
  return false;
}

/**
 * Validate shared top-level fields (mode, surface, timeout, as, asAction).
 */
function validateDialogSharedFields(s, p, errs) {
  const mode = s.mode;
  if (mode === undefined) {
    errs.push(`${p} (dialog): thiếu "mode"`);
  } else if (!VALID_DIALOG_MODES.has(mode)) {
    errs.push(`${p} (dialog): "mode" không hợp lệ "${mode}" (chỉ dùng: ${[...VALID_DIALOG_MODES].join(", ")})`);
  }

  if (s.surface !== undefined && !VALID_DIALOG_SURFACES.has(s.surface)) {
    errs.push(`${p} (dialog): "surface" không hợp lệ "${s.surface}"`);
  }

  if (s.timeout !== undefined) {
    if (typeof s.timeout !== "number" || !Number.isFinite(s.timeout) || s.timeout < 0) {
      errs.push(`${p} (dialog): "timeout" phải là số >= 0`);
    }
  }

  if (s.as !== undefined && s.as !== "") {
    if (typeof s.as !== "string" || !IDENTIFIER_RE.test(s.as)) {
      errs.push(`${p} (dialog): "as" không phải identifier hợp lệ "${s.as}"`);
    }
  }

  if (s.asAction !== undefined && s.asAction !== "") {
    if (typeof s.asAction !== "string" || !IDENTIFIER_RE.test(s.asAction)) {
      errs.push(`${p} (dialog): "asAction" không phải identifier hợp lệ "${s.asAction}"`);
    }
  }
}

/**
 * Validate 1 action button trong notify.actions.
 */
function validateDialogActionButton(btn, bp, errs) {
  if (!btn || typeof btn !== "object" || Array.isArray(btn)) {
    errs.push(`${bp}: action phải là object { label, kind?, value? }`);
    return;
  }
  if (typeof btn.label !== "string" || btn.label.trim() === "") {
    errs.push(`${bp}: thiếu hoặc "label" không hợp lệ`);
  }
  if (btn.kind !== undefined && !VALID_DIALOG_BUTTON_KINDS.has(btn.kind)) {
    errs.push(`${bp}: "kind" không hợp lệ "${btn.kind}" (chỉ dùng: ${[...VALID_DIALOG_BUTTON_KINDS].join(", ")})`);
  }
}

/**
 * Validate 1 button trong custom.buttons.
 */
function validateDialogButtonSub(btn, bp, errs) {
  if (!btn || typeof btn !== "object" || Array.isArray(btn)) {
    errs.push(`${bp}: button phải là object { id, label, kind?, value? }`);
    return;
  }
  if (typeof btn.id !== "string" || btn.id.trim() === "") {
    errs.push(`${bp}: thiếu hoặc "id" không hợp lệ`);
  }
  if (typeof btn.label !== "string" || btn.label.trim() === "") {
    errs.push(`${bp}: thiếu hoặc "label" không hợp lệ`);
  }
  if (btn.kind !== undefined && !VALID_DIALOG_BUTTON_KINDS.has(btn.kind)) {
    errs.push(`${bp}: "kind" không hợp lệ "${btn.kind}"`);
  }
}

/**
 * Validate input sub-object của custom mode.
 */
function validateDialogInputSub(input, ip, errs) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    errs.push(`${ip}: input phải là object { enabled, placeholder?, initialValue?, password? }`);
    return;
  }
  if (input.enabled !== undefined && typeof input.enabled !== "boolean") {
    errs.push(`${ip}: "enabled" phải là boolean`);
  }
  if (input.placeholder !== undefined && typeof input.placeholder !== "string") {
    errs.push(`${ip}: "placeholder" phải là string`);
  }
  if (input.initialValue !== undefined && typeof input.initialValue !== "string") {
    errs.push(`${ip}: "initialValue" phải là string`);
  }
  if (input.password !== undefined && typeof input.password !== "boolean") {
    errs.push(`${ip}: "password" phải là boolean`);
  }
}

// ─── notify ───
function validateDialogNotifySub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: notify phải là object`);
    return;
  }
  if (sub.kind !== undefined && !VALID_DIALOG_NOTIFY_KINDS.has(sub.kind)) {
    errs.push(`${sp}: "kind" không hợp lệ "${sub.kind}" (chỉ dùng: ${[...VALID_DIALOG_NOTIFY_KINDS].join(", ")})`);
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.duration !== undefined) {
    if (typeof sub.duration !== "number" || sub.duration < 0) {
      errs.push(`${sp}: "duration" phải là số >= 0`);
    }
  }
  if (sub.actions !== undefined) {
    if (!Array.isArray(sub.actions)) {
      errs.push(`${sp}: "actions" phải là array`);
    } else if (sub.actions.length > MAX_DIALOG_ACTIONS) {
      errs.push(`${sp}: "actions" vượt quá ${MAX_DIALOG_ACTIONS} (hiện tại ${sub.actions.length})`);
    } else {
      sub.actions.forEach((a, i) => validateDialogActionButton(a, `${sp}.actions[${i}]`, errs));
    }
  }
}

// ─── alert ───
function validateDialogAlertSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: alert phải là object`);
    return;
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.okLabel !== undefined) {
    if (typeof sub.okLabel !== "string" || sub.okLabel.trim() === "") {
      errs.push(`${sp}: "okLabel" phải là string không rỗng`);
    }
  }
}

// ─── confirm ───
function validateDialogConfirmSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: confirm phải là object`);
    return;
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.okLabel !== undefined) {
    if (typeof sub.okLabel !== "string" || sub.okLabel.trim() === "") {
      errs.push(`${sp}: "okLabel" phải là string không rỗng`);
    }
  }
  if (sub.cancelLabel !== undefined) {
    if (typeof sub.cancelLabel !== "string" || sub.cancelLabel.trim() === "") {
      errs.push(`${sp}: "cancelLabel" phải là string không rỗng`);
    }
  }
  if (sub.okKind !== undefined && !VALID_DIALOG_OK_KINDS.has(sub.okKind)) {
    errs.push(`${sp}: "okKind" không hợp lệ "${sub.okKind}" (chỉ dùng: ${[...VALID_DIALOG_OK_KINDS].join(", ")})`);
  }
  if (sub.cancelKind !== undefined && sub.cancelKind !== "cancel") {
    errs.push(`${sp}: "cancelKind" phải là "cancel"`);
  }
}

// ─── prompt ───
function validateDialogPromptSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: prompt phải là object`);
    return;
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.placeholder !== undefined && typeof sub.placeholder !== "string") {
    errs.push(`${sp}: "placeholder" phải là string`);
  }
  if (sub.initialValue !== undefined && typeof sub.initialValue !== "string") {
    errs.push(`${sp}: "initialValue" phải là string`);
  }
  if (sub.password !== undefined && typeof sub.password !== "boolean") {
    errs.push(`${sp}: "password" phải là boolean`);
  }
  if (sub.okLabel !== undefined) {
    if (typeof sub.okLabel !== "string" || sub.okLabel.trim() === "") {
      errs.push(`${sp}: "okLabel" phải là string không rỗng`);
    }
  }
  if (sub.cancelLabel !== undefined) {
    if (typeof sub.cancelLabel !== "string" || sub.cancelLabel.trim() === "") {
      errs.push(`${sp}: "cancelLabel" phải là string không rỗng`);
    }
  }
}

// ─── custom ───
function validateDialogCustomSub(sub, sp, errs) {
  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    errs.push(`${sp}: custom phải là object`);
    return;
  }
  if (sub.title !== undefined && typeof sub.title !== "string") {
    errs.push(`${sp}: "title" phải là string`);
  }
  if (sub.message !== undefined && typeof sub.message !== "string") {
    errs.push(`${sp}: "message" phải là string`);
  }
  if (sub.icon !== undefined && typeof sub.icon !== "string") {
    errs.push(`${sp}: "icon" phải là string`);
  }
  if (sub.closeOnEsc !== undefined && typeof sub.closeOnEsc !== "boolean") {
    errs.push(`${sp}: "closeOnEsc" phải là boolean`);
  }

  // Buttons
  if (!Array.isArray(sub.buttons)) {
    errs.push(`${sp}: "buttons" phải là array`);
  } else if (sub.buttons.length < MIN_DIALOG_BUTTONS) {
    errs.push(`${sp}: "buttons" cần ít nhất ${MIN_DIALOG_BUTTONS} nút`);
  } else if (sub.buttons.length > MAX_DIALOG_BUTTONS) {
    errs.push(`${sp}: "buttons" vượt quá ${MAX_DIALOG_BUTTONS} nút (hiện tại ${sub.buttons.length})`);
  } else {
    sub.buttons.forEach((btn, i) => validateDialogButtonSub(btn, `${sp}.buttons[${i}]`, errs));
    // Check unique IDs
    const ids = new Set();
    sub.buttons.forEach((btn, i) => {
      if (!btn || typeof btn.id !== "string" || !btn.id) return;
      if (ids.has(btn.id)) {
        errs.push(`${sp}.buttons[${i}]: "id" trùng "${btn.id}"`);
      }
      ids.add(btn.id);
    });
  }

  // Input (optional)
  if (sub.input !== undefined) {
    validateDialogInputSub(sub.input, `${sp}.input`, errs);
  }
}

// ─── MAIN dialog ───
export function validateDialogStep(s, p, errs) {
  if (!isDialogNestedShape(s)) {
    // Legacy flat — chỉ check mode cơ bản
    if (s.mode !== undefined && !VALID_DIALOG_MODES.has(s.mode)) {
      errs.push(`${p} (dialog/legacy): "mode" không hợp lệ "${s.mode}"`);
    }
    return;
  }

  validateDialogSharedFields(s, p, errs);

  // Require sub-object cho mode hiện tại
  const mode = s.mode;
  if (mode && VALID_DIALOG_MODES.has(mode)) {
    const sub = s[mode];
    if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
      errs.push(`${p} (dialog): mode="${mode}" cần sub-object "${mode}"`);
    }
  }

  // ⭐ v3.19.1 — chỉ validate sub-object của mode đang active
  if (mode === "notify" && s.notify !== undefined)   validateDialogNotifySub(s.notify, `${p}.notify`, errs);
  if (mode === "alert" && s.alert !== undefined)     validateDialogAlertSub(s.alert, `${p}.alert`, errs);
  if (mode === "confirm" && s.confirm !== undefined) validateDialogConfirmSub(s.confirm, `${p}.confirm`, errs);
  if (mode === "prompt" && s.prompt !== undefined)   validateDialogPromptSub(s.prompt, `${p}.prompt`, errs);
  if (mode === "custom" && s.custom !== undefined)   validateDialogCustomSub(s.custom, `${p}.custom`, errs);
}
