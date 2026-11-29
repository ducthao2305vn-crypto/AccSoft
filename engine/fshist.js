'use strict';
// Lịch sử báo cáo tài chính IFRS theo năm (file theo dõi của đơn vị: SOPL, SOFP, SOCF, Ratio, Aset – các năm 2013 → nay).
// Các năm đã có: lấy nguyên số trong file (lưu trong DB của máy). Năm hiện tại (cột năm lớn nhất, thường còn trống):
// lấy từ trang BCTC IFRS tính trên hạch toán (ifBuild) cho các dòng chi tiết; dòng cộng / tỷ số tính lại bằng công thức của chính file
// (cột năm hiện tại chưa có công thức → kéo công thức của cột năm trước sang). Số nhập tay ghi đè được từng ô.
const FK = require('./finkpi');
const { parseBook, evaluate, shiftFormula, colS, colN } = FK;
const norm = s => String(s ?? '').trim();
const isNum = v => typeof v === 'number' && isFinite(v);

// SheetJS đọc tham chiếu tương đối của xlsb thành số dòng/cột âm bị quấn (D1048582 = D6) → chuẩn hoá
function fixXlsb(f) {
  return String(f).split(/('(?:[^']|'')*')/).map((p, i) => i % 2 ? p : p.replace(/(?<![A-Za-z0-9_.])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/g, (m, d1, c, d2, r) => {
    let cn = colN(c), rn = +r; if (rn > 1000000) rn -= 1048576; if (cn > 16000) cn -= 16384; if (rn < 1 || cn < 1) return m; return d1 + colS(cn) + d2 + rn; })).join('');
}

// Bố cục 1 sheet: dòng tiêu đề có dãy ≥ 5 cột năm liên tiếp; cột tên chỉ tiêu; cột thông tin (Đ.vị, Tiêu chuẩn…); vùng dữ liệu
function layout(S) {
  const C = S.cells, v = a => (C[a] || {}).v;
  for (let r = 1; r <= Math.min(S.mr, 8); r++) {
    let best = null, run = [];
    for (let c = 1; c <= S.mc + 1; c++) { const x = v(colS(c) + r); if (isNum(x) && x >= 2000 && x <= 2100 && Number.isInteger(x)) run.push({ c, y: x }); else { if (run.length >= 5 && (!best || run.length > best.length)) best = run; run = []; } }
    if (!best) continue;
    const first = best[0].c, Y = Math.max(...best.map(o => o.y));
    // cột tên: cột chữ đầu tiên (A hoặc B) có nhiều chữ nhất bên dưới tiêu đề
    const score = c => { let n = 0; for (let rr = r + 1; rr <= Math.min(S.mr, r + 80); rr++) { const x = v(colS(c) + rr); if (typeof x === 'string' && x.trim().length > 3) n++; } return n; };
    const lab = [1, 2].sort((a, b) => score(b) - score(a))[0];
    const meta = []; for (let c = lab + 1; c < first; c++) { const h = v(colS(c) + r); if (typeof h === 'string' && h.trim() && !/^note$/i.test(h.trim())) meta.push({ c, label: h.trim() }); }
    return { hr: r, lab, years: best, Y, cur: best.find(o => o.y === Y).c, prev: (best.find(o => o.y === Y - 1) || {}).c || 0, meta, title: norm(v('A1')) };
  }
  return null;
}

// Loại sheet theo tiêu đề / nội dung
const kindOf = (name, L, S) => { const t = (L.title + ' ' + name).toLowerCase();
  if (/profit and loss|sopl/.test(t)) return 'pl'; if (/financial position|sofp/.test(t)) return 'fp'; if (/cash flow|socf/.test(t)) return 'cf';
  if (/ratio/.test(t)) return 'ratio'; if (Object.values(S.cells).some(c => /openning balance|opening balance/i.test(String(c.v || '')))) return 'asset'; return 'other'; };

function make(db, all, get, IFR, IFRB) {
  db.exec(`CREATE TABLE IF NOT EXISTS fs_store(k TEXT PRIMARY KEY, v BLOB)`);
  const getS = k => { const r = get(`SELECT v FROM fs_store WHERE k=?`, k); return r ? r.v : null; };
  const putS = (k, v) => db.prepare(`INSERT OR REPLACE INTO fs_store(k, v) VALUES(?, ?)`).run(k, v);
  const J = (k, d) => { const s = getS(k); try { return s == null ? d : JSON.parse(Buffer.isBuffer(s) || s instanceof Uint8Array ? Buffer.from(s).toString('utf8') : s); } catch { return d; } };
  let cache = null, cver = null;
  const book = () => { const ver = String(getS('ver') ?? ''); if (!(cache && cver === ver)) { cache = J('book', null); cver = ver; } if (!cache) return null;
    const b = cache; return { ...b, sheets: Object.fromEntries(Object.entries(b.sheets).map(([n, s]) => [n, { ...s, cells: { ...s.cells } }])) }; };
  const manual = () => J('manual', {});

  // Dòng dữ liệu của 1 sheet: từ sau tiêu đề tới dấu kết thúc ("Top Side entries", "* The lines…") hoặc dòng cuối có ≥ 3 số theo năm
  function rowsOf(S, L) {
    const C = S.cells, v = a => (C[a] || {}).v, out = [];
    const nYear = r => L.years.filter(o => isNum(v(colS(o.c) + r))).length;
    let end = S.mr; for (let r = L.hr + 1; r <= S.mr; r++) { const t = norm(v('A' + r)) + ' ' + norm(v('B' + r)); if (/top side entries|^\*\s*the lines indicated/i.test(t.trim())) { end = r - 1; break; } }
    let last = L.hr; for (let r = L.hr + 1; r <= end; r++) if (nYear(r) >= 3) last = r; end = Math.min(end, last);
    let sec = '';
    for (let r = L.hr + 1; r <= end; r++) {
      const lab = norm(v(colS(L.lab) + r)), n = nYear(r), idx = L.lab > 1 ? norm(v('A' + r)) : '';
      if (/^check\b/i.test(lab)) continue;
      if (!lab && n < 3) continue;
      if (!lab && Math.max(...L.years.map(o => Math.abs(+v(colS(o.c) + r) || 0))) < 10) continue; /* dòng kiểm tra chênh lệch */
      if (lab && n === 0 && !L.years.some(o => C[colS(o.c) + r] && C[colS(o.c) + r].f)) { if (!/^\+/.test(lab)) sec = lab; out.push({ r, lab, idx, head: true }); continue; }
      out.push({ r, lab: lab || (sec ? 'Cộng – ' + sec : 'Cộng'), idx, sum: !lab, sec });
    }
    while (out.length && out[out.length - 1].head) out.pop();
    return out;
  }

  function importBook(data, name) {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'base64');
    const B = parseBook(buf);
    const XLSX = require('../vendor/xlsx.full.min.js'), wb = XLSX.read(buf, { type: 'buffer', bookSheets: true }), hid = new Set(((wb.Workbook || {}).Sheets || []).filter(s => s.Hidden).map(s => s.name));
    if (/\.xlsb$/i.test(name || '')) for (const s of Object.values(B.sheets)) for (const c of Object.values(s.cells)) if (c.f) c.f = fixXlsb(c.f);
    const sheets = [];
    for (const n of B.names) { if (hid.has(n)) continue; const S = B.sheets[n], L = layout(S); if (!L) continue; sheets.push({ name: n, ...L, kind: kindOf(n, L, S) }); }
    if (!sheets.length) throw new Error('Không thấy sheet báo cáo nào có dòng tiêu đề các năm (2013, 2014…)');
    // kiểm tra bộ tính trên các sheet đang dùng
    const E = evaluate(B, {}, true); let nF = 0, bad = 0;
    for (const s of sheets) for (const [a, c] of Object.entries(B.sheets[s.name].cells)) if (c.f != null && !/\[\d+\]/.test(c.f)) { nF++; const r = E.val(s.name, a).v; if (isNum(c.v) && isNum(r) && Math.abs(r - c.v) > 1e-6 * Math.max(1, Math.abs(c.v))) bad++; }
    const doc = { name: norm(name) || 'file', at: new Date().toISOString(), names: B.names, sheets: B.sheets, use: sheets };
    putS('book', JSON.stringify(doc)); putS('ver', doc.at);
    const Y = Math.max(...sheets.map(s => s.Y)), y0 = Math.min(...sheets.flatMap(s => s.years.map(o => o.y)));
    return { file: doc.name, sheets: sheets.map(s => s.name), from: y0, Y, formulas: nF, mismatch: bad };
  }

  // Số năm hiện tại từ BCTC IFRS của app → ô đầu vào theo tên dòng
  function ledgerOv(B, use, Y) {
    const ov = {}, src = {}, has = get(`SELECT 1 x FROM entries WHERE ym>=? AND ym<=? LIMIT 1`, `${Y}-01`, `${Y}-12`);
    if (!has || !IFR) return { ov, src, asOf: null };
    const last = get(`SELECT max(ym) m FROM entries WHERE ym>=? AND ym<=?`, `${Y}-01`, `${Y}-12`).m;
    let b; try { b = (IFRB ? IFRB(Y) : IFR.build(Y)); } catch (e) { return { ov, src, asOf: last, err: e.message }; }
    const I = b.I, F = b.cur, cf = b.cf, op = Object.fromEntries(cf.op.map(x => [x[0], x[1] || 0])), opv = re => { const k = Object.keys(op).find(x => re.test(x)); return k ? op[k] : 0; };
    const put = (s, r, v, why) => { const a = colS(s.cur) + r, c = B.sheets[s.name].cells[a]; if (c && c.f != null) return; if (!isNum(v)) return; ov[s.name + '!' + a] = Math.round(v * 100) / 100; src[s.name + '!' + a] = why || 'ledger'; };
    for (const s of use) {
      const R = rowsOf(B.sheets[s.name], s);
      if (s.kind === 'pl') for (const x of R) { if (x.head || x.sum) continue; const t = x.lab.toLowerCase();
        const v = /^revenue/.test(t) ? I.rev : /^cost of sales/.test(t) ? I.cos : /^other income/.test(t) ? I.othi : /selling/.test(t) ? I.sell : /administrative/.test(t) ? I.adm
          : /^finance income/.test(t) ? I.fini : /^finance cost/.test(t) ? I.finc : /^other expense/.test(t) ? I.othe : /^income tax/.test(t) ? I.tax : undefined; put(s, x.r, v); }
      if (s.kind === 'fp') { let sec = '';
        for (const x of R) { const t = x.lab.toLowerCase().replace(/\*/g, '').trim();
          if (x.head) { if (/non-current assets/.test(t)) sec = 'AN'; else if (/current assets/.test(t)) sec = 'AC'; else if (/non-current liabilities/.test(t)) sec = 'LN'; else if (/current liabilities/.test(t)) sec = 'LC'; else if (/equity/.test(t) && sec !== 'AN' && sec !== 'AC') sec = 'EQ'; continue; }
          if (x.sum) continue; const k =
            /^cash$/.test(t) ? 'cash' : /term deposit/.test(t) ? 'tdep' : /trade and other receivables/.test(t) ? 'recv' : /^inventor/.test(t) ? 'inv' : /^other assets/.test(t) ? (sec === 'AN' ? 'onca' : 'oca')
            : /property, plant/.test(t) ? 'ppe' : /intangible/.test(t) ? 'intg' : /right of use/.test(t) ? 'rou' : /investment in subsidiar/.test(t) ? 'invsub' : /loan to subsidiar/.test(t) ? 'loansub'
            : /^equity$/.test(t) ? 'cap' : /legal reserve/.test(t) ? 'res' : /retained earning/.test(t) ? 're'
            : /trade payables.*long/.test(t) ? 'payL' : /^trade and other payables/.test(t) ? (sec === 'LN' ? 'payL' : 'pay') : /employee salar/.test(t) ? 'sal' : /^taxes? payable/.test(t) ? 'tax'
            : /lease liabilit/.test(t) ? (sec === 'LN' ? 'leaseL' : 'leaseS') : /deferred tax liab/.test(t) ? (sec === 'LN' ? 'dtl' : null) : /dividend payable/.test(t) ? (sec === 'LN' ? null : 'div')
            : /short term portion of borrowing/.test(t) ? 'borS' : /^borrowings/.test(t) ? (sec === 'LC' ? 'borS' : 'borL') : /reward.*welfare/.test(t) ? 'welf' : null;
          if (k && F[k] != null) put(s, x.r, F[k], 'ledger:' + k); } }
      if (s.kind === 'cf') for (const x of R) { if (x.head || x.sum) continue; const t = x.lab.toLowerCase();
        const lr = cf.fin.find(z => /loans/i.test(z[0])), loan = lr ? lr[1] : 0;
        const v = /^profit (for|before)/.test(t) ? I.pbt : /^interest and finance expense/.test(t) ? opv(/^Interest and finance/) : /^depreciation/.test(t) ? opv(/^Depreciation/) : /^amortisation/.test(t) ? opv(/^Amortisation/)
          : /gain on disposal/.test(t) ? opv(/^Gain on disposal/) : /provision for inventory/.test(t) ? opv(/^Provision/) + opv(/expected credit loss/) : /trade receivables/.test(t) ? cf.wc[0][1] : /decrease in inventories/.test(t) ? cf.wc[1][1]
          : /prepayments/.test(t) ? cf.wc[2][1] : /trade payables/.test(t) ? cf.wc[3][1] + (cf.other || 0) : /income tax paid/.test(t) ? cf.opTail[0][1] : /reward welfare/.test(t) ? cf.opTail[1][1]
          : /^purchases of (equipment|property)/.test(t) ? cf.inv[0][1] : /^purchases of intangible/.test(t) ? cf.inv[1][1] : /term deposit/.test(t) ? cf.inv[2][1] : /lending to subsidiar/.test(t) ? cf.inv[3][1]
          : /proceeds (from|on) (ppe|property)/.test(t) ? cf.fin[0][1] : /^dividend paid/.test(t) ? cf.fin[1][1] : /^loans received/.test(t) ? Math.max(loan, 0) : /^loans repaid/.test(t) ? Math.min(loan, 0)
          : /repayment of the lease/.test(t) ? cf.fin[3][1] : /beginning of/.test(t) ? cf.open : /end of (the )?period/.test(t) ? cf.close : undefined;
        put(s, x.r, v, /trade payables/.test(t) && cf.other ? 'ledger:other' : 'ledger'); }
      if (s.kind === 'asset') { let grp = '', part = ''; const N = b.notes || {};
        for (const x of R) { const t = x.lab.toLowerCase();
          if (/property|plan and equipment/.test(t)) { grp = 'ppe'; continue; } if (/intangible|sofware|software|license/.test(t)) { grp = 'intg'; continue; } if (/total/.test(t)) { grp = ''; continue; }
          if (/^cost$/.test(t)) { part = 'c'; continue; } if (/^depreciation$|^amortis/.test(t)) { part = 'd'; continue; }
          const m = N[grp]; if (!m) continue;
          const v = /^addi?ti?on/.test(t) && part === 'c' ? m.add : /^transfer/.test(t) ? 0 : /^disposal/.test(t) ? -(part === 'c' ? m.dis : m.ddis) : /for the period/.test(t) && part === 'd' ? m.chg : undefined; put(s, x.r, v); } }
    }
    return { ov, src, asOf: last };
  }

  function build(opt = {}) {
    const B = book(); if (!B) return { empty: true };
    const use = B.use, Y = Math.max(...use.map(s => s.Y));
    const lg = ledgerOv(B, use, Y), M = manual(), ov = { ...lg.ov }, src = { ...lg.src };
    for (const [k, v] of Object.entries(M)) { ov[k] = v; src[k] = 'manual'; }
    // cột năm hiện tại: ô trống, cột năm trước có công thức → kéo công thức sang (dòng cộng, tỷ số, số dư đầu / cuối kỳ)
    for (const s of use) { if (!s.prev) continue; const C = B.sheets[s.name].cells;
      for (const x of rowsOf(B.sheets[s.name], s)) { const a = colS(s.cur) + x.r, p = C[colS(s.prev) + x.r]; if (C[a] || ov[s.name + '!' + a] != null || !p || p.f == null || /\[\d+\]|#REF!/.test(p.f)) continue; C[a] = { f: shiftFormula(p.f, s.cur - s.prev), dv: 1 }; } }
    const E = evaluate(B, ov, false);
    if (opt.raw) return { B, E, use, Y, src, lg };
    const out = use.map(s => {
      const C = B.sheets[s.name].cells, rows = rowsOf(B.sheets[s.name], s).map(x => {
        const cells = {}; for (const o of s.years) { const a = colS(o.c) + x.r, k = s.name + '!' + a, c = C[a]; const v = x.head ? null : E.val(s.name, a).v;
          cells[o.y] = { v: isNum(v) ? v : v == null || v === '' ? null : String(v), s: src[k] || (o.y === Y && c && c.dv ? 'fill' : o.y === Y && c && c.f != null && E.val(s.name, a).d ? 'calc' : null), in: o.y === Y && !x.head && (!c || c.f == null) || undefined, k: o.y === Y ? k : undefined }; }
        const meta = s.meta.map(m => norm((C[colS(m.c) + x.r] || {}).v));
        return { r: x.r, lab: x.lab, idx: x.idx, head: x.head || undefined, sum: x.sum || undefined, meta, cells };
      });
      return { name: s.name, kind: s.kind, title: s.title, years: s.years.map(o => o.y), meta: s.meta.map(m => m.label), rows };
    });
    return { file: B.name, at: B.at, Y, asOf: lg.asOf, err: lg.err, nManual: Object.keys(M).length, sheets: out };
  }

  function setManual(ch) { const m = manual(); for (const [k, v] of Object.entries(ch || {})) { if (v == null || v === '') delete m[k]; else if (isFinite(+v)) m[k] = +v; } putS('manual', JSON.stringify(m)); return { n: Object.keys(m).length }; }

  // Bảng để xuất Excel: mỗi sheet 1 bảng (Chỉ tiêu, [Đ.vị…], năm mới → cũ)
  function aoa() { const r = build(); if (r.empty) throw new Error('Chưa nạp file BCTC'); return r.sheets.map(s => [s.name, [['Chỉ tiêu', ...s.meta, ...s.years.map(y => y === r.Y && r.asOf ? `${y} (đến ${r.asOf.slice(5)}/${y})` : String(y))],
    ...s.rows.map(x => [x.lab, ...x.meta, ...s.years.map(y => { const v = x.cells[y].v; return v == null ? '' : v; })])]]); }

  return { importBook, build: o => build(o || {}), setManual, aoa };
}

module.exports = { make, fixXlsb, layout };
