'use strict';
// Doanh thu chưa thực hiện (viễn thông): tồn kit đã bán chưa kích hoạt + tồn gói cước còn dùng sang kỳ sau.
// Nguồn: file có sheet "12. KIT STOCK" (KIT_TYPE, QYT, LAST_UPDATE_DATE) và "Total stock for YYYYMM" (GOI_CUOC, SL_GOI, GIA_GOI, NGAY_KICH_HOAT, NGAY_HET_HAN, GHI_CHU).
// Sheet "Kit" (báo cáo tồn kit kỳ trước, cột Type of Kit / Balance at Basic account when active) nếu có ⇒ học đơn giá kit. Kit chưa có đơn giá ⇒ mặc định 1 USD.
// Tồn gói: G = số ngày sử dụng (hết hạn − đăng ký; 31–35 ngày tính 30 như mẫu), H = số ngày sử dụng kỳ sau (hết hạn − ngày đầu kỳ sau),
// I = H × (giá / G) × số lượng = doanh thu chưa thực hiện; K = số lượng × giá; J = K − I. Tuỳ chọn bỏ gói dưới 8 / 16 ngày.
// Tồn thẻ cào active (bảng Năm kích hoạt × mệnh giá, cột Chiết khấu %): giá trị sau chiết khấu; chiết khấu sửa được theo năm.
const s = v => String(v ?? '').trim(), r2 = v => Math.round((v || 0) * 100) / 100;
const nk = h => s(h).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
const num = v => { if (typeof v === 'number') return v; const t = s(v).replace(/,/g, ''); return t === '' ? 0 : +t || 0; };
const DEF = { defPrice: 1, std: 30, stdMax: 35, minDays: 0 };
// ngày: chuỗi "2026/12/02 12:12:00", "2026-12-02", "02/12/2026" hoặc số ngày Excel ⇒ 'YYYY-MM-DD'
function dt(v) {
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10);
  const t = s(v); let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return '';
}
const dn = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5;
const mEnd = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const prevYm = ym => { let [y, m] = ym.split('-').map(Number); m--; if (!m) { m = 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };

function make(db, all, get) {
  db.exec(`CREATE TABLE IF NOT EXISTS ur_snap (ym TEXT PRIMARY KEY, as_of TEXT, file TEXT, at TEXT, kit TEXT, pkg TEXT)`);
  try { db.exec(`ALTER TABLE ur_snap ADD COLUMN card TEXT`); } catch { /* đã có */ } // tồn thẻ cào active: { den: [mệnh giá], rows: [{ y, c: [số thẻ theo mệnh giá], d: chiết khấu trong file }], file }
  const getS = k => { try { return JSON.parse((get(`SELECT v FROM settings WHERE k=?`, k) || {}).v || 'null'); } catch { return null; } };
  const setS = (k, v) => db.prepare(`INSERT INTO settings(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`).run(k, JSON.stringify(v));
  const cfg = () => ({ ...DEF, ...(getS('ur_cfg') || {}) }), prices = () => getS('ur_price') || {}, discs = () => getS('ur_disc') || {};

  const hdr = (aoa, keys) => { for (let i = 0; i < Math.min(aoa.length, 30); i++) { const r = (aoa[i] || []).map(nk); const ix = keys.map(k => r.findIndex(c => k.includes(c))); if (ix.every(x => x >= 0)) return { i, ix }; } return null; };

  // sheets: { tên sheet: aoa (raw) }
  function importBook(sheets, file, asOfIn) {
    const names = Object.keys(sheets), kN = names.find(n => /kit\s*stock/i.test(n)), pN = names.find(n => /total\s*stock/i.test(n)), prN = names.find(n => /^\s*kit\s*$/i.test(n));
    // thẻ cào: sheet có dòng tiêu đề "Năm kích hoạt" + các cột mệnh giá (số) + "Chiết khấu %"
    let card = null, cardDate = '';
    for (const n of names) { const A = sheets[n], hi = A.findIndex((r, i) => i < 30 && (r || []).some(c => nk(c) === 'namkichhoat')); if (hi < 0) continue;
      const H = A[hi].map(nk), iy = H.indexOf('namkichhoat'), iT = H.findIndex(c => c === 'tongthe'), iD = H.findIndex(c => c.startsWith('chietkhau'));
      const dc = []; for (let c = iy + 1; c < (iT > 0 ? iT : A[hi].length); c++) { const v = num(A[hi][c]); if (v > 0 && s(A[hi][c]) !== '') dc.push([c, v]); }
      const rows = []; for (const r of A.slice(hi + 1)) { const y = s(r[iy]); if (!/^(19|20)\d\d\*?$/.test(y)) { if (rows.length) break; continue; } rows.push({ y: y.replace('*', ''), c: dc.map(([c]) => num(r[c])), d: iD >= 0 ? num(r[iD]) : 0 }); }
      if (!rows.length) continue; card = { den: dc.map(x => x[1]), rows, file: file || '', sheet: n };
      for (const r of A.slice(0, hi)) { const m = (r || []).map(s).join(' ').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) { cardDate = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; break; } }
      break; }
    if (!kN && !pN && !card) throw new Error(`${file || 'File'}: không thấy sheet "KIT STOCK", "Total stock for …" hoặc bảng thẻ cào (cột "Năm kích hoạt")`);
    const kit = new Map(); let pkg = [];
    if (kN) { const A = sheets[kN], h = hdr(A, [['kittype', 'typeofkit', 'kit'], ['qyt', 'qty', 'quantity', 'soluong']]); if (!h) throw new Error(`Sheet "${kN}": không thấy cột KIT_TYPE / QYT`);
      for (const r of A.slice(h.i + 1)) { const t = s(r[h.ix[0]]); if (!t) continue; kit.set(t, (kit.get(t) || 0) + num(r[h.ix[1]])); } }
    if (pN) { const A = sheets[pN], h = hdr(A, [['goicuoc', 'datapacket', 'package'], ['slgoi', 'volume', 'soluong'], ['giagoi', 'price'], ['ngaykichhoat', 'registrationdate'], ['ngayhethan', 'expireddate']]);
      if (!h) throw new Error(`Sheet "${pN}": không thấy cột GOI_CUOC / SL_GOI / GIA_GOI / NGAY_KICH_HOAT / NGAY_HET_HAN`);
      const iN = (A[h.i] || []).map(nk).findIndex(c => c === 'ghichu' || c === 'notes');
      for (const r of A.slice(h.i + 1)) { const p = s(r[h.ix[0]]); if (!p) continue; const reg = dt(r[h.ix[3]]), exp = dt(r[h.ix[4]]); if (!reg || !exp) continue;
        pkg.push({ p, q: num(r[h.ix[1]]), pr: num(r[h.ix[2]]), reg, exp, regT: s(r[h.ix[3]]), expT: s(r[h.ix[4]]), note: iN >= 0 ? s(r[iN]) : '' }); } }
    // kỳ: tên sheet "Total stock for 202701" ⇒ số dư đến 31/12/2026; không có ⇒ cuối tháng của ngày kích hoạt muộn nhất
    let asOf = asOfIn || '';
    if (!asOf && pN) { const m = pN.match(/(20\d\d)[-_ ]?(\d\d)\b/); if (m) asOf = mEnd(prevYm(`${m[1]}-${m[2]}`)); }
    if (!asOf && pkg.length) asOf = mEnd(pkg.map(x => x.reg).sort().at(-1).slice(0, 7));
    // báo cáo thẻ cào "NGÀY 01/01/2027" (đầu ngày) ⇒ số dư 31/12/2026
    if (!asOf && cardDate) asOf = new Date((dn(cardDate) - 1) * 864e5).toISOString().slice(0, 10);
    if (!asOf) throw new Error('Không xác định được kỳ báo cáo – chọn ngày số dư rồi nạp lại');
    // học đơn giá kit từ sheet "Kit" (nếu có): cột Type of Kit + Balance at Basic account when active
    let learned = 0;
    if (prN) { const A = sheets[prN], h = hdr(A, [['typeofkit', 'kittype'], ['balanceatbasicaccountwhenactive', 'price', 'dongia', 'unitprice']]);
      if (h) { const P = prices(); for (const r of A.slice(h.i + 1)) { const t = s(r[h.ix[0]]), v = r[h.ix[1]]; if (!t || /^total$/i.test(t) || v === '' || v == null || isNaN(num(v))) continue; if (!(t in P)) { P[t] = num(v); learned++; } } setS('ur_price', P); } }
    const ym = asOf.slice(0, 7), old = get(`SELECT kit, pkg, card FROM ur_snap WHERE ym=?`, ym);
    // chỉ nạp 1 trong 2 sheet ⇒ giữ phần còn lại của kỳ đã có
    const kitArr = kN ? [...kit].map(([t, q]) => ({ t, q })) : old ? JSON.parse(old.kit || '[]') : [];
    if (!pN && old) pkg = JSON.parse(old.pkg || '[]');
    const cardS = card ? JSON.stringify(card) : old ? old.card || null : null, files = [kN || pN ? file : '', card ? file : ''].filter(Boolean);
    const fileS = old && !(kN || pN) ? [...new Set([...(get(`SELECT file FROM ur_snap WHERE ym=?`, ym).file || '').split(' + ').filter(Boolean), ...files])].join(' + ') : files.join(' + ') || file || '';
    db.prepare(`INSERT INTO ur_snap(ym, as_of, file, at, kit, pkg, card) VALUES(?,?,?,?,?,?,?) ON CONFLICT(ym) DO UPDATE SET as_of=excluded.as_of, file=excluded.file, at=excluded.at, kit=excluded.kit, pkg=excluded.pkg, card=excluded.card`)
      .run(ym, asOf, fileS, new Date().toISOString().slice(0, 19).replace('T', ' '), JSON.stringify(kitArr), JSON.stringify(pkg), cardS);
    return { ym, asOf, kit: kN ? kitArr.length : 0, kitQty: kN ? kitArr.reduce((a, x) => a + x.q, 0) : 0, pkg: pN ? pkg.length : 0, card: card ? card.rows.length : 0, cardQty: card ? card.rows.reduce((a, r) => a + r.c.reduce((q, v) => q + v, 0), 0) : 0, learned, replaced: !!old };
  }

  function report(o = {}) {
    const C = cfg(), P = prices(), periods = all(`SELECT ym, as_of asOf, file, at FROM ur_snap ORDER BY ym DESC`);
    const ym = o.ym && periods.some(p => p.ym === o.ym) ? o.ym : (periods[0] || {}).ym;
    const minDays = o.minDays != null ? +o.minDays : C.minDays;
    if (!ym) return { periods, ym: null, cfg: C, prices: P, minDays };
    const S = get(`SELECT * FROM ur_snap WHERE ym=?`, ym), asOf = S.as_of, d1 = dn(asOf) + 1;
    const kit = JSON.parse(S.kit || '[]').map(x => { const has = x.t in P, pr = has ? +P[x.t] : C.defPrice; return { t: x.t, q: x.q, pr, def: !has, amt: r2(x.q * pr) }; }).sort((a, b) => a.t.localeCompare(b.t));
    const pkgAll = JSON.parse(S.pkg || '[]').map(x => { const diff = dn(x.exp) - dn(x.reg), G = diff > C.std && diff <= C.stdMax ? C.std : diff, H = Math.min(Math.max(0, dn(x.exp) - d1), G),
      K = x.q * x.pr, I = G > 0 ? H * (x.pr / G) * x.q : 0; return { ...x, diff, G, H, I, J: K - I, K }; }).sort((a, b) => a.reg.localeCompare(b.reg) || a.exp.localeCompare(b.exp) || a.p.localeCompare(b.p));
    const pkg = pkgAll.filter(x => x.G >= minDays), ex = pkgAll.filter(x => x.G < minDays), sum = (L, k) => L.reduce((a, x) => a + x[k], 0);
    const byDays = {}; for (const x of pkgAll) { const b = byDays[x.G] || (byDays[x.G] = { G: x.G, n: 0, q: 0, I: 0 }); b.n++; b.q += x.q; b.I += x.I; }
    const byPkg = new Map(); for (const x of pkg) { const k = x.p, b = byPkg.get(k) || { p: k, n: 0, q: 0, K: 0, I: 0 }; b.n++; b.q += x.q; b.K += x.K; b.I += x.I; byPkg.set(k, b); }
    const kitTot = { q: sum(kit, 'q'), amt: r2(sum(kit, 'amt')), def: kit.filter(x => x.def).length };
    const pkgTot = { n: pkg.length, q: sum(pkg, 'q'), K: r2(sum(pkg, 'K')), I: r2(sum(pkg, 'I')), J: r2(sum(pkg, 'J')), G: sum(pkg, 'G'), H: sum(pkg, 'H'), F: r2(sum(pkg, 'pr')) };
    // thẻ cào: giá trị = Σ số thẻ × mệnh giá; sau chiết khấu = giá trị × (1 − chiết khấu). Chiết khấu: đã sửa trên phần mềm (theo năm) > trong file
    let card = null; if (S.card) { const Cd = JSON.parse(S.card), D = discs();
      const rows = Cd.rows.map(r => { const q = r.c.reduce((a, v) => a + v, 0), val = r.c.reduce((a, v, i) => a + v * Cd.den[i], 0), adj = r.y in D, d = adj ? +D[r.y] : r.d; return { y: r.y, c: r.c, q, val, d0: r.d, d, adj, net: val - val * d }; });
      const tq = rows.reduce((a, r) => a + r.q, 0); rows.forEach(r => { r.w = tq ? r.q / tq : 0; });
      card = { den: Cd.den, rows, file: Cd.file, q: tq, val: r2(rows.reduce((a, r) => a + r.val, 0)), net: r2(rows.reduce((a, r) => a + r.net, 0)), byDen: Cd.den.map((d, i) => { const q = rows.reduce((a, r) => a + r.c[i], 0); return { d, q, val: q * d, w: tq ? q / tq : 0 }; }) }; }
    return { periods, ym, asOf, file: S.file, at: S.at, cfg: C, prices: P, minDays, kit, kitTot, pkg, pkgTot, card,
      excl: { n: ex.length, q: sum(ex, 'q'), I: r2(sum(ex, 'I')) }, byDays: Object.values(byDays).sort((a, b) => a.G - b.G), byPkg: [...byPkg.values()].sort((a, b) => b.I - a.I),
      total: r2(kitTot.amt + pkgTot.I + (card ? card.net : 0)) };
  }
  // đơn giá kit: { type: price | null (xoá ⇒ về mặc định) }
  function setPrices(m) { const P = prices(); for (const [k, v] of Object.entries(m || {})) { if (v === null || v === '') delete P[k]; else P[k] = +v; } setS('ur_price', P); return P; }
  // chiết khấu thẻ cào theo năm kích hoạt (tỷ lệ 0–1): { năm: tỷ lệ | null (xoá ⇒ về số trong file) }
  function setDisc(m) { const D = discs(); for (const [k, v] of Object.entries(m || {})) { if (v === null || v === '') delete D[k]; else D[k] = +v; } setS('ur_disc', D); return D; }
  function setCfg(o) { const c = { ...cfg(), ...(o || {}) }; setS('ur_cfg', c); return c; }
  function remove(ym) { return db.prepare(`DELETE FROM ur_snap WHERE ym=?`).run(ym).changes; }
  return { importBook, report, setPrices, setDisc, setCfg, remove };
}
module.exports = { make, dt };
