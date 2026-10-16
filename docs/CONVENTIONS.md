# PenAutoWeb — Quy ước code

  ## 1. Nested structure
    · Mode-specific fields → params.<modeName>
    · Shared fields (≥ 3 mode dùng chung) → top-level
    · Đổi mode → KHÔNG copy giá trị giữa sub-object
    · Ngưỡng nested: 3 field shared → BẮT BUỘC nested

  ## 2. Migration
    · isXxxNested(params) → bool
    · migrateXxxFlatToNested(step) → nested step (idempotent)
    · decompileXxxNested(migrated) → block cho Designer
    · VM auto-wrap flat in-memory (không persist)

  ## 3. Đặt tên
    Panel file       : <type>.js (VD: click.js)
    CSS prefix panel : .<3-4 chars>- (VD: .clk-, .nav-, .slp-)
    Constants        : UPPERCASE_SNAKE (VD: NAVIGATE_MODES)
    Defaults         : UPPER_SNAKE_DEFAULTS
    Migration helper : isXxxNested / migrateXxxFlatToNested
    Decompile        : decompileXxxNested

  ## 4. Error codes (errors.js)
    E_TIMEOUT · E_SELECTOR · E_NAV · E_DATA · E_NET
    E_USER · E_INTERNAL · E_ABORTED

  ## 5. Container path
    Body chính   : do[]
    Finally      : finally[]
    Catch đơn    : catch.do[]
    MultiCatch   : multiCatch.catchers[i].do[]
    On Retry     : onRetry[]
    If branches  : branches[i].do[] + default[]

  ## 6. Signal
    BreakSignal · ContinueSignal · ReturnSignal(value)
    → VM bắt qua isSignal() để phân biệt với error.

  ## 7. Adapter routing (WebRouter)
    · opt.trusted === true HOẶC opt.force === "cdp" → CDP
    · opt.mode đặc biệt (screenshot non-viewport) → CDP bắt buộc
    · Mặc định                                    → DOM
    · Fallback DOM khi CDP disabled