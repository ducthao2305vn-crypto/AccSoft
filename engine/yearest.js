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

  /* ---------- B01 cân đối kế toán & B03 lưu chuyển tiền tệ ước ----------
     Số dư cuối tháng từng chỉ tiêu B01 (bsFn(from, to).lines.cb); tháng sau cut: số dư = tháng trước + biến động ước (chỉ tiêu lá);
     LNST ước (B02) cộng vào 421b; Tiền (110) = khoản cân đối (biến động nguồn vốn − biến động tài sản khác, giữ nguyên chênh lệch sẵn có). */
  const BSM = { flat: 'Giữ nguyên số dư', season: 'Biến động cùng tháng bình quân các năm lịch sử', avg3: 'Biến động bình quân 3 tháng gần nhất', avgYtd: 'Biến động bình quân các tháng trong năm' };
  const BSAUTO = ['flat', 'season', 'avg3', 'avgYtd'], SPECIAL = new Set(['110', '421', '421b']);
  let BC = new Map();
  const bsAt = (y, m) => { const k = y + '|' + m + '|' + (verFn ? verFn() : ''); if (BC.has(k)) return BC.get(k); if (BC.size > 400) BC = new Map();
    const r = bsFn(`${y}-01`, ym(y, m)); const v = { cb: Object.fromEntries(r.lines.map(l => [l.code, l.cb || 0])), ob: Object.fromEntries(r.lines.map(l => [l.code, l.ob || 0])), lines: r.lines, diff: r.diff || 0 }; BC.set(k, v); return v; };
  // chuỗi số dư: [đầu năm, cuối T1, …, cuối T12] của năm y (null nếu chưa có dữ liệu tháng đó)
  function bsSeries(D, y, upto) { const b1 = D[ym(y, 1)] ? bsAt(y, 1) : null; if (!b1) return null; const S = [b1.ob]; for (let m = 1; m <= 12; m++) S.push(m <= upto && D[ym(y, m)] ? bsAt(y, m).cb : null); return S; }
  function bsEst(S, H, cut, code, method) { // biến động ước tháng cut+1..12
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
    const HS = P.hist.map(h => bsSeries(D, h, 12)).filter(Boolean);
    const base = (bsAt(Y, 1)).lines, leaves = base.filter(l => !l.kids), byCode = Object.fromEntries(base.map(l => [l.code, l]));
    const pat = P.lines.find(l => l.k === 'pat').mo.map(x => x.v);
    // giá trị từng tháng: thực tế đến cut, sau đó ước
    const V = Array.from({ length: 13 }, (_, m) => m <= cut ? { ...S[m] } : null), info = {};
    for (const l of leaves) { const c = l.code; if (SPECIAL.has(c)) continue;
      const bt = {}; for (const m of BSAUTO) { const errs = [];
        for (let i = 0; i < HS.length; i++) { const hs = HS[i], others = HS.filter((_, j) => j !== i), e = bsEst(hs, others, cut, c, m); if (!e || !hs[12] || !hs[cut]) continue;
          const estDec = hs[cut][c] + e.reduce((a, x) => a + x, 0), act = hs[12][c], scale = Math.max(Math.abs(hs[12]['270'] || 0) * 0.01, Math.abs(act), 1e-6);
          errs.push(Math.abs(estDec - act) / scale); }
        bt[m] = errs.length ? mean(errs) : null; }
      const want = M[c] && M[c] !== 'auto' ? M[c] : null, ok = m => !!bsEst(S, HS, cut, c, m);
      const meth = cut >= 12 ? null : want && ok(want) ? want : BSAUTO.filter(m => bt[m] != null && ok(m)).sort((a, b) => bt[a] - bt[b])[0] || 'flat';
      info[c] = { method: meth, chosen: want ? 'tay' : 'auto', bt, e: meth ? bsEst(S, HS, cut, c, meth) : [] }; }
    const man = {};
    for (let m = cut + 1; m <= 12; m++) { const prev = V[m - 1], cur = {};
      for (const l of leaves) { const c = l.code; if (c === '110') continue;
        let v = c === '421b' ? prev[c] + (pat[m - 1] || 0) : c === '421' ? prev[c] : prev[c] + ((info[c] && info[c].e[m - cut - 1]) || 0);
        const ov = OV[`${Y}|${c}|${m}`]; if (ov != null) { man[c + '|' + m] = v; v = +ov; } cur[c] = v; }
      // tiền = khoản cân đối: Δtiền = Δnguồn vốn − Δtài sản khác (chênh lệch sẵn có giữ nguyên)
      const sumKids = (code, X) => { const l = byCode[code]; return l.kids ? l.kids.reduce((a, k) => a + sumKids(k, X), 0) : (X[code] || 0); };
      const tmp = { ...cur, 110: 0 }, dN = sumKids('440', tmp) - sumKids('440', prev), dA = sumKids('270', tmp) - (sumKids('270', prev) - (prev['110'] || 0));
      cur['110'] = (prev['110'] || 0) + dN - dA; const ov = OV[`${Y}|110|${m}`]; if (ov != null) { man['110|' + m] = cur['110']; cur['110'] = +ov; }
      for (const l of base) if (l.kids) cur[l.code] = sumKids(l.code, cur); V[m] = cur; }
    // dòng B01
    const prevDec = HS.length && P.hist[0] === Y - 1 ? HS[0][12] : null;
    const lines = base.map(l => ({ code: l.code, name: l.name, lvl: l.lvl, leaf: !l.kids, open: S[0][l.code] || 0, mo: V.slice(1).map((x, i) => ({ m: i + 1, v: x ? x[l.code] || 0 : null, kind: i + 1 <= cut ? 'act' : man[l.code + '|' + (i + 1)] != null ? 'man' : 'est', auto: man[l.code + '|' + (i + 1)], act: i + 1 > cut && S[i + 1] ? S[i + 1][l.code] : null })),
      end: V[12] ? V[12][l.code] || 0 : null, prevDec: prevDec ? prevDec[l.code] || 0 : null, ...(info[l.code] || {}), e: undefined, special: l.code === '110' ? 'cân đối' : l.code === '421b' ? 'cộng LNST ước (B02)' : l.code === '421' ? 'giữ nguyên' : null }));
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
    const FINL = [['31', 'Nhận vốn góp của chủ sở hữu', d('411')], ['33', 'Tiền vay nhận (+) / trả nợ gốc (−) thuần', d('320') + d('338b')], ['36', 'Lợi nhuận đã chia, trích quỹ và biến động vốn chủ khác', eq]];
    const fin = FINL.reduce((a, x) => a + x[2], 0), open = S[0]['110'] || 0, close = V[12]['110'] || 0, resid = (close - open) - (op + inv + fin);
    const cf = [{ code: 'I', name: 'I. LƯU CHUYỂN TIỀN TỪ HOẠT ĐỘNG KINH DOANH', h: 1 }, ...CF.map(([code, name, v]) => ({ code, name, v })), { code: '20', name: 'Lưu chuyển tiền thuần từ hoạt động kinh doanh', v: op, b: 1 },
      { code: 'II', name: 'II. LƯU CHUYỂN TIỀN TỪ HOẠT ĐỘNG ĐẦU TƯ', h: 1 }, ...INV.map(([code, name, v]) => ({ code, name, v })), { code: '30', name: 'Lưu chuyển tiền thuần từ hoạt động đầu tư', v: inv, b: 1 },
      { code: 'III', name: 'III. LƯU CHUYỂN TIỀN TỪ HOẠT ĐỘNG TÀI CHÍNH', h: 1 }, ...FINL.map(([code, name, v]) => ({ code, name, v })), { code: '40', name: 'Lưu chuyển tiền thuần từ hoạt động tài chính', v: fin, b: 1 },
      ...(Math.abs(resid) > 0.5 ? [{ code: '—', name: 'Chênh lệch chưa phân loại (TK chưa vào chỉ tiêu B01 / chênh lệch cân đối sẵn có)', v: resid }] : []),
      { code: '50', name: 'Lưu chuyển tiền thuần trong năm (50 = 20 + 30 + 40)', v: close - open, b: 1 }, { code: '60', name: 'Tiền và tương đương tiền đầu năm', v: open, b: 1 }, { code: '70', name: 'Tiền và tương đương tiền cuối năm (ước)', v: close, b: 1 }];
    return { ...P, bs: { lines, methods: BSM, cf, diff: { open: (S[0]['270'] || 0) - (S[0]['440'] || 0), end: (V[12]['270'] || 0) - (V[12]['440'] || 0) } } };
  }
  const setBsOv = list => { const m = getJ('ye_bs_ov', {}); for (const x of [].concat(list || [])) { if (!x || !x.year || !x.code || !x.m) continue; const key = `${x.year}|${x.code}|${x.m}`; if (x.v == null || x.v === '') delete m[key]; else m[key] = +x.v; } putJ('ye_bs_ov', m); return { n: Object.keys(m).length }; };
  return { compute, setOv, bs, setBsOv, METHODS, BSM };
}
module.exports = { make, METHODS, BASE };
