'use strict';
// Bộ kê khai thuế tháng (bản mềm) theo mẫu nộp hằng tháng: mỗi bảng kê 1 file Excel
//   YYYY_MM_PITR / PITNR / LIST_WHTD / LIST_WHTC / LIST_WHTCS / LIST_WHTO (+ WHT khác nếu có) / SERVICE_TAX / CIT / FORM (tờ khai tổng hợp).
// Bố cục giống mẫu: dòng 1 tiêu đề, dòng 2 tiêu đề cột, dữ liệu, dòng Total, dòng ký "Prepared By – CFO – CEO".
const ExcelJS = require('exceljs');
const thin = { style: 'thin', color: { argb: 'FF000000' } }, BOX = { top: thin, left: thin, bottom: thin, right: thin };
const NUM = '#,##0.00', B = { bold: true }, r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;

function sheet(title, head, widths) {
  const wb = new ExcelJS.Workbook(); wb.creator = 'AccSoft'; const ws = wb.addWorksheet(title.sheet, { views: [{ showGridLines: true }] });
  ws.columns = widths.map(w => ({ width: w })); ws.mergeCells(1, 1, 1, head.length); Object.assign(ws.getCell(1, 1), { value: title.text, font: { bold: true, size: 12 }, alignment: { horizontal: 'center' } });
  head.forEach((h, i) => Object.assign(ws.getCell(2, i + 1), { value: h, font: B, border: BOX, alignment: { horizontal: 'center', vertical: 'middle', wrapText: true } })); ws.getRow(2).height = 30;
  return { wb, ws };
}
const cellAll = (ws, r, vals, fmt = {}) => vals.forEach((v, i) => { const c = ws.getCell(r, i + 1); c.value = v; c.border = BOX; if (fmt[i]) c.numFmt = fmt[i]; });
const sign = (ws, r, cols) => { ws.getCell(r, 1).value = 'Prepared By'; ws.getCell(r, cols[0]).value = 'CFO'; ws.getCell(r, cols[1]).value = 'CEO'; ws.getRow(r).font = B; };
const dt = d => d ? new Date(d + 'T00:00:00Z') : null;

// PIT / Service tax / CIT: TIN | ID | Monthly … | Amount Withheld | Exemption Code | Exemption Amount | Partner
async function simple(L, kind) {
  const P = kind === 'PITR' ? L.pitR : kind === 'PITNR' ? L.pitN : kind === 'SERVICE_TAX' ? L.svc : L.cit;
  const col = kind.startsWith('PIT') ? 'Monthly Salary' : 'Monthly Service Tax';
  const { wb, ws } = sheet({ sheet: kind === 'SERVICE_TAX' ? 'Service Tax' : kind, text: P.title }, ['Withholdee TIN', 'ID (NOT APPLICABLE)', col, 'Amount Withheld', 'Exemption Code', 'Exemption Amount', 'Partner'], [16, 12, 18, 16, 12, 18, 36]);
  let r = 3; const F = { 2: NUM, 3: NUM, 5: NUM };
  for (const x of P.rows) { cellAll(ws, r, [L.tin || null, x.no, kind.startsWith('PIT') ? x.sal : x.base, x.tax, null, x.ex, L.company || null], F); r++; }
  const s0 = 3, s1 = r - 1, RS = { C: kind.startsWith('PIT') ? 'sal' : 'base', D: 'tax', F: 'ex' }, sum = c => P.rows.length ? { formula: `SUM(${c}${s0}:${c}${s1})`, result: r2(P.rows.reduce((a, x) => a + (+x[RS[c]] || 0), 0)) } : 0;
  cellAll(ws, r, ['Total', null, sum('C'), sum('D'), 0, sum('F'), null], F); ws.getRow(r).font = B; r += 2; sign(ws, r, [4, 7]);
  return wb;
}
// WHT: TIN | ID | Withholdings Date | Taxable Income | Amount Withhed | Exemption Code | Exemption Amount | Partner
async function wht(L, w) {
  const { wb, ws } = sheet({ sheet: w.sheet, text: w.title }, ['Withholdee TIN', 'ID (NOT APPLICABLE)', 'Withholdings Date (DD/MM/YYYY)', 'Taxable Income', 'Amount Withhed', 'Exemption Code', 'Exemption Amount', 'Partner'], [14, 12, 16, 16, 14, 12, 16, 48]);
  let r = 3; const F = { 2: 'dd/mm/yyyy', 3: NUM, 4: NUM, 6: NUM };
  for (const x of w.rows) { cellAll(ws, r, [x.tin || null, x.no, dt(x.date), x.base, x.tax, null, x.ex, x.bp || null], F); r++; }
  const s0 = 3, s1 = r - 1, RS = { D: 'base', E: 'tax', G: 'ex' }, sum = c => w.rows.length ? { formula: `SUM(${c}${s0}:${c}${s1})`, result: r2(w.rows.reduce((a, x) => a + (+x[RS[c]] || 0), 0)) } : 0;
  cellAll(ws, r, ['Total', null, null, sum('D'), sum('E'), 0, sum('G'), null], F); ws.getRow(r).font = B; r += 2; sign(ws, r, [4, 7]);
  return wb;
}
// Tờ khai tổng hợp (CONSOLIDATED MONTHLY TAXES FORM) – số khớp các bảng kê
async function formBook(F, L) {
  const wb = new ExcelJS.Workbook(); wb.creator = 'AccSoft'; const ws = wb.addWorksheet('FORM', { views: [{ showGridLines: false }] });
  ws.columns = [{ width: 44 }, { width: 22 }, { width: 8 }, { width: 18 }, { width: 9 }, { width: 8 }, { width: 18 }];
  let r = 1; const put = (c, v, st = {}) => { const x = ws.getCell(r, c); x.value = v; Object.assign(x, st); return x; }, n = v => ({ numFmt: NUM, border: BOX, value: v });
  put(1, 'CONSOLIDATED MONTHLY TAXES FORM', { font: { bold: true, size: 14 } }); r++; put(1, '(FOR TAX PERIODS COMMENCING 1ST JULY 2008 AND LATER)', { font: { italic: true, size: 9 } }); r += 2;
  for (const [a, b] of [['Month:', `${L.mon.split(' ')[0]}, ${L.year}`], ['TIN:', L.tin || '(nhập TIN ở Cấu hình)'], ['Taxpayer Name:', L.company || '(nhập tên ở Cấu hình)']]) { put(1, a, { font: B }); put(2, b); r++; }
  r++; put(1, 'WAGE INCOME TAX', { font: B }); r++;
  const gw = L.gw != null ? L.gw : L.pitR.sal + L.pitN.sal;
  put(1, 'Total gross wages paid during the month'); put(3, 5); Object.assign(ws.getCell(r, 4), n(Math.round(gw * 100) / 100)); r++;
  put(1, 'Total Wages Income Tax withheld during the month'); put(3, 10); Object.assign(ws.getCell(r, 4), n(F.wage)); r += 2;
  put(1, 'WITHHOLDING TAX', { font: B }); r++;
  ['Payment Type', 'Name & Address of other party', 'Ln No', 'Gross Payments A', 'Rate B', 'Ln No', 'Withholding Tax A x B'].forEach((h, i) => put(i + 1, h, { font: B, border: BOX, alignment: { wrapText: true, horizontal: 'center' } })); r++;
  const LN = { '2.1': [45, 50, 'Prizes and Lotteries'], '2.2': [55, 60, 'Royalties'], '2.3': [65, 70, 'Rent-land and buildings'], '2.4': [75, 80, 'Construction and building activities'], '2.5': [85, 90, 'Construction consulting services'],
    '2.6': [95, 100, 'mining and mining support services'], '2.7': [105, 110, 'Transportation - air and sea'], '2.8': [115, 120, 'Non-residents without permanent establishment (all payment types)'] };
  let tw = 0;
  for (const k of ['2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '2.7', '2.8']) { const w = L.wht.find(z => z.k === k), [l1, l2, nm] = LN[k]; tw += w.tax;
    put(1, nm, { border: BOX, alignment: { wrapText: true } }); put(2, w.rows.length ? 'All name in the list attached' : '', { border: BOX }); put(3, l1, { border: BOX }); Object.assign(ws.getCell(r, 4), n(w.rows.length ? w.base : null));
    put(5, w.rate, { numFmt: '0.00%', border: BOX }); put(6, l2, { border: BOX }); Object.assign(ws.getCell(r, 7), n(w.rows.length ? w.tax : null)); r++; }
  put(1, 'TOTAL WITHHOLDING TAX (Lines 50, 60, 70, 80, 90, 100, 110 & 120)', { font: B }); put(6, 130); Object.assign(ws.getCell(r, 7), n(Math.round(tw * 100) / 100)); ws.getCell(r, 7).font = B; r += 2;
  put(1, 'SERVICES TAX', { font: B }); r++;
  for (const [nm, ln, v] of [['Hotel services', 15, 0], ['Restaurant and bar services', 20, 0], ['Telecommunications services', 30, L.svc.base], ['Total Sales (Add lines 15+20+30)', 35, L.svc.base], [`SERVICES TAX PAYABLE (Multiply Line 35 x ${F.cfg.svcRate}%)`, 40, L.svc.tax]]) { put(1, nm); put(3, ln); Object.assign(ws.getCell(r, 4), n(v)); r++; }
  r++; put(1, `ANNUAL INCOME TAX INSTALMENT PAYMENTS FOR ${L.mon.split(' ')[0]}, ${L.year}`, { font: B }); r++;
  put(1, 'Total Turnover'); put(3, 10); Object.assign(ws.getCell(r, 4), n(L.cit.base)); r++; put(1, `Total Turnover Multiply by ${F.cfg.instRate}%`); put(3, 20); Object.assign(ws.getCell(r, 4), n(L.cit.tax)); r += 2;
  put(1, 'PAYMENT ADVICE', { font: B }); r++;
  const pay = [['WAGES TAX (label 10)', F.wage, F.cfg.bank.wage], ['WITHHOLDING TAX (label 130)', Math.round(tw * 100) / 100, F.cfg.bank.wht], ['SERVICES TAX (label 40)', L.svc.tax, F.cfg.bank.svc], ['INCOME TAX INSTALMENT (0.5%)', L.cit.tax, F.cfg.bank.inst]];
  for (const [a, v, acc] of pay) { put(1, a); Object.assign(ws.getCell(r, 4), n(v)); put(7, acc); r++; }
  put(1, 'TOTAL PAID', { font: B }); Object.assign(ws.getCell(r, 4), n(Math.round(pay.reduce((s, x) => s + x[1], 0) * 100) / 100)); ws.getCell(r, 4).font = B; r += 2;
  if (Math.abs(tw - F.whtT) > 0.01) { put(1, `Lưu ý: tổng WHT theo bảng kê ${tw.toFixed(2)} khác tờ khai AccSoft ${F.whtT.toFixed(2)} (dòng bị loại / chưa phân loại).`, { font: { italic: true, color: { argb: 'FFC00000' } } }); r++; }
  ws.pageSetup = { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
  return wb;
}
// trả [[tên file, Buffer]]
async function build(F, L) {
  const p = `${L.year}_${String(L.month).padStart(2, '0')}_`, out = [];
  const add = async (name, wb) => out.push([p + name + '.xlsx', Buffer.from(await wb.xlsx.writeBuffer())]);
  await add('FORM', await formBook(F, L));
  await add('PITR', await simple(L, 'PITR')); await add('PITNR', await simple(L, 'PITNR'));
  for (const w of L.wht) if (w.rows.length || ['2.3', '2.4', '2.8'].includes(w.k)) await add(w.file, await wht(L, w));
  await add('SERVICE_TAX', await simple(L, 'SERVICE_TAX')); await add('CIT', await simple(L, 'CIT'));
  return out;
}
module.exports = { build };
