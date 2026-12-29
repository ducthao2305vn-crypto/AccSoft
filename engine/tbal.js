'use strict';
// Trial balance theo ngày: tổng hợp theo tài khoản (cấp 3 → chi tiết) và chi tiết theo đối tượng; sổ cái / chi tiết bút toán của TK hoặc TK × đối tượng.
// Đầu kỳ = luỹ kế mọi bút toán trước ngày "từ" (kể cả số dư đầu kỳ OPENING_BALANCE); phát sinh trong [từ, đến]; cuối kỳ = đầu kỳ + Nợ − Có.
const NOBP = '(không có đối tượng)';
const s = v => String(v ?? '').trim();
const okD = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '';

function make(db, all, get) {
  const pres = a => [...new Set(String(a || '').split(/[,;\s]+/).map(x => x.replace(/[^0-9A-Za-z]/g, '')).filter(Boolean))];
  const like = (col, P) => P.length ? '(' + P.map(p => `${col} LIKE '${p}%'`).join(' OR ') + ')' : '1';
  const rng = o => ({ f: okD(o.from) || '0000-01-01', t: okD(o.to) || '9999-12-31' });
  const names = () => { const m = new Map(); try { for (const r of all(`SELECT acc a, max(name) n FROM fin_mv WHERE ifnull(name,'')<>'' GROUP BY 1`)) m.set(r.a, r.n); } catch { } /* tên TK từ sổ số dư tháng (nhanh) */
    if (!m.size) for (const r of all(`SELECT acc_debit a, max(acc_debit_name) n FROM entries WHERE ifnull(acc_debit_name,'')<>'' GROUP BY 1 UNION ALL SELECT acc_credit, max(acc_credit_name) FROM entries WHERE ifnull(acc_credit_name,'')<>'' GROUP BY 1`)) if (r.a && !m.has(r.a)) m.set(r.a, r.n);
    return m; };
  const split = v => ({ dr: v > 0.004 ? v : 0, cr: v < -0.004 ? -v : 0 });
  const row = (o, x) => { const cb = x.ob + x.dr - x.cr, ob = split(x.ob), c = split(cb); return { ...o, obDr: ob.dr, obCr: ob.cr, dr: x.dr, cr: x.cr, cbDr: c.dr, cbCr: c.cr, ob: x.ob, cb }; };
  const zero = r => Math.abs(r.ob) < 0.005 && Math.abs(r.dr) < 0.005 && Math.abs(r.cr) < 0.005;

  // số liệu theo TK chi tiết (và theo đối tượng nếu byBp) – một lượt cho mỗi vế Nợ / Có
  function sums(P, f, t, byBp, X = '') {
    const m = new Map();
    for (const [col, pc, sg] of [['acc_debit', 'partner_debit', 1], ['acc_credit', 'partner_credit', -1]]) {
      const bp = byBp ? `ifnull(nullif(trim(${pc}),''), '${NOBP}')` : `''`;
      for (const r of all(`SELECT ${col} a, ${bp} p, sum(CASE WHEN account_date<? THEN amount ELSE 0 END) ob, sum(CASE WHEN account_date>=? AND account_date<=? THEN amount ELSE 0 END) ps
          FROM entries WHERE account_date<=? AND ifnull(${col},'')<>'' AND ${like(col, P)}${X} GROUP BY 1,2`, f, f, t, t)) {
        const k = r.a + '\u0001' + r.p, o = m.get(k) || m.set(k, { a: r.a, p: r.p, ob: 0, dr: 0, cr: 0 }).get(k);
        o.ob += sg * r.ob; if (sg > 0) o.dr += r.ps; else o.cr += r.ps;
      }
    }
    return [...m.values()];
  }
  // nhóm đối tượng theo Danh mục đối tượng: đúng mã_tên, hoặc theo mã (bỏ dần phần sau dấu _) – như trang Danh mục đối tượng; '__none' = chưa phân loại, '__nobp' = không có đối tượng
  const KINDS = require('./partners').KINDS;
  function kindOf(parts) { const cat = all(`SELECT code_name, code, kind FROM partners_cat`), ex = new Map(cat.map(r => [r.code_name, r.kind])), bc = new Map(cat.filter(r => r.code).map(r => [r.code, r.kind])), m = new Map();
    for (const p of parts) { if (p === NOBP) { m.set(p, '__nobp'); continue; } let k = ex.get(p); if (k === undefined) { const seg = p.split('_'); for (let i = seg.length - 1; i >= 1 && k === undefined; i--) k = bc.get(seg.slice(0, i).join('_')); } m.set(p, k || '__none'); }
    return m; }
  // o: {from, to, accs, view: 'acc' | 'bp', q (đối tượng), kinds (nhóm đối tượng), hideZero}
  function report(o = {}) {
    const { f, t } = rng(o), P = pres(o.accs), N = names(), byBp = o.view === 'bp', Q = s(o.q).toLowerCase(), QX = !!o.qExact && !!Q, BPA = new Map(); // BPA: mọi đối tượng (trước lọc đối tượng) để chọn
    const KS = [].concat(o.kinds || []).filter(Boolean), useK = KS.length > 0, rawP = sums(P, f, t, true);
    const KM = kindOf([...new Set(rawP.map(x => x.p))]), kc = {}; for (const x of rawP) { const k = KM.get(x.p); kc[k] = kc[k] || new Set(); kc[k].add(x.p); }
    const kindCounts = Object.fromEntries(Object.entries(kc).map(([k, v]) => [k, v.size]));
    let raw = useK ? rawP.filter(x => KS.includes(KM.get(x.p))) : rawP;
    if (!byBp) { const m = new Map(); for (const x of raw) { const g = m.get(x.a) || m.set(x.a, { a: x.a, p: '', ob: 0, dr: 0, cr: 0, bpl: [] }).get(x.a); g.ob += x.ob; g.dr += x.dr; g.cr += x.cr; if (useK) g.bpl.push(x.p); } raw = [...m.values()]; }
    // tài khoản chi tiết
    const acc = new Map();
    for (const x of raw) { const a = acc.get(x.a) || acc.set(x.a, { a: x.a, ob: 0, dr: 0, cr: 0, obDr: 0, obCr: 0, cbDr: 0, cbCr: 0, bps: [], bpl: x.bpl }).get(x.a);
      a.ob += x.ob; a.dr += x.dr; a.cr += x.cr;
      if (byBp) { const r = row({ p: x.p, k: KM.get(x.p) }, x); if (o.hideZero !== false && zero(r)) continue; { const b = BPA.get(r.p) || BPA.set(r.p, { p: r.p, n: 0, cb: 0 }).get(r.p); b.n++; b.cb += r.cb || 0; } if (Q && (QX ? r.p.toLowerCase() !== Q : !r.p.toLowerCase().includes(Q))) continue; a.bps.push(r); a.obDr += r.obDr; a.obCr += r.obCr; a.cbDr += r.cbDr; a.cbCr += r.cbCr; } }
    let det = [...acc.values()].map(a => { const r = row({ a: a.a, n: N.get(a.a) || '', ...(useK && !byBp ? { bpl: a.bpl } : {}) }, a);
      if (byBp) { r.obDr = a.obDr; r.obCr = a.obCr; r.cbDr = a.cbDr; r.cbCr = a.cbCr; r.nbp = a.bps.length; r.bps = a.bps.sort((x, y) => Math.abs(y.cb) - Math.abs(x.cb) || x.p.localeCompare(y.p)); } return r; })
      .filter(r => !(o.hideZero !== false && zero(r)) && !(byBp && Q && !r.nbp)).sort((x, y) => x.a.localeCompare(y.a));
    // nhóm cấp 3 (dư theo vế: tổng hợp từ TK chi tiết – xem tổng hợp: ròng theo TK chi tiết; xem theo đối tượng: tổng dư Nợ / dư Có từng đối tượng)
    const g3 = new Map();
    for (const r of det) { const k = r.a.slice(0, 3), g = g3.get(k) || g3.set(k, { a: k, n: N.get(k) || '', obDr: 0, obCr: 0, dr: 0, cr: 0, cbDr: 0, cbCr: 0, ob: 0, cb: 0, kids: [] }).get(k);
      for (const c of ['obDr', 'obCr', 'dr', 'cr', 'cbDr', 'cbCr', 'ob', 'cb']) g[c] += r[c]; g.kids.push(r); }
    const groups = [...g3.values()].sort((x, y) => x.a.localeCompare(y.a)).map(g => ({ ...g, n: g.n || (g.kids.length === 1 && g.kids[0].a === g.a ? g.kids[0].n : '') }));
    const tot = groups.reduce((s, g) => { for (const c of ['obDr', 'obCr', 'dr', 'cr', 'cbDr', 'cbCr']) s[c] += g[c]; return s; }, { obDr: 0, obCr: 0, dr: 0, cr: 0, cbDr: 0, cbCr: 0 });
    return { bpAll: byBp ? [...BPA.values()].map(b => ({ ...b, cb: Math.round(b.cb * 100) / 100 })).sort((a, b) => a.p.localeCompare(b.p)) : [], qExact: QX, from: f === '0000-01-01' ? '' : f, to: t === '9999-12-31' ? '' : t, view: byBp ? 'bp' : 'acc', accs: P, kinds: KS, kindNames: { ...KINDS, __none: 'Chưa phân loại (chưa có trong Danh mục đối tượng)', __nobp: 'Không có đối tượng' }, kindCounts, groups, tot, nAcc: det.length, nBp: det.reduce((s, r) => s + (r.nbp || 0), 0) };
  }
  // sổ cái: mọi dòng ghi Nợ hoặc Có TK (tiền tố) trong kỳ, có số dư đầu kỳ; bp = lọc đối tượng của vế TK ('(không có đối tượng)' = trống)
  function ledger(o = {}) {
    const { f, t } = rng(o), a = s(o.acc).replace(/[^0-9A-Za-z]/g, ''), exact = !!o.exact; if (!a) return { rows: [], total: 0, debit: 0, credit: 0, before: 0 };
    const L = Array.isArray(o.list) ? o.list.map(x => String(x).replace(/[^0-9A-Za-z]/g, '')).filter(Boolean) : null, M = c => L && L.length ? `${c} IN (${L.map(x => `'${x}'`).join(',')})` : exact ? `${c}='${a}'` : `${c} LIKE '${a}%'`, bpOf = side => `ifnull(nullif(trim(${side === 'dr' ? 'e.partner_debit' : 'e.partner_credit'}),''), '${NOBP}')`;
    const hasBp = o.bp != null && o.bp !== '', BL = !hasBp && Array.isArray(o.bps) && o.bps.length ? o.bps.map(String) : null;
    const obW = side => `${M(side === 'dr' ? 'e.acc_debit' : 'e.acc_credit')}${hasBp ? ` AND ${bpOf(side)}=?` : BL ? ` AND ${bpOf(side)} IN (${BL.map(() => '?').join(',')})` : ''}`, A = hasBp ? [o.bp] : BL || [];
    const ob = (get(`SELECT ifnull(sum(e.amount),0) v FROM entries e WHERE e.account_date<? AND ${obW('dr')}`, f, ...A).v || 0) - (get(`SELECT ifnull(sum(e.amount),0) v FROM entries e WHERE e.account_date<? AND ${obW('cr')}`, f, ...A).v || 0);
    const SEL = `e.id rid, e.account_date date, e.document_no doc, e.line_no line, e.acc_debit dr, e.acc_credit cr, coalesce(nullif(e.acc_debit_name,''), e.acc_debit) drName, coalesce(nullif(e.acc_credit_name,''), e.acc_credit) crName, e.amount amt, e.partner_debit bp, e.partner_credit bpCr,
      e.contract, e.advance_request adv, e.type_of_cost tcost, e.product, e.description "desc", e.created_by user, e.department dept, e.source_table src, (SELECT min(er.id) FROM errors er WHERE er.entry_id=e.id) eid`;
    const out = [];
    for (const side of ['dr', 'cr']) for (const r of all(`SELECT ${SEL} FROM entries e WHERE e.account_date>=? AND e.account_date<=? AND ${obW(side)}`, f, t, ...A))
      out.push({ ...r, side, debit: side === 'dr' ? r.amt : 0, credit: side === 'cr' ? r.amt : 0 });
    out.sort((x, y) => String(x.date).localeCompare(String(y.date)) || x.rid - y.rid || (x.side === 'dr' ? -1 : 1));
    const LIM = +o.limit || 5000, tot = out.reduce((s, r) => ({ debit: s.debit + r.debit, credit: s.credit + r.credit }), { debit: 0, credit: 0 });
    const cut = out.length > LIM ? out.length - LIM : 0, before = ob + out.slice(0, cut).reduce((s, r) => s + r.debit - r.credit, 0);
    return { total: out.length, ...tot, ob, truncated: !!cut, rows: cut ? out.slice(cut) : out, before };
  }
  const accList = () => { const N = names(), A = new Set(N.keys()); try { for (const r of all(`SELECT DISTINCT acc a FROM fin_mv WHERE ifnull(acc,'')<>''`)) A.add(r.a); } catch { } return [...A].filter(a => a !== 'OB').sort().map(a => ({ a, n: N.get(a) || '' })); };
  // Đối chiếu với Trial balance (dùng chung cho các trang phân tích): số dư / phát sinh theo TK chi tiết (và đối tượng) – cùng công thức trang Trial balance
  // o: { accs: '242' | ['1388','131'], to, from (chỉ khi cần phát sinh), byBp, bp (lọc một đối tượng; '(không có đối tượng)' = trống) }
  function recon(o = {}) { const P = pres([].concat(o.accs || []).join(',')); if (!P.length) return { rows: [] };
    const f = okD(o.from) || '0000-01-01', t = okD(o.to) || '9999-12-31', byBp = !!o.byBp || !!o.bp, N = names(), bp = s(o.bp);
    const X = (o.no911 ? ` AND ifnull(acc_debit,'') NOT LIKE '911%' AND ifnull(acc_credit,'') NOT LIKE '911%'` : '') + (o.incl ? ` AND ym IN (SELECT ym FROM months WHERE included=1)` : '') + (o.noOb ? ` AND ifnull(source_table,'')<>'OPENING_BALANCE'` : '');
    const rows = sums(P, f, t, byBp, X).filter(x => (!bp || x.p === bp) && (!o.exact || P.includes(x.a))).map(x => ({ a: x.a, n: N.get(x.a) || '', p: x.p, ob: x.ob, dr: x.dr, cr: x.cr, cb: x.ob + x.dr - x.cr }))
      .filter(x => Math.abs(x.ob) > 0.004 || Math.abs(x.dr) > 0.004 || Math.abs(x.cr) > 0.004);
    return { from: f === '0000-01-01' ? '' : f, to: t === '9999-12-31' ? '' : t, rows }; }
  return { report, ledger, accList, recon };
}
module.exports = { make, NOBP };
