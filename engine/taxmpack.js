'use strict';
// Bộ kê khai thuế tháng (bản mềm) theo mẫu nộp hằng tháng: mỗi bảng kê 1 file Excel – dựng từ model taxm.pack(ym) (đã gồm chỉnh tay):
//   YYYY_MM_FORM (tờ khai tổng hợp) / PITR / PITNR / LIST_WHTD / LIST_WHTC / LIST_WHTO (+ WHT khác nếu có dòng) / SERVICE_TAX / CIT.
// Bố cục giữ đúng mẫu (dòng 1 tiêu đề, dòng 2 tiêu đề cột, dữ liệu từ dòng 3, dòng Total, dòng ký) – chỉ thêm định dạng: font, nền tiêu đề, cố định dòng, in vừa trang.
const ExcelJS = require('exceljs');
const thin = { style: 'thin', color: { argb: 'FF7F7F7F' } }, BOX = { top: thin, left: thin, bottom: thin, right: thin };
const NUM = '#,##0.00;[Red]-#,##0.00', FONT = { name: 'Arial', size: 10 }, B = { ...FONT, bold: true };
const HEAD = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } }, TOT = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } }, SEC = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3864' } };
const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100, dt = d => d ? new Date(d + 'T00:00:00Z') : null, L = n => String.fromCharCode(64 + n), s = v => String(v ?? '').trim();

function book() { const wb = new ExcelJS.Workbook(); wb.creator = 'AccSoft'; wb.created = new Date(); return wb; }
// bảng kê: TIN | ID | (Date) | Base | Amount | Exemption Code | Exemption Amount | Partner
function list(d) {
  const wb = book(), ws = wb.addWorksheet(d.sheet, { views: [{ state: 'frozen', ySplit: 2, showGridLines: false }] }), C = d.cols, n = C.length;
  ws.columns = C.map(c => ({ width: c[3] }));
  ws.mergeCells(1, 1, 1, n); Object.assign(ws.getCell(1, 1), { value: d.title, font: { ...B, size: 12 }, alignment: { horizontal: 'center', vertical: 'middle' } }); ws.getRow(1).height = 24;
  C.forEach((c, i) => Object.assign(ws.getCell(2, i + 1), { value: c[1], font: B, fill: HEAD, border: BOX, alignment: { horizontal: 'center', vertical: 'middle', wrapText: true } })); ws.getRow(2).height = 32;
  const rows = d.rows.filter(x => !x.del); let r = 3;
  for (const x of rows) { C.forEach(([f, , t], i) => { const c = ws.getCell(r, i + 1), v = x[f];
      c.value = t === 'num' ? (+v || 0) : t === 'date' ? dt(v) : t === 'int' ? x.no : (s(v) || null); c.border = BOX; c.font = FONT;
      if (t === 'num') c.numFmt = NUM; if (t === 'date') { c.numFmt = 'dd/mm/yyyy'; c.alignment = { horizontal: 'center' }; } if (t === 'int' || f === 'tin' || f === 'code') c.alignment = { horizontal: 'center' }; }); r++; }
  const s0 = 3, s1 = r - 1;
  C.forEach(([f, , t], i) => { const c = ws.getCell(r, i + 1); c.border = { ...BOX, top: { style: 'thin' }, bottom: { style: 'double' } }; c.fill = TOT; c.font = B;
    if (i === 0) c.value = 'Total'; else if (t === 'num') { c.numFmt = NUM; c.value = rows.length ? { formula: `SUM(${L(i + 1)}${s0}:${L(i + 1)}${s1})`, result: r2(rows.reduce((a, x) => a + (+x[f] || 0), 0)) } : 0; }
    else if (f === 'code') { c.value = 0; c.alignment = { horizontal: 'center' }; } });
  r += 3; const sg = ws.getRow(r); sg.getCell(1).value = 'Prepared By'; sg.getCell(4).value = 'CFO'; sg.getCell(n).value = 'CEO'; sg.font = B;
  ws.pageSetup = { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }, printTitlesRow: '2:2' };
  ws.headerFooter = { oddFooter: '&L&8' + d.file.replace(/\.xlsx$/, '') + '&R&8Page &P / &N' };
  return wb;
}
// Tờ khai tổng hợp (CONSOLIDATED MONTHLY TAXES FORM) – số lấy từ các bảng kê đã chỉnh
function formBook(P) {
  const f = P.docs.find(d => d.id === 'FORM').form, wb = book(), ws = wb.addWorksheet('FORM', { views: [{ showGridLines: false }] });
  ws.columns = [{ width: 46 }, { width: 26 }, { width: 8 }, { width: 18 }, { width: 9 }, { width: 8 }, { width: 20 }];
  let r = 1; const put = (c, v, st = {}) => { const x = ws.getCell(r, c); x.value = v; x.font = FONT; Object.assign(x, st); return x; }, num = (c, v, st = {}) => put(c, v, { numFmt: NUM, border: BOX, ...st });
  const sec = t => { ws.mergeCells(r, 1, r, 7); put(1, t, { font: { ...B, color: { argb: 'FFFFFFFF' } }, fill: SEC, alignment: { vertical: 'middle', indent: 1 } }); ws.getRow(r).height = 20; r++; };
  ws.mergeCells(r, 1, r, 7); put(1, 'CONSOLIDATED MONTHLY TAXES FORM', { font: { ...B, size: 15 }, alignment: { horizontal: 'center' } }); ws.getRow(r).height = 26; r++;
  ws.mergeCells(r, 1, r, 7); put(1, '(FOR TAX PERIODS COMMENCING 1ST JULY 2008 AND LATER)', { font: { ...FONT, italic: true, size: 9 }, alignment: { horizontal: 'center' } }); r += 2;
  for (const [a, b] of [['Month:', `${f.mon}, ${f.year}`], ['TIN:', f.tin], ['Taxpayer Name:', f.company]]) { put(1, a, { font: B }); ws.mergeCells(r, 2, r, 4); put(2, b || '', { border: { bottom: thin } }); r++; }
  r++; sec('1. WAGE INCOME TAX');
  put(1, 'Total gross wages paid during the month'); put(3, 5, { alignment: { horizontal: 'center' } }); num(4, r2(f.gw)); r++;
  put(1, 'Total Wages Income Tax withheld during the month'); put(3, 10, { alignment: { horizontal: 'center' } }); num(4, f.wage, { font: B }); r += 2;
  sec('2. WITHHOLDING TAX');
  ['Payment Type', 'Name & Address of other party', 'Ln No', 'Gross Payments A', 'Rate B', 'Ln No', 'Withholding Tax A x B'].forEach((h, i) => put(i + 1, h, { font: B, fill: HEAD, border: BOX, alignment: { wrapText: true, horizontal: 'center', vertical: 'middle' } })); ws.getRow(r).height = 30; r++;
  for (const w of f.wht) { put(1, w.nm, { border: BOX, alignment: { wrapText: true } }); put(2, w.other, { border: BOX, alignment: { wrapText: true } }); put(3, w.l1, { border: BOX, alignment: { horizontal: 'center' } }); num(4, w.base);
    put(5, w.rate, { numFmt: '0.00%', border: BOX, alignment: { horizontal: 'center' } }); put(6, w.l2, { border: BOX, alignment: { horizontal: 'center' } }); num(7, w.tax); r++; }
  ws.mergeCells(r, 1, r, 5); put(1, 'TOTAL WITHHOLDING TAX (Lines 50, 60, 70, 80, 90, 100, 110 & 120)', { font: B, fill: TOT, border: BOX }); put(6, 130, { font: B, fill: TOT, border: BOX, alignment: { horizontal: 'center' } }); num(7, f.whtT, { font: B, fill: TOT }); r += 2;
  sec('3. SERVICES TAX');
  for (const [nm, ln, v, b] of [['Hotel services', 15, 0], ['Restaurant and bar services', 20, 0], ['Telecommunications services', 30, f.svc.base], ['Total Sales (Add lines 15+20+30)', 35, f.svc.base, 1], [`SERVICES TAX PAYABLE (Multiply Line 35 x ${f.svc.rate}%)`, 40, f.svc.tax, 1]]) {
    put(1, nm, b ? { font: B } : {}); put(3, ln, { alignment: { horizontal: 'center' } }); num(4, v, b ? { font: B } : {}); r++; }
  r++; sec(`4. ANNUAL INCOME TAX INSTALMENT PAYMENTS FOR ${f.mon}, ${f.year}`);
  put(1, 'Total Turnover'); put(3, 10, { alignment: { horizontal: 'center' } }); num(4, f.cit.base); r++;
  put(1, `Total Turnover Multiply by ${f.cit.rate}%`, { font: B }); put(3, 20, { alignment: { horizontal: 'center' } }); num(4, f.cit.tax, { font: B }); r += 2;
  sec('5. PAYMENT ADVICE');
  [['Tax', 1], ['Amount', 4], ['Bank account', 7]].forEach(([h, c]) => put(c, h, { font: B, fill: HEAD, border: BOX, alignment: { horizontal: 'center' } })); r++;
  for (const [a, v, acc] of f.pay) { put(1, a, { border: BOX }); num(4, v); put(7, acc, { border: BOX }); r++; }
  put(1, 'TOTAL PAID', { font: B, fill: TOT, border: BOX }); num(4, f.total, { font: B, fill: TOT, border: { ...BOX, bottom: { style: 'double' } } }); r += 3;
  put(1, 'Prepared By', { font: B }); put(4, 'CFO', { font: B }); put(7, 'CEO', { font: B });
  ws.pageSetup = { orientation: 'portrait', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 } };
  return wb;
}
// trả [[tên file, Buffer]]; ids: chỉ xuất các file này (mặc định: mọi file có dữ liệu / bắt buộc)
async function build(P, ids) {
  const out = [], want = d => ids && ids.length ? ids.includes(d.id) : d.out;
  for (const d of P.docs) if (want(d)) out.push([d.file, Buffer.from(await (d.kind === 'form' ? formBook(P) : list(d)).xlsx.writeBuffer())]);
  return out;
}
module.exports = { build };
