#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: version
// Quản lý phiên bản từ MỘT điểm nhập → đồng bộ 6 nơi (chống sửa tay).
//   node tools/version.mjs                 → in phiên bản hiện tại
//   node tools/version.mjs check           → kiểm tra đồng bộ (exit 1 nếu lệch)
//   node tools/version.mjs set x.y.z       → đặt phiên bản cụ thể
//   node tools/version.mjs bump major|minor|patch
//
// Nguồn sự thật: manifest.json (Chrome bắt buộc literal).
// Đồng bộ: manifest · package (+lock) · constants.VERSION · namespace.version ·
//          README "Phiên bản:" · CHANGELOG "[x.y.z]".
// ============================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const P = (...p) => join(ROOT, ...p);

const FILES = {
  manifest: 'manifest.json',
  pkg: 'package.json',
  lock: 'package-lock.json',
  constants: 'src/shared/constants.js',
  namespace: 'src/content/namespace.js',
  readme: 'README.md',
  changelog: 'CHANGELOG.md',
};

const SEMVER = /^\d+\.\d+\.\d+$/;

const read = (f) => readFileSync(P(FILES[f]), 'utf8');
const write = (f, s) => writeFileSync(P(FILES[f]), s);

// Đọc phiên bản hiện có tại từng nơi (null nếu không tìm thấy).
function readVersion(key) {
  const t = read(key);
  const patterns = {
    manifest: /"version"\s*:\s*"([^"]+)"/,
    pkg: /"version"\s*:\s*"([^"]+)"/,
    lock: /^\s*"version"\s*:\s*"([^"]+)"/m,
    constants: /export const VERSION\s*=\s*"([^"]+)"/,
    namespace: /version:\s*"([^"]+)"/,
    readme: /Phiên bản:\s*([0-9]+\.[0-9]+\.[0-9]+)/,
  };
  const m = t.match(patterns[key]);
  return m ? m[1] : null;
}

function readChangelogHas(v) {
  return read('changelog').includes(`[${v}]`);
}

function collect() {
  return {
    manifest: readVersion('manifest'),
    pkg: readVersion('pkg'),
    lock: readVersion('lock'),
    constants: readVersion('constants'),
    namespace: readVersion('namespace'),
    readme: readVersion('readme'),
    changelog: null, // xử lý riêng (kiểm tra "có nhắc" hay không)
  };
}

const divider = '='.repeat(80);

function check(verbose = true) {
  const v = collect();
  const target = v.manifest;
  const bad = [];
  for (const key of ['manifest', 'pkg', 'lock', 'constants', 'namespace', 'readme']) {
    if (v[key] !== target) bad.push(`${FILES[key]}: ${v[key]} (≠ ${target})`);
  }
  if (!readChangelogHas(target)) bad.push(`${FILES.changelog}: thiếu [${target}]`);

  if (bad.length === 0) {
    if (verbose) console.log(`[version] OK — tất cả 6 nơi đồng bộ: v${target}.`);
    return 0;
  }
  console.error(`[version] FAIL — lệch phiên bản so với manifest (v${target}):`);
  for (const b of bad) console.error('  · ' + b);
  console.error('  → chạy: node tools/version.mjs set <x.y.z>  (hoặc bump)');
  return 1;
}

// Đảm bảo CHANGELOG có mục [v]; nếu chưa, chèn stub trước mục gần nhất.
function ensureChangelog(v) {
  let t = read('changelog');
  if (t.includes(`[${v}]`)) return;
  const block = `${divider}\r\n[${v}] — (TODO: mô tả thay đổi)\r\n${divider}\r\n\r\n`;
  const m = t.match(/=+\r?\n\[/);
  if (m) {
    const at = m.index;
    t = t.slice(0, at) + block + t.slice(at);
  } else {
    t += `\r\n${block}`;
  }
  write('changelog', t);
}

function setVersion(next) {
  if (!SEMVER.test(next)) {
    console.error(`[version] FAIL — "${next}" không phải semver x.y.z.`);
    return 1;
  }
  const old = readVersion('manifest');
  if (old === next) {
    console.log(`[version] không đổi — đã là v${next}.`);
  }

  // manifest + package (top-level "version" — lần khớp đầu tiên)
  write('manifest', read('manifest').replace(/"version"\s*:\s*"[^"]+"/, `"version": "${next}"`));
  write('pkg', read('pkg').replace(/"version"\s*:\s*"[^"]+"/, `"version": "${next}"`));
  write('lock', read('lock')
    .replace(/^(\s*"version"\s*:\s*")[^"]+(")/m, `$1${next}$2`)
    .replace(/(\n\s*"":\s*\{\r?\n\s*"name":\s*"[^"]*",\r?\n\s*"version":\s*")[^"]+(")/,
      `$1${next}$2`));
  // constants + namespace (literal cũ, tránh đụng các version khác)
  write('constants', read('constants').replace(/(export const VERSION\s*=\s*")[^"]+(")/, `$1${next}$2`));
  write('namespace', read('namespace').replace(`version: "${old}"`, `version: "${next}"`));
  // README "Phiên bản:"
  write('readme', read('readme').replace(/Phiên bản:\s*[0-9]+\.[0-9]+\.[0-9]+/, `Phiên bản: ${next}`));
  // CHANGELOG — đảm bảo có mục
  ensureChangelog(next);

  const rc = check(false);
  if (rc === 0) {
    console.log(`[version] OK — đặt v${next} (${old} → ${next}) ở 6 nơi.`);
    if (!readChangelogHas(old) || old !== next) {
      console.log('  · Nhớ cập nhật NỘI DUNG mục CHANGELOG + README (giữ 3 phiên bản gần nhất).');
    }
    return 0;
  }
  return rc;
}

function bump(kind) {
  const cur = readVersion('manifest');
  const [a, b, c] = cur.split('.').map(Number);
  let next;
  if (kind === 'major') next = `${a + 1}.0.0`;
  else if (kind === 'minor') next = `${a}.${b + 1}.0`;
  else if (kind === 'patch') next = `${a}.${b}.${c + 1}`;
  else {
    console.error('[version] FAIL — bump cần: major | minor | patch');
    return 1;
  }
  return setVersion(next);
}

// ---- CLI ----
const [cmd, arg] = process.argv.slice(2);
let rc = 0;
if (!cmd) {
  console.log(readVersion('manifest'));
} else if (cmd === 'check') {
  rc = check(true);
} else if (cmd === 'set') {
  rc = setVersion(arg || '');
} else if (cmd === 'bump') {
  rc = bump(arg);
} else {
  console.error('[version] lệnh không hợp lệ. Dùng: (không) | check | set x.y.z | bump major|minor|patch');
  rc = 1;
}
process.exit(rc);
