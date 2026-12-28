'use strict';
// Xuất Sổ chi tiết TK × Đối tượng × Khoản mục ra Excel: sheet "So chi tiet" (nhóm TK → đối tượng → khoản mục, có dòng đầu kỳ / cộng)
// và sheet "Du lieu" (bảng phẳng mỗi dòng một bản ghi – để lọc / pivot).
const ExcelJS = require('exceljs');
const thin = { style: 'thin', color: { argb: 'FFD0D5DD' } }, BOX = { top: thin, left: thin, bottom: thin, right: thin };
const FILL = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } }), NUM = '#,##0.00;[Red]-#,##0.00;"-"';
const vn = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
const perLb = (m, p) => m === 'month' ? `T${+p.slice(5)}/${p.slice(0, 4)}` : p;

async function build(R) {
  const wb = new ExcelJS.Workbook(); wb.creator = 'AccSoft';
  const m = R.mode, sum = m === 'month' || m === 'year', doc = m === 'doc';
  const BT = [['acc', 'Tài khoản', 11], ['bp', 'Đối tượng', 32], ['tc', 'Khoản mục', 34]];
  const C0 = sum ? [['per', 'Kỳ', 12], ['nDoc', 'Số phiếu', 10], ['n', 'Số dòng', 9], ['ctr', 'TK đối ứng', 30]]
    : [['d', 'Ngày', 12], ['doc', 'Số chứng từ', 20], ...(doc ? [['n', 'Số dòng', 8]] : []), ['ctr', 'TK đối ứng', 14], ['ds', 'Diễn giải', 60], ...(m === 'line' ? [['contract', 'Hợp đồng', 20], ['u', 'Người nhập', 16]] : [])];
  const C = [...C0.slice(0, sum ? 1 : 2), ...BT, ...C0.slice(sum ? 1 : 2)];
  const ALL = [...C, ['dr', 'Nợ', 17], ['cr', 'Có', 17], ['bal', 'Số dư (Nợ +, Có −)', 19]], nc = ALL.length, cD = C.length + 1;
  const ws = wb.addWorksheet('So chi tiet', { views: [{ state: 'frozen', ySplit: 5 }] }); ws.columns = ALL.map(c => ({ width: c[2] }));
  ws.getCell(1, 1).value = 'SỔ CHI TIẾT TÀI KHOẢN × ĐỐI TƯỢNG × KHOẢN MỤC'; ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: 'FFE8501C' } };
  ws.getCell(2, 1).value = `Tài khoản: ${R.P.join(', ')}${R.exact ? ' (đúng mã)' : ''} · Đối tượng: ${R.bp || 'Tất cả'} · Khoản mục: ${R.tc || 'Tất cả'}`;
  ws.getCell(3, 1).value = `Từ ngày ${vn(R.from) || '…'} đến ngày ${vn(R.to) || '…'} · ${R.modeName}`; ws.getCell(3, 1).font = { italic: true };
  const H = 5; ALL.forEach((c, i) => Object.assign(ws.getCell(H, i + 1), { value: c[1], font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: FILL('FF1F3864'), border: BOX, alignment: { horizontal: 'center', vertical: 'middle', wrapText: true } }));
  let r = H + 1;
  const band = (txt, fill, font = { bold: true }) => { ws.mergeCells(r, 1, r, nc); Object.assign(ws.getCell(r, 1), { value: txt, font, fill: FILL(fill) }); r++; };
  const tot = (lb, z, fill) => { ws.mergeCells(r, 1, r, C.length); ws.getCell(r, 1).value = lb;
    [z.dr, z.cr, z.cb].forEach((v, i) => Object.assign(ws.getCell(r, cD + i), { value: v || 0, numFmt: NUM }));
    for (let i = 1; i <= nc; i++) Object.assign(ws.getCell(r, i), { fill: FILL(fill), border: BOX, font: { bold: true } }); r++; };
  for (const a of R.accs) {
    band(`Tài khoản ${a.acc}${a.name ? ' – ' + a.name : ''}`, 'FFE8501C', { bold: true, color: { argb: 'FFFFFFFF' } });
    for (const b of a.bps) {
      band(`Đối tượng: ${b.bp}`, 'FFFFF1EB');
      for (const c of b.tcs) {
        ws.mergeCells(r, 1, r, C.length); Object.assign(ws.getCell(r, 1), { value: `Khoản mục: ${c.tc} · số dư đầu kỳ`, font: { italic: true } });
        Object.assign(ws.getCell(r, cD + 2), { value: c.ob || 0, numFmt: NUM, font: { italic: true } }); r++;
        for (const x0 of c.rows) { const x = { ...x0, acc: a.acc, bp: b.bp, tc: c.tc };
          ALL.forEach((k, i) => { const cell = ws.getCell(r, i + 1), f = k[0]; cell.border = BOX;
            if (f === 'd') { cell.value = x.d ? new Date(x.d + 'T00:00:00Z') : null; cell.numFmt = 'dd/mm/yyyy'; }
            else if (f === 'per') cell.value = perLb(m, x.per || '');
            else if (['dr', 'cr', 'bal'].includes(f)) { cell.value = x[f] || 0; cell.numFmt = NUM; }
            else cell.value = x[f] ?? ''; });
          r++; }
        tot(`Cộng khoản mục ${c.tc}`, c, 'FFF2F4F7');
      }
      if (b.tcs.length > 1) tot(`Cộng đối tượng ${b.bp}`, b, 'FFFDEAD7');
    }
    tot(`Cộng tài khoản ${a.acc}`, a, 'FFFCD9BD');
  }
  if (R.accs.length > 1) tot('Tổng cộng', R, 'FFD9E2F3');
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9, printTitlesRow: `${H}:${H}` };
  // bảng phẳng
  const wf = wb.addWorksheet('Du lieu', { views: [{ state: 'frozen', ySplit: 1 }] });
  const F = [['acc', 'Tài khoản', 11], ['accN', 'Tên TK', 26], ['bp', 'Đối tượng', 34], ['tc', 'Khoản mục', 36], ...C0, ['dr', 'Nợ', 16], ['cr', 'Có', 16], ['bal', 'Số dư', 17]];
  wf.columns = F.map(c => ({ header: c[1], key: c[0], width: c[2] })); wf.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }; wf.getRow(1).fill = FILL('FF1F3864');
  for (const a of R.accs) for (const b of a.bps) for (const c of b.tcs) for (const x of c.rows) {
    const row = wf.addRow({ acc: a.acc, accN: a.name, bp: b.bp, tc: c.tc, ...x, per: x.per ? perLb(m, x.per) : undefined, d: x.d && !sum ? new Date(x.d + 'T00:00:00Z') : undefined });
    if (!sum) row.getCell('d').numFmt = 'dd/mm/yyyy'; for (const k of ['dr', 'cr', 'bal']) row.getCell(k).numFmt = NUM; }
  wf.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: F.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
module.exports = { build };
