'use strict';
// Xuất "Quy trình thu – chi" ra Excel theo bố cục mẫu: Biểu 01 (luồng thu – chi), Biểu 02 (thống kê chi theo nhóm), Chi tiết GD chi.
const ExcelJS = require('exceljs');
const thin = { style: 'thin', color: { argb: 'FF98A2B3' } }, BOX = { top: thin, left: thin, bottom: thin, right: thin };
const HEAD = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDE7DC' } }, SEC = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F4F7' } }, SUB = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAFAFB' } };
const NUM = '#,##0.00;[Red]-#,##0.00;"-"', INT = '#,##0;[Red]-#,##0;"-"';
const dmy = d => /^\d{4}-\d{2}-\d{2}/.test(d || '') ? d.slice(0, 10).split('-').reverse().join('/') : (d || '');
const f0 = v => (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }), f1 = v => (+v || 0).toFixed(1);

function put(ws, r, vals, o = {}) {
  vals.forEach((v, i) => { const c = ws.getCell(r, i + 1); if (v !== undefined) c.value = v; c.border = BOX;
    c.alignment = { vertical: 'top', wrapText: true, ...(o.center && o.center.includes(i) ? { horizontal: 'center' } : {}) };
    if (o.fmt && o.fmt[i]) c.numFmt = o.fmt[i]; if (o.bold) c.font = { bold: true }; if (o.fill) c.fill = o.fill; });
}
function head(ws, r, labels) { labels.forEach((t, i) => { const c = ws.getCell(r, i + 1); c.value = t; c.font = { bold: true }; c.fill = HEAD; c.border = BOX; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; }); ws.getRow(r).height = 48; }
function title(ws, t, sub, n) { ws.mergeCells(1, 1, 1, n); ws.getCell(1, 1).value = t; ws.getCell(1, 1).font = { bold: true, size: 14 }; ws.getCell(1, 1).alignment = { horizontal: 'center' };
  ws.mergeCells(2, 1, 2, n); ws.getCell(2, 1).value = sub; ws.getCell(2, 1).font = { italic: true }; ws.getCell(2, 1).alignment = { horizontal: 'center', wrapText: true }; ws.getRow(2).height = 30; }

async function build(R, o = {}) {
  const wb = new ExcelJS.Workbook(); wb.creator = 'AccSoft';
  const T = R.texts || { b01: {}, b02: {} }, t1 = k => T.b01[k] || {}, L = o.label || `${dmy(R.from)} – ${dmy(R.to)}`, unit = o.unit || (T.b01._unit && T.b01._unit.c) || '';
  const sub = `${unit ? 'Đơn vị: ' + unit + ' – ' : ''}Kỳ số liệu: ${dmy(R.from)} – ${dmy(R.to)} (${R.days} ngày, ${f1(R.weeks)} tuần) – Nguồn: dữ liệu hạch toán – Đơn vị tiền: USD${R.noDep ? ' – Không gồm gửi tiền có kỳ hạn' : ''}`;
  const opt = { pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } };

  /* Biểu 01 */
  { const ws = wb.addWorksheet('Bieu 01', { ...opt, views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
    ws.columns = [6, 22, 28, 60, 36, 13, 17, 50, 50].map(w => ({ width: w }));
    title(ws, `BIỂU 01: TỔNG HỢP LUỒNG THU - CHI (${L.toUpperCase()})`, sub, 9);
    head(ws, 3, ['STT', 'Phạm vi', 'Nghiệp vụ Thu/Chi', 'Các đầu mối tham gia vào quy trình', 'Các hệ thống tham gia vào quy trình', 'Số lượng giao dịch', 'Tổng giá trị giao dịch (USD)', 'Đánh giá nguy cơ rủi ro', 'Đề xuất giải pháp']);
    const fm = [null, null, null, null, null, INT, NUM];
    let r = 4; put(ws, r, ['I', 'Chuyên thu', '', '', '', '', '', '', ''], { bold: true, fill: SEC }); r++;
    for (const x of R.b01.thu) { if (x.g === 'Thu khác' && !x.n) continue; const t = t1('thu|' + x.g); put(ws, r, ['-', x.g, t.c || '', t.d || '', t.e || '', x.n, x.a, t.h || '', t.i || ''], { fmt: fm, center: [0] }); r++; }
    put(ws, r, ['II', 'Hình thức chi', '', '', '', '', '', '', ''], { bold: true, fill: SEC }); r++;
    const tots = [];
    for (const M of R.b01.chi) { const t = t1(M.m + '|Cộng');
      if (!M.total.n) { const tn = Object.entries(T.b01).find(([k]) => k.startsWith(M.m + '|') && k !== M.m + '|Cộng'), u = tn ? tn[1] : {};
        put(ws, r, ['-', M.m, (tn && tn[0].split('|')[1]) || 'Chưa phát sinh', u.d || t.d || '—', u.e || t.e || '', 0, 0, u.h || t.h || '', u.i || t.i || ''], { fmt: fm, center: [0] }); tots.push(r); r++; continue; }
      const top = r, rows = M.rows.filter(x => x.n || T.b01[M.m + '|' + x.nv]); r++;
      for (const x of rows) { const u = t1(M.m + '|' + x.nv); put(ws, r, ['', '', x.nv, u.d || (x.n ? 'Theo luồng chung của hình thức (dòng Cộng)' : ''), u.e || (x.n ? 'Như trên' : ''), x.n || null, x.n ? x.a : null, u.h || '', u.i || ''], { fmt: fm }); r++; }
      put(ws, top, ['-', M.m, 'Cộng', t.d || '', t.e || '', M.total.n, rows.length ? { formula: `SUM(G${top + 1}:G${r - 1})`, result: M.total.a } : M.total.a, t.h || '', t.i || ''], { fmt: fm, bold: true, fill: SUB, center: [0] });
      tots.push(top); }
    put(ws, r, ['', 'TỔNG CHI (II)', '', '', '', { formula: tots.map(x => 'F' + x).join('+'), result: R.b01.tot.n }, { formula: tots.map(x => 'G' + x).join('+'), result: R.b01.tot.a }, '', ''], { fmt: fm, bold: true, fill: SEC });
    ws.getCell(r + 2, 2).value = 'Ghi chú: Số lượng giao dịch = số chứng từ tiền (gộp các dòng hạch toán cùng chứng từ); dòng "Cộng" đếm chứng từ riêng biệt của hình thức chi. Không gồm chuyển tiền nội bộ giữa quỹ / ngân hàng.';
    ws.getCell(r + 2, 2).font = { italic: true }; ws.B01_TOT = r; wb._b01tot = r; }

  /* Biểu 02 */
  { const ws = wb.addWorksheet('Bieu 02', { ...opt, views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
    ws.columns = [26, 44, 12, 12, 18, 15, 26, 14, 16, 36].map(w => ({ width: w }));
    title(ws, `BIỂU 02: THỐNG KÊ SỐ LIỆU CHI THEO NHÓM GIAO DỊCH (${L.toUpperCase()})`, sub, 10);
    head(ws, 3, ['Nghiệp vụ chi', 'Đối tượng/khách hàng', 'Cá nhân/Tổ chức', 'Số lượng giao dịch', 'Tổng giá trị thanh toán (USD)', 'Bình Quân/giao dịch (USD)', 'Bình quân ngày, tuần', 'Giá trị giao dịch thấp nhất (USD)', 'Giá trị giao dịch lớn nhất (USD)', 'Đề xuất ngưỡng kiểm soát (USD/giao dịch)']);
    const H = T.b02._hdr || {}; put(ws, 4, ['', '', '', '', '', '', H.g || 'Áp dụng các giao dịch thanh toán cho chu kỳ ngắn: phí bán hàng, hoa hồng,…', '', '', H.j || 'Giá trị giao dịch vượt ngưỡng thì cần có luồng phê duyệt khác với luồng thông thường'], { fill: SUB });
    let r = 5; const r0 = r;
    for (const x of R.b02) { const u = T.b02[x.key] || {};
      put(ws, r, [x.grp, u.b || x.top.map(t => t.bp).filter(Boolean).slice(0, 3).join('; '), x.pt, x.n, x.a, { formula: `IFERROR(E${r}/D${r},0)`, result: x.avg },
        `Ngày: ${f1(x.perDayN)} GD – ${f0(x.perDayA)}\nTuần: ${f1(x.perWeekN)} GD – ${f0(x.perWeekA)}`, x.min, x.max, u.j || (x.thr ? `>${f0(x.thr)} (P95 ≈ ${f0(x.p95)})` : '')],
        { fmt: [null, null, null, INT, NUM, NUM, null, NUM, NUM], center: [2] }); r++; }
    put(ws, r, ['TỔNG CỘNG', '', '', { formula: `SUM(D${r0}:D${r - 1})`, result: R.b01.tot.n }, { formula: `SUM(E${r0}:E${r - 1})`, result: R.b01.tot.a }, { formula: `IFERROR(E${r}/D${r},0)` }, '', '', '', ''], { fmt: [null, null, null, INT, NUM, NUM], bold: true, fill: SEC });
    ws.getCell(r + 1, 4).value = 'Chênh lệch với Biểu 01:'; ws.getCell(r + 1, 5).value = { formula: `E${r}-'Bieu 01'!G${wb._b01tot}`, result: 0 }; ws.getCell(r + 1, 5).numFmt = NUM; ws.getCell(r + 1, 4).font = { italic: true };
    const notes = (T.b02._notes && T.b02._notes.c) || ['- Ngưỡng đề xuất = phân vị 95% giá trị từng giao dịch của nhóm, làm tròn lên (1 / 2 / 5 × 10ⁿ); giao dịch vượt ngưỡng cần thêm cấp phê duyệt ngoài luồng thông thường.', '- Giá trị thấp nhất / lớn nhất tính theo từng giao dịch, sau khi gộp các dòng hạch toán của cùng giao dịch trong nhóm.', "- Nhóm 'Khác' tách chi tiết: tạm ứng, chia lợi nhuận/cổ tức, phí ngân hàng." + (R.noDep ? ' Không bao gồm gửi tiền có kỳ hạn.' : '')].join('\n');
    ws.getCell(r + 3, 1).value = 'Ghi chú:'; ws.getCell(r + 3, 1).font = { bold: true };
    notes.split('\n').forEach((t, i) => { ws.mergeCells(r + 4 + i, 1, r + 4 + i, 10); ws.getCell(r + 4 + i, 1).value = t; ws.getCell(r + 4 + i, 1).alignment = { wrapText: true }; }); }

  /* Chi tiết */
  { const ws = wb.addWorksheet('Chi tiet GD chi', { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = [12, 18, 20, 28, 14, 40, 16, 34, 10, 10, 60].map(w => ({ width: w }));
    head(ws, 1, ['Ngày', 'Hình thức chi', 'Nghiệp vụ chi', 'Nhóm chi tiết', 'Cá nhân/Tổ chức', 'Đối tượng', 'Giá trị (USD)', 'Mã GD (Record)', 'TK Nợ', 'TK Có', 'Diễn giải']); ws.getRow(1).height = 30;
    let r = 2; for (const x of R.detail) { const d = /^\d{4}-\d{2}-\d{2}/.test(x.d) ? new Date(x.d.slice(0, 10) + 'T00:00:00Z') : x.d;
      const row = ws.getRow(r++); row.values = [d, x.m, x.nv, x.grp, x.pt, x.bp, x.a, x.k, x.ca, x.cash, x.ds]; row.getCell(1).numFmt = 'dd/mm/yyyy'; row.getCell(7).numFmt = NUM; }
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, r - 1), column: 11 } }; }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
module.exports = { build };
