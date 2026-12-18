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
function make(plMonths, getJ, putJ, verFn) {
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
    const cut = Math.max(0, Math.min(12, o.cut === '' || o.cut == null ? dataLast : +o.cut));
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
  return { compute, setOv, METHODS };
}
module.exports = { make, METHODS, BASE };
