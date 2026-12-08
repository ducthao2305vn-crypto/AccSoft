'use strict';
// Dự phòng tổn thất phải thu theo đối tượng: IFRS 9 (tổn thất tín dụng dự kiến – ECL, cách tiếp cận đơn giản cho phải thu thương mại, ma trận dự phòng)
// và VAS (dự phòng nợ phải thu khó đòi theo Thông tư 48/2019/TT-BTC: quá hạn 6 tháng – < 1 năm 30%, 1 – < 2 năm 50%, 2 – < 3 năm 70%, ≥ 3 năm 100%).
//
// Tuổi nợ: mỗi TK × đối tượng, số dư còn lại phân bổ cho các khoản phát sinh Nợ gần nhất trở về trước (tương đương FIFO: tiền thu trả nợ cũ trước).
//   Hạn thanh toán = Due Date của bút toán, không có thì ngày phát sinh + số ngày tín dụng mặc định. Số ngày quá hạn (DPD) = ngày đánh giá − hạn.
// IFRS 9 (đoạn 5.5.15, B5.5.35): ECL cả đời khoản phải thu = Σ số dư × tỷ lệ tổn thất theo nhóm tuổi nợ.
//   Tỷ lệ tổn thất lịch sử theo phương pháp tỷ lệ chuyển nhóm (roll-rate): ảnh chụp tuổi nợ cuối các tháng trước, nhóm theo tháng quá hạn 0, 1–30, …, 331–360, > 360 ngày
//   (> 360 ngày = vỡ nợ). Tỷ lệ chuyển r(m) = Σ số dư nhóm m+1 tháng sau / Σ số dư nhóm m tháng trước; xác suất vỡ nợ PD(m) = Π r(m…11).
//   Tỷ lệ tổn thất = PD × LGD × (1 + điều chỉnh thông tin tương lai), tối đa 100%. Nhóm không đủ lịch sử dùng ma trận nhập tay.
//   Đánh giá riêng từng đối tượng (khách hàng phá sản, tranh chấp, nội bộ, nhà nước…) ghi đè tỷ lệ.
// Giai đoạn (để thuyết minh): quá hạn > 30 ngày → tăng đáng kể rủi ro (giai đoạn 2), > 90 ngày → suy giảm tín dụng (giai đoạn 3) – IFRS 9 đoạn 5.5.11, B5.5.37.
const s = v => String(v ?? '').trim();
const NOBP = '(không có đối tượng)';
const MB = 13; // nhóm tháng quá hạn: 0 = chưa đến hạn, 1 = 1–30, …, 12 = > 360 ngày
const IB = [['Chưa đến hạn', 0, 0], ['Quá hạn 1–30 ngày', 1, 30], ['31–60 ngày', 31, 60], ['61–90 ngày', 61, 90], ['91–180 ngày', 91, 180], ['181–365 ngày', 181, 365], ['> 365 ngày', 366, 1e9]];
const VB = [['Chưa đến hạn', 0], ['Quá hạn dưới 6 tháng', 0], ['Quá hạn 6 tháng – dưới 1 năm', 30], ['Quá hạn 1 năm – dưới 2 năm', 50], ['Quá hạn 2 năm – dưới 3 năm', 70], ['Quá hạn từ 3 năm trở lên', 100]];
const DEF = { accs: '131,138812', term: 30, months: 24, lgd: 100, fl: 0, method: 'auto', manual: [0.5, 2, 5, 10, 25, 50, 100], vas: [0, 0, 30, 50, 70, 100], noInternal: false, provAcc: '2293', expAcc: '6426' };
const day = d => String(d || '').slice(0, 10);
const addD = (d, n) => { const x = new Date(day(d) + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dd = (a, b) => Math.round((new Date(day(a) + 'T00:00:00Z') - new Date(day(b) + 'T00:00:00Z')) / 864e5);
const months = (from, to) => { const a = new Date(day(from) + 'T00:00:00Z'), b = new Date(day(to) + 'T00:00:00Z'); let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth(); if (b.getUTCDate() < a.getUTCDate()) m--; return m; };
const mbOf = dpd => dpd <= 0 ? 0 : Math.min(12, Math.ceil(dpd / 30));
const ibOf = dpd => dpd <= 0 ? 0 : IB.findIndex((b, i) => i > 0 && dpd >= b[1] && dpd <= b[2]);
const vbOf = (due, asOf) => { const dpd = dd(asOf, due); if (dpd <= 0) return 0; const m = months(due, asOf); return m < 6 ? 1 : m < 12 ? 2 : m < 24 ? 3 : m < 36 ? 4 : 5; };
const eom = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const prevYm = (ym, n) => { let [y, m] = ym.split('-').map(Number); m -= n; while (m < 1) { m += 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };

function make(db, all, get) {
  const getJ = (k, d) => { const r = get(`SELECT v FROM settings WHERE k=?`, k); try { return r && r.v ? JSON.parse(r.v) : d; } catch { return d; } };
  const putJ = (k, v) => db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES(?, ?)`).run(k, JSON.stringify(v));
  const cfg = () => ({ ...DEF, ...getJ('ecl_cfg', {}) });
  const setCfg = o => { const c = { ...cfg() };
    for (const k of ['accs', 'method', 'provAcc', 'expAcc']) if (o[k] != null) c[k] = s(o[k]);
    for (const k of ['term', 'months', 'lgd', 'fl']) if (o[k] != null && o[k] !== '') c[k] = +o[k] || 0;
    if (Array.isArray(o.manual) && o.manual.length === 7) c.manual = o.manual.map(v => Math.max(0, Math.min(100, +v || 0)));
    if (Array.isArray(o.vas) && o.vas.length === 6) c.vas = o.vas.map(v => Math.max(0, Math.min(100, +v || 0)));
    if (o.noInternal != null) c.noInternal = !!o.noInternal; c.months = Math.max(3, Math.min(60, c.months)); c.term = Math.max(0, Math.min(365, c.term));
    putJ('ecl_cfg', c); return c; };
  const resetCfg = () => { putJ('ecl_cfg', {}); return cfg(); };
  const ovs = () => getJ('ecl_ov', {});
  // đánh giá riêng: key = TK|đối tượng (TK trống = mọi TK của đối tượng); ifrs / vas = tỷ lệ % (null = theo ma trận / theo tuổi nợ)
  const setOv = list => { const m = ovs(); for (const x of [].concat(list || [])) { const k = s(x.acc) + '|' + s(x.p); const v = { ifrs: x.ifrs === '' || x.ifrs == null ? null : Math.max(0, Math.min(100, +x.ifrs)), vas: x.vas === '' || x.vas == null ? null : Math.max(0, Math.min(100, +x.vas)), note: s(x.note) };
    if (v.ifrs == null && v.vas == null && !v.note) delete m[k]; else m[k] = v; } putJ('ecl_ov', m); return { n: Object.keys(m).length }; };
  // ---- đánh giá chi tiết từng khoản phải thu (TK|đối tượng) & phân công theo tài khoản ----
  const RISK = ['Thấp', 'Trung bình', 'Cao', 'Rất cao'], ACT = ['Đang theo dõi', 'Đã nhắc nợ', 'Đang đàm phán / cam kết trả', 'Chuyển pháp lý / khởi kiện', 'Đề xuất xoá nợ', 'Đã thu hồi'];
  const asses = () => getJ('ecl_ass', {});
  const setAss = list => { const m = asses(); for (const x of [].concat(list || [])) { const k = s(x.acc) + '|' + s(x.p), o = m[k] || {}, v = { ...o };
      for (const f of ['risk', 'status', 'dept', 'owner', 'action', 'due', 'comment']) if (x[f] !== undefined) v[f] = s(x[f]);
      if (x.log) v.log = [...(o.log || []), { at: new Date().toISOString().slice(0, 16).replace('T', ' '), text: s(x.log) }].slice(-50);
      for (const f of Object.keys(v)) if (v[f] === '' || v[f] == null) delete v[f]; if (Object.keys(v).length) m[k] = v; else delete m[k]; }
    putJ('ecl_ass', m); return { n: Object.keys(m).length }; };
  // phân công theo tài khoản: [{acc (tiền tố), dept, to, cc}] – TK dài khớp trước; email phụ trách riêng của khoản phải thu (owner) được thêm vào người nhận
  const resp = () => getJ('ecl_resp', []);
  const setResp = list => { const L = [].concat(list || []).map(x => ({ acc: s(x.acc).replace(/[^0-9A-Za-z]/g, ''), dept: s(x.dept), to: s(x.to), cc: s(x.cc) })).filter(x => x.acc); putJ('ecl_resp', L); return L; };
  const respOf = a => resp().filter(x => String(a).startsWith(x.acc)).sort((x, y) => y.acc.length - x.acc.length)[0] || null;
  const pres = a => [...new Set(s(a).split(/[,;\s]+/).map(x => x.replace(/[^0-9A-Za-z]/g, '')).filter(Boolean))];
  const like = (col, P) => '(' + P.map(p => `${col} LIKE '${p}%'`).join(' OR ') + ')';
  const grp = (a, P) => P.filter(p => String(a || '').startsWith(p)).sort((x, y) => y.length - x.length)[0] || '';

  // các dòng phát sinh TK phải thu đến ngày `to`, theo TK chi tiết × đối tượng của vế TK (bỏ Nợ – Có cùng nhóm TK, cùng đối tượng)
  function load(P, to) {
    const out = [];
    for (const [col, pc, sg] of [['acc_debit', 'partner_debit', 1], ['acc_credit', 'partner_credit', -1]])
      for (const r of all(`SELECT account_date d, due_date due, ${col} a, ${pc} p, ifnull(source_table,'')='OPENING_BALANCE' ob, acc_debit dr, acc_credit cr, partner_debit pd, partner_credit pcr, sum(amount) v
          FROM entries WHERE account_date<=? AND ${like(col, P)} GROUP BY 1,2,3,4,5,6,7,8,9`, to)) {
        const gd = grp(r.dr, P), gc = grp(r.cr, P); if (gd && gd === gc && s(r.pd) === s(r.pcr)) continue;
        out.push({ d: day(r.d), due: r.due ? day(r.due) : '', a: r.a, p: s(r.p) || NOBP, ob: !!r.ob, v: sg * r.v }); }
    out.sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0);
    const S = new Map(); for (const x of out) { const k = x.a + '\u0001' + x.p; (S.get(k) || S.set(k, []).get(k)).push(x); }
    return S;
  }
  // số dư còn lại tại `at` phân bổ cho các khoản Nợ gần nhất trở về trước → [{d, due, ob, v}] (v > 0); số dư âm = khách hàng trả trước
  function open(L, at, term) {
    let bal = 0; const inc = []; for (const x of L) { if (x.d > at) break; bal += x.v; if (x.v > 0) inc.push(x); }
    if (bal <= 0.005) return { bal, items: [] };
    const items = []; let rem = bal;
    for (let i = inc.length - 1; i >= 0 && rem > 0.005; i--) { const x = inc[i], take = Math.min(rem, x.v); rem -= take; items.push({ d: x.d, due: x.due && x.due > x.d ? x.due : addD(x.d, term), ob: x.ob, v: take }); }
    if (rem > 0.005) items.push({ d: inc[0] ? inc[0].d : at, due: inc[0] ? addD(inc[0].d, term) : at, ob: true, v: rem });
    return { bal, items };
  }
  // tỷ lệ chuyển nhóm tháng quá hạn từ ảnh chụp cuối các tháng trước ngày đánh giá
  function rollRates(S, asOf, n, term) {
    const ym0 = asOf.slice(0, 7), snaps = []; for (let i = n; i >= 1; i--) snaps.push(eom(prevYm(ym0, i))); snaps.push(asOf);
    const B = snaps.map(() => Array(MB).fill(0));
    for (const L of S.values()) snaps.forEach((at, i) => { for (const it of open(L, at, term).items) B[i][mbOf(dd(at, it.due))] += it.v; });
    const rr = Array(MB - 1).fill(null), num = Array(MB - 1).fill(0), den = Array(MB - 1).fill(0);
    for (let i = 0; i + 1 < snaps.length; i++) for (let m = 0; m < MB - 1; m++) { den[m] += B[i][m]; num[m] += B[i + 1][m + 1]; }
    for (let m = 0; m < MB - 1; m++) rr[m] = den[m] > 0.005 ? Math.min(1, num[m] / den[m]) : null;
    const pd = Array(MB).fill(null); pd[MB - 1] = 1; for (let m = MB - 2; m >= 0; m--) pd[m] = rr[m] == null || pd[m + 1] == null ? null : rr[m] * pd[m + 1];
    return { snaps, B, rr, num, den, pd };
  }
  const MB2IB = m => m <= 3 ? m : m <= 6 ? 4 : m <= 11 ? 5 : 6; // nhóm tháng → nhóm hiển thị: 4–6 tháng = 91–180 ngày, 7–11 = 181–360 ≈ 181–365, 12 (> 360) ≈ > 365

  // o: {asOf, accs, term, months, lgd, fl, method, q, kinds}
  function report(o = {}) {
    const C = { ...cfg(), ...Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== '')) };
    const asOf = day(o.asOf) || day((get(`SELECT max(account_date) d FROM entries`) || {}).d) || new Date().toISOString().slice(0, 10);
    const P = pres(C.accs); if (!P.length) throw new Error('Chọn tài khoản phải thu');
    const term = +C.term || 0, lgd = (+C.lgd || 0) / 100, fl = (+C.fl || 0) / 100, OV = ovs(), AS = asses(), RL = resp(), rof = a => RL.filter(x => String(a).startsWith(x.acc)).sort((x, y) => y.acc.length - x.acc.length)[0] || null;
    const S = load(P, asOf), R = rollRates(S, asOf, +C.months || 24, term);
    // tỷ lệ tổn thất theo nhóm tháng: lịch sử (nếu đủ) hoặc ma trận nhập tay theo nhóm hiển thị
    const manual = C.manual.map(v => v / 100), cap = v => Math.max(0, Math.min(1, v));
    const rateM = Array(MB).fill(0).map((_, m) => { const ib = MB2IB(m); const h = R.pd[m];
      if (C.method !== 'manual' && h != null) return { r: cap(h * lgd * (1 + fl)), src: 'hist' }; return { r: cap(manual[ib] * (1 + fl)), src: 'manual' }; });
    // danh mục đối tượng: nhóm (nội bộ / nhân viên / quốc tế…)
    const cat = all(`SELECT code_name, code, kind FROM partners_cat`), ex = new Map(cat.map(r => [r.code_name, r.kind])), bc = new Map(cat.filter(r => r.code).map(r => [r.code, r.kind]));
    const kindOf = p => { let k = ex.get(p); if (k === undefined) { const seg = p.split('_'); for (let i = seg.length - 1; i >= 1 && k === undefined; i--) k = bc.get(seg.slice(0, i).join('_')); } return k || ''; };
    const KS = [].concat(o.kinds || []).filter(Boolean), Q = s(o.q).toLowerCase();
    const rows = [], adv = []; let obOpen = 0;
    for (const [k, L] of S) { const [a, p] = k.split('\u0001'), kind = kindOf(p);
      if (KS.length && !KS.includes(kind || '__none')) continue; if (Q && !p.toLowerCase().includes(Q) && !a.includes(Q)) continue;
      const { bal, items } = open(L, asOf, term);
      if (bal < -0.005) { adv.push({ a, p, kind, bal }); continue; } if (bal <= 0.005) continue;
      const ib = Array(7).fill(0), vb = Array(6).fill(0), mb = Array(MB).fill(0); let maxDpd = -1e9, eclM = 0, vasT = 0, obv = 0, oldest = asOf;
      for (const it of items) { const dpd = dd(asOf, it.due); ib[ibOf(dpd)] += it.v; mb[mbOf(dpd)] += it.v; vb[vbOf(it.due, asOf)] += it.v; maxDpd = Math.max(maxDpd, dpd); eclM += it.v * rateM[mbOf(dpd)].r; if (it.ob) obv += it.v; if (it.d < oldest) oldest = it.d; }
      vb.forEach((v, i) => vasT += v * (C.vas[i] / 100)); obOpen += obv;
      // lịch sử thanh toán: lần thu cuối, phát sinh / thu 12 tháng, tỷ lệ thu hồi, DSO, số dư 3 tháng trước
      const y1 = addD(asOf, -365), m3 = addD(asOf, -91); let lastPay = null, bill12 = 0, coll12 = 0;
      for (const x of L) { if (x.d > asOf) break; if (x.v < 0) lastPay = { d: x.d, a: -x.v }; if (x.d > y1) { if (x.v > 0) bill12 += x.v; else coll12 -= x.v; } }
      const bal3 = open(L, m3, term).bal, sincePay = lastPay ? dd(asOf, lastPay.d) : null, recov = bill12 > 0.005 ? coll12 / bill12 : null, dso = bill12 > 0.005 ? bal / (bill12 / 365) : null;
      const why = [], md = Math.max(0, maxDpd); let rk = 0;
      if (md > 365) { rk = 3; why.push(`quá hạn ${md} ngày (> 1 năm)`); } else if (md > 180) { rk = Math.max(rk, 3); why.push(`quá hạn ${md} ngày (> 6 tháng)`); } else if (md > 90) { rk = Math.max(rk, 2); why.push(`quá hạn ${md} ngày (> 90 ngày)`); } else if (md > 30) { rk = Math.max(rk, 1); why.push(`quá hạn ${md} ngày`); }
      if (sincePay == null && bal > 0.005 && dd(asOf, oldest) > 90) { rk = Math.max(rk, 2); why.push('không có khoản thu nào trong dữ liệu'); } else if (sincePay != null && sincePay > 180) { rk = Math.max(rk, 3); why.push(`${sincePay} ngày chưa thu tiền`); } else if (sincePay != null && sincePay > 90) { rk = Math.max(rk, 2); why.push(`${sincePay} ngày chưa thu tiền`); }
      if (recov != null && recov < 0.5 && bill12 > 0) { rk = Math.max(rk, 2); why.push(`thu hồi 12 tháng ${(recov * 100).toFixed(0)}%`); }
      if (bal3 > 0.005 && bal > bal3 * 1.5 && md > 30) { rk = Math.max(rk, 2); why.push('số dư tăng > 50% so với 3 tháng trước'); }
      const sug = rk >= 3 ? 'Đánh giá khả năng thu hồi, gửi thư đòi nợ chính thức, xem xét khởi kiện / trích dự phòng đủ, dừng cung cấp dịch vụ' : rk === 2 ? 'Nhắc nợ bằng văn bản, đối chiếu công nợ, lập kế hoạch / cam kết trả nợ, hạn chế bán chịu thêm' : rk === 1 ? 'Nhắc nợ, đối chiếu và xác nhận công nợ' : 'Theo dõi định kỳ';
      const as = AS[a + '|' + p] || null, rs = rof(a);
      const ov = OV[a + '|' + p] || OV['|' + p] || null, internal = ['NB', 'TT'].includes(kind) && C.noInternal;

      const ifrs = ov && ov.ifrs != null ? bal * ov.ifrs / 100 : internal ? 0 : eclM, vas = ov && ov.vas != null ? bal * ov.vas / 100 : internal ? 0 : vasT;
      const stage = (ov && ov.ifrs != null && ov.ifrs >= 100) || maxDpd > 90 ? 3 : maxDpd > 30 ? 2 : 1;
      rows.push({ a, p, kind, bal, ib, vb, mb, maxDpd: Math.max(0, maxDpd), oldest, ob: obv, eclM, vasT, ifrs, vas, stage, ov, internal, n: items.length,
        lastPay, sincePay, bill12, coll12, recov, dso, bal3, riskAuto: rk, risk: as && as.risk != null && RISK.includes(as.risk) ? RISK.indexOf(as.risk) : rk, why, sug, ass: as, dept: (as && as.dept) || (rs && rs.dept) || '', resp: rs }); }
    rows.sort((x, y) => y.ifrs - x.ifrs || y.bal - x.bal);
    const sumA = (L, f) => L.reduce((t, x) => t + f(x), 0);
    // ma trận hiển thị IFRS: số dư, tỷ lệ bình quân (theo nhóm tháng), ECL theo ma trận
    const ibBal = Array(7).fill(0), ibEcl = Array(7).fill(0);
    for (const r of rows) r.mb.forEach((v, m) => { const ib = MB2IB(m); ibBal[ib] += v; ibEcl[ib] += v * rateM[m].r; });
    const vbBal = Array(6).fill(0); for (const r of rows) r.vb.forEach((v, i) => vbBal[i] += v);
    // dự phòng đã trích trên sổ (TK dự phòng, mặc định 2293): Có − Nợ đến ngày đánh giá
    const pa = s(C.provAcc).replace(/[^0-9]/g, '') || '2293';
    const book = (get(`SELECT ifnull(sum(CASE WHEN acc_credit LIKE ? THEN amount ELSE 0 END),0) - ifnull(sum(CASE WHEN acc_debit LIKE ? THEN amount ELSE 0 END),0) v FROM entries WHERE account_date<=? AND (acc_credit LIKE ? OR acc_debit LIKE ?)`, pa + '%', pa + '%', asOf, pa + '%', pa + '%') || {}).v || 0;
    const tot = { bal: sumA(rows, x => x.bal), ifrs: sumA(rows, x => x.ifrs), vas: sumA(rows, x => x.vas), eclM: sumA(rows, x => x.eclM), vasT: sumA(rows, x => x.vasT), adv: sumA(adv, x => x.bal), ob: obOpen };
    const stages = [1, 2, 3].map(st => ({ st, n: rows.filter(r => r.stage === st).length, bal: sumA(rows.filter(r => r.stage === st), x => x.bal), ifrs: sumA(rows.filter(r => r.stage === st), x => x.ifrs) }));
    return { asOf, cfg: C, accs: P, term, rows, adv, tot, book, provAcc: pa, expAcc: C.expAcc,
      ib: IB.map((b, i) => ({ name: b[0], bal: ibBal[i], ecl: ibEcl[i], rate: ibBal[i] ? ibEcl[i] / ibBal[i] : null, manual: C.manual[i] })),
      vb: VB.map((b, i) => ({ name: b[0], bal: vbBal[i], rate: C.vas[i], prov: vbBal[i] * C.vas[i] / 100 })),
      roll: { snaps: R.snaps, B: R.B, rr: R.rr, pd: R.pd, num: R.num, den: R.den, rateM: rateM.map(x => x.r), srcM: rateM.map(x => x.src), labels: ['Chưa đến hạn', ...Array.from({ length: 11 }, (_, i) => `${i * 30 + 1}–${(i + 1) * 30}`), '> 360'], ib: Array.from({ length: MB }, (_, m) => MB2IB(m)) },
      stages, nOv: Object.keys(OV).length, RISK, ACT, respList: resp() };
  }
  // khoản còn nợ (theo tuổi) của một TK × đối tượng
  function detail(o = {}) { const C = { ...cfg(), ...o }, asOf = day(o.asOf), P = [s(o.acc)], S = load(P, asOf), L = S.get(s(o.acc) + '\u0001' + (s(o.p) || NOBP)) || [];
    const { bal, items } = open(L, asOf, +C.term || 0);
    return { bal, items: items.map(it => ({ ...it, dpd: dd(asOf, it.due), ib: IB[ibOf(dd(asOf, it.due))][0], vb: VB[vbOf(it.due, asOf)][0] })) }; }
  // kế hoạch gửi cảnh báo: lọc khoản phải thu (mức rủi ro tối thiểu, quá hạn tối thiểu, số dư tối thiểu) → nhóm theo người nhận (phân công TK + người phụ trách riêng)
  function mailPlan(o = {}) { const r = report(o), minR = +o.minRisk || 0, minD = +o.minDpd || 0, minB = +o.minBal || 0, only = o.keys ? new Set(o.keys) : null;
    const G = new Map(), miss = [];
    for (const x of r.rows) { if (only ? !only.has(x.a + '|' + x.p) : (x.risk < minR || x.maxDpd < minD || x.bal < minB)) continue;
      const rs = x.resp, own = s(x.ass && x.ass.owner), to = [...new Set([...s(rs && rs.to).split(/[;,\s]+/), ...own.split(/[;,\s]+/)].map(e => e.trim()).filter(e => /@/.test(e)))];
      if (!to.length) { miss.push({ a: x.a, p: x.p, bal: x.bal }); continue; }
      const k = to.map(e => e.toLowerCase()).sort().join(';'), g = G.get(k) || G.set(k, { to, cc: new Set(), depts: new Set(), rows: [] }).get(k);
      for (const e of s(rs && rs.cc).split(/[;,\s]+/).filter(e => /@/.test(e))) g.cc.add(e.trim()); if (x.dept) g.depts.add(x.dept); g.rows.push(x); }
    return { asOf: r.asOf, cfg: r.cfg, RISK, groups: [...G.values()].map(g => ({ to: g.to, cc: [...g.cc], depts: [...g.depts], rows: g.rows.sort((a, b) => b.risk - a.risk || b.bal - a.bal), bal: g.rows.reduce((t, x) => t + x.bal, 0), ifrs: g.rows.reduce((t, x) => t + x.ifrs, 0), vas: g.rows.reduce((t, x) => t + x.vas, 0) })), miss }; }
  return { report, detail, cfg, setCfg, resetCfg, ovs, setOv, asses, setAss, resp, setResp, mailPlan, IB, VB, RISK, ACT };
}
module.exports = { make, IB, VB, DEF };
