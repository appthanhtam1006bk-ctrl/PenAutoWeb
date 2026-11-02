// ============================================================
// PenAutoWeb — Test: Recorder Convert (core)
// v3.101.0
//   fingerprintToSelector · cssEscape · eventsToSteps
// ============================================================
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  cssEscape,
  fingerprintToSelector,
  eventsToSteps,
  REC_ERR
} from "../src/core/recorder/convert.js";
import { validateScenario } from "../src/core/ir/schema.js";
import { LIMITS } from "../src/shared/constants.js";

const fp = (over = {}) => ({
  id: "", ariaLabel: "", text: "", tag: "BUTTON", inputType: "", cssPath: "",
  ...over
});

const clickEv = (over = {}) => ({ kind: "click", fp: fp({ id: "btnGo" }), ts: 1, ...over });

describe("recorder · cssEscape", () => {
  it("giữ nguyên ident an toàn", () => {
    assert.equal(cssEscape("btnGo"), "btnGo");
    assert.equal(cssEscape("a-b_c9"), "a-b_c9");
  });
  it("escape digit đứng đầu → hex + space", () => {
    assert.equal(cssEscape("1abc"), "\\31 abc");
  });
  it("escape digit sau dấu '-' đầu", () => {
    assert.equal(cssEscape("-1x"), "-\\31 x");
  });
  it("null → U+FFFD", () => {
    assert.equal(cssEscape("a\u0000b"), "a\uFFFDb");
  });
});

describe("recorder · fingerprintToSelector", () => {
  it("id hợp lệ → #id", () => {
    assert.equal(fingerprintToSelector(fp({ id: "btnGo" })), "#btnGo");
  });
  it("id bắt đầu số → bỏ qua (CSS ident không hợp lệ)", () => {
    assert.equal(fingerprintToSelector(fp({ id: "1btn", ariaLabel: "Go" })), "aria=Go");
  });
  it("aria-label → aria=", () => {
    assert.equal(fingerprintToSelector(fp({ ariaLabel: "Đăng nhập" })), "aria=Đăng nhập");
  });
  it("text → text= (không cho input/textarea/select)", () => {
    assert.equal(fingerprintToSelector(fp({ text: "Mua ngay" })), "text=Mua ngay");
    assert.equal(
      fingerprintToSelector(fp({ text: "abc", tag: "INPUT", cssPath: "input.x" })),
      "input.x"
    );
  });
  it("cssPath fallback khi không có gì khác", () => {
    assert.equal(fingerprintToSelector(fp({ cssPath: "div.a > button.b" })), "div.a > button.b");
  });
  it("fp rỗng/null → null", () => {
    assert.equal(fingerprintToSelector(null), null);
    assert.equal(fingerprintToSelector(fp()), null);
  });
});

describe("recorder · eventsToSteps", () => {
  it("click → click simple", () => {
    const { steps, skipped } = eventsToSteps([clickEv()]);
    assert.equal(skipped, 0);
    assert.deepEqual(steps, [
      { type: "click", mode: "simple", simple: { selector: "#btnGo" } }
    ]);
  });
  it("clickCount=2 → double click", () => {
    const { steps } = eventsToSteps([clickEv({ extra: { clickCount: 2 } })]);
    assert.equal(steps[0].simple.clickCount, 2);
  });
  it("contextmenu → button right", () => {
    const { steps } = eventsToSteps([clickEv({ extra: { button: "right" } })]);
    assert.equal(steps[0].simple.button, "right");
  });
  it("input → input text + pressEnter", () => {
    const { steps } = eventsToSteps([
      { kind: "input", fp: fp({ cssPath: "input#u" }), value: "admin", extra: {} },
      { kind: "input", fp: fp({ cssPath: "input#p" }), value: "pass", extra: { pressEnter: true } }
    ]);
    assert.deepEqual(steps[0], {
      type: "input", mode: "text",
      text: { selector: "input#u", value: "admin" }
    });
    assert.deepEqual(steps[1], {
      type: "input", mode: "text",
      text: { selector: "input#p", value: "pass" }, pressEnter: true
    });
  });
  it("input liên tiếp cùng selector → gộp giữ giá trị cuối + gộp pressEnter", () => {
    const { steps } = eventsToSteps([
      { kind: "input", fp: fp({ id: "u" }), value: "ad", extra: {} },
      { kind: "input", fp: fp({ id: "u" }), value: "admin", extra: { pressEnter: true } }
    ]);
    assert.equal(steps.length, 1);
    assert.equal(steps[0].text.value, "admin");
    assert.equal(steps[0].pressEnter, true);
  });
  it("change (select) → select label", () => {
    const { steps } = eventsToSteps([
      { kind: "change", fp: fp({ id: "city" }), value: "Hà Nội", extra: {} }
    ]);
    assert.deepEqual(steps[0], {
      type: "select", mode: "label",
      label: { selector: "#city", label: "Hà Nội" }
    });
  });
  it("check/uncheck → check simple", () => {
    const { steps } = eventsToSteps([
      { kind: "check", fp: fp({ id: "agree" }), extra: { action: "check" } },
      { kind: "check", fp: fp({ id: "spam" }), extra: { action: "uncheck" } }
    ]);
    assert.equal(steps[0].simple.action, "check");
    assert.equal(steps[1].simple.action, "uncheck");
  });
  it("navigate → navigate simple (chỉ http/https)", () => {
    const { steps } = eventsToSteps([
      { kind: "navigate", url: "https://a.com/x", fp: null, ts: 1 }
    ]);
    assert.deepEqual(steps[0], {
      type: "navigate", mode: "simple",
      simple: { url: "https://a.com/x", waitUntil: "load" }
    });
    const { steps: bad } = eventsToSteps([
      { kind: "navigate", url: "chrome://settings", fp: null, ts: 1 }
    ]);
    assert.equal(bad.length, 0);
  });
  it("navigate trùng URL liên tiếp → giữ 1 + skipped", () => {
    const { steps, skipped } = eventsToSteps([
      { kind: "navigate", url: "https://a.com", fp: null, ts: 1 },
      { kind: "navigate", url: "https://a.com", fp: null, ts: 2 }
    ]);
    assert.equal(steps.length, 1);
    assert.equal(skipped, 1);
  });
  it("event không nhận diện → skipped", () => {
    const { steps, skipped } = eventsToSteps([
      { kind: "submit", fp: null, ts: 1 },
      { kind: "keydown", fp: null, ts: 2 },
      clickEv()
    ]);
    assert.equal(steps.length, 1);
    assert.equal(skipped, 2);
  });
  it("selector null (không build được) → skipped", () => {
    const { steps, skipped } = eventsToSteps([{ kind: "click", fp: fp(), ts: 1 }]);
    assert.equal(steps.length, 0);
    assert.equal(skipped, 1);
  });
  it("events không phải array → rỗng", () => {
    assert.deepEqual(eventsToSteps(null), { steps: [], skipped: 0 });
  });
  it("vượt cap → REC_ERR.TOO_MANY", () => {
    const evs = new Array(LIMITS.REC_MAX_EVENTS + 1).fill(0).map((_, i) =>
      clickEv({ fp: fp({ id: "b" + i }) })
    );
    assert.throws(() => eventsToSteps(evs), (e) => e.code === REC_ERR.TOO_MANY);
  });
  it("đầu ra luôn schema-valid", () => {
    const { steps } = eventsToSteps([
      clickEv(),
      { kind: "input", fp: fp({ id: "u" }), value: "x", extra: {} },
      { kind: "change", fp: fp({ id: "c" }), value: "A", extra: {} },
      { kind: "check", fp: fp({ id: "k" }), extra: { action: "check" } },
      { kind: "navigate", url: "https://a.com", fp: null, ts: 1 }
    ]);
    assert.equal(validateScenario({ id: "rec.test", steps }).length, 0);
  });
});
