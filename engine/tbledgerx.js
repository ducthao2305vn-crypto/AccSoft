'use strict';
// Xuất sổ cái từ Trial balance: mỗi tài khoản một sheet; theo thời gian (sổ cái) hoặc theo đối tượng (sổ chi tiết công nợ: đầu kỳ, phát sinh, cuối kỳ từng đối tượng).
// Số dư luỹ kế viết bằng công thức (dư Nợ +, dư Có −) để người dùng sửa / lọc vẫn đúng.
const ExcelJS = require('exceljs');
const thin = { style: 'thin', color: { argb: 'FF98A2B3' } }, BOX = { top: thin, left: thin, bottom: thin, right: thin };
const HEAD = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDE7DC' } }, SEC = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F4F7' } }, BPF = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF6F2' } };
const NUM = '#,##0.00;[Red]-#,##0.00;"-"';
const dmy = d => /^\d{4}-\d{2}-\d{2}/.test(d || '') ? d.slice(0, 10).split('-').reverse().join('/') : (d || '');
const NOBP = '(không có đối tượng)';
const COLS = [['Ngày', 11], ['Chứng từ', 18], ['Diễn giải', 48], ['TK Nợ', 10], ['TK Có', 10], ['TK đối ứng', 10], ['Đối tượng', 34], ['Phát sinh Nợ', 15], ['Phát sinh Có', 15], ['Số dư (Nợ + / Có −)', 17], ['Khoản mục', 28], ['Hợp đồng', 18], ['Phòng ban', 16], ['Người nhập', 18], ['Nguồn', 16]];
const safe = (n, used) => { let b = String(n).replace(/[\\/?*[\]:]/g, '_').slice(0, 28) || 'TK', x = b, i = 2; while (used.has(x.toLowerCase())) x = b.slice(0, 25) + '_' + i++; used.add(x.toLowerCase()); return x; };

// items: [{acc, name, L (kết quả tbal.ledger), obBp: {đối tượng: số dư đầu kỳ}}]; o: {from, to, byBp, note}
async function build(items, o = {}) {
  const wb = new ExcelJS.Workbook(); wb.creator = 'AccSoft'; const used = new Set();
  const per = `Từ ${dmy(o.from) || 'đầu dữ liệu'} đến ${dmy(o.to)}`;
  // sheet tổng hợp
  const ws0 = wb.addWorksheet('Tong hop', { views: [{ showGridLines: false }] }); used.add('tong hop');
  ws0.columns = [14, 44, 17, 17, 17, 17, 10].map(w => ({ width: w }));
  ws0.getCell('A1').value = o.byBp ? 'SỔ CHI TIẾT THEO ĐỐI TƯỢNG – TỔNG HỢP' : 'SỔ CÁI TÀI KHOẢN – TỔNG HỢP'; ws0.getCell('A1').font = { bold: true, size: 14 };
  ws0.getCell('A2').value = per + (o.note ? ' · ' + o.note : ''); ws0.getCell('A2').font = { italic: true };
  ['Tài khoản', 'Tên tài khoản', 'Số dư đầu kỳ', 'Phát sinh Nợ', 'Phát sinh Có', 'Số dư cuối kỳ', 'Sheet'].forEach((t, i) => { const c = ws0.getCell(4, i + 1); c.value = t; c.font = { bold: true }; c.fill = HEAD; c.border = BOX; c.alignment = { horizontal: 'center', wrapText: true }; });
  let r0 = 5;
  for (const it of items) {
    const L = it.L, nm = safe(it.acc, used), ws = wb.addWorksheet(nm, { views: [{ state: 'frozen', ySplit: 5 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
    ws.columns = COLS.map(([, w]) => ({ width: w }));
    ws.getCell('A1').value = `${o.byBp ? 'SỔ CHI TIẾT TÀI KHOẢN THEO ĐỐI TƯỢNG' : 'SỔ CÁI TÀI KHOẢN'} ${it.acc}${it.name ? ' – ' + it.name : ''}`; ws.getCell('A1').font = { bold: true, size: 14 };
    ws.getCell('A2').value = per + (o.note ? ' · ' + o.note : ''); ws.getCell('A2').font = { italic: true };
    ws.getCell('A3').value = 'Số dư: dư Nợ ghi dương, dư Có ghi âm. Cột số dư là công thức luỹ kế.'; ws.getCell('A3').font = { italic: true, color: { argb: 'FF667085' }, size: 9 };
    COLS.forEach(([t], i) => { const c = ws.getCell(5, i + 1); c.value = t; c.font = { bold: true }; c.fill = HEAD; c.border = BOX; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; }); ws.getRow(5).height = 30;
    let r = 6;
    const line = x => { const ctr = x.side === 'dr' ? x.cr : x.dr, bp = (x.side === 'dr' ? x.bp : x.bpCr) || NOBP;
      const row = ws.getRow(r); row.values = [x.date ? new Date(String(x.date).slice(0, 10) + 'T00:00:00Z') : '', x.doc || '', x.desc || '', x.dr || '', x.cr || '', ctr || '', bp, x.debit || null, x.credit || null, { formula: `J${r - 1}+H${r}-I${r}` }, x.tcost || '', x.contract || '', x.dept || '', x.user || '', x.src || ''];
      row.getCell(1).numFmt = 'dd/mm/yyyy'; [8, 9, 10].forEach(c => row.getCell(c).numFmt = NUM); r++; };
    const fixed = (label, bal, o2 = {}) => { const row = ws.getRow(r); row.getCell(3).value = label; row.getCell(10).value = bal; if (o2.dr != null) { row.getCell(8).value = o2.dr; row.getCell(9).value = o2.cr; }
      for (let c = 1; c <= COLS.length; c++) { const x = row.getCell(c); x.font = { bold: true }; x.fill = o2.fill || SEC; if ([8, 9, 10].includes(c)) x.numFmt = NUM; } r++; return r - 1; };
    const tot0 = {};
    if (!o.byBp) {
      const rO = fixed('Số dư đầu kỳ', L.ob); for (const x of L.rows) line(x);
      const rT = fixed('Cộng phát sinh trong kỳ', null, { dr: { formula: `SUM(H${rO + 1}:H${r - 1})` }, cr: { formula: `SUM(I${rO + 1}:I${r - 1})` } });
      ws.getCell(rT, 10).value = null; const rC = fixed('Số dư cuối kỳ', { formula: `J${rO}+H${rT}-I${rT}` });
      tot0.ob = `'${nm}'!J${rO}`; tot0.dr = `'${nm}'!H${rT}`; tot0.cr = `'${nm}'!I${rT}`; tot0.cb = `'${nm}'!J${rC}`;
    } else {
      // gom theo đối tượng của vế tài khoản; đầu kỳ từng đối tượng lấy từ trial balance
      const G = new Map(); for (const x of L.rows) { const p = (x.side === 'dr' ? x.bp : x.bpCr) || NOBP; (G.get(p) || G.set(p, []).get(p)).push(x); }
      for (const p of Object.keys(it.obBp || {})) if (!G.has(p)) G.set(p, []);
      const keys = [...G.keys()].sort((a, b) => a.localeCompare(b)), subs = [];
      for (const p of keys) { const ob = (it.obBp || {})[p] || 0, xs = G.get(p); if (!xs.length && Math.abs(ob) < 0.005) continue;
        const rh = ws.getRow(r); rh.getCell(1).value = p; for (let c = 1; c <= COLS.length; c++) { rh.getCell(c).font = { bold: true, color: { argb: 'FFB93815' } }; rh.getCell(c).fill = BPF; } ws.mergeCells(r, 1, r, 7); r++;
        const rO = fixed('Số dư đầu kỳ', ob, { fill: SEC }); for (const x of xs) line(x);
        const rT = fixed('Cộng phát sinh / số dư cuối kỳ', null, { dr: { formula: `SUM(H${rO + 1}:H${r - 1 < rO + 1 ? rO + 1 : r - 1})` }, cr: { formula: `SUM(I${rO + 1}:I${r - 1 < rO + 1 ? rO + 1 : r - 1})` } });
        if (!xs.length) { ws.getCell(rT, 8).value = 0; ws.getCell(rT, 9).value = 0; } ws.getCell(rT, 10).value = { formula: `J${rO}+H${rT}-I${rT}` }; subs.push([rO, rT]); r++; }
      const big = subs.length > 900, sumOf = c => subs.length ? (big ? null : { formula: subs.map(s => c + s[1]).join('+') }) : 0;
      const rS = fixed('TỔNG CỘNG TÀI KHOẢN', null, { dr: sumOf('H') ?? L.debit, cr: sumOf('I') ?? L.credit, fill: HEAD });
      ws.getCell(rS, 10).value = sumOf('J') ?? (L.ob + L.debit - L.credit);
      tot0.dr = `'${nm}'!H${rS}`; tot0.cr = `'${nm}'!I${rS}`; tot0.cb = `'${nm}'!J${rS}`;
      if (subs.length && subs.length <= 200) tot0.ob = `SUM(${subs.map(s => `'${nm}'!J${s[0]}`).join(',')})`; else tot0.obV = L.ob;
    }
    ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: COLS.length } };
    // dòng tổng hợp
    const row = ws0.getRow(r0); row.values = [it.acc, it.name || '', tot0.ob ? { formula: tot0.ob, result: L.ob } : (tot0.obV ?? L.ob), { formula: tot0.dr, result: L.debit }, { formula: tot0.cr, result: L.credit }, { formula: tot0.cb, result: L.ob + L.debit - L.credit }, { text: nm, hyperlink: `#'${nm}'!A1` }];
    for (let c = 1; c <= 7; c++) { row.getCell(c).border = BOX; if (c >= 3 && c <= 6) row.getCell(c).numFmt = NUM; } r0++;
  }
  const rt = ws0.getRow(r0); rt.values = ['TỔNG CỘNG', '', { formula: `SUM(C5:C${r0 - 1})` }, { formula: `SUM(D5:D${r0 - 1})` }, { formula: `SUM(E5:E${r0 - 1})` }, { formula: `SUM(F5:F${r0 - 1})` }, ''];
  for (let c = 1; c <= 7; c++) { rt.getCell(c).font = { bold: true }; rt.getCell(c).fill = SEC; rt.getCell(c).border = BOX; if (c >= 3 && c <= 6) rt.getCell(c).numFmt = NUM; }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
module.exports = { build };
