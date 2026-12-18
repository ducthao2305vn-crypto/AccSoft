'use strict';
// Ước thực hiện báo cáo kết quả kinh doanh cả năm – linh động: chọn năm, tháng cuối dùng số thực (cut), các tháng sau cut được ước.
// Lịch sử: N năm trước có đủ 12 tháng (người dùng chọn N). Ước từng chỉ tiêu gốc của B02 theo từng tháng bằng nhiều phương pháp;
// "Tự động" chọn phương pháp có sai số nhỏ nhất khi kiểm định lại trên các năm lịch sử (giả lập cùng tháng cut, ước phần còn lại, so với số thực).
// Tháng sau cut nhưng đã có số thực → hiện "ước so với thực tế" để đánh giá độ chính xác. Chỉnh tay từng ô (năm × chỉ tiêu × tháng) lưu settings, giữ khi nạp lại dữ liệu.
const BASE = [['rev', '01', '1. Doanh thu bán hàng và cung cấp dịch vụ', 1], ['ded', '02', '2. Các khoản giảm trừ doanh thu', -1], ['cogs', '11', '4. Giá vốn hàng bán', -1],
  ['finInc', '21', '6. Doanh thu hoạt động tài chính', 1], ['finExp', '22', '7. Chi phí tài chính', -1], ['sell', '25', '8. Chi phí bán hàng', -1], ['admin', '26', '9. Chi phí quản lý doanh nghiệp', -1],
  ['othInc', '31', '11. Thu nhập khác', 1], ['othExp', '32', '12. Chi phí khác', -1], ['tax', '51', '15. Chi phí thuế TNDN', -1]];
const DER = [['net', '10', '3. Doanh thu thuần (10 = 01 − 02)', P => P.rev - P.ded, 1], ['gp', '20', '5. Lợi nhuận gộp (20 = 10 − 11)', P => P.rev - P.ded - P.cogs, 3],
  ['op', '30', '10. Lợi nhuận thuần từ HĐKD (30 = 20 + 21 − 22 − 25 − 26)', P => P.rev - P.ded - P.cogs + P.finInc - P.finExp - P.sell - P.admin, 7],
  ['other', '40', '13. Lợi nhuận khác (40 = 31 − 32)', P => P.othInc - P.othExp, 9], ['pbt', '50', '14. Tổng lợi nhuận kế toán trước thuế (50 = 30 + 40)', P => P.rev - P.ded - P.cogs + P.finInc - P.finExp - P.sell - P.admin + P.othInc - P.othExp, 9],
  ['pat', '60', '16. Lợi nhuận sau thuế TNDN (60 = 50 − 51)', P => P.rev - P.ded - P.cogs + P.finInc - P.finExp - P.sell - P.admin + P.othInc - P.othExp - P.tax, 10]];
const METHODS = {
  season: 'Mùa vụ – tỷ trọng tháng / luỹ kế các năm lịch sử',
  yoy: 'Cùng kỳ năm trước × tăng trưởng 3 tháng gần nhất',
  avg3: 'Bình quân 3 tháng thực tế gần nhất',
  avgYtd: 'Bình quân các tháng thực tế trong năm',
  last: 'Bằng tháng thực tế gần nhất',
  trend: 'Xu hướng tuyến tính các tháng trong năm',
  zero: 'Không phát sinh (= 0)',
};
const AUTO = ['season', 'yoy', 'avg3', 'avgYtd', 'last', 'trend'];
const ym = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;

// plMonths(): [{k: 'YYYY-MM', rev, ded, cogs, …}] – kết quả kinh doanh từng tháng (cùng nguồn với B02)
function make(plMonths, getJ, putJ, verFn, bsFn) {
  let MC = null;
  // số liệu tháng các chỉ tiêu gốc: { 'YYYY-MM': {rev, ded, …} }
  function monthData() {
    const key = verFn ? verFn() : String(Date.now()); if (MC && MC.key === key) return MC.v;
    const v = {}; for (const r of plMonths()) if (/^\d{4}-\d{2}$/.test(r.k || '')) v[r.k] = r;
    MC = { key, v }; return v;
  }
  // ước các tháng cut+1..12 của năm y cho chỉ tiêu k; H = các năm lịch sử (đủ 12 tháng) dùng cho mùa vụ / cùng kỳ
  function est(D, y, cut, k, method, H) {
    const v = (yy, m) => (D[ym(yy, m)] || {})[k] || 0, act = Array.from({ length: cut }, (_, i) => v(y, i + 1)), ytd = act.reduce((s, x) => s + x, 0), out = [];
    const rest = Array.from({ length: 12 - cut }, (_, i) => cut + 1 + i);
    if (method === 'zero') return rest.map(() => 0);
    if (method === 'last') return rest.map(() => cut ? act[cut - 1] : 0);
    if (method === 'avg3') { const a = mean(act.slice(-3)); return rest.map(() => a); }
    if (method === 'avgYtd') { const a = mean(act); return rest.map(() => a); }
    if (method === 'trend') { const n = act.length; if (n < 3) return null; const mx = (n - 1) / 2, my = mean(act); let sxy = 0, sxx = 0; act.forEach((x, i) => { sxy += (i - mx) * (x - my); sxx += (i - mx) ** 2; });
      const b = sxx ? sxy / sxx : 0, a = my - b * mx; return rest.map(m => a + b * (m - 1)); }
    if (method === 'season') { // T_m ước = luỹ kế thực tế × bình quân (T_m / luỹ kế cùng kỳ) các năm lịch sử
      const R = H.map(h => { const yd = Array.from({ length: cut }, (_, i) => v(h, i + 1)).reduce((s, x) => s + x, 0); return Math.abs(yd) > 1e-6 ? rest.map(m => v(h, m) / yd) : null; }).filter(Boolean);
      if (!R.length || !cut) return null; return rest.map((_, j) => ytd * mean(R.map(r => r[j]))); }
    if (method === 'yoy') { // cùng kỳ năm gần nhất × (1 + tăng trưởng 3 tháng gần nhất so với cùng kỳ)
      const h = H[0]; if (h == null || !cut) return null; const w = Array.from({ length: Math.min(3, cut) }, (_, i) => cut - i);
      const a = w.reduce((s, m) => s + v(y, m), 0), b = w.reduce((s, m) => s + v(h, m), 0), g = Math.abs(b) > 1e-6 ? Math.max(-0.8, Math.min(2, a / b - 1)) : 0;
      return rest.map(m => v(h, m) * (1 + g)); }
    return null;
  }
  const fullYears = D => { const c = {}; for (const k of Object.keys(D)) c[k.slice(0, 4)] = (c[k.slice(0, 4)] || 0) + 1; return Object.keys(c).filter(y => c[y] === 12).map(Number).sort((a, b) => b - a); };
  // o: { year, cut, hist (số năm lịch sử), methods: {k: method|'auto'}, scen: {rev %, cost %} }
  function compute(o = {}) {
    const D = monthData(), yms = Object.keys(D).sort(); if (!yms.length) return { empty: true };
    const lastYm = yms.at(-1), year = +o.year || +lastYm.slice(0, 4), dataLast = yms.filter(x => x.startsWith(year + '-')).map(x => +x.slice(5)).sort((a, b) => a - b).at(-1) || 0;
    // tháng chưa có dữ liệu không thể là "số thực" → giới hạn cut ≤ tháng cuối có dữ liệu (để các tháng sau được ước / nhập tay)
    const cut = Math.max(0, Math.min(12, dataLast, o.cut === '' || o.cut == null ? dataLast : +o.cut));
    const FY = fullYears(D).filter(y => y < year), nH = Math.max(1, Math.min(10, +o.hist || 3)), H = FY.slice(0, nH);
    const OV = getJ('ye_ov', {}), M = o.methods || {}, sc = o.scen || {}, sRev = 1 + (+sc.rev || 0) / 100, sCost = 1 + (+sc.cost || 0) / 100;
    const lines = [], P = Array.from({ length: 12 }, () => ({})), PA = {}; // P: tháng → chỉ tiêu (số dùng: thực tế hoặc ước); PA: cả năm theo từng năm lịch sử
    for (const [k, code, name, sign] of BASE) {
      // kiểm định lại: với mỗi năm lịch sử h (có lịch sử riêng trước h), giả lập cut, ước phần còn lại, so với thực tế
      const bt = {}; for (const m of AUTO) { const errs = [];
        for (const h of H) { const HH = FY.filter(x => x < h).slice(0, nH), e = est(D, h, cut, k, m, HH); if (!e) continue;
          const act = e.map((_, j) => (D[ym(h, cut + 1 + j)] || {})[k] || 0), sa = act.reduce((s, x) => s + x, 0), se = e.reduce((s, x) => s + x, 0);
          const yd = Array.from({ length: 12 }, (_, i) => (D[ym(h, i + 1)] || {})[k] || 0).reduce((s, x) => s + x, 0);
          errs.push(Math.abs(se - sa) / Math.max(Math.abs(yd), 1e-6)); } // sai số trên tổng năm (tránh chia cho phần còn lại ≈ 0)
        bt[m] = errs.length ? mean(errs) : null; }
      const ranked = AUTO.filter(m => bt[m] != null && est(D, year, cut, k, m, H)).sort((a, b) => bt[a] - bt[b]);
      const want = M[k] && M[k] !== 'auto' ? M[k] : null, meth = cut >= 12 ? null : want && est(D, year, cut, k, want, H) ? want : ranked[0] || (est(D, year, cut, k, 'avg3', H) ? 'avg3' : 'zero');
      const e = meth ? est(D, year, cut, k, meth, H) || [] : [], f = sign > 0 ? sRev : sCost;
      const mo = Array.from({ length: 12 }, (_, i) => { const m = i + 1, a = D[ym(year, m)] ? (D[ym(year, m)][k] || 0) : null, ok = OV[`${year}|${k}|${m}`];
        if (m <= cut) return { m, v: a || 0, kind: 'act' };
        const ev = (e[m - cut - 1] || 0) * f; return ok != null ? { m, v: +ok, kind: 'man', auto: ev, act: a } : { m, v: ev, kind: 'est', act: a }; });
      mo.forEach((x, i) => P[i][k] = x.v);
      const ytd = mo.filter(x => x.kind === 'act').reduce((s, x) => s + x.v, 0), rem = mo.filter(x => x.kind !== 'act').reduce((s, x) => s + x.v, 0);
      const actAfter = mo.filter(x => x.kind !== 'act' && x.act != null); // tháng đã có số thực nhưng đang được ước
      lines.push({ k, code, name, base: true, method: meth, chosen: want ? 'tay' : 'auto', bt, mo, ytd, rem, full: ytd + rem,
        check: actAfter.length ? { n: actAfter.length, est: actAfter.reduce((s, x) => s + x.v, 0), act: actAfter.reduce((s, x) => s + x.act, 0) } : null });
    }
    for (const h of [...H, ...FY.filter(y => !H.includes(y)).slice(0, 2)]) { const T = {}; for (const [k] of BASE) T[k] = Array.from({ length: 12 }, (_, i) => (D[ym(h, i + 1)] || {})[k] || 0).reduce((s, x) => s + x, 0); PA[h] = T; }
    const prevYtd = {}; if (H[0]) for (const [k] of BASE) prevYtd[k] = Array.from({ length: cut }, (_, i) => (D[ym(H[0], i + 1)] || {})[k] || 0).reduce((s, x) => s + x, 0);
    const byK = Object.fromEntries(lines.map(l => [l.k, l]));
    for (const [k, code, name, fn, at] of DER) { const mo = P.map((p, i) => ({ m: i + 1, v: fn(p), kind: i + 1 <= cut ? 'act' : 'est' })), ytd = mo.filter(x => x.kind === 'act').reduce((s, x) => s + x.v, 0), full = mo.reduce((s, x) => s + x.v, 0);
      const Pk = f => fn(Object.fromEntries(BASE.map(([b]) => [b, f(b)])));
      lines.splice(lines.findIndex(l => l.code > code) < 0 ? lines.length : lines.findIndex(l => l.code > code), 0, { k, code, name, base: false, mo, ytd, rem: full - ytd, full,
        check: (() => { const c = BASE.map(([b]) => byK[b].check); if (!c.some(Boolean)) return null; return { est: Pk(b => (byK[b].check || {}).est || 0), act: Pk(b => (byK[b].check || {}).act || 0) }; })() });
      for (const h of Object.keys(PA)) PA[h][k] = fn(PA[h]); if (H[0]) prevYtd[k] = fn(prevYtd); }
    lines.sort((a, b) => a.code.localeCompare(b.code));
    return { year, cut, dataLast, hist: H, fullYears: FY, years: [...new Set(yms.map(x => +x.slice(0, 4)))].sort(), lines, PA, prevYtd, METHODS, AUTO, scen: { rev: +sc.rev || 0, cost: +sc.cost || 0 } };
  }
  const setOv = list => { const m = getJ('ye_ov', {}); for (const x of [].concat(list || [])) { if (!x || !x.year || !x.k || !x.m) continue; const key = `${x.year}|${x.k}|${x.m}`; if (x.v == null || x.v === '') delete m[key]; else m[key] = +x.v; } putJ('ye_ov', m); return { n: Object.keys(m).length }; };

  /* ---------- B01 cân đối kế toán & B03 lưu chuyển tiền tệ ước ----------
     Số dư cuối tháng từng chỉ tiêu B01 (bsFn(from, to).lines.cb); tháng sau cut: số dư = tháng trước + biến động ước (chỉ tiêu lá);
     LNST ước (B02) cộng vào 421b; Tiền (110) = khoản cân đối (biến động nguồn vốn − biến động tài sản khác, giữ nguyên chênh lệch sẵn có). */
  // Ước theo driver (vòng quay): số dư = hệ số × bình quân 3 tháng của chỉ tiêu B02 dẫn dắt; hệ số = bình quân (số dư / driver) 3 tháng thực tế gần nhất
  const DRV = { '131': ['rev'], '312': ['rev'], '313': ['rev', 'tax'], '132': ['cogs'], '141b': ['cogs'], '311': ['cogs', 'sell', 'admin'], '315': ['cogs', 'sell', 'admin'], '314': ['sell', 'admin'] };
  const DRVN = { rev: 'doanh thu', tax: 'thuế TNDN', cogs: 'giá vốn', sell: 'CP bán hàng', admin: 'CP quản lý' };
  const BSM = { drv: 'Theo driver B02 (vòng quay: số dư = hệ số × chỉ tiêu KQKD ước)', flat: 'Giữ nguyên số dư', season: 'Biến động cùng tháng bình quân các năm lịch sử', avg3: 'Biến động bình quân 3 tháng gần nhất', avgYtd: 'Biến động bình quân các tháng trong năm' };
  const BSAUTO = ['drv', 'flat', 'season', 'avg3', 'avgYtd'], SPECIAL = new Set(['110', '421', '421b']);
  let BC = new Map();
  const bsAt = (y, m) => { const k = y + '|' + m + '|' + (verFn ? verFn() : ''); if (BC.has(k)) return BC.get(k); if (BC.size > 400) BC = new Map();
    const r = bsFn(`${y}-01`, ym(y, m)); const v = { cb: Object.fromEntries(r.lines.map(l => [l.code, l.cb || 0])), ob: Object.fromEntries(r.lines.map(l => [l.code, l.ob || 0])), lines: r.lines, diff: r.diff || 0 }; BC.set(k, v); return v; };
  // chuỗi số dư: [đầu năm, cuối T1, …, cuối T12] của năm y (null nếu chưa có dữ liệu tháng đó)
  function bsSeries(D, y, upto) { const b1 = D[ym(y, 1)] ? bsAt(y, 1) : null; if (!b1) return null; const S = [b1.ob]; for (let m = 1; m <= 12; m++) S.push(m <= upto && D[ym(y, m)] ? bsAt(y, m).cb : null); return S; }
  /* Hệ số driver: số dư cuối tháng t ≈ w0·driver(t) + w1·driver(t−1) + w2·driver(t−2), ước bằng bình phương tối thiểu trên 12 tháng thực tế gần nhất
     (gồm cả các tháng năm trước). Hệ số âm / thiếu dữ liệu → dùng hệ số đơn: số dư ÷ bình quân 3 tháng driver (vòng quay), bình quân 3 tháng gần nhất. */
  function drvFit(S, cut, code, dv) {
    if (!DRV[code] || !dv || !cut) return null; const bl = dv.bal, pts = [];
    for (let t = cut - 11; t <= cut; t++) { const b = t >= 1 ? (S[t] ? S[t][code] : null) : bl(t); if (b == null) continue; pts.push([dv(t), dv(t - 1), dv(t - 2), b]); }
    const simple = () => { const rs = pts.slice(-3).map(p => { const a = (p[0] + p[1] + p[2]) / 3; return Math.abs(a) > 1e-6 ? p[3] / a : null; }).filter(x => x != null); if (!rs.length) return null; const r = mean(rs) / 3; return { w: [r, r, r], kind: 'ratio' }; };
    if (pts.length < 6) return simple();
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], y = [0, 0, 0], sc = mean(pts.map(p => Math.abs(p[0]))) || 1, lam = 1e-3 * pts.length * sc * sc;
    for (const p of pts) for (let i = 0; i < 3; i++) { y[i] += p[i] * p[3]; for (let j = 0; j < 3; j++) A[i][j] += p[i] * p[j]; }
    for (let i = 0; i < 3; i++) A[i][i] += lam;
    const M = A.map((r, i) => [...r, y[i]]); for (let i = 0; i < 3; i++) { let k = i; for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[k][i])) k = r; [M[i], M[k]] = [M[k], M[i]]; if (Math.abs(M[i][i]) < 1e-12) return simple();
      for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c < 4; c++) M[r][c] -= f * M[i][c]; } }
    const w = [0, 1, 2].map(i => M[i][3] / M[i][i]); if (w.some(x => x < -1e-9)) return simple();
    const s1 = simple(), err = W => pts.reduce((a, p) => a + (p[3] - W[0] * p[0] - W[1] * p[1] - W[2] * p[2]) ** 2, 0);
    return s1 && err(s1.w) <= err(w) ? s1 : { w, kind: 'fit' }; }
  // dv(m): driver tháng m (m ≤ 0 → năm trước); dA(m) = bình quân 3 tháng m-2..m
  function bsEst(S, H, cut, code, method, dv) { // biến động ước tháng cut+1..12
    if (method === 'drv') { const f = drvFit(S, cut, code, dv); if (!f) return null; let prev = S[cut][code]; const out = [];
      for (let m = cut + 1; m <= 12; m++) { const b = f.w.reduce((a, w, j) => a + w * dv(m - j), 0); out.push(b - prev); prev = b; } return out; }
    const d = m => S[m] != null && S[m - 1] != null ? S[m][code] - S[m - 1][code] : 0, rest = Array.from({ length: 12 - cut }, (_, i) => cut + 1 + i);
    if (method === 'flat') return rest.map(() => 0);
    if (method === 'avg3') { const w = Array.from({ length: Math.min(3, cut) }, (_, i) => d(cut - i)); return w.length ? rest.map(() => mean(w)) : null; }
    if (method === 'avgYtd') { const w = Array.from({ length: cut }, (_, i) => d(i + 1)); return w.length ? rest.map(() => mean(w)) : null; }
    if (method === 'season') { if (!H.length) return null; return rest.map(m => mean(H.map(HS => HS[m] && HS[m - 1] ? HS[m][code] - HS[m - 1][code] : 0))); }
    return null;
  }
  function bs(o = {}) {
    const P = compute(o); if (P.empty) return P; const D = monthData(), Y = P.year, cut = P.cut, OV = getJ('ye_bs_ov', {}), M = o.bsMethods || {};
    const S = bsSeries(D, Y, Math.max(cut, P.dataLast)); if (!S) return { ...P, bs: null, why: `Năm ${Y} chưa có dữ liệu tháng 1 – không dựng được số dư đầu năm.` };
    for (let m = 1; m <= cut; m++) if (!S[m]) S[m] = S[m - 1]; // tháng trống giữa năm → giữ số dư tháng trước
    const HY = P.hist.filter(h => bsSeries(D, h, 12)), HS = HY.map(h => bsSeries(D, h, 12));
    const pm = Object.fromEntries(P.lines.filter(l => l.base).map(l => [l.k, l.mo.map(x => x.v)]));
    // driver: năm ước dùng số B02 (thực tế + ước + chỉnh tay); năm lịch sử dùng số thực
    const mkDv = (yr, code) => { const ks = DRV[code]; if (!ks) return null;
      const f = m => { let yy = yr, mm = m; while (mm <= 0) { yy--; mm += 12; } return ks.reduce((a, k) => a + (yy === Y && mm > cut ? (pm[k] ? pm[k][mm - 1] || 0 : 0) : ((D[ym(yy, mm)] || {})[k] || 0)), 0); };
      f.bal = m => { let yy = yr, mm = m; while (mm <= 0) { yy--; mm += 12; } return D[ym(yy, mm)] && D[ym(yy, 1)] ? bsAt(yy, mm).cb[code] || 0 : null; }; return f; };
    // chỉ tiêu B02 có ô chỉnh tay ở các tháng ước → số dư liên quan ưu tiên driver (người dùng có kết quả kinh doanh ước riêng)
    const manK = new Set(P.lines.filter(l => l.base && l.mo.some(x => x.kind === 'man')).map(l => l.k));
    const base = (bsAt(Y, 1)).lines, leaves = base.filter(l => !l.kids), byCode = Object.fromEntries(base.map(l => [l.code, l]));
    const pat = P.lines.find(l => l.k === 'pat').mo.map(x => x.v);
    // giá trị từng tháng: thực tế đến cut, sau đó ước
    const V = Array.from({ length: 13 }, (_, m) => m <= cut ? { ...S[m] } : null), info = {};
    for (const l of leaves) { const c = l.code; if (SPECIAL.has(c)) continue;
      const bt = {}; for (const m of BSAUTO) { const errs = [];
        for (let i = 0; i < HS.length; i++) { const hs = HS[i], others = HS.filter((_, j) => j !== i), e = bsEst(hs, others, cut, c, m, mkDv(HY[i], c)); if (!e || !hs[12] || !hs[cut]) continue;
          const estDec = hs[cut][c] + e.reduce((a, x) => a + x, 0), act = hs[12][c], scale = Math.max(Math.abs(hs[12]['270'] || 0) * 0.01, Math.abs(act), 1e-6);
          errs.push(Math.abs(estDec - act) / scale); }
        bt[m] = errs.length ? mean(errs) : null; }
      const want = M[c] && M[c] !== 'auto' ? M[c] : null, ok = m => !!bsEst(S, HS, cut, c, m, mkDv(Y, c));
      const useDrv = !want && DRV[c] && DRV[c].some(k => manK.has(k)) && ok('drv');
      const meth = cut >= 12 ? null : want && ok(want) ? want : useDrv ? 'drv' : BSAUTO.filter(m => bt[m] != null && ok(m)).sort((a, b) => bt[a] - bt[b])[0] || 'flat';
      info[c] = { method: meth, chosen: want ? 'tay' : useDrv ? 'auto-b02' : 'auto', bt, e: meth ? bsEst(S, HS, cut, c, meth, mkDv(Y, c)) : [], drv: DRV[c] ? DRV[c].map(k => DRVN[k]).join(' + ') : null, fit: (() => { const f = drvFit(S, cut, c, mkDv(Y, c)); if (!f) return null; const dv = mkDv(Y, c), a = (dv(cut) + dv(cut - 1) + dv(cut - 2)) / 3; return { ...f, days: Math.abs(a) > 1e-6 ? Math.round(S[cut][c] / a * 30) : null }; })() }; }
    const man = {}, NAT = getJ('ye_nat', {}), nat = (k, m) => NAT[`${Y}|${k}|${m}`], natUse = {};
    for (let m = cut + 1; m <= 12; m++) { const prev = V[m - 1], cur = {};
      for (const l of leaves) { const c = l.code; if (c === '110') continue;
        let v = c === '421b' ? prev[c] + (pat[m - 1] || 0) : c === '421' ? prev[c] : prev[c] + ((info[c] && info[c].e[m - cut - 1]) || 0);
        // khấu hao / dự phòng từ file KQKD ước: hao mòn luỹ kế (229b, số âm) và dự phòng phải thu (138, số âm) tăng đúng bằng chi phí trong tháng
        if (c === '229b' && nat('dep', m) != null) { v = prev[c] - nat('dep', m); natUse[c] = 'khấu hao theo file KQKD ước'; }
        if (c === '138' && nat('prov', m) != null) { v = prev[c] - nat('prov', m); natUse[c] = 'dự phòng theo file KQKD ước'; }
        const ov = OV[`${Y}|${c}|${m}`]; if (ov != null) { man[c + '|' + m] = v; v = +ov; } cur[c] = v; }
      // tiền = khoản cân đối: Δtiền = Δnguồn vốn − Δtài sản khác (chênh lệch sẵn có giữ nguyên)
      const sumKids = (code, X) => { const l = byCode[code]; return l.kids ? l.kids.reduce((a, k) => a + sumKids(k, X), 0) : (X[code] || 0); };
      const tmp = { ...cur, 110: 0 }, dN = sumKids('440', tmp) - sumKids('440', prev), dA = sumKids('270', tmp) - (sumKids('270', prev) - (prev['110'] || 0));
      cur['110'] = (prev['110'] || 0) + dN - dA; const ov = OV[`${Y}|110|${m}`]; if (ov != null) { man['110|' + m] = cur['110']; cur['110'] = +ov; }
      for (const l of base) if (l.kids) cur[l.code] = sumKids(l.code, cur); V[m] = cur; }
    // dòng B01
    const prevDec = HS.length && HY[0] === Y - 1 ? HS[0][12] : null;
    const lines = base.map(l => ({ code: l.code, name: l.name, lvl: l.lvl, leaf: !l.kids, open: S[0][l.code] || 0, mo: V.slice(1).map((x, i) => ({ m: i + 1, v: x ? x[l.code] || 0 : null, kind: i + 1 <= cut ? 'act' : man[l.code + '|' + (i + 1)] != null ? 'man' : 'est', auto: man[l.code + '|' + (i + 1)], act: i + 1 > cut && S[i + 1] ? S[i + 1][l.code] : null })),
      end: V[12] ? V[12][l.code] || 0 : null, prevDec: prevDec ? prevDec[l.code] || 0 : null, ...(info[l.code] || {}), e: undefined, natSrc: natUse[l.code] || null, special: l.code === '110' ? 'cân đối' : l.code === '421b' ? 'cộng LNST ước (B02)' : l.code === '421' ? 'giữ nguyên' : null }));
    // B03 gián tiếp cả năm: đầu năm → cuối năm ước
    const d = c => (V[12][c] || 0) - (S[0][c] || 0), pbt = P.lines.find(l => l.k === 'pbt').full, tax = P.lines.find(l => l.k === 'tax').full, patY = P.lines.find(l => l.k === 'pat').full;
    const CF = [['01', 'Lợi nhuận trước thuế', pbt], ['02', 'Khấu hao TSCĐ (tăng hao mòn luỹ kế)', -d('229b')], ['03', 'Các khoản dự phòng', -d('138') - d('149')],
      ['09', 'Tăng (−) / giảm (+) các khoản phải thu', -(d('131') + d('132') + d('133b') + d('136') + d('152b') + d('153b'))], ['10', 'Tăng (−) / giảm (+) hàng tồn kho', -d('141b')],
      ['11', 'Tăng (+) / giảm (−) các khoản phải trả (không kể vay, thuế TNDN tính riêng)', ['311', '312', '313', '314', '315', '316', '319', '322', '331b', '337b', '341b', '416'].reduce((a, c) => a + d(c), 0)],
      ['12', 'Tăng (−) / giảm (+) chi phí trả trước', -(d('151b') + d('260'))], ['15', 'Chi phí thuế TNDN trong năm (phần đã nộp / còn nợ nằm trong mục 11)', -tax]];
    const op = CF.reduce((a, x) => a + x[2], 0);
    const INV = [['21', 'Mua sắm, xây dựng TSCĐ, XDCB dở dang (tăng nguyên giá)', -(d('221') + d('227') + d('240'))], ['23', 'Đầu tư tài chính ngắn hạn (tăng −)', -d('120')], ['25', 'Đầu tư tài chính dài hạn (tăng −)', -d('250')]];
    const inv = INV.reduce((a, x) => a + x[2], 0);
    const eq = ['421', '421b', '418', 'OB'].reduce((a, c) => a + d(c), 0) - patY;
    const FINL = [['31', 'Nhận vốn góp của chủ sở hữu', d('411')], ['33', 'Tiền vay nhận (+) / trả nợ gốc (−) thuần', d('320') + d('338b')], ['36', 'Lợi nhuận đã chia / chuyển về chủ sở hữu, trích quỹ, biến động vốn chủ khác (= biến động LNCPP, quỹ − LNST trong năm)', eq]];
    const fin = FINL.reduce((a, x) => a + x[2], 0), open = S[0]['110'] || 0, close = V[12]['110'] || 0, resid = (close - open) - (op + inv + fin);
    const cf = [{ code: 'I', name: 'I. LƯU CHUYỂN TIỀN TỪ HOẠT ĐỘNG KINH DOANH', h: 1 }, ...CF.map(([code, name, v]) => ({ code, name, v })), { code: '20', name: 'Lưu chuyển tiền thuần từ hoạt động kinh doanh (20 = 01 → 15)', v: op, b: 1 },
      { code: 'II', name: 'II. LƯU CHUYỂN TIỀN TỪ HOẠT ĐỘNG ĐẦU TƯ', h: 1 }, ...INV.map(([code, name, v]) => ({ code, name, v })), { code: '30', name: 'Lưu chuyển tiền thuần từ hoạt động đầu tư (30 = 21 + 23 + 25)', v: inv, b: 1 },
      { code: 'III', name: 'III. LƯU CHUYỂN TIỀN TỪ HOẠT ĐỘNG TÀI CHÍNH', h: 1 }, ...FINL.map(([code, name, v]) => ({ code, name, v })), { code: '40', name: 'Lưu chuyển tiền thuần từ hoạt động tài chính (40 = 31 + 33 + 36)', v: fin, b: 1 },
      ...(Math.abs(resid) > 0.5 ? [{ code: '—', name: 'Chênh lệch chưa phân loại (TK chưa vào chỉ tiêu B01 / chênh lệch cân đối sẵn có)', v: resid }] : []),
      { code: '50', name: 'Lưu chuyển tiền thuần trong năm (50 = 20 + 30 + 40)', v: close - open, b: 1 }, { code: '60', name: 'Tiền và tương đương tiền đầu năm', v: open, b: 1 }, { code: '70', name: 'Tiền và tương đương tiền cuối năm (ước)', v: close, b: 1 }];
    return { ...P, bs: { lines, methods: BSM, cf, diff: { open: (S[0]['270'] || 0) - (S[0]['440'] || 0), end: (V[12]['270'] || 0) - (V[12]['440'] || 0) } } };
  }
  const setBsOv = list => { const m = getJ('ye_bs_ov', {}); for (const x of [].concat(list || [])) { if (!x || !x.year || !x.code || !x.m) continue; const key = `${x.year}|${x.code}|${x.m}`; if (x.v == null || x.v === '') delete m[key]; else m[key] = +x.v; } putJ('ye_bs_ov', m); return { n: Object.keys(m).length }; };

  /* ---------- Nạp file "Kết quả kinh doanh ước" (mẫu quản trị: doanh thu / tổng chi phí / khấu hao / opex / thuế TNDN … theo cột "Tháng N") ----------
     Quy đổi sang B02: chi phí hoạt động (tổng chi phí − chi phí tài chính) phân bổ vào giá vốn / CP bán hàng / CP quản lý theo tỷ trọng thực tế luỹ kế năm
     (chưa có → năm trước). Khấu hao, dự phòng ghi riêng (ye_nat) để ước trực tiếp hao mòn luỹ kế (229b) và dự phòng (138) trên B01. */
  const nz = t => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  const KQR = [['rev', /^doanh thu ban hang va cung cap dich vu$/], ['dedRaw', /khuyen mai va cac khoan giam tru doanh thu/], ['finInc', /^doanh thu hoat dong tai chinh$/], ['othInc', /^doanh thu khac$/],
    ['totalCost', /^tong chi phi$/], ['dep', /^chi phi khau hao$/], ['finExp', /^chi phi hoat dong tai chinh$/], ['opex', /^chi phi opex$/], ['pay', /^chi phi nhan cong/], ['prov', /^cac khoan trich lap du phong$/],
    ['taxCur', /^thue thu nhap doanh nghiep \(hien hanh\)/], ['taxDef', /^thue thu nhap doanh nghiep \(hoan lai\)/], ['pbt', /^ebt \(loi nhuan ke toan truoc thue/], ['pat', /^loi nhuan sau thue tndn/],
    ['ebitda', /^ebitda$/], ['ocf', /^dong tien rong tu hoat dong sxkd/]];
  const KQN = { rev: 'Doanh thu bán hàng và cung cấp dịch vụ', dedRaw: 'Doanh thu khuyến mại và các khoản giảm trừ doanh thu', finInc: 'Doanh thu hoạt động tài chính', othInc: 'Doanh thu khác', totalCost: 'Tổng chi phí',
    dep: 'Chi phí khấu hao', finExp: 'Chi phí hoạt động tài chính', opex: 'Chi phí Opex', pay: 'Chi phí nhân công', prov: 'Các khoản trích lập dự phòng', taxCur: 'Thuế TNDN hiện hành', taxDef: 'Thuế TNDN hoãn lại',
    pbt: 'EBT (lợi nhuận trước thuế)', pat: 'Lợi nhuận sau thuế', ebitda: 'EBITDA', ocf: 'Dòng tiền ròng từ HĐ SXKD' };
  function kqPreview(aoa, year) {
    const rows = (aoa || []).map(r => (r || []).map(c => c == null ? '' : c)), monRe = /^(thang|t|month)\s*(\d{1,2})$/;
    let hr = -1, cols = []; for (let i = 0; i < rows.length && hr < 0; i++) { const cs = []; rows[i].forEach((c, j) => { const m = nz(c).match(monRe); if (m && +m[2] >= 1 && +m[2] <= 12) cs.push([j, +m[2]]); }); if (cs.length) { hr = i; cols = cs; } }
    if (hr < 0) return { err: 'Không tìm thấy dòng tiêu đề có cột "Tháng N" (vd "Tháng 12").' };
    const lc = (() => { const j = rows[hr].findIndex(c => /tieng viet/.test(nz(c))); return j >= 0 ? j : cols[0][0] - 1; })();
    const val = {}, at = {}; // key → {m: v}
    for (let i = hr + 1; i < rows.length; i++) { const r = rows[i]; if (r.some(c => monRe.test(nz(c)))) break; // khối chi tiết phía dưới
      const lb = nz(r[lc]); if (!lb) continue; const hit = KQR.find(([k, re]) => !at[k] && re.test(lb)); if (!hit) continue; const k = hit[0]; at[k] = i + 1; val[k] = {};
      for (const [j, m] of cols) { const v = typeof r[j] === 'number' ? r[j] : +String(r[j]).replace(/,/g, ''); val[k][m] = isFinite(v) ? v : 0; } }
    if (!at.rev) return { err: 'Không thấy dòng "Doanh thu bán hàng và cung cấp dịch vụ" trong file.' };
    // tỷ trọng phân bổ chi phí hoạt động: thực tế luỹ kế năm (các tháng đã có số) → năm trước
    const D = monthData(), sh = (y, ms) => { const t = { cogs: 0, sell: 0, admin: 0 }; for (const m of ms) { const x = D[ym(y, m)]; if (x) for (const k in t) t[k] += x[k] || 0; } const s = t.cogs + t.sell + t.admin; return s > 0 ? { cogs: t.cogs / s, sell: t.sell / s, admin: t.admin / s } : null; };
    const firstM = Math.min(...cols.map(c => c[1])), Y = +year;
    let share = sh(Y, Array.from({ length: firstM - 1 }, (_, i) => i + 1)), shareSrc = `thực tế T1–T${firstM - 1}/${Y}`;
    if (!share) { share = sh(Y - 1, Array.from({ length: 12 }, (_, i) => i + 1)); shareSrc = `cả năm ${Y - 1}`; }
    if (!share) { share = { cogs: 1, sell: 0, admin: 0 }; shareSrc = 'chưa có số thực – đưa hết vào giá vốn'; }
    const g = (k, m) => val[k] ? val[k][m] || 0 : 0;
    const months = cols.map(([, m]) => {
      const opCost = val.totalCost ? g('totalCost', m) - g('finExp', m) : g('dep', m) + g('opex', m);
      const b02 = { rev: g('rev', m), ded: -g('dedRaw', m), finInc: g('finInc', m), othInc: g('othInc', m), finExp: g('finExp', m), othExp: 0,
        cogs: opCost * share.cogs, sell: opCost * share.sell, admin: opCost * share.admin, tax: g('taxCur', m) + g('taxDef', m) };
      const pbt = b02.rev - b02.ded + b02.finInc + b02.othInc - b02.cogs - b02.sell - b02.admin - b02.finExp - b02.othExp;
      return { m, b02, nat: { dep: val.dep ? g('dep', m) : null, prov: val.prov ? g('prov', m) : null, pay: val.pay ? g('pay', m) : null },
        ref: { pbt: val.pbt ? g('pbt', m) : null, pat: val.pat ? g('pat', m) : null, ebitda: val.ebitda ? g('ebitda', m) : null, ocf: val.ocf ? g('ocf', m) : null, opCost }, check: { pbt, pat: pbt - b02.tax } }; });
    return { year: Y, months, share, shareSrc, found: Object.entries(KQN).map(([k, n]) => ({ k, n, row: at[k] || null })), headerRow: hr + 1 };
  }
  // lưu: B02 vào ye_ov (chỉnh tay), khấu hao / dự phòng vào ye_nat; months: [{m, b02, nat}] – b02 null → xoá
  function kqApply(o) {
    const Y = +o.year, ov = getJ('ye_ov', {}), nat = getJ('ye_nat', {}), meta = getJ('ye_kq_meta', {});
    for (const x of o.months || []) { const m = +x.m; if (!(m >= 1 && m <= 12)) continue;
      for (const [k] of BASE) { const key = `${Y}|${k}|${m}`; if (x.b02 && x.b02[k] != null && isFinite(+x.b02[k])) ov[key] = Math.round(+x.b02[k] * 100) / 100; else if (o.clear) delete ov[key]; }
      for (const k of ['dep', 'prov', 'pay']) { const key = `${Y}|${k}|${m}`; if (x.nat && x.nat[k] != null && isFinite(+x.nat[k])) nat[key] = +x.nat[k]; else delete nat[key]; } }
    if (o.clear) delete meta[Y]; else meta[Y] = { file: o.file || '', at: new Date().toISOString().slice(0, 16).replace('T', ' '), months: (o.months || []).map(x => +x.m), ref: Object.fromEntries((o.months || []).map(x => [x.m, x.ref || {}])) };
    putJ('ye_ov', ov); putJ('ye_nat', nat); putJ('ye_kq_meta', meta); return { n: (o.months || []).length };
  }
  const kqMeta = y => (getJ('ye_kq_meta', {}) || {})[+y] || null;
  return { compute, setOv, bs, setBsOv, kqPreview, kqApply, kqMeta, METHODS, BSM };
}
module.exports = { make, METHODS, BASE };
