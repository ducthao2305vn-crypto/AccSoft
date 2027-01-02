'use strict';
// Kê khai thuế & phí hàng tháng theo mẫu Tax_Fee_Monthly của đơn vị:
//  DM   = danh mục (showroom → mã huyện, dịch vụ & mã hàng → nhóm doanh thu / Sales Region / Key2, chi nhánh → khoá, dịch vụ trả sau → Sales Region)
//  DT   = doanh thu BCCS (cột A–O), PAY = doanh thu payment theo hoá đơn (cột A–Q), MANUAL = nhập tay, ERP_O = kết quả hoạt động ERP theo tháng
//  REVENUE = A/ thuế dịch vụ, B/ phí viễn thông, C/ thuế lợi tức, D/ phí quản lý (+ WHT) và so sánh với ERP.
// Bố cục REVENUE (dòng, mã Sales Region, nguồn số liệu, thuế suất, mẫu bút toán) đọc từ chính file mẫu khi nạp – không gắn cứng trong phần mềm.
const s = v => String(v ?? '').trim(), r2 = v => Math.round((v || 0) * 100) / 100;
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const t = s(v).replace(/,/g, ''); return t === '' ? 0 : +t || 0; };
const isNum = v => typeof v === 'number' || (/^-?\d+(\.\d+)?$/.test(s(v)));
const DMY = t => { const m = s(t).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };

// ---------- danh mục ----------
function parseDM(A) {
  const hy = {}, prod = {}, key2 = {}, br = {}, svc = {}, codes = [];
  for (const r of A.slice(1)) {
    if (s(r[0])) hy[s(r[0])] = s(r[2]);
    const k = s(r[3]) + s(r[4]); if (s(r[4]) !== '' || s(r[3]) !== '') { if (!(k in prod)) prod[k] = { g: s(r[6]), j: s(r[9]), k: s(r[10]), l: s(r[11]) }; }
    if (s(r[4]) !== '' && !(s(r[4]) in key2)) key2[s(r[4])] = s(r[12]);
    if (s(r[14])) { if (!(s(r[14]) in br)) br[s(r[14])] = s(r[16]); }
    if (s(r[18])) { if (!(s(r[18]) in svc)) svc[s(r[18])] = s(r[19]); }
    if (s(r[23])) codes.push({ code: s(r[23]), name: s(r[24]), vn: s(r[25]) });
  }
  return { hy, prod, key2, br, svc, codes };
}

// ---------- DT (BCCS) ----------
function parseDT(A) {
  const hi = A.findIndex(r => (r || []).some(c => /^line$/i.test(s(c))) && (r || []).some(c => /tipo de servi/i.test(s(c)) || /lo.i d.ch v/i.test(s(c))));
  if (hi < 0) return null;
  let from = '', to = ''; for (const r of A.slice(0, hi)) { const t = (r || []).map(s).join(' '); const m = t.match(/from date:\s*(\d{1,2}\/\d{1,2}\/\d{4}).*?to date:\s*(\d{1,2}\/\d{1,2}\/\d{4})/i); if (m) { from = DMY(m[1]); to = DMY(m[2]); } }
  const rows = []; let shop = '', svc = '', total = null;
  for (let i = hi + 1; i < A.length; i++) { const r = A[i] || [], a = r[0];
    if (s(a) === '' && s(r[1]) === '' && !num(r[10])) continue;
    if (/^total$/i.test(s(a))) { total = num(r[10]); break; }
    if (/^\(\d+\)$/.test(s(a))) continue; // dòng đánh số cột
    if (typeof a === 'string' && /^(BC|BR|VT|DI)/.test(a)) shop = a;
    if (isNum(a) && s(a) !== '') { rows.push({ shop, svc, code: s(r[1]), name: s(r[2]), qty: num(r[3]), price: num(r[4]), sub: num(r[5]), disc: num(r[6]), net: num(r[7]), vatR: num(r[8]), vat: num(r[9]), k: num(r[10]), prog: s(r[14]) }); }
    else svc = s(a);
  }
  return { from, to, rows, total };
}
// ---------- PAY ----------
function parsePAY(A) {
  const hi = A.findIndex(r => (r || []).some(c => /^pay date$/i.test(s(c))) && (r || []).some(c => /^service$/i.test(s(c))));
  if (hi < 0) return null;
  let from = '', to = ''; for (const r of A.slice(0, hi)) { const t = (r || []).map(s).join(' '); const m = t.match(/from date:\s*(\d{1,2}\/\d{1,2}\/\d{4}).*?to date:\s*(\d{1,2}\/\d{1,2}\/\d{4})/i); if (m) { from = DMY(m[1]); to = DMY(m[2]); } }
  const H = A[hi].map(s), iSvc = H.findIndex(c => /^service$/i.test(c));
  let h2 = hi + 1; const H2 = (A[h2] || []).map(s); const iTot = H2.findIndex(c => /^total amount$/i.test(c)), iInv = H2.findIndex(c => /^invoice no$/i.test(c));
  const K = iTot >= 0 ? iTot : 10;
  const rows = []; let branch = '', center = '', grand = null;
  for (let i = h2 + 1; i < A.length; i++) { const r = A[i] || [], a = r[0]; if (s(a) === '' && !num(r[K]) && s(r[iSvc]) === '') continue;
    const ta = s(a);
    if (!isNum(a) || ta === '') { if (grand === null) { grand = num(r[K]); center = ta; } if (ta.startsWith('.')) branch = ta; if (/^(Busi|DiLS)/.test(ta)) center = ta; continue; }
    rows.push({ branch, center, date: s(r[1]), contract: s(r[2]), sub: s(r[3]), cust: s(r[4]), k: num(r[K]), inv: iInv >= 0 ? s(r[iInv]) : '', svc: s(r[iSvc]) });
  }
  return { from, to, rows, grand };
}
// ---------- ERP_O ----------
function parseERP(A, ym) {
  const hi = A.findIndex(r => (r || []).some(c => /^category$/i.test(s(c))) && (r || []).some(c => /^type$/i.test(s(c))));
  if (hi < 0) return null;
  const H = A[hi].map(s), iT = H.findIndex(c => /^type$/i.test(c)), iC = H.findIndex(c => /^category$/i.test(c)), M = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const cols = {}; H.forEach((h, c) => { const m = h.match(/^([A-Z]{3})\s+(\d{4})$/i); if (m && M.includes(m[1].toUpperCase())) cols[`${m[2]}-${String(M.indexOf(m[1].toUpperCase()) + 1).padStart(2, '0')}`] = c; });
  const out = {}; for (const [y, c] of Object.entries(cols)) { if (ym && y !== ym) continue; const L = []; let sec = '';
    for (const r of A.slice(hi + 1)) { const cat = s(r[iC]); if (!cat) continue; if (/^total /i.test(cat)) { sec = cat; L.push({ type: '', cat, sec, v: num(r[c]), tot: true }); continue; } L.push({ type: s(r[iT]), cat, sec, v: num(r[c]) }); }
    out[y] = L; }
  return out;
}
// ---------- MANUAL ----------
function parseManual(A) {
  const hi = A.findIndex(r => (r || []).some(c => /^category$/i.test(s(c))) && (r || []).some(c => /^amount$/i.test(s(c))));
  if (hi < 0) return null; const H = A[hi].map(s), iN = H.findIndex(c => /^no$/i.test(c)), iT = H.findIndex(c => /^type$/i.test(c)), iA = H.findIndex(c => /^amount$/i.test(c)), iE = H.findIndex(c => /^notes?$/i.test(c));
  return A.slice(hi + 1).map((r, i) => ({ row: hi + 2 + i, code: s(r[iN]), name: s(r[iT]), amt: num(r[iA]), note: iE >= 0 ? s(r[iE]) : '' })).filter(x => x.code || x.name);
}
// ---------- bố cục REVENUE (đọc từ công thức) ----------
function parseLayout(ws, XLSX) {
  const cell = a => ws[a] || {}, F = a => s(cell(a).f), V = a => cell(a).v;
  const rate = (a, def) => { const m = F(a).match(/\*\s*([\d.]+)\s*%/); return m ? +m[1] / 100 : def; };
  const rows = []; const ref = XLSX.utils.decode_range(ws['!ref']);
  for (let r = 0; r <= ref.e.r; r++) rows.push(r + 1);
  const find = re => rows.find(r => re.test(s(V('B' + r)))), sec = [];
  const srcOf = f => /P_SALE/.test(f) ? 'pay' : /DT_KEY2\s*,\s*"Fee"/i.test(f) ? 'dtFee' : /DT_SALE/.test(f) ? 'dt' : /M_SALE/.test(f) ? 'man' : '';
  const lines = (r0, r1) => { const L = []; for (let r = r0; r <= r1; r++) { const code = s(V('G' + r)) || s(V('B' + r)), name = s(V('C' + r)), f = F('E' + r); if (!name || !f) continue; L.push({ row: r, code, name, src: srcOf(f), minusOther: /-\s*E\d+\s*$/.test(f) && /DT_SALE/.test(f) }); } return L; };
  const rB = find(/^B\//), rBt = rows.find(r => r > rB && /^Total revenue service$/i.test(s(V('B' + r)))), rC = find(/^C\//), rCt = rows.find(r => r > rC && /^Total revenue\s*$/i.test(s(V('B' + r)))), rD = find(/^D\//);
  const rBf = rows.find(r => r > rB && /Telecom/i.test(s(V('B' + r))) && /\*/.test(F('E' + r))), rCf = rows.find(r => r > rC && /tax/i.test(s(V('B' + r))) && /ROUND/i.test(F('E' + r)) && r > rCt), rDf = rows.find(r => r > rD && /management fee/i.test(s(V('B' + r))) && /ROUND/i.test(F('E' + r))), rW = rows.find(r => r > rD && /WHT/i.test(s(V('B' + r))));
  const rA = find(/^A\//), rAt = rows.find(r => r > rA && /^Total revenue service$/i.test(s(V('B' + r)))), rAf = rAt + 1;
  const aLines = []; for (let r = rA + 2; r < rAt; r++) if (s(V('C' + r))) aLines.push({ row: r, name: s(V('C' + r)), f: F('E' + r) });
  const bLines = lines(rB + 2, rBt - 1), cLines = lines(rC + 3, rCt - 3).filter(l => l.code && !/^total/i.test(l.name));
  // dòng roaming ở phần A lấy theo mã của một dòng phần C (E11 = SUMIF(M_SALE, G38&"_"&C38 …))
  const aOut = aLines.map(l => { const f = l.f; let kind = 'x';
    if (/^\+?J5$/.test(f) || /^\+?J3$/.test(f)) kind = 'cardAll'; else if (/^-J4$/.test(f)) kind = 'cardOEneg'; else if (/^\+?J8$/.test(f)) kind = 'payX'; else if (/^\+?J9$/.test(f)) kind = 'payOE';
    else if (/^\+?J6\+J7$/.test(f)) kind = 'otherAll'; else if (/^-J7$/.test(f)) kind = 'otherOEneg'; else if (/E\d+\+E\d+/.test(f)) { const m = f.match(/E(\d+)\+E(\d+)/g); kind = 'sumB'; l.refs = (f.match(/E(\d+)/g) || []).map(x => +x.slice(1)); }
    else if (/M_SALE/.test(f)) { kind = 'man'; const m = f.match(/G(\d+)&/); l.codeRow = m ? +m[1] : 0; }
    return { ...l, kind }; });
  for (const l of aOut) { if (l.kind === 'sumB') l.codes = l.refs.map(r => (bLines.find(b => b.row === r) || {}).code).filter(Boolean); if (l.kind === 'man') l.code = s(V('G' + l.codeRow)) || s(V('B' + l.codeRow)); delete l.f; }
  // loại trừ khỏi doanh thu tính phí quản lý: MANUAL!Dxx trong công thức dòng Total Revenue phần D
  const rD1 = rows.find(r => r > rD && /^total revenue$/i.test(s(V('C' + r)))), exRows = (F('E' + rD1).match(/MANUAL!D(\d+)/g) || []).map(x => +x.split('D')[1]);
  const cardAdd = (F('J' + (rows.find(r => /^ALL$/i.test(s(V('H' + r)))) || 0)).match(/MANUAL!D(\d+)/) || [])[1];
  const elec = (F('E' + (rD1 + 1)).match(/E(\d+)/) || [])[1], elecCode = elec ? s(V('G' + elec)) || s(V('B' + elec)) : '';
  const je = {}; for (const [k, r] of [['st', rAf], ['pt', rCf], ['mf', rDf], ['wht', rW]]) if (r) je[k] = { desc: s(V('I' + r)), dr: s(V('K' + r)), cr: s(V('L' + r)), tc: s(V('M' + r)) === '0' ? '' : s(V('M' + r)), sr: s(V('N' + r)), bp: s(V('O' + r)) };
  const whtR = (() => { const m = F('E' + rW).match(/\(1-([\d.]+)%\)/); return m ? +m[1] / 100 : 0.1; })();
  return { a: aOut, b: bLines, c: cLines, rates: { st: rate('E' + rAf, 0.05), tf: rate('E' + rBf, 0.02), pt: rate('E' + rCf, 0.005), mf: rate('E' + rDf, 0.02), wht: whtR },
    manEx: exRows, manCard: cardAdd ? +cardAdd : 0, elecCode, je, labels: { a: s(V('B' + rA)), b: s(V('B' + rB)), c: s(V('B' + rC)), d: s(V('B' + rD)) } };
}

function make(db, all, get) {
  db.exec(`CREATE TABLE IF NOT EXISTS tf_month (ym TEXT PRIMARY KEY, dt TEXT, pay TEXT, man TEXT, erp TEXT, src TEXT, at TEXT)`);
  const getS = k => { try { return JSON.parse((get(`SELECT v FROM settings WHERE k=?`, k) || {}).v || 'null'); } catch { return null; } };
  const setS = (k, v) => db.prepare(`INSERT INTO settings(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`).run(k, JSON.stringify(v));
  const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
  const row = ym => get(`SELECT * FROM tf_month WHERE ym=?`, ym);
  const upd = (ym, o) => { const r = row(ym) || {}; const v = { dt: r.dt || null, pay: r.pay || null, man: r.man || null, erp: r.erp || null, src: r.src || '', ...o };
    db.prepare(`INSERT INTO tf_month(ym, dt, pay, man, erp, src, at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(ym) DO UPDATE SET dt=excluded.dt, pay=excluded.pay, man=excluded.man, erp=excluded.erp, src=excluded.src, at=excluded.at`).run(ym, v.dt, v.pay, v.man, v.erp, v.src, now()); };

  // sheets: { tên: aoa }, layoutWs: sheet REVENUE (đối tượng SheetJS, có công thức) nếu có
  function importBook(sheets, file, layout) {
    const res = { file, parts: [] }; let ym = '';
    const names = Object.keys(sheets), pick = re => names.find(n => re.test(n));
    if (layout) { setS('tf_layout', layout); res.parts.push('bố cục REVENUE'); }
    const dmN = pick(/^dm$/i); if (dmN) { const D = parseDM(sheets[dmN]); setS('tf_dm', D); res.parts.push(`danh mục (${Object.keys(D.prod).length} mã hàng)`); }
    let dt = null, pay = null;
    for (const n of names) { if (!dt) { const x = parseDT(sheets[n]); if (x && x.rows.length) { dt = x; dt.sheet = n; } } if (!pay) { const x = parsePAY(sheets[n]); if (x && x.rows.length) { pay = x; pay.sheet = n; } } }
    ym = (dt && dt.to || pay && pay.to || '').slice(0, 7);
    if (!ym) { const rv = sheets[pick(/^revenue$/i)]; if (rv) { const t = rv.slice(0, 5).flat().map(s).join(' '); const m = t.match(/(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)\s*(\d{4})/i); if (m) ym = `${m[2]}-${String(['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'].indexOf(m[1].toUpperCase()) + 1).padStart(2, '0')}`; } }
    if (!ym && !dmN && !layout) throw new Error(`${file}: không nhận ra sheet DT (BCCS), PAY, DM hay REVENUE`);
    if (ym) { const o = {};
      if (dt) { o.dt = JSON.stringify(dt); res.parts.push(`DT ${dt.rows.length} dòng`); }
      if (pay) { o.pay = JSON.stringify(pay); res.parts.push(`PAY ${pay.rows.length} dòng`); }
      const mN = pick(/^manual$/i); if (mN) { const M = parseManual(sheets[mN]); if (M) { const L = getS('tf_layout') || {}; o.man = JSON.stringify(M.map(x => ({ ...x, ex: (L.manEx || []).includes(x.row), card: L.manCard === x.row }))); res.parts.push(`MANUAL ${M.length} dòng`); } }
      const eN = pick(/^erp/i); if (eN) { const E = parseERP(sheets[eN]); if (E) { for (const [y, L] of Object.entries(E)) if (L.some(x => x.v)) { if (y === ym) o.erp = JSON.stringify(L); else if (row(y)) upd(y, { erp: JSON.stringify(L) }); else upd(y, { erp: JSON.stringify(L), src: file }); } res.parts.push(`ERP_O ${Object.keys(E).length} tháng`); } }
      o.src = file; upd(ym, o); }
    res.ym = ym; return res;
  }

  function compute(ym) {
    const L = getS('tf_layout'), D = getS('tf_dm'), R = row(ym); if (!L || !D) return { need: !L ? 'layout' : 'dm' };
    const dt = R && R.dt ? JSON.parse(R.dt) : { rows: [] }, pay = R && R.pay ? JSON.parse(R.pay) : { rows: [] }, man = R && R.man ? JSON.parse(R.man) : [], erp = R && R.erp ? JSON.parse(R.erp) : null;
    // DT: tra danh mục
    const unD = new Map(), unP = new Map();
    const DT = dt.rows.map(x => { const p = D.prod[x.svc + x.code], hy = x.shop in D.hy ? D.hy[x.shop] : null, key2 = D.key2[x.code] || '';
      if (!p && Math.abs(x.k) > 0.005) { const k = x.svc + ' · ' + x.code, u = unD.get(k) || { svc: x.svc, code: x.code, name: x.name, n: 0, k: 0 }; u.n++; u.k += x.k; unD.set(k, u); }
      return { ...x, hy, dv: p ? p.g : null, sale: p ? p.k : null, type: p ? p.l : null, key2, y: p ? (p.g === 'x' ? 0 : x.k) : 0 }; });
    const PAY = pay.rows.map(x => { const hy = x.center in D.br ? D.br[x.center] : null, sale = x.svc in D.svc ? D.svc[x.svc] : null;
      if (!sale && Math.abs(x.k) > 0.005) { const u = unP.get(x.svc) || { svc: x.svc, n: 0, k: 0 }; u.n++; u.k += x.k; unP.set(x.svc, u); }
      return { ...x, hy, sale, w: sale ? x.k : 0 }; });
    const S = (A, f, k) => A.reduce((q, x) => q + (f(x) ? (x[k] || 0) : 0), 0), eq = (a, b) => s(a).toLowerCase() === s(b).toLowerCase();
    const mSum = key => man.reduce((q, x) => q + (eq(x.code + '_' + x.name, key) ? x.amt : 0), 0);
    const erpOf = name => erp ? erp.filter(x => !x.tot && eq(x.cat, name)).reduce((q, x) => q + x.v, 0) : null;
    const J = { card: S(DT, x => x.hy === 'x' && x.dv === 'Scratch Card', 'k'), cardOE: S(DT, x => x.hy === 'OE' && x.dv === 'Scratch Card', 'k'), cardAll: S(DT, x => x.dv === 'Scratch Card', 'k') + (L.manCard ? man.filter(x => x.row === L.manCard || x.card).reduce((q, x) => q + x.amt, 0) : man.filter(x => x.card).reduce((q, x) => q + x.amt, 0)),
      other: S(DT, x => x.hy === 'x' && x.dv === 'OTHER', 'k'), otherOE: S(DT, x => x.hy === 'OE' && x.dv === 'OTHER', 'k'), payOE: -S(PAY, x => x.hy === 'OE', 'w') };
    J.payX = S(PAY, x => x.hy === 'x', 'w') - J.payOE;
    const val = l => { const key = l.code + '_' + l.name; let v = mSum(key);
      if (l.src === 'pay') v += S(PAY, x => eq(x.sale, key), 'k'); else if (l.src === 'dt') v += S(DT, x => eq(x.sale, key), 'y'); else if (l.src === 'dtFee') v += S(DT, x => eq(x.sale, key) && eq(x.key2, 'Fee'), 'y');
      return v; };
    const C = L.c.map(l => { const v = val(l), e = erpOf(l.name); return { ...l, v, erp: e, diff: e == null ? null : v - e }; });
    const cBy = code => C.filter(x => x.code === code).reduce((q, x) => q + x.v, 0);
    const B = L.b.map(l => { let v = val(l); if (l.minusOther) v -= S(DT, x => eq(x.sale, l.code + '_' + l.name), 'y') + mSum(l.code + '_' + l.name); const e = erpOf(l.name); return { ...l, v, erp: e, diff: e == null ? null : v - e }; });
    const A = L.a.map(l => { let v = 0; switch (l.kind) { case 'cardAll': v = J.cardAll; break; case 'cardOEneg': v = -J.cardOE; break; case 'payX': v = J.payX; break; case 'payOE': v = J.payOE; break; case 'otherAll': v = J.other + J.otherOE; break; case 'otherOEneg': v = -J.otherOE; break;
      case 'sumB': v = (l.codes || []).reduce((q, c) => q + B.filter(b => b.code === c).reduce((a, b) => a + b.v, 0), 0); break; case 'man': v = man.reduce((q, x) => q + (x.code === l.code ? x.amt : 0), 0); break; } return { ...l, v }; });
    const rt = L.rates, aTot = A.reduce((q, x) => q + x.v, 0), st = r2(aTot * rt.st), bTot = B.reduce((q, x) => q + x.v, 0) - st, tf = r2(bTot * rt.tf);
    const cTot = C.reduce((q, x) => q + x.v, 0), cNet = cTot - st, pt = r2(cNet * rt.pt), ex = man.filter(x => x.ex).reduce((q, x) => q + x.amt, 0), elec = L.elecCode ? cBy(L.elecCode) : 0;
    const dBase = cNet - ex, dNet = dBase - elec, mf = r2(dNet * rt.mf), wht = mf / (1 - rt.wht) - mf, total = wht + mf + pt + tf + st;
    const erpTot = erp ? (erp.find(x => x.tot && /revenue/i.test(x.cat)) || {}).v : null, cErp = C.reduce((q, x) => q + (x.erp || 0), 0);
    const checks = { dtTotal: dt.total, dtMapped: DT.reduce((q, x) => q + x.y, 0), dtAll: DT.reduce((q, x) => q + x.k, 0), payGrand: pay.grand, payMapped: PAY.reduce((q, x) => q + x.w, 0),
      payLines: C.filter(x => x.src === 'pay').reduce((q, x) => q + x.v, 0), erpTot, cErp };
    return { ym, A, B, C, J, aTot, st, bTot, tf, cTot, cNet, pt, ex, elec, dBase, dNet, mf, wht, total, rates: rt, labels: L.labels, je: L.je, man, erp, checks,
      unD: [...unD.values()].sort((a, b) => Math.abs(b.k) - Math.abs(a.k)), unP: [...unP.values()].sort((a, b) => Math.abs(b.k) - Math.abs(a.k)),
      dt: { from: dt.from, to: dt.to, n: dt.rows.length }, pay: { from: pay.from, to: pay.to, n: pay.rows.length }, src: R ? R.src : '', at: R ? R.at : '', _DT: DT, _PAY: PAY };
  }
  // ERP từ sổ AccSoft: doanh thu theo Sales Region (mã đầu) trong tháng – TK 5*, 7* (Có − Nợ)
  function ledgerByCode(ym) { const L = all(`SELECT coalesce(nullif(trim(sales_region),''),'') sr, sum(CASE WHEN acc_credit GLOB '5*' OR acc_credit GLOB '7*' THEN amount ELSE 0 END) - sum(CASE WHEN acc_debit GLOB '5*' OR acc_debit GLOB '7*' THEN amount ELSE 0 END) v FROM entries WHERE ym=? GROUP BY 1`, ym);
    const M = {}; for (const r of L) { if (!r.sr) continue; const code = r.sr.split(/[-_\s]/)[0]; M[code] = (M[code] || 0) + r.v; } return M; }
  function report(o = {}) { const months = all(`SELECT ym, src, at FROM tf_month ORDER BY ym DESC`), ym = o.ym && months.some(m => m.ym === o.ym) ? o.ym : (months[0] || {}).ym;
    const L = getS('tf_layout'), D = getS('tf_dm'); const base = { months, ym, hasLayout: !!L, hasDm: !!D, dmCodes: D ? D.codes : [], rates: L ? L.rates : null };
    if (!ym || !L || !D) return base; const c = compute(ym), led = ledgerByCode(ym); for (const l of [...c.B, ...c.C]) l.led = led[l.code] != null ? led[l.code] : null;
    const { _DT, _PAY, ...rest } = c; return { ...base, ...rest, hasLedger: Object.keys(led).length > 0 }; }
  function rows(o = {}) { const c = compute(o.ym); return (o.kind === 'pay' ? c._PAY : c._DT) || []; }
  function setManual(ym, lines) { if (!row(ym)) upd(ym, {}); upd(ym, { man: JSON.stringify((lines || []).map(x => ({ code: s(x.code), name: s(x.name), amt: num(x.amt), note: s(x.note), ex: !!x.ex, card: !!x.card, row: x.row || 0 }))) }); return true; }
  function setRates(r) { const L = getS('tf_layout'); if (!L) throw new Error('Chưa có bố cục – nạp file mẫu trước'); L.rates = { ...L.rates, ...r }; setS('tf_layout', L); return L.rates; }
  function remove(ym) { return db.prepare(`DELETE FROM tf_month WHERE ym=?`).run(ym).changes; }
  return { importBook, report, rows, setManual, setRates, remove };
}
module.exports = { make, parseLayout, parseDT, parsePAY, parseDM, parseERP };
