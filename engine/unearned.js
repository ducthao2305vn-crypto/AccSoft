'use strict';
// Doanh thu chưa thực hiện của thu cước trả trước (inv_line – báo cáo thu cước).
// Gói cước trả trước có trong bảng giá (người dùng nạp / sửa, thêm gói mới bất kỳ lúc nào).
// Số tháng thu trước = số tiền ÷ đơn giá gói. Tháng bắt đầu ghi 1 tháng doanh thu, các tháng còn lại là doanh thu chưa thực hiện,
// phân bổ đều mỗi tháng 1 phần. Tại cuối tháng M: chưa thực hiện = số tiền × (số tháng chưa tới hạn) / số tháng.
const s = v => v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
const nk = v => s(v).toUpperCase().replace(/[\s_\-.]+/g, ''); // khoá so khớp mã gói: bỏ khoảng trắng, gạch
const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number), t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
const ymDiff = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
const r2 = v => Math.round((+v || 0) * 100) / 100;
// quy ước 30/360: mỗi tháng 30 ngày (ngày 31 tính như 30); chỉ số ngày tuyệt đối
const idx30 = d => { const [y, m, dd] = String(d).slice(0, 10).split('-').map(Number); return y * 360 + (m - 1) * 30 + Math.min(dd || 1, 30) - 1; };
const ymOf30 = i => { const y = Math.floor(i / 360), m = Math.floor((i % 360) / 30) + 1; return `${y}-${String(m).padStart(2, '0')}`; };
const dateOf30 = i => { const y = Math.floor(i / 360), m = Math.floor((i % 360) / 30) + 1, last = new Date(y, m, 0).getDate(), d = Math.min(i % 30 + 1, last); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };

function make(db, all, get, run) {
  db.exec(`CREATE TABLE IF NOT EXISTS ue_ov(k TEXT PRIMARY KEY, product TEXT, months INTEGER, start TEXT, excl INTEGER, note TEXT, at TEXT)`);
  try { db.exec(`ALTER TABLE inv_line ADD COLUMN product TEXT`); } catch { }
  const setting = (k, d) => { try { const v = (get(`SELECT v FROM settings WHERE k=?`, k) || {}).v; return v ? JSON.parse(v) : d; } catch { return d; } };
  const put = (k, v) => run(`INSERT INTO settings(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`, k, JSON.stringify(v));
  const CFG_DEF = { method: 'day30', start: 'pay', tol: 0.02, guess: false, revAcc: '3387', chain: true }; // chain: nhiều HĐ cùng account → HĐ sau bắt đầu khi HĐ trước hết hạn (gia hạn), không chạy song song // method: 'day30' = từ ngày hóa đơn, 1 tháng = 30 ngày (30/360) · 'month' = theo tháng, tháng đầu ghi đủ 1 tháng // guess: đoán gói theo số tiền khi dòng không có mã gói (mặc định TẮT – chỉ tính gói có trong dữ liệu)
  const cfg = () => ({ ...CFG_DEF, ...setting('ue_cfg', {}) });
  const prices = () => setting('ue_prices', []).filter(p => s(p.code) && +p.price > 0);
  function setPrices(L) { const seen = new Set(), out = [];
    for (const p of [].concat(L || [])) { const code = s(p.code), price = +String(p.price ?? '').replace(/,/g, ''); if (!code || !(price > 0) || seen.has(nk(code))) continue; seen.add(nk(code)); out.push({ code, price: r2(price), name: s(p.name) }); }
    // đổi mã gói → cập nhật các điều chỉnh tay đang trỏ tới mã cũ
    for (const p of [].concat(L || [])) if (s(p.from) && s(p.code) && nk(p.from) !== nk(p.code)) run(`UPDATE ue_ov SET product=? WHERE upper(replace(replace(product,' ',''),'_',''))=?`, s(p.code), nk(p.from));
    put('ue_prices', out); return out; }
  // số giao dịch thu cước đang nhận diện theo từng gói (để biết gói nào đang dùng trước khi sửa / xoá)
  function priceUse() { const R = resolver(), M = {}; for (const l of all(`SELECT invoice, acc, total, amt_notax, service, product FROM inv_line`)) { const x = R.res(l); if (x.p && !(x.ov && x.ov.excl)) { const g = M[x.p.code] || (M[x.p.code] = { n: 0, pre: 0, amt: 0 }); g.n++; g.amt = r2(g.amt + (+l.total || 0)); if (x.n >= 2) g.pre++; } } return M; }
  // nạp bảng giá từ file: tìm dòng tiêu đề có cột mã gói + giá
  function importPrices(aoa, mode = 'merge') { const low = r => (r || []).map(c => s(c).toLowerCase()); const h = aoa.findIndex(r => { const L = low(r); return L.some(c => /product|gói|goi|package|code|mã/.test(c)) && L.some(c => /price|giá|gia|đơn giá/.test(c)); });
    if (h < 0) throw new Error('Không thấy cột mã gói (PRODUCT_CODE) và đơn giá (PRICE) trong file');
    const H = low(aoa[h]), ci = H.findIndex(c => /product|gói|goi|package|code|mã/.test(c)), pi = H.findIndex(c => /price|giá|gia/.test(c)), ni = H.findIndex((c, i) => i !== ci && /name|tên|mô tả|desc/.test(c));
    const cur = mode === 'replace' ? [] : prices(), M = new Map(cur.map(p => [nk(p.code), p])); let nNew = 0, nUpd = 0;
    for (const r of aoa.slice(h + 1)) { const code = s(r[ci]), price = +String(r[pi] ?? '').replace(/,/g, ''); if (!code || !(price > 0)) continue; const o = M.get(nk(code));
      if (o) { if (r2(o.price) !== r2(price)) nUpd++; o.price = r2(price); if (ni >= 0 && s(r[ni])) o.name = s(r[ni]); } else { M.set(nk(code), { code, price: r2(price), name: ni >= 0 ? s(r[ni]) : '' }); nNew++; } }
    const out = setPrices([...M.values()]); return { n: out.length, nNew, nUpd }; }

  // ---- xác định gói / số tháng của từng dòng thu cước ----
  function resolver() { const P = prices(), C = cfg(), byK = new Map(P.map(p => [nk(p.code), p])), codesLong = [...P].sort((a, b) => nk(b.code).length - nk(a.code).length);
    const byPrice = new Map(); for (const p of P) { const k = r2(p.price).toFixed(2); (byPrice.get(k) || byPrice.set(k, []).get(k)).push(p); }
    const cust = new Map(all(`SELECT acc, price, fee FROM inv_cust`).map(c => [c.acc, c])), OV = new Map(all(`SELECT * FROM ue_ov`).map(o => [o.k, o]));
    const near = (q, p) => { const n = Math.round(q); return n >= 1 && Math.abs(q - n) * p <= Math.max(C.tol, Math.abs(q * p) * 0.0005); }; // lệch tối đa 0.02 USD / 0.05% số tiền
    // số tháng theo giá: thử Tổng tiền rồi Chưa thuế; lệch giá → làm tròn, gắn cờ
    const months = (l, p) => { for (const v of [l.total, l.amt_notax]) { const q = (+v || 0) / p.price; if (near(q, p.price)) return { n: Math.round(q), base: v === l.total ? 'total' : 'notax', off: false }; }
      const q = (+l.total || 0) / p.price; return { n: Math.max(1, Math.round(q)), base: 'total', off: true }; };
    return { P, C, OV, res(l) { const k = l.invoice + '|' + l.acc, ov = OV.get(k) || null; let p = null, how = '';
        if (ov && ov.product) { p = byK.get(nk(ov.product)) || null; how = 'người dùng chọn'; }
        // gói theo DỮ LIỆU: cột gói cước của file thu cước (nếu có thì chỉ dùng cột này); không có → cột Service khớp đúng mã gói
        if (!p && !(ov && ov.product)) { if (s(l.product)) { p = byK.get(nk(l.product)) || null; if (p) how = 'gói cước trong dữ liệu'; }
          if (!p && l.service) { const t = nk(l.service), raw = ' ' + s(l.service).toUpperCase() + ' '; p = byK.get(t) || codesLong.find(x => raw.includes(' ' + s(x.code).toUpperCase() + ' ')) || null; if (p) how = 'cột Service'; } }
        let cand = []; if (!p && C.guess && (+l.total || 0) > 0) { cand = P.filter(x => { const q = l.total / x.price; return q <= 60.5 && near(q, x.price); });
          if (cand.length === 1) { p = cand[0]; how = 'suy từ số tiền'; } }
        if (!p) return { k, ov, p: null, cand };
        const m = months(l, p), n = ov && +ov.months > 0 ? +ov.months : m.n;
        return { k, ov, p, how, n, off: m.off && !(ov && +ov.months > 0), base: m.base, cand: [] }; } };
  }
  const C0 = () => cfg();
  // dòng thu cước đến hết tháng asOf, đã gắn gói
  function lines(asOf) { const R = resolver(), C = R.C, out = [], unk = [], chain = C.chain !== false, LAST = new Map(); // LAST: acc → {e: ngày/tháng cuối, inv}
    for (const l of all(`SELECT rowid rid, pay_date, ym_pay, ym_bill, acc, cust, amt_notax, amt_tax, total, invoice, service, product, collection, staff FROM inv_line WHERE ym_pay<=? ORDER BY pay_date, rowid`, asOf)) {
      const x = R.res(l); if (x.ov && x.ov.excl) continue;
      if (!x.p) { if (x.cand.length > 1) unk.push({ ...l, k: x.k, cand: x.cand.map(c => c.code) }); continue; }
      const n = x.n, notax = r2(+l.amt_notax || (+l.total || 0) - (+l.amt_tax || 0)), total = r2(l.total), day = C.method !== 'month';
      // lịch ghi nhận từng tháng: [{ym, t, nt, d}] – cộng dồn rồi làm tròn để tổng = số tiền
      let sch = [], start, end, startD = '', endD = '', D, after = '';
      const prev = chain && l.acc ? LAST.get(l.acc) : null;
      if (day) { const ov0 = x.ov && x.ov.start ? (x.ov.start.length >= 10 ? x.ov.start : x.ov.start + '-01') : '', sd = ov0 || l.pay_date || (l.ym_pay + '-01');
        let s0 = idx30(sd); if (!ov0 && prev && prev.day && s0 <= prev.e) { s0 = prev.e + 1; after = prev.inv; }
        D = n * 30; const e0 = s0 + D - 1; startD = after ? dateOf30(s0) : sd.slice(0, 10); if (l.acc) LAST.set(l.acc, { e: e0, inv: l.invoice, day: true }); endD = dateOf30(e0); start = sd.slice(0, 7); end = endD.slice(0, 7);
        let cum = 0, pT = 0, pN = 0; for (let b = Math.floor(s0 / 30) * 30; b <= e0; b += 30) { const d = Math.min(e0, b + 29) - Math.max(s0, b) + 1; if (d <= 0) continue; cum += d;
          const cT = r2(total * cum / D), cN = r2(notax * cum / D); sch.push({ ym: ymOf30(b), d, t: r2(cT - pT), nt: r2(cN - pN) }); pT = cT; pN = cN; } }
      else { const ovm = x.ov && x.ov.start ? x.ov.start.slice(0, 7) : ''; start = ovm || (C.start === 'bill' && l.ym_bill ? l.ym_bill : l.ym_pay);
        if (!ovm && prev && !prev.day && start <= prev.e) { start = ymAdd(prev.e, 1); after = prev.inv; } end = ymAdd(start, n - 1); D = n; if (l.acc) LAST.set(l.acc, { e: end, inv: l.invoice, day: false });
        let pT = 0, pN = 0; for (let i = 0; i < n; i++) { const cT = r2(total * (i + 1) / n), cN = r2(notax * (i + 1) / n); sch.push({ ym: ymAdd(start, i), d: 30, t: r2(cT - pT), nt: r2(cN - pN) }); pT = cT; pN = cN; } }
      const past = sch.filter(e => e.ym <= asOf), recT = r2(past.reduce((a, e) => a + e.t, 0)), recN = r2(past.reduce((a, e) => a + e.nt, 0));
      const done = day ? past.reduce((a, e) => a + e.d, 0) : past.length, left = D - done;
      out.push({ ...l, k: x.k, code: x.p.code, price: x.p.price, how: x.how, off: x.off, n, D, unit: day ? 'ngày' : 'tháng', start, end, startD, endD, done, left, sch,
        mT: r2(total / n), mN: r2(notax / n), dT: day ? Math.round(total / D * 10000) / 10000 : null, recT, recN, ueT: r2(total - recT), ueN: r2(notax - recN), total, notax, ov: !!x.ov, after });
    }
    // nghi trùng: cùng account, cùng ngày, cùng số tiền (khác dòng) · cùng số HĐ xuất hiện nhiều dòng
    const G = new Map(), GI = new Map(); for (const r of out) { const k = r.acc + '|' + s(r.pay_date).slice(0, 10) + '|' + r.total; G.set(k, (G.get(k) || 0) + 1); GI.set(r.k, (GI.get(r.k) || 0) + 1); }
    const NA = new Map(); for (const r of out) NA.set(r.acc, (NA.get(r.acc) || 0) + 1);
    for (const r of out) { r.dup = G.get(r.acc + '|' + s(r.pay_date).slice(0, 10) + '|' + r.total) > 1; r.sameInv = GI.get(r.k) > 1; r.nAcc = NA.get(r.acc); }
    return { rows: out, unk, C }; }
  // số dư TK doanh thu chưa thực hiện trên sổ (đối chiếu)
  const erpBal = (acc, asOf) => { try { const a = String(acc || '3387') + '%'; const r = get(`SELECT coalesce(sum(CASE WHEN acc_credit LIKE ? THEN amount ELSE 0 END),0) - coalesce(sum(CASE WHEN acc_debit LIKE ? THEN amount ELSE 0 END),0) b, count(*) n FROM entries WHERE ym<=? AND (acc_credit LIKE ? OR acc_debit LIKE ?)`, a, a, asOf, a, a); return r.n ? r2(r.b) : null; } catch { return null; } };
  function report(asOf, o = {}) {
    asOf = s(asOf) || (get(`SELECT max(ym_pay) m FROM inv_line`) || {}).m || ''; if (!asOf) return { asOf, rows: [], pkg: [], sched: [], trend: [], unk: [], prices: prices(), cfg: C0(), T: {} };
    const { rows, unk, C } = lines(asOf), live = rows.filter(r => r.left > 0), pre = rows.filter(r => r.n >= 2);
    const pk = new Map(); for (const r of pre) { const g = pk.get(r.code) || pk.set(r.code, { code: r.code, price: r.price, n: 0, nLive: 0, amt: 0, ueT: 0, ueN: 0, months: 0 }).get(r.code); g.n++; g.amt += r.total; g.months += r.n; if (r.left > 0) { g.nLive++; g.ueT += r.ueT; g.ueN += r.ueN; } }
    for (const p of prices()) if (!pk.has(p.code)) pk.set(p.code, { code: p.code, price: p.price, n: 0, nLive: 0, amt: 0, ueT: 0, ueN: 0, months: 0 });
    // theo nhân viên thu (Payment staff)
    const bs = new Map(); for (const r of pre) { const k = s(r.staff) || '(trống)', g = bs.get(k) || bs.set(k, { staff: k, n: 0, nLive: 0, amt: 0, ueT: 0, ueN: 0 }).get(k); g.n++; g.amt += r.total; if (r.left > 0) { g.nLive++; g.ueT += r.ueT; g.ueN += r.ueN; } }
    const byStaff = [...bs.values()].map(g => ({ ...g, amt: r2(g.amt), ueT: r2(g.ueT), ueN: r2(g.ueN) })).sort((a, b) => b.ueT - a.ueT || b.amt - a.amt);
    // lịch phân bổ: doanh thu sẽ ghi nhận từng tháng sau asOf
    const SC = new Map(); for (const r of live) for (const e of r.sch) { if (e.ym <= asOf) continue; const g = SC.get(e.ym) || SC.set(e.ym, { ym: e.ym, t: 0, nt: 0, n: 0 }).get(e.ym); g.t += e.t; g.nt += e.nt; g.n++; }
    const sched = [...SC.values()].sort((a, b) => a.ym.localeCompare(b.ym)).map(x => ({ ...x, t: r2(x.t), nt: r2(x.nt) })), lim12 = ymAdd(asOf, 12);
    const short = r2(sched.filter(x => x.ym <= lim12).reduce((a, x) => a + x.t, 0)), shortN = r2(sched.filter(x => x.ym <= lim12).reduce((a, x) => a + x.nt, 0));
    // xu hướng số dư 12 tháng gần nhất (tính lại theo từng mốc)
    const trend = []; if (o.trend !== false) { const L = lines(asOf).rows; for (let i = 11; i >= 0; i--) { const m = ymAdd(asOf, -i); let t = 0, nt = 0, n = 0;
        for (const r of L) { if (r.ym_pay > m) continue; let a = 0, b = 0; for (const e of r.sch) if (e.ym > m) { a += e.t; b += e.nt; } if (a > 0.004) { t += a; nt += b; n++; } }
        trend.push({ ym: m, t: r2(t), nt: r2(nt), n, erp: erpBal(C.revAcc, m) }); } }
    const T = { asOf, n: pre.length, nLive: live.length, amt: r2(pre.reduce((a, r) => a + r.total, 0)), ueT: r2(live.reduce((a, r) => a + r.ueT, 0)), ueN: r2(live.reduce((a, r) => a + r.ueN, 0)), short, shortN,
      long: r2(live.reduce((a, r) => a + r.ueT, 0) - short), longN: r2(live.reduce((a, r) => a + r.ueN, 0) - shortN), off: live.filter(r => r.off).length, unk: unk.length, erp: erpBal(C.revAcc, asOf),
      newM: r2(pre.filter(r => r.ym_pay === asOf).reduce((a, r) => a + r.total, 0)), recM: r2(rows.reduce((a, r) => a + r.sch.filter(e => e.ym === asOf).reduce((x, e) => x + e.t, 0), 0)) };
    // gói cước có trong dữ liệu thu cước (đến mốc): trong danh mục → tính; ngoài danh mục → không tính
    const PKM = new Map(prices().map(p => [nk(p.code), p.code])), PK = { has: k => PKM.has(k) }, dp = new Map(); let nProd = 0, nAll = 0;
    for (const x of all(`SELECT coalesce(nullif(trim(product),''),'') pr, service sv, count(*) n, sum(total) a FROM inv_line WHERE ym_pay<=? GROUP BY 1,2`, asOf)) { nAll += x.n; if (x.pr) nProd += x.n;
      const key = x.pr || x.sv || '', src = x.pr ? 'Gói cước' : 'Service', k = src + '|' + nk(key), g = dp.get(k) || dp.set(k, { code: PKM.get(nk(key)) || key, src, n: 0, amt: 0, inList: PK.has(nk(key)) }).get(k); g.n += x.n; g.amt = r2(g.amt + (+x.a || 0)); }
    const dataPk = [...dp.values()].sort((a, b) => b.inList - a.inList || b.n - a.n).slice(0, 500);
    const months = all(`SELECT DISTINCT ym_pay m FROM inv_line WHERE ym_pay<>'' UNION SELECT ym FROM months`).map(x => x.m).filter(Boolean).sort();
    return { byStaff, dataPk, nProd, nAll, months, asOf, T, rows: o.all ? rows.filter(r => r.n >= 2 || r.left > 0) : live, pkg: [...pk.values()].map(g => ({ ...g, amt: r2(g.amt), ueT: r2(g.ueT), ueN: r2(g.ueN) })).sort((a, b) => b.ueT - a.ueT || a.code.localeCompare(b.code)), sched, trend, unk: unk.slice(0, 3000), nUnk: unk.length, prices: prices(), cfg: C };
  }
  function setOv(k, o) { if (!o || (!s(o.product) && !(+o.months > 0) && !s(o.start) && !o.excl && !s(o.note))) { run(`DELETE FROM ue_ov WHERE k=?`, k); return { ok: 1 }; }
    run(`INSERT OR REPLACE INTO ue_ov(k, product, months, start, excl, note, at) VALUES(?,?,?,?,?,?, datetime('now','localtime'))`, k, s(o.product), +o.months > 0 ? Math.round(+o.months) : null, s(o.start), o.excl ? 1 : 0, s(o.note)); return { ok: 1 }; }
  function setCfg(c) { const cur = cfg(), v = { method: c.method === 'month' ? 'month' : 'day30', start: c.start === 'bill' ? 'bill' : 'pay', tol: Math.min(1, Math.max(0, +c.tol || cur.tol)), guess: !!c.guess, revAcc: s(c.revAcc) || '3387', chain: c.chain === undefined ? cur.chain !== false : !!c.chain }; put('ue_cfg', v); return v; }
  const RULE = c => (c.chain !== false ? 'Account có nhiều hóa đơn: hóa đơn sau nối tiếp khi hóa đơn trước hết thời hạn (gia hạn). ' : 'Account có nhiều hóa đơn: mỗi hóa đơn tính riêng từ ngày của nó (chạy song song). ') + (c.method === 'month' ? 'Theo tháng: số tháng = số tiền ÷ đơn giá gói; tháng bắt đầu (' + (c.start === 'bill' ? 'kỳ cước' : 'tháng nộp tiền') + ') ghi nhận 1 tháng doanh thu, các tháng sau mỗi tháng 1 phần'
    : 'Theo ngày hóa đơn, 1 tháng = 30 ngày (30/360): số ngày dịch vụ = (số tiền ÷ đơn giá gói) × 30, bắt đầu từ ngày hóa đơn; doanh thu tháng = tổng tiền × số ngày dịch vụ trong tháng ÷ tổng số ngày (tháng đủ = 30 ngày, ngày 31 không tính thêm)');
  // kỳ: tháng 'YYYY-MM' · quý 'YYYY-Qn' · năm 'YYYY'
  const PER = (ym, g) => g === 'q' ? ym.slice(0, 4) + '-Q' + Math.ceil(+ym.slice(5, 7) / 3) : g === 'y' ? ym.slice(0, 4) : ym;
  const PLBL = (k, g) => g === 'q' ? k.slice(5) + '/' + k.slice(0, 4) : g === 'y' ? 'Năm ' + k : k.slice(5) + '/' + k.slice(0, 4);
  // theo hóa đơn / account: đã thực hiện đến mốc + doanh thu chưa thực hiện theo từng kỳ sau mốc (cho kiểm toán)
  function invRows(rows, asOf, g) { return rows.filter(x => x.left > 0).map(x => { const m = {}; for (const e of x.sch) if (e.ym > asOf) { const k = PER(e.ym, g); m[k] = r2((m[k] || 0) + e.t); } const ks = Object.keys(m).sort();
      return { after: x.after || '', dup: !!x.dup, k: x.k, acc: x.acc, cust: x.cust, invoice: x.invoice, date: x.pay_date, code: x.code, price: x.price, staff: x.staff, total: x.total, startD: x.startD || x.start, endD: x.endD || x.end, recT: x.recT, ueT: x.ueT, ueN: x.ueN, m, next: ks[0] || '', last: ks.at(-1) || '' }; })
      .sort((a, b) => String(a.acc).localeCompare(b.acc) || String(a.date).localeCompare(b.date)); }
  function accounts(rows, asOf, g = 'm') { const A = new Map(); for (const r of invRows(rows, asOf, g)) { const x = A.get(r.acc) || A.set(r.acc, { acc: r.acc, cust: r.cust, items: [], inv: [], dates: [], codes: new Set(), total: 0, recT: 0, ueT: 0, ueN: 0, m: {} }).get(r.acc);
      x.items.push({ invoice: r.invoice, date: r.date, code: r.code, total: r.total, startD: r.startD, endD: r.endD, recT: r.recT, ueT: r.ueT, after: r.after, dup: r.dup }); x.inv.push(r.invoice); x.dates.push(r.date); x.codes.add(r.code); x.total += r.total; x.recT += r.recT; x.ueT += r.ueT; x.ueN += r.ueN; for (const [k, v] of Object.entries(r.m)) x.m[k] = r2((x.m[k] || 0) + v); }
    return [...A.values()].map(x => { const fut = Object.keys(x.m).sort(); return { ...x, codes: [...x.codes].join(', '), nInv: x.inv.length, inv: x.inv.join(', '), dates: x.dates.sort().join(', '), total: r2(x.total), recT: r2(x.recT), ueT: r2(x.ueT), ueN: r2(x.ueN), next: fut[0] || '', last: fut.at(-1) || '', nFut: fut.length }; }).sort((a, b) => b.ueT - a.ueT); }
  function audit(asOf, o = {}) { const g = ['q', 'y'].includes(o.gran) ? o.gran : 'm', r = report(asOf, { all: true, trend: false }), rows = r.rows;
    const inv = invRows(rows, r.asOf, g), A = accounts(rows, r.asOf, g), cols = [...new Set(inv.flatMap(x => Object.keys(x.m)))].sort();
    // tổng hợp theo kỳ (mọi kỳ): đã / một phần / chưa thực hiện tại mốc
    const P = new Map(); for (const x of rows) for (const e of x.sch) { const k = PER(e.ym, g), p = P.get(k) || P.set(k, { k, t: 0, nt: 0, tDone: 0, acc: new Set(), inv: new Set(), m1: e.ym, m2: e.ym }).get(k); p.t += e.t; p.nt += e.nt; if (e.ym <= r.asOf) p.tDone += e.t; p.acc.add(x.acc); p.inv.add(x.k); { const it = p.it || (p.it = new Map()), q = it.get(x.k) || it.set(x.k, { k: x.k, invoice: x.invoice, acc: x.acc, cust: x.cust, date: x.pay_date, code: x.code, total: x.total, t: 0 }).get(x.k); q.t += e.t; } if (e.ym < p.m1) p.m1 = e.ym; if (e.ym > p.m2) p.m2 = e.ym; }
    const byPeriod = [...P.values()].sort((a, b) => a.k.localeCompare(b.k)).map(p => ({ k: p.k, lbl: PLBL(p.k, g), t: r2(p.t), nt: r2(p.nt), done: r2(p.tDone), todo: r2(p.t - p.tDone), nAcc: p.acc.size, nInv: p.inv.size, items: [...(p.it || new Map()).values()].map(q => ({ ...q, t: r2(q.t) })).sort((a, b) => String(a.invoice).localeCompare(String(b.invoice))), st: p.tDone >= p.t - 0.004 ? 'done' : p.tDone > 0.004 ? 'part' : 'todo' }));
    // nghi trùng: cùng account + ngày + số tiền (≥ 2 HĐ) · cùng số HĐ nhiều dòng
    const DG = new Map(); for (const x of rows) { for (const [kind, key] of [['dup', x.acc + '|' + s(x.pay_date).slice(0, 10) + '|' + x.total], ['inv', x.k]]) { if (kind === 'dup' ? !x.dup : !x.sameInv) continue;
        const k = kind + '|' + key, d = DG.get(k) || DG.set(k, { kind, acc: x.acc, cust: x.cust, date: x.pay_date, total: x.total, items: [] }).get(k);
        d.items.push({ k: x.k, invoice: x.invoice, code: x.code, staff: x.staff, total: x.total, date: x.pay_date, startD: x.startD || x.start, endD: x.endD || x.end, recT: x.recT, ueT: x.ueT, after: x.after || '' }); } }
    const dups = [...DG.values()].map(d => ({ ...d, n: d.items.length, sum: r2(d.items.reduce((a, i) => a + i.total, 0)), extra: r2(d.items.slice(1).reduce((a, i) => a + i.total, 0)), ueT: r2(d.items.reduce((a, i) => a + i.ueT, 0)) }))
      .sort((a, b) => b.extra - a.extra || String(a.acc).localeCompare(b.acc));
    return { dups, asOf: r.asOf, gran: g, cols, colLbl: cols.map(k => PLBL(k, g) + (g !== 'm' && k === PER(r.asOf, g) ? ' (còn lại)' : '')), cfg: r.cfg, rule: RULE(r.cfg), T: r.T, inv, accounts: A, byPeriod, byMonth: g === 'm' ? byPeriod : undefined }; }
  // sổ Excel cho kiểm toán (kỳ: tháng / quý / năm)
  function book(asOf, gran) { const r = report(asOf, { all: true }), T = r.T, dmy = d => s(d).slice(0, 10).split('-').reverse().join('/'), C = r.cfg, day = C.method !== 'month', U = day ? 'ngày' : 'tháng';
    const lbl = m => m.slice(5) + '/' + m.slice(0, 4), rows = r.rows, au = audit(r.asOf, { gran }), G = au.gran, GN = { m: 'tháng', q: 'quý', y: 'năm' }[G], CL = au.colLbl, sum = f => r2(f.reduce((a, b) => a + b, 0));
    const sfx = G === 'm' ? 'thang' : G === 'q' ? 'quy' : 'nam';
    // hóa đơn × kỳ: thông tin hóa đơn → đã thực hiện → các kỳ chưa thực hiện
    const hd = [['DOANH THU CHƯA THỰC HIỆN THEO HÓA ĐƠN – tại cuối ' + lbl(r.asOf) + ' (gồm thuế) – các kỳ chưa thực hiện theo ' + GN], [],
      ['Account', 'Khách hàng', 'Số hóa đơn', 'Ngày hóa đơn', 'Mã gói', 'Đơn giá / tháng', 'Số tiền hóa đơn', 'Từ ngày', 'Đến ngày', 'Payment staff', 'Đã thực hiện đến ' + lbl(r.asOf), 'Chưa thực hiện', ...CL]];
    for (const x of au.inv) hd.push([x.acc, x.cust, x.invoice, dmy(x.date), x.code, x.price, x.total, day ? dmy(x.startD) : x.startD, day ? dmy(x.endD) : x.endD, x.staff, x.recT, x.ueT, ...au.cols.map(k => x.m[k] ?? '')]);
    hd.push(['Cộng ' + au.inv.length + ' hóa đơn', '', '', '', '', '', sum(au.inv.map(x => x.total)), '', '', '', sum(au.inv.map(x => x.recT)), sum(au.inv.map(x => x.ueT)), ...au.cols.map(k => sum(au.inv.map(x => x.m[k] || 0)))]);
    const am = [['DOANH THU CHƯA THỰC HIỆN THEO ACCOUNT – tại cuối ' + lbl(r.asOf) + ' (gồm thuế) – các kỳ chưa thực hiện theo ' + GN], [],
      ['Account', 'Khách hàng', 'Số HĐ', 'Hóa đơn (số HĐ, ngày, gói, số tiền)', 'Ngày hóa đơn', 'Mã gói', 'Số tiền hóa đơn', 'Đã thực hiện đến ' + lbl(r.asOf), 'Chưa thực hiện', 'Ghi nhận tiếp từ', 'Đến hết', ...CL]];
    for (const a of au.accounts) am.push([a.acc, a.cust, a.nInv, a.items.map(i => i.invoice + ' (' + dmy(i.date) + ', ' + i.code + ', ' + i.total + ')').join('; '), a.dates.split(', ').map(dmy).join(', '), a.codes, a.total, a.recT, a.ueT, a.next ? PLBL(a.next, G) : '', a.last ? PLBL(a.last, G) : '', ...au.cols.map(k => a.m[k] ?? '')]);
    am.push(['Cộng ' + au.accounts.length + ' account', '', sum(au.accounts.map(a => a.nInv)), '', '', '', sum(au.accounts.map(a => a.total)), sum(au.accounts.map(a => a.recT)), sum(au.accounts.map(a => a.ueT)), '', '', ...au.cols.map(k => sum(au.accounts.map(a => a.m[k] || 0)))]);
    return [['Tong hop', [['DOANH THU CHƯA THỰC HIỆN – THU CƯỚC TRẢ TRƯỚC'], ['Tại cuối tháng', r.asOf], [], ['Chỉ tiêu', 'Tổng tiền (gồm thuế)', 'Chưa thuế'],
        ['Doanh thu chưa thực hiện cuối kỳ', T.ueT, T.ueN], ['  – Ghi nhận trong 12 tháng tới (ngắn hạn)', T.short, T.shortN], ['  – Ghi nhận sau 12 tháng (dài hạn)', T.long, T.longN],
        ['Số hóa đơn còn số dư', T.nLive], ['Số account còn số dư', au.accounts.length], ['Số dư TK ' + C.revAcc + ' trên sổ', T.erp ?? 'không có'], ['Chênh lệch (bảng tính − sổ)', T.erp == null ? '' : r2(T.ueN - T.erp)], [],
        ['Phương pháp', RULE(C)], ['Phạm vi', 'Chỉ dòng thu cước có mã gói (cột Service / gói cước) nằm trong bảng giá gói trả trước']]],
      ['HD x ' + sfx, hd], ['Account x ' + sfx, am],
      ['Tong hop theo ' + sfx, au.byPeriod.map(x => ({ ['Kỳ (' + GN + ')']: x.lbl, ['Trạng thái tại ' + lbl(r.asOf)]: x.st === 'done' ? 'Đã thực hiện' : x.st === 'part' ? 'Một phần' : 'Chưa thực hiện', 'Doanh thu ghi nhận (gồm thuế)': x.t, 'Đã thực hiện': x.done, 'Chưa thực hiện': x.todo, 'Chưa thuế': x.nt, 'Số account': x.nAcc, 'Số hóa đơn': x.nInv, 'Các số hóa đơn': x.items.map(i => i.invoice).join(', ').slice(0, 32000) }))],
      ['Chi tiet theo ' + sfx, au.byPeriod.flatMap(x => x.items.map(i => ({ ['Kỳ (' + GN + ')']: x.lbl, 'Trạng thái': x.st === 'done' ? 'Đã thực hiện' : x.st === 'part' ? 'Một phần' : 'Chưa thực hiện', 'Số hóa đơn': i.invoice, Account: i.acc, 'Khách hàng': i.cust, 'Ngày hóa đơn': dmy(i.date), 'Mã gói': i.code, 'Số tiền hóa đơn': i.total, ['Doanh thu ghi nhận trong kỳ']: i.t })))],
      ['Nghi trung', au.dups.flatMap(d => d.items.map((i, j) => ({ 'Loại': d.kind === 'dup' ? 'Cùng account, ngày, số tiền' : 'Cùng số HĐ nhiều dòng', Account: d.acc, 'Khách hàng': d.cust, 'Ngày hóa đơn': dmy(i.date), 'Số hóa đơn': i.invoice, 'Mã gói': i.code, 'Payment staff': i.staff, 'Số tiền': i.total, 'Thứ tự trong nhóm': (j + 1) + '/' + d.n, 'Số tiền có thể trùng (nhóm)': j === 0 ? d.extra : '', 'Từ': dmy(i.startD), 'Đến': dmy(i.endD), 'Nối tiếp sau HĐ': i.after, 'Đã thực hiện': i.recT, 'Chưa thực hiện': i.ueT })))],
      ['Chi tiet', rows.map(x => ({ Account: x.acc, 'Khách hàng': x.cust, 'Số hóa đơn': x.invoice, 'Ngày hóa đơn': dmy(x.pay_date), 'Mã gói': x.code, 'Số tiền hóa đơn': x.total, ['Đã thực hiện đến ' + lbl(r.asOf)]: x.recT, 'Chưa thực hiện': x.ueT, 'Kỳ cước': x.ym_bill, Service: x.service, 'Payment staff': x.staff, 'Collection code': x.collection, 'Nối tiếp sau HĐ': x.after || '', 'Nghi trùng (cùng account, ngày, số tiền)': x.dup ? 'Có' : '', 'Nhận diện gói': x.how, 'Đơn giá / tháng': x.price, 'Số tháng': x.n,
        ['Tổng số ' + U]: x.D, 'Từ': day ? dmy(x.startD) : x.start, 'Đến': day ? dmy(x.endD) : x.end, 'Tổng tiền': x.total, 'Chưa thuế': x.notax, ...(day ? { 'Doanh thu / ngày': x.dT } : { 'Phân bổ / tháng': x.mT }),
        ['Đã thực hiện (' + U + ')']: x.done, 'Đã thực hiện (tiền)': x.recT, ['Chưa thực hiện (' + U + ')']: x.left, 'Chưa thực hiện (gồm thuế)': x.ueT, 'Chưa thực hiện (chưa thuế)': x.ueN,
        ['Trạng thái tại ' + r.asOf]: x.left === 0 ? 'Đã thực hiện hết' : x.done === 0 ? 'Chưa bắt đầu' : 'Đang phân bổ',
        'Cách tính': day ? `${x.total} ÷ ${x.price} = ${x.n} tháng = ${x.D} ngày từ ${dmy(x.startD)} đến ${dmy(x.endD)}; đến hết ${lbl(r.asOf)} đã ${x.done} ngày × ${x.total}/${x.D} = ${x.recT}; còn ${x.left} ngày = ${x.ueT}` : `${x.total} ÷ ${x.price} = ${x.n} tháng; ${x.start}→${x.end}; đến ${r.asOf} đã ${x.done} tháng; còn ${x.left} tháng`,
        'Lệch giá gói': x.off ? 'x' : '', 'Điều chỉnh tay': x.ov ? 'x' : '' }))],
      ['Theo goi', r.pkg.map(g => ({ 'Mã gói': g.code, 'Đơn giá': g.price, 'Số GD trả trước': g.n, 'Tổng thu': g.amt, 'Tổng số tháng': g.months, 'GD còn số dư': g.nLive, 'Chưa thực hiện (gồm thuế)': g.ueT, 'Chưa thực hiện (chưa thuế)': g.ueN }))],
      ['Theo NV thu', r.byStaff.map(g => ({ 'Payment staff': g.staff, 'Số GD trả trước': g.n, 'Tổng thu': g.amt, 'GD còn số dư': g.nLive, 'Chưa thực hiện (gồm thuế)': g.ueT, 'Chưa thực hiện (chưa thuế)': g.ueN }))],
      ['Lich phan bo', r.sched.map(x => ({ 'Tháng ghi nhận': lbl(x.ym), 'Doanh thu (gồm thuế)': x.t, 'Doanh thu (chưa thuế)': x.nt, 'Số HĐ': x.n }))],
      ['Xu huong', r.trend.map(x => ({ 'Cuối tháng': lbl(x.ym), 'Chưa thực hiện (gồm thuế)': x.t, 'Chưa thực hiện (chưa thuế)': x.nt, 'Số HĐ': x.n, ['Số dư sổ ' + C.revAcc]: x.erp ?? '' }))],
      ...(r.unk.length ? [['Chua xac dinh goi', r.unk.map(x => ({ 'Ngày nộp': dmy(x.pay_date), Account: x.acc, 'Khách hàng': x.cust, 'Số hóa đơn': x.invoice, Service: x.service, 'Tổng tiền': x.total, 'Gói có thể': x.cand.join(', ') }))]] : [])]; }
  return { audit, report, book, prices, priceUse, setPrices, importPrices, setOv, cfg, setCfg };
}
module.exports = { make, ymAdd, ymDiff };
