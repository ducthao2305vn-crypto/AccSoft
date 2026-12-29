'use strict';
// Kiểm tra nộp thuế.
// (1) Thuế nộp tháng sau (mọi TK thuế trừ nhóm theo chứng từ): nguyên tắc thuế phát sinh tháng N nộp hết trong tháng N+1
//     ⇒ số dư Có cuối tháng N = số tiền nộp (Nợ TK thuế / Có tiền 111–113) trong tháng N+1. Chênh ⇒ nộp thiếu / thừa / chưa nộp;
//     tháng N+1 có TK nộp thừa ≈ TK khác nộp thiếu ⇒ gợi ý nộp nhầm loại thuế.
// (2) Thuế theo chứng từ (sales tax, import tax): mỗi chứng từ hạch toán (Có TK thuế) phải được nộp đúng số tiền của chứng từ đó.
//     Khớp dòng nộp (Nợ TK thuế) với chứng từ: ① cùng số chứng từ ② diễn giải dòng nộp có số chứng từ ③ đúng số tiền (FIFO theo ngày) ④ còn lại FIFO.
const s = v => String(v ?? '').trim(), r2 = v => Math.round((v || 0) * 100) / 100, Z = 0.005;
const okD = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '';
const ymAdd = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(5, 7) + k; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };
const cash = a => /^11[123]/.test(s(a));
const DOCRX = /sales?\s*tax|sell(ing)?\s*tax|selective|import|custom|nhập khẩu|nhap khau|tiêu thụ|tieu thu/i;

function make(db, all, get) {
  const gset = k => { const r = get(`SELECT v FROM settings WHERE k=?`, k); try { return r && r.v ? JSON.parse(r.v) : null; } catch { return null; } };
  const pres = L => [...new Set([].concat(L || []).join(',').split(/[,;\s]+/).map(x => x.replace(/[^0-9A-Za-z]/g, '')).filter(Boolean))];
  const like = (c, P) => '(' + P.map(p => `${c} LIKE '${p}%'`).join(' OR ') + ')';
  // tên TK (lấy tên xuất hiện nhiều nhất trên bút toán)
  function names(P) { const m = new Map(); for (const [c, n] of [['acc_credit', 'acc_credit_name'], ['acc_debit', 'acc_debit_name']])
    for (const r of all(`SELECT ${c} a, ${n} n, count(*) k FROM entries WHERE ${like(c, P)} AND ifnull(${n},'')<>'' GROUP BY 1,2`)) { const o = m.get(r.a); if (!o || r.k > o.k) m.set(r.a, { n: r.n, k: r.k }); }
    return new Map([...m].map(([a, o]) => [a, o.n])); }
  // cấu hình: accs = nhóm TK thuế; doc = TK thuế khớp theo chứng từ (null = tự nhận theo tên TK); excl = TK loại khỏi kiểm tra
  function cfg() { const c = gset('taxpay_cfg') || {}, accs = pres(c.accs && c.accs.length ? c.accs : ['333']), N = names(accs), list = [...N.keys()].sort();
    const auto = list.filter(a => DOCRX.test(N.get(a) || '')), doc = Array.isArray(c.doc) ? pres(c.doc) : auto, excl = pres(c.excl || []);
    return { accs, doc, excl, auto, list: list.map(a => ({ acc: a, name: N.get(a) || '' })), saved: !!gset('taxpay_cfg') }; }
  function setCfg(o = {}) { const v = { accs: pres(o.accs), doc: pres(o.doc), excl: pres(o.excl) }; if (!v.accs.length) throw new Error('Nhập nhóm TK thuế (vd 333)');
    db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES('taxpay_cfg', ?)`).run(JSON.stringify(v)); return cfg(); }
  const isIn = (a, P) => P.some(p => s(a).startsWith(p));

  // (1) THUẾ NỘP THÁNG SAU. o: {from: 'YYYY-MM', to: 'YYYY-MM', tol}
  function monthly(o = {}) { const C = cfg(), tol = Math.max(0.005, +o.tol || 0.5);
    const accOk = a => isIn(a, C.accs) && !C.doc.some(d => s(a).startsWith(d)) && !C.excl.some(d => s(a).startsWith(d));
    const to = /^\d{4}-\d{2}$/.test(o.to || '') ? o.to : (get(`SELECT max(ym) m FROM entries`) || {}).m || '';
    const from = /^\d{4}-\d{2}$/.test(o.from || '') ? o.from : to ? ymAdd(to, -11) : ''; if (!to) return { from, to, accs: [], rows: [], hints: [] };
    const toN = ymAdd(to, 1), maxYm = (get(`SELECT max(ym) m FROM entries`) || {}).m || to, N = names(C.accs), M = new Map(), ob = new Map(), key = (a, ym) => a + '|' + ym;
    const add = (a, ym, k, v) => { const g = M.get(key(a, ym)) || M.set(key(a, ym), { acc: a, ym, cr: 0, drPay: 0, drOth: 0, nPay: 0, pays: [] }).get(key(a, ym)); g[k] += v; return g; };
    // số dư trước kỳ (Có − Nợ)
    for (const [c, sg] of [['acc_credit', 1], ['acc_debit', -1]]) for (const r of all(`SELECT ${c} a, sum(amount) v FROM entries WHERE ym<? AND ${like(c, C.accs)} GROUP BY 1`, from)) if (accOk(r.a)) ob.set(r.a, (ob.get(r.a) || 0) + sg * r.v);
    for (const r of all(`SELECT id, ym, account_date d, document_no doc, acc_debit dr, acc_credit cr, amount a, description ds, partner_debit bp FROM entries WHERE ym>=? AND ym<=? AND (${like('acc_debit', C.accs)} OR ${like('acc_credit', C.accs)})`, from, toN)) {
      if (accOk(r.cr) && r.ym <= to) add(r.cr, r.ym, 'cr', r.a);
      if (accOk(r.dr)) { if (cash(r.cr)) { const g = add(r.dr, r.ym, 'drPay', r.a); g.nPay++; if (g.pays.length < 50) g.pays.push({ id: r.id, d: r.d, doc: r.doc, a: r.a, ds: r.ds, bp: r.bp, cr: r.cr }); } else add(r.dr, r.ym, 'drOth', r.a); } }
    const accs = [...new Set([...ob.keys(), ...[...M.values()].map(g => g.acc)])].sort(), months = []; for (let m = from; m <= to; m = ymAdd(m, 1)) months.push(m);
    const rows = [];
    for (const a of accs) { let bal = ob.get(a) || 0;
      for (const ym of months) { const g = M.get(key(a, ym)) || { cr: 0, drPay: 0, drOth: 0, nPay: 0, pays: [] }, n1 = M.get(key(a, ymAdd(ym, 1))) || { drPay: 0, drOth: 0, nPay: 0, pays: [] };
        const open = bal; bal = bal + g.cr - g.drPay - g.drOth; const close = r2(bal), pay = r2(n1.drPay), diff = r2(pay - close), oth = r2(n1.drOth), known = ymAdd(ym, 1) <= maxYm;
        let st = 'ok'; if (Math.abs(close) < tol && Math.abs(pay) < tol) st = 'none'; else if (Math.abs(diff) < tol) st = 'ok'; else if (Math.abs(pay) < tol) st = close < 0 ? 'neg' : 'unpaid'; else if (diff > 0) st = 'over'; else st = 'under';
        if (st !== 'ok' && st !== 'none' && Math.abs(r2(pay + oth - close)) < tol) st = 'okOth';
        if (!known && (st === 'unpaid' || st === 'under')) st = 'wait';
        rows.push({ acc: a, name: N.get(a) || '', ym, payYm: ymAdd(ym, 1), open: r2(open), cr: r2(g.cr), drPay: r2(g.drPay), drOth: r2(g.drOth), close, pay, othNext: oth, diff, st, nPay: n1.nPay, pays: n1.pays, last: ym === to }); } }
    // gợi ý nộp nhầm: cùng tháng nộp, TK A nộp thừa x, TK B nộp thiếu ≈ x
    const hints = []; for (const ym of months) { const R = rows.filter(x => x.ym === ym), O = R.filter(x => x.st === 'over'), U = R.filter(x => x.st === 'under' || x.st === 'unpaid');
      for (const x of O) for (const y of U) { const ex = x.diff, sh = -y.diff; if (Math.abs(ex - sh) < Math.max(tol, 0.01 * Math.max(ex, sh))) hints.push({ ym, payYm: ymAdd(ym, 1), from: y.acc, fromName: y.name, to: x.acc, toName: x.name, amt: r2(Math.min(ex, sh)), exact: Math.abs(ex - sh) < tol }); } }
    for (const h of hints) for (const x of rows) if (x.ym === h.ym && (x.acc === h.from || x.acc === h.to)) x.hint = x.acc === h.to ? `Có thể nộp nhầm ${h.amt.toLocaleString('en-US')} của TK ${h.from} vào TK này` : `Có thể đã nộp nhầm ${h.amt.toLocaleString('en-US')} sang TK ${h.to}`;
    const cnt = k => rows.filter(x => x.st === k).length;
    return { from, to, tol, accs: accs.map(a => ({ acc: a, name: N.get(a) || '' })), months, rows, hints, maxYm, n: { ok: cnt('ok') + cnt('okOth'), under: cnt('under'), over: cnt('over'), unpaid: cnt('unpaid'), neg: cnt('neg'), wait: cnt('wait') } }; }

  // (2) THUẾ THEO CHỨNG TỪ. o: {from, to (YYYY-MM-DD), acc}
  function byDoc(o = {}) { const C = cfg(), P = C.doc.filter(a => !o.acc || a.startsWith(o.acc) || s(o.acc).startsWith(a)); if (!P.length) return { cfg: C, docs: [], pays: [], accs: [] };
    const to = okD(o.to) || '9999-12-31', from = okD(o.from) || '0000-01-01', N = names(P);
    const L = all(`SELECT id, account_date d, ym, document_no doc, acc_debit dr, acc_credit cr, amount a, description ds, ifnull(description_parent,'') dsp, partner_debit bpD, partner_credit bpC FROM entries WHERE account_date<=? AND (${like('acc_debit', P)} OR ${like('acc_credit', P)}) ORDER BY account_date, id`, to);
    const acr = [], pay = [];
    for (const x of L) { if (isIn(x.cr, P)) { if (x.a > 0) acr.push({ id: x.id, acc: x.cr, d: x.d, doc: s(x.doc), a: x.a, ds: x.ds, bp: s(x.bpC) || s(x.bpD), left: x.a, alloc: [] }); else pay.push({ id: x.id, acc: x.cr, d: x.d, doc: s(x.doc), a: -x.a, ds: x.ds + ' ' + x.dsp, bp: s(x.bpC), cashOk: false, other: x.dr, left: -x.a, alloc: [] }); }
      if (isIn(x.dr, P)) { if (x.a > 0) pay.push({ id: x.id, acc: x.dr, d: x.d, doc: s(x.doc), a: x.a, ds: x.ds + ' ' + x.dsp, bp: s(x.bpD), cashOk: cash(x.cr), other: x.cr, left: x.a, alloc: [] }); else acr.push({ id: x.id, acc: x.dr, d: x.d, doc: s(x.doc), a: -x.a, ds: x.ds, bp: s(x.bpD), left: -x.a, alloc: [] }); } }
    const take = (p, c, how) => { const v = Math.min(p.left, c.left); if (v < Z) return; p.left -= v; c.left -= v; p.alloc.push({ id: c.id, doc: c.doc, d: c.d, v: r2(v), how }); c.alloc.push({ id: p.id, doc: p.doc, d: p.d, v: r2(v), how }); };
    const open = c => c.left > Z;
    // ① cùng số chứng từ, cùng TK
    const byD = new Map(); for (const c of acr) if (c.doc) (byD.get(c.acc + '|' + c.doc) || byD.set(c.acc + '|' + c.doc, []).get(c.acc + '|' + c.doc)).push(c);
    for (const p of pay) for (const c of byD.get(p.acc + '|' + p.doc) || []) if (p.left > Z && open(c)) take(p, c, 'Cùng số chứng từ');
    // ② diễn giải dòng nộp ghi số chứng từ hạch toán
    const docs = [...new Set(acr.filter(c => c.doc.length >= 4).map(c => c.doc))], up = t => String(t || '').toUpperCase();
    for (const p of pay) { if (p.left <= Z) continue; const t = up(p.ds); for (const dn of docs) if (t.includes(up(dn))) for (const c of byD.get(p.acc + '|' + dn) || []) if (p.left > Z && open(c)) take(p, c, 'Diễn giải ghi số chứng từ'); }
    // ③ đúng số tiền: chứng từ còn mở sớm nhất, ngày ≤ ngày nộp (cùng TK)
    for (const p of pay) { if (p.left <= Z) continue; const c = acr.find(c => c.acc === p.acc && open(c) && Math.abs(c.left - p.left) < 0.01 && c.d <= p.d); if (c) take(p, c, 'Đúng số tiền'); }
    // ④ phần còn lại: FIFO cùng TK (chỉ để tính số còn phải nộp; đánh dấu "không khớp chứng từ")
    for (const p of pay) { if (p.left <= Z) continue; for (const c of acr) { if (p.left <= Z) break; if (c.acc === p.acc && open(c) && c.d <= p.d) take(p, c, 'FIFO (không khớp chứng từ)'); } }
    const stC = c => c.left <= Z ? (c.alloc.some(z => /FIFO/.test(z.how)) ? 'fifo' : 'paid') : c.left < c.a - Z ? 'part' : 'unpaid';
    const inR = d => d >= from && d <= to;
    const docsOut = acr.filter(c => inR(c.d) || c.left > Z).map(c => ({ ...c, left: r2(c.left), paid: r2(c.a - c.left), st: stC(c), age: Math.floor((new Date(to === '9999-12-31' ? new Date() : to) - new Date(c.d)) / 864e5), payD: c.alloc.length ? c.alloc[c.alloc.length - 1].d : '' }));
    const paysOut = pay.filter(p => inR(p.d) || p.left > Z).map(p => ({ ...p, left: r2(p.left), st: p.left > Z ? (p.alloc.length ? 'overPart' : 'over') : p.alloc.some(z => /FIFO/.test(z.how)) ? 'fifo' : 'ok' }));
    const bal = new Map(); for (const c of acr) bal.set(c.acc, (bal.get(c.acc) || 0) + c.a); for (const p of pay) bal.set(p.acc, (bal.get(p.acc) || 0) - p.a);
    const accs = [...bal.keys()].sort().map(a => ({ acc: a, name: N.get(a) || '', bal: r2(bal.get(a)), open: r2(acr.filter(c => c.acc === a).reduce((q, c) => q + c.left, 0)), over: r2(pay.filter(p => p.acc === a).reduce((q, p) => q + p.left, 0)) }));
    const cnt = (L, k) => L.filter(x => x.st === k).length;
    return { cfg: C, from: from === '0000-01-01' ? '' : from, to: to === '9999-12-31' ? '' : to, accs, docs: docsOut, pays: paysOut,
      n: { paid: cnt(docsOut, 'paid'), fifo: cnt(docsOut, 'fifo'), part: cnt(docsOut, 'part'), unpaid: cnt(docsOut, 'unpaid'), over: paysOut.filter(p => p.left > Z).length, payFifo: cnt(paysOut, 'fifo') } }; }
  return { cfg, setCfg, monthly, byDoc };
}
module.exports = { make };
