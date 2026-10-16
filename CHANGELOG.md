================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.31.4) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.32.1] — Sửa template literal vỡ (panel Multi-Catch) + nối dây validators
================================================================================

FIX · try.js — renderMultiCatchMode vỡ template → panel không render
  · Trong template literal của `renderMultiCatchMode`, dòng hint chứa backtick
    chưa escape `` <b>Wildcard `*`:</b> `` → template literal bị cắt sớm, biểu
    thức thành `chuỗi * chuỗi` ⇒ hàm trả về **NaN** ⇒ **panel "Multi-Catch"
    hiển thị ra "NaN"** (bug tồn tại từ trước; test cũ chỉ render mode mặc định
    nên không lộ).
  · Sửa: `` `*` `` → `<code>*</code>`.

WIRE · các validator "chưa nối dây"
  · `KNOWN_CODES` (try.js) → render `<datalist id="try-codes-datalist">` cho
    input `matchCode` (trước đây input có `list="try-codes-datalist"` nhưng
    datalist KHÔNG tồn tại → không có gợi ý).
  · `DIALOG_BUTTON_KINDS_VALID` (vm.js) → chuẩn hoá kind nút dialog custom:
    giá trị lạ (nếu có) → "ok"; nút không có kind giữ neutral (không đổi UI).
  · XOÁ `hasValidAs` (screenshot.js) — trùng với validate `IDENTIFIER_RE` đã có
    ở bind.

TEST · +3
  · panels.interaction: try/multiCatch render đủ datalist + KNOWN_CODES; quét
    **type × mode** phát hiện "NaN" (bắt mọi template literal vỡ tương tự).
  · vm.control: dialog custom chuẩn hoá kind (lạ→ok · thiếu→neutral · hợp lệ giữ).
  · Kết quả: 785/785, eslint 0 error. Quét type×mode: không còn "NaN".

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 785/785 test.

================================================================================
[3.32.0] — Nối dây bindSettingsSync (Designer đồng bộ settings real-time)
================================================================================

FEATURE · Designer nhận thay đổi settings ngay khi đang mở
  · `bindSettingsSync()` đã có nhưng KHÔNG được gọi trong `init()`. Đã gọi
    trong init (cạnh bindStorageSync): lắng nghe `chrome.storage.onChanged`
    cho `paw:settings` → áp logCap + autoScroll + renderLog ngay.
TEST · tests/designer.settings.test.mjs (+5) guard wiring.
XÁC MINH: check-all PASS · eslint 0 error · 782/782 test.

================================================================================
[3.31.5] — Test nốt CDPWeb/ChromeWeb/schema + TƯƠNG TÁC panels
================================================================================

TEST +27: CDPWeb (+9) · ChromeWeb (+8) · schema (+7) · panels.interaction (+3).
COVERAGE: CDPWeb 60→80.6 · ChromeWeb 54→84 · schema 54→58.8. Toàn cục: lines
  65→66.8 · functions 55→56.9.
XÁC MINH: check-all PASS · eslint 0 error · 777/777 test.

================================================================================
END OF CHANGELOG
================================================================================
