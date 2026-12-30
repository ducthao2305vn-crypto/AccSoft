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
const PITRX = /personal|\bpit\b|tncn|cá nhân|ca nhan/i;
// mẫu diễn giải: bỏ số / ngày tháng để gom các bút toán cùng loại (vd "Tạm nộp thuế TNDN tháng 5/2026" → "tạm nộp thuế tndn tháng #")
const pat = d => String(d || '').normalize('NFC').toLowerCase().replace(/\d+([\/.\-]\d+)*/g, '#').replace(/\s+/g, ' ').trim() || '(trống)';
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
    const citAuto = list.filter(a => CITRX.test(N.get(a) || '') && !PITRX.test(N.get(a) || '') && !auto.includes(a)), cit = Array.isArray(c.cit) ? pres(c.cit) : citAuto;
    return { accs, doc, excl, auto, cit, citAuto, citRev: pres(c.citRev && c.citRev.length ? c.citRev : ['511']), citRate: c.citRate != null && +c.citRate >= 0 ? +c.citRate : 0.5, citDue: c.citDue || 3, citKw: c.citKw != null && String(c.citKw).trim() ? String(c.citKw) : CITKW, citMode: c.citMode === 'rev' ? 'rev' : 'entry',
      list: list.map(a => ({ acc: a, name: N.get(a) || '' })), saved: !!gset('taxpay_cfg') }; }
  function setCfg(o = {}) { const v = { accs: pres(o.accs), doc: pres(o.doc), excl: pres(o.excl), cit: pres(o.cit), citRev: pres(o.citRev), citRate: o.citRate === '' || o.citRate == null ? 0.5 : Math.max(0, +o.citRate || 0), citDue: Math.min(12, Math.max(1, +o.citDue || 3)), citKw: String(o.citKw || '').trim() || CITKW, citMode: o.citMode === 'rev' ? 'rev' : 'entry' }; if (!v.accs.length) throw new Error('Nhập nhóm TK thuế (vd 333)');
    db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES('taxpay_cfg', ?)`).run(JSON.stringify(v)); return cfg(); }
  const isIn = (a, P) => P.some(p => s(a).startsWith(p));
  // phân loại bút toán Có TK TNDN theo mẫu diễn giải: người dùng chọn mẫu nào là bút toán TRÍCH (thuế thực); còn lại là tạm tính
  function setCitPat(o = {}) { if (o.reset) db.prepare(`DELETE FROM settings WHERE k='taxpay_citpat'`).run();
    else db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES('taxpay_citpat', ?)`).run(JSON.stringify({ saved: true, acr: [...new Set([].concat(o.acr || []).map(String))] })); return true; }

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

  // (2) THUẾ THEO CHỨNG TỪ (sales tax, import tax): ghép khoản nộp ↔ chứng từ hạch toán thành NHÓM CLEAR (tổng nộp = tổng chứng từ).
  //     Thứ tự: ⓪ ghép thủ công (lưu settings taxpay_match, khoá ổn định qua nạp lại) ① cùng số chứng từ ② diễn giải dòng nộp ghi số chứng từ
  //     ③ 1 nộp = 1 chứng từ đúng số tiền ④ 1 nộp = tổng nhiều chứng từ ⑤ 1 chứng từ = tổng nhiều lần nộp ⑥ nộp gộp cả tháng. Còn lại = chưa clear.
  // gộp các dòng cùng số chứng từ (cùng TK) thành 1 đơn vị; khoá = TK|số chứng từ (giữ nguyên khi nạp lại dữ liệu)
  const units = L => { const m = new Map(); for (const x of L) { const k = x.doc ? `${x.acc}|${x.doc}` : `${x.acc}|#${x.id}`; let u = m.get(k);
      if (!u) m.set(k, u = { k, acc: x.acc, doc: x.doc || '(không số)', d: x.d, a: 0, n: 0, ds: x.ds, bp: x.bp, cashOk: x.cashOk !== false, other: x.other, lines: [] });
      u.a += x.a; u.n++; if (x.d < u.d) u.d = x.d; if (x.cashOk === false) u.cashOk = false; if (u.lines.length < 30) u.lines.push({ d: x.d, a: r2(x.a), ds: x.ds }); }
    return [...m.values()].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0); };
  function loadDoc(P, to) { const acrL = [], payL = [];
    for (const x of all(`SELECT id, account_date d, ym, document_no doc, acc_debit dr, acc_credit cr, amount a, description ds, ifnull(description_parent,'') dsp, partner_debit bpD, partner_credit bpC FROM entries WHERE account_date<=? AND (${like('acc_debit', P)} OR ${like('acc_credit', P)}) ORDER BY account_date, id`, to)) {
      if (isIn(x.cr, P)) { if (x.a > 0) acrL.push({ id: x.id, acc: x.cr, d: x.d, doc: s(x.doc), a: x.a, ds: x.ds, bp: s(x.bpC) || s(x.bpD) }); else payL.push({ id: x.id, acc: x.cr, d: x.d, doc: s(x.doc), a: -x.a, ds: s(x.ds + ' ' + x.dsp), bp: s(x.bpC), cashOk: false, other: x.dr }); }
      if (isIn(x.dr, P)) { if (x.a > 0) payL.push({ id: x.id, acc: x.dr, d: x.d, doc: s(x.doc), a: x.a, ds: s(x.ds + ' ' + x.dsp), bp: s(x.bpD), cashOk: cash(x.cr), other: x.cr }); else acrL.push({ id: x.id, acc: x.dr, d: x.d, doc: s(x.doc), a: -x.a, ds: x.ds, bp: s(x.bpD) }); } }
    return { acr: units(acrL), pay: units(payL) }; }
  const MAXLE = 1; // ghép thủ công: chỉ cho lệch số lẻ (< 1)
  function setMatch(o = {}) { let L = gset('taxpay_match') || [];
    if (o.del) { const k = new Set([].concat(o.del)); L = L.filter(g => !g.acr.concat(g.pay).some(x => k.has(x))); }
    if (o.add) { const g = { acr: [].concat(o.add.acr || []).map(String), pay: [].concat(o.add.pay || []).map(String), at: new Date().toISOString().slice(0, 10) };
      if (!g.acr.length || !g.pay.length) throw new Error('Chọn ít nhất 1 chứng từ hạch toán và 1 chứng từ nộp tiền');
      const U = loadDoc(cfg().doc, '9999-12-31'), sum = (L, K) => L.filter(u => K.includes(u.k)).reduce((q, u) => q + u.a, 0), df = r2(sum(U.pay, g.pay) - sum(U.acr, g.acr));
      if (Math.abs(df) >= MAXLE) throw new Error(`Số tiền không khớp: tổng nộp − tổng chứng từ = ${df.toLocaleString('en-US')}. Chỉ được lệch số lẻ (< ${MAXLE}).`); const used = new Set(g.acr.concat(g.pay)); L = L.filter(x => !x.acr.concat(x.pay).some(k => used.has(k))); L.push(g); }
    db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES('taxpay_match', ?)`).run(JSON.stringify(L)); return L.length; }
  // tìm tập con (≤ kMax phần tử) có tổng = target (đơn vị xu); C đã sắp xếp; giới hạn số bước
  function subset(C, target, kMax, tolC) { let steps = 0, best = null; const n = C.length, suf = []; for (let i = n - 1, t = 0; i >= 0; i--) { t += C[i].c; suf[i] = t; }
    const go = (i, sum, pick) => { if (best || ++steps > 150000) return; if (Math.abs(sum - target) <= tolC && pick.length > 1) { best = pick.slice(); return; }
      if (pick.length >= kMax || i >= n || sum > target + tolC || sum + suf[i] < target - tolC) return;
      pick.push(C[i]); go(i + 1, sum + C[i].c, pick); pick.pop(); go(i + 1, sum, pick); };
    go(0, 0, []); return best; }
  function byDoc(o = {}) { const C = cfg(), P = C.doc.filter(a => !o.acc || a.startsWith(o.acc) || s(o.acc).startsWith(a)); if (!P.length) return { cfg: C, groups: [], docs: [], pays: [], accs: [], n: {} };
    const to = okD(o.to) || '9999-12-31', from = okD(o.from) || '0000-01-01', N = names(P), tol = Math.max(0.005, +o.tol || 0.5), tolC = Math.round(tol * 100);
    const { acr, pay } = loadDoc(P, to); for (const x of acr.concat(pay)) { x.c = Math.round(x.a * 100); x.g = 0; }
    const groups = [], mk = (A, Pp, how) => { if (!A.length && !Pp.length) return; const id = groups.length + 1, sa = r2(A.reduce((q, x) => q + x.a, 0)), sp = r2(Pp.reduce((q, x) => q + x.a, 0));
      for (const x of A.concat(Pp)) x.g = id; groups.push({ id, how, acc: (A[0] || Pp[0]).acc, acr: A, pay: Pp, sa, sp, diff: r2(sp - sa), d: [...A, ...Pp].map(x => x.d).sort().pop() }); };
    const fA = a => !a.g, fP = p => !p.g, eqC = (x, y) => Math.abs(x - y) <= tolC, sumC = L => L.reduce((q, x) => q + x.c, 0);
    // ⓪ thủ công
    const byK = new Map(acr.concat(pay).map(x => [x.k, x]));
    for (const m of gset('taxpay_match') || []) { const A = m.acr.map(k => byK.get(k)).filter(x => x && fA(x) && acr.includes(x)), Pp = m.pay.map(k => byK.get(k)).filter(x => x && fP(x) && pay.includes(x)); if (A.length && Pp.length) mk(A, Pp, 'Ghép thủ công'); }
    // ① cùng số chứng từ (cùng TK): mọi chứng từ hạch toán + mọi khoản nộp mang số đó
    const pK = new Map(pay.map(p => [p.k, p])); for (const a of acr) { const p = pK.get(a.k); if (fA(a) && p && fP(p) && !a.k.includes('|#')) mk([a], [p], 'Cùng số chứng từ'); }
    // ② diễn giải dòng nộp ghi số chứng từ (có thể ghi nhiều số)
    const docsList = [...new Set(acr.filter(a => a.doc.length >= 4).map(a => a.doc))], up = t => String(t || '').toUpperCase();
    for (const p of pay) { if (!fP(p)) continue; const t = up(p.ds), A = acr.filter(a => fA(a) && a.acc === p.acc && a.doc.length >= 4 && t.includes(up(a.doc)));
      if (A.length) { const Pp = pay.filter(q => fP(q) && q.acc === p.acc && A.some(a => up(q.ds).includes(up(a.doc)))); mk(A, Pp, 'Diễn giải ghi số chứng từ'); } }
    // ③④ theo thứ tự ngày nộp: 1 – 1 đúng số tiền (chứng từ sớm nhất), không có thì 1 nộp = tổng nhiều chứng từ (trong 180 ngày trước ngày nộp)
    const dAdd = (d, k) => new Date(new Date(d).getTime() + k * 864e5).toISOString().slice(0, 10);
    for (const p of pay) { if (!fP(p)) continue; const a = acr.find(a => fA(a) && a.acc === p.acc && eqC(a.c, p.c) && a.d <= p.d); if (a) { mk([a], [p], 'Đúng số tiền'); continue; }
      const lo = dAdd(p.d, -180), Cd = acr.filter(a => fA(a) && a.acc === p.acc && a.d <= p.d && a.d >= lo).slice(-24), S = subset(Cd, p.c, 10, tolC); if (S) mk(S, [p], 'Một lần nộp cho nhiều chứng từ'); }
    // ⑤ 1 chứng từ = nhiều lần nộp (nộp trong 180 ngày sau chứng từ)
    for (const a of acr) { if (!fA(a)) continue; const hi = dAdd(a.d, 180), Cp = pay.filter(p => fP(p) && p.acc === a.acc && p.d >= a.d && p.d <= hi).slice(0, 16);
      const S = subset(Cp, a.c, 6, tolC); if (S) mk([a], S, 'Nhiều lần nộp cho một chứng từ'); }
    // ⑥ nộp gộp cả tháng: chứng từ còn lại của tháng M = khoản nộp còn lại trong tháng M hoặc M+1
    const byM = (L, f) => { const m = new Map(); for (const x of L) if (f(x)) { const k = x.acc + '|' + x.d.slice(0, 7); (m.get(k) || m.set(k, []).get(k)).push(x); } return m; };
    const AM = byM(acr, fA); for (const [k, A] of AM) { const [acc, ym] = k.split('|'); for (const m2 of [ym, ymAdd(ym, 1)]) { const Pp = pay.filter(p => fP(p) && p.acc === acc && p.d.slice(0, 7) === m2); if (Pp.length && A.every(fA) && eqC(sumC(A), sumC(Pp))) { mk(A, Pp, 'Nộp gộp cả tháng'); break; } } }
    const inR = d => d >= from && d <= to, fm = v => r2(v).toLocaleString('en-US');
    // gợi ý cho nhóm lệch và dòng chưa clear
    for (const g of groups) if (Math.abs(g.diff) >= tol) g.hint = g.diff < 0 ? `Nộp thiếu ${fm(-g.diff)} so với chứng từ` : `Nộp thừa ${fm(g.diff)} so với chứng từ`;
    const oA = acr.filter(fA), oP = pay.filter(fP);
    for (const p of oP) { const dup = pay.find(q => q !== p && q.acc === p.acc && q.c === p.c && (q.doc === p.doc || q.d === p.d));
      p.hint = dup ? `Trùng số tiền với khoản nộp ${dup.doc} ${dup.d} – có thể nộp / hạch toán trùng` : !p.cashOk ? `Nợ TK thuế đối ứng ${p.other || '?'} (không phải tiền) – kiểm tra bút toán` : oA.some(a => a.acc === p.acc && a.d <= p.d) ? 'Không tìm được tổ hợp chứng từ có tổng đúng bằng số nộp – ghép thủ công hoặc kiểm tra số tiền' : 'Không có chứng từ hạch toán nào trước ngày nộp – có thể nộp sai loại thuế'; }
    for (const a of oA) a.hint = oP.some(p => p.acc === a.acc && p.d >= a.d) ? 'Có khoản nộp chưa clear sau ngày chứng từ – ghép thủ công nếu đúng' : 'Chưa thấy khoản nộp nào';
    const gOut = groups.filter(g => g.acr.concat(g.pay).some(x => inR(x.d))).map(g => ({ ...g, acr: g.acr.map(({ c, g: _, ...x }) => x), pay: g.pay.map(({ c, g: _, ...x }) => x) }));
    const clean = x => { const { c, g, ...y } = x; return { ...y, a: r2(y.a), prior: y.d < from }; };
    const docs = oA.map(clean), pays = oP.map(clean);
    const accs = [...new Set(acr.concat(pay).map(x => x.acc))].sort().map(a => { const sm = (L, f) => r2(L.filter(x => x.acc === a && f(x)).reduce((q, x) => q + x.a, 0));
      const gd = r2(groups.filter(g => g.acc === a).reduce((q, g) => q + g.sa - g.sp, 0));
      return { acc: a, name: N.get(a) || '', ob: r2(sm(acr, x => x.d < from) - sm(pay, x => x.d < from)), crIn: sm(acr, x => inR(x.d)), payIn: sm(pay, x => inR(x.d)), bal: r2(sm(acr, () => true) - sm(pay, () => true)),
        openPrior: sm(oA, x => x.d < from), openIn: sm(oA, x => x.d >= from), over: sm(oP, () => true), gDiff: gd }; });
    const gIn = gOut, cntA = gIn.reduce((q, g) => q + g.acr.filter(x => inR(x.d)).length, 0);
    return { cfg: C, from: from === '0000-01-01' ? '' : from, to: to === '9999-12-31' ? '' : to, accs, groups: gOut, docs, pays,
      n: { groups: gIn.length, gOk: gIn.filter(g => Math.abs(g.diff) < tol).length, gDiff: gIn.filter(g => Math.abs(g.diff) >= tol).length, docOk: cntA, docOpen: docs.length, payOpen: pays.length, manual: gIn.filter(g => g.how === 'Ghép thủ công').length } }; }
  // (3) THUẾ TNDN: tạm nộp tháng N+1 = tỷ lệ % × doanh thu chịu thuế tháng N; quyết toán năm Y (thuế cả năm − đã tạm nộp) nộp chậm nhất tháng citDue năm Y+1.
  //     Tháng nộp 1..citDue của năm Y+1: phần nộp vượt mức tạm nộp phải nộp = tiền quyết toán năm Y.
  function cit(o = {}) { const C = cfg(), tol = Math.max(0.005, +o.tol || 0.5); if (!C.cit.length) return { cfg: C, accs: [], months: [], rows: [], years: [], sumry: null };
    const P = C.cit, isC = a => isIn(a, P) && !C.excl.some(d => s(a).startsWith(d)), rate = C.citRate / 100, due = C.citDue,
      kws = String(C.citKw).split(/[,;\n]+/).map(x => x.trim().normalize('NFC').toLowerCase()).filter(x => x.length >= 3), kwProv = r => { const t = `${r.ds || ''} ${r.doc || ''}`.normalize('NFC').toLowerCase(); return kws.some(k => t.includes(k)); },
      CP = gset('taxpay_citpat') || {}, acrSet = new Set(CP.acr || []), isProv = r => CP.saved ? !acrSet.has(pat(r.ds)) : kwProv(r), PT = new Map();
    const maxYm = (get(`SELECT max(ym) m FROM entries`) || {}).m || '';
    const to = /^\d{4}-\d{2}$/.test(o.to || '') ? o.to : maxYm, from = /^\d{4}-\d{2}$/.test(o.from || '') ? o.from : to ? ymAdd(to, -11) : ''; if (!to) return { cfg: C, accs: [], months: [], rows: [], years: [], sumry: null };
    const y0 = +from.slice(0, 4) - 1, lo = `${y0}-01`, hi = ymAdd(`${+to.slice(0, 4) + 1}-12`, 0), M = new Map(), mo = ym => M.get(ym) || M.set(ym, { ym, rev: 0, acr: 0, prov: 0, adj: 0, pay: 0, pays: [], provL: [] }).get(ym);
    for (const [c, sg] of [['acc_credit', 1], ['acc_debit', -1]]) for (const r of all(`SELECT ym, sum(amount) v FROM entries WHERE ym>=? AND ym<=? AND ${like(c, C.citRev)} AND ifnull(acc_debit,'') NOT LIKE '911%' AND ifnull(acc_credit,'') NOT LIKE '911%' GROUP BY 1`, lo, hi)) mo(r.ym).rev += sg * r.v;
    for (const r of all(`SELECT id, ym, account_date d, document_no doc, acc_debit dr, acc_credit cr, amount a, description ds FROM entries WHERE ym>=? AND ym<=? AND (${like('acc_debit', P)} OR ${like('acc_credit', P)})`, lo, hi)) {
      if (isC(r.cr)) { const g = mo(r.ym), pv = isProv(r), k = pat(r.ds), q = PT.get(k) || PT.set(k, { pat: k, sample: r.ds || '', doc: r.doc || '', n: 0, a: 0, acr: !pv, first: r.d, last: r.d }).get(k);
        q.n++; q.a += r.a; if (r.d < q.first) q.first = r.d; if (r.d > q.last) q.last = r.d; g.acr += r.a; if (pv) { g.prov += r.a; if (g.provL.length < 10) g.provL.push({ doc: r.doc, d: r.d, a: r.a, ds: r.ds }); } }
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
      return { ym, payYm: py, rev: r2(g.rev), req: q, basis: basis(ym), revReq: r2(Math.max(0, g.rev) * rate), prov: r2(g.prov), real: r2(g.acr - g.prov), acrY: +ym.slice(5) === 12 ? r2([...Array(12)].reduce((q, _, i) => { const h = get0(`${ym.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`); return q + h.acr - h.prov; }, 0)) : 0, provL: g.provL, acr: r2(g.acr), adj: r2(g.adj), pay: r2(get0(py).pay), inst: r2(sp.inst), settle: sp.settle, diff, st, pays: get0(py).pays }; });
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
    const years = []; for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) { let tax = 0, inst = 0, settle = 0, provY = 0, acrY = 0, adjY = 0;
      for (let m = 1; m <= 12; m++) { const ym = `${y}-${String(m).padStart(2, '0')}`, g = get0(ym); tax += g.acr - g.adj; provY += g.prov; acrY += g.acr - g.prov; adjY += g.adj; inst += split(ymAdd(ym, 1)).inst; }
      for (let m = 1; m <= due; m++) settle += split(`${y + 1}-${String(m).padStart(2, '0')}`).settle;
      const need = r2(tax - inst), diff = r2(settle - need), dl = `${y + 1}-${String(due).padStart(2, '0')}`, known = dl <= maxYm;
      const st = Math.abs(diff) < tol ? 'ok' : !known ? 'wait' : settle < tol && need > 0 ? 'unpaid' : diff < 0 ? 'under' : 'over';
      years.push({ y, provY: r2(provY), acrY: r2(acrY), adjY: r2(adjY), paid: r2(inst + settle), tax: r2(tax), inst: r2(inst), need, settle: r2(settle), diff, st, dl, partial: !known }); }
    const N = names(P), end = ymAdd(to, 1) + '-01', bal = {};
    for (const a of N.keys()) { if (!isC(a)) continue; const g = get(`SELECT sum(CASE WHEN acc_credit=? THEN amount ELSE 0 END) - sum(CASE WHEN acc_debit=? THEN amount ELSE 0 END) v FROM entries WHERE account_date < ? AND (acc_credit=? OR acc_debit=?)`, a, a, end, a, a); bal[a] = r2((g && g.v) || 0); }
    return { cfg: C, from, to, maxYm, hasProv, sumry, patSaved: !!CP.saved, pats: [...PT.values()].map(q => ({ ...q, a: r2(q.a) })).sort((x, y) => y.a - x.a), accs: [...N.keys()].filter(isC).map(a => ({ acc: a, name: N.get(a) || '', bal: bal[a] })), months, rows, years }; }

  // (4) TỔNG QUAN: mọi loại thuế × tháng – nộp đúng hay chưa
  function overview(o = {}) { const Mo = monthly(o), Ci = cit(o), months = Mo.months.length ? Mo.months : Ci.months, D = byDoc({ from: months[0] ? months[0] + '-01' : '', to: months.length ? months[months.length - 1] + '-31' : '' });
    const lines = [];
    for (const a of Mo.accs) lines.push({ kind: 'm', acc: a.acc, name: a.name, cells: months.map(ym => { const x = Mo.rows.find(r => r.acc === a.acc && r.ym === ym); return x ? { st: x.st, diff: x.diff, hint: x.hint || '' } : null; }) });
    if (Ci.rows.length) lines.push({ kind: 'cit', acc: Ci.accs.map(a => a.acc).join(', '), name: 'Thuế TNDN – tạm nộp ' + Ci.cfg.citRate + '% doanh thu', cells: months.map(ym => { const x = Ci.rows.find(r => r.ym === ym); return x ? { st: x.st, diff: x.diff } : null; }), years: Ci.years });
    for (const a of D.accs) lines.push({ kind: 'd', acc: a.acc, name: a.name, cells: months.map(ym => { const inM = x => x.acc === a.acc && x.d.slice(0, 7) === ym, G = D.groups.filter(g => g.acr.some(inM)), O = D.docs.filter(inM);
      const nG = G.reduce((q, g) => q + g.acr.filter(inM).length, 0), Gb = G.filter(g => Math.abs(g.diff) >= 0.5), nBad = O.length + Gb.reduce((q, g) => q + g.acr.filter(inM).length, 0); if (!nG && !O.length) return null;
      const diff = r2(Gb.reduce((q, g) => q + g.diff, 0) - O.reduce((q, x) => q + x.a, 0)); return { st: !nBad ? 'ok' : O.length ? 'unpaid' : diff < 0 ? 'under' : 'over', diff, n: nG + O.length, nBad }; }) });
    const bal = {}, last = months[months.length - 1]; for (const r of Mo.rows) if (r.ym === last) bal[r.acc] = r.close; for (const a of Ci.accs || []) bal[a.acc] = a.bal; for (const a of D.accs) bal[a.acc] = a.bal;
    return { months, lines, maxYm: Mo.maxYm || Ci.maxYm, hints: Mo.hints, citYears: Ci.years, bal, to: last }; }
  return { cfg, setCfg, setCitPat, setMatch, monthly, byDoc, cit, overview };
}
module.exports = { make };
