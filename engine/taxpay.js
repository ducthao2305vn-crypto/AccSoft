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
const CITRX = /corporate income|income tax|profit tax|\bcit\b|tndn|thu nhập doanh nghiệp|thu nhap doanh nghiep/i;
const CITKW = 'tạm tính, tam tinh, tạm nộp, tam nop, provisional, instalment, installment, advance, prepaid, 0.5%';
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
    const citAuto = list.filter(a => CITRX.test(N.get(a) || '') && !auto.includes(a)), cit = Array.isArray(c.cit) ? pres(c.cit) : citAuto;
    return { accs, doc, excl, auto, cit, citAuto, citRev: pres(c.citRev && c.citRev.length ? c.citRev : ['511']), citRate: c.citRate != null && +c.citRate >= 0 ? +c.citRate : 0.5, citDue: c.citDue || 3, citKw: c.citKw != null && String(c.citKw).trim() ? String(c.citKw) : CITKW, citMode: c.citMode === 'rev' ? 'rev' : 'entry',
      list: list.map(a => ({ acc: a, name: N.get(a) || '' })), saved: !!gset('taxpay_cfg') }; }
  function setCfg(o = {}) { const v = { accs: pres(o.accs), doc: pres(o.doc), excl: pres(o.excl), cit: pres(o.cit), citRev: pres(o.citRev), citRate: o.citRate === '' || o.citRate == null ? 0.5 : Math.max(0, +o.citRate || 0), citDue: Math.min(12, Math.max(1, +o.citDue || 3)), citKw: String(o.citKw || '').trim() || CITKW, citMode: o.citMode === 'rev' ? 'rev' : 'entry' }; if (!v.accs.length) throw new Error('Nhập nhóm TK thuế (vd 333)');
    db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES('taxpay_cfg', ?)`).run(JSON.stringify(v)); return cfg(); }
  const isIn = (a, P) => P.some(p => s(a).startsWith(p));

  // (1) THUẾ NỘP THÁNG SAU. o: {from: 'YYYY-MM', to: 'YYYY-MM', tol}
  function monthly(o = {}) { const C = cfg(), tol = Math.max(0.005, +o.tol || 0.5);
    const accOk = a => isIn(a, C.accs) && !C.doc.some(d => s(a).startsWith(d)) && !C.cit.some(d => s(a).startsWith(d)) && !C.excl.some(d => s(a).startsWith(d));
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
        // so PHÁT SINH Có tháng N (số phải nộp của tháng) với tiền nộp tháng N+1 – không so số dư, để chênh lệch cũ không lan sang mọi tháng
        const open = bal; bal = bal + g.cr - g.drPay - g.drOth; const close = r2(bal), need = r2(g.cr), pay = r2(n1.drPay), diff = r2(pay - need), oth = r2(n1.drOth), known = ymAdd(ym, 1) <= maxYm, eq = v => Math.abs(v) < tol;
        let st; if (eq(need) && eq(pay)) st = 'none'; else if (eq(diff)) st = 'ok'; else if (eq(pay - (need - g.drOth)) || eq(pay + oth - need)) st = 'okOth'; else if (!known) st = 'wait'; else if (eq(pay - close) && !eq(close)) st = 'okBal'; else if (eq(pay)) st = 'unpaid'; else st = diff > 0 ? 'over' : 'under';
        rows.push({ acc: a, name: N.get(a) || '', ym, payYm: ymAdd(ym, 1), open: r2(open), cr: need, need, drPay: r2(g.drPay), drOth: r2(g.drOth), close, pay, othNext: oth, diff, st, nPay: n1.nPay, pays: n1.pays, last: ym === to }); } }
    // theo tài khoản: chênh tồn từ trước kỳ (dư đầu kỳ − nộp trong tháng đầu) và chênh tồn cuối kỳ (dư cuối − phát sinh tháng cuối)
    const accSum = accs.map(a => { const L = rows.filter(x => x.acc === a), f = M.get(key(a, from)) || { drPay: 0, drOth: 0 }, ob0 = r2(ob.get(a) || 0), lastR = L[L.length - 1] || { close: ob0, need: 0 };
      const K = L.filter(x => !['none', 'wait'].includes(x.st)), bad = K.filter(x => !['ok', 'okOth'].includes(x.st));
      return { acc: a, name: N.get(a) || '', ob: ob0, payFirst: r2(f.drPay), carryIn: r2(ob0 - f.drPay - f.drOth), nOk: K.length - bad.length, nBad: bad.length, sumDiff: r2(bad.reduce((q, x) => q + x.diff, 0)), close: lastR.close, needLast: lastR.need, carryOut: r2(lastR.close - lastR.need) }; });
    // gợi ý nộp nhầm: cùng tháng nộp, TK A nộp thừa x, TK B nộp thiếu ≈ x
    const hints = []; for (const ym of months) { const R = rows.filter(x => x.ym === ym), O = R.filter(x => x.st === 'over'), U = R.filter(x => x.st === 'under' || x.st === 'unpaid');
      for (const x of O) for (const y of U) { const ex = x.diff, sh = -y.diff; if (Math.abs(ex - sh) < Math.max(tol, 0.01 * Math.max(ex, sh))) hints.push({ ym, payYm: ymAdd(ym, 1), from: y.acc, fromName: y.name, to: x.acc, toName: x.name, amt: r2(Math.min(ex, sh)), exact: Math.abs(ex - sh) < tol }); } }
    for (const x of rows) if (x.st === 'over') { const seen = new Map(); for (const p of x.pays) seen.set(r2(p.a), (seen.get(r2(p.a)) || 0) + 1);
      const dup = [...seen].filter(([v, c]) => c > 1 && v > 0); if (dup.length) x.hint = `Có khoản nộp trùng số tiền (${dup.map(([v, c]) => `${v.toLocaleString('en-US')} × ${c}`).join(', ')}) – kiểm tra nộp / hạch toán trùng`;
      else if (Math.abs(x.pay - 2 * x.need) < tol) x.hint = 'Đã nộp gấp đôi số phát sinh – có thể nộp / hạch toán trùng'; }
    for (const h of hints) for (const x of rows) if (x.ym === h.ym && (x.acc === h.from || x.acc === h.to)) x.hint = x.acc === h.to ? `Có thể nộp nhầm ${h.amt.toLocaleString('en-US')} của TK ${h.from} vào TK này` : `Có thể đã nộp nhầm ${h.amt.toLocaleString('en-US')} sang TK ${h.to}`;
    const cnt = k => rows.filter(x => x.st === k).length;
    return { from, to, tol, accs: accs.map(a => ({ acc: a, name: N.get(a) || '' })), months, rows, hints, maxYm, accSum, n: { okBal: cnt('okBal'), ok: cnt('ok') + cnt('okOth'), under: cnt('under'), over: cnt('over'), unpaid: cnt('unpaid'), neg: cnt('neg'), wait: cnt('wait') } }; }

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
    // gợi ý: nộp sai số tiền so với chứng từ cùng số; nộp trùng (khoản nộp thừa trùng số tiền với khoản nộp khác)
    const fm = v => r2(v).toLocaleString('en-US');
    for (const c of docsOut) { const same = pay.filter(p => p.acc === c.acc && p.doc && p.doc === c.doc);
      if (c.st === 'part' && same.length) c.hint = `Nộp ${fm(same.reduce((q, p) => q + p.a, 0))} theo chứng từ ${c.doc} – thiếu ${fm(c.left)} so với số thuế ${fm(c.a)}`;
      else if (c.st === 'part' || c.st === 'unpaid') { const near = pay.find(p => p.acc === c.acc && p.left > Z && p.d >= c.d); c.hint = near ? `Có khoản nộp chưa gắn chứng từ ${near.doc} ${near.d} ${fm(near.left)} – kiểm tra có phải nộp cho chứng từ này` : c.st === 'unpaid' ? 'Chưa thấy khoản nộp nào' : `Đã nộp ${fm(c.a - c.left)}${c.alloc.some(z => /FIFO/.test(z.how)) ? ' (khoản nộp không ghi số chứng từ này)' : ''} – còn thiếu ${fm(c.left)}`; }
      else if (c.st === 'fifo') c.hint = 'Đủ tiền nhưng khoản nộp không ghi số chứng từ / khác số tiền – kiểm tra lại'; }
    for (const p of paysOut) { if (p.left <= Z) continue; const dup = pay.find(q => q !== p && q.id !== p.id && q.acc === p.acc && Math.abs(q.a - p.a) < 0.01 && (q.doc === p.doc || q.d === p.d));
      const same = acr.filter(c => c.acc === p.acc && p.doc && c.doc === p.doc);
      p.hint = dup ? `Trùng số tiền với khoản nộp ${dup.doc} ${dup.d} – có thể nộp / hạch toán trùng` : same.length ? `Nộp thừa ${fm(p.left)} so với chứng từ ${p.doc} (thuế ${fm(same.reduce((q, c) => q + c.a, 0))})` : !p.cashOk ? `Nợ TK thuế đối ứng ${p.other || '?'} (không phải tiền) – kiểm tra bút toán` : 'Không có chứng từ hạch toán tương ứng – có thể nộp sai loại thuế / sai số tiền'; }
    const accs = [...bal.keys()].sort().map(a => { const sm = (L, f) => r2(L.filter(x => x.acc === a && f(x)).reduce((q, x) => q + x.a, 0)), ob = r2(sm(acr, c => c.d < from) - sm(pay, p => p.d < from));
      return { acc: a, name: N.get(a) || '', bal: r2(bal.get(a)), ob, crIn: sm(acr, c => inR(c.d)), payIn: sm(pay, p => inR(p.d)),
        openPrior: r2(acr.filter(c => c.acc === a && c.d < from).reduce((q, c) => q + c.left, 0)), openIn: r2(acr.filter(c => c.acc === a && c.d >= from).reduce((q, c) => q + c.left, 0)),
        open: r2(acr.filter(c => c.acc === a).reduce((q, c) => q + c.left, 0)), over: r2(pay.filter(p => p.acc === a).reduce((q, p) => q + p.left, 0)) }; });
    const cnt = (L, k) => L.filter(x => x.st === k).length;
    return { cfg: C, from: from === '0000-01-01' ? '' : from, to: to === '9999-12-31' ? '' : to, accs, docs: docsOut, pays: paysOut,
      n: { paid: cnt(docsOut, 'paid'), fifo: cnt(docsOut, 'fifo'), part: cnt(docsOut, 'part'), unpaid: cnt(docsOut, 'unpaid'), over: paysOut.filter(p => p.left > Z).length, payFifo: cnt(paysOut, 'fifo') } }; }
  // (3) THUẾ TNDN: tạm nộp tháng N+1 = tỷ lệ % × doanh thu chịu thuế tháng N; quyết toán năm Y (thuế cả năm − đã tạm nộp) nộp chậm nhất tháng citDue năm Y+1.
  //     Tháng nộp 1..citDue của năm Y+1: phần nộp vượt mức tạm nộp phải nộp = tiền quyết toán năm Y.
  function cit(o = {}) { const C = cfg(), tol = Math.max(0.005, +o.tol || 0.5); if (!C.cit.length) return { cfg: C, accs: [], months: [], rows: [], years: [], sumry: null };
    const P = C.cit, isC = a => isIn(a, P) && !C.excl.some(d => s(a).startsWith(d)), rate = C.citRate / 100, due = C.citDue,
      kws = String(C.citKw).split(/[,;\n]+/).map(x => x.trim().normalize('NFC').toLowerCase()).filter(x => x.length >= 3), isProv = r => { const t = `${r.ds || ''} ${r.doc || ''}`.normalize('NFC').toLowerCase(); return kws.some(k => t.includes(k)); };
    const maxYm = (get(`SELECT max(ym) m FROM entries`) || {}).m || '';
    const to = /^\d{4}-\d{2}$/.test(o.to || '') ? o.to : maxYm, from = /^\d{4}-\d{2}$/.test(o.from || '') ? o.from : to ? ymAdd(to, -11) : ''; if (!to) return { cfg: C, accs: [], months: [], rows: [], years: [], sumry: null };
    const y0 = +from.slice(0, 4) - 1, lo = `${y0}-01`, hi = ymAdd(`${+to.slice(0, 4) + 1}-12`, 0), M = new Map(), mo = ym => M.get(ym) || M.set(ym, { ym, rev: 0, acr: 0, prov: 0, adj: 0, pay: 0, pays: [], provL: [] }).get(ym);
    for (const [c, sg] of [['acc_credit', 1], ['acc_debit', -1]]) for (const r of all(`SELECT ym, sum(amount) v FROM entries WHERE ym>=? AND ym<=? AND ${like(c, C.citRev)} AND ifnull(acc_debit,'') NOT LIKE '911%' AND ifnull(acc_credit,'') NOT LIKE '911%' GROUP BY 1`, lo, hi)) mo(r.ym).rev += sg * r.v;
    for (const r of all(`SELECT id, ym, account_date d, document_no doc, acc_debit dr, acc_credit cr, amount a, description ds FROM entries WHERE ym>=? AND ym<=? AND (${like('acc_debit', P)} OR ${like('acc_credit', P)})`, lo, hi)) {
      if (isC(r.cr)) { const g = mo(r.ym); g.acr += r.a; if (isProv(r)) { g.prov += r.a; if (g.provL.length < 10) g.provL.push({ doc: r.doc, d: r.d, a: r.a, ds: r.ds }); } }
      if (isC(r.dr)) { if (cash(r.cr)) { const g = mo(r.ym); g.pay += r.a; if (g.pays.length < 30) g.pays.push({ doc: r.doc, d: r.d, a: r.a, ds: r.ds }); } else mo(r.ym).adj += r.a; } }
    const get0 = ym => M.get(ym) || { ym, rev: 0, acr: 0, prov: 0, adj: 0, pay: 0, pays: [], provL: [] };
    // phải tạm nộp tháng N: theo bút toán tạm tính (mặc định); tháng không có bút toán tạm tính → dự phòng % doanh thu
    const hasProv = [...M.values()].some(g => g.prov > 0), basis = ym => C.citMode === 'entry' && hasProv && get0(ym).prov > 0 ? 'entry' : 'rev';
    const req = ym => basis(ym) === 'entry' ? r2(get0(ym).prov) : r2(Math.max(0, get0(ym).rev) * rate);
    // tách tiền nộp từng tháng: tạm nộp cho tháng trước (≤ mức phải nộp trong cửa sổ quyết toán) + phần quyết toán
    const split = payYm => { const p = r2(get0(payYm).pay), q = req(ymAdd(payYm, -1)), win = +payYm.slice(5, 7) <= due;
      return win ? { inst: Math.min(p, q), settle: r2(Math.max(0, p - q)) } : { inst: p, settle: 0 }; };
    const months = []; for (let m = from; m <= to; m = ymAdd(m, 1)) months.push(m);
    const rows = months.map(ym => { const g = get0(ym), py = ymAdd(ym, 1), sp = split(py), q = req(ym), known = py <= maxYm, diff = r2(sp.inst - q);
      let st = Math.abs(diff) < tol ? 'ok' : !known ? 'wait' : sp.inst < tol ? 'unpaid' : diff < 0 ? 'under' : 'over'; if (q < tol && sp.inst < tol) st = 'none';
      return { ym, payYm: py, rev: r2(g.rev), req: q, basis: basis(ym), revReq: r2(Math.max(0, g.rev) * rate), prov: r2(g.prov), real: r2(g.acr - g.prov), provL: g.provL, acr: r2(g.acr), adj: r2(g.adj), pay: r2(get0(py).pay), inst: r2(sp.inst), settle: sp.settle, diff, st, pays: get0(py).pays }; });
    for (const x of rows) { const seen = new Map(); for (const p of x.pays) seen.set(r2(p.a), (seen.get(r2(p.a)) || 0) + 1); const dup = [...seen].filter(([v, c]) => c > 1 && v > 0);
      if (x.st === 'over' && dup.length) x.hint = `Có khoản nộp trùng số tiền (${dup.map(([v, c]) => `${v.toLocaleString('en-US')} × ${c}`).join(', ')}) – kiểm tra nộp / hạch toán trùng`;
      else if (x.st === 'over' && x.req > 0 && Math.abs(x.inst - 2 * x.req) < tol) x.hint = 'Đã nộp gấp đôi số tạm tính – có thể nộp / hạch toán trùng';
      else if (x.settle > 0) x.hint = `Phần nộp vượt mức tạm nộp ${x.settle.toLocaleString('en-US')} tính là quyết toán năm ${+x.payYm.slice(0, 4) - 1}`;
      else if (x.basis === 'rev' && x.req > 0 && C.citMode === 'entry') x.hint = 'Tháng không có bút toán tạm tính – tạm dùng % doanh thu'; }
    // số dư TK TNDN trong kỳ: dư đầu + tạm tính + thuế thực − Nợ khác − nộp = dư cuối
    const sumP = k => r2(months.reduce((q, ym) => q + get0(ym)[k], 0));
    const ob0 = r2((get(`SELECT sum(CASE WHEN ${like('acc_credit', P)} THEN amount ELSE 0 END) - sum(CASE WHEN ${like('acc_debit', P)} THEN amount ELSE 0 END) v FROM entries WHERE ym < ? AND (${like('acc_credit', P)} OR ${like('acc_debit', P)})`, from) || {}).v || 0);
    const sumry = { ob: ob0, prov: sumP('prov'), real: r2(sumP('acr') - sumP('prov')), adj: sumP('adj'), pay: sumP('pay') }; sumry.close = r2(sumry.ob + sumry.prov + sumry.real - sumry.adj - sumry.pay);
    // quyết toán năm
    const years = []; for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) { let tax = 0, inst = 0, settle = 0;
      for (let m = 1; m <= 12; m++) { const ym = `${y}-${String(m).padStart(2, '0')}`, g = get0(ym); tax += g.acr - g.adj; inst += split(ymAdd(ym, 1)).inst; }
      for (let m = 1; m <= due; m++) settle += split(`${y + 1}-${String(m).padStart(2, '0')}`).settle;
      const need = r2(tax - inst), diff = r2(settle - need), dl = `${y + 1}-${String(due).padStart(2, '0')}`, known = dl <= maxYm;
      const st = Math.abs(diff) < tol ? 'ok' : !known ? 'wait' : settle < tol && need > 0 ? 'unpaid' : diff < 0 ? 'under' : 'over';
      years.push({ y, tax: r2(tax), inst: r2(inst), need, settle: r2(settle), diff, st, dl, partial: !known }); }
    const N = names(P), end = ymAdd(to, 1) + '-01', bal = {};
    for (const a of N.keys()) { if (!isC(a)) continue; const g = get(`SELECT sum(CASE WHEN acc_credit=? THEN amount ELSE 0 END) - sum(CASE WHEN acc_debit=? THEN amount ELSE 0 END) v FROM entries WHERE account_date < ? AND (acc_credit=? OR acc_debit=?)`, a, a, end, a, a); bal[a] = r2((g && g.v) || 0); }
    return { cfg: C, from, to, maxYm, hasProv, sumry, accs: [...N.keys()].filter(isC).map(a => ({ acc: a, name: N.get(a) || '', bal: bal[a] })), months, rows, years }; }

  // (4) TỔNG QUAN: mọi loại thuế × tháng – nộp đúng hay chưa
  function overview(o = {}) { const Mo = monthly(o), Ci = cit(o), months = Mo.months.length ? Mo.months : Ci.months, D = byDoc({ from: months[0] ? months[0] + '-01' : '', to: months.length ? months[months.length - 1] + '-31' : '' });
    const lines = [];
    for (const a of Mo.accs) lines.push({ kind: 'm', acc: a.acc, name: a.name, cells: months.map(ym => { const x = Mo.rows.find(r => r.acc === a.acc && r.ym === ym); return x ? { st: x.st, diff: x.diff, hint: x.hint || '' } : null; }) });
    if (Ci.rows.length) lines.push({ kind: 'cit', acc: Ci.accs.map(a => a.acc).join(', '), name: 'Thuế TNDN – tạm nộp ' + Ci.cfg.citRate + '% doanh thu', cells: months.map(ym => { const x = Ci.rows.find(r => r.ym === ym); return x ? { st: x.st, diff: x.diff } : null; }), years: Ci.years });
    for (const a of D.accs) lines.push({ kind: 'd', acc: a.acc, name: a.name, cells: months.map(ym => { const L = D.docs.filter(c => c.acc === a.acc && c.d.slice(0, 7) === ym); if (!L.length) return null;
      const bad = L.filter(c => c.st !== 'paid'), left = r2(L.reduce((q, c) => q + c.left, 0)); return { st: !bad.length ? 'ok' : left > Z ? (L.some(c => c.st === 'part') ? 'under' : 'unpaid') : 'fifo', diff: -left, n: L.length, nBad: bad.length }; }) });
    const bal = {}, last = months[months.length - 1]; for (const r of Mo.rows) if (r.ym === last) bal[r.acc] = r.close; for (const a of Ci.accs || []) bal[a.acc] = a.bal; for (const a of D.accs) bal[a.acc] = a.bal;
    return { months, lines, maxYm: Mo.maxYm || Ci.maxYm, hints: Mo.hints, citYears: Ci.years, bal, to: last }; }
  return { cfg, setCfg, monthly, byDoc, cit, overview };
}
module.exports = { make };
