'use strict';
// Mẫu nhập kế hoạch năm (PL01) dạng đơn giản: mỗi năm một sheet "Nhap KH <năm>", chỉ tiêu × 12 tháng.
// build(R) → Buffer xlsx (R = kết quả khPl01: rows, leaf, kh, kh1, Y); parse(wb) → [{year, rows:[{code,label,m[12],note}]}]
const ExcelJS = require('exceljs');
const thin = { style: 'thin', color: { argb: 'FF98A2B3' } }, BOX = { top: thin, left: thin, bottom: thin, right: thin };
const HEAD = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE4D6' } }, GREY = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F4F7' } }, INP = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFBEB' } };
const NUM = '#,##0.00;[Red]-#,##0.00;"-"';
const C0 = 4; // cột T1

async function build(R) {
  const wb = new ExcelJS.Workbook(), leaf = new Set(R.leaf || []);
  for (const [yr, B] of [[R.Y + 1, R.kh1], [R.Y, R.kh]]) {
    const ws = wb.addWorksheet('Nhap KH ' + yr, { views: [{ state: 'frozen', xSplit: 3, ySplit: 5 }] });
    ws.getCell(1, 1).value = 'MẪU NHẬP KẾ HOẠCH NĂM – PL01 CHỈ TIÊU TÀI CHÍNH (USD)'; ws.getCell(1, 1).font = { bold: true, size: 14 };
    ws.getCell(2, 1).value = 'Năm kế hoạch'; ws.getCell(2, 3).value = yr; ws.getCell(2, 3).font = { bold: true, color: { argb: 'FFB42318' } };
    ws.getCell(3, 1).value = 'Chỉ nhập ở dòng "Nhập" (nền vàng), số theo từng tháng T1–T12. Dòng "Tự tính" là dòng tổng – AccSoft tự cộng, không cần nhập. Không đổi cột Mã / Chỉ tiêu, không chèn cột. Ô trống = không có kế hoạch. Nạp lại bằng nút "Nạp KH từ file mẫu".';
    ws.getCell(3, 1).font = { italic: true, color: { argb: 'FF667085' } };
    const H = ['Mã', 'Chỉ tiêu', 'Loại', ...Array.from({ length: 12 }, (_, i) => 'T' + (i + 1) + '/' + yr), 'Cả năm', 'Ghi chú'];
    H.forEach((h, i) => { const c = ws.getCell(5, i + 1); c.value = h; c.font = { bold: true }; c.fill = HEAD; c.border = BOX; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });
    ws.getColumn(1).width = 8; ws.getColumn(2).width = 58; ws.getColumn(3).width = 9; for (let i = 0; i < 12; i++) ws.getColumn(C0 + i).width = 13; ws.getColumn(C0 + 12).width = 15; ws.getColumn(C0 + 13).width = 30;
    let r = 6;
    for (const row of R.rows) {
      const isLeaf = leaf.has(row.k), L = ws.getRow(r);
      L.getCell(1).value = row.code || ''; L.getCell(2).value = (row.lvl > 1 ? '  '.repeat(row.lvl - 1) : '') + row.n; L.getCell(3).value = isLeaf ? 'Nhập' : 'Tự tính';
      if (row.lvl === 1) L.font = { bold: true };
      for (let i = 0; i < 12; i++) { const c = L.getCell(C0 + i), v = isLeaf && B && B.m[i] ? B.m[i][row.k] : null; if (v) c.value = Math.round(v * 100) / 100; c.numFmt = NUM; c.border = BOX; c.fill = isLeaf ? INP : GREY; }
      const y = L.getCell(C0 + 12); y.value = isLeaf ? { formula: `SUM(${colL(C0)}${r}:${colL(C0 + 11)}${r})` } : null; y.numFmt = NUM; y.border = BOX; y.font = { bold: true };
      for (const c of [1, 2, 3, C0 + 13]) { L.getCell(c).border = BOX; if (!isLeaf) L.getCell(c).fill = GREY; }
      L.getCell(C0 + 14).value = row.k; // khoá ẩn để khớp dòng
      r++;
    }
    ws.getColumn(C0 + 14).hidden = true;
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const colL = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };

function parse(wb, val, num) {
  const out = [];
  for (const ws of wb.worksheets) {
    if (!/^nh[aậ]p\s*kh/i.test(ws.name.normalize('NFC'))) continue;
    const yr = num(ws.getCell(2, 3).value) || +((ws.name.match(/(\d{4})/) || [])[1]) || null; if (!yr) continue;
    const rows = [];
    for (let r = 6; r <= ws.rowCount; r++) { const R = ws.getRow(r), label = String(val(R.getCell(2).value) || '').trim(); if (!label) continue;
      const m = Array.from({ length: 12 }, (_, i) => num(R.getCell(C0 + i).value));
      rows.push({ k: String(val(R.getCell(C0 + 14).value) || '').trim(), code: String(val(R.getCell(1).value) || '').trim(), label, m, note: String(val(R.getCell(C0 + 13).value) || '').trim() }); }
    out.push({ year: yr, sheet: ws.name, rows });
  }
  return out;
}
module.exports = { build, parse };
