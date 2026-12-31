'use strict';
// Trích trước 335 – số dư còn lại theo đối tượng × khoản mục, bút toán trích chưa huỷ hết, đối chiếu với TB (TK × đối tượng).
// Quy ước (giống dữ liệu ERP):
//   Trích:       Có 335 số dương (Nợ 6xx / Có 335) – kể cả số dư đầu kỳ (OPENING_BALANCE) bên Có
//   Huỷ trích:   Có 335 số ÂM (ghi âm) hoặc Nợ 335 (Nợ 335 / Có 6xx, Nợ 335 / Có 331 khi chuyển thẳng sang phải trả)
// Phân bổ huỷ trích (theo thứ tự ưu tiên):
//   1) Theo kỳ: kỳ dịch vụ đọc từ diễn giải huỷ trích ("In April 2026", "tháng 10/2026", "T10/2026"…) khớp kỳ của bút toán trích
//      (kỳ trên diễn giải trích, không có thì tháng hạch toán) – cùng đối tượng × khoản mục (huỷ không ghi khoản mục: cùng đối tượng);
//      trong cùng kỳ ưu tiên bút toán trích đúng số tiền, rồi sớm nhất.
//   2) FIFO theo ngày cho bút toán trích sớm nhất cùng đối tượng × khoản mục.
//   3) Huỷ trích không ghi khoản mục → FIFO cho bút toán còn mở bất kỳ của cùng đối tượng.
// Ghi chú / theo dõi xử lý của người dùng lưu trong bảng a35_note theo khoá ổn định (số CT | dòng | TK | vế | số tiền) – giữ khi nạp lại dữ liệu.
// Số dư theo phân tích = Σ trích − Σ huỷ (theo đối tượng) = số dư Có 335 trên TB theo đối tượng – lệch ⇒ có dòng bị loại / sai.
const NOBP = '(không có đối tượng)', NOT = '(không có khoản mục)';
const s = v => String(v ?? '').trim();
const { period } = require('./accrual');
const VIA = { per: 'Theo kỳ', fifo: 'FIFO khoản mục', nt: 'Trích không ghi khoản mục', bp: 'FIFO theo đối tượng' };
const nameOf = p => String(p || '').split('_').slice(2).join('_') || String(p || '');
const okD = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '9999-12-31';
const r2 = v => Math.round(v * 100) / 100, Z = 0.005;

function make(db, all) {
  db.exec(`CREATE TABLE IF NOT EXISTS a35_note (k TEXT PRIMARY KEY, note TEXT, fu TEXT, ts TEXT)`);
  // khoản mục điều chỉnh tay (không sửa dữ liệu gốc) – khoá theo chứng từ|line|TK|bên|số tiền, giữ khi nạp lại
  db.exec(`CREATE TABLE IF NOT EXISTS a35_tc (k TEXT PRIMARY KEY, tc TEXT, ts TEXT)`);
  const tcAdj = () => new Map(all(`SELECT k, tc FROM a35_tc`).map(r => [r.k, r.tc]));
  function setTc(L) { const up = db.prepare(`INSERT OR REPLACE INTO a35_tc(k, tc, ts) VALUES(?,?,datetime('now','localtime'))`), del = db.prepare(`DELETE FROM a35_tc WHERE k=?`); let n = 0;
    db.exec('BEGIN'); try { for (const x of L || []) { const k = s(x.k); if (!k) continue; if (x.tc == null || x.tc === '' || x.reset) del.run(k); else up.run(k, s(x.tc)); n++; } db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } return { n }; }
  const notes = () => { const M = new Map(); for (const r of all(`SELECT k, note, fu FROM a35_note`)) M.set(r.k, r); return M; };
  // L: [{k, note, fu}] – note/fu trống thì xoá
  function setNotes(L) { const up = db.prepare(`INSERT OR REPLACE INTO a35_note(k, note, fu, ts) VALUES(?,?,?,datetime('now','localtime'))`), del = db.prepare(`DELETE FROM a35_note WHERE k=?`); let n = 0;
    db.exec('BEGIN'); try { for (const x of L || []) { const k = s(x.k); if (!k) continue; const no = s(x.note), fu = s(x.fu); if (!no && !fu) del.run(k); else up.run(k, no, fu); n++; } db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } return { n }; }
  const accOk = a => /^335\d*$/.test(s(a)) ? s(a) : '335';
  function load(asOf, acc) {
    const a = accOk(acc), t = okD(asOf), lk = `${a}%`;
    const rows = all(`SELECT id, document_no doc, line_no line, account_date d, ym, acc_debit dr, acc_credit cr, amount amt, partner_debit bpD, partner_credit bpC, type_of_cost tc, description ds, created_by u, ifnull(source_table,'') src
      FROM entries WHERE account_date<=? AND (acc_credit LIKE ? OR acc_debit LIKE ?) AND amount<>0 ORDER BY account_date, id`, t, lk, lk);
    const L = [], TA = tcAdj();
    for (const r of rows) for (const side of ['cr', 'dr']) {
      const ac = side === 'cr' ? r.cr : r.dr; if (!s(ac).startsWith(a)) continue;
      const p = s(side === 'cr' ? r.bpC : r.bpD) || NOBP, tc0 = s(r.tc) || NOT, k = [s(r.doc), r.line ?? '', ac, side, r2(r.amt)].join('|'), tc = TA.has(k) ? (TA.get(k) || NOT) : tc0, other = side === 'cr' ? r.dr : r.cr;
      // ảnh hưởng tới số dư Có: Có +, Nợ −
      const v = side === 'cr' ? r.amt : -r.amt, ob = r.src === 'OPENING_BALANCE', pd = period(r.ds);
      L.push({ id: r.id, k, t0: tc0, adj: TA.has(k), doc: r.doc, line: r.line, d: r.d, ym: r.ym, acc: ac, other, p, t: tc, v, ds: r.ds, u: r.u, ob,
        per: v > 0 ? (pd || r.ym) : pd, perSrc: pd ? 'dg' : 'th',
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
    const take = (rel, lines, via) => { for (const ln of lines) { if (rel.left <= Z) break; if (ln.open <= Z) continue; const u = Math.min(ln.open, rel.left); ln.open -= u; ln.rev += u; rel.left -= u; ln.alloc.push({ id: rel.id, doc: rel.doc, d: rel.d, per: rel.per, a: u, via }); rel.to.push({ id: ln.id, doc: ln.doc, d: ln.d, per: ln.per, t: ln.t, a: u, via }); } };
    const byDate = (x, y) => x.d.localeCompare(y.d) || x.id - y.id;
    for (const o of P.values()) {
      const allOpen = [...o.I.values()].flatMap(it => it.open).sort(byDate);
      // 1) theo kỳ trên diễn giải huỷ trích – cùng khoản mục (không ghi khoản mục: cùng đối tượng); đúng số tiền trước
      for (const it of o.I.values()) for (const rel of it.rels) { if (!rel.per) continue;
        const C = (it.t === NOT ? allOpen : it.open).filter(ln => ln.per === rel.per && ln.open > Z);
        if (!C.length) { rel.perMiss = true; continue; }
        take(rel, [...C.filter(ln => Math.abs(ln.open - rel.left) <= Z), ...C.filter(ln => Math.abs(ln.open - rel.left) > Z)], VIA.per); }
      // 2) cùng khoản mục – FIFO theo ngày
      for (const it of o.I.values()) if (it.t !== NOT) for (const rel of it.rels) if (rel.left > Z) take(rel, it.open, VIA.fifo);
      // 2b) huỷ trích có khoản mục nhưng không còn trích cùng khoản mục → bút toán trích KHÔNG ghi khoản mục cùng đối tượng (FIFO)
      const ntOpen = allOpen.filter(ln => ln.t === NOT);
      if (ntOpen.length) for (const it of o.I.values()) if (it.t !== NOT) for (const rel of it.rels) if (rel.left > Z) take(rel, ntOpen, VIA.nt);
      // 3) huỷ trích không có khoản mục / còn thừa → bút toán còn mở bất kỳ cùng đối tượng (sớm nhất)
      for (const it of o.I.values()) if (it.t === NOT) for (const rel of it.rels) if (rel.left > Z) take(rel, allOpen, VIA.bp);
    }
    // gợi ý khoản mục gốc: huỷ còn thừa ↔ trích còn mở cùng đối tượng nhưng khác khoản mục (ưu tiên đúng số tiền, rồi sớm nhất)
    for (const o of P.values()) { const op = [...o.I.values()].flatMap(it => it.open).filter(ln => ln.open > Z).sort(byDate), rl = [...o.I.values()].flatMap(it => it.rels).filter(x => x.left > Z);
      if (!op.length || !rl.length) continue;
      for (const rel of rl) { const C = op.filter(ln => ln.t !== rel.t); if (!C.length) continue; const m = C.find(ln => Math.abs(ln.open - rel.left) <= Z) || C[0]; rel.sug = m.t; }
      for (const ln of op) { const C = rl.filter(x => x.t !== ln.t); if (!C.length) continue; const m = C.find(x => Math.abs(x.left - ln.open) <= Z) || C.slice().sort((a, b) => b.left - a.left)[0]; ln.sug = m.t; } }
    // TB theo TK × đối tượng – truy vấn độc lập, cùng công thức trang Trial balance (Có − Nợ, đối tượng trống → "(không có đối tượng)")
    const TB = new Map(), lk = `${a}%`;
    for (const [col, pc, sg] of [['acc_credit', 'partner_credit', 1], ['acc_debit', 'partner_debit', -1]])
      for (const r of all(`SELECT ifnull(nullif(trim(${pc}),''), '${NOBP}') p, sum(amount) v FROM entries WHERE account_date<=? AND ${col} LIKE ? GROUP BY 1`, t, lk)) TB.set(r.p, (TB.get(r.p) || 0) + sg * r.v);
    for (const p of TB.keys()) pOf(p);
    const partners = [], lines = [], all2 = [], N = notes(), nt = k => { const r = N.get(k); return r ? { note: r.note || '', fu: r.fu || '' } : { note: '', fu: '' }; };
    const stA = x => x.open <= Z ? 'Đã huỷ hết' : x.rev > Z ? 'Huỷ một phần' : 'Chưa huỷ', stR = x => x.left <= Z ? 'Đã khớp' : x.left < x.a - Z ? 'Khớp một phần (vượt)' : 'Chưa khớp (vượt)';
    for (const o of P.values()) {
      const items = [...o.I.values()].map(it => { const op = it.open.filter(x => x.open > Z), over = it.rels.reduce((q, x) => q + x.left, 0);
        const xin = it.open.reduce((q, x) => q + x.alloc.filter(z => z.via === VIA.bp).reduce((w, z) => w + z.a, 0), 0);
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
      for (const it of o.I.values()) { for (const x of it.open) { const ln = { id: x.id, k: x.k, doc: x.doc, d: x.d, ym: x.ym, per: x.per, perSrc: x.perSrc, acc: x.acc, p: o.p, name: o.name, t: x.t, t0: x.t0, adj: x.adj, sug: x.open > Z ? x.sug || '' : '', ds: x.ds, u: x.u, a: r2(x.a), rev: r2(x.rev), open: r2(x.open), kind: x.kind, st: stA(x), age: Math.floor((asD - new Date(x.d)) / 864e5), alloc: x.alloc, ...nt(x.k) };
          all2.push(ln); if (x.open > Z) lines.push(ln); }
        for (const x of it.rels) all2.push({ id: x.id, k: x.k, doc: x.doc, d: x.d, ym: x.ym, per: x.per, perSrc: x.per ? 'dg' : '', perMiss: !!x.perMiss, acc: x.acc, p: o.p, name: o.name, t: x.t, t0: x.t0, adj: x.adj, sug: x.left > Z ? x.sug || '' : '', ds: x.ds, u: x.u, a: -r2(x.a), rev: r2(x.a - x.left), open: -r2(x.left), kind: x.kind, st: stR(x), age: Math.floor((asD - new Date(x.d)) / 864e5), alloc: x.to, ...nt(x.k) }); }
    }
    partners.sort((x, y) => y.open - x.open || x.p.localeCompare(y.p)); lines.sort((x, y) => x.d.localeCompare(y.d) || x.id - y.id); all2.sort((x, y) => x.d.localeCompare(y.d) || x.id - y.id);
    const tb = r2(partners.reduce((q, x) => q + x.tb, 0)), an = r2(partners.reduce((q, x) => q + x.an, 0));
    return { acc: a, asOf: t === '9999-12-31' ? '' : t, tb, an, diff: r2(tb - an), open: r2(lines.reduce((q, x) => q + x.open, 0)), over: r2(partners.reduce((q, x) => q + x.over, 0)), partners, lines, all: all2, P };
  }
  // tổng hợp (không trả chi tiết phân bổ để nhẹ)
  const slim = z => ({ doc: z.doc, d: z.d, per: z.per, a: r2(z.a), via: z.via });
  function report(asOf, acc) { const R = analyse(asOf, acc); delete R.P; R.lines = R.lines.map(({ alloc, ...x }) => ({ ...x, nAlloc: alloc.length })); R.all = R.all.map(x => ({ ...x, alloc: x.alloc.map(slim) })); return R; }
  // chi tiết 1 đối tượng: mọi dòng 335 + phân bổ
  function detail(asOf, acc, p) {
    const R = analyse(asOf, acc), o = R.P.get(p); if (!o) return { p, rows: [] }; const rows = [];
    const N = notes(), nt = k => { const r = N.get(k); return r ? { note: r.note || '', fu: r.fu || '' } : { note: '', fu: '' }; };
    for (const it of o.I.values()) { for (const x of it.open) rows.push({ id: x.id, k: x.k, doc: x.doc, d: x.d, per: x.per, perSrc: x.perSrc, acc: x.acc, other: x.other, t: x.t, ds: x.ds, u: x.u, kind: x.kind, v: r2(x.a), rev: r2(x.rev), open: r2(x.open), st: x.open <= Z ? 'Đã huỷ hết' : x.rev > Z ? 'Huỷ một phần' : 'Chưa huỷ', alloc: x.alloc.map(slim), ...nt(x.k) });
      for (const x of it.rels) rows.push({ id: x.id, k: x.k, doc: x.doc, d: x.d, per: x.per, perSrc: x.per ? 'dg' : '', perMiss: !!x.perMiss, acc: x.acc, other: x.other, t: x.t, ds: x.ds, u: x.u, kind: x.kind, v: -r2(x.a), left: r2(x.left), st: x.left <= Z ? 'Đã khớp' : x.left < x.a - Z ? 'Khớp một phần (vượt)' : 'Chưa khớp (vượt)', to: x.to.map(slim), ...nt(x.k) }); }
    rows.sort((x, y) => x.d.localeCompare(y.d) || x.id - y.id);
    const pr = R.partners.find(x => x.p === p) || {};
    return { p, name: o.name, tb: pr.tb, an: pr.an, items: pr.items || [], rows };
  }
  const accs = () => all(`SELECT a acc, max(nm) name, count(*) n FROM (SELECT acc_credit a, acc_credit_name nm FROM entries WHERE acc_credit LIKE '335%' UNION ALL SELECT acc_debit, acc_debit_name FROM entries WHERE acc_debit LIKE '335%') GROUP BY a ORDER BY a`);
  // cân đối phát sinh TK 335 × đối tượng: đầu kỳ (trước from), phát sinh Nợ / Có trong kỳ, cuối kỳ – số dư Có dương (Có − Nợ)
  function tb(o = {}) { const a = accOk(o.acc), f = /^\d{4}-\d{2}-\d{2}$/.test(o.from || '') ? o.from : '0000-01-01', t = okD(o.to), bp = s(o.bp), M = new Map();
    for (const [col, pc, side] of [['acc_credit', 'partner_credit', 'cr'], ['acc_debit', 'partner_debit', 'dr']])
      for (const r of all(`SELECT ${col} a, ifnull(nullif(trim(${pc}),''), '${NOBP}') p, sum(CASE WHEN account_date<? THEN amount ELSE 0 END) ob, sum(CASE WHEN account_date>=? THEN amount ELSE 0 END) ps, sum(CASE WHEN account_date>=? THEN 1 ELSE 0 END) n FROM entries WHERE account_date<=? AND ${col} LIKE ? GROUP BY 1, 2`, f, f, f, t, `${a}%`)) {
        if (bp && r.p !== bp) continue; const k = r.a + '\u0001' + r.p, g = M.get(k) || M.set(k, { acc: r.a, p: r.p, name: r.p === NOBP ? r.p : nameOf(r.p), ob: 0, dr: 0, cr: 0, n: 0 }).get(k);
        g.ob += (side === 'cr' ? 1 : -1) * (r.ob || 0); g[side] += r.ps || 0; g.n += r.n || 0; }
    const NM = new Map(); try { for (const r of all(`SELECT acc, max(name) name FROM fin_mv WHERE acc LIKE ? GROUP BY acc`, `${a}%`)) NM.set(r.acc, r.name || ''); } catch { }
    const rows = [...M.values()].map(g => ({ ...g, ob: r2(g.ob), dr: r2(g.dr), cr: r2(g.cr), cb: r2(g.ob + g.cr - g.dr) })).filter(g => g.n || Math.abs(g.ob) > Z || Math.abs(g.cb) > Z).sort((x, y) => x.acc.localeCompare(y.acc) || x.p.localeCompare(y.p));
    const accs = [...new Set(rows.map(g => g.acc))].map(acc => { const L = rows.filter(g => g.acc === acc), S = k => r2(L.reduce((q, g) => q + g[k], 0)); return { acc, name: NM.get(acc) || '', ob: S('ob'), dr: S('dr'), cr: S('cr'), cb: S('cb'), rows: L }; });
    const S = k => r2(accs.reduce((q, g) => q + g[k], 0)); return { from: f === '0000-01-01' ? '' : f, to: t === '9999-12-31' ? '' : t, bp, accs, ob: S('ob'), dr: S('dr'), cr: S('cr'), cb: S('cb') }; }
  return { report, detail, accs, setNotes, setTc, tb };
}
module.exports = { make, NOBP, NOT };
