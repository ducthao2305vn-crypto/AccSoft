'use strict';
// Xuất Excel và soạn nội dung email – chạy ở tiến trình chính, dữ liệu lấy thẳng từ SQLite
const XLSX = require('../vendor/xlsx.full.min.js');
const { FIX, ST, ALL_RULES, fmt2, GROUP, GROUPS } = require('./rules');

const RULE = Object.fromEntries(ALL_RULES.map(r => [r.k, r]));
const SEV = { H: 'Cao', M: 'Trung bình', L: 'Thấp' };
const BUCKETS = ['Chưa đến hạn', '1–30', '31–60', '61–90', '91–180', '181–365', '> 365'];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const vnDate = s => (s ? s.split('-').reverse().join('/') : '');
const shortName = u => String(u || '').split('_')[0];
const emailOf = u => String(u || '').split(/[_\s]/).find(x => /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(x)) || '';

const errRow = e => ({
  'Nhóm': GROUPS[GROUP[e.k]], 'Mức': SEV[e.sev], 'Trạng thái': ST[e.status], 'Loại lỗi': RULE[e.k]?.n, 'Chi tiết': e.msg, 'Cần chỉnh sửa': FIX[e.k] || '',
  'Ngày HT': vnDate(e.date), 'Chứng từ': e.doc, 'Line': e.line, 'TK Nợ': e.drName, 'TK Có': e.crName, 'Khoản mục (Type of cost)': e.tcost || '', 'Dòng tiền ghi nhận': e.cf || '', 'Số tiền': e.amt,
  'Diễn giải': e.desc, 'Bộ phận': e.dept, 'Người nhập': e.user, 'Ghi chú kiểm soát': e.note || '', 'Cập nhật': e.at || '',
});
function book(sheets) {
  const wb = XLSX.utils.book_new();
  // rows: danh sách bản ghi [{cột: giá trị}] hoặc bảng mảng [[…], […]] (dòng đầu = tiêu đề cột hoặc tên biểu mẫu)
  for (const [name, rows] of sheets) XLSX.utils.book_append_sheet(wb, !rows.length ? XLSX.utils.json_to_sheet([{ '': 'Không có dữ liệu' }]) : Array.isArray(rows[0]) ? XLSX.utils.aoa_to_sheet(rows) : XLSX.utils.json_to_sheet(rows), name.slice(0, 31));
  return wb;
}
const toBuffer = wb => XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', compression: true });

// File GL Journal để import vào ERP (đúng 126 cột như file mẫu Export_GL_Journal)
const vd = s => s == null || s === '' ? null : String(s).replace('_', '-'); // '627_Overhead costs' → '627-Overhead costs'
function bpVd(s) { // 'VTL_INTER_0002_TIMOR TELECOM, S.A (TT)' → 'VTL_INTER_0002-TIMOR TELECOM, S.A (TT)'
  if (!s) return null; const seg = String(s).split('_');
  if (seg.length < 2) return String(s);
  let n = seg.findIndex((x, i) => i > 0 && /[a-z\s,.()&]/.test(x)); if (n < 0) n = seg.length - 1;
  let c = n; while (c > 1 && !/[\d-]/.test(seg[c - 1])) c--; if (!/[\d-]/.test(seg[c - 1])) c = n;
  return seg.slice(0, c).join('_') + '-' + seg.slice(c).join('_');
}
function reversalErpBook(lines, o) {
  const { sheet, headers } = require('./gl_journal_headers.json');
  const d8 = String(o.date), dmy = d8.split('-').reverse().join('/'), per = `${d8.slice(0, 4)}_${+d8.slice(5, 7)}`;
  const due = o.due ? String(o.due).split('-').reverse().join('/') : dmy;
  const aoa = [headers], pre = o.prefix ?? 'VTL: Adjust ', adj = o.keepDoc ? t => { const m = String(t || '').match(/^([A-Za-z]{2,6}:\s*)?([\s\S]*)$/); return (m[1] || '') + pre + m[2]; } /* giữ tiền tố bộ phận "FIN: " rồi thêm Adjust */ : t => pre + String(t || '').replace(/^VTL[:_\s]*/i, '');
  // Huỷ trích (o.byDoc): mỗi số chứng từ trích gốc = 1 phiếu: phần chung 1 dòng (diễn giải = Adjust + diễn giải CT gốc), các dòng chi tiết bên dưới.
  // Trích trước: cả file 1 phiếu như cũ.
  const L = o.byDoc ? [...lines].sort((p, q) => String(p.doc).localeCompare(String(q.doc)) || String(p.d).localeCompare(String(q.d))) : lines, nDoc = new Set(L.map(r => r.doc)).size;
  L.forEach((r, i) => {
    const row = new Array(headers.length).fill(null), first = i === 0 || (o.byDoc && L[i - 1].doc !== r.doc);
    if (first) { row[1] = (o.keepDoc && r.dept) || o.dept || null; row[2] = o.docType || 'GL Journal (Sub)'; row[3] = o.keepDoc ? (r.doc || null) : o.byDoc && nDoc > 1 ? null : (o.docNo || null); /* keepDoc: giữ số chứng từ trích gốc (mẫu Adjust của đơn vị) */ row[5] = dmy; row[6] = per;
      row[7] = o.byDoc ? (o.desc || adj(r.dsp || r.ds)) : (o.desc || 'VTL: Adjust Estimate expense (AccSoft)'); }
    const bp = o.byDoc ? null : bpVd(r.bpCr || r.bp);
    const amt = r.out != null ? r.out : -r.rev;
    Object.assign(row, { 12: due, 13: r.outDesc != null ? r.outDesc : adj(r.ds), 14: 0, 15: 0, 16: r.currency || 'USD', 17: 1, 18: vd(r.drName), 19: amt, 20: vd(r.crName), 21: amt,
      22: o.byDoc ? bpVd(r.bp) : bp, 23: o.byDoc ? bpVd(r.bpCr) : bp, 24: vd(r.t), /* huỷ trích: đối tượng Nợ / Có giữ nguyên như bút toán trích */ 25: r.deptSub || null, 27: vd(r.grpCost), 29: vd(r.services), 36: vd(r.location), 44: vd(r.project), 46: 1, 47: 0, 51: 'N', 55: 'N' });
    aoa.push(row);
  });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), (o.sheet || sheet).slice(0, 31)); return wb;
}
function accrueCheckBook(lines, o) {
  return book([['Doi chieu trich truoc', lines.map(r => ({ 'Kỳ trích mới': o.target, 'Từ CT trích kỳ': r.per, 'CT gốc': r.doc, 'TK Nợ': r.drName, 'TK Có': r.crName, 'Đối tượng': r.bpCr || r.bp, 'Đối tượng (ERP)': bpVd(r.bpCr || r.bp),
    'Khoản mục': r.t, 'Số kỳ gốc': r.a, 'Số trích mới': r.out, 'Diễn giải mới': r.outDesc, 'Đã có trích kỳ mới': r.dup ? 'CÓ – kiểm tra trùng' : '',
    'Thiếu thông tin': [!r.grpCost && 'Group cost', !r.services && 'Services', !r.deptSub && 'Department Sub'].filter(Boolean).join(', ') }))]]);
}
function reversalCheckBook(lines, o) {
  return book([['Doi chieu huy trich', lines.map(r => ({ 'Kỳ dịch vụ': r.per, 'CT trích gốc': r.doc, 'Ngày trích': r.d, 'TK Nợ': r.drName, 'TK Có': r.crName, 'Đối tượng': r.bpCr || r.bp, 'Đối tượng (ERP)': bpVd(r.bpCr || r.bp),
    'Khoản mục': r.t, 'Số trích gốc': r.a, 'Số huỷ trích': -r.rev, 'Diễn giải gốc': r.ds, 'Người ghi chi phí thực tế': (r.users || []).map(u => String(u).split('_')[0]).join(', '),
    'Thiếu thông tin': [!r.grpCost && 'Group cost', !r.services && 'Services', !r.deptSub && 'Department Sub'].filter(Boolean).join(', ') }))],
    ['Thong tin chung tu', [{ 'Ngày hạch toán': o.date, 'Kỳ': o.date.slice(0, 7), 'Bộ phận': o.dept, 'Loại CT': o.docType, 'Diễn giải': o.desc, 'Số dòng': lines.length, 'Tổng huỷ trích': -lines.reduce((s, r) => s + r.rev, 0) }]]]);
}
function b09Rows(nt, txt) {
  const R = [], add = (a, b = null, c = null, d = null, e = null) => R.push({ 'Nội dung': a, 'Đầu kỳ': b, 'Tăng / Cột 2': c, 'Giảm / Cột 3': d, 'Cuối kỳ': e });
  for (const [c, t, k] of [['I', 'Đặc điểm hoạt động của doanh nghiệp', 'p1'], ['II', 'Kỳ kế toán, đơn vị tiền tệ', 'p2'], ['III', 'Chuẩn mực và chế độ kế toán áp dụng', 'p3'], ['IV', 'Các chính sách kế toán áp dụng', 'p4']]) {
    add(`${c}. ${t}`); for (const l of String(txt[k] || '').split('\n')) add('    ' + l);
  }
  for (const s of nt.sections) {
    add(`${s.code}. ${s.title}`);
    if (s.type === 'mov') { for (const x of s.rows) add(`    ${x.a} – ${x.n}`, x.ob, x.inc, x.dec, x.cb); add('    Cộng', s.tot.ob, s.tot.inc, s.tot.dec, s.tot.cb); }
    else if (s.type === 'p10') { const th = Math.round(s.th * 100), pc = (v, t) => t ? Math.round(v / t * 1000) / 10 + '%' : '';
      add(`    (${s.basis || ''}; chi tiết từng đối tượng chiếm từ ${th}% trở lên – cột "Đầu kỳ" và "Cuối kỳ"; cột 2 / 3 = tỷ trọng cuối kỳ / đầu kỳ)`);
      if (!s.rows.length) add(`    Không có đối tượng nào chiếm từ ${th}% trở lên`);
      for (const x of s.rows) add('    ' + x.p + (x.rp ? ' (bên liên quan)' : ''), x.ob, pc(x.cb, s.tot.cb), pc(x.ob, s.tot.ob), x.cb);
      if (s.other.n) add(`    Các đối tượng khác (${s.other.n})`, s.other.ob, pc(s.other.cb, s.tot.cb), pc(s.other.ob, s.tot.ob), s.other.cb);
      add('    Cộng', s.tot.ob, null, null, s.tot.cb);
      if (s.short) add('    (Toàn bộ là ngắn hạn)');
      if (s.lt) { add('    – Ngắn hạn', s.tot.ob - s.lt.ob, null, null, s.tot.cb - s.lt.cb); add('    – Dài hạn', s.lt.ob, null, null, s.lt.cb); }
      if (s.rp.length) { add('    Trong đó: các bên liên quan'); for (const x of s.rp) add(`        ${x.p} – ${x.rp}`, x.ob, null, null, x.cb); add('        Cộng bên liên quan', s.rpTot.ob, null, null, s.rpTot.cb); } }
    if (s.type === 'p10' && s.over) { const o = s.over; add('    Số nợ quá hạn chưa thanh toán (hạn = ngày đến hạn trên chứng từ, trống = ngày hạch toán + 30 ngày; cột 2 = trong đó quá hạn > 90 ngày)');
      for (const x of o.rows) add('        ' + x.p, x.ob, x.d90, null, x.cb); if (o.other.n) add(`        Các đối tượng khác (${o.other.n})`, o.other.ob, null, null, o.other.cb); add('        Cộng quá hạn', o.tot.ob, o.tot.d90, null, o.tot.cb); }
    if (s.type === 'bad') { add(`    (${s.basis || ''}; cột 2 / 3 = giá trị có thể thu hồi đầu kỳ / cuối kỳ)`); if (!s.rows.length) add('    Không có nợ xấu');
      for (const x of s.rows) add(`    ${x.p} (TK ${x.a}, quá hạn ${x.dpd || 0} ngày)`, x.ob, x.obRec, x.cbRec, x.cb); add('    Cộng', s.tot.ob, s.tot.obRec, s.tot.cbRec, s.tot.cb);
      const c = s.snap && s.snap.cb, b = s.snap && s.snap.ob; if (c) { add(`    Dự phòng đã trích trên sổ (TK ${c.provAcc})`, b ? b.book : null, null, null, c.book); add('    Dự phòng theo mức trích VAS (tính toán)', b ? b.req : null, null, null, c.req); add('    Chênh lệch (tính toán − trên sổ)', b ? b.req - b.book : null, null, null, c.req - c.book);
        add('    Phải thu theo thời gian quá hạn (cuối kỳ)'); for (const x of c.vb) add('        ' + x.name, null, null, null, x.bal); } }
    else if (s.type === 'top') { for (const x of s.rows) add('    ' + x.p, null, null, null, x.v); add('    Các đối tượng khác', null, null, null, s.other); add('    Cộng', s.ob, null, null, s.total); }
    else if (s.type !== 'mov' && s.type !== 'p10') for (const [k, v] of s.rows) add('    ' + k, null, null, null, v);
  }
  add('VII. Những thông tin khác');
  const R2 = nt.rp; add('VII.1. Thông tin về các bên liên quan' + (R2 && R2.year ? ` (năm ${R2.year}, so sánh ${R2.prev})` : ''));
  if (R2 && R2.cos && R2.cos.length) { const Y = R2.year, PY = R2.prev;
    add('    a) Danh sách bên liên quan và mối quan hệ'); for (const o of R2.cos) add(`        ${o.company}${o.person ? ' (cá nhân)' : ''} – ${o.rel}`);
    add(`    b) Giao dịch trọng yếu (cột Đầu kỳ = năm ${PY}, Cuối kỳ = năm ${Y})`);
    for (const [k, t] of [['sal', 'Bán hàng, cung cấp dịch vụ'], ['svc', 'Mua dịch vụ'], ['gds', 'Mua hàng hoá, tài sản'], ['oth', 'Khác: tạm ứng, cho vay, chi hộ']]) { if (!R2.cos.some(o => Math.abs(o.tx[Y][k]) > 0.004 || Math.abs(o.tx[PY][k]) > 0.004)) continue; add('        ' + t);
      for (const o of R2.cos) if (Math.abs(o.tx[Y][k]) > 0.004 || Math.abs(o.tx[PY][k]) > 0.004) add('            ' + o.company, o.tx[PY][k], null, null, o.tx[Y][k]); }
    add(`    c) Số dư (cột Đầu kỳ = 31/12/${PY}, Cuối kỳ = 31/12/${Y})`);
    for (const [k, t] of [['thu', 'Phải thu'], ['tra', 'Phải trả']]) { add('        ' + t); for (const o of R2.cos) if (Math.abs(o.bal[Y][k]) > 0.004 || Math.abs(o.bal[PY][k]) > 0.004) add('            ' + o.company, o.bal[PY][k], null, null, o.bal[Y][k]); } }
  else add('    Chưa xác định bên liên quan (phân nhóm Nội bộ trong Danh mục đối tượng)');
  const n0 = v => { const x = parseFloat(String(v ?? '').replace(/[,\s]/g, '')); return isFinite(x) ? x : null; };
  add('    d) Thu nhập của thành viên quản lý chủ chốt (cột Đầu kỳ = năm trước, Cuối kỳ = năm nay)');
  for (const [k, t] of [['k1', 'Lương, thưởng và các khoản phúc lợi ngắn hạn'], ['k2', 'Phúc lợi sau khi nghỉ việc'], ['k3', 'Các khoản phúc lợi dài hạn khác'], ['k4', 'Trợ cấp thôi việc'], ['k5', 'Thanh toán bằng cổ phiếu / khác']]) add('        ' + t, n0(txt[k + 'p']), null, null, n0(txt[k + 'c']));
  add('    e) Điều khoản, điều kiện, bảo đảm và dự phòng'); for (const l of String(txt.rpTerms || '').split('\n')) add('        ' + l);
  add('VII.2. Những thông tin khác'); for (const l of String(txt.p7 || '').split('\n')) add('    ' + l);
  return R;
}
function finBook(tb, bs, pl, o, cf, nt, txt) {
  const T = tb.rows.map(r => ({ 'Số hiệu TK': r.a, 'Tên tài khoản': r.n, 'Dư Nợ đầu kỳ': r.obDr, 'Dư Có đầu kỳ': r.obCr, 'Phát sinh Nợ': r.dr, 'Phát sinh Có': r.cr, 'Dư Nợ cuối kỳ': r.cbDr, 'Dư Có cuối kỳ': r.cbCr }));
  T.push({ 'Số hiệu TK': '', 'Tên tài khoản': 'TỔNG CỘNG', 'Dư Nợ đầu kỳ': tb.tot.obDr, 'Dư Có đầu kỳ': tb.tot.obCr, 'Phát sinh Nợ': tb.tot.dr, 'Phát sinh Có': tb.tot.cr, 'Dư Nợ cuối kỳ': tb.tot.cbDr, 'Dư Có cuối kỳ': tb.tot.cbCr });
  const B = bs.lines.map(l => ({ 'Chỉ tiêu': l.name, 'Mã số': /^\d+$/.test(l.code) ? l.code : '', 'Số cuối kỳ': l.cb, 'Số đầu kỳ': l.ob }));
  const P = pl.lines.map(l => ({ 'Chỉ tiêu': l.name, 'Mã số': l.code, 'Kỳ này': l.cur, ...(pl.cmpFrom ? { 'Kỳ so sánh': l.prev } : {}) }));
  const info = [{ 'Đơn vị': o.org || '', 'Kỳ báo cáo': `${tb.from || 'đầu dữ liệu'} → ${tb.to || 'cuối dữ liệu'}`, 'Kỳ so sánh (B02)': pl.cmpFrom ? `${pl.cmpFrom} → ${pl.cmpTo}` : '', 'Có số dư đầu kỳ': tb.hasOpening ? 'Có (luỹ kế các tháng trước kỳ)' : 'Không – số đầu kỳ = 0',
    'Chênh lệch TS − NV': bs.diff, 'Ghi chú': 'Lập tự động từ dữ liệu hạch toán đã nạp (AccSoft); B01/B02/B03 theo Thông tư 99/2025/TT-BTC (rút gọn) – cần kế toán trưởng rà soát trước khi sử dụng.' }];
  const C = L => L.map(l => ({ 'Chỉ tiêu': l.name, 'Mã số': l.code, 'Kỳ này': l.v }));
  const CC = (L, L0) => L.map((l, i) => { const b = L0 && L0[i] ? L0[i].v : null; return { 'Chỉ tiêu': l.name, 'Mã số': l.code, 'Trước điều chỉnh': b, 'Sau điều chỉnh': l.v, 'Chênh lệch': l.v != null && b != null ? l.v - b : null }; });
  return book([['CDSPS', T], ['B01-DN', B], ['B02-DN', P], ['B03-DN truc tiep', cf ? CC(cf.direct, cf.directBefore) : []], ['B03-DN gian tiep', cf ? CC(cf.indirect, cf.indirectBefore) : []], ['B03 gian tiep - ma 07', cf && cf.indOther ? cf.indOther.map(o => ({ 'TK': o.a, 'Tên tài khoản': o.n, 'Điều chỉnh': o.v })) : []],
    ['B09-DN', nt ? b09Rows(nt, txt || {}) : []], ['B03 phan loai', cf ? cf.detail.map(d => ({ 'Mã số': d.code, 'Thu/Chi': d.dir, 'TK đối ứng': d.a, 'Tên TK': d.n, 'Số tiền': d.v })) : []], ['Thong tin', info]]);
}
function recvBook(r) {
  const TY = { PAY_OTHER: 'Tiền thu có thể của đối tượng khác', REV_OTHER: 'Doanh thu / khoản nợ nghi sai đối tượng', REV_MISSING: 'Thu tiền nhưng chưa có doanh thu', OVERPAID: 'Thu vượt phải thu', REV_PERIOD: 'Thu tiền kỳ chưa ghi doanh thu', REV_GAP: 'Doanh thu định kỳ thiếu tháng', CREDIT_BAL: 'Dư Có', GENERIC_PARTNER: 'Thu tiền ghi vào đối tượng chung' };
  const RK = { H: 'Cao', M: 'Trung bình', L: 'Thấp' };
  return book([['Doi tuong', r.partners.map(o => Object.assign({ 'Rủi ro': RK[o.risk], 'Đối tượng': o.p, 'Phải thu': o.rev, 'Giảm trừ': o.adj, 'Đã thu': o.paid, 'Còn nợ': o.bal },
      ...r.buckets.map((b, i) => ({ [b]: o.b[i] })), { 'Tuổi tối đa (ngày)': o.maxAge, 'Ghi nhận gần nhất': o.lastRev, 'Thu gần nhất': o.lastPay, 'Số cảnh báo': o.flagN }))],
    ['Canh bao', r.flags.map(f => ({ 'Mức': RK[f.sev], 'Loại': TY[f.type] || f.type, 'Đối tượng ghi sổ': f.p, 'Ngày': f.d, 'Chứng từ': f.doc, 'Số tiền': f.amt, 'Nhận định': f.msg, 'Đối tượng nghi ngờ': f.cand.map(c => c.p).join('; '), 'Người nhập': f.u }))],
    ['Tong hop', [{ 'Tài khoản': r.acc + ' – ' + r.accName, 'Tại ngày': r.asOf, 'Hạn thanh toán (ngày)': r.term, 'Phải thu': r.summary.rev, 'Đã thu': r.summary.paid, 'Giảm trừ': r.summary.adj, 'Còn nợ': r.summary.bal, 'Quá hạn': r.summary.overdue, 'Quá hạn > 90 ngày': r.summary.od90, 'Đối tượng rủi ro cao': r.summary.high }]]]);
}
function accrualBook(r) {
  const { summarize, AGE } = require('./accrual');
  const sh = s => String(s || '').split('_').slice(2).join('_') || String(s || '');
  const S = (by, label) => summarize(r.groups, by).sort((a, b) => by === 'per' ? a.key.localeCompare(b.key) : b.remain - a.remain).map(o => ({ [label]: by === 'p' ? o.key : by === 'u' ? String(o.key).split('_')[0] : o.key,
    'Số khoản': o.n, 'Đã trích': o.accrued, 'Đã huỷ / quyết toán': o.released, 'Còn treo 335': o.remain, 'Chi phí thực tế': o.actual, 'Chênh lệch thực tế − trích': o.actual - o.accrued,
    'Đã thanh toán': o.paid, 'Chưa thanh toán': o.unpaid, 'Khoản chưa huỷ trích': o.open, 'Chi phí nghi ghi 2 lần': o.dbl }));
  const det = r.groups.map(g => ({ 'Tình trạng': g.status, 'Mức': g.sev === 'H' ? 'Cao' : g.sev === 'M' ? 'Trung bình' : '', 'Đối tượng': g.p, 'Khoản mục': g.t, 'Kỳ dịch vụ': g.per,
    'Đã trích': g.accrued, 'Đã huỷ / quyết toán': g.released, 'Còn treo 335': g.remain, 'Chi phí thực tế': g.actual, 'Chênh lệch thực tế − trích': g.actual && g.accrued ? g.diff : null,
    'Đã thanh toán': g.paid, 'Chưa thanh toán': g.unpaid, 'Ngày thanh toán gần nhất': g.lastPay, 'CT trích': g.accDocs.join(', '), 'CT huỷ': g.relDocs.join(', '), 'CT thực tế': g.actDocs.join(', '), 'Hoá đơn': g.invs.join(', '),
    'Trích gần nhất': g.lastAcc, 'Tuổi khoản treo (ngày)': g.age, 'Người ghi chi phí thực tế': g.users.map(u => String(u).split('_')[0]).join(', '), 'Độ tin cậy': g.conf }));
  const open = r.groups.filter(g => g.remain > 0.005 && g.age != null);
  const age = AGE.map(([d, l], i) => { const xs = open.filter(g => g.age <= d && (i === 0 || g.age > AGE[i - 1][0])); return { 'Tuổi khoản trích còn treo': l, 'Số khoản': xs.length, 'Số tiền': xs.reduce((s, g) => s + g.remain, 0), 'Trong đó đã có chi phí thực tế': xs.filter(g => g.actual).reduce((s, g) => s + g.remain, 0) }; });
  const L = r.L, LS = rows => rows.map(o => ({ 'Khoản mục': o.t, 'Đối tượng': o.p, 'Tên đối tượng': o.name, 'Số BT trích': o.n, 'Số BT chưa huỷ': o.nOpen, 'Đã trích': o.a, 'Đã huỷ': o.rev, 'Chưa huỷ': o.open, 'Chi phí thực tế': o.actual }));
  const LR = x => ({ 'Tình trạng': x.st, 'Khoản mục': x.t, 'Đối tượng': x.p, 'Tên đối tượng': x.name, 'Kỳ DV': x.per, 'Ngày': x.d, 'Số CT': x.doc, 'Diễn giải': x.ds, 'Số trích': x.a, 'Đã huỷ': x.rev, 'Chưa huỷ': x.open, 'Tình trạng khoản': x.gst, 'Người nhập': String(x.u || '').split('_')[0] });
  const extra = L ? [['KM x doi tuong', LS(L.byTP)], ['BT da huy', L.acr.filter(x => x.st === 'Đã huỷ').map(LR)], ['BT chua huy', L.acr.filter(x => x.st !== 'Đã huỷ').map(LR)],
    ['BT huy trich', L.rel.map(x => ({ 'Khoản mục': x.t, 'Đối tượng': x.p, 'Tên đối tượng': x.name, 'Kỳ DV': x.per, 'Ngày': x.d, 'Số CT': x.doc, 'Diễn giải': x.ds, 'Số huỷ': x.a, 'Người nhập': String(x.u || '').split('_')[0] }))]] : [];
  return book([['Doi chieu chi tiet', det], ['Theo ky dich vu', S('per', 'Kỳ dịch vụ')], ['Theo doi tuong', S('p', 'Đối tượng')], ['Theo khoan muc', S('t', 'Khoản mục')], ['Theo nhan vien', S('u', 'Nhân viên')], ['Tuoi khoan treo', age], ...extra]);
}
function errorsBook(rows, byUser) {
  return book([['Loi nhap lieu', rows.map(errRow)], ['Theo nguoi nhap', byUser]]);
}
function agingBook(items, dim = 'bp') {
  const REF = { contract: 'Hợp đồng', adv: 'Đề nghị tạm ứng', tcost: 'Khoản mục chi phí' }[dim];
  const GRP = { thu: 'Phải thu', tra: 'Phải trả' };
  const sum = new Map();
  for (const o of items) {
    const s = sum.get(o.acc) || sum.set(o.acc, { 'Nhóm': GRP[o.grp], 'TK': o.acc, 'Tên TK': o.accName, 'Số đối tượng': 0, 'Số dư': 0, ...Object.fromEntries(BUCKETS.map(b => [b, 0])), 'Dư ngược chiều': 0 }).get(o.acc);
    if (o.bal > 0) { s['Số đối tượng']++; s['Số dư'] += o.bal; BUCKETS.forEach((b, i) => { s[b] += o.b[i]; }); } else s['Dư ngược chiều'] += o.bal;
  }
  const detail = items.filter(o => o.bal > 0).sort((a, c) => a.acc.localeCompare(c.acc) || c.bal - a.bal).map(o => Object.assign({ 'Nhóm': GRP[o.grp], 'TK': o.acc, 'Tên TK': o.accName, 'Đối tượng': o.bp, ...(REF ? { [REF]: o.ref } : {}),
    'PS Nợ': o.dr, 'PS Có': o.cr, 'Số dư': o.bal }, ...BUCKETS.map((b, i) => ({ [b]: o.b[i] })), { 'Phát sinh đầu tiên': o.first, 'Phát sinh gần nhất': o.last, 'Tuổi tối đa (ngày)': o.maxAge }));
  const abn = items.filter(o => o.bal < 0).map(o => ({ 'Nhóm': GRP[o.grp], 'TK': o.acc, 'Tên TK': o.accName, 'Đối tượng': o.bp, ...(REF ? { [REF]: o.ref } : {}), 'PS Nợ': o.dr, 'PS Có': o.cr, 'Số dư ngược chiều': o.bal }));
  const bpm = new Map();
  for (const o of items) { const x = bpm.get(o.bp) || bpm.set(o.bp, { 'Đối tượng': o.bp, 'Tài khoản': new Set(), 'Phải thu': 0, 'Phải trả': 0, 'Ròng (thu − trả)': 0, ...Object.fromEntries(BUCKETS.map(b => [b, 0])), 'Tuổi tối đa (ngày)': 0, 'Dư ngược chiều': 0 }).get(o.bp);
    x['Tài khoản'].add(o.acc); if (o.bal > 0) { x[o.grp === 'thu' ? 'Phải thu' : 'Phải trả'] += o.bal; BUCKETS.forEach((b, i) => { x[b] += o.b[i]; }); x['Tuổi tối đa (ngày)'] = Math.max(x['Tuổi tối đa (ngày)'], o.maxAge); } else x['Dư ngược chiều'] += o.bal; }
  const byBp = [...bpm.values()].map(x => ({ ...x, 'Tài khoản': [...x['Tài khoản']].sort().join(', '), 'Ròng (thu − trả)': x['Phải thu'] - x['Phải trả'] })).sort((a, c) => (c['Phải thu'] + c['Phải trả']) - (a['Phải thu'] + a['Phải trả']));
  return book([['Tong hop theo TK', [...sum.values()]], ['Theo doi tuong', byBp], ['Chi tiet doi tuong x TK', detail], ['Du nguoc chieu', abn]]);
}
const IBUCKETS = ['0–30 ngày', '31–90', '91–180', '181–365', '1–2 năm', '> 2 năm'];
function inventoryBook(items, by) {
  const sum = new Map();
  for (const o of items) {
    const s = sum.get(o.acc) || sum.set(o.acc, { 'TK': o.acc, 'Tên TK': o.accName, 'Số mặt hàng/đối tượng': 0, 'Giá trị tồn': 0, ...Object.fromEntries(IBUCKETS.map(b => [b, 0])), 'Tồn âm': 0 }).get(o.acc);
    if (o.bal > 0) { s['Số mặt hàng/đối tượng']++; s['Giá trị tồn'] += o.bal; IBUCKETS.forEach((b, i) => { s[b] += o.b[i]; }); } else s['Tồn âm'] += o.bal;
  }
  const row = o => Object.assign({ 'TK': o.acc, 'Tên TK': o.accName, ...(by === 'bp_product' ? { 'Đối tượng': o.bp, 'Mặt hàng': o.prod } : { 'Mặt hàng / Đối tượng': o.obj }), 'ĐVT': o.uom, 'SL nhập': o.qtyIn, 'SL xuất': o.qtyOut, 'SL tồn': o.qtyBal,
    'Giá trị nhập': o.valIn, 'Giá trị xuất': o.valOut, 'Giá trị tồn': o.bal }, ...IBUCKETS.map((b, i) => ({ [b]: o.b[i] })),
    { 'Nhập gần nhất': o.lastIn || '', 'Xuất gần nhất': o.lastOut || '', 'Số ngày không xuất': o.sinceOut ?? '', 'Tuổi tối đa (ngày)': o.maxAge });
  return book([['Tong hop theo TK', [...sum.values()]], ['Chi tiet ton kho', items.filter(o => o.bal > 0).sort((a, c) => c.bal - a.bal).map(row)], ['Ton am', items.filter(o => o.bal < 0).map(row)]]);
}
function reportBook(rep, checked, todo) {
  const cross = (rows, label, name) => rows.map(r => ({ ...(label === 'Loại lỗi' ? { 'Nhóm': GROUPS[GROUP[r.k]] } : {}), [label]: name(r.k), 'Tổng': r.n, 'Mức cao': r.high, 'Chưa xử lý': r.open, 'Đang xử lý': r.doing,
    'Đã khắc phục': r.fixed, 'Không phải lỗi': r.ignore, '% hoàn thành': r.n ? (r.fixed + r.ignore) / r.n : 0 }));
  return book([['Theo loai loi', cross(rep.byRule, 'Loại lỗi', k => RULE[k]?.n || k)], ['Theo nguoi nhap', cross(rep.byUser, 'Người nhập', k => k)],
    ['Da kiem tra', checked.map(errRow)], ['Can khac phuc', todo.map(errRow)]]);
}

function mailHtml(user, rows, o) {
  const max = 150, dl = o.deadline ? vnDate(o.deadline) : '';
  const td = 'style="border:1px solid #E9EAEB;padding:6px 8px;vertical-align:top"', th = 'style="border:1px solid #E9EAEB;padding:6px 8px;background:#FAFAFA;text-align:left;color:#414651"';
  const col = { H: '#D92D20', M: '#CA8504', L: '#155EEF' };
  const docs = new Set(rows.map(e => e.doc)).size, high = rows.filter(e => e.sev === 'H').length;
  return `<div style="font-family:'Museo Sans',Segoe UI,Arial,sans-serif;font-size:14px;color:#181D27;max-width:1000px">
  <div style="border-top:4px solid #FA4700;padding:16px 0 4px"><b style="font-size:18px">Thông báo bút toán cần khắc phục</b></div>
  <p>Chào ${esc(shortName(user))},</p>
  <p>${esc(o.intro).replace(/\n/g, '<br>')}</p>
  <table style="border-collapse:collapse;margin:8px 0 14px"><tr>
    <td style="padding:10px 16px;background:#FFF4ED;border-radius:8px"><div style="color:#535862;font-size:12px">Cần khắc phục</div><b style="font-size:20px">${rows.length}</b></td><td width=8></td>
    <td style="padding:10px 16px;background:#FEF3F2;border-radius:8px"><div style="color:#535862;font-size:12px">Mức cao</div><b style="font-size:20px;color:#D92D20">${high}</b></td><td width=8></td>
    <td style="padding:10px 16px;background:#FAFAFA;border-radius:8px"><div style="color:#535862;font-size:12px">Chứng từ</div><b style="font-size:20px">${docs}</b></td>
    ${dl ? `<td width=8></td><td style="padding:10px 16px;background:#FAFAFA;border-radius:8px"><div style="color:#535862;font-size:12px">Hạn hoàn thành</div><b style="font-size:20px">${dl}</b></td>` : ''}
  </tr></table>
  <table style="border-collapse:collapse;font-size:12px"><tr><th ${th}>Mức</th><th ${th}>Chứng từ</th><th ${th}>Ngày</th><th ${th}>Số tiền</th><th ${th}>Lỗi</th><th ${th}>Cần chỉnh sửa</th><th ${th}>Diễn giải</th><th ${th}>Ghi chú</th></tr>
  ${rows.slice(0, max).map(e => `<tr><td ${td}><b style="color:${col[e.sev]}">${SEV[e.sev]}</b></td><td ${td}>${esc(e.doc)}<br><small style="color:#717680">line ${esc(e.line)}</small></td>
    <td ${td}>${vnDate(e.date)}</td><td ${td} align=right>${fmt2(e.amt)}</td><td ${td}><b>${esc(RULE[e.k]?.n)}</b><br>${esc(e.msg)}</td><td ${td}>${esc(FIX[e.k] || '')}</td>
    <td ${td}>${esc(String(e.desc || '').slice(0, 160))}</td><td ${td}>${esc(e.note || '')}</td></tr>`).join('')}
  </table>${rows.length > max ? `<p><i>… và ${rows.length - max} dòng khác – xem file Excel đính kèm.</i></p>` : '<p>Danh sách đầy đủ trong file Excel đính kèm.</p>'}
  <p>Sau khi chỉnh sửa trên ERP, vui lòng phản hồi email này để bộ phận kiểm soát cập nhật trạng thái.</p>
  <p>${esc(o.sign).replace(/\n/g, '<br>')}</p></div>`;
}
const mailSubject = u => `[AccSoft] Danh sách bút toán cần khắc phục – ${shortName(u)}`;

const ruleInfo = () => ({ RULE_NAMES: Object.fromEntries(ALL_RULES.map(r => [r.k, r.n])), GROUPS, GROUP });
module.exports = { recvBook, finBook, accrueCheckBook, accrualBook, reversalErpBook, reversalCheckBook, bpVd, ruleInfo, inventoryBook, XLSX, errorsBook, agingBook, reportBook, toBuffer, book, errRow, mailHtml, mailSubject, emailOf, shortName };
