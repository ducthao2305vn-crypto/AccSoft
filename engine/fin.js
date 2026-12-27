'use strict';
// Bảng cân đối số phát sinh + Báo cáo tài chính (B01, B02, B03-DN theo Thông tư 99/2025/TT-BTC, rút gọn) dựng từ dữ liệu hạch toán.
// Không có số dư đầu kỳ thì số đầu kỳ = 0 (chỉ cộng các bút toán trước kỳ đã nạp, kể cả số dư đầu kỳ nhập từ file mẫu – TK giả 'OB').
const L1 = { '111': 'Tiền mặt', '112': 'Tiền gửi ngân hàng', '113': 'Tiền đang chuyển', '121': 'Chứng khoán kinh doanh', '128': 'Đầu tư nắm giữ đến ngày đáo hạn',
  '131': 'Phải thu của khách hàng', '133': 'Thuế GTGT được khấu trừ', '136': 'Phải thu nội bộ', '138': 'Phải thu khác', '141': 'Tạm ứng', '151': 'Hàng mua đang đi đường',
  '152': 'Nguyên liệu, vật liệu', '153': 'Công cụ, dụng cụ', '154': 'Chi phí SXKD dở dang', '155': 'Thành phẩm', '156': 'Hàng hoá', '157': 'Hàng gửi đi bán', '158': 'Hàng hoá kho bảo thuế',
  '211': 'TSCĐ hữu hình', '212': 'TSCĐ thuê tài chính', '213': 'TSCĐ vô hình', '214': 'Hao mòn TSCĐ', '217': 'Bất động sản đầu tư', '221': 'Đầu tư vào công ty con', '222': 'Đầu tư vào công ty liên doanh, liên kết',
  '228': 'Đầu tư khác', '229': 'Dự phòng tổn thất tài sản', '241': 'Xây dựng cơ bản dở dang', '242': 'Chi phí trả trước', '243': 'Tài sản thuế thu nhập hoãn lại', '244': 'Cầm cố, thế chấp, ký quỹ, ký cược',
  '331': 'Phải trả cho người bán', '333': 'Thuế và các khoản phải nộp Nhà nước', '334': 'Phải trả người lao động', '335': 'Chi phí phải trả', '336': 'Phải trả nội bộ', '337': 'Thanh toán theo tiến độ HĐXD',
  '338': 'Phải trả, phải nộp khác', '341': 'Vay và nợ thuê tài chính', '343': 'Trái phiếu phát hành', '344': 'Nhận ký quỹ, ký cược', '347': 'Thuế TNDN hoãn lại phải trả', '352': 'Dự phòng phải trả',
  '353': 'Quỹ khen thưởng, phúc lợi', '356': 'Quỹ phát triển khoa học công nghệ', '411': 'Vốn đầu tư của chủ sở hữu', '412': 'Chênh lệch đánh giá lại tài sản', '413': 'Chênh lệch tỷ giá hối đoái',
  '414': 'Quỹ đầu tư phát triển', '418': 'Các quỹ thuộc vốn chủ sở hữu', '419': 'Cổ phiếu quỹ', '421': 'Lợi nhuận sau thuế chưa phân phối', '441': 'Nguồn vốn đầu tư XDCB',
  '511': 'Doanh thu bán hàng và cung cấp dịch vụ', '515': 'Doanh thu hoạt động tài chính', '521': 'Các khoản giảm trừ doanh thu', '611': 'Mua hàng', '621': 'Chi phí nguyên liệu, vật liệu trực tiếp',
  '622': 'Chi phí nhân công trực tiếp', '623': 'Chi phí sử dụng máy thi công', '627': 'Chi phí sản xuất chung', '631': 'Giá thành sản xuất', '632': 'Giá vốn hàng bán', '635': 'Chi phí tài chính',
  '641': 'Chi phí bán hàng', '642': 'Chi phí quản lý doanh nghiệp', '711': 'Thu nhập khác', '811': 'Chi phí khác', '821': 'Chi phí thuế TNDN', '911': 'Xác định kết quả kinh doanh', OB: 'Số dư đầu kỳ (đối ứng nhập từ file mẫu)' };

function make(all, okYm, INC, plRange, run) {
  const nameOf = (a, n) => { const k = a.slice(0, 3); return a.length <= 3 || a === 'OB' ? (L1[a] || n || a) : (n ? String(n).replace(/^[^_]*_/, '') : L1[k] || a); };

  // Đọc từ sổ số dư tổng hợp (fin_close / fin_mv / fin_pmv – xem db.rebuildFin): số đầu kỳ của mọi tháng có sẵn, không cộng lại lịch sử.
  // Báo cáo tài chính luôn dùng toàn bộ dữ liệu đã nạp (không phụ thuộc lựa chọn tháng "đưa vào phân tích") để số dư liên tục.
  const prevYm = m => { const y = +m.slice(0, 4), mo = +m.slice(5) - 1; return mo ? `${y}-${String(mo).padStart(2, '0')}` : `${y - 1}-12`; };
  const names = () => new Map(all(`SELECT acc, max(name) n FROM fin_mv GROUP BY acc`).map(r => [r.acc, r.n]));
  // Số dư cuối tháng `at` theo TK chi tiết (tháng không phát sinh: lấy tháng gần nhất trước đó)
  const closeAt = at => new Map(all(`SELECT c.acc, c.cb FROM fin_close c JOIN (SELECT acc, max(ym) ym FROM fin_close WHERE ym<=? GROUP BY acc) l ON l.acc=c.acc AND l.ym=c.ym`, at).map(r => [r.acc, r.cb]));
  function status() {
    const r = get1(`SELECT min(ym) a, max(ym) b, count(DISTINCT ym) n, (SELECT count(*) FROM fin_mv) mv FROM fin_close`);
    return { from: r.a, to: r.b, months: r.n, rows: r.mv, built: (get1(`SELECT v FROM settings WHERE k='fin_built'`) || {}).v || null };
  }
  const get1 = (q, ...a) => all(q, ...a)[0] || {};

  /* Bảng cân đối số phát sinh. level: 1 = TK cấp 1 (3 số), 0 = chi tiết */
  function trial(from, to, level = 1) {
    const f = okYm(from) || '0000-00', t = okYm(to) || '9999-12', K = a => !level || a === 'OB' ? a : a.slice(0, 3), N = names();
    const m = new Map(), get = a => m.get(K(a)) || m.set(K(a), { a: K(a), n: nameOf(K(a), N.get(a)), ob: 0, dr: 0, cr: 0 }).get(K(a));
    const open = f === '0000-00' ? new Map() : closeAt(prevYm(f));
    for (const [a, v] of open) get(a).ob += v;
    for (const r of all(`SELECT acc, sum(dr) dr, sum(cr) cr FROM fin_mv WHERE ym>=? AND ym<=? GROUP BY acc`, f, t)) { const o = get(r.acc); o.dr += r.dr; o.cr += r.cr; }
    const rows = [...m.values()].map(o => { const cb = o.ob + o.dr - o.cr; return { a: o.a, n: o.n, obDr: o.ob > 0 ? o.ob : 0, obCr: o.ob < 0 ? -o.ob : 0, dr: o.dr, cr: o.cr, cbDr: cb > 0 ? cb : 0, cbCr: cb < 0 ? -cb : 0, bal: cb }; })
      .filter(r => Math.abs(r.obDr) + Math.abs(r.obCr) + Math.abs(r.dr) + Math.abs(r.cr) > 0.004).sort((a, b) => a.a.localeCompare(b.a));
    const tot = rows.reduce((s, r) => { for (const k of ['obDr', 'obCr', 'dr', 'cr', 'cbDr', 'cbCr']) s[k] += r[k]; return s; }, { obDr: 0, obCr: 0, dr: 0, cr: 0, cbDr: 0, cbCr: 0 });
    const hasOpening = f !== '0000-00' && !!all(`SELECT 1 FROM fin_mv WHERE ym<? LIMIT 1`, f).length;
    return { from: f === '0000-00' ? null : f, to: t === '9999-12' ? null : t, level, rows, tot, hasOpening };
  }

  /* Số dư TK công nợ theo từng đối tượng tại cuối các tháng cần (để tách dư Nợ / dư Có lên B01) */
  const PS = ['131', '331', '138', '338', '141', '136', '336'];
  const pBal = (at, pres = PS) => all(`SELECT a3 a, p, sum(v) v FROM fin_pmv WHERE ym<=? AND a3 IN (${pres.map(() => '?').join(',')}) GROUP BY 1,2`, at, ...pres);
  function partnerSplits(ats) {
    const out = {};
    for (const at of ats) { if (!at) continue; const o = {}; for (const a of PS) o[a] = { dr: 0, cr: 0 };
      for (const r of pBal(at)) r.v > 0 ? o[r.a].dr += r.v : o[r.a].cr -= r.v; out[at] = o; }
    return out;
  }

  const DUAL = ['1311', '3311', '138812'], INV_ADV = ['1412']; /* nguyên tắc đơn vị: chỉ 1311, 3311, 138812 tách dư Nợ / dư Có theo đối tượng; TK khác số dư ròng theo TK chi tiết */ /* toàn bộ 1412 (tạm ứng vật tư, gồm 14121) là hàng tồn kho – thống nhất với Mẫu 04 / đối chiếu vật tư */
  let LTF = null; const setLt = fn => { LTF = fn; }; /* nguồn phần dài hạn công nợ (trang BCTC IFRS: phải trả người bán, nợ thuê, vay dài hạn) */
  // Số dư từng đối tượng của TK lưỡng tính đến cuối tháng `at` → {tk: {dr: tổng dư Nợ, cr: tổng dư Có}}
  const dsCache = new Map();
  function dualSplit(at) {
    const ver = (all(`SELECT max(id) m, (SELECT count(*) FROM imports) || ':' || ifnull((SELECT group_concat(k || '=' || v) FROM data_ver), '') n FROM entries`)[0] || {}), key = at + '|' + ver.m + '|' + ver.n; if (dsCache.has(key)) return dsCache.get(key); at = String(at);
    const d1 = at + '-31', o = {};
    for (const p of DUAL) { const hi = p.slice(0, -1) + String.fromCharCode(p.charCodeAt(p.length - 1) + 1), m = new Map();
      for (const r of all(`SELECT partner_debit p, sum(amount) v FROM entries WHERE acc_debit>=? AND acc_debit<? AND account_date<=? GROUP BY 1`, p, hi, d1)) m.set(r.p || '', (m.get(r.p || '') || 0) + r.v);
      for (const r of all(`SELECT partner_credit p, sum(amount) v FROM entries WHERE acc_credit>=? AND acc_credit<? AND account_date<=? GROUP BY 1`, p, hi, d1)) m.set(r.p || '', (m.get(r.p || '') || 0) - r.v);
      o[p] = { dr: 0, cr: 0 }; for (const v of m.values()) v > 0 ? o[p].dr += v : o[p].cr -= v; }
    if (dsCache.size > 60) dsCache.clear(); dsCache.set(key, o); return o;
  }
  /* B01-DN: Bảng cân đối kế toán tại cuối tháng `to` (và đầu kỳ = cuối tháng trước `from`) */
  function balanceSheet(from, to, opt = {}) {
    const tb = trial(from, to, 1), B = new Map(tb.rows.map(r => [r.a, r]));
    const t = okYm(to) || '9999-12', f0 = okYm(from);
    const prevYm = f0 ? (m => { const y = +m.slice(0, 4), mo = +m.slice(5) - 1; return mo ? `${y}-${String(mo).padStart(2, '0')}` : `${y - 1}-12`; })(f0) : null;
    const bal = (a, when) => { const r = B.get(a); if (!r) return 0; return when === 'ob' ? r.obDr - r.obCr : r.bal; };
    // Truy nguồn (opt.trace): mỗi bước cộng số ghi lại phần lấy từ TK chi tiết nào, đúng dấu trình bày → tổng các TK = số trên dòng B01
    let TR = null; const tr = (key, acc, name, v, tag) => { if (!TR || Math.abs(v) <= 0.004) return; const o = TR.get(key) || TR.set(key, { key, acc, name, tag: tag || '', v: 0 }).get(key); o.v += v; };
    const trDet = (r, v, tag) => tr(r.a + (tag ? '|' + tag : ''), r.a, r.n, v, tag);
    const sum = (accs, when, sign = 1) => { const v = sign * accs.reduce((s, a) => s + bal(a, when), 0);
      if (TR) for (const a of accs) { if (a === 'OB') { tr('OB', 'OB', 'Đối ứng số dư đầu kỳ (TK OB)', sign * bal('OB', when)); continue; } for (const r of det) if (r.a.startsWith(a)) trDet(r, sign * dbal(r, when)); }
      return v; };
    const quiet = f => { const T = TR; TR = null; try { return f(); } finally { TR = T; } };
    const pos = (accs, when) => { const v = quiet(() => sum(accs, when)); if (v > 0) { sum(accs, when); return v; } return 0; };
    // Nguyên tắc trình bày công nợ:
    //  - TK theo dõi lưỡng tính (DUAL: 1311, 3311, 138812) → tách dư Nợ / dư Có theo từng đối tượng của chính TK đó;
    //  - các TK công nợ khác → số dư ròng từng TK chi tiết (dư Nợ → tài sản, dư Có → nợ phải trả), không tách theo đối tượng;
    //  - 1412 (tạm ứng vật tư) là hàng tồn kho, không phải phải thu;
    //  - 229 tách theo TK chi tiết: 2293 dự phòng phải thu, 2294 dự phòng giảm giá HTK, 2291 / 2292 đầu tư; 133 / 333 dư Nợ – dư Có theo từng TK chi tiết;
    //  - 242 tách ngắn hạn / dài hạn theo tên TK (Short-term / ngắn hạn → mã 150); 347 và phần dài hạn công nợ → nợ dài hạn.
    const tb0 = trial(from, to, 0), det = tb0.rows.filter(r => r.a !== 'OB');
    const isX = a => DUAL.some(d => a.startsWith(d)) || INV_ADV.some(d => a.startsWith(d));
    const dbal = (r, w) => w === 'ob' ? r.obDr - r.obCr : r.bal;
    const G = (pres, side, sign = 1) => w => det.filter(r => pres.some(p => r.a.startsWith(p)) && !isX(r.a)).reduce((s, r) => { const v = dbal(r, w), x = side === 'dr' ? Math.max(0, v) : Math.max(0, -v); trDet(r, sign * x, side === 'dr' ? 'dư Nợ' : 'dư Có'); return s + sign * x; }, 0);
    const ds = { cb: dualSplit(t), ob: prevYm ? dualSplit(prevYm) : null };
    const D = (pres, side) => w => { const o = ds[w === 'ob' ? 'ob' : 'cb']; if (!o) return 0; return pres.reduce((s, p) => { const v = o[p][side]; tr(p + '|D' + side, p, `TK ${p} – tổng ${side === 'dr' ? 'dư Nợ' : 'dư Có'} của các đối tượng (TK lưỡng tính)`, v, ''); return s + v; }, 0); };
    const invAdv = w => det.filter(r => INV_ADV.some(d => r.a.startsWith(d))).reduce((s, r) => { const v = dbal(r, w); trDet(r, v); return s + v; }, 0);
    const P4 = (pres, w) => det.filter(r => pres.some(p => r.a.startsWith(p))).reduce((s, r) => { const v = dbal(r, w); trDet(r, v); return s + v; }, 0); // cộng TK chi tiết theo tiền tố
    const has229 = det.some(r => /^229[1-4]/.test(r.a)), prov = (k, w) => has229 ? P4(['229' + k], w) : (k === '3' ? sum(['229'], w) : 0);
    const isST = r => /short[\s-]*term|ngắn hạn/i.test(r.n || ''), prep = (st, w) => det.filter(r => r.a.startsWith('242') && isST(r) === st).reduce((s, r) => { const v = dbal(r, w); trDet(r, v); return s + v; }, 0);
    const ltPart = w => { if (!LTF) return { pay: 0, lease: 0, bor: 0 }; const ym = w === 'ob' ? prevYm : t; if (!ym) return { pay: 0, lease: 0, bor: 0 }; try { return LTF(ym) || { pay: 0, lease: 0, bor: 0 }; } catch { return { pay: 0, lease: 0, bor: 0 }; } };
    const LTc = { cb: null, ob: null }, LTN = { pay: 'phải trả người bán', lease: 'nợ thuê', bor: 'vay' }, lt = (k, w, sign = 1) => { const key = w === 'ob' ? 'ob' : 'cb'; if (!LTc[key]) LTc[key] = ltPart(w); const v = sign * (+LTc[key][k] || 0); tr('LT|' + k, '(IFRS)', `Phần dài hạn ${LTN[k]} – phân loại ở trang BCTC IFRS`, v, sign < 0 ? 'chuyển sang nợ dài hạn' : 'dài hạn'); return v; };
    // P&L chưa kết chuyển (TK loại 5–9 còn số dư) → LNST chưa phân phối
    const pl = w => -['5', '6', '7', '8', '9'].reduce((s, c) => s + tb.rows.filter(r => r.a[0] === c).reduce((x, r) => { const v = w === 'ob' ? r.obDr - r.obCr : r.bal; tr('PL|' + r.a, r.a, (r.n || r.a) + ' (chưa kết chuyển)', -v); return x + v; }, 0), 0);
    const L = [ // [mã số, chỉ tiêu, hàm(w) → số, cấp]
      ['A', 'A. TÀI SẢN NGẮN HẠN', null, 0, ['110', '120', '130', '140', '150']],
      ['110', 'I. Tiền và các khoản tương đương tiền', w => sum(['111', '112', '113'], w), 1],
      ['120', 'II. Đầu tư tài chính ngắn hạn', w => sum(['121', '128'], w) + prov('1', w), 1],
      ['130', 'III. Các khoản phải thu ngắn hạn', null, 1, ['131', '132', '133b', '136', '138']],
      ['131', '1. Phải thu ngắn hạn của khách hàng', w => D(['1311'], 'dr')(w) + G(['131'], 'dr')(w), 2], ['132', '2. Trả trước cho người bán ngắn hạn', w => D(['3311'], 'dr')(w) + G(['331'], 'dr')(w), 2],
      ['133b', '3. Phải thu nội bộ ngắn hạn', G(['136', '336'], 'dr'), 2], ['136', '6. Phải thu ngắn hạn khác (138, 141, 244, 338 dư Nợ; 138812 dư Nợ theo đối tượng)', w => D(['138812'], 'dr')(w) + G(['138', '141', '338', '244'], 'dr')(w), 2],
      ['138', '7. Dự phòng phải thu ngắn hạn khó đòi (*) – 2293', w => prov('3', w), 2],
      ['140', 'IV. Hàng tồn kho', null, 1, ['141b', '149']],
      ['141b', '1. Hàng tồn kho (gồm 1412 tạm ứng vật tư)', w => sum(['151', '152', '153', '154', '155', '156', '157', '158'], w) + invAdv(w), 2],
      ['149', '2. Dự phòng giảm giá hàng tồn kho (*) – 2294', w => prov('4', w), 2],
      ['150', 'V. Tài sản ngắn hạn khác', null, 1, ['151b', '152b', '153b']],
      ['151b', '1. Chi phí trả trước ngắn hạn (242 – TK Short-term / ngắn hạn)', w => prep(true, w), 2],
      ['152b', '2. Thuế GTGT được khấu trừ', w => pos(['133'], w), 2], ['153b', '3. Thuế và các khoản phải thu Nhà nước (333 dư Nợ theo TK chi tiết)', G(['333'], 'dr'), 2],
      ['B', 'B. TÀI SẢN DÀI HẠN', null, 0, ['220', '240', '250', '260']],
      ['220', 'II. Tài sản cố định', null, 1, ['221', '227', '229b']],
      ['221', '1. TSCĐ hữu hình – nguyên giá', w => sum(['211', '212'], w), 2], ['227', '3. TSCĐ vô hình – nguyên giá', w => sum(['213'], w), 2],
      ['229b', '   Giá trị hao mòn luỹ kế (*)', w => sum(['214'], w), 2],
      ['240', 'IV. Tài sản dở dang dài hạn (XDCB dở dang)', w => sum(['241'], w), 1],
      ['250', 'V. Đầu tư tài chính dài hạn', w => sum(['221', '222', '228'], w) + prov('2', w), 1],
      ['260', 'VI. Tài sản dài hạn khác (chi phí trả trước dài hạn, thuế hoãn lại)', w => prep(false, w) + sum(['243'], w), 1],
      ['270', 'TỔNG CỘNG TÀI SẢN (270 = 100 + 200)', null, 0, ['A', 'B']],
      ['C', 'C. NỢ PHẢI TRẢ', null, 0, ['310', '330']],
      ['310', 'I. Nợ ngắn hạn', null, 1, ['311', '312', '313', '314', '315', '316', '319', '320', '322']],
      ['311', '1. Phải trả người bán ngắn hạn', w => D(['3311'], 'cr')(w) + G(['331'], 'cr')(w) + lt('pay', w, -1), 2], ['312', '2. Người mua trả tiền trước ngắn hạn', w => D(['1311'], 'cr')(w) + G(['131'], 'cr')(w), 2],
      ['313', '3. Thuế và các khoản phải nộp Nhà nước (333 dư Có theo TK chi tiết)', G(['333'], 'cr'), 2], ['314', '4. Phải trả người lao động', w => sum(['334'], w, -1), 2],
      ['315', '5. Chi phí phải trả ngắn hạn', w => sum(['335'], w, -1), 2], ['316', '6. Phải trả nội bộ ngắn hạn', G(['136', '336'], 'cr'), 2],
      ['319', '9. Phải trả ngắn hạn khác (338, 344, 138/141 dư Có; 138812 dư Có theo đối tượng)', w => D(['138812'], 'cr')(w) + G(['338', '138', '141', '244'], 'cr')(w) + sum(['344'], w, -1) + lt('lease', w, -1), 2],
      ['320', '10. Vay và nợ thuê tài chính ngắn hạn', w => sum(['341', '343'], w, -1) + lt('bor', w, -1), 2], ['322', '12. Quỹ khen thưởng, phúc lợi, dự phòng phải trả', w => sum(['352', '353', '356'], w, -1), 2],
      ['330', 'II. Nợ dài hạn', null, 1, ['331b', '337b', '338b', '341b']],
      ['331b', '1. Phải trả người bán dài hạn (theo phân loại dài hạn ở trang BCTC IFRS)', w => lt('pay', w), 2], ['337b', '7. Phải trả dài hạn khác (nợ thuê dài hạn)', w => lt('lease', w), 2],
      ['338b', '8. Vay và nợ thuê tài chính dài hạn', w => lt('bor', w), 2], ['341b', '11. Thuế thu nhập hoãn lại phải trả (347)', w => sum(['347'], w, -1), 2],
      ['D', 'D. VỐN CHỦ SỞ HỮU', null, 0, ['410']],
      ['410', 'I. Vốn chủ sở hữu', null, 1, ['411', '416', '418', '421', '421b', 'OB']],
      ['411', '1. Vốn góp của chủ sở hữu', w => sum(['411', '419'], w, -1), 2], ['416', '7. Chênh lệch tỷ giá, đánh giá lại tài sản', w => sum(['412', '413'], w, -1), 2],
      ['418', '8. Quỹ đầu tư phát triển và quỹ khác', w => sum(['414', '418', '441'], w, -1), 2],
      ['421', '11a. LNST chưa phân phối (TK 421)', w => sum(['421'], w, -1), 2], ['421b', '11b. Kết quả kỳ chưa kết chuyển (TK loại 5–9 còn số dư)', pl, 2],
      ['OB', '   Đối ứng số dư đầu kỳ nhập từ file mẫu (TK OB)', w => sum(['OB'], w, -1), 2],
      ['440', 'TỔNG CỘNG NGUỒN VỐN (440 = 300 + 400)', null, 0, ['C', 'D']],
    ];
    const val = new Map(), out = [];
    const calc = (code, w) => { const k = code + w; if (val.has(k)) return val.get(k); const l = L.find(x => x[0] === code); const v = l[2] ? l[2](w) : l[4].reduce((s, c) => s + calc(c, w), 0); val.set(k, v); return v; };
    for (const l of L) out.push({ code: l[0], name: l[1], lvl: l[3], cb: calc(l[0], 'cb'), ob: calc(l[0], 'ob'), kids: l[4] || null });
    // tài khoản chưa được đưa vào chỉ tiêu nào → để kiểm tra
    const used = new Set(['111', '112', '113', '121', '128', '131', '331', '136', '336', '138', '338', '141', '244', '229', '151', '152', '153', '154', '155', '156', '157', '158', '133', '333', '211', '212', '213', '214', '241', '221', '222', '228', '242', '243', '334', '335', '344', '341', '343', '352', '353', '356', '347', '411', '419', '412', '413', '414', '418', '441', '421', 'OB']);
    const unmapped = tb.rows.filter(r => !used.has(r.a) && !'56789'.includes(r.a[0]) && Math.abs(r.bal) > 0.004).map(r => ({ a: r.a, n: r.n, bal: r.bal }));
    let trace = null;
    if (opt.trace) { trace = {}; const mv = new Map(det.map(r => [r.a, r]));
      for (const l of L) { if (!l[2]) continue; const by = new Map();
        for (const w of ['ob', 'cb']) { TR = new Map(); let v; try { v = l[2](w); } finally { const T = TR; TR = null; for (const o of T.values()) { const x = by.get(o.key) || by.set(o.key, { key: o.key, acc: o.acc, name: o.name, tag: o.tag, ob: 0, cb: 0 }).get(o.key); x[w] += o.v; }
            const got = [...T.values()].reduce((s2, o) => s2 + o.v, 0); if (Math.abs(got - v) > 0.01) { const x = by.get('~') || by.set('~', { key: '~', acc: '', name: 'Phần chưa truy được về TK', tag: '', ob: 0, cb: 0 }).get('~'); x[w] += v - got; } } }
        const rows = [...by.values()].map(x => { const m = mv.get(x.acc); return { ...x, d: x.cb - x.ob, dr: m && !x.key.includes('|D') ? m.dr : null, cr: m && !x.key.includes('|D') ? m.cr : null }; })
          .filter(x => Math.abs(x.ob) > 0.004 || Math.abs(x.cb) > 0.004).sort((a2, b2) => String(a2.acc).localeCompare(String(b2.acc)) || a2.key.localeCompare(b2.key));
        trace[l[0]] = rows; } }
    const A = calc('270', 'cb'), N = calc('440', 'cb');
    return { to: tb.to, from: tb.from, lines: out, diff: A - N, diffOb: calc('270', 'ob') - calc('440', 'ob'), unmapped, hasOpening: tb.hasOpening, trace };
  }

  /* B02-DN: Báo cáo kết quả hoạt động kinh doanh (kỳ này và kỳ trước cùng độ dài) */
  function income(from, to, cmpFrom, cmpTo) {
    const c = plRange(from, to), p = cmpFrom ? plRange(cmpFrom, cmpTo) : null;
    const L = [['01', '1. Doanh thu bán hàng và cung cấp dịch vụ', 'rev'], ['02', '2. Các khoản giảm trừ doanh thu', 'ded'], ['10', '3. Doanh thu thuần (10 = 01 − 02)', 'net'],
      ['11', '4. Giá vốn hàng bán (gồm 621, 622, 623, 627, 632)', 'cogs'], ['20', '5. Lợi nhuận gộp (20 = 10 − 11)', 'gp'], ['21', '6. Doanh thu hoạt động tài chính', 'finInc'],
      ['22', '7. Chi phí tài chính', 'finExp'], ['25', '8. Chi phí bán hàng', 'sell'], ['26', '9. Chi phí quản lý doanh nghiệp', 'admin'],
      ['30', '10. Lợi nhuận thuần từ HĐKD (30 = 20 + 21 − 22 − 25 − 26)', 'op'], ['31', '11. Thu nhập khác', 'othInc'], ['32', '12. Chi phí khác', 'othExp'],
      ['40', '13. Lợi nhuận khác (40 = 31 − 32)', 'other'], ['50', '14. Tổng lợi nhuận kế toán trước thuế (50 = 30 + 40)', 'pbt'], ['51', '15. Chi phí thuế TNDN', 'tax'],
      ['60', '16. Lợi nhuận sau thuế TNDN (60 = 50 − 51)', 'pat']];
    return { from, to, cmpFrom, cmpTo, lines: L.map(([code, name, k]) => ({ code, name, k, cur: c[k] || 0, prev: p ? p[k] || 0 : null, bold: ['10', '20', '30', '50', '60'].includes(code) })) };
  }
  /* B03-DN: Báo cáo lưu chuyển tiền tệ (TT99/2025) – trực tiếp và gián tiếp.
     Tiền = TK 111, 112, 113. Mỗi bút toán thu/chi tiền được phân loại theo TK đối ứng; chuyển tiền nội bộ giữa các TK tiền bị loại. */
  const CASH = a => /^11[123]/.test(a || '');
  const IN = [['31', /^411/], ['33', /^34[13]/], ['24', /^128|^1288/], ['26', /^22[128]/], ['22', /^711.*|^211|^213|^217/], ['27', /^515/], ['01', /^511|^131|^3331|^3387|^512/], ['61', /^413/], ['06', /./]];
  const OUT = [['21', /^21[1-7]|^241/], ['23', /^128/], ['25', /^22[128]/], ['32', /^411|^419/], ['34', /^341|^343/], ['36', /^421|^3388.*DIV/i], ['03', /^334/], ['04', /^635|^3351/], ['05', /^3334|^821/],
    ['02', /^331|^15[1-8]|^611|^62[1-7]|^632|^64[12]|^133|^242|^335/], ['61', /^413/], ['07', /./]];
  const cls = (a, T) => T.find(([, rx]) => rx.test(a))[0];
  // Mã dòng tiền nhân viên chọn trên ERP (cột Cashflow, vd "0102_Cash paid to suppliers") → mã chỉ tiêu B03: 01xx → 0x, 02xx → 2x, 03xx → 3x; 04 = chuyển tiền nội bộ
  const VALID = new Set(['01', '02', '03', '04', '05', '06', '07', '21', '22', '23', '24', '25', '26', '27', '31', '32', '33', '34', '35', '36', '61']);
  const ERP = cf => { const m = /^0([1-4])(\d{2})/.exec(String(cf || '')); if (!m) return null; if (m[1] === '4') return 'TR'; const n = String(+m[2]); const c = m[1] === '1' ? '0' + n : m[1] + n; return VALID.has(c) ? c : null; };
  const autoCode = (dr, cr) => CASH(dr) ? cls(cr, IN) : cls(dr, OUT);
  const baseCode = (dr, cr, cf) => { const e = ERP(cf); return e && e !== 'TR' ? e : autoCode(dr, cr); };
  const CFN = { '01': 'Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác', '02': 'Tiền chi trả cho người cung cấp hàng hóa và dịch vụ', '03': 'Tiền chi trả cho người lao động', '04': 'Tiền lãi vay đã trả',
    '05': 'Thuế TNDN đã nộp', '06': 'Tiền thu khác từ hoạt động kinh doanh', '07': 'Tiền chi khác cho hoạt động kinh doanh', '21': 'Tiền chi mua sắm, xây dựng TSCĐ và tài sản dài hạn khác',
    '22': 'Tiền thu thanh lý, nhượng bán TSCĐ và tài sản dài hạn khác', '23': 'Tiền chi cho vay, mua công cụ nợ của đơn vị khác', '24': 'Tiền thu hồi cho vay, bán lại công cụ nợ', '25': 'Tiền chi đầu tư góp vốn vào đơn vị khác',
    '26': 'Tiền thu hồi đầu tư góp vốn vào đơn vị khác', '27': 'Tiền thu lãi cho vay, cổ tức và lợi nhuận được chia', '31': 'Tiền thu từ phát hành cổ phiếu, nhận vốn góp', '32': 'Tiền trả lại vốn góp, mua lại cổ phiếu',
    '33': 'Tiền thu từ đi vay', '34': 'Tiền trả nợ gốc vay', '35': 'Tiền trả nợ gốc thuê tài chính', '36': 'Cổ tức, lợi nhuận đã trả cho chủ sở hữu', '61': 'Ảnh hưởng của thay đổi tỷ giá' };
  const sigOf = r => 'c:' + [r.doc, r.d, r.dr, r.cr, Math.round((+(r.aa ?? r.a) || 0) * 100), r.bp || '', r.bpCr || ''].join('|');
  const CASHW = `((acc_debit>='111' AND acc_debit<'114') OR (acc_credit>='111' AND acc_credit<'114'))`;
  const rngP = (from, to) => [okYm(from) || '0000-00', okYm(to) || '9999-12'];
  const adjRows = (from, to) => { try { return all(`SELECT * FROM cf_adj WHERE ym>=? AND ym<=?`, ...rngP(from, to)); } catch { return []; } };
  // ===== Quy tắc dòng tiền (dùng lại cho mọi kỳ, kể cả dữ liệu nạp sau) =====
  // Điều kiện (để trống = mọi giá trị): dir Thu/Chi · ctr tiền tố TK đối ứng · bp đối tượng · tc tiền tố khoản mục · kw từ khoá diễn giải · erp mã NV chọn ('-' = chưa chọn / chọn chuyển nội bộ)
  const CR = require('./cfrule'), rulesOn = () => CR.load(all), ruleOf = rules => { const m = CR.matcher(rules); return r => m({ ...r, erp: ERP(r.cf) }); };
  // Gợi ý thông minh: TK đối ứng + truy nguồn công nợ của đối tượng (chi trả 331 cho nhà cung cấp chủ yếu bán TSCĐ / XDCB → mã 21)
  let PROF = null, PROFK = '';
  const profile = () => { const k = (all(`SELECT count(*) || ':' || ifnull(max(id),0) k FROM entries`)[0] || {}).k; if (PROF && PROFK === k) return PROF; const m = new Map();
    for (const r of all(`SELECT partner_credit p, sum(CASE WHEN acc_debit LIKE '211%' OR acc_debit LIKE '213%' OR acc_debit LIKE '217%' OR acc_debit LIKE '241%' THEN amount ELSE 0 END) cap, sum(amount) tot
        FROM entries WHERE acc_credit LIKE '331%' AND ifnull(partner_credit,'')<>'' AND NOT ((acc_debit>='111' AND acc_debit<'114') OR acc_debit LIKE '331%') GROUP BY 1`)) if (r.tot > 0.005) m.set(r.p, { cap: r.cap / r.tot, tot: r.tot });
    // khách hàng 131: phần công nợ phát sinh trên chứng từ thanh lý TSCĐ (chứng từ có Có 211 / 213 / 217 hoặc Nợ 811) và phần ghi Có 711
    const disp = new Set(all(`SELECT DISTINCT document_no d FROM entries WHERE (acc_credit LIKE '211%' OR acc_credit LIKE '213%' OR acc_credit LIKE '217%' OR acc_debit LIKE '811%') AND document_no IS NOT NULL`).map(x => x.d)), c = new Map();
    for (const r of all(`SELECT partner_debit p, document_no d, acc_credit cr, amount a FROM entries WHERE acc_debit LIKE '131%' AND ifnull(partner_debit,'')<>'' AND NOT ((acc_credit>='111' AND acc_credit<'114') OR acc_credit LIKE '131%')`)) {
      const o = c.get(r.p) || c.set(r.p, { tot: 0, disp: 0, o711: 0 }).get(r.p); o.tot += r.a; if (disp.has(r.d)) o.disp += r.a; if (String(r.cr).startsWith('711')) o.o711 += r.a; }
    for (const [p, o] of c) if (o.tot > 0.005) m.set('C|' + p, { disp: o.disp / o.tot, o711: o.o711 / o.tot });
    PROF = m; PROFK = k; return m; };
  // ===== Cấu hình gợi ý dòng tiền (settings 'cf_cfg') =====
  const KW_DEF = [{ ctr: '138, 1288, 244', dir: 'Chi', words: 'cho vay, lend, loan', code: '23', lab: 'cho vay' }, { ctr: '138, 1288', dir: 'Thu', words: 'lãi, interest', code: '27', lab: 'thu lãi' },
    { ctr: '138, 1288', dir: 'Thu', words: 'vay, loan', code: '24', lab: 'thu hồi cho vay' }, { ctr: '338, 335', dir: 'Chi', words: 'cổ tức, lợi nhuận được chia, chia lợi nhuận, dividend', code: '36', lab: 'trả cổ tức / lợi nhuận' },
    { ctr: '338, 335', dir: 'Chi', words: 'lãi vay, lãi, interest', code: '04', lab: 'trả lãi vay' }, { ctr: '338', dir: 'Chi', words: 'vay, loan', code: '34', lab: 'trả nợ gốc vay' },
    { ctr: '338', dir: 'Thu', words: 'đi vay, nhận tiền vay, vay, loan, borrow', code: '33', lab: 'đi vay' }].map(x => ({ ...x, on: true }));
  const CFG_DEF = { capVen: 80, capMix: 20, dispC: 80, dispMix: 20, o711: 80, capUsers: [], kwOn: true, kw: KW_DEF };
  const cfCfg = () => { let o = {}; try { o = JSON.parse((all(`SELECT v FROM settings WHERE k='cf_cfg'`)[0] || {}).v || '{}') || {}; } catch { }
    const c = { ...CFG_DEF, ...o }; c.kw = Array.isArray(o.kw) && o.kw.length ? o.kw : KW_DEF; c.capUsers = Array.isArray(c.capUsers) ? c.capUsers : []; return c; };
  const pc = (v, d) => { v = +v; return isFinite(v) && v >= 0 && v <= 100 ? v : d; };
  function cfCfgSet(o) { const c = { capVen: pc(o.capVen, 80), capMix: pc(o.capMix, 20), dispC: pc(o.dispC, 80), dispMix: pc(o.dispMix, 20), o711: pc(o.o711, 80), kwOn: o.kwOn !== false,
      capUsers: [...new Set([].concat(o.capUsers || []).map(x => String(x || '').trim()).filter(Boolean))],
      kw: [].concat(o.kw || []).map(x => ({ ctr: String(x.ctr || '').trim(), dir: x.dir === 'Thu' ? 'Thu' : 'Chi', words: String(x.words || '').trim(), code: VALID.has(String(x.code)) ? String(x.code) : '', lab: String(x.lab || '').trim(), on: x.on !== false })).filter(x => x.ctr && x.words && x.code) };
    if (c.capMix > c.capVen) c.capMix = c.capVen; if (c.dispMix > c.dispC) c.dispMix = c.dispC;
    run(`INSERT OR REPLACE INTO settings(k, v) VALUES('cf_cfg', ?)`, JSON.stringify(c)); return cfCfg(); }
  const cfCfgReset = () => { run(`DELETE FROM settings WHERE k='cf_cfg'`); return cfCfg(); };
  const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const kwCompile = c => !c.kwOn ? [] : c.kw.filter(x => x.on !== false).map(x => [new RegExp('^(' + x.ctr.split(/[,;\s]+/).filter(Boolean).map(esc).join('|') + ')'), x.dir, new RegExp('(' + x.words.split(/[,;]+/).map(w => w.trim()).filter(Boolean).map(esc).join('|') + ')', 'i'), x.code, x.lab || x.code]);
  // người nhập phụ trách mua sắm TSCĐ / XDCB: so khớp đúng mã người dùng hoặc phần trước dấu "_" (không phân biệt hoa thường)
  const uKey = u => String(u || '').trim().toLowerCase(), uShort = u => uKey(u).split('_')[0];
  const capUserOf = c => { const S = new Set(c.capUsers.map(uKey)), S2 = new Set(c.capUsers.map(uShort)); return u => !c.capUsers.length || S.has(uKey(u)) || S2.has(uShort(u)); };
  // Người nhập có bút toán thu/chi tiền (gợi ý chọn trong cấu hình)
  const cashUsers = () => all(`SELECT created_by u, count(*) n, sum(CASE WHEN acc_debit LIKE '211%' OR acc_debit LIKE '213%' OR acc_debit LIKE '241%' OR cashflow LIKE '0201%' THEN 1 ELSE 0 END) cap FROM entries WHERE ${CASHW} AND ifnull(created_by,'')<>'' GROUP BY 1 ORDER BY cap DESC, n DESC LIMIT 300`);
  const smart = (r, P, C) => { const auto = autoCode(r.dr, r.cr), cfg = C.cfg, isCap = C.isCap(r.u), pay331 = !CASH(r.dr) && String(r.dr).startsWith('331');
    if (pay331 && r.bp && P.has(r.bp)) { const x = P.get(r.bp), p = Math.round(x.cap * 100);
      if (p >= cfg.capVen) return isCap ? { code: '21', byBp: true, why: `Nhà cung cấp có ${p}% công nợ 331 từ mua TSCĐ / XDCB (211, 213, 241)` }
        : { code: auto, mix: true, byBp: true, why: `Nhà cung cấp có ${p}% công nợ từ TSCĐ / XDCB nhưng người nhập ${short(r.u)} không phụ trách mua TSCĐ – xem lại` };
      if (p >= cfg.capMix && isCap) return { code: auto, why: `Nhà cung cấp hỗn hợp: ${p}% công nợ từ TSCĐ / XDCB – cần xem từng khoản`, mix: true, byBp: true }; }
    // nhân viên không phụ trách TSCĐ chọn mã 21 cho khoản không ghi thẳng TK tài sản → nghi ngờ
    if (!isCap && ERP(r.cf) === '21' && auto !== '21') return { code: auto, why: `Người nhập ${short(r.u)} không phụ trách mua TSCĐ / XDCB – mã 21 cần xem lại; theo TK đối ứng ${CASH(r.dr) ? r.cr : r.dr}` };
    if (CASH(r.dr) && String(r.cr).startsWith('131') && r.bpCr && P.has('C|' + r.bpCr)) { const x = P.get('C|' + r.bpCr), d = Math.round(x.disp * 100), o7 = Math.round(x.o711 * 100);
      if (d >= cfg.dispC) return { code: '22', byBp: true, why: `Khách hàng có ${d}% công nợ 131 từ chứng từ thanh lý TSCĐ (Có 211 / 213 hoặc Nợ 811)` };
      if (d >= cfg.dispMix || o7 >= cfg.o711) return { code: auto, mix: true, byBp: true, why: d >= cfg.dispMix ? `Khách hàng hỗn hợp: ${d}% công nợ từ thanh lý TSCĐ – cần xem từng khoản` : `Công nợ 131 có ${o7}% ghi Có 711 (thu nhập khác) – có thể là thu thanh lý TSCĐ (mã 22)` }; }
    { const dir = CASH(r.dr) ? 'Thu' : 'Chi', acc = CASH(r.dr) ? r.cr : r.dr;
      for (const [ra, d, rk, code, lab] of C.kw) { if (d !== dir || !ra.test(String(acc))) continue; const m = rk.exec(String(r.ds || '')); if (m) return { code, kw: m[0].toLowerCase(), why: `Diễn giải chứa “${m[0]}” → ${lab}` }; } }
    return { code: auto, why: `Theo TK đối ứng ${CASH(r.dr) ? r.cr : r.dr}` }; };
  const short = u => String(u || '').split('_')[0];
  // Bút toán thu/chi tiền: trước điều chỉnh (NV chọn, chưa chọn thì gợi ý), quy tắc, điều chỉnh từng dòng → sau điều chỉnh
  function cashLines(from, to) {
    const adj = new Map(adjRows(from, to).map(a => [a.sig, a])), rule = ruleOf(rulesOn()), P = profile(), cfg = cfCfg(), C = { cfg, isCap: capUserOf(cfg), kw: kwCompile(cfg) }, out = [];
    for (const r of all(`SELECT id, ym, account_date d, document_no doc, acc_debit dr, acc_credit cr, acc_debit_name drName, acc_credit_name crName, amount a, coalesce(amount_acc, amount) aa, partner_debit bp, partner_credit bpCr, description ds, created_by u, cashflow cf, type_of_cost t, department dep
        FROM entries WHERE ym>=? AND ym<=? AND ${CASHW} AND amount<>0 ORDER BY account_date, id`, ...rngP(from, to))) {
      if (CASH(r.dr) && CASH(r.cr)) continue; const inflow = CASH(r.dr), x = { ...r, dir: inflow ? 'Thu' : 'Chi', other: inflow ? r.cr : r.dr, bpo: inflow ? r.bpCr : r.bp };
      const sg = smart(r, P, C), e = ERP(r.cf), before = e && e !== 'TR' ? e : sg.code, sig = sigOf(r), ad = adj.get(sig), ru = ad ? null : rule(x);
      out.push({ ...x, sig, v: inflow ? r.a : -r.a, cash: inflow ? r.dr : r.cr, otherName: inflow ? r.crName : r.drName, erp: e, before, auto: sg.code, why: sg.why, mix: !!sg.mix, byBp: !!sg.byBp, kw: sg.kw || '',
        after: ad ? ad.code : ru ? ru.code : before, adj: !!ad, adjNote: ad ? ad.note : '', rule: ru ? ru.id : null, ruleNote: ru ? (ru.note || '') : '', diff: before !== sg.code, noCf: !r.cf || e === 'TR' || !e }); }
    return out;
  }
  function cfGroups(from, to, adjusted) { return cashLines(from, to).map(r => ({ d: r.dr, c: r.cr, code: adjusted ? r.after : r.before, v: r.a })); }
  // Danh sách bút toán thu/chi tiền (để xem, rà soát và điều chỉnh dòng tiền)
  function cfRows(from, to, code = '', which = 'after', limit = 30000) {
    const out = cashLines(from, to).filter(r => !code || (which === 'before' ? r.before : r.after) === code);
    return { total: out.length, rows: out.slice(0, limit), codes: CFN };
  }
  // Rà soát theo nhóm: các dòng chưa xử lý (chưa có điều chỉnh / quy tắc) mà mã NV chọn khác gợi ý, hoặc chưa chọn → gộp theo (Thu/Chi, TK đối ứng, mã NV chọn, gợi ý)
  function cfReview(from, to) {
    const L = cashLines(from, to), G = new Map(), U = new Map();
    for (const r of L) { const bad = r.erp && r.erp !== 'TR' && r.after !== r.erp;
      if (r.u && (bad || r.noCf)) { const o = U.get(r.u) || U.set(r.u, { u: r.u, wrong: 0, wrongV: 0, none: 0, noneV: 0, total: 0 }).get(r.u); if (bad) { o.wrong++; o.wrongV += r.a; } else { o.none++; o.noneV += r.a; } }
      if (r.u) { const o = U.get(r.u); if (o) o.total++; }
      if (r.adj || r.rule) continue; const pend = r.noCf || r.diff || r.mix; if (!pend) continue;
      const k = [r.dir, r.other, r.erp && r.erp !== 'TR' ? r.erp : '-', r.auto, r.mix ? 'mix' : '', r.byBp ? r.bpo || '' : '', r.kw].join('|');
      const g = G.get(k) || G.set(k, { key: k, dir: r.dir, ctr: r.other, ctrName: r.otherName, erp: r.erp && r.erp !== 'TR' ? r.erp : '-', erpRaw: new Map(), sug: r.auto, why: r.why, mix: r.mix, bp: r.byBp ? r.bpo || '' : '', kw: r.kw, n: 0, v: 0, bps: new Map(), users: new Map(), ds: [], sigs: [] }).get(k);
      g.n++; g.v += r.a; g.bps.set(r.bpo || '', (g.bps.get(r.bpo || '') || 0) + r.a); g.users.set(r.u || '', (g.users.get(r.u || '') || 0) + 1); if (r.cf) g.erpRaw.set(r.cf, (g.erpRaw.get(r.cf) || 0) + 1); if (g.ds.length < 5 && r.ds) g.ds.push(r.ds); }
    const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ k, v }));
    const SOFT = c => ['02', '06', '07'].includes(c), groups = [...G.values()].map(g => ({ ...g, soft: g.erp !== '-' && SOFT(g.erp) && SOFT(g.sug) && !g.mix, erpRaw: top(g.erpRaw, 3), bps: top(g.bps, 5), nbp: g.bps.size, users: top(g.users, 5) })).sort((a, b) => b.v - a.v);
    const ruleHits = new Map(); for (const r of L) if (r.rule) { const o = ruleHits.get(r.rule) || ruleHits.set(r.rule, { n: 0, v: 0 }).get(r.rule); o.n++; o.v += r.a; }
    return { groups, users: [...U.values()].filter(u => u.wrong || u.none).sort((a, b) => b.wrong - a.wrong || b.none - a.none), rules: cfRuleList().map(u => ({ ...u, hit: ruleHits.get(u.id) || { n: 0, v: 0 } })),
      tot: { lines: L.length, pend: groups.reduce((s, g) => s + g.n, 0), pendV: groups.reduce((s, g) => s + g.v, 0), byRule: L.filter(r => r.rule).length, byAdj: L.filter(r => r.adj).length }, codes: CFN };
  }
  // Tháng có bút toán khớp quy tắc → cần phân tích lại lỗi người nhập (CF_RULE / CF_WRONG)
  function ruleMonths(...us) { const L = us.filter(Boolean); if (!L.length) return []; const M = new Set();
    for (const r of all(`SELECT ym, acc_debit dr, acc_credit cr, cashflow cf, partner_debit bp, partner_credit bpCr, type_of_cost t, description ds FROM entries WHERE ${CASHW}`)) {
      if (M.has(r.ym) || CASH(r.dr) === CASH(r.cr)) continue; const rec = CASH(r.dr), x = { dir: rec ? 'Thu' : 'Chi', other: rec ? r.cr : r.dr, bpo: rec ? r.bpCr : r.bp, t: r.t, ds: r.ds, erp: ERP(r.cf) };
      if (L.some(u => CR.hit(u, x))) M.add(r.ym); }
    const ms = [...M]; for (const m of ms) run(`UPDATE months SET analyzed_ver=NULL WHERE ym=?`, m); return ms; }
  const ruleById = id => { try { return all(`SELECT * FROM cf_rule WHERE id=?`, +id)[0] || null; } catch { return null; } };
  const cfRuleList = () => { try { return all(`SELECT * FROM cf_rule ORDER BY id DESC`); } catch { return []; } };
  function cfRuleSet(u) { const code = String(u.code || ''); if (!VALID.has(code)) throw new Error('Mã dòng tiền không hợp lệ');
    const v = k => String(u[k] || '').trim(), f = { dir: ['Thu', 'Chi'].includes(v('dir')) ? v('dir') : '', ctr: v('ctr'), bp: v('bp'), tc: v('tc'), kw: v('kw'), erp: v('erp') };
    if (!f.ctr && !f.bp && !f.tc && !f.kw && !f.erp) throw new Error('Quy tắc cần ít nhất một điều kiện: TK đối ứng, đối tượng, khoản mục, từ khoá hoặc mã NV chọn');
    const old = u.id ? ruleById(u.id) : null;
    if (u.id) run(`UPDATE cf_rule SET dir=?, ctr=?, bp=?, tc=?, kw=?, erp=?, code=?, note=?, "on"=?, updated_at=datetime('now','localtime') WHERE id=?`, f.dir, f.ctr, f.bp, f.tc, f.kw, f.erp, code, v('note'), u.on === false || u.on === 0 ? 0 : 1, +u.id);
    else { const dup = all(`SELECT id FROM cf_rule WHERE ifnull(dir,'')=? AND ifnull(ctr,'')=? AND ifnull(bp,'')=? AND ifnull(tc,'')=? AND ifnull(kw,'')=? AND ifnull(erp,'')=?`, f.dir, f.ctr, f.bp, f.tc, f.kw, f.erp)[0];
      if (dup) run(`UPDATE cf_rule SET code=?, note=?, "on"=1, updated_at=datetime('now','localtime') WHERE id=?`, code, v('note'), dup.id);
      else run(`INSERT INTO cf_rule(dir, ctr, bp, tc, kw, erp, code, note) VALUES(?,?,?,?,?,?,?,?)`, f.dir, f.ctr, f.bp, f.tc, f.kw, f.erp, code, v('note')); }
    return { ok: 1, months: ruleMonths(old, f) }; }
  const cfRuleDel = id => { const u = ruleById(id), n = run(`DELETE FROM cf_rule WHERE id=?`, +id).changes; return { n, months: ruleMonths(u) }; };
  const cfRuleToggle = (id, on) => { const n = run(`UPDATE cf_rule SET "on"=? WHERE id=?`, on ? 1 : 0, +id).changes; return { n, months: ruleMonths(ruleById(id)) }; };
  function cfAdjSet(items, code, note = '') {
    if (!VALID.has(code)) throw new Error('Mã dòng tiền không hợp lệ'); let n = 0;
    const seen = new Set();
    for (const x of [].concat(items || [])) { if (!x.doc) continue; const sig = x.sig || sigOf(x); if (seen.has(sig)) continue; seen.add(sig);
      // các dòng giống hệt nhau (cùng chứng từ, ngày, TK, số tiền, đối tượng) được điều chỉnh cùng nhau
      const cnt = (all(`SELECT count(*) n FROM entries WHERE document_no=? AND account_date=? AND acc_debit=? AND acc_credit=? AND round(amount*100)=? AND ifnull(partner_debit,'')=? AND ifnull(partner_credit,'')=?`, x.doc, x.d, x.dr, x.cr, Math.round(+x.a * 100), x.bp || '', x.bpCr || '')[0] || {}).n || 1;
      x.a = +x.a * cnt;
      run(`INSERT OR REPLACE INTO cf_adj(sig, code, note, doc, d, ym, dr, cr, a, cf, bp, bpCr, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,datetime('now','localtime'))`, sig, code, note, x.doc, x.d, String(x.d || '').slice(0, 7), x.dr, x.cr, +x.a, x.cf || null, x.bp || null, x.bpCr || null); n++; }
    return { n };
  }
  const cfAdjRemove = sigs => { let n = 0; for (const s of [].concat(sigs || [])) n += run(`DELETE FROM cf_adj WHERE sig=?`, s).changes; return { n }; };
  const cfAdjList = () => { try { return all(`SELECT * FROM cf_adj ORDER BY updated_at DESC`).map(a => ({ ...a, before: baseCode(a.dr, a.cr, a.cf) })); } catch { return []; } };

  // Lập B03 (trực tiếp + gián tiếp) từ một tập nhóm bút toán tiền
  function cfBuild(from, to, groups) {
    const by = {}, detM = new Map();
    for (const g of groups) { const inflow = CASH(g.d), v = inflow ? g.v : -g.v, other = inflow ? g.c : g.d; by[g.code] = (by[g.code] || 0) + v;
      const k = g.code + '|' + (inflow ? 'Thu' : 'Chi') + '|' + String(other).slice(0, 3); const o = detM.get(k) || detM.set(k, { code: g.code, dir: inflow ? 'Thu' : 'Chi', a: String(other).slice(0, 3), n: L1[String(other).slice(0, 3)] || other, v: 0 }).get(k); o.v += v; }
    const g = c => by[c] || 0, tb = trial(from, to, 1), B = new Map(tb.rows.map(r => [r.a, r]));
    const ob = accs => accs.reduce((s, a) => s + (B.get(a) ? B.get(a).obDr - B.get(a).obCr : 0), 0), cb = accs => accs.reduce((s, a) => s + (B.get(a) ? B.get(a).bal : 0), 0);
    const cash0 = ob(['111', '112', '113']), cash1 = cb(['111', '112', '113']);
    const s = (...cs) => cs.reduce((x, c) => x + g(c), 0);
    const op = s('01', '02', '03', '04', '05', '06', '07'), inv = s('21', '22', '23', '24', '25', '26', '27'), fin = s('31', '32', '33', '34', '35', '36');
    const sec = (code, name, v, bold, accs) => ({ code, name, v, bold: !!bold, accs });
    const tail = [sec('50', 'Lưu chuyển tiền thuần trong kỳ (50 = 20 + 30 + 40)', op + inv + fin, 1), sec('60', 'Tiền và tương đương tiền đầu kỳ', cash0, 1, ['111', '112', '113']),
      sec('61', 'Ảnh hưởng của thay đổi tỷ giá hối đoái quy đổi ngoại tệ', g('61')), sec('70', 'Tiền và tương đương tiền cuối kỳ (70 = 50 + 60 + 61)', op + inv + fin + cash0 + g('61'), 1, ['111', '112', '113'])];
    const L = (c, i) => sec(c, `${i}. ${CFN[c]}`, g(c));
    const invFin = [sec('', 'II. Lưu chuyển tiền từ hoạt động đầu tư', null, 1), ...['21', '22', '23', '24', '25', '26', '27'].map((c, i) => L(c, i + 1)), sec('30', 'Lưu chuyển tiền thuần từ hoạt động đầu tư', inv, 1),
      sec('', 'III. Lưu chuyển tiền từ hoạt động tài chính', null, 1), ...['31', '32', '33', '34', '35', '36'].map((c, i) => L(c, i + 1)), sec('40', 'Lưu chuyển tiền thuần từ hoạt động tài chính', fin, 1)];
    const direct = [sec('', 'I. Lưu chuyển tiền từ hoạt động kinh doanh', null, 1), ...['01', '02', '03', '04', '05', '06', '07'].map((c, i) => L(c, i + 1)),
      sec('20', 'Lưu chuyển tiền thuần từ hoạt động kinh doanh', op, 1), ...invFin, ...tail];
    // Gián tiếp (bút toán kép): tiền thuần HĐKD = −Σ biến động (Nợ − Có) của TK không phải tiền, loại phần thu/chi tiền đã xếp vào đầu tư / tài chính (theo mã dòng tiền)
    const NOP = c => /^(2[1-7]|3[1-6]|61)$/.test(c);
    const key = (a, o) => { a = String(a || ''); if (a.startsWith('421') && String(o || '').startsWith('911')) return 'PL'; if (a.startsWith('3334')) return '3334'; if (a.startsWith('2147')) return '214';
      return /^[5-9]/.test(a) && !a.startsWith('821') ? 'PL' : a.slice(0, 3); };
    const full = {}, nop = {}, add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
    for (const x of groups) { if (CASH(x.d)) { const k = key(x.c, x.d); add(full, k, -x.v); if (NOP(x.code)) add(nop, k, -x.v); } else { const k = key(x.d, x.c); add(full, k, x.v); if (NOP(x.code)) add(nop, k, x.v); } }
    for (const r of all(`SELECT acc_debit d, acc_credit c, sum(amount) v FROM entries WHERE ym>=? AND ym<=? AND NOT ${CASHW} GROUP BY 1,2`, ...rngP(from, to))) { add(full, key(r.d, r.c), r.v); add(full, key(r.c, r.d), -r.v); }
    const op_ = k => -((full[k] || 0) - (nop[k] || 0)), used = new Set();
    const T = (...ks) => { let v = 0; for (const k of Object.keys(full)) if (!used.has(k) && ks.some(p => k === p || (p.length < k.length && k.startsWith(p)))) { v += op_(k); used.add(k); } return v; };
    const pbt = -(full.PL || 0), l05 = nop.PL || 0; used.add('PL');
    const A02 = ['214'], A03 = ['229', '352'], A04 = ['413'], A15 = ['821', '3334'], A09 = ['131', '133', '136', '138', '141', '244'], A10 = ['151', '152', '153', '154', '155', '156', '157', '158', '1412'], A12 = ['242'], A13 = ['121'],
      A11 = ['331', '333', '334', '335', '336', '337', '338', '344', '347', '353', '356'];
    const l02 = T(...A02), l03 = T(...A03), l04 = T(...A04), l15 = T(...A15), l10 = T(...A10), l09 = T(...A09), l12 = T(...A12), l13 = T(...A13), l11 = T(...A11);
    const other = Object.keys(full).filter(k => !used.has(k)).map(k => ({ a: k, n: L1[k] || k, v: op_(k) })).filter(x => Math.abs(x.v) > 0.004).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    const l07 = other.reduce((x, o) => x + o.v, 0), l08 = pbt + l02 + l03 + l04 + l05 + l07, opI = l08 + l09 + l10 + l11 + l12 + l13 + l15;
    const indirect = [sec('', 'I. Lưu chuyển tiền từ hoạt động kinh doanh', null, 1), sec('01', '1. Lợi nhuận trước thuế', pbt, 0, ['5', '6', '7', '8']), sec('', '2. Điều chỉnh cho các khoản', null),
      sec('02', '- Khấu hao TSCĐ và BĐSĐT (TK 214)', l02, 0, A02), sec('03', '- Các khoản dự phòng (TK 229, 352)', l03, 0, A03),
      sec('04', '- Lãi, lỗ chênh lệch tỷ giá do đánh giá lại các khoản mục tiền tệ có gốc ngoại tệ (TK 413)', l04, 0, A04),
      sec('05', '- Lãi, lỗ từ hoạt động đầu tư (thu lãi, cổ tức, thanh lý TSCĐ đã xếp vào mục II)', l05, 0, ['515', '711', '811']), sec('06', '- Chi phí lãi vay', 0),
      sec('07', '- Các khoản điều chỉnh khác (biến động phi tiền tệ TK khác – xem bảng đối chiếu)', l07, 0, other.map(o => o.a)),
      sec('08', '3. Lợi nhuận từ HĐKD trước thay đổi vốn lưu động', l08, 1),
      sec('09', '- Tăng, giảm các khoản phải thu (131, 133, 136, 138, 141, 244)', l09, 0, A09), sec('10', '- Tăng, giảm hàng tồn kho (151–158, 1412)', l10, 0, A10),
      sec('11', '- Tăng, giảm các khoản phải trả (331, 333, 334, 335, 336, 338… không kể thuế TNDN)', l11, 0, A11), sec('12', '- Tăng, giảm chi phí trả trước (242)', l12, 0, A12),
      sec('13', '- Tăng, giảm chứng khoán kinh doanh (121)', l13, 0, A13), sec('14', '- Tiền lãi vay đã trả', 0), sec('15', '- Thuế thu nhập doanh nghiệp đã nộp (821, 3334)', l15, 0, A15),
      sec('16', '- Tiền thu khác từ hoạt động kinh doanh', 0), sec('17', '- Tiền chi khác cho hoạt động kinh doanh', 0),
      sec('20', 'Lưu chuyển tiền thuần từ hoạt động kinh doanh', opI, 1), ...invFin, ...tail];
    return { direct, indirect, indCheck: opI - op, indOther: other, check: op + inv + fin + cash0 + g('61') - cash1, cash0, cash1,
      detail: [...detM.values()].filter(d => Math.abs(d.v) > 0.004).sort((a, b) => a.code.localeCompare(b.code) || Math.abs(b.v) - Math.abs(a.v)), hasOpening: tb.hasOpening, from: tb.from, to: tb.to };
  }
  function cashFlow(from, to) {
    const CL = cashLines(from, to), G = k => CL.map(r => ({ d: r.dr, c: r.cr, code: r[k], v: r.a })), A = cfBuild(from, to, G('after')), Bf = cfBuild(from, to, G('before')), adj = CL.filter(r => r.after !== r.before).map(r => ({ a: r.a }));
    const pend = CL.filter(r => !r.adj && !r.rule && (r.noCf || r.diff || r.mix));
    const noCf = (all(`SELECT count(*) n, sum(amount) v FROM entries WHERE ym>=? AND ym<=? AND ${CASHW} AND (cashflow IS NULL OR cashflow='' OR cashflow LIKE '04%') AND NOT (acc_debit>='111' AND acc_debit<'114' AND acc_credit>='111' AND acc_credit<'114')`, ...rngP(from, to))[0] || {});
    const pbtB02 = (plRange(from, to) || {}).pbt || 0;
    return { ...A, directBefore: Bf.direct, indirectBefore: Bf.indirect, detailBefore: Bf.detail, adjN: adj.length, adjV: adj.reduce((s, a) => s + Math.abs(a.a), 0), byRule: CL.filter(r => r.rule && r.after !== r.before).length, pendN: pend.length, pendV: pend.reduce((s, r) => s + r.a, 0), noCf, pbtB02, codes: CFN };
  }
  /* Truy nguồn số liệu: TK chi tiết (đầu kỳ, phát sinh, cuối kỳ) và các bút toán trong kỳ của nhóm TK (tiền tố) */
  function drill(spec = {}) {
    const pres = [].concat(spec.accs || []).map(String).filter(Boolean), [f, t] = rngP(spec.from, spec.to); if (!pres.length) return { accounts: [], rows: [], total: 0 };
    const M = a => pres.some(p => String(a || '').startsWith(p)), tb = trial(spec.from, spec.to, 0);
    const accounts = spec.bp != null ? [] : tb.rows.filter(r => M(r.a)).map(r => ({ a: r.a, n: r.n, ob: r.obDr - r.obCr, dr: r.dr, cr: r.cr, cb: r.bal }));
    const like = c => '(' + pres.map(p => `${c} LIKE '${p.replace(/'/g, '')}%'`).join(' OR ') + ')';
    const rows = all(`SELECT id, ym, account_date d, document_no doc, acc_debit dr, acc_credit cr, acc_debit_name drName, acc_credit_name crName, amount a, coalesce(amount_acc, amount) aa, partner_debit bp, partner_credit bpCr, description ds, created_by u, type_of_cost t, department dep, cashflow cf
      FROM entries WHERE ym>=? AND ym<=? AND (${like('acc_debit')} OR ${like('acc_credit')})${spec.bp != null ? ` AND (ifnull(partner_debit,'')=? OR ifnull(partner_credit,'')=?)` : ''}${(spec.tc || []).length ? ` AND (${spec.tc.map(() => `type_of_cost LIKE ? ESCAPE '\\'`).join(' OR ')})` : ''}${(spec.tr || []).length ? ` AND type_of_revenue IN (${spec.tr.map(() => '?').join(',')})` : ''}${spec.pl ? ` AND acc_debit NOT LIKE '911%' AND acc_credit NOT LIKE '911%'` : ''} ORDER BY account_date, id LIMIT 50001`, f, t, ...(spec.bp != null ? [String(spec.bp), String(spec.bp)] : []), ...(spec.tc || []).map(c => String(c).replace(/[\\%_]/g, m => '\\' + m) + '\\_%'), ...(spec.tr || []))
      .map(r => { const md = M(r.dr) && (spec.bp == null || (r.bp || '') === spec.bp), mc = M(r.cr) && (spec.bp == null || (r.bpCr || '') === spec.bp); if (!md && !mc) return null; return { ...r, side: md && mc ? 'Nợ & Có' : md ? 'Nợ' : 'Có', v: (md ? r.a : 0) - (mc ? r.a : 0), acc: md ? r.dr : r.cr, accName: md ? r.drName : r.crName, ctr: md ? r.cr : r.dr, ctrName: md ? r.crName : r.drName, bpS: md ? r.bp : r.bpCr }; }).filter(Boolean);
    return { accounts, rows: rows.slice(0, 50000), total: rows.length, truncated: rows.length > 50000 };
  }
  /* B09-DN: Thuyết minh báo cáo tài chính – phần số liệu chi tiết lập tự động; phần chính sách là văn bản người dùng sửa */
  function partnerTop(pres, at, n = 10, credit = false, raw) {
    const m = new Map();
    for (const r of raw) if (pres.includes(r.a) && r.ym <= at) m.set(r.p, (m.get(r.p) || 0) + r.s * r.v);
    const list = [...m].map(([p, v]) => ({ p, v: credit ? -v : v })).filter(x => x.v > 0.005).sort((a, b) => b.v - a.v);
    const tot = list.reduce((s, x) => s + x.v, 0), top = list.slice(0, n);
    return { rows: top.map(x => ({ p: x.p, v: x.v })), other: tot - top.reduce((s, x) => s + x.v, 0), total: tot, count: list.length };
  }
  // Top đối tượng theo nguyên tắc B01: TK lưỡng tính (DUAL) theo đối tượng; TK công nợ khác cùng nhóm = số dư ròng từng TK chi tiết (một dòng / TK)
  function dualPartners(p, at) { const hi = p.slice(0, -1) + String.fromCharCode(p.charCodeAt(p.length - 1) + 1), d1 = at + '-31', m = new Map();
    for (const r of all(`SELECT partner_debit p, sum(amount) v FROM entries WHERE acc_debit>=? AND acc_debit<? AND account_date<=? GROUP BY 1`, p, hi, d1)) m.set(r.p || '(không có đối tượng)', (m.get(r.p || '(không có đối tượng)') || 0) + r.v);
    for (const r of all(`SELECT partner_credit p, sum(amount) v FROM entries WHERE acc_credit>=? AND acc_credit<? AND account_date<=? GROUP BY 1`, p, hi, d1)) m.set(r.p || '(không có đối tượng)', (m.get(r.p || '(không có đối tượng)') || 0) - r.v);
    return m; }
  function topB01(grp, at, credit, n = 10) {
    const duals = DUAL.filter(d => d.startsWith(grp)), list = [];
    for (const d of duals) for (const [p, v] of dualPartners(d, at)) { const x = credit ? -v : v; if (x > 0.005) list.push({ p: `${p} (TK ${d})`, bp: p, acc: d, v: x }); }
    for (const [acc, cb] of closeAt(at)) if (acc.startsWith(grp) && !DUAL.some(d => acc.startsWith(d)) && !INV_ADV.some(d => acc.startsWith(d))) { const x = credit ? -cb : cb; if (x > 0.005) list.push({ acc, p: `TK ${acc} – số dư ròng (không theo đối tượng)`, v: x }); }
    list.sort((a, b) => b.v - a.v); const tot = list.reduce((s, x) => s + x.v, 0), top = list.slice(0, n);
    return { rows: top, other: tot - top.reduce((s, x) => s + x.v, 0), total: tot, count: list.length };
  }
  /* B09 – chi tiết từng đối tượng chiếm từ th (mặc định 10%) trở lên trên tổng số (cuối kỳ HOẶC đầu kỳ), có cột đầu kỳ; các đối tượng còn lại gộp;
     rp(bp) → tên / quan hệ nếu đối tượng là bên liên quan → bảng "Trong đó: bên liên quan" (mọi bên liên quan, không phụ thuộc ngưỡng) */
  function p10(grp, credit, at, prev, th, rp) {
    const cur = topB01(grp, at, credit, 1e9), old = prev ? topB01(grp, prev, credit, 1e9) : { rows: [], total: 0 }, M = new Map();
    for (const [L, k] of [[cur.rows, 'cb'], [old.rows, 'ob']]) for (const x of L) { const o = M.get(x.p) || M.set(x.p, { p: x.p, bp: x.bp || null, acc: x.acc || null, cb: 0, ob: 0 }).get(x.p); o[k] += x.v; }
    const tot = { cb: cur.total, ob: old.total }, all = [...M.values()].sort((a, b) => b.cb - a.cb || b.ob - a.ob);
    for (const o of all) { o.pc = tot.cb ? o.cb / tot.cb : 0; o.po = tot.ob ? o.ob / tot.ob : 0; o.rp = rp && o.bp ? rp(o.bp) : null; }
    const rows = all.filter(o => o.pc >= th - 1e-9 || o.po >= th - 1e-9), rest = all.filter(o => !rows.includes(o));
    const other = { n: rest.length, cb: rest.reduce((s, o) => s + o.cb, 0), ob: rest.reduce((s, o) => s + o.ob, 0) };
    const rpl = all.filter(o => o.rp), rpTot = { cb: rpl.reduce((s, o) => s + o.cb, 0), ob: rpl.reduce((s, o) => s + o.ob, 0) };
    return { type: 'p10', th, rows, other, tot, count: all.length, rp: rpl, rpTot };
  }
  const ltOf = ym => { if (!LTF || !ym) return 0; try { return +((LTF(ym) || {}).pay) || 0; } catch { return 0; } };
  function notes(from, to, opt = {}) {
    const th = opt.th > 0 && opt.th < 1 ? opt.th : 0.1, rp = opt.rp || null;
    const tb = trial(from, to, 0), t = tb.to || '9999-12', f = tb.from;
    const raw = all(`SELECT ym, a3 a, p, v, 1 s FROM fin_pmv WHERE a3 IN ('131','331') AND ym<=?`, t);
    const PT = (pres, at, credit) => partnerTop(pres, at, 10, credit, raw);
    const prev = f ? (m => { const y = +m.slice(0, 4), mo = +m.slice(5) - 1; return mo ? `${y}-${String(mo).padStart(2, '0')}` : `${y - 1}-12`; })(f) : null;
    // Bảng biến động theo TK chi tiết: nat = 1 (dư Nợ: tăng = PS Nợ), −1 (dư Có: tăng = PS Có)
    const mov = (pres, nat = 1) => { const rows = tb.rows.filter(r => pres.some(p => r.a.startsWith(p)) && !(pres.includes('141') && r.a.startsWith('1412'))).map(r => ({ a: r.a, n: r.n, ob: nat * (r.obDr - r.obCr), inc: nat > 0 ? r.dr : r.cr, dec: nat > 0 ? r.cr : r.dr, cb: nat * r.bal }));
      const tot = rows.reduce((s, r) => ({ ob: s.ob + r.ob, inc: s.inc + r.inc, dec: s.dec + r.dec, cb: s.cb + r.cb }), { ob: 0, inc: 0, dec: 0, cb: 0 }); return { rows, tot }; };
    // Theo B01: TK công nợ không lưỡng tính trình bày theo số dư ròng từng TK → dư Nợ ở V.5, dư Có ở V.17 (theo số dư cuối kỳ)
    // Đầu kỳ và cuối kỳ xếp chiều độc lập (như B01): mỗi số chỉ tính khi đúng chiều mục; TK đổi chiều trong kỳ được ghi chú
    const sideOnly = m => ({ rows: m.rows.filter(r => r.cb > 0.005 || r.ob > 0.005).map(r => { const ob = Math.max(0, r.ob), cb = Math.max(0, r.cb), flip = (r.ob > 0.005) !== (r.cb > 0.005);
      return { ...r, n: flip ? `${r.n} (đổi chiều số dư trong kỳ: đầu kỳ ${r.ob > 0 ? 'đúng' : 'ngược'} chiều, cuối kỳ ${r.cb > 0 ? 'đúng' : 'ngược'} chiều)` : r.n, ob, cb, inc: flip ? null : r.inc, dec: flip ? null : r.dec }; }) });
    // 138812 (lưỡng tính): thay dòng ròng bằng phần dư Nợ (V.5) / dư Có (V.17) theo đối tượng – khớp B01 mã 136 / 319
    const dualMov = (m, side) => { const sp = at => { if (!at) return 0; let v = 0; for (const x of dualPartners('138812', at).values()) v += side === 'dr' ? Math.max(0, x) : Math.max(0, -x); return v; };
      const rows = m.rows.filter(r => !r.a.startsWith('138812')), ob = sp(prev), cb = sp(t);
      if (ob > 0.005 || cb > 0.005) rows.push({ a: '138812', n: side === 'dr' ? 'Phải thu 138812 – tổng dư Nợ theo đối tượng' : 'Phải thu 138812 – tổng dư Có theo đối tượng (khách hàng trả trước)', ob, inc: null, dec: null, cb });
      const tot = rows.reduce((s, r) => ({ ob: s.ob + r.ob, inc: s.inc + (r.inc || 0), dec: s.dec + (r.dec || 0), cb: s.cb + r.cb }), { ob: 0, inc: 0, dec: 0, cb: 0 }); return { rows, tot }; };
    const pl = plRange(f, t), cost = all(`SELECT coalesce(tcost,'(chưa phân loại)') k, sum(CASE WHEN side='dr' THEN amount ELSE -amount END) v FROM agg e WHERE ${INC} AND (substr(acc,1,1) IN ('6','8')) AND acc NOT LIKE '911%'${f ? ` AND ym>='${f}'` : ''} AND ym<='${t}' GROUP BY 1 ORDER BY v DESC`);
    const top = cost.slice(0, 15), costOther = cost.slice(15).reduce((s, r) => s + r.v, 0);
    const N = (code, title, body) => ({ code, title, ...body });
    return { from: f, to: tb.to, prev, hasOpening: tb.hasOpening, currency: (all(`SELECT currency c, count(*) n FROM entries WHERE currency IS NOT NULL AND currency<>'' GROUP BY 1 ORDER BY n DESC LIMIT 1`)[0] || {}).c || 'USD',
      sections: [
        N('V.1', 'Tiền và các khoản tương đương tiền', { type: 'mov', ...mov(['111', '112', '113']) }),
        N('V.2', 'Các khoản đầu tư tài chính', { type: 'mov', ...mov(['121', '128', '221', '222', '228']) }),
        N('V.3', 'Phải thu của khách hàng', { ...p10('131', false, t, prev, th, rp), short: true, basis: 'Dư Nợ TK 1311 theo từng đối tượng; TK 131 khác: số dư ròng từng TK chi tiết (khớp B01)' }),
        N('V.4', 'Trả trước cho người bán', { ...p10('331', false, t, prev, th, rp), short: true, basis: 'Dư Nợ TK 3311 theo từng đối tượng; TK 331 khác: số dư ròng (khớp B01)' }),
        N('V.5', 'Phải thu khác, tạm ứng, ký quỹ (138812: dư Nợ theo đối tượng; 1412 ở mục hàng tồn kho)', { type: 'mov', ...dualMov(sideOnly(mov(['136', '336', '138', '141', '244', '338'])), 'dr') }),
        N('V.7', 'Hàng tồn kho', { type: 'mov', ...mov(['151', '152', '153', '154', '155', '156', '157', '158', '1412']) }),
        N('V.8', 'Chi phí trả trước', { type: 'mov', ...mov(['242']) }),
        N('V.9', 'Tài sản cố định hữu hình, vô hình – nguyên giá', { type: 'mov', ...mov(['211', '212', '213']) }),
        N('V.10', 'Giá trị hao mòn luỹ kế', { type: 'mov', ...mov(['214'], -1) }),
        N('V.11', 'Chi phí xây dựng cơ bản dở dang', { type: 'mov', ...mov(['241']) }),
        N('V.12', 'Phải trả người bán', { ...p10('331', true, t, prev, th, rp), ...((c, b) => Math.abs(c) > 0.005 || Math.abs(b) > 0.005 ? { lt: { cb: c, ob: b } } : { short: true })(ltOf(t), prev ? ltOf(prev) : 0), basis: 'Dư Có TK 3311 theo từng đối tượng; TK 331 khác: số dư ròng (khớp B01)' }),
        N('V.13', 'Người mua trả tiền trước', { ...p10('131', true, t, prev, th, rp), short: true, basis: 'Dư Có TK 1311 theo từng đối tượng; TK 131 khác: số dư ròng (khớp B01)' }),
        N('V.14', 'Thuế và các khoản phải nộp Nhà nước', { type: 'mov', cols: ['Đầu kỳ', 'Số phải nộp', 'Số đã nộp', 'Cuối kỳ'], ...mov(['333'], -1) }),
        N('V.15', 'Phải trả người lao động', { type: 'mov', ...mov(['334'], -1) }),
        N('V.16', 'Chi phí phải trả', { type: 'mov', ...mov(['335'], -1) }),
        N('V.17', 'Phải trả nội bộ, phải trả khác (gồm 138812 dư Có theo đối tượng)', { type: 'mov', ...dualMov(sideOnly(mov(['136', '336', '138', '141', '244', '338', '344'], -1)), 'cr') }),
        N('V.18', 'Vay và nợ thuê tài chính', { type: 'mov', ...mov(['341', '343'], -1) }),
        N('V.20', 'Vốn chủ sở hữu – bảng đối chiếu biến động', { type: 'mov', ...mov(['411', '412', '413', '414', '418', '419', '421', '441'], -1) }),
        N('VI.1', 'Doanh thu bán hàng và cung cấp dịch vụ', { type: 'mov', cols: ['', 'Ghi Có', 'Ghi Nợ (giảm trừ/kết chuyển)', 'Thuần trong kỳ'], ...mov(['511', '521'], -1) }),
        N('VI.3', 'Giá vốn hàng bán và chi phí sản xuất (621–627, 632)', { type: 'mov', cols: ['', 'Phát sinh Nợ', 'Phát sinh Có (kết chuyển)', 'Số dư'], ...mov(['621', '622', '623', '627', '632'], 1) }),
        N('VI.4', 'Doanh thu và chi phí hoạt động tài chính', { type: 'kv', rows: [['Doanh thu hoạt động tài chính (515)', pl.finInc], ['Chi phí tài chính (635)', pl.finExp]] }),
        N('VI.5', 'Chi phí bán hàng và chi phí quản lý doanh nghiệp', { type: 'kv', rows: [['Chi phí bán hàng (641)', pl.sell], ['Chi phí quản lý doanh nghiệp (642)', pl.admin]] }),
        N('VI.6', 'Thu nhập khác và chi phí khác', { type: 'kv', rows: [['Thu nhập khác (711)', pl.othInc], ['Chi phí khác (811)', pl.othExp]] }),
        N('VI.7', 'Chi phí sản xuất, kinh doanh theo khoản mục (15 khoản mục lớn nhất)', { type: 'kv', rows: [...top.map(r => [r.k, r.v]), ['Các khoản mục khác', costOther]] }),
        N('VI.8', 'Chi phí thuế thu nhập doanh nghiệp hiện hành', { type: 'kv', rows: [['Lợi nhuận kế toán trước thuế', pl.pbt], ['Chi phí thuế TNDN (821)', pl.tax], ['Lợi nhuận sau thuế', pl.pat]] }),
      ] };
  }
  // Mã dòng tiền B03 hiệu lực (sau điều chỉnh) cho danh sách bút toán {doc,d,dr,cr,a,aa,bp,bpCr,cf}
  function cfAfter(rows, from, to) { const m = new Map(cashLines(from, to).map(r => [r.sig, r.after])); return rows.map(r => m.get(sigOf(r)) || baseCode(r.dr, r.cr, r.cf)); }
  return { setLt, trial, balanceSheet, income, cashFlow, notes, status, cfRows, cfReview, cfCfg, cfCfgSet, cfCfgReset, cashUsers, cfRuleSet, cfRuleDel, cfRuleToggle, cfRuleList, cfAdjSet, cfAdjRemove, cfAdjList, drill, cfAfter, CFN, closeAt };
}
module.exports = { make, L1 };
