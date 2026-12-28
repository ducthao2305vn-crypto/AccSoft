'use strict';
// Sổ cái (Ledger) theo tài khoản: đầu kỳ (luỹ kế trước ngày "từ", kể cả OPENING_BALANCE), phát sinh trong kỳ, cuối kỳ.
// Cột mặc định: Ngày chứng từ, Số chứng từ, Diễn giải, TK đối ứng, Nợ, Có. Tuỳ chọn: Hợp đồng, Mã vị trí, Đề nghị tạm ứng, Đối tượng (vế của TK sổ cái), Số dư luỹ kế.
// Hợp đồng / mã vị trí lấy giá trị đã điều chỉnh (field_adj) nếu có. merge = gộp theo số chứng từ + ngày (Nợ, Có cộng riêng; TK đối ứng, diễn giải… nối các giá trị khác nhau).
const s = v => String(v ?? '').trim();
const okD = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '';
const FIELDS = [['contract', 'Hợp đồng'], ['loc', 'Mã vị trí'], ['adv', 'Đề nghị tạm ứng'], ['bp', 'Đối tượng'], ['bal', 'Số dư luỹ kế']];

function make(db, all, get) {
  const pres = a => [...new Set(String(a || '').split(/[,;\s]+/).map(x => x.replace(/[^0-9A-Za-z]/g, '')).filter(Boolean))];
  function book(o = {}) {
    const P = pres(o.acc); const f = okD(o.from) || '0000-01-01', t = okD(o.to) || '9999-12-31';
    if (!P.length) return { rows: [], P, ob: 0, dr: 0, cr: 0, cb: 0, n: 0, lines: 0, FIELDS };
    const M = c => '(' + P.map(p => o.exact ? `${c}='${p}'` : `${c} LIKE '${p}%'`).join(' OR ') + ')';
    const bp = s(o.bp), bpX = !!o.bpExact && bp, bpW = side => bp ? ` AND ifnull(${side === 'dr' ? 'e.partner_debit' : 'e.partner_credit'},'') ${bpX ? '= ?' : 'LIKE ?'}` : '', bpA = bp ? [bpX ? (bp === '(trống)' ? '' : bp) : '%' + bp + '%'] : [];
    const ob = ['dr', 'cr'].reduce((a, side) => a + (side === 'dr' ? 1 : -1) * (get(`SELECT ifnull(sum(e.amount),0) v FROM entries e WHERE e.account_date<? AND ${M(side === 'dr' ? 'e.acc_debit' : 'e.acc_credit')}${bpW(side)}`, f, ...bpA).v || 0), 0);
    const ADJ = fld => `coalesce((SELECT x.value FROM field_adj x WHERE x.id=e.id AND x.field='${fld}'), e.${fld})`;
    const SEL = `e.id rid, e.account_date d, e.document_no doc, e.line_no line, e.acc_debit dr, e.acc_credit cr, e.amount a, e.partner_debit bpD, e.partner_credit bpC,
      e.description ds, ${ADJ('contract')} contract, ${ADJ('location')} loc, e.advance_request adv, e.source_table src`;
    const L = [];
    for (const side of ['dr', 'cr']) for (const r of all(`SELECT ${SEL} FROM entries e WHERE e.account_date>=? AND e.account_date<=? AND ${M(side === 'dr' ? 'e.acc_debit' : 'e.acc_credit')}${bpW(side)}`, f, t, ...bpA)) {
      const q = s(o.q).toLowerCase(); if (q && ![r.doc, r.ds, r.contract, r.loc, r.adv, r.bpD, r.bpC, r.dr, r.cr].join(' ').toLowerCase().includes(q)) continue;
      L.push({ rid: r.rid, d: r.d, doc: s(r.doc), line: r.line, acc: side === 'dr' ? r.dr : r.cr, ctr: side === 'dr' ? r.cr : r.dr, ds: s(r.ds), dr: side === 'dr' ? r.a : 0, cr: side === 'cr' ? r.a : 0,
        contract: s(r.contract), loc: s(r.loc), adv: s(r.adv), bp: s(side === 'dr' ? r.bpD : r.bpC), ob: r.src === 'OPENING_BALANCE' });
    }
    L.sort((x, y) => String(x.d).localeCompare(String(y.d)) || x.doc.localeCompare(y.doc) || (x.line ?? 0) - (y.line ?? 0) || x.rid - y.rid);
    let rows = L;
    if (o.merge) { const m = new Map(), uniq = (a, v) => { if (v && !a.includes(v)) a.push(v); };
      for (const x of L) { const k = x.d + '|' + (x.doc || '#' + x.rid); let g = m.get(k);
        if (!g) m.set(k, g = { d: x.d, doc: x.doc, n: 0, dr: 0, cr: 0, A: { acc: [], ctr: [], ds: [], contract: [], loc: [], adv: [], bp: [] } });
        g.n++; g.dr += x.dr; g.cr += x.cr; for (const c of Object.keys(g.A)) uniq(g.A[c], x[c]); }
      rows = [...m.values()].map(g => { const r = { d: g.d, doc: g.doc, n: g.n, dr: g.dr, cr: g.cr }; for (const [c, v] of Object.entries(g.A)) r[c] = c === 'ds' ? v.slice(0, 3).join(' | ') + (v.length > 3 ? ` (+${v.length - 3})` : '') : v.join(', '); return r; }); }
    let bal = ob; for (const r of rows) { bal += r.dr - r.cr; r.bal = bal; }
    const dr = L.reduce((a, x) => a + x.dr, 0), cr = L.reduce((a, x) => a + x.cr, 0);
    const N = new Map(); for (const r of all(`SELECT acc_debit a, max(acc_debit_name) n FROM entries WHERE ${M('acc_debit')} AND ifnull(acc_debit_name,'')<>'' GROUP BY 1`)) N.set(r.a, r.n);
    return { P, exact: !!o.exact, from: okD(o.from), to: okD(o.to), merge: !!o.merge, bp, ob, dr, cr, cb: ob + dr - cr, lines: L.length, n: rows.length, truncated: !!(o.limit && rows.length > o.limit), rows: o.limit ? rows.slice(0, +o.limit) : rows, accs: [...N].map(([a, n]) => ({ a, n })).sort((x, y) => x.a.localeCompare(y.a)), FIELDS };
  }
  // đối tượng ở vế của TK sổ cái: số dòng trong kỳ, phát sinh, số dư cuối kỳ (để chọn)
  function partners(o = {}) {
    const P = pres(o.acc); if (!P.length) return [];
    const f = okD(o.from) || '0000-01-01', t = okD(o.to) || '9999-12-31', M = c => '(' + P.map(p => o.exact ? `${c}='${p}'` : `${c} LIKE '${p}%'`).join(' OR ') + ')', G = new Map();
    for (const side of ['dr', 'cr']) { const col = side === 'dr' ? 'e.partner_debit' : 'e.partner_credit', sg = side === 'dr' ? 1 : -1;
      for (const r of all(`SELECT ifnull(${col},'') bp, sum(CASE WHEN e.account_date>=? THEN 1 ELSE 0 END) n, sum(CASE WHEN e.account_date>=? THEN e.amount ELSE 0 END) ps, sum(e.amount) b FROM entries e WHERE e.account_date<=? AND ${M(side === 'dr' ? 'e.acc_debit' : 'e.acc_credit')} GROUP BY 1`, f, f, t)) {
        const k = s(r.bp) || '(trống)', g = G.get(k) || G.set(k, { bp: k, n: 0, dr: 0, cr: 0, cb: 0 }).get(k); g.n += r.n || 0; g[side] += r.ps || 0; g.cb += sg * (r.b || 0); } }
    return [...G.values()].filter(g => g.n || Math.abs(g.cb) > 0.004).map(g => ({ ...g, dr: Math.round(g.dr * 100) / 100, cr: Math.round(g.cr * 100) / 100, cb: Math.round(g.cb * 100) / 100 })).sort((a, b) => a.bp.localeCompare(b.bp)); }
  return { book, partners };
}
module.exports = { make, FIELDS };
