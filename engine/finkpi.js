'use strict';
// Tổng hợp chỉ tiêu tài chính dự án (file mẫu của đơn vị: "Kết quả kinh doanh và đầu tư", "Nộp thuế", sheet KQKD).
// - Các năm trước / kế hoạch: giữ nguyên số trong file đã nạp (số liệu nằm trong DB của máy, không nằm trong mã nguồn).
// - Năm hiện tại (cột có tiêu đề ngày, vd 30/09/2026): sheet KQKD lấy từ mẫu Báo cáo KQKD tính trên hạch toán,
//   sheet Nộp thuế lấy số thực nộp (Nợ 333x / Có 11x) theo tài khoản của từng dòng; chỉ tiêu ngoài sổ (cổ tức, phí quản lý,
//   đầu tư, thuê bao, vị trí…) nhập tay. Công thức Excel của file được tính lại cho các ô phụ thuộc; ô khác giữ số cũ.
const XLSX = require('../vendor/xlsx.full.min.js');

const colN = s => { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n; };
const colS = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; };
const split = a => { const m = /^([A-Z]+)(\d+)$/.exec(a); return m ? { c: colN(m[1]), r: +m[2] } : null; };
const norm = s => String(s ?? '').trim();
const nk = s => norm(s).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '');
const isNum = v => typeof v === 'number' && isFinite(v);
const lastDay = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };

// ---------- Đọc file ----------
function parseBook(buf) {
  const wb = XLSX.read(buf, { type: 'buffer', cellFormula: true, cellNF: false, cellStyles: false });
  const sheets = {};
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name], cells = {}; if (!ws || !ws['!ref']) { sheets[name] = { cells, mr: 0, mc: 0 }; continue; }
    let mr = 0, mc = 0;
    for (const a of Object.keys(ws)) { if (a[0] === '!') continue; const c = ws[a], p = split(a); if (!p) continue;
      const o = {}; if (c.f) o.f = String(c.f); if (c.v != null && c.t !== 'e') o.v = c.t === 'n' || c.t === 'b' ? +c.v : String(c.v); else if (c.t === 'e') o.e = 1;
      if (o.f == null && o.v == null) continue; cells[a] = o; if (p.r > mr) mr = p.r; if (p.c > mc) mc = p.c; }
    sheets[name] = { cells, mr, mc };
  }
  return { names: wb.SheetNames, sheets };
}

// Nhận diện bố cục 3 bảng
function detect(B) {
  const out = { main: null, tax: null, kq: null };
  for (const name of B.names) {
    const S = B.sheets[name], C = S.cells, v = a => (C[a] || {}).v;
    // bảng chính: 1 dòng tiêu đề có ≥ 5 ô là năm, 1 ô ngày dd/mm/yyyy
    if (!out.main) for (let r = 1; r <= Math.min(S.mr, 15); r++) {
      const cols = []; for (let c = 1; c <= S.mc; c++) { const x = v(colS(c) + r); if (x != null) cols.push({ c, x }); }
      const yrs = cols.filter(o => isNum(o.x) && o.x >= 2000 && o.x <= 2100), cur = cols.find(o => /^\s*\d{1,2}\/\d{1,2}\/(\d{4})\s*$/.test(String(o.x)));
      if (yrs.length >= 5 && cur) { const Y = +/(\d{4})\s*$/.exec(String(cur.x))[1];
        out.main = { name, hr: r, cur: cur.c, Y, cols: cols.filter(o => o.c >= 3).map(o => ({ c: o.c, label: String(o.x).trim(), kind: o.c === cur.c ? 'cur' : isNum(o.x) ? (o.x < Y ? 'hist' : 'plan') : /tổng|total|cộng/i.test(String(o.x)) ? 'tot' : 'oth' })).filter(o => o.kind !== 'oth') }; break; }
    }
    // bảng nộp thuế: tiêu đề "Năm 2012 … Năm 2026"
    if (!out.tax) for (let r = 1; r <= Math.min(S.mr, 15); r++) {
      const cols = []; for (let c = 1; c <= S.mc; c++) { const x = v(colS(c) + r), m = /^\s*năm\s+(\d{4})\s*$/i.exec(String(x ?? '')); if (m) cols.push({ c, y: +m[1] }); }
      if (cols.length >= 5) { let tc = 0, ac = 0, lc = 0; for (let c = 1; c <= S.mc; c++) { const x = String(v(colS(c) + r) ?? ''); if (/^(cộng|tổng)$/i.test(x.trim())) tc = c; if (/^account$|^tài khoản$/i.test(x.trim())) ac = c; if (/loại thuế/i.test(x) && c > lc) lc = c; }
        out.tax = { name, hr: r, years: cols, tot: tc, acc: ac, lab: lc || 3 }; break; }
    }
    // sheet KQKD: tiêu đề "Khoản mục ( Tiếng Việt)", cột số liệu ngay bên phải
    if (!out.kq) for (let r = 1; r <= Math.min(S.mr, 10); r++) for (let c = 1; c <= S.mc; c++) if (/khoản mục.*tiếng việt/i.test(String(v(colS(c) + r) ?? ''))) { out.kq = { name, hr: r, lab: c, val: c + 1, head: String(v(colS(c + 1) + r) ?? '') }; r = 99; break; }
  }
  if (out.main && out.tax) { const y = out.tax.years.find(o => o.y === out.main.Y); out.tax.cur = y ? y.c : 0; }
  return out;
}

// ---------- Tính công thức ----------
const EXT = { ext: 1 }, UNSUP = { unsup: 1 };
function tokenize(f) {
  const T = []; let i = 0; const s = f;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    let m;
    const rest = s.slice(i);
    if ((m = /^(?:'((?:[^']|'')+)'|([A-Za-z0-9_.\[\]À-ỹ]+))!(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?/u.exec(rest))) { const sh = (m[1] != null ? m[1].replace(/''/g, "'") : m[2]); T.push({ t: 'ref', sh, a: m[3].replace(/\$/g, ''), b: m[4] ? m[4].replace(/\$/g, '') : null, ext: /\[\d+\]/.test(sh) }); i += m[0].length; continue; }
    if ((m = /^\[\d+\][^!]*!\$?[A-Z]{1,3}\$?\d+/.exec(rest))) { T.push({ t: 'ref', ext: true }); i += m[0].length; continue; }
    if ((m = /^([A-Z][A-Z0-9.]*)\(/.exec(rest))) { T.push({ t: 'fn', n: m[1] }); i += m[0].length; continue; }
    if ((m = /^(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?/.exec(rest))) { T.push({ t: 'ref', sh: null, a: m[1].replace(/\$/g, ''), b: m[2] ? m[2].replace(/\$/g, '') : null }); i += m[0].length; continue; }
    if ((m = /^\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?/.exec(rest))) { T.push({ t: 'num', v: +m[0] }); i += m[0].length; continue; }
    if ((m = /^"((?:[^"]|"")*)"/.exec(rest))) { T.push({ t: 'str', v: m[1] }); i += m[0].length; continue; }
    if ((m = /^(<=|>=|<>|[-+*/^(),%&=<>])/.exec(rest))) { T.push({ t: 'op', v: m[1] }); i += m[0].length; continue; }
    throw UNSUP;
  }
  return T;
}
function compile(f) {
  const T = tokenize(String(f).replace(/^=/, '')); let p = 0;
  const peek = () => T[p], eat = v => { const t = T[p]; if (!t || t.t !== 'op' || t.v !== v) throw UNSUP; p++; };
  const isOp = v => T[p] && T[p].t === 'op' && T[p].v === v;
  function cmp() { let a = cat(); while (T[p] && T[p].t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(T[p].v)) { const o = T[p++].v, b = cat(), A = a; a = E => { const x = A(E), y = b(E); return o === '=' ? x === y : o === '<>' ? x !== y : o === '<' ? x < y : o === '>' ? x > y : o === '<=' ? x <= y : x >= y; }; } return a; }
  function cat() { let a = add(); while (isOp('&')) { p++; const b = add(), A = a; a = E => String(A(E) ?? '') + String(b(E) ?? ''); } return a; }
  function add() { let a = mul(); while (isOp('+') || isOp('-')) { const o = T[p++].v, b = mul(), A = a; a = o === '+' ? E => E.n(A(E)) + E.n(b(E)) : E => E.n(A(E)) - E.n(b(E)); } return a; }
  function mul() { let a = pow(); while (isOp('*') || isOp('/')) { const o = T[p++].v, b = pow(), A = a; a = o === '*' ? E => E.n(A(E)) * E.n(b(E)) : E => { const d = E.n(b(E)); if (d === 0) throw { div0: 1 }; return E.n(A(E)) / d; }; } return a; }
  function pow() { let a = un(); while (isOp('^')) { p++; const b = un(), A = a; a = E => Math.pow(E.n(A(E)), E.n(b(E))); } return a; }
  function un() { if (isOp('-')) { p++; const a = un(); return E => -E.n(a(E)); } if (isOp('+')) { p++; return un(); } let a = prim(); if (isOp('%')) { p++; const A = a; a = E => E.n(A(E)) / 100; } return a; }
  function prim() {
    const t = peek(); if (!t) throw UNSUP;
    if (t.t === 'num') { p++; return () => t.v; }
    if (t.t === 'str') { p++; return () => t.v; }
    if (t.t === 'ref') { p++; if (t.ext) return () => { throw EXT; }; if (t.b) return E => E.range(t.sh, t.a, t.b, E.sub); return E => (E.sub && E.isSub(t.sh, t.a) ? null : E.ref(t.sh, t.a)); }
    if (t.t === 'op' && t.v === '(') { p++; const a = cmp(); eat(')'); return a; }
    if (t.t === 'fn') { p++; const args = []; if (!isOp(')')) { args.push(cmp()); while (isOp(',')) { p++; args.push(cmp()); } } eat(')');
      const flat = (E, vals) => vals.flat(Infinity).filter(isNum);
      switch (t.n) {
        case 'SUM': return E => flat(E, args.map(a => a(E))).reduce((s, x) => s + x, 0);
        case 'AVERAGE': return E => { const v = flat(E, args.map(a => a(E))); if (!v.length) throw { div0: 1 }; return v.reduce((s, x) => s + x, 0) / v.length; };
        case 'MIN': return E => Math.min(...flat(E, args.map(a => a(E))));
        case 'MAX': return E => Math.max(...flat(E, args.map(a => a(E))));
        case 'SUBTOTAL': return E => { const k = E.n(args[0](E)) % 100; const sv = E.sub; E.sub = true; let v; try { v = flat(E, args.slice(1).map(a => a(E))); } finally { E.sub = sv; } /* như Excel: bỏ qua ô SUBTOTAL lồng bên trong */ if (k === 1) { if (!v.length) throw { div0: 1 }; return v.reduce((s, x) => s + x, 0) / v.length; } if (k === 4) return Math.max(...v); if (k === 5) return Math.min(...v); if (k === 2 || k === 3) return v.length; return v.reduce((s, x) => s + x, 0); };
        case 'ABS': return E => Math.abs(E.n(args[0](E)));
        case 'ROUND': return E => { const k = Math.pow(10, E.n(args[1] ? args[1](E) : 0)); return Math.round(E.n(args[0](E)) * k) / k; };
        case 'IF': return E => (args[0](E) ? (args[1] ? args[1](E) : true) : (args[2] ? args[2](E) : false));
        case 'IFERROR': return E => { try { const v = args[0](E); return v; } catch (e) { if (e === EXT || e === UNSUP) throw e; return args[1] ? args[1](E) : 0; } };
        default: throw UNSUP;
      }
    }
    throw UNSUP;
  }
  const fn = cmp(); if (p !== T.length) throw UNSUP; return fn;
}

// Kéo công thức sang cột bên cạnh như Excel (fill right): tham chiếu cột tương đối +dc; bỏ qua phần trong dấu nháy (tên sheet)
function shiftFormula(f, dc) {
  return String(f).split(/('(?:[^']|'')*')/).map((part, i) => i % 2 ? part : part.replace(/(?<![A-Za-z0-9_.])(\$?)([A-Z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/g, (m, d1, c, d2, r) => d1 ? m : colS(colN(c) + dc) + d2 + r)).join('');
}
// Tính cả sổ: ô bị ghi đè (ov: {'Sheet!A1': v}) → tính lại các ô phụ thuộc; ô không phụ thuộc giữ số đã lưu trong file
function evaluate(B, ov, force) {
  const memo = new Map(), stack = new Set(), fcache = new Map(), stale = new Set();
  const cellOf = (sh, a) => (B.sheets[sh] || { cells: {} }).cells[a];
  function val(sh, a) {
    const k = sh + '!' + a; if (memo.has(k)) return memo.get(k);
    let res;
    if (ov && Object.prototype.hasOwnProperty.call(ov, k)) res = { v: ov[k], d: true };
    else { const c = cellOf(sh, a);
      if (!c) res = { v: null, d: false };
      else if (c.f == null) res = { v: c.v ?? null, d: false };
      else if (stack.has(k)) res = { v: c.v ?? null, d: !!c.dv };
      else { stack.add(k); let fn = fcache.get(c.f); if (fn === undefined) { try { fn = compile(c.f); } catch { fn = null; } fcache.set(c.f, fn); }
        let d = false; const E = { n: x => (isNum(x) ? x : typeof x === 'boolean' ? +x : 0),
          ref: (s, b) => { const r = val(s || sh, b); if (r.d) d = true; return r.v; },
          isSub: (s, b) => { const q = cellOf(s || sh, b); return !!(q && q.f && /SUBTOTAL\s*\(/i.test(q.f)); },
          range: (s, x, y, sub) => { const P = split(x), Q = split(y), out = []; for (let r = Math.min(P.r, Q.r); r <= Math.max(P.r, Q.r); r++) for (let cc = Math.min(P.c, Q.c); cc <= Math.max(P.c, Q.c); cc++) { if (sub) { const q0 = cellOf(s || sh, colS(cc) + r); if (q0 && q0.f && /SUBTOTAL\s*\(/i.test(q0.f)) continue; } const q = val(s || sh, colS(cc) + r); if (q.d) d = true; out.push(q.v); } return out; } };
        let v = c.v ?? null, ok = true;
        if (fn) { try { v = fn(E); if (Array.isArray(v)) v = v[0] ?? null; } catch (e) { ok = false; if (e && e.div0) { v = null; ok = 'div0'; } } } else ok = false;
        stack.delete(k); if (c.dv) d = true; /* ô công thức suy ra (kéo từ cột trước) luôn tính */
        if (!d && !force) res = { v: c.v ?? null, d: false };
        else if (ok === true) res = { v, d };
        else if (ok === 'div0') res = { v: null, d };
        else { res = { v: c.v ?? null, d }; if (d) stale.add(k); }
      } }
    memo.set(k, res); return res;
  }
  return { val, stale };
}

function make(db, all, get, KQ) {
  db.exec(`CREATE TABLE IF NOT EXISTS fk_store(k TEXT PRIMARY KEY, v BLOB)`);
  const getS = k => { const r = get(`SELECT v FROM fk_store WHERE k=?`, k); return r ? r.v : null; };
  const putS = (k, v) => db.prepare(`INSERT OR REPLACE INTO fk_store(k, v) VALUES(?, ?)`).run(k, v);
  const J = (k, d) => { const s = getS(k); try { return s == null ? d : JSON.parse(Buffer.isBuffer(s) || s instanceof Uint8Array ? Buffer.from(s).toString('utf8') : s); } catch { return d; } };
  let cacheBook = null, cacheVer = null; /* mỗi worker giữ bản đọc riêng – kiểm tra khoá phiên bản trước khi dùng */
  const book = () => { const ver = String(getS('ver') ?? ''); if (!(cacheBook && cacheVer === ver)) { cacheBook = J('book', null); cacheVer = ver; } const b = cacheBook; if (!b) return b; const L = b.layout; return { ...b, sheets: { ...b.sheets, [L.main.name]: { ...b.sheets[L.main.name], cells: { ...b.sheets[L.main.name].cells } } } }; };

  // Nạp file (buffer hoặc base64): lưu file gốc + bảng đã đọc; kiểm tra bộ tính công thức trên chính file
  function importBook(data, name) {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'base64');
    const B = parseBook(buf), L = detect(B);
    if (!L.main) throw new Error('Không nhận ra bảng chỉ tiêu: cần 1 dòng tiêu đề có các năm (2013, 2014…) và 1 ô ngày dạng 30/09/2026 cho năm hiện tại');
    const E = evaluate(B, {}, true); let nF = 0, bad = 0, ext = 0;
    for (const sh of B.names) for (const [a, c] of Object.entries(B.sheets[sh].cells)) if (c.f != null) { nF++; if (/\[\d+\]/.test(c.f)) { ext++; continue; } const r = E.val(sh, a).v; if (isNum(c.v) && isNum(r) && Math.abs(r - c.v) > 1e-6 * Math.max(1, Math.abs(c.v))) bad++; }
    const doc = { name: norm(name) || 'file.xlsx', at: new Date().toISOString(), names: B.names, sheets: B.sheets, layout: L };
    putS('file', buf); putS('book', JSON.stringify(doc)); putS('ver', doc.at); cacheBook = null;
    return { file: doc.name, sheets: B.names, Y: L.main.Y, tax: !!L.tax, kq: !!L.kq, formulas: nF, external: ext, mismatch: bad };
  }

  const cfg = () => J('cfg', {});
  const setCfg = o => { const c = { ...cfg(), ...(o || {}) }; putS('cfg', JSON.stringify(c)); return c; };
  const manual = () => J('manual', {});
  // ghi nhiều ô nhập tay cùng lúc: {key: số | null (xoá → về số hạch toán / file)}
  function setManual(ch) { const m = manual(); for (const [k, v] of Object.entries(ch || {})) { if (v == null || v === '') delete m[k]; else if (isFinite(+v)) m[k] = +v; } putS('manual', JSON.stringify(m)); return { n: Object.keys(m).length }; }

  const months = Y => all(`SELECT DISTINCT ym FROM entries WHERE ym>=? AND ym<=? ORDER BY ym`, `${Y}-01`, `${Y}-12`).map(r => r.ym);

  // Số liệu hạch toán năm hiện tại → các ô đầu vào của sheet KQKD và Nộp thuế
  function ledger(B, L, Y, to) {
    const ov = {}, src = {}, info = { kqRows: 0, taxRows: 0, unmatched: [] };
    if (!to) return { ov, src, info };
    if (L.kq && KQ) {
      const r = KQ.compute([{ key: 'y', from: `${Y}-01`, to }]), V = r.values[0] || {}, lines = r.lines || [];
      const byLab = new Map(); for (const l of lines) { const k = nk(l.vn); if (!k) continue; (byLab.get(k) || byLab.set(k, []).get(k)).push(l); }
      const C = B.sheets[L.kq.name].cells, labs = [];
      for (let rr = L.kq.hr + 1; rr <= B.sheets[L.kq.name].mr; rr++) { const t = (C[colS(L.kq.lab) + rr] || {}).v; if (t != null && nk(t) && !/khoản mục.*tiếng việt/i.test(String(t))) labs.push([rr, nk(t)]); }
      // độ lệch dòng phổ biến giữa sheet và mẫu KQKD (mẫu có tiêu đề dài hơn) → chọn dòng mẫu cùng tên gần nhất
      const cnt = new Map(); for (const [rr, k] of labs) for (const l of byLab.get(k) || []) cnt.set(l.row - rr, (cnt.get(l.row - rr) || 0) + 1);
      const off = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
      for (const [rr, k] of labs) { const c = byLab.get(k); if (!c) { info.unmatched.push(rr); continue; } const l = c.reduce((b, x) => Math.abs(x.row - rr - off) < Math.abs(b.row - rr - off) ? x : b);
        if (Math.abs(l.row - rr - off) > 40) { info.unmatched.push(rr); continue; }
        const a = colS(L.kq.val) + rr, cell = C[a]; if (cell && cell.f != null) continue; /* không ghi đè ô công thức của sheet KQKD */
        if (!isNum(V[l.row])) continue; ov[L.kq.name + '!' + a] = V[l.row]; src[L.kq.name + '!' + a] = 'ledger'; info.kqRows++; }
      info.kqHead = `TH ${Y} (đến ${to.slice(5)}/${Y})`;
    }
    if (L.tax && L.tax.cur) {
      const S = B.sheets[L.tax.name], C = S.cells;
      for (let rr = L.tax.hr + 1; rr <= S.mr; rr++) {
        const a = colS(L.tax.cur) + rr, cell = C[a]; if (cell && cell.f != null) continue;
        const u = L.tax.acc ? String((C[colS(L.tax.acc) + rr] || {}).v ?? '').replace(/\D/g, '') : '', b = (/^\s*(\d{4,})/.exec(String((C['B' + rr] || {}).v ?? '')) || [])[1] || '';
        const code = u.length >= 4 ? u : b; if (!code) continue;
        const x = get(`SELECT sum(amount) a FROM entries WHERE acc_debit>=? AND acc_debit<? AND acc_credit>='11' AND acc_credit<'12' AND ym>=? AND ym<=?`, code, code + '~', `${Y}-01`, to);
        ov[L.tax.name + '!' + a] = Math.round(((x && x.a) || 0) * 100) / 100; src[L.tax.name + '!' + a] = 'ledger:' + code; info.taxRows++;
      }
    }
    return { ov, src, info };
  }

  // Dựng bảng hiển thị + giá trị cuối cùng của mọi ô thay đổi (dùng cho xuất file)
  function build(opt = {}) {
    const B = book(); if (!B) return { empty: true };
    const L = B.layout, Y = L.main.Y, ms = months(Y), c0 = cfg();
    const hd = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String((B.sheets[L.main.name].cells[colS(L.main.cur) + L.main.hr] || {}).v || '')), hm = hd ? `${hd[3]}-${hd[2].padStart(2, '0')}` : null;
    const want = opt.to || c0.to || hm, to = ms.includes(want) ? want : ms.includes(hm) ? hm : ms[ms.length - 1] || null;
    // cột năm hiện tại: ô trống mà cột năm trước có công thức nội bộ → kéo công thức sang (ô có số trong file giữ nguyên)
    { const S = B.sheets[L.main.name], C = S.cells, cc = colS(L.main.cur), pc = colS(L.main.cur - 1);
      for (let r = L.main.hr + 1; r <= S.mr; r++) { const prev = C[pc + r]; if (C[cc + r] || !prev || prev.f == null || /\[\d+\]|#REF!/.test(prev.f)) continue; C[cc + r] = { f: shiftFormula(prev.f, 1), dv: 1 }; } }
    const lg = ledger(B, L, Y, to), M = manual(), ov = { ...lg.ov }, src = { ...lg.src };
    for (const [k, v] of Object.entries(M)) { ov[k] = v; src[k] = 'manual'; }
    const asOf = to ? `${String(lastDay(to)).padStart(2, '0')}/${to.slice(5)}/${Y}` : null;
    const hdr = {}; if (asOf) hdr[L.main.name + '!' + colS(L.main.cur) + L.main.hr] = asOf; if (L.kq && lg.info.kqHead) hdr[L.kq.name + '!' + colS(L.kq.val) + L.kq.hr] = lg.info.kqHead;
    const E = evaluate(B, ov, false);
    const V = (sh, a) => { const k = sh + '!' + a; if (hdr[k] != null) return hdr[k]; return E.val(sh, a).v; };
    if (opt.raw) return { B, L, V, E, ov, hdr, src };

    // các ô được phép nhập tay: cột năm hiện tại, không phải công thức (hoặc công thức lấy từ file ngoài)
    const inputOf = (sh, a) => { const c = B.sheets[sh].cells[a]; return !c || c.f == null || /\[\d+\]/.test(c.f); };
    const pct = (lab, f) => /tỷ lệ|tỷ suất|margin|tăng trưởng|% *hoàn thành|% *biến động|^%/i.test(lab || '') || (!lab && /-1\s*$/.test(f || ''));
    const sheetOut = [];
    // 1) bảng chính
    { const S = B.sheets[L.main.name], C = S.cells, cols = L.main.cols, rows = [];
      for (let r = L.main.hr + 1; r <= S.mr; r++) {
        const a = (C['A' + r] || {}).v, b = (C['B' + r] || {}).v; const vals = {}; let any = false;
        for (const o of cols) { const ad = colS(o.c) + r, v = V(L.main.name, ad), k = L.main.name + '!' + ad, cell = C[ad];
          const inp = o.kind === 'cur' && b != null && inputOf(L.main.name, ad) && (!!cell || cols.some(q => q.kind !== 'cur' && isNum(V(L.main.name, colS(q.c) + r))));
          if (v != null && v !== '') any = true;
          vals[o.c] = { v: typeof v === 'string' && !isNaN(+v) && v.trim() !== '' ? +v : v, s: src[k] || (o.kind === 'cur' && cell && cell.f != null && E.val(L.main.name, ad).d ? (cell.dv ? 'fill' : 'calc') : null), in: inp || undefined, file: inp && cell ? cell.v ?? null : undefined, st: E.stale.has(k) || undefined }; }
        if (!any && a == null && b == null) continue;
        const f = (C[colS(L.main.cur) + r] || C[colS(L.main.cur - 1) + r] || {}).f;
        rows.push({ r, a: a != null ? String(a) : '', b: b != null ? String(b) : '', pct: pct(norm(b ?? a), f), cells: vals });
      }
      sheetOut.push({ key: 'main', name: L.main.name, unit: 'tr$', cols: cols.map(o => ({ c: o.c, label: o.kind === 'cur' && asOf ? asOf : o.label, kind: o.kind })), rows }); }
    // 2) nộp thuế
    if (L.tax) { const S = B.sheets[L.tax.name], C = S.cells, cols = [...L.tax.years.map(o => ({ c: o.c, label: String(o.y), kind: o.y === Y ? 'cur' : o.y < Y ? 'hist' : 'plan' })), ...(L.tax.tot ? [{ c: L.tax.tot, label: 'Cộng', kind: 'tot' }] : [])], rows = [];
      for (let r = L.tax.hr + 1; r <= S.mr; r++) {
        const a = (C['A' + r] || {}).v, lab = (C[colS(L.tax.lab) + r] || {}).v ?? (C['B' + r] || {}).v; if (lab == null) continue;
        const vals = {}; for (const o of cols) { const ad = colS(o.c) + r, k = L.tax.name + '!' + ad, cell = C[ad], inp = o.kind === 'cur' && inputOf(L.tax.name, ad);
          vals[o.c] = { v: V(L.tax.name, ad), s: src[k] || (o.kind === 'cur' && cell && cell.f != null && E.val(L.tax.name, ad).d ? 'calc' : null), in: inp || undefined, file: inp && cell ? cell.v ?? null : undefined }; }
        rows.push({ r, a: a != null && !/^=/.test(String(a)) ? String(E.val(L.tax.name, 'A' + r).v ?? '') : '', b: String(lab), acc: (C['B' + r] || {}).v != null ? String(C['B' + r].v) : '', cells: vals });
      }
      sheetOut.push({ key: 'tax', name: L.tax.name, unit: 'USD', cols, rows }); }
    // 3) KQKD năm hiện tại
    if (L.kq) { const S = B.sheets[L.kq.name], C = S.cells, rows = [], vc = L.kq.val;
      for (let r = L.kq.hr + 1; r <= S.mr; r++) { const lab = (C[colS(L.kq.lab) + r] || {}).v; if (lab == null) continue; if (/khoản mục.*tiếng việt/i.test(String(lab))) continue;
        const ad = colS(vc) + r, k = L.kq.name + '!' + ad, cell = C[ad];
        rows.push({ r, a: String((C['A' + r] || {}).v ?? ''), b: String(lab), pct: /margin|tỷ suất|tỷ lệ/i.test(String(lab)), cells: { [vc]: { v: V(L.kq.name, ad), s: src[k] || null, in: inputOf(L.kq.name, ad) || undefined, file: cell ? cell.v ?? null : null } } }); }
      sheetOut.push({ key: 'kq', name: L.kq.name, unit: 'USD', cols: [{ c: vc, label: lg.info.kqHead || L.kq.head, kind: 'cur' }], rows }); }
    return { file: B.name, at: B.at, Y, to, months: ms, asOf, info: lg.info, nManual: Object.keys(M).length, sheets: sheetOut, kqMapped: !!(KQ && KQ.maps && KQ.maps().length) };
  }

  // Xuất: vá trực tiếp file gốc (giữ định dạng, công thức, liên kết) – ghi số mới vào các ô đã đổi, Excel tính lại khi mở
  function exportBuf(opt) {
    const X = build({ raw: true, to: (opt || {}).to }); if (!X.B) throw new Error('Chưa nạp file chỉ tiêu');
    const raw = getS('file'); if (!raw) throw new Error('Thiếu file gốc – nạp lại file');
    const { B, V } = X, changes = {};
    for (const sh of B.names) for (const [a, c] of Object.entries(B.sheets[sh].cells)) if (c.dv) (changes[sh] = changes[sh] || {})[a] = { f: c.f, v: V(sh, a) };
    for (const sh of B.names) { const S = B.sheets[sh]; for (const [a, c] of Object.entries(S.cells)) { if (c.dv) continue; const v = V(sh, a); if (v !== (c.v ?? null) && !(isNum(v) && isNum(c.v) && Math.abs(v - c.v) < 1e-9)) (changes[sh] = changes[sh] || {})[a] = v; } }
    for (const k of [...Object.keys(X.ov), ...Object.keys(X.hdr)]) { const i = k.lastIndexOf('!'), sh = k.slice(0, i), a = k.slice(i + 1); if (B.sheets[sh] && (B.sheets[sh].cells[a] || {}).dv) continue; (changes[sh] = changes[sh] || {})[a] = V(sh, a); }
    return patchXlsx(Buffer.from(raw), changes);
  }

  return { importBook, build: o => build(o || {}), setCfg, setManual, exportBuf, has: () => !!book() };
}

// ---------- Vá XML ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function patchXlsx(buf, changes) {
  const z = XLSX.CFB.read(buf, { type: 'buffer' }), get = p => { const f = XLSX.CFB.find(z, p); return f ? Buffer.from(f.content).toString('utf8') : null; };
  const put = (p, s) => { const f = XLSX.CFB.find(z, p); f.content = Buffer.from(s, 'utf8'); f.size = f.content.length; };
  const wbx = get('/xl/workbook.xml'), rels = get('/xl/_rels/workbook.xml.rels') || '';
  const rid = {}; for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) { const id = (/\bId="([^"]+)"/.exec(m[0]) || [])[1], t = (/\bTarget="([^"]+)"/.exec(m[0]) || [])[1]; if (id && t) rid[id] = t.replace(/^\/?xl\//, '').replace(/^\//, ''); }
  const unx = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  let n = 0;
  for (const m of wbx.matchAll(/<sheet\b[^>]*>/g)) {
    const name = unx((/\bname="([^"]*)"/.exec(m[0]) || [])[1] || ''), id = (/\br:id="([^"]+)"/.exec(m[0]) || [])[1], ch = changes[name]; if (!ch || !id || !rid[id]) continue;
    const p = '/xl/' + rid[id]; let x = get(p); if (!x) continue;
    for (const [a, v0] of Object.entries(ch)) { if (v0 && typeof v0 === 'object') { const fv = isNum(v0.v) ? `<v>${v0.v}</v>` : '', cx = `<c r="${a}"><f>${esc(v0.f)}</f>${fv}</c>`; let hit = false;
        x = x.replace(new RegExp(`<c r="${a}"(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</c>)`), (all, attrs = '') => { hit = true; return `<c r="${a}"${(attrs || '').replace(/\st="[^"]*"/, '')}><f>${esc(v0.f)}</f>${fv}</c>`; });
        if (!hit) x = insertCell(x, a, cx); n++; continue; }
      const v = v0, cx = cellXml(a, v); let hit = false;
      x = x.replace(new RegExp(`<c r="${a}"(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</c>)`), (all, attrs = '', inner = '') => { hit = true; const f = (/<f\b[^>]*\/>|<f\b[^>]*>[\s\S]*?<\/f>/.exec(inner) || [''])[0]; const at = (attrs || '').replace(/\st="[^"]*"/, '');
        if (v == null || v === '') return f ? `<c r="${a}"${at}>${f}</c>` : `<c r="${a}"${at}/>`;
        if (typeof v === 'number') return `<c r="${a}"${at}>${f}<v>${v}</v></c>`;
        return f ? `<c r="${a}"${at} t="str">${f}<v>${esc(v)}</v></c>` : `<c r="${a}"${at} t="inlineStr"><is><t>${esc(v)}</t></is></c>`; });
      if (!hit && cx) x = insertCell(x, a, cx); n++; }
    put(p, x);
  }
  // Excel tính lại toàn bộ khi mở file
  let w2 = wbx; if (/<calcPr\b/.test(w2)) w2 = w2.replace(/<calcPr\b([^>]*?)(\/?)>/, (s, at, sl) => `<calcPr${at.replace(/\sfullCalcOnLoad="[^"]*"/, '')} fullCalcOnLoad="1"${sl}>`); else w2 = w2.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>');
  put('/xl/workbook.xml', w2);
  return { buf: Buffer.from(XLSX.CFB.write(z, { type: 'buffer', fileType: 'zip', compression: true })), n };
}
function cellXml(a, v) { if (v == null || v === '') return null; return typeof v === 'number' ? `<c r="${a}"><v>${v}</v></c>` : `<c r="${a}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`; }
function insertCell(x, a, cx) {
  const P = split(a); const rowRe = new RegExp(`<row r="${P.r}"([^>]*?)(/>|>([\\s\\S]*?)</row>)`);
  if (rowRe.test(x)) return x.replace(rowRe, (all, at, end, inner) => {
    if (end === '/>') return `<row r="${P.r}"${at}>${cx}</row>`;
    const cells = [...inner.matchAll(/<c r="([A-Z]+)\d+"[\s\S]*?(?:\/>|<\/c>)/g)]; let pos = inner.length;
    for (const m of cells) if (colN(m[1]) > P.c) { pos = m.index; break; }
    return `<row r="${P.r}"${at}>${inner.slice(0, pos)}${cx}${inner.slice(pos)}</row>`; });
  // chưa có dòng: chèn đúng thứ tự
  const rows = [...x.matchAll(/<row r="(\d+)"/g)]; const nx = rows.find(m => +m[1] > P.r);
  const rx = `<row r="${P.r}">${cx}</row>`;
  if (nx) return x.slice(0, nx.index) + rx + x.slice(nx.index);
  return x.replace('</sheetData>', rx + '</sheetData>');
}

module.exports = { make, parseBook, detect, evaluate, compile, patchXlsx, shiftFormula, colS, colN, split };
