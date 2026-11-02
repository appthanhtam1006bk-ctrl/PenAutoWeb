// ============================================================
// PenAutoWeb — tool: check-coverage
// Ratchet gate cho độ phủ test: chạy toàn bộ test với
// --experimental-test-coverage, parse dòng "all files"
// (line% / branch% / funcs%), chặn nếu bất kỳ chỉ số nào
// GIẢM quá baseline (tools/coverage-baseline.json).
//   node tools/check-coverage.mjs            # gate (thất bại nếu giảm)
//   node tools/check-coverage.mjs --update   # ghi baseline = giá trị hiện tại
// Zero-dependency: chỉ dùng node built-in. Cần Node 22+ (glob --test).
// ============================================================
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASELINE = path.join(ROOT, "tools", "coverage-baseline.json");
const TOLERANCE = 0.05;

function loadBaseline() {
  try { return JSON.parse(fs.readFileSync(BASELINE, "utf8")); }
  catch { return null; }
}

function runTests() {
  const r = spawnSync(
    process.execPath,
    ["--experimental-test-coverage", "--test", "tests/**/*.test.mjs"],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }
  );
  return r;
}

function parseSummary(stdout) {
  const line = String(stdout).split("\n").find((l) => l.includes("all files"));
  if (!line) return null;
  const nums = line.match(/\d+\.\d+/g);
  if (!nums || nums.length < 3) return null;
  return {
    line:   Number(nums[0]),
    branch: Number(nums[1]),
    funcs:  Number(nums[2]),
  };
}

const UPDATE = process.argv.includes("--update");
const r = runTests();
process.stdout.write(r.stdout || "");
if (r.stderr) process.stderr.write(r.stderr || "");

const cur = parseSummary(r.stdout);
if (!cur) {
  console.error("[check-coverage] FAIL — không parse được dòng 'all files' từ output.");
  process.exit(2);
}
if (r.status !== 0) {
  console.error("[check-coverage] FAIL — test không xanh (exit " + r.status + ").");
  process.exit(1);
}

if (UPDATE) {
  fs.writeFileSync(BASELINE, JSON.stringify({
    line: cur.line, branch: cur.branch, funcs: cur.funcs,
    _note: "Ratchet coverage — % tối thiểu cho line/branch/funcs (chỉ tăng, không giảm). Cập nhật bằng: node tools/check-coverage.mjs --update"
  }, null, 2) + "\n");
  console.log(`[check-coverage] baseline đã ghi: line ${cur.line} · branch ${cur.branch} · funcs ${cur.funcs}`);
  process.exit(0);
}

const base = loadBaseline();
if (!base || typeof base.line !== "number") {
  console.error("[check-coverage] FAIL — thiếu tools/coverage-baseline.json (chạy --update lần đầu).");
  process.exit(2);
}

const down = [];
if (cur.line   < base.line   - TOLERANCE) down.push(`line   ${cur.line} < ${base.line}`);
if (cur.branch < base.branch - TOLERANCE) down.push(`branch ${cur.branch} < ${base.branch}`);
if (cur.funcs  < base.funcs  - TOLERANCE) down.push(`funcs  ${cur.funcs} < ${base.funcs}`);

if (down.length) {
  console.error("[check-coverage] FAIL — độ phủ GIẢM so với baseline:");
  for (const d of down) console.error("  · " + d);
  console.error("  Thêm test hồi quy cho code mới; nếu giảm có lý do → node tools/check-coverage.mjs --update.");
  process.exit(1);
}

console.log(`[check-coverage] OK — line ${cur.line}% · branch ${cur.branch}% · funcs ${cur.funcs}% (baseline ≥ ${base.line}/${base.branch}/${base.funcs}).`);
process.exit(0);
