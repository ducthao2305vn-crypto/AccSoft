'use strict';
// Xuất Sổ cái (Ledger) ra Excel: các cột theo lựa chọn; tổng phát sinh / cuối kỳ bằng công thức, số dư luỹ kế bằng công thức (dư Nợ +, dư Có −).
const ExcelJS = require('exceljs');
const thin = { style: 'thin', color: { argb: 'FF98A2B3' } }, BOX = { top: thin, left: thin, bottom: thin, right: thin };
const FILL = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } }), NUM = '#,##0.00;[Red]-#,##0.00;"-"';
const vn = d => d ? d.split('-').reverse().join('/') : '';

async function build(R, o = {}) {
  const F = new Set(o.fields || []), wb = new ExcelJS.Workbook(); wb.creator = 'AccSoft'; wb.calcProperties.fullCalcOnLoad = true;
  const ws = wb.addWorksheet('Ledger', { views: [{ state: 'frozen', ySplit: 6 }] });
  const C = [['d', 'Ngày chứng từ', 13], ['doc', 'Số chứng từ', 22], ['ds', 'Diễn giải', 56], ...(R.P.length > 1 || !R.exact ? [['acc', 'Tài khoản', 11]] : []), ['ctr', 'TK đối ứng', 12],
    ...(R.merge ? [['n', 'Số dòng', 8]] : []), ...[['contract', 'Hợp đồng', 22], ['loc', 'Mã vị trí', 14], ['adv', 'Đề nghị tạm ứng', 18], ['bp', 'Đối tượng', 30]].filter(c => F.has(c[0])),
    ['dr', 'Số tiền Nợ', 17], ['cr', 'Số tiền Có', 17], ...(F.has('bal') ? [['bal', 'Số dư', 17]] : [])];
  ws.columns = C.map(c => ({ width: c[2] }));
  const col = k => C.findIndex(c => c[0] === k) + 1, L = n => ws.getColumn(n).letter, cD = col('dr'), cC = col('cr'), cB = col('bal');
  ws.getCell(1, 1).value = 'SỔ CÁI TÀI KHOẢN (LEDGER)'; ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: 'FFE8501C' } };
  ws.getCell(2, 1).value = `Tài khoản: ${R.P.join(', ')}${R.exact ? ' (đúng mã)' : ''}${R.accs.length === 1 ? ' – ' + R.accs[0].n : ''}${R.bp ? ' · Đối tượng: ' + R.bp : ''}`;
  ws.getCell(3, 1).value = `Từ ngày ${vn(R.from) || '…'} đến ngày ${vn(R.to) || '…'}${R.merge ? ' · gộp theo số chứng từ' : ''}`; ws.getCell(3, 1).font = { italic: true };
  const H = 6; C.forEach((c, i) => Object.assign(ws.getCell(H, i + 1), { value: c[1], font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: FILL('FF1F3864'), border: BOX, alignment: { horizontal: 'center', vertical: 'middle', wrapText: true } }));
  // dòng số dư đầu kỳ
  let r = H + 1; const obR = r; ws.getCell(r, col('ds')).value = 'Số dư đầu kỳ'; ws.getRow(r).font = { bold: true };
  ws.getCell(r, cD).value = R.ob > 0 ? R.ob : null; ws.getCell(r, cC).value = R.ob < 0 ? -R.ob : null; if (cB) ws.getCell(r, cB).value = R.ob;
  for (let i = 1; i <= C.length; i++) { const c = ws.getCell(r, i); c.border = BOX; c.fill = FILL('FFF2F4F7'); if ([cD, cC, cB].includes(i)) c.numFmt = NUM; }
  r++; const r0 = r;
  for (const x of R.rows) { C.forEach((c, i) => { const cell = ws.getCell(r, i + 1); cell.border = BOX;
      if (c[0] === 'd') { cell.value = x.d ? new Date(x.d + 'T00:00:00Z') : null; cell.numFmt = 'dd/mm/yyyy'; }
      else if (c[0] === 'dr' || c[0] === 'cr') { cell.value = x[c[0]] || null; cell.numFmt = NUM; }
      else if (c[0] === 'bal') { cell.value = { formula: `${L(cB)}${r - 1}+${L(cD)}${r}-${L(cC)}${r}`, result: x.bal }; cell.numFmt = NUM; }
      else { cell.value = x[c[0]] ?? ''; if (c[0] === 'ds') cell.alignment = { wrapText: false }; } });
    r++; }
  const r1 = r - 1, tot = (lb, fD, fC, fB) => { ws.getCell(r, col('ds')).value = lb; ws.getRow(r).font = { bold: true };
    for (let i = 1; i <= C.length; i++) { const c = ws.getCell(r, i); c.border = BOX; c.fill = FILL('FFFFF6F2'); }
    Object.assign(ws.getCell(r, cD), { value: fD, numFmt: NUM }); Object.assign(ws.getCell(r, cC), { value: fC, numFmt: NUM }); if (cB && fB) Object.assign(ws.getCell(r, cB), { value: fB, numFmt: NUM }); r++; };
  const has = r1 >= r0, sD = has ? { formula: `SUM(${L(cD)}${r0}:${L(cD)}${r1})`, result: R.dr } : 0, sC = has ? { formula: `SUM(${L(cC)}${r0}:${L(cC)}${r1})`, result: R.cr } : 0;
  const tR = r; tot('Cộng phát sinh trong kỳ', sD, sC);
  const cb = `${L(cD)}${obR}-${L(cC)}${obR}+${L(cD)}${tR}-${L(cC)}${tR}`;
  tot('Số dư cuối kỳ', { formula: `IF((${cb})>0,${cb},0)`, result: Math.max(R.cb, 0) }, { formula: `IF((${cb})<0,-(${cb}),0)`, result: Math.max(-R.cb, 0) }, cB ? { formula: cb, result: R.cb } : null);
  ws.autoFilter = { from: { row: H, column: 1 }, to: { row: H, column: C.length } };
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9, printTitlesRow: `${H}:${H}` };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
module.exports = { build };
