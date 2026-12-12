'use strict';
// Định dạng file Excel xuất ra cho chuyên nghiệp: tiêu đề báo cáo, thông tin kỳ / thời điểm lập, tiêu đề cột in đậm nền màu,
// định dạng số tiền (#,##0.00, số âm màu đỏ), số lượng, ngày (dd/mm/yyyy), %, độ rộng cột, lọc tự động, cố định dòng tiêu đề, dòng tổng in đậm.
// Thư viện SheetJS bản cộng đồng không ghi được kiểu chữ → ghi file xong mới chèn kiểu (styles.xml + thuộc tính s của ô) vào gói xlsx.
const XLSX = require('../vendor/xlsx.full.min.js');

// Tên sheet có dấu
const SHEET_VN = {
  'Can khac phuc': 'Cần khắc phục', 'Canh bao': 'Cảnh báo', 'Chi tiet': 'Chi tiết', 'Chi tiet doi tuong x TK': 'Chi tiết đối tượng × TK', 'Chi tiet tai khoan': 'Chi tiết tài khoản',
  'Chi tiet ton kho': 'Chi tiết tồn kho', 'Da kiem tra': 'Đã kiểm tra', 'Danh muc': 'Danh mục', 'Dieu chinh': 'Điều chỉnh', 'Doi chieu chi tiet': 'Đối chiếu chi tiết',
  'Doi chieu huy trich': 'Đối chiếu huỷ trích', 'Doi chieu trich truoc': 'Đối chiếu trích trước', 'Doi tuong': 'Đối tượng', 'Du nguoc chieu': 'Dư ngược chiều', 'Huong dan': 'Hướng dẫn',
  'Loi nhap lieu': 'Lỗi nhập liệu', 'Nhom': 'Nhóm', 'So du dau ky': 'Số dư đầu kỳ', 'So du theo cong ty': 'Số dư theo công ty', 'Theo cong ty': 'Theo công ty', 'Theo doi tac': 'Theo đối tác',
  'Theo doi tuong': 'Theo đối tượng', 'Theo khoan muc': 'Theo khoản mục', 'Theo ky dich vu': 'Theo kỳ dịch vụ', 'Theo loai loi': 'Theo loại lỗi', 'Theo nam': 'Theo năm',
  'Theo nguoi nhap': 'Theo người nhập', 'Theo nhan vien': 'Theo nhân viên', 'Theo nhom tai khoan': 'Theo nhóm tài khoản', 'Theo thang': 'Theo tháng', 'Thong tin': 'Thông tin',
  'Thong tin chung tu': 'Thông tin chứng từ', 'Ton am': 'Tồn âm', 'Tong hop': 'Tổng hợp', 'Tong hop theo TK': 'Tổng hợp theo TK', 'Tuoi khoan treo': 'Tuổi khoản treo',
  'CDSPS': 'Bảng CĐSPS', 'B03-DN truc tiep': 'B03-DN trực tiếp', 'B03-DN gian tiep': 'B03-DN gián tiếp', 'B03 gian tiep - ma 07': 'B03 gián tiếp - mã 07', 'B03 phan loai': 'B03 phân loại',
  'Cach tinh phi': 'Cách tính phí', 'Theo nhom': 'Theo nhóm', 'Chi phi theo vi tri': 'Chi phí theo vị trí', 'Chi phi theo xe': 'Chi phí theo xe', 'Chi phi theo phong ban': 'Chi phí theo phòng ban', 'CDPS theo doi tuong': 'CĐPS theo đối tượng', 'KQKD theo mau': 'KQKD theo mẫu', 'Chua anh xa': 'Chưa ánh xạ',
};
// Tên báo cáo theo tên file
const TITLE = [[/^AccSoft_CDPS_DoiTuong/, 'BẢNG CÂN ĐỐI PHÁT SINH THEO ĐỐI TƯỢNG'], [/^AccSoft_DieuChinhDuLieu/, 'ĐIỀU CHỈNH DỮ LIỆU QUẢN TRỊ'], [/^AccSoft_LichSuDieuChinh/, 'LỊCH SỬ ĐIỀU CHỈNH DỮ LIỆU'], [/^AccSoft_KQKD_Mau/, 'BÁO CÁO KẾT QUẢ KINH DOANH'], [/^AccSoft_ChiPhiViTri/, 'CHI PHÍ THEO VỊ TRÍ'], [/^AccSoft_ChiPhiXe/, 'CHI PHÍ THEO XE (BIỂN SỐ)'], [/^AccSoft_ChiPhiPhongBan/, 'CHI PHÍ THEO PHÒNG BAN'], [/^AccSoft_BCTC/, 'BÁO CÁO TÀI CHÍNH'], [/^AccSoft_BaoCaoKiemTra/, 'BÁO CÁO KIỂM TRA DỮ LIỆU HẠCH TOÁN'], [/^AccSoft_BaoCaoRuiRo/, 'BÁO CÁO RỦI RO HẠCH TOÁN'],
  [/^AccSoft_CanKhacPhuc/, 'DANH SÁCH LỖI CẦN KHẮC PHỤC'], [/^AccSoft_LoiNhapLieu/, 'DANH SÁCH LỖI NHẬP LIỆU'], [/^AccSoft_NoiBo_SoDu/, 'SỐ DƯ GIAO DỊCH NỘI BỘ'],
  [/^AccSoft_NoiBo_TheoNam/, 'TỔNG HỢP GIAO DỊCH NỘI BỘ THEO NĂM'], [/^AccSoft_NoiBo_ChiTiet/, 'CHI TIẾT GIAO DỊCH NỘI BỘ'], [/^AccSoft_NoiBo_TongHop/, 'TỔNG HỢP GIAO DỊCH NỘI BỘ'],
  [/^AccSoft_NoiBo_DieuChinh/, 'ĐIỀU CHỈNH ĐỐI TƯỢNG NỘI BỘ'], [/^AccSoft_NoiBo/, 'GIAO DỊCH NỘI BỘ'], [/^AccSoft_PhaiThu/, 'PHÂN TÍCH PHẢI THU THEO ĐỐI TƯỢNG'],
  [/^AccSoft_ThanhToanQuocTe/, 'THANH TOÁN CHO ĐỐI TÁC QUỐC TẾ'], [/^AccSoft_TrichTruoc/, 'TRÍCH TRƯỚC – HUỶ TRÍCH CHI PHÍ PHẢI TRẢ'], [/^AccSoft_TuoiHangTonKho/, 'TUỔI HÀNG TỒN KHO'],
  [/^AccSoft_TuoiNo/, 'TUỔI NỢ PHẢI THU – PHẢI TRẢ'],
  [/^AccSoft_DoiChieuHuyTrich/, 'ĐỐI CHIẾU HUỶ TRÍCH – KIỂM TRA TRƯỚC KHI IMPORT ERP'], [/^AccSoft_DoiChieuTrichTruoc/, 'ĐỐI CHIẾU TRÍCH TRƯỚC – KIỂM TRA TRƯỚC KHI IMPORT ERP'], [/^AccSoft_ConPhaiKhacPhuc/, 'DANH SÁCH LỖI CÒN PHẢI KHẮC PHỤC'], [/^AccSoft_BaoCaoKiemTra/, 'BÁO CÁO KẾT QUẢ KIỂM TRA BÚT TOÁN'], [/^AccSoft_KQKD_Mau/, 'KẾT QUẢ KINH DOANH THEO MẪU'], [/^AccSoft_BCTC/, 'BÁO CÁO TÀI CHÍNH'], [/^AccSoft_IFRS16/, 'LỊCH IFRS 16 – HỢP ĐỒNG THUÊ'], [/^AccSoft_IFRS/, 'BÁO CÁO TÀI CHÍNH IFRS'], [/^IFRS16/, 'LỊCH IFRS 16 – HỢP ĐỒNG THUÊ'], [/^AccSoft_ChiPhiViTri/, 'CHI PHÍ THEO VỊ TRÍ'], [/^AccSoft_ChiPhiXe/, 'CHI PHÍ THEO XE'], [/^AccSoft_ChiPhiPhongBan/, 'CHI PHÍ THEO PHÒNG BAN'], [/^BC_PhongBan/, 'BÁO CÁO CHI PHÍ PHÒNG BAN'], [/^BC_DauTu_TheoBoPhan/, 'BÁO CÁO ĐẦU TƯ THEO BỘ PHẬN'], [/^DAUTU_/, 'KẾ HOẠCH – THỰC HIỆN ĐẦU TƯ'], [/^PhanTich_TK_Thue/, 'PHÂN TÍCH TÀI KHOẢN THEO KỲ'], [/^Thue_DangXem/, 'PHÂN TÍCH TÀI KHOẢN – DỮ LIỆU ĐANG XEM'], [/^Thue_TNDN_HoanLai/, 'THUẾ TNDN & THUẾ HOÃN LẠI'], [/^KetQuaHoatDong/, 'KẾT QUẢ HOẠT ĐỘNG'], [/^ToTrinh_NganSach/, 'NGÂN SÁCH CÒN LẠI – TỜ TRÌNH'], [/^KH_TH_ChiPhi/, 'KẾ HOẠCH – THỰC HIỆN CHI PHÍ'], [/^KH_CP/, 'KẾ HOẠCH CHI PHÍ'], [/^QuyKhenThuongPhucLoi/, 'QUỸ KHEN THƯỞNG – PHÚC LỢI'], [/^AccSoft_DuBaoThang/, 'DỰ BÁO TÀI CHÍNH THEO THÁNG'], [/^AccSoft_DuBaoNoiBo/, 'DỰ BÁO GIAO DỊCH NỘI BỘ'], [/^AccSoft_DuBao/, 'DỰ BÁO TÀI CHÍNH'], [/^AccSoft_DanhMucNhanVien/, 'DANH MỤC NHÂN VIÊN'], [/^AccSoft_CongNoTamUng/, 'CÔNG NỢ TẠM ỨNG THEO NHÂN VIÊN'], [/^DoiChieuTamUng/, 'ĐỐI CHIẾU CÔNG NỢ TẠM ỨNG'], [/^AccSoft_ChuNhaTram/, 'DANH SÁCH CHỦ NHÀ TRẠM'], [/^AccSoft_CongNo1388/, 'CÔNG NỢ PHẢI THU 1388'], [/^AccSoft_DoiChieuHoaDon/, 'ĐỐI CHIẾU HOÁ ĐƠN 138812'], [/^AccSoft_TaiSan_KhauHao/, 'TÀI SẢN & KHẤU HAO'], [/^AccSoft_DongTienThanhToan/, 'DÒNG TIỀN THANH TOÁN'], [/^AccSoft_HopDongSapHetHan/, 'HỢP ĐỒNG THUÊ SẮP HẾT HẠN'], [/^AccSoft_TraTruoc/, 'CHI PHÍ TRẢ TRƯỚC 242'], [/^AccSoft_TramCanThanhToan/, 'TRẠM CẦN THANH TOÁN'], [/^SaoKe/, 'SỔ SAO KÊ NGÂN HÀNG'], [/^Bank_Statement/, 'BANK STATEMENT'], [/^BaoCao_LoiDongTien/, 'LỖI DÒNG TIỀN THEO NHÂN VIÊN'], [/^CashFlow_Errors/, 'CASH FLOW ERRORS BY EMPLOYEE'], [/^AccSoft_CongNo/, 'CÔNG NỢ']];
// File dùng để nạp lại vào ứng dụng / ERP → giữ nguyên định dạng thô
const RAW = /^AccSoft_MauSoDuDauKy|^AccSoft_MauGanMaTaiSan|^DANH_MUC/i;

const dmy = s => s.split('-').reverse().join('/');
function subtitle(name) {
  const base = String(name).replace(/\.xlsx?$/i, '').replace(/^AccSoft_/, '');
  // ngày / tháng trong tên file: 2026-10-31 · 20261031 · 2026-10 · 202610 (không đọc lấn sang số kế tiếp; tháng 1–12, ngày 1–31)
  const ds = []; for (const m of base.matchAll(/(?<!\d)(\d{4})(-?)(\d{2})(?:\2(\d{2}))?(?!\d)/g)) { const y = +m[1], mo = +m[3], d = m[4] ? +m[4] : 0;
    if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || (m[4] && (d < 1 || d > 31))) continue; ds.push(m[4] ? `${m[4]}/${m[3]}/${m[1]}` : `${m[3]}/${m[1]}`); }
  if (!ds.length) { const y = base.match(/(?<!\d)(20\d\d)(?!\d)/); if (y) return `Năm ${y[1]}`; }
  return ds.length === 2 ? `Kỳ báo cáo: ${ds[0]} – ${ds[1]}` : ds.length === 1 ? `Tại: ${ds[0]}` : '';
}
const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const serial = v => { const [y, m, d] = v.split('-').map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5; };
const CNT = /^(số (dòng|lần|tk|khoản|đối tượng|công ty|chứng từ|mặt hàng|bút toán|lỗi|tháng|giao dịch)|sl\b|số lượng|line$|tuổi|ngày quá hạn|số ngày)/i;
const NOFMT = /^(năm|tháng|kỳ|mã|tk|số hiệu|tài khoản|line|stt|no\.?)$|^(năm|kỳ|tháng|year|period|stt)\b/i;
const F_AMT = '#,##0.00;[Red]-#,##0.00;"-"', F_CNT = '#,##0;[Red]-#,##0;"-"', F_QTY = '#,##0.##;[Red]-#,##0.##;"-"', F_PCT = '0.0%', F_DATE = 'dd/mm/yyyy';
const totalRow = r => { const t = r.filter(x => typeof x === 'string' && x.trim()).slice(0, 3).join(' ').trim(); const f = r.find(x => typeof x === 'string' && x.trim()) || ''; return /^(tổng|cộng|total)/i.test(t) || (f.length > 10 && /\s/.test(f) && f === f.toUpperCase() && /[A-ZÀ-Ỹ]/.test(f) && !/_/.test(f)); };

// Dựng lại từng sheet: 3 dòng tiêu đề + 1 dòng trống + dòng tiêu đề cột (dòng 5) + dữ liệu
function prettify(wb, fileName) {
  if (RAW.test(fileName)) return wb;
  const title = (TITLE.find(([re]) => re.test(fileName)) || [, 'BÁO CÁO ACCSOFT'])[1], sub = subtitle(fileName);
  const now = new Date(), stamp = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const names = [], sheets = {}, meta = {};
  for (const sn of wb.SheetNames) {
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: null, blankrows: false });
    const vn = (SHEET_VN[sn] || sn).slice(0, 31); let name = vn, k = 2; while (names.includes(name)) name = vn.slice(0, 28) + ' ' + k++;
    names.push(name);
    const head = (aoa[0] || []).map(h => h == null ? '' : String(h)), body = aoa.slice(1), nc = Math.max(head.length, ...body.map(r => r.length), 1);
    // Biểu mẫu (biên bản, tờ trình, mẫu báo cáo…): dòng 1 chỉ có tên biểu mẫu, bảng có nhiều cột → giữ nguyên bố cục, chỉ định dạng (không chèn tiêu đề, không coi dòng 1 là tiêu đề cột)
    if (nc > 1 && head.filter(x => x.trim()).length === 1 && String(head[0] || '').trim()) { const r = formify(aoa, nc); sheets[name] = r.ws; meta[name] = r.meta; continue; }
    // Kiểu dữ liệu theo cột
    const kind = Array.from({ length: nc }, (_, c) => { const h = head[c] || '', vals = body.map(r => r[c]).filter(v => v != null && v !== '');
      if (!vals.length) return 'txt'; if (vals.every(isDate)) return 'date'; if (!vals.every(v => typeof v === 'number')) return 'txt';
      if (/%/.test(h)) return vals.every(v => Math.abs(v) <= 5) ? 'pct' : 'amt'; if (NOFMT.test(h.trim())) return 'raw';
      if (/^sl\b|số lượng/i.test(h)) return 'qty'; if (CNT.test(h)) return 'cnt'; return vals.every(v => Number.isInteger(v)) && /số|count|n$/i.test(h) && !/tiền|dư|phát sinh|giá trị|doanh|chi phí|phải|thu|trả/i.test(h) ? 'cnt' : 'amt'; });
    const rows = [[title], [(SHEET_VN[sn] || sn) + (sub ? ' · ' + sub : '')], [`Lập bởi AccSoft lúc ${stamp} · Đơn vị tiền: theo dữ liệu hạch toán`], [], head.concat(Array(nc - head.length).fill(''))];
    const tot = new Set();
    body.forEach((r, i) => { const row = Array.from({ length: nc }, (_, c) => r[c] ?? null); if (totalRow(row)) { tot.add(6 + i); for (let c = 0; c < nc; c++) if (row[c] == null) row[c] = ''; } rows.push(row); });
    const ws = XLSX.utils.aoa_to_sheet(rows);
    for (let i = 0; i < body.length; i++) for (let c = 0; c < nc; c++) { const a = XLSX.utils.encode_cell({ r: 5 + i, c }), cell = ws[a]; if (!cell) continue;
      const kd = kind[c]; if (kd === 'date' && isDate(cell.v)) { cell.t = 'n'; cell.v = serial(cell.v); cell.z = F_DATE; }
      else if (cell.t === 'n') cell.z = kd === 'pct' ? F_PCT : kd === 'cnt' ? F_CNT : kd === 'qty' ? F_QTY : kd === 'raw' ? undefined : F_AMT; }
    // độ rộng cột
    ws['!cols'] = Array.from({ length: nc }, (_, c) => { let w = String(head[c] || '').length + 2;
      for (const r of body.slice(0, 3000)) { const v = r[c]; if (v == null) continue; const l = typeof v === 'number' ? (kind[c] === 'raw' ? String(v).length : Math.abs(v).toFixed(2).length + Math.floor(Math.abs(v).toFixed(0).length / 3) + 2) : isDate(v) ? 10 : String(v).length; if (l > w) w = l; }
      return { wch: Math.max(8, Math.min(kind[c] === 'txt' ? 60 : 22, w + 1)) }; });
    if (body.length && head.some(Boolean)) ws['!autofilter'] = { ref: `A5:${XLSX.utils.encode_col(nc - 1)}${5 + body.length}` };
    sheets[name] = ws; meta[name] = { tot, nc, last: 5 + body.length };
  }
  const out = XLSX.utils.book_new(); for (const n of names) XLSX.utils.book_append_sheet(out, sheets[n], n);
  out.__fmt = meta; return out;
}

// Biểu mẫu: số tiền #,##0.00; ngày yyyy-mm-dd → ngày; độ rộng cột theo nội dung; gộp ô tên biểu mẫu; ghi nhận dòng tiêu đề / nhãn để in đậm
function formify(aoa, nc) {
  const rows = aoa.map(r => Array.from({ length: nc }, (_, c) => r[c] ?? null)), ws = XLSX.utils.aoa_to_sheet(rows), bold = new Set(), heads = new Set();
  rows.forEach((r, i) => { const t = r.filter(v => v != null && v !== ''), txt = t.filter(v => typeof v === 'string');
    // dòng toàn chữ in hoa (mục lớn, chữ ký) hoặc dòng tiêu đề bảng ngay trên các dòng có số → in đậm
    if (txt.length && txt.every(v => v === v.toUpperCase() && /[A-ZÀ-Ỹ]/.test(v))) bold.add(i + 1);
    if (txt.length >= 3 && txt.length === t.length && rows[i + 1] && rows[i + 1].some(v => typeof v === 'number')) heads.add(i + 1);
    r.forEach((v, c) => { const a = XLSX.utils.encode_cell({ r: i, c }), cell = ws[a]; if (!cell) return;
      if (isDate(v)) { cell.t = 'n'; cell.v = serial(v); cell.z = F_DATE; } else if (cell.t === 'n') cell.z = Number.isInteger(v) && Math.abs(v) < 10000 && /năm|year|stt|no\.?$/i.test(String(rows[0][c] || '')) ? undefined : F_AMT; }); });
  ws['!cols'] = Array.from({ length: nc }, (_, c) => { let w = 6; for (const r of rows.slice(1, 3000)) { const v = r[c]; if (v == null || v === '') continue; if (r.filter(x => x != null && x !== '').length < 2) continue; /* câu dài 1 ô tràn sang phải, không nới cột */
      const l = typeof v === 'number' ? Math.abs(v).toFixed(2).length + Math.floor(Math.abs(v).toFixed(0).length / 3) + 2 : isDate(v) ? 10 : Math.min(String(v).length, 60); if (l > w) w = l; }
    return { wch: Math.max(8, Math.min(60, w + 2)) }; });
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: nc - 1 } }];
  return { ws, meta: { form: true, bold, heads, nc, last: rows.length } };
}

// Chuẩn in: co vừa 1 trang theo chiều ngang (dài thì sang trang dọc), khổ ngang nếu nhiều cột, lề hẹp
function printFit(x, land) {
  if (!/<sheetPr/.test(x)) x = x.replace(/(<worksheet[^>]*>)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'); else x = x.replace(/<sheetPr([^>]*)\/>/, '<sheetPr$1><pageSetUpPr fitToPage="1"/></sheetPr>');
  x = x.replace(/<pageMargins[^>]*\/>/, '').replace(/<pageSetup[^>]*\/>/, '');
  const ps = `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${land ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>`;
  // vị trí hợp lệ theo chuẩn OOXML (CT_Worksheet): pageMargins, pageSetup đứng sau sheetData / autoFilter / mergeCells / conditionalFormatting / dataValidations / hyperlinks / printOptions
  // và TRƯỚC headerFooter, rowBreaks, colBreaks, customProperties, cellWatches, ignoredErrors, smartTags, drawing, legacyDrawing, …, tableParts, extLst.
  // SheetJS luôn ghi <ignoredErrors> (số lưu dạng chữ) → chèn sau nó là sai thứ tự, Excel báo "We found a problem with some content" (5.28.1).
  const m = x.match(/<(headerFooter|rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b/);
  return m ? x.replace(m[0], ps + m[0]) : x.replace('</worksheet>', ps + '</worksheet>');
}

// Chèn kiểu chữ vào gói xlsx đã ghi
function stylize(buf, wb) {
  if (!wb || !wb.__fmt) return buf;
  const z = XLSX.CFB.read(buf, { type: 'buffer' }), get = p => { const f = XLSX.CFB.find(z, p); return f ? Buffer.from(f.content).toString('utf8') : null; };
  const put = (p, s) => { const f = XLSX.CFB.find(z, p); f.content = Buffer.from(s, 'utf8'); f.size = f.content.length; };
  let st = get('/xl/styles.xml'); if (!st) return buf;
  const grab = tag => { const m = st.match(new RegExp(`<${tag} count="(\\d+)">([\\s\\S]*?)</${tag}>`)); return { n: +m[1], body: m[2] }; };
  const fonts = grab('fonts'), fills = grab('fills'), borders = grab('borders'), xfs = grab('cellXfs');
  const F0 = fonts.n, newFonts = ['<font><b/><sz val="11"/><color rgb="FF101828"/><name val="Calibri"/><family val="2"/></font>', '<font><b/><sz val="15"/><color rgb="FFFA4700"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>', '<font><i/><sz val="10"/><color rgb="FF667085"/><name val="Calibri"/><family val="2"/></font>', '<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>'];
  const FB = F0, FT = F0 + 1, FW = F0 + 2, FI = F0 + 3, FN = F0 + 4;
  const L0 = fills.n, newFills = ['<fill><patternFill patternType="solid"><fgColor rgb="FFFA4700"/><bgColor indexed="64"/></patternFill></fill>', '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF1EB"/><bgColor indexed="64"/></patternFill></fill>'];
  const LH = L0, LT = L0 + 1, B0 = borders.n, BD = B0;
  const newBorders = ['<border><left style="thin"><color rgb="FFD0D5DD"/></left><right style="thin"><color rgb="FFD0D5DD"/></right><top style="thin"><color rgb="FFD0D5DD"/></top><bottom style="thin"><color rgb="FFD0D5DD"/></bottom><diagonal/></border>'];
  const xfList = xfs.body.match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g) || [], added = [], cache = new Map();
  const numOf = i => +((xfList[i] || '').match(/numFmtId="(\d+)"/) || [, 0])[1];
  const mk = (num, font, fill, border, align) => { const k = [num, font, fill, border, align].join('|'); if (cache.has(k)) return cache.get(k);
    const x = `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${align ? ' applyAlignment="1">' + align + '</xf>' : '/>'}`;
    const id = xfList.length + added.length; added.push(x); cache.set(k, id); return id; };
  const S_T = mk(0, FT, 0, 0, ''), S_S = mk(0, FI, 0, 0, ''), S_H = mk(0, FW, LH, BD, '<alignment horizontal="center" vertical="center" wrapText="1"/>');
  st = st.replace(/<fonts count="\d+">[\s\S]*?<\/fonts>/, `<fonts count="${F0 + newFonts.length}">${fonts.body}${newFonts.join('')}</fonts>`)
    .replace(/<fills count="\d+">[\s\S]*?<\/fills>/, `<fills count="${L0 + newFills.length}">${fills.body}${newFills.join('')}</fills>`)
    .replace(/<borders count="\d+">[\s\S]*?<\/borders>/, `<borders count="${B0 + newBorders.length}">${borders.body}${newBorders.join('')}</borders>`);
  wb.SheetNames.forEach((n, i) => {
    const p = `/xl/worksheets/sheet${i + 1}.xml`, m = wb.__fmt[n]; let x = get(p); if (!x || !m) return;
    if (m.form) { x = x.replace(/<c r="([A-Z]+)(\d+)"([^>]*?)(\/?)>/g, (all, col, rs, attrs, sc) => { const r = +rs, s0 = +((attrs.match(/\ss="(\d+)"/) || [, 0])[1]), a = attrs.replace(/\ss="\d+"/, '');
        const s = r === 1 ? S_T : m.heads.has(r) ? S_H : m.bold.has(r) ? mk(numOf(s0), FB, 0, 0, '') : numOf(s0) ? mk(numOf(s0), FN, 0, 0, '') : null; return s == null ? all : `<c r="${col}${rs}"${a} s="${s}"${sc}>`; });
      x = x.replace(/<sheetView workbookViewId="0"\s*\/>/, '<sheetView workbookViewId="0" showGridLines="0"/>').replace(/(<row r="1")/, '$1 ht="26" customHeight="1"'); x = printFit(x, m.nc > 6); put(p, x); return; }
    x = x.replace(/<c r="([A-Z]+)(\d+)"([^>]*?)(\/?)>/g, (all, col, rs, attrs, sc) => { const r = +rs, s0 = +((attrs.match(/\ss="(\d+)"/) || [, 0])[1]), a = attrs.replace(/\ss="\d+"/, '');
      let s; if (r === 1) s = S_T; else if (r === 2 || r === 3) s = S_S; else if (r === 5) s = S_H; else if (r > 5 && r <= m.last) s = m.tot.has(r) ? mk(numOf(s0), FB, LT, BD, '') : mk(numOf(s0), FN, 0, BD, numOf(s0) === 0 ? '<alignment vertical="top" wrapText="0"/>' : '');
      else return all; return `<c r="${col}${rs}"${a} s="${s}"${sc}>`; });
    x = x.replace(/<sheetView workbookViewId="0"\s*\/>/, '<sheetView workbookViewId="0" showGridLines="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A6" sqref="A6"/></sheetView>');
    x = printFit(x, m.nc > 6);
    x = x.replace(/(<row r="5")/, '$1 ht="32" customHeight="1"').replace(/(<row r="1")/, '$1 ht="24" customHeight="1"');
    put(p, x);
  });
  st = st.replace(/<cellXfs count="\d+">[\s\S]*?<\/cellXfs>/, `<cellXfs count="${xfList.length + added.length}">${xfList.join('')}${added.join('')}</cellXfs>`);
  put('/xl/styles.xml', st);
  return Buffer.from(XLSX.CFB.write(z, { type: 'buffer', fileType: 'zip', compression: true }));
}
module.exports = { prettify, stylize, RAW };
