'use strict';
// Giấy xác nhận khấu trừ thuế nhà thầu (WITHHOLDING TAX NOTICE) cho từng đối tác – theo mẫu Attachment I (Guide G04):
//   bố cục / định dạng lấy từ whtcert_layout.json (trích từ mẫu, không chứa dữ liệu đối tác), mỗi loại WHT 1 sheet:
//   RENT (2.3 thuê nhà), CON (2.4 xây dựng), OVER (2.8 nước ngoài), các loại khác dùng cùng khuôn.
const ExcelJS = require('exceljs');
const LAY = require('./whtcert_layout.json');
const TNR = { name: 'Times New Roman', family: 1 };
const KIND = {
  '2.3': { sheet: 'RENT', title: 'RENT OF LAND AND BUILDINGS', payee: 'Landlord', payer: 'Tenant', what: 'rent of land and buildings' },
  '2.4': { sheet: 'CON', title: 'CONSTRUCTION AND BUILDING ACTIVITIES', payee: 'Provider', payer: 'Buyer', what: 'construction and building activities' },
  '2.5': { sheet: 'CONSULT', title: 'CONSTRUCTION CONSULTING SERVICES', payee: 'Provider', payer: 'Buyer', what: 'construction consulting services' },
  '2.8': { sheet: 'OVER', title: 'NON-RESIDENTS WITHOUT PERMANENT ESTABLISHMENT (ALL PAYMENT TYPES)', payee: 'Provider', payer: 'Buyer', what: 'goods / services provided by a non-resident without permanent establishment' },
  '2.1': { sheet: 'PRIZE', title: 'PRIZES AND LOTTERIES', payee: 'Recipient', payer: 'Payer', what: 'prizes and lotteries' },
  '2.2': { sheet: 'ROYALTY', title: 'ROYALTIES', payee: 'Recipient', payer: 'Payer', what: 'royalties' },
  '2.6': { sheet: 'MINING', title: 'MINING AND MINING SUPPORT SERVICES', payee: 'Provider', payer: 'Buyer', what: 'mining and mining support services' },
  '2.7': { sheet: 'TRANSPORT', title: 'TRANSPORTATION - AIR AND SEA', payee: 'Provider', payer: 'Buyer', what: 'air and sea transportation' } };
const rt = (t, f = {}) => ({ richText: [{ font: { ...TNR, size: 10, ...f }, text: t }] });

// c = { k, name, tin, address, base, rate (0.1), tax, date (text), payer: { name, tin, address } }
function sheet(wb, c, sheetName) {
  const K = KIND[c.k] || KIND['2.8'], ws = wb.addWorksheet(sheetName || K.sheet, { views: [{ showGridLines: false, zoomScale: 90 }] });
  LAY.cols.forEach((w, i) => { if (w) ws.getColumn(i + 1).width = w; });
  for (const [r, h] of Object.entries(LAY.rows)) ws.getRow(+r).height = h;
  for (const m of LAY.merges) ws.mergeCells(m);
  // ô gộp dùng chung đối tượng style với ô chính → gán đối tượng style mới cho từng ô (không sửa trực tiếp), giữ viền riêng của ô phụ
  for (const [a, st] of Object.entries(LAY.cells)) { const x = ws.getCell(a), o = {}; if (st.f) o.font = st.f; if (st.a) o.alignment = st.a; if (st.b) o.border = st.b; if (st.n) o.numFmt = st.n; x.style = JSON.parse(JSON.stringify(o)); }
  for (const [a, st] of Object.entries(LAY.cells)) if (st.v !== undefined) ws.getCell(a).value = st.v;
  const put = (a, v, o = {}) => { const x = ws.getCell(a); x.value = v; if (o.n) x.style = { ...JSON.parse(JSON.stringify(x.style || {})), numFmt: o.n }; return x; };
  put('C4', { richText: [{ font: { ...TNR, bold: true, underline: true, size: 13 }, text: K.title }] });
  put('D6', `for the ${K.payee}`); put('D7', `for the ${K.payer}`);
  put('B8', { richText: [{ font: { ...TNR, size: 10 }, text: `      Withholding tax has been withheld from payment for ${K.what} made to` }, { font: { ...TNR, size: 10 }, text: ' the following:' }] });
  put('D10', `Name of ${K.payee}:`); put('D19', rt(`Name of ${K.payer}:`)); put('D22', rt(`${K.payer}'s Signature:`));
  put('G10', c.name || ''); put('G12', c.tin || ''); put('G14', c.address || '');
  put('D17', +c.base || 0, { n: '#,##0.00' }); put('H17', +c.rate || 0, { n: Number.isInteger(Math.round((+c.rate || 0) * 10000) / 100) ? '0%' : '0.00%' }); put('I17', +c.tax || 0, { n: '#,##0.00' });
  for (const a of ['D17', 'I17']) { const x = ws.getCell(a); x.style = { ...JSON.parse(JSON.stringify(x.style || {})), font: { ...TNR, bold: true, size: 13 } }; }
  put('E18', c.date || '');
  const p = c.payer || {}; put('G19', p.name || ''); put('G20', p.tin || ''); put('G21', p.address || '');
  ws.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printArea: 'A1:K25', margins: { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 } };
  return ws;
}
// certs: [c] cùng 1 file (mỗi c 1 sheet; tên sheet = loại, trùng thì thêm hậu tố tháng / số thứ tự)
async function book(certs) {
  const wb = new ExcelJS.Workbook(); wb.creator = 'AccSoft'; const used = new Set();
  for (const c of certs) { const K = KIND[c.k] || KIND['2.8']; let n = (c.sheet || K.sheet).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), i = 2; while (used.has(n)) n = `${(c.sheet || K.sheet).slice(0, 27)}_${i++}`; used.add(n); sheet(wb, c, n); }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
module.exports = { book, KIND };
