#!/usr/bin/env node
// ============================================================
// PenAutoWeb — tool: screenshots (P9)
// Chụp ảnh các màn hình Sheet IDE bằng Chromium headless (CDP) và
// so sánh pixel với baseline. Zero-dependency (Node 22+ WebSocket).
//   node tools/screenshots.mjs                 # chụp + so sánh
//   node tools/screenshots.mjs --update        # ghi baseline
//   node tools/screenshots.mjs --only=home,help
//   node tools/screenshots.mjs --check         # fail nếu lệch > ngưỡng
// ============================================================
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rm, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SHOT_DIR = join(ROOT, 'screenshots');
const BASE_DIR = join(SHOT_DIR, 'baseline');
const ACT_DIR = join(SHOT_DIR, 'actual');
const DIFF_DIR = join(SHOT_DIR, 'diff');
const VIEWPORT = { width: 1440, height: 900 };
const DIFF_THRESHOLD = 0.005; // 0.5% pixel

const args = process.argv.slice(2);
const UPDATE = args.includes('--update');
const CHECK = args.includes('--check');
const ONLY = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    'C:/Users/Admin/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].filter(Boolean);

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png'
};

const SCENARIOS = [
    { name: 'home', wait: 500 },
    { name: 'backstage', setup: "document.getElementById('btnFileTab').click()", wait: 350 },
    { name: 'help', setup: "document.dispatchEvent(new KeyboardEvent('keydown',{key:'F1',bubbles:true,cancelable:true}))", wait: 350 },
    { name: 'data', setup: "document.querySelector('[data-ribbon-tab=\"data\"]').click()", wait: 300 },
    { name: 'styles', setup: "document.querySelector('[data-ribbon-tab=\"home\"]').click(); document.getElementById('btnCellStyles').click()", wait: 350 },
    { name: 'pagelayout', setup: "document.querySelector('[data-ribbon-tab=\"pagelayout\"]').click(); document.getElementById('btnPLMargins').click()", wait: 350 },
    { name: 'review', setup: "document.querySelector('[data-ribbon-tab=\"review\"]').click(); document.getElementById('btnProtectSheet').click()", wait: 400 },
    { name: 'zoom', setup: "document.querySelector('[data-ribbon-tab=\"view\"]').click(); document.getElementById('btnZoomDialog').click()", wait: 350 },
    { name: 'formulas', setup: "(async () => { const c = await import('./sheet.core.js'); const sp = await import('../core/table/sparse.js'); const w = await import('../core/table/workbook.js'); const s = w.getActiveSheet(c.state.workbook); sp.setCellAt(s.cells, 0, 0, 10); sp.setCellAt(s.cells, 1, 0, '=A1*2'); c.invalidateFormulaCache(); document.querySelector('[data-ribbon-tab=\"formulas\"]').click(); const m = await import('./sheet.formulas.js'); m.toggleShowFormulas(true); })()", wait: 400 },
    { name: 'comments', setup: "(async () => { const c = await import('./sheet.core.js'); const r = await import('./sheet.render.js'); const w = await import('../core/table/workbook.js'); const s = w.getActiveSheet(c.state.workbook); w.setComment(s, 'A1', 'Kiem tra so lieu thang 10', 'An'); w.setComment(s, 'B3', 'Can bo sung them cot', 'Binh'); r.render(); document.querySelector('[data-ribbon-tab=\"review\"]').click(); const m = await import('./sheet.comments.js'); m.toggleCommentsPane(true); })()", wait: 400 },
    { name: 'charts', setup: "(async () => { const c = await import('./sheet.core.js'); const sp = await import('../core/table/sparse.js'); const w = await import('../core/table/workbook.js'); const r = await import('./sheet.render.js'); const ch = await import('./sheet.charts.js'); const s = w.getActiveSheet(c.state.workbook); const data = [['Thang','Doanh thu'],['T1',12],['T2',19],['T3',9],['T4',24]]; data.forEach((row, ri) => row.forEach((v, ci) => sp.setCellAt(s.cells, ri, ci, v))); c.invalidateFormulaCache(); c.state.selection.anchor = { r: 0, c: 0 }; c.state.selection.focus = { r: 4, c: 1 }; r.render(); ch.insertChart('column'); document.querySelector('[data-ribbon-tab=\"insert\"]').click(); })()", wait: 450 },
    { name: 'chartgallery', setup: "document.querySelector('[data-ribbon-tab=\"insert\"]').click(); document.getElementById('btnInsertChart').click()", wait: 350 },
    { name: 'picture', setup: "(async () => { const c = await import('./sheet.core.js'); const w = await import('../core/table/workbook.js'); const r = await import('./sheet.render.js'); const s = w.getActiveSheet(c.state.workbook); const cv = document.createElement('canvas'); cv.width = 240; cv.height = 140; const g = cv.getContext('2d'); g.fillStyle = '#107c41'; g.fillRect(0, 0, 240, 140); g.fillStyle = '#ffffff'; g.font = 'bold 22px Segoe UI'; g.fillText('PenAutoWeb', 28, 66); g.font = '13px Segoe UI'; g.fillText('Sheet IDE', 28, 92); const src = cv.toDataURL('image/png'); s.pictures = [{ id: 'picture-demo', src: src, name: 'demo.png', anchor: 'C2', w: 240, h: 140 }]; c.state.selection.anchor = { r: 0, c: 3 }; c.state.selection.focus = { r: 0, c: 3 }; r.render(); document.querySelector('[data-ribbon-tab=\"insert\"]').click(); })()", wait: 450 },
    { name: 'link', setup: "(async () => { const c = await import('./sheet.core.js'); const sp = await import('../core/table/sparse.js'); const w = await import('../core/table/workbook.js'); const r = await import('./sheet.render.js'); const h = await import('./sheet.hyperlink.js'); const s = w.getActiveSheet(c.state.workbook); sp.setCellAt(s.cells, 0, 0, 'Trang chu'); sp.setCellAt(s.cells, 1, 1, 'PenAutoWeb'); s.links = { A1: { url: 'https://example.com', text: 'Trang chu' }, B2: { url: 'https://penautoweb.dev', text: 'PenAutoWeb' } }; c.state.selection.anchor = { r: 1, c: 1 }; c.state.selection.focus = { r: 1, c: 1 }; r.render(); document.querySelector('[data-ribbon-tab=\"insert\"]').click(); h.openLinkDialog(); })()", wait: 450 },
    { name: 'wbstat', setup: "(async () => { const c = await import('./sheet.core.js'); const sp = await import('../core/table/sparse.js'); const w = await import('../core/table/workbook.js'); const r = await import('./sheet.render.js'); const st = await import('./sheet.stats.js'); const s = w.getActiveSheet(c.state.workbook); sp.setCellAt(s.cells, 0, 0, 1); sp.setCellAt(s.cells, 0, 1, 2); sp.setCellAt(s.cells, 0, 2, '=A1+B1'); s.comments = { A1: { text: 'So lieu', author: 'An' } }; s.links = { A1: { url: 'https://example.com', text: '1' } }; s.mergeCells = ['D1:E1']; r.render(); document.querySelector('[data-ribbon-tab=\"review\"]').click(); st.openWorkbookStats(); })()", wait: 450 },
    { name: 'font', setup: "(async () => { const c = await import('./sheet.core.js'); const sp = await import('../core/table/sparse.js'); const w = await import('../core/table/workbook.js'); const r = await import('./sheet.render.js'); const d = await import('./sheet.datatools.js'); const s = w.getActiveSheet(c.state.workbook); sp.setCellAt(s.cells, 0, 0, 'Times New Roman 20'); sp.setCellAt(s.cells, 1, 0, 'Arial 14'); sp.setCellAt(s.cells, 2, 0, 'Calibri 11'); c.state.selection.anchor = { r: 0, c: 0 }; c.state.selection.focus = { r: 0, c: 0 }; d.applyFormat({ font: 'Times New Roman', size: 20, bold: true }); c.state.selection.anchor = { r: 1, c: 0 }; c.state.selection.focus = { r: 1, c: 0 }; d.applyFormat({ font: 'Arial', size: 14 }); c.state.selection.anchor = { r: 0, c: 0 }; c.state.selection.focus = { r: 0, c: 0 }; r.render(); document.querySelector('[data-ribbon-tab=\"home\"]').click(); })()", wait: 450 },
    { name: 'condformat', setup: "(async () => { const c = await import('./sheet.core.js'); const sp = await import('../core/table/sparse.js'); const w = await import('../core/table/workbook.js'); const r = await import('./sheet.render.js'); const s = w.getActiveSheet(c.state.workbook); const rows = [['Ten','Lech','Doanh thu','Xep hang','Xu huong'],['An',-5,10,100,1],['Binh',3,25,200,2],['Chi',7,40,300,3],['Dung',12,60,400,4],['Em',20,90,500,5]]; rows.forEach((row, ri) => row.forEach((v, ci) => sp.setCellAt(s.cells, ri, ci, v))); s.conditionalFormats = []; w.addConditionalFormat(s, { range: 'B2:B6', cond: { type: 'cellIs', op: '<', value: 0 }, style: { color: '#9c0006', bold: true } }); w.addConditionalFormat(s, { range: 'C2:C6', cond: { type: 'dataBar', color: '#638ec6' }, style: {} }); w.addConditionalFormat(s, { range: 'D2:D6', cond: { type: 'colorScale', stops: [{ type: 'min', color: '#f8696b' }, { type: 'max', color: '#63be7b' }] }, style: {} }); w.addConditionalFormat(s, { range: 'E2:E6', cond: { type: 'iconSet', set: '3Arrows', showValue: true }, style: {} }); c.invalidateFormulaCache(); c.state.selection.anchor = { r: 0, c: 0 }; c.state.selection.focus = { r: 5, c: 4 }; r.render(); document.querySelector('[data-ribbon-tab=\"home\"]').click(); })()", wait: 500 },
    { name: 'filter', setup: "(async () => { const c = await import('./sheet.core.js'); const sp = await import('../core/table/sparse.js'); const w = await import('../core/table/workbook.js'); const r = await import('./sheet.render.js'); const f = await import('./sheet.filtersort.js'); const s = w.getActiveSheet(c.state.workbook); const data = [['Ten','Vung','So'],['An','Bac',10],['Binh','Nam',20],['Chi','Bac',30],['Dung','Nam',40]]; data.forEach((row, ri) => row.forEach((v, ci) => sp.setCellAt(s.cells, ri, ci, v))); c.state.selection.anchor = { r: 0, c: 0 }; c.state.selection.focus = { r: 0, c: 4 }; document.getElementById('btnFilter').click(); s.filters = { 1: { values: ['Bac'] } }; r.render(); document.querySelector('[data-ribbon-tab=\"data\"]').click(); const btn = document.querySelector('.autofilter-btn[data-filter-col=\"1\"]'); if (btn) { const rect = btn.getBoundingClientRect(); f.openFilterDropdown(1, rect.left, rect.bottom + 2); } })()", wait: 500 },
    { name: 'table', setup: "(async () => { const c = await import('./sheet.core.js'); const sp = await import('../core/table/sparse.js'); const w = await import('../core/table/workbook.js'); const tb = await import('../core/table/tables.js'); const r = await import('./sheet.render.js'); const s = w.getActiveSheet(c.state.workbook); const rows = [['Ten','Vung','Doanh thu'],['An','Bac',120],['Binh','Nam',95],['Chi','Bac',140],['Dung','Nam',80]]; rows.forEach((row, ri) => row.forEach((v, ci) => sp.setCellAt(s.cells, ri, ci, v))); const t = tb.createTable(c.state.workbook, s.name, { ref: 'A1:C6', hasHeader: true, totalsRowCount: 1 }); t.columns[2].fn = 'sum'; sp.setCellAt(s.cells, 5, 0, 'Total'); sp.setCellAt(s.cells, 5, 2, '=SUBTOTAL(9,Table1[Doanh thu])'); sp.setCellAt(s.cells, 0, 4, 'Tong:'); sp.setCellAt(s.cells, 0, 5, '=SUM(Table1[Doanh thu])'); s.autoFilter = true; s.filterRange = { r1: 0, r2: 4, c1: 0, c2: 2 }; c.invalidateFormulaCache(); c.state.selection.anchor = { r: 1, c: 1 }; c.state.selection.focus = { r: 1, c: 1 }; r.render(); })()", wait: 500 },
    { name: 'sparkline', setup: "(async () => { const c = await import('./sheet.core.js'); const sp = await import('../core/table/sparse.js'); const w = await import('../core/table/workbook.js'); const sk = await import('../core/table/sparklines.js'); const r = await import('./sheet.render.js'); const s = w.getActiveSheet(c.state.workbook); s.cols = 6; const rows = [['Quy','Q1','Q2','Q3','Q4'],['Line',10,20,15,30],['Column',5,-10,25,4],['WinLoss',7,-7,7,-7]]; rows.forEach((row, ri) => row.forEach((v, ci) => sp.setCellAt(s.cells, ri, ci, v))); const g1 = sk.createSparklineGroup(s, 'line', 'B2:E2', 'F2'); g1.markers = true; g1.high = true; g1.low = true; g1.first = true; g1.last = true; const g2 = sk.createSparklineGroup(s, 'column', 'B3:E3', 'F3'); g2.negative = true; const g3 = sk.createSparklineGroup(s, 'stacked', 'B4:E4', 'F4'); g3.negative = true; c.invalidateFormulaCache(); c.state.selection.anchor = { r: 1, c: 5 }; c.state.selection.focus = { r: 1, c: 5 }; r.render(); })()", wait: 500 }
];

function log(s) { console.log(s); }

async function startServer() {
    const server = createServer(async (req, res) => {
        try {
            const url = decodeURIComponent((req.url || '/').split('?')[0]);
            const file = normalize(join(ROOT, url));
            if (!file.startsWith(normalize(ROOT))) { res.writeHead(403); res.end(); return; }
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
            res.end(body);
        } catch {
            res.writeHead(404); res.end('not found');
        }
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    return { server, port: server.address().port };
}

async function fetchJson(url) {
    const r = await fetch(url);
    return r.json();
}

async function waitFor(fn, timeout = 15000, step = 200) {
    const start = Date.now();
    for (;;) {
        try { const v = await fn(); if (v) return v; } catch { /* retry */ }
        if (Date.now() - start > timeout) throw new Error('timeout');
        await new Promise((r) => setTimeout(r, step));
    }
}

class CDP {
    constructor(ws) {
        this.ws = ws;
        this.next = 1;
        this.pending = new Map();
        ws.addEventListener('message', (ev) => {
            let msg;
            try { msg = JSON.parse(ev.data); } catch { return; }
            if (msg.id && this.pending.has(msg.id)) {
                const { resolve, reject } = this.pending.get(msg.id);
                this.pending.delete(msg.id);
                if (msg.error) reject(new Error(msg.error.message));
                else resolve(msg.result);
            }
        });
    }
    send(method, params = {}) {
        const id = this.next++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }
    close() { try { this.ws.close(); } catch { /* ignore */ } }
}

async function connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
        ws.addEventListener('open', resolve, { once: true });
        ws.addEventListener('error', reject, { once: true });
    });
    return new CDP(ws);
}

// ─── PNG decode / encode / diff (zero-dep) ──────────────────
function decodePng(buf) {
    if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('không phải PNG');
    let pos = 8, w = 0, h = 0, depth = 0, color = 0;
    const idat = [];
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos);
        const type = buf.toString('ascii', pos + 4, pos + 8);
        const data = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') {
            w = data.readUInt32BE(0); h = data.readUInt32BE(4);
            depth = data[8]; color = data[9];
        } else if (type === 'IDAT') idat.push(data);
        pos += 12 + len;
    }
    if (depth !== 8 || ![0, 2, 4, 6].includes(color)) {
        throw new Error(`PNG không hỗ trợ (depth=${depth}, color=${color})`);
    }
    const ch = color === 6 ? 4 : color === 2 ? 3 : color === 4 ? 2 : 1;
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const stride = w * ch;
    const out = Buffer.alloc(h * stride);
    let p = 0;
    for (let y = 0; y < h; y++) {
        const filter = raw[p++];
        const row = y * stride;
        for (let x = 0; x < stride; x++) {
            const val = raw[p++];
            const a = x >= ch ? out[row + x - ch] : 0;
            const b = y > 0 ? out[row - stride + x] : 0;
            const c = (x >= ch && y > 0) ? out[row - stride + x - ch] : 0;
            let v;
            if (filter === 0) v = val;
            else if (filter === 1) v = val + a;
            else if (filter === 2) v = val + b;
            else if (filter === 3) v = val + ((a + b) >> 1);
            else if (filter === 4) {
                const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
                v = val + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
            } else throw new Error('PNG filter lạ: ' + filter);
            out[row + x] = v & 255;
        }
    }
    return { width: w, height: h, channels: ch, data: out };
}

const CRC_TABLE = (() => {
    const t = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c;
    }
    return t;
})();
function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
    const t = Buffer.from(type, 'ascii');
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
}
function encodePng(width, height, rgba) {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    const stride = width * 4;
    const raw = Buffer.alloc((stride + 1) * height);
    for (let y = 0; y < height; y++) {
        raw[y * (stride + 1)] = 0;
        rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
    }
    return Buffer.concat([
        sig,
        pngChunk('IHDR', ihdr),
        pngChunk('IDAT', zlib.deflateSync(raw)),
        pngChunk('IEND', Buffer.alloc(0))
    ]);
}

function pixelAt(img, i) {
    const { channels, data } = img;
    const off = i * channels;
    if (channels === 4) return [data[off], data[off + 1], data[off + 2], data[off + 3]];
    if (channels === 3) return [data[off], data[off + 1], data[off + 2], 255];
    if (channels === 2) return [data[off], data[off], data[off], data[off + 1]];
    return [data[off], data[off], data[off], 255];
}

function diffPng(aBuf, bBuf, threshold = 12) {
    const A = decodePng(aBuf), B = decodePng(bBuf);
    if (A.width !== B.width || A.height !== B.height) {
        return { ratio: 1, changed: A.width * A.height, width: A.width, height: A.height, png: aBuf };
    }
    const { width, height } = A;
    const out = Buffer.alloc(width * height * 4);
    let changed = 0;
    for (let i = 0; i < width * height; i++) {
        const a = pixelAt(A, i), b = pixelAt(B, i);
        const d = Math.max(
            Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]),
            Math.abs(a[2] - b[2]), Math.abs(a[3] - b[3])
        );
        const off = i * 4;
        if (d > threshold) {
            changed++;
            out[off] = 255; out[off + 1] = 0; out[off + 2] = 0; out[off + 3] = 255;
        } else {
            out[off] = Math.round(a[0] * 0.35);
            out[off + 1] = Math.round(a[1] * 0.35);
            out[off + 2] = Math.round(a[2] * 0.35);
            out[off + 3] = 255;
        }
    }
    return {
        ratio: changed / (width * height),
        changed,
        width,
        height,
        png: encodePng(width, height, out)
    };
}

// ─── Main ────────────────────────────────────────────────────
const CHROME_SHIM = `
window.chrome = window.chrome || {};
chrome.runtime = chrome.runtime || {
  id: 'paw-shots',
  onMessage: { addListener() {} },
  sendMessage: (_m, cb) => { if (cb) cb({ ok: false, error: 'shots-stub' }); },
  getManifest: () => ({ version: '0.0.0' }),
  lastError: null
};
chrome.storage = chrome.storage || {
  local: { get: async () => ({}), set: async () => {}, remove: async () => {} },
  session: { get: async () => ({}), set: async () => {}, remove: async () => {} },
  onChanged: { addListener() {} }
};
chrome.downloads = chrome.downloads || { onChanged: { addListener() {} }, download: () => {} };
chrome.debugger = chrome.debugger || { onEvent: { addListener() {} }, onDetach: { addListener() {} } };
`;

async function main() {
    const chrome = CHROME_CANDIDATES.find((p) => existsSync(p));
    if (!chrome) {
        console.error('[shots] Không tìm thấy Chrome. Đặt CHROME_PATH hoặc cài Chrome/Playwright.');
        process.exit(1);
    }
    await mkdir(BASE_DIR, { recursive: true });
    await mkdir(ACT_DIR, { recursive: true });
    await mkdir(DIFF_DIR, { recursive: true });

    const { server, port } = await startServer();
    const profile = await mkdtemp(join(tmpdir(), 'paw-shots-'));
    const dbgPort = 9300 + Math.floor(Math.random() * 400);
    const child = spawn(chrome, [
        '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
        '--no-first-run', '--disable-dev-shm-usage',
        `--remote-debugging-port=${dbgPort}`,
        `--user-data-dir=${profile}`,
        `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
        'about:blank'
    ], { stdio: 'ignore' });

    let cdp = null;
    const failures = [];
    try {
        const target = await waitFor(async () => {
            const list = await fetchJson(`http://127.0.0.1:${dbgPort}/json/list`);
            return list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        });
        cdp = await connect(target.webSocketDebuggerUrl);
        await cdp.send('Page.enable');
        await cdp.send('Runtime.enable');
        await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: CHROME_SHIM });
        await cdp.send('Emulation.setDeviceMetricsOverride', {
            width: VIEWPORT.width, height: VIEWPORT.height,
            deviceScaleFactor: 1, mobile: false
        });

        const url = `http://127.0.0.1:${port}/src/ui/sheet.html`;
        const scenarios = ONLY.length ? SCENARIOS.filter((s) => ONLY.includes(s.name)) : SCENARIOS;

        for (const sc of scenarios) {
            await cdp.send('Page.navigate', { url: `${url}?shot=${encodeURIComponent(sc.name)}` });
            await waitFor(async () => {
                const r = await cdp.send('Runtime.evaluate', {
                    expression: 'document.readyState',
                    returnByValue: true
                });
                return r.result && r.result.value === 'complete';
            });
            await new Promise((r) => setTimeout(r, 700));
            // Render lưới + tab bằng module thật (không cần session extension).
            await cdp.send('Runtime.evaluate', {
                expression: "Promise.all([import('./sheet.render.js'), import('./sheet.core.js')]).then(([r, c]) => { r.render(); c.setStatus('ok', c.SHEET_READY_TEXT); return true; })",
                awaitPromise: true
            });
            // Chờ initSheet hết retry (5×400ms) rồi đặt lại status ổn định.
            await new Promise((r) => setTimeout(r, 2500));
            await cdp.send('Runtime.evaluate', {
                expression: "import('./sheet.core.js').then((c) => { c.setStatus('ok', c.SHEET_READY_TEXT); return true; })",
                awaitPromise: true
            });
            await new Promise((r) => setTimeout(r, 200));
            if (sc.setup) {
                const r = await cdp.send('Runtime.evaluate', {
                    expression: sc.setup,
                    awaitPromise: true,
                    returnByValue: true
                });
                if (r.exceptionDetails) {
                    log(`[shots] ${sc.name}: setup lỗi — `
                        + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
                }
            }
            await new Promise((r) => setTimeout(r, sc.wait || 300));
            // Dọn toast lỗi khởi tạo (môi trường screenshot không có extension).
            await cdp.send('Runtime.evaluate', {
                expression: "document.querySelectorAll('.paw-toast').forEach((e) => e.remove()); true"
            });
            const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
            const buf = Buffer.from(shot.data, 'base64');
            await writeFile(join(ACT_DIR, sc.name + '.png'), buf);

            const baseFile = join(BASE_DIR, sc.name + '.png');
            if (UPDATE) {
                await writeFile(baseFile, buf);
                log(`[shots] UPDATED ${sc.name}`);
                continue;
            }
            if (!existsSync(baseFile)) {
                log(`[shots] ${sc.name}: chưa có baseline (chạy --update)`);
                if (CHECK) failures.push(`${sc.name}: missing baseline`);
                continue;
            }
            const base = await readFile(baseFile);
            const d = diffPng(base, buf);
            const pct = (d.ratio * 100).toFixed(2);
            if (d.changed === 0) {
                log(`[shots] ${sc.name}: OK (0.00%)`);
            } else {
                await writeFile(join(DIFF_DIR, sc.name + '.png'), d.png);
                log(`[shots] ${sc.name}: DIFF ${pct}% (${d.changed} px) → screenshots/diff/${sc.name}.png`);
                if (CHECK || d.ratio > DIFF_THRESHOLD) failures.push(`${sc.name}: ${pct}%`);
            }
        }
    } finally {
        if (cdp) cdp.close();
        try { child.kill(); } catch { /* ignore */ }
        await new Promise((r) => server.close(r));
        setTimeout(() => { rm(profile, { recursive: true, force: true }).catch(() => {}); }, 500);
    }

    if (failures.length) {
        console.error('[shots] FAIL — ' + failures.join(' · '));
        process.exit(1);
    }
    log('[shots] PASS');
}

main().catch((e) => {
    console.error('[shots] ERROR —', e.message);
    process.exit(1);
});
