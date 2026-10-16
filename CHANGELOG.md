================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.30.2) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.31.0] — Khôi phục index `a[i]` + bộ test tổng lực control-flow/exception/Sheet
================================================================================

FIX · evaluator — index `a[i]` (hỏng từ trước, bug thật)
  · Tokenizer/parser thêm **postfix index** `a[i]`, `a[i][j]` và **`.prop`/
    `.method()` sau index** (`rows[0].length`). Eval null-safe (ngoài biên →
    undefined).
  · Khôi phục tính năng người dùng "Phần tử mảng [i]"
    (`set/mode=from source.kind=array_index`) — trước đây sinh biểu thức
    `{{ items[i] }}` nhưng evaluator không parse được ⇒ luôn lỗi parse.
  · BACKWARD-COMPAT: trước đây `x[i]` là lỗi cú pháp ⇒ không biểu thức hợp lệ
    nào bị ảnh hưởng.

TEST · tests/vm.control.test.mjs (+65) + tests/evaluator.test.mjs (+4)
  · CHẠY scenario thật qua VM (adapters rỗng) — không chỉ đọc text:
    If (nhánh/default/lồng 3 tầng) · ForEach (array/object/range/times/filter/
    limit/reverse + lồng 40×25=1000 vòng) · While (condition/doWhile/until +
    lồng + maxIter guard) · Break/Continue (simple/conditional + lồng: break
    vòng trong không thoát vòng ngoài + break ngoài vòng = lỗi) · Call
    (simple/output/chain/parallel + lồng 3 tầng + ĐỆ QUY giai thừa) · Return
    (value/object/conditional + thoát lồng) · Throw + Try/Catch (simple/
    multiCatch/withFinally/retryCatch + finally + lồng) · Retry (fixed/
    exponential/custom/until + retryIf + onRetry).
  · Biến đa tầng + toán: set value/expression/multi/from (json_path/array_index/
    array_length) · object đa tầng · math basic/expression/function/compare ·
    vòng lặp lồng ghi/đọc biến.
  · Bảng tính: GHI lẻ (cell) + nhóm (object map, writeRange) + appendRow +
    dryRun + strictWrite; ĐỌC lẻ (cell, nhiều addr) + nhóm (row/col/range/
    dataRows/all); TÍCH HỢP (ghi 200 ô rồi đọc lại; đọc nhóm → forEach tính
    tổng/max → ghi nhóm → đọc lại; mix while→forEach→if→try→retry→ghi cell).

COVERAGE (line): vm.js 17.8 → 51.8 · evaluator 80.7 → 87.8 · addr 28 → 96 ·
  lookup 30 → 54 · workbook 38 → 53 · scope 34 → 56; tổng functions 15.9 → 21.9.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 417/417 test.

================================================================================
[3.30.3] — Dọn dead-code (đã xác minh) + tài liệu nợ kỹ thuật
================================================================================

CLEANUP · xoá 10 leftover chết (đã kiểm tra không dùng, không đổi hành vi)
  · core/vm/vm.js: `deepClone` · content/actions.js: `batchIsVisible`,
    `isCE` ×2, `dlgEsc` · adapters/chrome/CDPWeb.js: `buildScrollIntoViewExpr`,
    `parseModifiers` · ui/designer.log.js `LOG_RENDER_BATCH_MS` ·
    ui/panels/input.js `getSeqObj` · ui/panels/try.js `NUMERIC` ·
    ui/panels/if.js `tipMap`.
  · Warning: 198 → 188. Gate vẫn 0 error.

DOCS · docs/TECH_DEBT.md (mới) — tổng hợp nợ kỹ thuật.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error (188 warning) ·
  348/348 test.

================================================================================
[3.30.2] — Dọn 1324 import thừa (autofix) + siết gate import
================================================================================

CLEANUP · import thừa di truyền từ `sheet.js` gốc
  · Thêm `eslint-plugin-unused-imports`; rule `unused-imports/no-unused-imports`
    = **error** (autofixable).
  · `eslint . --fix` xoá **1324 import thừa** (~40 file) → warning 1522 → 198.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 348/348 test.
BACKWARD COMPAT: chỉ xoá import không dùng.

================================================================================
END OF CHANGELOG
================================================================================
