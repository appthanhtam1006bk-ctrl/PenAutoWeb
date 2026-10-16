================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.31.5) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.32.2] — Ratchet typecheck (gate) + mở rộng quét "NaN"
================================================================================

TOOL · tools/check-types.mjs — RATCHET type-check
  · Chạy `tsc --noEmit`, chặn nếu số lỗi type **TĂNG** quá baseline
    (`tools/typecheck-baseline.json`, hiện 800). Không cần sửa hết ~800 JSDoc
    ngay — chỉ ngăn lỗi MỚI.
  · SKIP (exit 0) nếu chưa `npm install`; `--update` để cập nhật baseline.
  · Nối vào `npm run typecheck`, `npm run verify` và CI (thay bước
    `continue-on-error` trước đây bằng gate thật).

TEST · mở rộng quét bug template (NaN)
  · panels.interaction: thêm test quét **tab Biến + Thông tin** không có "NaN"
    trong DOM (bổ sung cho lưới type × mode đã có).

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · check-types OK
(800 = baseline) · 786/786 test.

================================================================================
[3.32.1] — Sửa template literal vỡ (panel Multi-Catch) + nối dây validators
================================================================================

FIX · try.js — renderMultiCatchMode vỡ template → panel hiển thị "NaN"
  · Backtick chưa escape trong hint (`` Wildcard `*` ``) làm template literal
    cắt sớm ⇒ hàm trả NaN. Sửa → `<code>*</code>`.
WIRE · `KNOWN_CODES` → render `<datalist>` cho matchCode ·
  `DIALOG_BUTTON_KINDS_VALID` → chuẩn hoá kind nút dialog custom.
REMOVE · `hasValidAs` (screenshot.js) — trùng `IDENTIFIER_RE`.
TEST +3 · check-all PASS · eslint 0 error · 785/785 test.

================================================================================
[3.32.0] — Nối dây bindSettingsSync (Designer đồng bộ settings real-time)
================================================================================

FEATURE · gọi `bindSettingsSync()` trong `init()` → Designer nhận thay đổi
  `paw:settings` (logCap/autoScroll) real-time qua `chrome.storage.onChanged`.
TEST +5 · check-all PASS · eslint 0 error · 782/782 test.

================================================================================
END OF CHANGELOG
================================================================================
