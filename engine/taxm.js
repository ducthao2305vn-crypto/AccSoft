'use strict';
// Tờ khai thuế tháng Timor-Leste (CONSOLIDATED MONTHLY TAXES FORM) dựng từ dữ liệu hạch toán – theo mẫu FORM_CHECK_TAX_MONTHLY:
//   1 Wage income tax (chỉ 333524), 2 Withholding tax 2.1–2.8 (333522/333521 = nhà thầu nội địa, 33381 = 2.8 nước ngoài; gross = thuế / thuế suất),
//   3 Services tax (33385; doanh thu = thuế / 5%), 4 Installment thuế thu nhập (33342; doanh thu = thuế / 0,5%), 5 Payment advice.
// Mỗi dòng phát sinh TK thuế (ghi Có = phát sinh thuế; ghi Nợ đối ứng không phải tiền = điều chỉnh giảm) được gắn "Tax Type":
//   chỉnh tay (lưu theo chữ ký bút toán, giữ khi nạp lại dữ liệu) → mặc định theo TK → từ khoá (diễn giải, khoản mục, hợp đồng, TK đối ứng)
//   → suy thuế suất từ các dòng cùng chứng từ (2% xây dựng, 4% tư vấn xây dựng, 4,5% khai khoáng, 2,64% vận tải) → chưa phân loại.
// Dòng ghi Nợ TK thuế đối ứng tiền (111/112/113) = đã nộp – không vào tờ khai, dùng để đối chiếu.
const s = v => String(v ?? '').trim();
const WAGE = 'Total Wages Income Tax (withheld during the month)';
const WHT = [['2.1', '2.1 - Prizes and Lotteries', 10], ['2.2', '2.2 - Royalties', 10], ['2.3', '2.3 - Rent land and buildings', 10], ['2.4', '2.4 - Construction and buildind activities', 2],
  ['2.5', '2.5 - Construction consulting services', 4], ['2.6', '2.6 - Mining and mining suport services', 4.5], ['2.7', '2.7 - Transportation - Air and Sea', 2.64], ['2.8', '2.8 - Non resident without permanent establishment (1)', 10]];
const SVC = 'Services Tax Payable (Multiply Line 35 by 5%)', INST = 'Installment Multiply Label 10 by 0,5%', NONE = '';
const TYPES = [WAGE, ...WHT.map(w => w[1]), SVC, INST];
const EXCL = 'Không tính (loại khỏi tờ khai)'; // dòng chỉ tạm tính / ước tính – giữ trên sổ nhưng không vào tờ khai
const DEF = {
  accs: { wage: '333524', whtD: '333522,333521', whtF: '33381', svc: '33385', inst: '33342' },
  svcRate: 5, instRate: 0.5,
  rates: Object.fromEntries(WHT.map(w => [w[0], w[2]])),
  // từ khoá → loại (áp cho withholding trong nước; dòng đầu khớp được dùng)
  // TK withholding không bao giờ vào thuế TNCN; không khớp từ khoá / thuế suất → loại mặc định whtDdef
  kw: [['2.3', 'rent|rental|thuê|thue |lease|arrend|machine room|cell site|E17\\.1\\.7\\.2'],
    ['2.5', 'consult|design|supervis|tư vấn|tu van|giám sát|giam sat'], ['2.4', 'construct|xây dựng|xay dung|civil work|installation|A391|^241'], ['2.7', 'transport|freight|shipping|air cargo|sea|vận chuyển|van chuyen'],
    ['2.2', 'royalt|bản quyền|ban quyen|licen[cs]e fee'], ['2.1', 'prize|lotter|giải thưởng|giai thuong'], ['2.6', 'mining|khai khoáng|khai khoang']],
  bank: { wage: 'A/C 286442.10.001', wht: 'A/C 286830.10.001', svc: 'A/C 286636.10.001', inst: 'A/C 286539.10.001' },
  // bảng kê đính kèm: thông tin người nộp, nhận diện cơ quan thuế (đối tượng trên bút toán thuế không phải đối tác thật), PIT cư trú / không cư trú
  whtDdef: '2.3', tin: '', company: '', whtDay: 15,
  taxAuth: '(^|[^A-Z])TAX([^A-Z]|$)|IMPOSTO|AUTORIDADE TRIBUT|RECEITA|CỤC THUẾ|CUC THUE|THUẾ|THUE ',
  pitRate: 10, pitFree: 500, nrAccs: '33412', nrKw: 'expert|foreign|non[- ]?resident|nước ngoài|nuoc ngoai|chuyên gia|chuyen gia',
};
const pres = a => s(a).split(/[,;\s]+/).map(x => x.replace(/[^0-9A-Za-z]/g, '')).filter(Boolean);
// bảng kê đính kèm theo mẫu: loại WHT → file / tiêu đề
const LISTS = [['2.3', 'LIST_WHTD', 'WHTD', 'WITHHOLDING TAX DOMESTIC RENTAL'], ['2.4', 'LIST_WHTC', 'WHTC', 'WITHHOLDING TAX DOMESTIC CONSTRUCTION'], ['2.5', 'LIST_WHTCS', 'WHTCS', 'WITHHOLDING TAX DOMESTIC CONSTRUCTION CONSULTING'],
  ['2.8', 'LIST_WHTO', 'WHTO', 'WITHHOLDING TAX OVERSEA'], ['2.1', 'LIST_WHTP', 'WHTP', 'WITHHOLDING TAX PRIZES AND LOTTERIES'], ['2.2', 'LIST_WHTR', 'WHTR', 'WITHHOLDING TAX ROYALTIES'],
  ['2.6', 'LIST_WHTM', 'WHTM', 'WITHHOLDING TAX MINING AND MINING SUPPORT SERVICES'], ['2.7', 'LIST_WHTT', 'WHTT', 'WITHHOLDING TAX TRANSPORTATION AIR AND SEA']];
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const sig = r => [r.doc, r.line, r.dr, r.cr, Math.round((+r.a || 0) * 100), r.d].join('|');

function make(db, all, get) {
  const getJ = (k, d) => { const r = get(`SELECT v FROM settings WHERE k=?`, k); try { return r && r.v ? JSON.parse(r.v) : d; } catch { return d; } };
  const putJ = (k, v) => db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES(?, ?)`).run(k, JSON.stringify(v));
  const cfg = () => { const c = getJ('taxm_cfg', {}); return { ...DEF, ...c, taxAuth: c.taxAuth || DEF.taxAuth, nrKw: c.nrKw || DEF.nrKw, accs: { ...DEF.accs, ...(c.accs || {}) }, rates: { ...DEF.rates, ...(c.rates || {}) }, bank: { ...DEF.bank, ...(c.bank || {}) }, kw: (k => k.length ? k : DEF.kw)(Array.isArray(c.kw) ? c.kw.filter(x => x && x[0] !== 'wage') : []) }; };
  const setCfg = o => { const c = cfg(); for (const k of ['svcRate', 'instRate', 'whtDay', 'pitRate', 'pitFree']) if (o[k] != null && o[k] !== '') c[k] = +o[k];
    for (const k of ['tin', 'company', 'taxAuth', 'nrAccs', 'nrKw', 'whtDdef']) if (o[k] != null) c[k] = s(o[k]); for (const k of ['accs', 'rates', 'bank']) if (o[k]) c[k] = { ...c[k], ...o[k] };
    if (Array.isArray(o.kw)) c.kw = o.kw.filter(x => x && x[0] && x[1]).map(x => [s(x[0]), s(x[1])]); putJ('taxm_cfg', c); return c; };
  const resetCfg = () => { putJ('taxm_cfg', {}); return cfg(); };
  const ovs = () => getJ('taxm_ov', {});
  // ghi chú từng dòng (lý do không tính…) lưu riêng theo chữ ký bút toán – giữ khi nạp lại dữ liệu
  const notes = () => getJ('taxm_note', {});
  const setOv = list => { const m = ovs(), N = notes(); for (const x of [].concat(list || [])) { if (!x || !x.sig) continue;
      if ('type' in x) { if (x.type == null || x.type === '' || x.type === 'auto') delete m[x.sig]; else m[x.sig] = x.type; }
      if ('note' in x) { const t = s(x.note).slice(0, 500); if (t) N[x.sig] = t; else delete N[x.sig]; } }
    putJ('taxm_ov', m); putJ('taxm_note', N);
    // đối tác kê khai (bp) và cư trú PIT (pit: 'R' | 'NR') chỉnh tay theo chữ ký bút toán
    const BP = getJ('taxm_bp', {}), PT = getJ('taxm_pit', {});
    for (const x of [].concat(list || [])) { if (!x || !x.sig) continue;
      if ('bp' in x) { const t = s(x.bp).slice(0, 200); if (t) BP[x.sig] = t; else delete BP[x.sig]; }
      if ('pit' in x) { if (x.pit === 'R' || x.pit === 'NR') PT[x.sig] = x.pit; else delete PT[x.sig]; } }
    putJ('taxm_bp', BP); putJ('taxm_pit', PT); return { n: Object.keys(m).length, notes: Object.keys(N).length }; };
  // tổng lương chi trả trong tháng (Ln 5) – nhập tay theo kỳ; phần lương không có thuế thành 1 dòng thuế 0 trên PITR
  const setGross = (ym, v) => { const G = getJ('taxm_gw', {}); if (v == null || v === '' || !isFinite(+v)) delete G[ym]; else G[ym] = +v; putJ('taxm_gw', G); return G[ym] ?? null; };

  // dòng phát sinh các TK thuế trong tháng (ym) – mỗi dòng: TK thuế, vế, đối ứng, số tiền (nguồn)
  function lines(ym, C) {
    const A = [...new Set(Object.values(C.accs).flatMap(pres))], like = c => '(' + A.map(p => `${c} LIKE '${p}%'`).join(' OR ') + ')';
    const out = [];
    for (const r of all(`SELECT id, document_no doc, line_no line, account_date d, acc_debit dr, acc_credit cr, acc_debit_name drName, acc_credit_name crName, amount a, partner_debit bp, partner_credit bpCr,
        description ds, description_parent dp, type_of_cost tc, contract ct, created_by u FROM entries WHERE ym=? AND (${like('acc_debit')} OR ${like('acc_credit')}) AND ifnull(source_table,'')<>'OPENING_BALANCE' ORDER BY account_date, document_no, line_no`, ym)) {
      const onC = A.some(p => s(r.cr).startsWith(p)), onD = A.some(p => s(r.dr).startsWith(p));
      if (onC && onD) continue; const tax = onC ? r.cr : r.dr, ctr = onC ? r.dr : r.cr, cash = /^11[123]/.test(s(ctr));
      out.push({ ...r, tax, ctr, side: onC ? 'C' : 'D', paid: !onC && cash, v: onC ? r.a : -r.a, sig: sig(r) }); }
    return out;
  }
  function classify(ym, o = {}) {
    const C = cfg(), OV = ovs(), L = lines(ym, C), grp = k => pres(C.accs[k]);
    const isA = (acc, k) => grp(k).some(p => s(acc).startsWith(p)), KW = C.kw.filter(([t]) => t !== 'wage').map(([t, re]) => { try { return [t, new RegExp(re, 'i')]; } catch { return null; } }).filter(Boolean);
    const T = k => k === 'wage' ? WAGE : (WHT.find(w => w[0] === k) || [])[1] || NONE;
    // thuế suất suy từ các dòng cùng chứng từ (thuế / nền hoặc thuế / (nền + thuế))
    // chứng từ liên quan: cùng số chứng từ + số chứng từ gốc nhắc trong diễn giải (dùng để suy thuế suất và tìm đối tác gốc)
    const DOCRE = /[A-Z][A-Z0-9]*_?[A-Z0-9_]*\d{6,}/g, refs = x => [...new Set([x.doc, ...((s(x.ds) + ' ' + s(x.dp)).toUpperCase().match(DOCRE) || [])].filter(Boolean))];
    const docLines = new Map(); const docs = [...new Set(L.filter(x => !x.paid).flatMap(refs))];
    for (let i = 0; i < docs.length; i += 400) { const c = docs.slice(i, i + 400); for (const r of all(`SELECT document_no doc, line_no line, acc_debit dr, acc_credit cr, amount a, partner_debit bp, partner_credit bpCr FROM entries WHERE document_no IN (${c.map(() => '?').join(',')})`, ...c)) (docLines.get(r.doc) || docLines.set(r.doc, []).get(r.doc)).push(r); }
    const rateOf = x => { const base = (docLines.get(x.doc) || []).filter(r => !/^333|^11[123]|^3311|^331/.test(s(r.dr)) && r.a > 0).map(r => r.a); const tax = Math.abs(x.a);
      for (const [k, , rt] of WHT) if (rt !== 10) for (const b of base) { const q1 = tax / b * 100, q2 = tax / (b + tax) * 100; if (Math.abs(q1 - rt) < rt * 0.02 || Math.abs(q2 - rt) < rt * 0.02) return k; } return null; };
    for (const x of L) { if (x.paid) { x.type = ''; x.how = 'nộp tiền'; continue; }
      const ov = OV[x.sig]; if (ov != null) { x.type = ov; x.how = 'chỉnh tay'; continue; }
      if (isA(x.tax, 'wage')) { x.type = WAGE; x.how = 'theo TK'; continue; } if (isA(x.tax, 'svc')) { x.type = SVC; x.how = 'theo TK'; continue; } if (isA(x.tax, 'inst')) { x.type = INST; x.how = 'theo TK'; continue; }
      if (isA(x.tax, 'whtF')) { x.type = T('2.8'); x.how = 'theo TK (nước ngoài)'; continue; }
      const txt = [x.ds, x.tc, x.ct, x.drName, x.crName, x.ctr, x.bp, x.bpCr].map(s).join(' '); const hit = KW.find(([, re]) => re.test(txt));
      if (hit) { x.type = T(hit[0]); x.how = 'từ khoá'; continue; }
      const rk = rateOf(x); if (rk) { x.type = T(rk); x.how = 'suy thuế suất ' + C.rates[rk] + '%'; continue; }
      if (isA(x.tax, 'whtD') && WHT.some(w => w[0] === C.whtDdef)) { x.type = T(C.whtDdef); x.how = 'mặc định nội địa'; continue; }
      x.type = NONE; x.how = 'chưa phân loại'; }
    // đối tác kê khai: chỉnh tay → đối tượng trên dòng thuế (nếu không phải cơ quan thuế) → đối tác ở dòng công nợ 331 của chứng từ gốc
    //   (cùng số chứng từ hoặc số chứng từ nhắc trong diễn giải; nhiều đối tác → chọn dòng có nền × thuế suất khớp số thuế nhất, rồi số tiền lớn nhất)
    let TA = null; try { TA = new RegExp(C.taxAuth, 'i'); } catch { TA = /(^|[^A-Z])TAX([^A-Z]|$)/i; }
    const BP = getJ('taxm_bp', {}), okBp = b => !!s(b) && !TA.test(s(b));
    const rateFor = t => { const w = WHT.find(z => z[1] === t); return w ? (+C.rates[w[0]] || 0) / 100 : 0; };
    const isW = t => WHT.some(w => w[1] === t);
    for (const x of L) { if (x.paid || !isW(x.type)) continue; // chỉ thuế nhà thầu (withholding) cần kê khai chi tiết theo đối tác
      if (BP[x.sig]) { x.bpReal = BP[x.sig]; x.bpHow = 'chỉnh tay'; continue; }
      const own = x.side === 'C' ? x.bpCr : x.bp; if (okBp(own)) { x.bpReal = s(own); x.bpHow = 'dòng thuế'; continue; }
      const cand = []; for (const d of refs(x)) for (const r of docLines.get(d) || []) {
        if (/^331/.test(s(r.cr)) && okBp(r.bpCr)) cand.push({ bp: s(r.bpCr), a: +r.a || 0, doc: d }); else if (/^331/.test(s(r.dr)) && okBp(r.bp)) cand.push({ bp: s(r.bp), a: +r.a || 0, doc: d }); }
      if (!cand.length) { for (const d of refs(x)) for (const r of docLines.get(d) || []) { if (r.line === x.line && d === x.doc) continue; for (const b of [r.bpCr, r.bp]) if (okBp(b) && b !== x.bp) cand.push({ bp: s(b), a: +r.a || 0, doc: d, weak: 1 }); } }
      if (!cand.length) { x.bpReal = s(own) || s(x.bp); x.bpHow = 'chưa tìm thấy đối tác'; continue; }
      const rt = rateFor(x.type), tax = Math.abs(+x.a || 0), score = c => rt ? Math.min(Math.abs(c.a * rt - tax), Math.abs((c.a + tax) * rt - tax)) : 0;
      const by = new Map(); for (const c of cand) { const o = by.get(c.bp) || { ...c, a: 0, best: Infinity }; o.a += c.a; o.best = Math.min(o.best, score(c)); by.set(c.bp, o); }
      const pick = [...by.values()].sort((a, b) => (a.weak || 0) - (b.weak || 0) || a.best - b.best || b.a - a.a)[0];
      x.bpReal = pick.bp; x.bpHow = (pick.weak ? 'cùng chứng từ ' : 'chứng từ gốc ') + pick.doc + (by.size > 1 ? ` (${by.size} đối tác – kiểm tra)` : ''); }
    return { ym, C, lines: L };
  }
  /* Bảng kê đính kèm tờ khai theo mẫu bản mềm: PITR / PITNR, LIST_WHTD / WHTC / WHTCS / WHTO (+ các loại WHT khác nếu có), SERVICE_TAX, CIT.
     WHT: mỗi dòng thuế 1 dòng – Taxable Income = thuế ÷ thuế suất, Exemption = Taxable − thuế, ngày khấu trừ = ngày whtDay tháng sau, Partner = đối tác gốc.
     PIT: gộp theo nhân viên (mã HOEMP… trong diễn giải, không có → từng dòng); cư trú: lương = thuế ÷ 10% + 500, không cư trú: lương = thuế ÷ 10%;
     lương không phát sinh thuế = Tổng lương (nhập tay) − phần lương suy ra → 1 dòng thuế 0 trên PITR. */
  function lists(ym, F) {
    F = F || form(ym); const C = F.cfg, r2 = v => Math.round((v + Number.EPSILON) * 100) / 100, PT = getJ('taxm_pit', {}), G = getJ('taxm_gw', {});
    const [yy, mm] = ym.split('-').map(Number), due = new Date(Date.UTC(mm === 12 ? yy + 1 : yy, mm === 12 ? 0 : mm, +C.whtDay || 15)).toISOString().slice(0, 10), mon = `${MONTHS[mm - 1]} ${yy}`;
    const act = F.lines.filter(x => !x.paid && x.type && x.type !== EXCL);
    const wht = LISTS.map(([k, file, sheet, title]) => { const w = WHT.find(z => z[0] === k), rt = (+C.rates[k] || 0) / 100;
      const rows = act.filter(x => x.type === w[1] && Math.abs(x.v) > 0.004).map((x, i) => { const tx = r2(x.v), base = rt ? r2(tx / rt) : 0;
        return { no: i + 1, sig: x.sig, tin: '', date: due, base, tax: tx, ex: r2(base - tx), bp: x.bpReal || x.bp || '', how: x.bpHow || '', doc: x.doc, ds: x.ds }; });
      return { k, file, sheet, title: `${title} IN ${mon}`, rate: rt, rows, base: r2(rows.reduce((a, x) => a + x.base, 0)), tax: r2(rows.reduce((a, x) => a + x.tax, 0)) }; });
    let NR = []; try { NR = [new RegExp(C.nrKw, 'i')]; } catch { NR = []; }
    const nrA = pres(C.nrAccs), rate = (+C.pitRate || 10) / 100, free = +C.pitFree || 0, emp = x => { const m = (s(x.ds) + ' ' + s(x.dp)).match(/(HOEMP\d+)[-_ ]*([^,;|_]{0,40})/i); return m ? { key: m[1].toUpperCase(), name: (m[1] + (m[2] ? ' ' + m[2].trim() : '')).trim() } : null; };
    const pitL = act.filter(x => x.type === WAGE).map(x => { const auto = nrA.some(p => s(x.ctr).startsWith(p)) || NR.some(re => re.test([x.ds, x.dp, x.tc, x.ctr].map(s).join(' '))) ? 'NR' : 'R';
      return { ...x, res: PT[x.sig] || auto, resHow: PT[x.sig] ? 'chỉnh tay' : auto === 'NR' ? 'tự động (TK / từ khoá không cư trú)' : 'tự động', emp: emp(x) }; });
    const grp = res => { const m = new Map(); for (const x of pitL.filter(z => z.res === res)) { const key = x.emp ? x.emp.key : 'L:' + x.sig; const o = m.get(key) || { key, name: x.emp ? x.emp.name : s(x.ds), tax: 0, sigs: [], lines: [] }; o.tax += x.v; o.sigs.push(x.sig); o.lines.push(x); m.set(key, o); }
      return [...m.values()].map(o => { const tax = r2(o.tax), sal = tax > 0 ? r2(tax / rate + (res === 'R' ? free : 0)) : 0; return { ...o, tax, sal, ex: r2(sal - tax) }; }); };
    const PR = grp('R'), PN = grp('NR'), gw = G[ym] ?? null, derived = r2([...PR, ...PN].reduce((a, x) => a + x.sal, 0));
    if (gw != null && gw - derived > 0.004) PR.push({ key: 'ZERO', name: 'Lương không phát sinh thuế (Tổng lương − phần suy ra)', tax: 0, sal: r2(gw - derived), ex: r2(gw - derived), sigs: [], lines: [], zero: true });
    const pit = (res, rows, title) => ({ res, title: `${title} IN ${mon}`, rows: rows.map((x, i) => ({ ...x, no: i + 1 })), sal: r2(rows.reduce((a, x) => a + x.sal, 0)), tax: r2(rows.reduce((a, x) => a + x.tax, 0)) });
    const one = (title, base, tax) => ({ title: `${title} IN ${mon}`, rows: Math.abs(tax) > 0.004 ? [{ no: 1, base, tax, ex: r2(base - tax) }] : [], base, tax });
    return { ym, month: mm, year: yy, mon, due, tin: C.tin, company: C.company, gw, derived, wht, pitR: pit('R', PR, 'PERSONAL INCOME TAX FOR RESIDENT'), pitN: pit('NR', PN, 'PERSONAL INCOME TAX FOR NON-RESIDENT'),
      svc: one('SERVICE TAX', F.svcSales, F.svc), cit: one('ANNUAL INCOME TAX INSTALLMENT', F.instTurn, F.inst), pitLines: pitL.map(x => ({ sig: x.sig, d: x.d, doc: x.doc, ds: x.ds, ctr: x.ctr, v: x.v, res: x.res, resHow: x.resHow, emp: x.emp ? x.emp.name : '' })) };
  }
  // tờ khai: tổng theo loại; gross = thuế / thuế suất; đối chiếu phát sinh sổ & đã nộp theo nhóm TK
  function form(ym, o = {}) {
    const R = classify(ym, o), C = R.C, L = R.lines.filter(x => !x.paid), sum = t => L.filter(x => x.type === t).reduce((a, x) => a + x.v, 0), r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
    const wage = r2(sum(WAGE)), wht = WHT.map(([k, n]) => { const tax = r2(sum(n)), rt = +C.rates[k] || 0; return { k, n, rate: rt, tax, gross: rt ? r2(tax / (rt / 100)) : 0, ln: [45, 55, 65, 75, 85, 95, 105, 115][WHT.findIndex(w => w[0] === k)] }; });
    const whtT = r2(wht.reduce((a, x) => a + x.tax, 0)), svc = r2(sum(SVC)), inst = r2(sum(INST));
    const book = k => { const P = pres(C.accs[k]); const X = R.lines.filter(x => P.some(p => s(x.tax).startsWith(p))); return { due: r2(X.filter(x => !x.paid).reduce((a, x) => a + x.v, 0)), paid: r2(X.filter(x => x.paid).reduce((a, x) => a + x.a, 0)) }; };
    const bk = { wage: book('wage'), whtD: book('whtD'), whtF: book('whtF'), svc: book('svc'), inst: book('inst') };
    // thuế tháng này thường nộp trong tháng sau (hạn ngày 15) → lấy số nộp tháng sau để đối chiếu tờ khai = nộp tiền
    const [yy, mm] = ym.split('-').map(Number), nym = mm === 12 ? `${yy + 1}-01` : `${yy}-${String(mm + 1).padStart(2, '0')}`, NX = lines(nym, C).filter(x => x.paid);
    for (const k of Object.keys(bk)) { const P = pres(C.accs[k]); bk[k].next = r2(NX.filter(x => P.some(p => s(x.tax).startsWith(p))).reduce((a, x) => a + x.a, 0)); }
    // TB các TK thuế (như sheet TB của file mẫu): đầu kỳ, phát sinh Nợ / Có trong tháng, cuối kỳ; "Số TB" = phát sinh Có theo nhóm mục tờ khai
    const SEC = { wage: '1 - WAGES TAX  (amount at label 10)', whtD: '2 - WITHHOLDING TAX (amount at label 130)', whtF: '2 - WITHHOLDING TAX (amount at label 130)', svc: '3 - SERVICES TAX  (amount at label 40)', inst: '4 - INCOME TAX INSTALL. (amount at label 20)' };
    const tbm = new Map(), acc = a => { a = s(a); if (!tbm.has(a)) tbm.set(a, { acc: a, name: '', obD: 0, obC: 0, dr: 0, cr: 0 }); return tbm.get(a); };
    const grpOf = a => Object.keys(SEC).find(k => pres(C.accs[k]).some(p => s(a).startsWith(p)));
    const A = [...new Set(Object.values(C.accs).flatMap(pres))], like = c => '(' + A.map(p => `${c} LIKE '${p}%'`).join(' OR ') + ')';
    for (const side of ['acc_debit', 'acc_credit']) for (const r of all(`SELECT ${side} a, max(${side}_name) nm, sum(CASE WHEN ym<? OR ifnull(source_table,'')='OPENING_BALANCE' THEN amount ELSE 0 END) ob,
        sum(CASE WHEN ym=? AND ifnull(source_table,'')<>'OPENING_BALANCE' THEN amount ELSE 0 END) mv FROM entries WHERE ym<=? AND ${like(side)} GROUP BY ${side}`, ym, ym, ym)) {
      const t = acc(r.a); t.name = t.name || s(r.nm); if (side === 'acc_debit') { t.obD += r.ob || 0; t.dr += r.mv || 0; } else { t.obC += r.ob || 0; t.cr += r.mv || 0; } }
    const tb = [...tbm.values()].filter(t => grpOf(t.acc)).sort((a, b) => a.acc.localeCompare(b.acc)).map(t => { const ob = t.obC - t.obD, cl = ob + t.cr - t.dr;
      return { acc: t.acc, name: t.name, grp: grpOf(t.acc), sec: SEC[grpOf(t.acc)], obD: r2(Math.max(-ob, 0)), obC: r2(Math.max(ob, 0)), dr: r2(t.dr), cr: r2(t.cr), clD: r2(Math.max(-cl, 0)), clC: r2(Math.max(cl, 0)) }; });
    for (const k of Object.keys(bk)) bk[k].tb = r2(tb.filter(t => t.grp === k).reduce((a, t) => a + t.cr, 0));
    const un = R.lines.filter(x => !x.paid && !x.type), ex = R.lines.filter(x => !x.paid && x.type === EXCL);
    return { ym, nym, month: +ym.slice(5, 7), year: +ym.slice(0, 4), cfg: C, wage, wht, whtT, svc, svcSales: C.svcRate ? r2(svc / (C.svcRate / 100)) : 0, inst, instTurn: C.instRate ? r2(inst / (C.instRate / 100)) : 0,
      total: r2(wage + whtT + svc + inst), book: bk, tb, SEC, unclassified: { n: un.length, a: r2(un.reduce((a, x) => a + x.v, 0)) }, excluded: { n: ex.length, a: r2(ex.reduce((a, x) => a + x.v, 0)) }, EXCL,
      lines: (NT => R.lines.map(x => ({ sig: x.sig, id: x.id, d: x.d, doc: x.doc, line: x.line, tax: x.tax, ctr: x.ctr, side: x.side, a: x.a, v: x.v, paid: x.paid, ds: x.ds, dp: x.dp, tc: x.tc, ct: x.ct, bp: x.bp || x.bpCr, bpReal: x.bpReal || '', bpHow: x.bpHow || '', type: x.type, how: x.how, note: NT[x.sig] || '' })))(notes()), TYPES };
  }
  return { form, lists, setGross, cfg, setCfg, resetCfg, setOv, TYPES, WHT };
}
module.exports = { make, TYPES, WHT, WAGE, SVC, INST, EXCL, LISTS };
