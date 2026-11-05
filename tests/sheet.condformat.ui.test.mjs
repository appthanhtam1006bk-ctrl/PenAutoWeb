// ============================================================
// v3.105 — Conditional Formatting (UI): cầu nối vẽ ô + hộp Manage
// Rules + bộ biểu tượng SVG.
//   · conditionalDecorForCell: dataBar / colorScale / iconSet / kiểu cũ
//   · custom rule: DSL "value > n" VÀ công thức Excel neo theo ô gốc
//   · hộp quản lý rule: thêm/sửa/xóa/đổi ưu tiên/Dừng-nếu-đúng
// ============================================================
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { installDom } from './helpers.mjs';
import { CF_ICON_SETS, iconCount } from '../src/core/table/condformat.js';

const here = dirname(fileURLToPath(import.meta.url));
const ui = join(here, '..', 'src', 'ui');
const read = (f) => readFileSync(join(ui, f), 'utf8');

installDom();
if (globalThis.window) {
  globalThis.window.addEventListener = () => {};
  globalThis.window.removeEventListener = () => {};
}

const { state, conditionalDecorForCell, beginCfPass } = await import('../src/ui/sheet.core.js');
const icons = await import('../src/ui/sheet.icons.js');
const cfui = await import('../src/ui/sheet.condformat.js');

// ────────────────────────────────────────────────────────────
// Sổ làm việc tối giản cho phần cầu nối vẽ
// ────────────────────────────────────────────────────────────
function useSheet(sheet) {
  state.workbook = { activeSheet: sheet.name, namedRanges: {}, sheets: [sheet] };
  state.formulaCache = new Map();
  beginCfPass();
  return sheet;
}
const mk = (cells, rules, extra = {}) => ({
  name: 'S1', rows: 12, cols: 8, cells, formats: {}, borders: {},
  conditionalFormats: rules, ...extra
});
const rule = (range, cond, style = {}, e = {}) => ({ id: 'cf-' + range, range, cond, style, ...e });
const select = (r1, c1, r2 = r1, c2 = c1) => {
  state.selection.anchor = { r: r1, c: c1 };
  state.selection.focus = { r: r2, c: c2 };
};

// ============================================================
describe('CF UI — cầu nối vẽ trên ô', () => {
  it('dataBar -> background-image gradient theo tỉ lệ giá trị', () => {
    const s = useSheet(mk({ A1: 0, A2: 5, A3: 10 }, [
      rule('A1:A3', { type: 'dataBar', color: '#638ec6' })
    ]));
    const lo = conditionalDecorForCell(s, 0, 0, 0);
    const mid = conditionalDecorForCell(s, 1, 0, 5);
    const hi = conditionalDecorForCell(s, 2, 0, 10);
    assert.equal(lo.css, '', 'ô nhỏ nhất không có thanh');
    assert.match(mid.css, /background-image:linear-gradient\(to right,/);
    assert.match(mid.css, /0% 50%/);
    assert.match(hi.css, /0% 100%/);
    assert.equal(hi.icon, null);
  });

  it('colorScale -> màu nền nội suy theo vùng', () => {
    const s = useSheet(mk({ A1: 0, A2: 50, A3: 100 }, [
      rule('A1:A3', { type: 'colorScale', stops: [
        { type: 'min', color: '#000000' }, { type: 'max', color: '#ffffff' }
      ] })
    ]));
    assert.match(conditionalDecorForCell(s, 0, 0, 0).css, /background:#000000/);
    assert.match(conditionalDecorForCell(s, 1, 0, 50).css, /background:#808080/);
    assert.match(conditionalDecorForCell(s, 2, 0, 100).css, /background:#ffffff/);
  });

  it('iconSet -> mô tả icon cho render, ẩn số khi showValue=false', () => {
    const s = useSheet(mk({ A1: 0, A2: 50, A3: 100 }, [
      rule('A1:A3', { type: 'iconSet', set: '3Arrows', showValue: false })
    ]));
    const lo = conditionalDecorForCell(s, 0, 0, 0);
    const hi = conditionalDecorForCell(s, 2, 0, 100);
    assert.deepEqual(lo.icon, { set: '3Arrows', idx: 0, count: 3 });
    assert.deepEqual(hi.icon, { set: '3Arrows', idx: 2, count: 3 });
    assert.equal(lo.hideValue, true);
    assert.equal(hi.hideValue, true);
  });

  it('rule kiểu cũ v3.6 (type "cell") vẫn tô màu như trước', () => {
    const s = useSheet(mk({ A1: 9 }, [
      rule('A1:A3', { type: 'cell', op: '>', value: 5 }, { bg: '#ffc7ce', color: '#9c0006', bold: true })
    ]));
    const d = conditionalDecorForCell(s, 0, 0, 9);
    assert.match(d.css, /font-weight:700/);
    assert.match(d.css, /color:#9c0006/);
    assert.match(d.css, /background:#ffc7ce$/);
    assert.equal(conditionalDecorForCell(s, 0, 0, 1).css, '');
  });

  it('rule trùng tính chất: ưu tiên cao nhất thắng (ghi cuối chuỗi inline)', () => {
    const s = useSheet(mk({ A1: 9 }, [
      rule('A1:A3', { type: 'cellIs', op: '>', value: 5 }, { color: '#ff0000', bold: true }),
      rule('A1:A3', { type: 'cellIs', op: '>', value: 1 }, { color: '#0000ff' })
    ]));
    const d = conditionalDecorForCell(s, 0, 0, 9);
    assert.match(d.css, /font-weight:700/);
    assert.ok(d.css.lastIndexOf('#ff0000') > d.css.lastIndexOf('#0000ff'), 'rule đầu thắng thế');
  });

  it('stopIfTrue -> rule bên dưới không được xét nữa', () => {
    const s = useSheet(mk({ A1: 9 }, [
      rule('A1:A3', { type: 'cellIs', op: '>', value: 5 }, { color: '#ff0000' }, { stopIfTrue: true }),
      rule('A1:A3', { type: 'cellIs', op: '>', value: 1 }, { bold: true })
    ]));
    const d = conditionalDecorForCell(s, 0, 0, 9);
    assert.match(d.css, /color:#ff0000/);
    assert.doesNotMatch(d.css, /font-weight/);
  });

  it('custom dạng DSL cũ ({{ value > 3 }}) vẫn chạy', () => {
    const s = useSheet(mk({ A1: 9, A2: 1 }, [
      rule('A1:A2', { type: 'custom', expr: '{{ value > 3 }}' }, { color: '#00ff00' })
    ]));
    assert.match(conditionalDecorForCell(s, 0, 0, 9).css, /color:#00ff00/);
    assert.equal(conditionalDecorForCell(s, 1, 0, 1).css, '');
  });

  it('custom dạng công thức Excel: tham chiếu dịch theo từng ô', () => {
    const s = useSheet(mk({ A1: 1, A2: 2, A3: 3, A4: 4 }, [
      rule('A1:A4', { type: 'custom', expr: '{{ MOD(A1,2)=0 }}' }, { color: '#ff0000' })
    ]));
    assert.equal(conditionalDecorForCell(s, 0, 0, 1).css, '', 'A1 lẻ');
    assert.match(conditionalDecorForCell(s, 1, 0, 2).css, /color:#ff0000/, 'A2 chẵn');
    assert.equal(conditionalDecorForCell(s, 2, 0, 3).css, '', 'A3 lẻ');
    assert.match(conditionalDecorForCell(s, 3, 0, 4).css, /color:#ff0000/, 'A4 chẵn');
  });

  it('custom tuyệt đối ($) giữ nguyên, phần tương đối vẫn dịch', () => {
    const s = useSheet(mk({ A1: 10, A2: 1, A3: 20 }, [
      rule('A1:A3', { type: 'custom', expr: '{{ $A$1>A1 }}' }, { bold: true })
    ]));
    assert.equal(conditionalDecorForCell(s, 0, 0, 10).css, '', '10>10 sai');
    assert.match(conditionalDecorForCell(s, 1, 0, 1).css, /font-weight:700/, '$A$1>A2 -> 10>1 đúng');
    assert.equal(conditionalDecorForCell(s, 2, 0, 20).css, '', '10>20 sai');
  });

  it('ô ngoài phạm vi rule / rule vùng sai cú pháp -> không trang trí', () => {
    const s = useSheet(mk({ A1: 9, C5: 9 }, [
      rule('A1:A2', { type: 'cellIs', op: '>', value: 5 }, { color: '#ff0000' }),
      rule('không-phải-vùng', { type: 'cellIs', op: '>', value: 5 }, { color: '#00ff00' })
    ]));
    assert.equal(conditionalDecorForCell(s, 4, 2, 9).css, '');
    assert.match(conditionalDecorForCell(s, 0, 0, 9).css, /color:#ff0000/);
  });

  it('hổng statistics cũng không làm hỏng lượt vẽ (không ném lỗi)', () => {
    const s = useSheet(mk({ A1: 'x' }, [
      rule('A1:A3', { type: 'dataBar' }),
      rule('A1:A3', { type: 'colorScale', stops: [{ type: 'min', color: '#000000' }] })
    ]));
    assert.equal(conditionalDecorForCell(s, 0, 0, 'x').css, '');
  });

  it('beginCfPass dọn bộ nhớ đệm thống kê giữa hai lần vẽ', () => {
    const s = useSheet(mk({ A1: 1, A2: 2 }, [rule('A1:A3', { type: 'dataBar' })]));
    assert.match(conditionalDecorForCell(s, 1, 0, 2).css, /#638ec6 0% 100%/);
    s.cells.A3 = 100;
    assert.match(conditionalDecorForCell(s, 1, 0, 2).css, /#638ec6 0% 100%/, 'dùng stats cũ trong cùng lượt vẽ');
    beginCfPass();
    assert.match(conditionalDecorForCell(s, 1, 0, 2).css, /#638ec6 0% 1%/, 'stats mới: (2-1)/(100-1)');
  });
});

// ============================================================
describe('CF UI — bộ biểu tượng SVG', () => {
  it('mọi bộ biểu tượng vẽ được cho mọi bậc', () => {
    for (const set of CF_ICON_SETS) {
      const n = iconCount(set);
      for (let i = 0; i < n; i++) {
        const svg = icons.cfIconSvg(set, i);
        assert.match(svg, /^<svg /, `${set} bậc ${i}`);
        assert.match(svg, /<\/svg>$/);
        assert.match(svg, /viewBox=/);
      }
    }
  });

  it('preview một bộ = đúng số icon của bộ đó', () => {
    const html = icons.cfIconSetPreview('5Arrows');
    assert.equal((html.match(/<svg /g) || []).length, 5);
    assert.equal((icons.cfIconSetPreview('3Flags').match(/<svg /g) || []).length, 3);
  });

  it('bậc ngoài khoảng được kẹp, tên bộ lạ vẫn có glyph', () => {
    assert.match(icons.cfIconSvg('3Arrows', 99), /^<svg /);
    assert.match(icons.cfIconSvg('3Arrows', -2), /^<svg /);
    assert.match(icons.cfIconSvg('BoNgauNhien', 0), /^<svg /);
  });

  it('không dùng emoji trong icon CF (quy tắc đơn sắc SVG)', () => {
    const src = read('sheet.icons.js');
    assert.doesNotMatch(src, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
});

// ============================================================
// DOM ghi lại: mỗi lần createElement trả về stub nhớ con, selector và
// handler -> gọi được nút bấm thật sự.
// ============================================================
function recorder() {
  const all = [];
  const made = (tag) => {
    const el = {
      tagName: tag, className: '', innerHTML: '', textContent: '', value: '', checked: false,
      dataset: {}, style: {}, children: [], parent: null, _q: new Map(), _ev: {}, _all: [],
      classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); }, contains(c) { return this._s.has(c); } }
    };
    el.appendChild = (c) => { c.parent = el; el.children.push(c); return c; };
    el.remove = () => { el._removed = true; if (el.parent) el.parent.children = el.parent.children.filter((x) => x !== el); };
    el.addEventListener = (t, f) => { (el._ev[t] ||= []).push(f); };
    el.removeEventListener = () => {};
    el.dispatchEvent = (e) => (el._ev[e.type] || []).forEach((f) => f(e));
    el.querySelector = (sel) => {
      if (sel === '.cfm-row') return el.querySelectorAll(sel)[0] || made(sel);
      if (!el._q.has(sel)) el._q.set(sel, made(sel));
      return el._q.get(sel);
    };
    // Hàng rule lấy từ innerHTML thật (data-id) và nhớ theo id -> lấy lại đúng
    // stub mà paint() đã gắn handler.
    el._rows = new Map();
    el.querySelectorAll = (sel) => {
      if (sel !== '.cfm-row') {
        if (!el._q.has(sel)) el._q.set(sel, made(sel));
        const one = el._q.get(sel);
        el._all = el._all.length ? el._all : [one];
        return el._all;
      }
      const ids = [...String(el.innerHTML).matchAll(/class="cfm-row[^"]*" data-id="([^"]*)"/g)].map((m) => m[1]);
      return ids.map((id) => {
        if (!el._rows.has(id)) { const row = made('div'); row.dataset.id = id; el._rows.set(id, row); }
        return el._rows.get(id);
      });
    };
    el.focus = () => {}; el.blur = () => {}; el.click = () => {}; el.select = () => {};
    el.matches = () => false; el.closest = () => null; el.scrollIntoView = () => {};
    el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
    el.setAttribute = (k, v) => { el[k] = v; };
    el.getAttribute = (k) => (el[k] == null ? null : String(el[k]));
    el.insertAdjacentHTML = (_pos, html) => { el.innerHTML += html; };
    all.push(el);
    return el;
  };
  const body = made('body');
  globalThis.document.body = body;
  globalThis.document.createElement = (t) => made(t);
  globalThis.document.querySelector = () => made('div');
  globalThis.document.querySelectorAll = () => [];
  return { body, all, made };
}

function dialogsOf(rec) {
  return rec.body.children.filter((c) => String(c.className).includes('cfm-dlg'));
}

const rowOf = (dlg, id) => dlg.querySelectorAll('.cfm-row').find((r) => r.dataset.id === id);

describe('CF UI — hộp Quản lý quy tắc', () => {
  it('mở danh sách: tiêu đề, vùng, nút thêm và hàng rule cho từng quy tắc', () => {
    const rec = recorder();
    select(0, 0);
    const s = useSheet(mk({ A1: 1, A2: 5 }, [
      rule('A1:A2', { type: 'cellIs', op: '>', value: 3 }, { color: '#ff0000' }),
      rule('B1:B2', { type: 'dataBar' })
    ]));
    cfui.openConditionalFormatDialog();
    const dlg = dialogsOf(rec).pop();
    assert.ok(dlg, 'có hộp thoại');
    assert.match(dlg.innerHTML, /Quản lý định dạng có điều kiện/);
    assert.match(dlg.innerHTML, /Quy tắc mới/);
    assert.match(dlg.innerHTML, /A1:A2/);
    assert.match(dlg.innerHTML, /&gt; 3/);
    assert.match(dlg.innerHTML, /thanh dữ liệu/);
    assert.equal((dlg.innerHTML.match(/cfm-row/g) || []).length, 2);
    assert.match(s.conditionalFormats[0].range, /A1:A2/);
  });

  it('sheet chỉ đọc (isDoc) -> không mở hộp', () => {
    const rec = recorder();
    useSheet(mk({ A1: 1 }, [], { isDoc: true }));
    const before = dialogsOf(rec).length;
    cfui.openConditionalFormatDialog();
    assert.equal(dialogsOf(rec).length, before);
  });

  it('thêm quy tắc mới từ hộp editor -> đứng đầu danh sách (ưu tiên cao nhất)', () => {
    const rec = recorder();
    const s = useSheet(mk({ A1: 1, A2: 2, A3: 3 }, []));
    cfui.openConditionalFormatDialog();
    const mgr = dialogsOf(rec).pop();
    mgr.querySelector('#cfNew').onclick();
    const editor = dialogsOf(rec).pop();
    assert.notEqual(editor, mgr);
    assert.match(editor.innerHTML, /Loại quy tắc/);
    for (const [v, label] of cfui.KIND_LABELS) assert.match(editor.innerHTML, new RegExp(`value="${v}"`), label);

    const kind = editor.querySelector('#cfKind');
    kind.value = 'top10';
    (kind._ev.change || []).forEach((f) => f({ target: kind }));
    assert.match(editor.querySelector('#cfBody').innerHTML, /cfRank/);

    editor.querySelector('#cfRange').value = 'A1:A3';
    editor.querySelector('#cfDir').value = 'bottom';
    editor.querySelector('#cfRank').value = '3';
    editor.querySelector('#cfPercent').checked = true;
    editor.querySelector('#cfOk').onclick();

    assert.equal(s.conditionalFormats.length, 1);
    assert.deepEqual(s.conditionalFormats[0].cond, { type: 'top10', dir: 'bottom', val: 3, percent: true });
    assert.equal(s.conditionalFormats[0].range, 'A1:A3');
    assert.equal(editor._removed, true, 'đóng hộp sau khi lưu');
  });

  it('vùng không hợp lệ -> báo lỗi, không thêm rule', () => {
    const rec = recorder();
    const s = useSheet(mk({ A1: 1 }, []));
    cfui.openConditionalFormatDialog();
    dialogsOf(rec).pop().querySelector('#cfNew').onclick();
    const editor = dialogsOf(rec).pop();
    editor.querySelector('#cfRange').value = 'không-phải-vùng';
    editor.querySelector('#cfOk').onclick();
    assert.equal(s.conditionalFormats.length, 0);
    assert.equal(editor._removed, undefined);
  });

  it('dataBar: chọn ngưỡng min/max + màu', () => {
    const rec = recorder();
    const s = useSheet(mk({ A1: 1, A2: 8 }, []));
    cfui.openConditionalFormatDialog();
    dialogsOf(rec).pop().querySelector('#cfNew').onclick();
    const editor = dialogsOf(rec).pop();
    const kind = editor.querySelector('#cfKind');
    kind.value = 'dataBar';
    (kind._ev.change || []).forEach((f) => f({ target: kind }));
    editor.querySelector('#cfRange').value = 'A1:A2';
    editor.querySelector('#cfMinT').value = 'num';
    editor.querySelector('#cfMinV').value = '0';
    editor.querySelector('#cfMaxT').value = 'max';
    editor.querySelector('#cfBarColor').value = '#ff0000';
    editor.querySelector('#cfOk').onclick();
    const c = s.conditionalFormats[0].cond;
    assert.equal(c.type, 'dataBar');
    assert.deepEqual(c.min, { type: 'num', val: 0 });
    assert.equal(c.max.type, 'max');
    assert.equal(c.color, '#ff0000');
  });

  it('sửa rule: đổi loại và vùng, giữ id', () => {
    const rec = recorder();
    const s = useSheet(mk({ A1: 1 }, [rule('A1:A1', { type: 'cellIs', op: '>', value: 0 }, { color: '#111111' })]));
    const id = s.conditionalFormats[0].id;
    cfui.openConditionalFormatDialog();
    rowOf(dialogsOf(rec).pop(), id).querySelector('[data-act="edit"]').onclick();
    const editor = dialogsOf(rec).pop();
    editor.querySelector('#cfRange').value = 'B2:B5';
    const kind = editor.querySelector('#cfKind');
    kind.value = 'duplicate';
    (kind._ev.change || []).forEach((f) => f({ target: kind }));
    editor.querySelector('#cfDupMode').value = 'unique';
    editor.querySelector('#cfOk').onclick();
    assert.equal(s.conditionalFormats.length, 1);
    assert.equal(s.conditionalFormats[0].id, id, 'sửa chứ không thêm');
    assert.equal(s.conditionalFormats[0].range, 'B2:B5');
    assert.deepEqual(s.conditionalFormats[0].cond, { type: 'duplicate', mode: 'unique' });
  });

  it('xóa rule khỏi danh sách', () => {
    const rec = recorder();
    const s = useSheet(mk({ A1: 1 }, [
      rule('A1:A2', { type: 'duplicate', mode: 'unique' }, {}),
      rule('B1:B2', { type: 'cellIs', op: '==', value: 1 }, {})
    ]));
    cfui.openConditionalFormatDialog();
    const mgr = dialogsOf(rec).pop();
    assert.equal(mgr.querySelectorAll('.cfm-row').length, 2);
    const gone = s.conditionalFormats[0].id;
    rowOf(mgr, gone).querySelector('[data-act="del"]').onclick();
    assert.deepEqual(s.conditionalFormats.map((f) => f.range), ['B1:B2']);
    assert.equal(rowOf(mgr, gone), undefined, 'danh sách vẽ lại sau khi xóa');
  });

  it('đổi ưu tiên (lên/xuống) và Dừng nếu đúng', () => {
    const rec = recorder();
    const s = useSheet(mk({ A1: 1 }, [
      rule('A1:A2', { type: 'cellIs', op: '>', value: 1 }, {}, { id: 'cf-a' }),
      rule('A1:A2', { type: 'cellIs', op: '>', value: 2 }, {}, { id: 'cf-b' })
    ]));
    cfui.openConditionalFormatDialog();
    const mgr = dialogsOf(rec).pop();
    rowOf(mgr, 'cf-b').querySelector('[data-act="up"]').onclick();
    assert.deepEqual(s.conditionalFormats.map((f) => f.id), ['cf-b', 'cf-a']);

    const stop = rowOf(mgr, 'cf-b').querySelector('[data-act="stop"]');
    stop.checked = true;
    stop.onchange();
    assert.equal(s.conditionalFormats[0].stopIfTrue, true);

    rowOf(mgr, 'cf-b').querySelector('[data-act="down"]').onclick();
    assert.deepEqual(s.conditionalFormats.map((f) => f.id), ['cf-a', 'cf-b']);
  });

  it('danh sách rỗng -> hiện gợi ý, không có hàng rule', () => {
    const rec = recorder();
    useSheet(mk({ A1: 1 }, []));
    cfui.openConditionalFormatDialog();
    const mgr = dialogsOf(rec).pop();
    assert.match(mgr.innerHTML, /Chưa có quy tắc nào/);
  });

  it('tương thích menu cũ: listConditionalFormats mở cùng hộp quản lý', () => {
    const rec = recorder();
    useSheet(mk({ A1: 1 }, [rule('A1:A2', { type: 'dataBar' })]));
    cfui.listConditionalFormats();
    assert.match(dialogsOf(rec).pop().innerHTML, /Quản lý định dạng có điều kiện/);
  });

  it('các nhãn kiểu/toán tử/ngưỡng đều có đủ cho 9 kiểu Excel', () => {
    assert.deepEqual(cfui.KIND_LABELS.map((x) => x[0]),
      ['cellIs', 'contains', 'custom', 'top10', 'average', 'duplicate', 'dataBar', 'colorScale', 'iconSet']);
    const ops = cfui.OP_LABELS.map((x) => x[0]);
    for (const o of ['>', '<', '>=', '<=', '==', '!=', 'between', 'notBetween', 'contains', 'beginsWith', 'endsWith', 'empty', 'notEmpty'])
      assert.ok(ops.includes(o), 'thiếu toán tử ' + o);
    const types = cfui.CFVO_TYPES.map((x) => x[0]);
    for (const t of ['auto', 'min', 'max', 'num', 'percent', 'percentile', 'formula'])
      assert.ok(types.includes(t), 'thiếu ngưỡng ' + t);
  });

  it('currentRangeText: theo vùng đang chọn, lùi về một ô', () => {
    useSheet(mk({ A1: 1 }, []));
    select(0, 0, 2, 3);
    assert.equal(cfui.currentRangeText(), 'A1:D3');
    select(4, 1);
    assert.equal(cfui.currentRangeText(), 'B5');
  });

  it('cfValues đọc cả ô công thức trong vùng', () => {
    const s = useSheet(mk({ A1: 2, A2: '=A1*10' }, []));
    state.formulaCache = new Map();
    const vals = cfui.cfValues(s, { r1: 0, r2: 1, c1: 0, c2: 0 }).map((v) => (typeof v === 'number' ? v : String(v)));
    assert.equal(vals[0], 2);
    assert.ok(Number(vals[1]) === 20 || String(vals[1]).includes('A1'), 'ô công thức được tính hoặc trả thô');
  });
});

// ============================================================
describe('CF UI — dây chuyền render', () => {
  const render = read('sheet.render.js');
  const core = read('sheet.core.js');
  const css = read('sheet.css');

  it('render() mở một lượt CF rồi lấy decor của từng ô', () => {
    assert.match(core, /function beginCfPass\(\) \{ _cfStatsCache = new Map\(\); \}/);
    assert.match(render, /beginCfPass\(\)/);
    assert.match(render, /conditionalDecorForCell\(s, r, c, computed\)/);
    assert.match(render, /import \{[^}]*beginCfPass[^}]*\} from "\.\/sheet\.core\.js"/s);
  });

  it('icon CF chèn trước nội dung, hideValue xoá số', () => {
    assert.match(render, /if \(cfDec\.hideValue\) inner = "";/);
    assert.match(render, /cfIconSvg\(cfDec\.icon\.set, cfDec\.icon\.idx\)/);
    assert.match(render, /class="cf-icon"/);
    assert.match(render, /\$\{styleExtra\};\$\{cfDec\.css\};\$\{borderStyle\}/);
  });

  it('CSS có chỗ cho ngăn xếp rule và danh sách Manage Rules', () => {
    assert.match(css, /\.cell \.cf-icon\s*\{[^}]*display:\s*inline-flex/);
    assert.match(css, /\.cfm-card\s*\{/);
    assert.match(css, /\.cfm-row\s*\{/);
    assert.match(css, /\.cfm-list\s*\{[^}]*overflow:\s*auto/);
    assert.match(css, /\.cfm-bar-prev\s*\{/);
    assert.match(css, /\.cfm-scale-prev\s*\{/);
  });

  it('điểm vào UI trỏ về module mới (không còn ở sheet.cells.js)', () => {
    const cells = read('sheet.cells.js');
    assert.doesNotMatch(cells, /function openConditionalFormatDialog/);
    assert.doesNotMatch(cells, /function listConditionalFormats/);
    for (const f of ['sheet.ribbon.js', 'sheet.keyboard.js', 'sheet.launchers.js', 'sheet.interaction.js'])
      assert.match(read(f), /from "\.\/sheet\.condformat\.js"/, f);
  });
});
