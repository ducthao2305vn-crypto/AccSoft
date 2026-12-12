'use strict';
// Xuất tờ khai thuế tháng Timor-Leste (CONSOLIDATED MONTHLY TAXES FORM) theo mẫu FORM_CHECK_TAX_MONTHLY:
// TAX_FORM tính bằng SUMIFS(sheet chi tiết!Amount, Tax Type, Year, Month) như file mẫu → sửa Tax Type trên sheet chi tiết là tờ khai tự cập nhật.
const ExcelJS = require('exceljs');
const thin = { style: 'thin', color: { argb: 'FF98A2B3' } }, BOX = { top: thin, left: thin, bottom: thin, right: thin };
const FILL = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } }), NUM = '#,##0.00;[Red]-#,##0.00;"-"';
const { TYPES, WHT, WAGE, SVC, INST, EXCL } = require('./taxm');

async function build(F) {
  const wb = new ExcelJS.Workbook(); wb.creator = 'AccSoft'; wb.calcProperties.fullCalcOnLoad = true;
  const C = F.cfg, pres = a => String(a || '').split(/[,;\s]+/).filter(Boolean);
  // nhóm sheet chi tiết theo TK thuế (như file mẫu: 333524, 333522, 33381, 33342, 33385)
  const groups = [['wage', 'Wages'], ['whtD', 'WHT dom'], ['whtF', 'WHT foreign'], ['svc', 'Services'], ['inst', 'Installment']].map(([k, l]) => ({ k, l, P: pres(C.accs[k]), name: pres(C.accs[k])[0] || l }));
  const gOf = acc => groups.find(g => g.P.some(p => String(acc).startsWith(p)));
  const used = new Set(); for (const g of groups) { let n = g.name; while (used.has(n)) n += '_'; used.add(n); g.name = n; g.rows = []; }
  for (const x of F.lines) (gOf(x.tax) || groups[1]).rows.push(x);

  const ws = wb.addWorksheet('TAX_FORM', { views: [{ showGridLines: false }] });
  ws.columns = [{ width: 7 }, { width: 58 }, { width: 8 }, { width: 18 }, { width: 9 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }];
  const put = (r, c, v, st = {}) => { const cell = ws.getCell(r, c); cell.value = v; Object.assign(cell, st); return cell; };
  const H = { font: { bold: true } };
  put(1, 1, 'REPUBLIC DEMOCRATIC OF TIMOR LESTE', { font: { bold: true, size: 12 } }); put(2, 1, 'MINISTRY OF FINANCE', H); put(3, 1, 'NATIONAL DIRECTORATE OF DOMESTIC REVENUE', H);
  put(5, 1, 'CONSOLIDATED MONTHLY TAXES FORM', { font: { bold: true, size: 14, color: { argb: 'FFE8501C' } } });
  put(2, 8, 'Month', H); put(2, 9, F.month, { font: { bold: true }, fill: FILL('FFFFF2CC') }); put(3, 8, 'Year', H); put(3, 9, F.year, { font: { bold: true }, fill: FILL('FFFFF2CC') });
  const M = '$I$2', Y = '$I$3';
  // tổng một Tax Type trên mọi sheet chi tiết: SUMIFS(Amount, Tax Type, label, Year, Y, Month, M)
  const sumT = label => groups.filter(g => g.rows.length).map(g => `SUMIFS('${g.name}'!$L:$L,'${g.name}'!$O:$O,"${label.replace(/"/g, '""')}",'${g.name}'!$N:$N,${Y},'${g.name}'!$M:$M,${M})`).join('+') || '0';
  const hdr = (r, cols) => cols.forEach((t, i) => t != null && put(r, i + 1, t, { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: FILL('FF1F3864'), alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }, border: BOX }));
  const sec = (r, t) => { ws.mergeCells(r, 1, r, 9); put(r, 1, t, { font: { bold: true }, fill: FILL('FFFDE9D9') }); };
  const line = (r, a, b, lbl, base, rate, tax, book, note) => { [a, b, lbl].forEach((v, i) => put(r, i + 1, v, { border: BOX, alignment: { wrapText: true, vertical: 'middle' } }));
    put(r, 4, base, { border: BOX, numFmt: NUM }); put(r, 5, rate, { border: BOX, numFmt: '0.00%' }); put(r, 6, tax, { border: BOX, numFmt: NUM, font: { bold: true } });
    put(r, 7, book, { border: BOX, numFmt: NUM }); put(r, 8, book != null ? { formula: `F${r}-G${r}` } : null, { border: BOX, numFmt: NUM }); put(r, 9, note || null, { border: BOX, font: { italic: true, size: 9, color: { argb: 'FF667085' } } }); };
  let r = 7; hdr(r, ['No.', 'Description', 'Label', 'Gross / Base', 'Rate', 'Tax payable', 'Số sổ (phát sinh TK)', 'Chênh lệch', 'Ghi chú']); r++;
  // 1. Wage income tax
  sec(r++, '1. WAGE INCOME TAX');
  const rWage = r; line(r, '1', 'Total gross wages paid during the month', 5, null, null, null, null, 'nhập tay từ bảng lương'); ws.getCell(r, 4).fill = FILL('FFFFF2CC'); r++;
  line(r, '', WAGE, 10, null, null, { formula: sumT(WAGE) }, F.book.wage.due, 'TK ' + C.accs.wage); const rWageT = r; r++;
  // 2. Withholding
  sec(r++, '2. WITHHOLDING TAX');
  const rW0 = r; for (const w of F.wht) { const rt = (+w.rate || 0) / 100; line(r, w.k, w.n.replace(/^\d\.\d\s*-\s*/, ''), w.ln, { formula: rt ? `IFERROR(F${r}/E${r},0)` : '0' }, rt, { formula: sumT(w.n) }, null); r++; }
  line(r, '', 'Total Withholding Tax (sum of tax column)', 130, { formula: `SUM(D${rW0}:D${r - 1})` }, null, { formula: `SUM(F${rW0}:F${r - 1})` }, Math.round((F.book.whtD.due + F.book.whtF.due) * 100) / 100, 'TK ' + C.accs.whtD + ', ' + C.accs.whtF); const rWT = r; ws.getRow(r).font = { bold: true }; r++;
  // 3. Services tax
  sec(r++, '3. SERVICES TAX');
  line(r, '', 'Gross sales of telecommunication services (Line 35)', 35, { formula: `IFERROR(F${r + 1}/${(+C.svcRate || 0) / 100},0)` }, null, null, null); r++;
  line(r, '', SVC, 40, null, (+C.svcRate || 0) / 100, { formula: sumT(SVC) }, F.book.svc.due, 'TK ' + C.accs.svc); const rSv = r; r++;
  // 4. Annual income tax installment
  sec(r++, '4. ANNUAL INCOME TAX INSTALLMENT');
  line(r, '', 'Turnover for the month (Label 10)', 10, { formula: `IFERROR(F${r + 1}/${(+C.instRate || 0) / 100},0)` }, null, null, null); r++;
  line(r, '', INST, 15, null, (+C.instRate || 0) / 100, { formula: sumT(INST) }, F.book.inst.due, 'TK ' + C.accs.inst); const rIn = r; r++;
  // 5. Payment advice
  r++; sec(r++, '5. PAYMENT ADVICE'); hdr(r, ['', 'Tax', 'Bank A/C', null, null, 'Amount payable', `Đã nộp T${+F.nym.slice(5)}/${F.nym.slice(0, 4)} (Nợ 333 / Có 11x)`, 'Chênh lệch', `Đã nộp trong T${F.month} (kỳ trước)`, 'Số TB (PS Có)', 'Chênh lệch TB']); r++;
  const rP0 = r; for (const [lb, k, ref, paid] of [['Wages Income Tax', 'wage', rWageT, ['wage']], ['Withholding Tax', 'wht', rWT, ['whtD', 'whtF']], ['Services Tax', 'svc', rSv, ['svc']], ['Income Tax Installment', 'inst', rIn, ['inst']]]) {
    const sm = f => Math.round(paid.reduce((a, g) => a + F.book[g][f], 0) * 100) / 100;
    line(r, '', lb, C.bank[k], null, null, { formula: `F${ref}` }, sm('next')); put(r, 9, sm('paid'), { border: BOX, numFmt: NUM }); ws.getCell(r, 3).alignment = { wrapText: true };
    const sl = F.SEC[paid[0]].replace(/"/g, '""'); put(r, 10, { formula: `SUMIF(TB!$M:$M,"${sl}",TB!$G:$G)`, result: sm('tb') }, { border: BOX, numFmt: NUM }); put(r, 11, { formula: `F${r}-J${r}` }, { border: BOX, numFmt: NUM }); r++; }
  line(r, '', 'TOTAL PAID', null, null, null, { formula: `SUM(F${rP0}:F${r - 1})` }, { formula: `SUM(G${rP0}:G${r - 1})` }); put(r, 9, { formula: `SUM(I${rP0}:I${r - 1})` }, { border: BOX, numFmt: NUM }); put(r, 10, { formula: `SUM(J${rP0}:J${r - 1})` }, { border: BOX, numFmt: NUM }); put(r, 11, { formula: `F${r}-J${r}` }, { border: BOX, numFmt: NUM }); ws.getRow(r).font = { bold: true }; r += 2;
  ws.getColumn(3).width = 20;
  if (F.unclassified.n) { put(r, 2, `⚠ ${F.unclassified.n} dòng chưa gán Tax Type (${F.unclassified.a.toLocaleString('en-US', { minimumFractionDigits: 2 })}) – chọn ở cột O sheet chi tiết hoặc trên AccSoft.`, { font: { color: { argb: 'FFC00000' }, bold: true } }); r++; }
  if (F.excluded && F.excluded.n) { put(r, 2, `${F.excluded.n} dòng đánh dấu "${EXCL}" (${F.excluded.a.toLocaleString('en-US', { minimumFractionDigits: 2 })}) – có trên sổ / TB nhưng không vào tờ khai.`, { font: { color: { argb: 'FF667085' }, bold: true } }); r++; }
  put(r, 2, 'Số sổ = phát sinh trong tháng trên TK thuế (ghi Có − ghi Nợ không qua tiền); Đã nộp = ghi Nợ TK thuế đối ứng 111/112/113 (thuế tháng nộp trong tháng sau, hạn ngày 15); Số TB = phát sinh Có trong tháng của TK thuế trên sheet TB (cột G) theo nhóm mục ở cột M.', { font: { italic: true, size: 9, color: { argb: 'FF667085' } } });
  ws.pageSetup = { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };

  // sheet chi tiết – cột giống file mẫu: Amount (L), Month (M), Year (N), Tax Type (O)
  const COLS = [['Account date', 12], ['Document no', 18], ['Line', 6], ['Debit', 12], ['Credit', 12], ['Tax account', 11], ['Counter account', 11], ['Description', 48], ['Type of cost', 16], ['Contract', 16], ['Partner', 18], ['Amount', 16], ['Month', 7], ['Year', 7], ['Tax Type', 44], ['Phân loại', 16], ['Note / lý do không tính', 40]];
  const dv = `DM!$A$2:$A$${TYPES.length + 2}`;
  for (const g of groups) { if (!g.rows.length) continue; const s = wb.addWorksheet(g.name, { views: [{ state: 'frozen', ySplit: 1 }] });
    s.columns = COLS.map(([h, w]) => ({ header: h, width: w })); s.getRow(1).eachCell(c => Object.assign(c, { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: FILL('FF1F3864'), border: BOX, alignment: { wrapText: true, vertical: 'middle' } }));
    g.rows.forEach((x, i) => { const rr = i + 2; s.addRow([x.d ? new Date(x.d + 'T00:00:00Z') : null, x.doc, x.line, x.side === 'D' ? x.tax : x.ctr, x.side === 'C' ? x.tax : x.ctr, x.tax, x.ctr, x.ds, x.tc, x.ct, x.bp, x.paid ? 0 : x.v,
      { formula: `IF(A${rr}="","",MONTH(A${rr}))` }, { formula: `IF(A${rr}="","",YEAR(A${rr}))` }, x.paid ? '' : x.type, x.how, [x.paid ? 'Nộp tiền ' + x.a : '', x.note || ''].filter(Boolean).join(' · ')]);
      const row = s.getRow(rr); row.getCell(1).numFmt = 'dd/mm/yyyy'; row.getCell(12).numFmt = NUM; if (!x.paid) row.getCell(15).dataValidation = { type: 'list', allowBlank: true, formulae: [dv] };
      if (!x.paid && !x.type) row.getCell(15).fill = FILL('FFFFE1E1'); if (x.type === EXCL) { row.font = { color: { argb: 'FF98A2B3' }, strike: true }; row.getCell(15).font = { italic: true, color: { argb: 'FF667085' } }; } if (x.paid) row.font = { color: { argb: 'FF98A2B3' } }; });
    const n = g.rows.length + 1; s.addRow([]); const t = s.addRow(['Total', null, null, null, null, null, null, null, null, null, null, { formula: `SUBTOTAL(9,L2:L${n})` }]); t.font = { bold: true }; t.getCell(12).numFmt = NUM;
    s.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLS.length } }; }
  // TB – bố cục như sheet TB của file mẫu: Account, Name, Opening Dr/Cr (D/E), Arising Dr/Cr (F/G), Closing Dr/Cr (I/J), nhóm mục tờ khai (M)
  const tb = wb.addWorksheet('TB'); tb.columns = [{ width: 12 }, { width: 44 }, { width: 3 }, { width: 15 }, { width: 15 }, { width: 15 }, { width: 15 }, { width: 3 }, { width: 15 }, { width: 15 }, { width: 3 }, { width: 3 }, { width: 46 }];
  tb.getCell('A3').value = 'TRIAL BALANCE'; tb.getCell('A3').font = { bold: true, size: 13 }; tb.getCell('A6').value = `From Date: 01/${String(F.month).padStart(2, '0')}/${F.year}  To: ${new Date(Date.UTC(F.year, F.month, 0)).getUTCDate()}/${String(F.month).padStart(2, '0')}/${F.year}`;
  const th = (r0, vals) => vals.forEach((v, i) => { if (v == null) return; const c = tb.getCell(r0, i + 1); c.value = v; Object.assign(c, { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: FILL('FF1F3864'), border: BOX, alignment: { horizontal: 'center' } }); });
  th(8, ['Account', 'Account Name', null, 'Opening Balance', null, 'Arising', null, null, 'Closing Balance', null, null, null, 'Mục tờ khai']); th(9, [null, null, null, 'Debit', 'Credit', 'Debit', 'Credit', null, 'Debit', 'Credit']);
  tb.mergeCells('D8:E8'); tb.mergeCells('F8:G8'); tb.mergeCells('I8:J8');
  F.tb.forEach((t, i) => { const rr = 10 + i; [t.acc, t.name, null, t.obD, t.obC, t.dr, t.cr, null, t.clD, t.clC, null, null, t.sec].forEach((v, j) => { const c = tb.getCell(rr, j + 1); c.value = v; if (j >= 3 && j <= 9 && j !== 7) { c.numFmt = NUM; c.border = BOX; } if (j < 2) c.border = BOX; }); });
  const tr = 10 + F.tb.length; tb.getCell(tr, 1).value = 'Total:'; tb.getRow(tr).font = { bold: true };
  for (const c of [4, 5, 6, 7, 9, 10]) { const L = String.fromCharCode(64 + c); Object.assign(tb.getCell(tr, c), { value: { formula: F.tb.length ? `SUM(${L}10:${L}${tr - 1})` : '0' }, numFmt: NUM, border: BOX }); }
  const dm = wb.addWorksheet('DM'); dm.columns = [{ header: 'Tax Type', width: 56 }, { header: 'Rate', width: 8 }];
  dm.getRow(1).font = { bold: true }; for (const t of TYPES) { const w = WHT.find(x => x[1] === t); dm.addRow([t, w ? (+C.rates[w[0]] || 0) / 100 : t === SVC ? (+C.svcRate || 0) / 100 : t === INST ? (+C.instRate || 0) / 100 : null]).getCell(2).numFmt = '0.00%'; }
  dm.addRow([EXCL, null]).font = { italic: true, color: { argb: 'FF667085' } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
module.exports = { build };
