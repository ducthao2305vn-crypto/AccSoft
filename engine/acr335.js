'use strict';
// Trích trước 335 – số dư còn lại theo đối tượng × khoản mục, bút toán trích chưa huỷ hết, đối chiếu với TB (TK × đối tượng).
// Quy ước (giống dữ liệu ERP):
//   Trích:       Có 335 số dương (Nợ 6xx / Có 335) – kể cả số dư đầu kỳ (OPENING_BALANCE) bên Có
//   Huỷ trích:   Có 335 số ÂM (ghi âm) hoặc Nợ 335 (Nợ 335 / Có 6xx, Nợ 335 / Có 331 khi chuyển thẳng sang phải trả)
// Phân bổ huỷ trích: FIFO theo ngày cho bút toán trích sớm nhất cùng đối tượng × khoản mục;
//   huỷ trích không ghi khoản mục → phân bổ tiếp FIFO cho bút toán còn mở bất kỳ của cùng đối tượng (đánh dấu "theo đối tượng").
// Số dư theo phân tích = Σ trích − Σ huỷ (theo đối tượng) = số dư Có 335 trên TB theo đối tượng – lệch ⇒ có dòng bị loại / sai.
const NOBP = '(không có đối tượng)', NOT = '(không có khoản mục)';
const s = v => String(v ?? '').trim();
const nameOf = p => String(p || '').split('_').slice(2).join('_') || String(p || '');
const okD = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '9999-12-31';
const r2 = v => Math.round(v * 100) / 100, Z = 0.005;

function make(db, all) {
  const accOk = a => /^335\d*$/.test(s(a)) ? s(a) : '335';
  function load(asOf, acc) {
    const a = accOk(acc), t = okD(asOf), lk = `${a}%`;
    const rows = all(`SELECT id, document_no doc, line_no line, account_date d, ym, acc_debit dr, acc_credit cr, amount amt, partner_debit bpD, partner_credit bpC, type_of_cost tc, description ds, created_by u, ifnull(source_table,'') src
      FROM entries WHERE account_date<=? AND (acc_credit LIKE ? OR acc_debit LIKE ?) AND amount<>0 ORDER BY account_date, id`, t, lk, lk);
    const L = [];
    for (const r of rows) for (const side of ['cr', 'dr']) {
      const ac = side === 'cr' ? r.cr : r.dr; if (!s(ac).startsWith(a)) continue;
      const p = s(side === 'cr' ? r.bpC : r.bpD) || NOBP, tc = s(r.tc) || NOT, other = side === 'cr' ? r.dr : r.cr;
      // ảnh hưởng tới số dư Có: Có +, Nợ −
      const v = side === 'cr' ? r.amt : -r.amt, ob = r.src === 'OPENING_BALANCE';
      L.push({ id: r.id, doc: r.doc, line: r.line, d: r.d, ym: r.ym, acc: ac, other, p, t: tc, v, ds: r.ds, u: r.u, ob,
        kind: v > 0 ? (ob ? 'ob' : 'acr') : (s(other).startsWith('331') ? 'pay' : s(other).startsWith('335') ? 'move' : side === 'cr' ? 'neg' : 'rev') });
    }
    return { a, t, L };
  }
  function analyse(asOf, acc) {
    const { a, t, L } = load(asOf, acc), P = new Map();
    const pOf = p => P.get(p) || P.set(p, { p, name: p === NOBP ? p : nameOf(p), I: new Map(), tb: 0 }).get(p);
    const iOf = (o, k) => o.I.get(k) || o.I.set(k, { t: k, acr: 0, rel: 0, open: [], rels: [], acc: new Set() }).get(k);
    for (const x of L) { const o = pOf(x.p), it = iOf(o, x.t); o.tb += x.v; it.acc.add(x.acc);
      if (x.v > 0) { it.acr += x.v; it.open.push({ ...x, a: x.v, rev: 0, open: x.v, alloc: [] }); } else { it.rel += -x.v; it.rels.push({ ...x, a: -x.v, left: -x.v, to: [] }); } }
    const asD = new Date(t === '9999-12-31' ? new Date().toISOString().slice(0, 10) : t);
    const take = (rel, lines, via) => { for (const ln of lines) { if (rel.left <= Z) break; if (ln.open <= Z) continue; const u = Math.min(ln.open, rel.left); ln.open -= u; ln.rev += u; rel.left -= u; ln.alloc.push({ id: rel.id, doc: rel.doc, d: rel.d, a: u, via }); rel.to.push({ id: ln.id, doc: ln.doc, t: ln.t, a: u, via }); } };
    for (const o of P.values()) {
      // 1) cùng khoản mục – FIFO theo ngày
      for (const it of o.I.values()) for (const rel of it.rels) take(rel, it.open, 'khoản mục');
      // 2) huỷ trích không có khoản mục / còn thừa → bút toán còn mở bất kỳ cùng đối tượng (sớm nhất)
      const allOpen = [...o.I.values()].flatMap(it => it.open).sort((x, y) => x.d.localeCompare(y.d) || x.id - y.id);
      for (const it of o.I.values()) if (it.t === NOT) for (const rel of it.rels) if (rel.left > Z) take(rel, allOpen, 'theo đối tượng');
    }
    // TB theo TK × đối tượng – truy vấn độc lập, cùng công thức trang Trial balance (Có − Nợ, đối tượng trống → "(không có đối tượng)")
    const TB = new Map(), lk = `${a}%`;
    for (const [col, pc, sg] of [['acc_credit', 'partner_credit', 1], ['acc_debit', 'partner_debit', -1]])
      for (const r of all(`SELECT ifnull(nullif(trim(${pc}),''), '${NOBP}') p, sum(amount) v FROM entries WHERE account_date<=? AND ${col} LIKE ? GROUP BY 1`, t, lk)) TB.set(r.p, (TB.get(r.p) || 0) + sg * r.v);
    for (const p of TB.keys()) pOf(p);
    const partners = [], lines = [];
    for (const o of P.values()) {
      const items = [...o.I.values()].map(it => { const op = it.open.filter(x => x.open > Z), over = it.rels.reduce((q, x) => q + x.left, 0);
        const xin = it.open.reduce((q, x) => q + x.alloc.filter(z => z.via === 'theo đối tượng').reduce((w, z) => w + z.a, 0), 0);
        const oldest = op.length ? op[0].d : null;
        return { t: it.t, acc: [...it.acc].join(', '), acr: r2(it.acr), rel: r2(it.rel), bal: r2(it.acr - it.rel), open: r2(op.reduce((q, x) => q + x.open, 0)), over: r2(over), xin: r2(xin), nOpen: op.length, nAcr: it.open.length, nRel: it.rels.length, oldest, age: oldest ? Math.floor((asD - new Date(oldest)) / 864e5) : null }; })
        .filter(x => Math.abs(x.acr) > Z || Math.abs(x.rel) > Z).sort((x, y) => Math.abs(y.open - y.over) - Math.abs(x.open - x.over) || x.t.localeCompare(y.t));
      const open = items.reduce((q, x) => q + x.open, 0), over = items.reduce((q, x) => q + x.over, 0), an = open - over;
      const flags = []; if (over > Z) flags.push('Huỷ trích vượt số đã trích ' + r2(over).toLocaleString('en-US'));
      if (items.some(x => x.t === NOT && x.rel > Z)) flags.push('Có huỷ trích không ghi khoản mục'); if (items.some(x => x.t === NOT && x.acr > Z)) flags.push('Có trích không ghi khoản mục');
      if (o.p === NOBP) flags.push('Bút toán không có đối tượng');
      const tbv = TB.get(o.p) || 0; const row = { p: o.p, name: o.name, tb: r2(tbv), an: r2(an), open: r2(open), over: r2(over), diff: r2(tbv - an), items, nOpen: items.reduce((q, x) => q + x.nOpen, 0), nItems: items.filter(x => x.open > Z || x.over > Z).length, flags };
      if (Math.abs(row.tb) < Z && row.open < Z && row.over < Z) continue;
      partners.push(row);
      for (const it of o.I.values()) for (const x of it.open) if (x.open > Z) lines.push({ id: x.id, doc: x.doc, d: x.d, ym: x.ym, acc: x.acc, p: o.p, name: o.name, t: x.t, ds: x.ds, u: x.u, a: r2(x.a), rev: r2(x.rev), open: r2(x.open), kind: x.kind, st: x.rev > Z ? 'Huỷ một phần' : 'Chưa huỷ', age: Math.floor((asD - new Date(x.d)) / 864e5), alloc: x.alloc });
    }
    partners.sort((x, y) => y.open - x.open || x.p.localeCompare(y.p)); lines.sort((x, y) => x.d.localeCompare(y.d) || x.id - y.id);
    const tb = r2(partners.reduce((q, x) => q + x.tb, 0)), an = r2(partners.reduce((q, x) => q + x.an, 0));
    return { acc: a, asOf: t === '9999-12-31' ? '' : t, tb, an, diff: r2(tb - an), open: r2(lines.reduce((q, x) => q + x.open, 0)), over: r2(partners.reduce((q, x) => q + x.over, 0)), partners, lines, P };
  }
  // tổng hợp (không trả chi tiết phân bổ để nhẹ)
  function report(asOf, acc) { const R = analyse(asOf, acc); delete R.P; R.lines = R.lines.map(({ alloc, ...x }) => ({ ...x, nAlloc: alloc.length })); return R; }
  // chi tiết 1 đối tượng: mọi dòng 335 + phân bổ
  function detail(asOf, acc, p) {
    const R = analyse(asOf, acc), o = R.P.get(p); if (!o) return { p, rows: [] }; const rows = [];
    for (const it of o.I.values()) { for (const x of it.open) rows.push({ id: x.id, doc: x.doc, d: x.d, acc: x.acc, other: x.other, t: x.t, ds: x.ds, u: x.u, kind: x.kind, v: r2(x.a), rev: r2(x.rev), open: r2(x.open), alloc: x.alloc.map(z => ({ ...z, a: r2(z.a) })) });
      for (const x of it.rels) rows.push({ id: x.id, doc: x.doc, d: x.d, acc: x.acc, other: x.other, t: x.t, ds: x.ds, u: x.u, kind: x.kind, v: -r2(x.a), left: r2(x.left), to: x.to.map(z => ({ ...z, a: r2(z.a) })) }); }
    rows.sort((x, y) => x.d.localeCompare(y.d) || x.id - y.id);
    const pr = R.partners.find(x => x.p === p) || {};
    return { p, name: o.name, tb: pr.tb, an: pr.an, items: pr.items || [], rows };
  }
  const accs = () => all(`SELECT a acc, max(nm) name, count(*) n FROM (SELECT acc_credit a, acc_credit_name nm FROM entries WHERE acc_credit LIKE '335%' UNION ALL SELECT acc_debit, acc_debit_name FROM entries WHERE acc_debit LIKE '335%') GROUP BY a ORDER BY a`);
  return { report, detail, accs };
}
module.exports = { make, NOBP, NOT };
