'use strict';
// Tiến trình nền: mọi thao tác ghi nặng (nạp file, xoá tháng, tính lại lỗi) chạy ở đây để giao diện không bị treo
const { parentPort, workerData } = require('worker_threads');
const fs = require('fs');
const { open, COLS, SEL_ENTRY, rowFromDb, rebuildAgg, dropErrIndexes, createErrIndexes } = require('./db');
const os = require('os');
const { Worker } = require('worker_threads');
const { checkRow, errKey, code, fmt2, RULES_VERSION, setConfig, CFG } = require('./rules');

const { db } = open(workerData.dbPath, { light: workerData.task === 'scan' });
const post = m => parentPort.postMessage(m);
let BASIS = 'src'; try { BASIS = db.prepare(`SELECT v FROM settings WHERE k='amount_basis'`).get()?.v === 'acc' ? 'acc' : 'src'; } catch { }
try { setConfig(JSON.parse(db.prepare(`SELECT v FROM settings WHERE k='thresholds'`).get()?.v || '{}')); } catch (e) { /* dùng mặc định */ }
const BATCH = 5000;

/* ---------- Chuẩn hoá giá trị ô ---------- */
function cell(v) {
  if (v == null) return null;
  if (typeof v === 'object' && !(v instanceof Date)) {
    if ('result' in v) return cell(v.result);
    if (Array.isArray(v.richText)) return v.richText.map(t => t.text).join('');
    if ('text' in v) return v.text;
    if ('error' in v) return null;
  }
  return v === '' ? null : v;
}
const pad = n => String(n).padStart(2, '0');
function isoDate(v) {
  v = cell(v);
  if (v == null) return null;
  if (v instanceof Date) return isNaN(v) ? null : `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
const num = v => { v = cell(v); if (v == null) return null; const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, '')); return isNaN(n) ? null : n; };
const str = v => { v = cell(v); return v == null ? null : v instanceof Date ? isoDate(v) : String(v); };

// Cột nguồn (tiêu đề file ERP) -> trường chuẩn hoá. Tiêu đề trùng tên: lấy cột xuất hiện đầu tiên.
const SRC = {
  line: ['Line No', num], doc: ['Document No', str], date: ['Account Date', isoDate], due: ['Due Date', isoDate],
  drName: ['Account', str], crName: ['Account credit', str], amtAcc: ['Accounted Amount', num], amtSrc: ['Source Amount', num], codeBooking: ['Code Booking', str], qty: ['Quantity', num], price: ['Unit Price', num],
  bp: ['Business Partner', str], bpCr: ['Bpartner credit', str], desc: ['Description', str], descP: ['DescriptionParent', str],
  dept: ['Department', str], deptSub: ['Department Sub', str], table: ['Table', str], tcost: ['Type of cost', str],
  salesRegion: [['Sales Region', 'Sale Region', 'SalesRegion'], str], bankDr: [['Bank Account', 'BankAccount', 'C_BankAccount_ID'], str], bankCr: [['Bank Account Credit', 'BankAccount Credit', 'Bank Account Cr'], str], trev: ['Type of revenue ERP', str], trev2: ['Type of revenue BCCS', str], inv: ['Invoice', str], adv: ['Advance Request', str],
  contract: ['Contract', str], user: ['Created By', str], updUser: ['Updated By', str], cf: ['Cashflow activities', str], bts: ['BTS Site', str],
  product: ['Product', str], uom: ['UOM', str], loc: ['Locator', str], locCr: ['Locator Credit', str],
  distFrom: ['Distribution From', isoDate], distTo: ['Distribution To', isoDate], currency: ['Currency', str], rate: ['Rate', num], rateVnd: ['RateToVND', num],
  grpCost: ['Group cost', str], services: ['Services', str], location: ['Location', str], project: ['Project', str], period: ['Period', str],
  asset: [['Asset', 'Asset Name', 'Asset Code', 'Fixed Asset', 'A_Asset_ID', 'GL_JournalLine>A_Asset_ID[Name]', 'Tài sản', 'Mã tài sản', 'Tên tài sản'], str],
  // 'Lisence plate' = biển số chọn từ danh mục xe công ty (ưu tiên); 'License plate' = ô gõ tay (nhiều cách viết khác nhau) – chỉ dùng khi cột danh mục trống
  plate: [['Lisence plate', 'License Plate', 'LicensePlate', 'TOC_LicensePlate', 'Biển số xe', 'Bien so xe', 'Vehicle', 'Vehicles', 'Plate No'], str],
};
function headerMap(header) {
  try { BASIS = db.prepare(`SELECT v FROM settings WHERE k='amount_basis'`).get()?.v === 'acc' ? 'acc' : 'src'; } catch { }
  const idx = {};
  header.forEach((h, i) => { const k = String(h ?? '').trim(); if (k && !(k in idx)) idx[k] = i; });
  if (!('Account' in idx) || !('Accounted Amount' in idx)) return null;
    // tên cột dạng danh sách: so khớp không phân biệt hoa thường / khoảng trắng; lấy cột đầu tiên có dữ liệu sẽ do normalize xử lý (ưu tiên theo thứ tự danh sách)
  const lidx = {}; header.forEach((h, i) => { const k = String(h ?? '').trim().toLowerCase().replace(/\s+/g, ' '); if (k && !(k in lidx)) lidx[k] = i; });
  const pickAll = h => h.map(x => lidx[String(x).toLowerCase()]).filter(i => i != null);
  return Object.fromEntries(Object.entries(SRC).map(([k, [h, fn]]) => [k, [Array.isArray(h) ? pickAll(h) : idx[h], fn]]));
}
function normalize(vals, map) {
  const r = {};
  for (const k in map) { const [i, fn] = map[k]; if (Array.isArray(i)) { r[k] = null; for (const j of i) { const v = fn(vals[j]); if (v != null && v !== '') { r[k] = v; break; } } } else r[k] = i == null ? null : fn(vals[i]); }
  r.trev = r.trev || r.trev2; delete r.trev2;
  r.amt = (BASIS === 'acc' ? (r.amtAcc ?? r.amtSrc) : (r.amtSrc ?? r.amtAcc)) ?? 0; // số tiền dùng cho báo cáo: Source Amount (mặc định) hoặc Accounted Amount – cài đặt amount_basis r.desc = r.desc ?? ''; r.user = r.user || '(không rõ)';
  r.dr = code(r.drName); r.cr = code(r.crName);
  return r;
}

/* ---------- Ghi CSDL ---------- */
const insEntry = db.prepare(`INSERT INTO entries(import_id, ym, ${COLS.map(c => c[1]).join(',')}) VALUES(?,?${',?'.repeat(COLS.length)})`);
// Ghi lỗi kèm sẵn tháng / người nhập / bộ phận / chứng từ / trạng thái (để lọc, đếm lỗi không phải nối bảng entries)
const insErrFull = db.prepare('INSERT INTO errors(entry_id, rule, sev, msg, err_key, ym, u, dept, doc, st) VALUES(?,?,?,?,?,?,?,?,?,?)');
const insErrSel = db.prepare(`INSERT INTO errors(entry_id, rule, sev, msg, err_key, ym, u, dept, doc, st)
  SELECT e.id, ?, ?, ?, ?, e.ym, e.created_by, e.department, e.document_no, coalesce((SELECT nullif(r.status,'') FROM reviews r WHERE r.err_key=?),'open') FROM entries e WHERE e.id=?`);
const insErr = { run: (id, k, s, msg, key) => insErrSel.run(k, s, msg, key, key, id) };
function writeRow(importId, r) {
  const { lastInsertRowid: id } = insEntry.run(importId, r.date ? r.date.slice(0, 7) : null, ...COLS.map(([k]) => r[k] ?? null));
  void id; // nạp nhanh: không chạy quy tắc – phân tích riêng bằng nút "Phân tích dữ liệu"
}

/* ---------- Đọc file dạng luồng ---------- */
async function* xlsxRows(file, onBytes) {
  const ExcelJS = require('exceljs');
  const input = fs.createReadStream(file, { highWaterMark: 1 << 20 });
  input.on('data', b => onBytes(b.length));
  const wb = new ExcelJS.stream.xlsx.WorkbookReader(input, { sharedStrings: 'cache', hyperlinks: 'ignore', styles: 'ignore', worksheets: 'emit', entries: 'emit' });
  for await (const ws of wb) for await (const row of ws) yield row.values.slice(1); // exceljs đánh số cột từ 1
}
async function* csvRows(file, onBytes) {
  const { parse } = require('csv-parse');
  const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(65536); // chỉ đọc phần đầu để đoán dấu phân cách
  const head = buf.subarray(0, fs.readSync(fd, buf, 0, buf.length, 0)).toString('utf8').split(/\r?\n/)[0] || ''; fs.closeSync(fd);
  const delimiter = [',', ';', '\t', '|'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const input = fs.createReadStream(file, { highWaterMark: 1 << 20 });
  input.on('data', b => onBytes(b.length));
  yield* input.pipe(parse({ delimiter, bom: true, relax_quotes: true, relax_column_count: true }));
}

async function importFile({ file, name }) {
  const size = fs.statSync(file).size;
  const hash = `${name}|${size}|${fs.statSync(file).mtimeMs}`;
  const { lastInsertRowid: importId } = db.prepare(`INSERT INTO imports(file_name,file_hash,status,schema) VALUES(?,?,'pending',2)`).run(name, hash);
  let read = 0, n = 0, map = null, sheetOk = false, t0 = Date.now(), lastPost = 0;
  const rows = /\.csv$|\.txt$/i.test(name) ? csvRows(file, b => read += b) : xlsxRows(file, b => read += b);
  db.exec('BEGIN');
  try {
    for await (const vals of rows) {
      if (!map) { map = headerMap(vals); if (map) sheetOk = true; continue; } // dòng tiêu đề (mỗi sheet)
      if (vals.every(v => v == null || v === '')) continue;
      writeRow(importId, normalize(vals, map));
      if (++n % BATCH === 0) {
        db.exec('COMMIT'); db.exec('BEGIN');
        if (Date.now() - lastPost > 400) { lastPost = Date.now(); post({ type: 'progress', rows: n, pct: Math.min(99, read / size * 100), secs: (Date.now() - t0) / 1000 }); }
      }
    }
    db.exec('COMMIT');
  } catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} db.prepare('DELETE FROM imports WHERE id=?').run(importId); throw e; }
  if (!sheetOk || !n) { db.prepare('DELETE FROM imports WHERE id=?').run(importId); throw new Error('Không đúng định dạng file hạch toán (thiếu cột Account / Accounted Amount) hoặc file trống.'); }
  const months = db.prepare('SELECT DISTINCT ym FROM entries WHERE import_id=? AND ym IS NOT NULL ORDER BY ym').all(importId).map(r => r.ym);
  const conflicts = months.filter(m => db.prepare(`SELECT 1 FROM entries e JOIN imports i ON i.id=e.import_id WHERE e.ym=? AND i.status='ok' LIMIT 1`).get(m));
  return { importId: Number(importId), rows: n, months, conflicts, secs: (Date.now() - t0) / 1000 };
}

function refreshImports() {
  db.exec(`UPDATE imports SET row_count=(SELECT count(*) FROM entries WHERE import_id=imports.id),
      date_from=(SELECT min(account_date) FROM entries WHERE import_id=imports.id),
      date_to=(SELECT max(account_date) FROM entries WHERE import_id=imports.id) WHERE status='ok';
    DELETE FROM imports WHERE status='ok' AND row_count=0;
    DELETE FROM months WHERE ym NOT IN (SELECT DISTINCT ym FROM entries WHERE ym IS NOT NULL);
    INSERT OR IGNORE INTO months(ym) SELECT DISTINCT ym FROM entries WHERE ym IS NOT NULL;`);
}
function deleteMonths(months, exceptImport = -1) {
  for (const m of months) {
    post({ type: 'progress', label: 'Đang xoá dữ liệu tháng ' + m });
    db.exec('BEGIN');
    db.prepare('DELETE FROM errors WHERE entry_id IN (SELECT id FROM entries WHERE ym=? AND import_id<>?)').run(m, exceptImport);
    db.prepare('DELETE FROM entries WHERE ym=? AND import_id<>?').run(m, exceptImport);
    db.exec('COMMIT');
  }
}

/* ---------- Quy tắc toàn cục (trùng lặp, bất thường) ---------- */
// scope = {from,to}: so sánh trên toàn bộ dữ liệu đã nạp nhưng chỉ gắn lỗi cho bút toán trong kỳ
function setRules(scope = {}) {
  post({ type: 'progress', label: 'Quy tắc toàn cục: nghi trùng lặp chứng từ…' });
  db.exec('BEGIN');
  // Điều kiện kỳ đưa thẳng vào truy vấn: chỉ lấy ứng viên trong kỳ, phép so sánh vẫn dựa trên toàn bộ dữ liệu
  const S = t => (scope.from ? ` AND ${t}ym>='${scope.from}'` : '') + (scope.to ? ` AND ${t}ym<='${scope.to}'` : '');
  const inYm = y => (!scope.from || y >= scope.from) && (!scope.to || y <= scope.to);
  if (!scope.from && !scope.to) db.exec(`DELETE FROM errors WHERE rule IN ('DUPLICATE','OUTLIER','DOC_MULTI_MONTH','SPLIT_PAYMENT','RARE_PAIR','INV_NEGATIVE','ACCRUAL_NOT_REVERSED','TCOST_ACC_ODD','TREV_ACC_ODD','CASH_NEGATIVE','CASH_NO_BANK')`);
  const keyOf = (k, r) => errKey(k, { doc: r.doc, line: r.line, dr: r.dr, cr: r.cr, amt: r.amt });
  const F = (t = '') => `${t}amount<>0 AND ifnull(${t}source_table,'') NOT LIKE '%Depreciation%' AND ifnull(${t}source_table,'') NOT LIKE '%Distribution%' AND ifnull(${t}source_table,'') NOT LIKE '%CIP%'`;
  // Phân tích theo kỳ: chỉ so các dòng cùng TK Nợ / TK Có / số tiền với dòng trong kỳ (chỉ mục ix_e_dup) thay vì gom cả CSDL
  db.exec(scope.from || scope.to ? `DROP TABLE IF EXISTS temp.dk; DROP TABLE IF EXISTS temp.dg;
    CREATE TEMP TABLE dk AS SELECT DISTINCT acc_debit a, acc_credit b, amount m FROM entries WHERE ${F()}${S('')};
    CREATE TEMP TABLE dg AS SELECT e.acc_debit a, e.acc_credit b, ifnull(e.partner_debit,'') p, ifnull(e.partner_credit,'') q, e.amount m, lower(trim(ifnull(e.description,''))) d, count(DISTINCT e.document_no) nd, substr(group_concat(DISTINCT e.document_no),1,300) ds
      FROM dk JOIN entries e ON e.acc_debit=dk.a AND e.acc_credit=dk.b AND e.amount=dk.m WHERE ${F('e.')} GROUP BY 1,2,3,4,5,6 HAVING count(DISTINCT e.document_no)>1 AND sum(1${S('e.')})>0;
    CREATE INDEX temp.ix_dg ON dg(a,b,m);` : `DROP TABLE IF EXISTS temp.dg;
    CREATE TEMP TABLE dg AS SELECT acc_debit a, acc_credit b, ifnull(partner_debit,'') p, ifnull(partner_credit,'') q, amount m, lower(trim(ifnull(description,''))) d, count(DISTINCT document_no) nd, substr(group_concat(DISTINCT document_no),1,300) ds
      FROM entries WHERE ${F()} GROUP BY 1,2,3,4,5,6 HAVING count(DISTINCT document_no)>1;
    CREATE INDEX temp.ix_dg ON dg(a,b,m);`);
  const dups = db.prepare(`SELECT e.id, e.document_no doc, e.line_no line, e.acc_debit dr, e.acc_credit cr, e.amount amt, dg.nd, dg.ds
    FROM ${scope.from || scope.to ? 'entries e CROSS JOIN dg' : 'dg CROSS JOIN entries e'} ON dg.a=e.acc_debit AND dg.b=e.acc_credit AND dg.m=e.amount AND dg.p=ifnull(e.partner_debit,'')
      AND dg.q=ifnull(e.partner_credit,'') AND dg.d=lower(trim(ifnull(e.description,''))) WHERE ${F('e.')}${S('e.')}`).all(); // chỉ các dòng trong kỳ; danh sách chứng từ trùng đã gom sẵn ở dg
  for (const r of dups) insErr.run(r.id, 'DUPLICATE', 'H', `${r.nd} chứng từ: ${String(r.ds || '').split(',').sort().slice(0, 4).join(', ')}`, keyOf('DUPLICATE', r));
  post({ type: 'progress', label: 'Quy tắc toàn cục: số tiền bất thường (so với trung vị khoản mục)…' });
  const EXP = `substr(acc_debit,1,1) IN ('6','8') AND acc_debit NOT LIKE '911%' AND type_of_cost IS NOT NULL AND amount>0
    AND ifnull(source_table,'') NOT LIKE '%Depreciation%' AND ifnull(source_table,'') NOT LIKE '%Distribution%' AND ifnull(source_table,'') NOT LIKE '%CIP%'`;
  // Trung vị theo khoản mục: một lượt đọc đã sắp xếp (nhanh hơn nhiều so với truy vấn từng khoản mục)
  const med = new Map(); let curT = null, buf = [];
  const flush = () => { if (curT != null && buf.length >= 10) med.set(curT, buf[buf.length >> 1]); };
  for (const r of db.prepare(`SELECT type_of_cost t, amount a FROM entries WHERE ${EXP} ORDER BY type_of_cost, amount`).iterate()) {
    if (r.t !== curT) { flush(); curT = r.t; buf = []; }
    buf.push(r.a);
  }
  flush();
  for (const r of db.prepare(`SELECT id, document_no doc, line_no line, acc_debit dr, acc_credit cr, amount amt, type_of_cost t FROM entries WHERE ${EXP} AND amount>100${S('')}`).iterate()) {
    const m = med.get(r.t);
    if (m != null && r.amt > CFG.outlierFactor * m) insErr.run(r.id, 'OUTLIER', 'M', `${fmt2(r.amt)} so với trung vị ${fmt2(m)}`, keyOf('OUTLIER', r));
  }
  const SELR = `e.id, e.document_no doc, e.line_no line, e.acc_debit dr, e.acc_credit cr, e.amount amt, e.quantity qty`;
  post({ type: 'progress', label: 'Quy tắc toàn cục: chứng từ trải nhiều kỳ…' });
  // Chứng từ có dòng thuộc nhiều tháng
  for (const r of db.prepare(`SELECT ${SELR}, d.ms FROM entries e JOIN (SELECT document_no, group_concat(DISTINCT ym) ms FROM entries
      WHERE document_no IS NOT NULL GROUP BY document_no HAVING count(DISTINCT ym)>1) d ON d.document_no=e.document_no WHERE 1${S('e.')}`).all())
    insErr.run(r.id, 'DOC_MULTI_MONTH', 'M', `Các tháng: ${String(r.ms).split(',').sort().join(',')}`, keyOf('DOC_MULTI_MONTH', r));
  post({ type: 'progress', label: 'Quy tắc toàn cục: nghi chia nhỏ khoản chi…' });
  // Nhiều khoản chi tiền cho cùng đối tượng trong một ngày
  for (const r of db.prepare(`SELECT ${SELR}, g.n, g.tot FROM entries e JOIN (SELECT partner_debit p, account_date d, count(DISTINCT document_no) n, sum(amount) tot FROM entries
      WHERE (acc_credit LIKE '111%' OR acc_credit LIKE '112%') AND partner_debit IS NOT NULL AND amount>0${S('')} GROUP BY partner_debit, account_date HAVING count(DISTINCT document_no)>=3) g
      ON g.p=e.partner_debit AND g.d=e.account_date WHERE (e.acc_credit LIKE '111%' OR e.acc_credit LIKE '112%') AND e.amount>0${S('e.')}`).all())
    insErr.run(r.id, 'SPLIT_PAYMENT', 'M', `${r.n} chứng từ chi trong ngày, tổng ${fmt2(r.tot)}`, keyOf('SPLIT_PAYMENT', r));
  post({ type: 'progress', label: 'Quy tắc toàn cục: xuất kho vượt tồn…' });
  // Xuất kho vượt tồn: luỹ kế giá trị theo mặt hàng, chỉ xét mặt hàng có chứng từ đầu tiên là nhập (đã thấy từ đầu lịch sử)
  const INV = c => `(${c} LIKE '15%' AND substr(${c},1,3) BETWEEN '151' AND '158' AND ${c} NOT LIKE '154%')`;
  let cur = null, bal = 0, valid = false;
  for (const r of db.prepare(`SELECT ${SELR}, e.ym, e.product, e.account_date d, ${INV('e.acc_debit')} isIn, ${INV('e.acc_credit')} isOut FROM entries e
      WHERE e.product IS NOT NULL AND (${INV('e.acc_debit')} OR ${INV('e.acc_credit')})${scope.from || scope.to ? ` AND e.product IN (SELECT x.product FROM entries x WHERE x.product IS NOT NULL${S('x.')})` : ''} ORDER BY e.product, e.account_date, ${INV('e.acc_debit')} DESC, e.id`).all()) {
    if (r.product !== cur) { cur = r.product; bal = 0; valid = !!r.isIn && !r.isOut && r.qty > 0; } // chứng từ đầu tiên phải là phiếu nhập thật (từ ngoài kho, có số lượng)
    if (r.isIn && !r.isOut) bal += r.amt; else if (r.isOut && !r.isIn) bal -= r.amt;
    if (valid && r.isOut && !r.isIn && bal < -0.01 && inYm(r.ym)) insErr.run(r.id, 'INV_NEGATIVE', 'H', `Tồn luỹ kế ${fmt2(bal)} sau khi xuất ngày ${r.d.split('-').reverse().join('/')}`, keyOf('INV_NEGATIVE', r));
  }
  // Đã ghi chi phí thực tế nhưng chưa huỷ trích 335
  post({ type: 'progress', label: 'Đang đối chiếu trích trước 335 với chi phí thực tế…' });
  for (const x of require('./accrual').match((q, ...a) => db.prepare(q).all(...a)).flagged) if (inYm(x.ym)) {
    const g = x.g, sh = s => String(s || '').split('_').slice(0, 2).join('_');
    insErr.run(x.id, 'ACCRUAL_NOT_REVERSED', g.sev, `Kỳ ${g.per}: đã trích ${fmt2(g.accrued)} (${g.accDocs.slice(0, 2).map(sh).join(', ')}), mới huỷ ${fmt2(g.released)}, còn treo ${fmt2(g.remain)}; chi phí thực tế ${fmt2(g.actual)}${g.invs.length ? ' HĐ ' + g.invs.slice(0, 2).join(', ') : ''}`,
      errKey('ACCRUAL_NOT_REVERSED', { doc: x.doc, line: x.line, dr: x.dr, cr: x.cr, amt: x.a }));
  }
  // Khoản mục làm gốc: khoản mục (Type of cost) / loại doanh thu (Type of revenue) có TK chủ đạo ≥ 80% → dòng ghi vào TK ít dùng (≤ 5%) bị đánh dấu
  post({ type: 'progress', label: 'Quy tắc toàn cục: khoản mục ↔ tài khoản…' });
  const NOAUTO = `ifnull(source_table,'') NOT LIKE '%Depreciation%' AND ifnull(source_table,'') NOT LIKE '%Distribution%' AND ifnull(source_table,'') NOT LIKE '%CIP%' AND ifnull(source_table,'')<>'OPENING_BALANCE'`;
  for (const [rk, item, acc, cond] of [['TCOST_ACC_ODD', 'type_of_cost', 'acc_debit', `(substr(acc_debit,1,1) IN ('6','8') AND acc_debit NOT LIKE '911%')`],
    ['TREV_ACC_ODD', 'type_of_revenue', 'acc_credit', `(acc_credit LIKE '511%' OR acc_credit LIKE '512%' OR acc_credit LIKE '515%' OR acc_credit LIKE '711%')`]]) {
    const st = new Map(); // item → {n, top, topN, accs: Map}
    for (const r of db.prepare(`SELECT ${item} t, ${acc} a, count(*) n FROM entries WHERE ${cond} AND ifnull(${item},'')<>'' AND ${NOAUTO} GROUP BY 1,2`).iterate()) {
      const g = st.get(r.t) || st.set(r.t, { n: 0, accs: new Map() }).get(r.t); g.n += r.n; g.accs.set(r.a, r.n); }
    const odd = new Map(); // item|acc → thông điệp
    for (const [it, g] of st) { if (g.n < 10) continue; const [ta, tn] = [...g.accs].sort((x, y) => y[1] - x[1])[0]; if (tn / g.n < 0.8) continue;
      for (const [a, n] of g.accs) if (a !== ta && n / g.n <= 0.05) odd.set(it + '\u0001' + a, `${String(it).slice(0, 50)}: thường ghi ${ta} (${tn}/${g.n} dòng, ${(tn / g.n * 100).toFixed(0)}%) – dòng này ghi ${a} (${n} dòng)`); }
    if (odd.size) { const q = db.prepare(`SELECT ${SELR} FROM entries e WHERE e.${item}=? AND e.${acc}=? AND ${cond.replace(/acc_(debit|credit)/g, 'e.acc_$1')}${S('e.')}`);
      for (const [k, msg] of odd) { const [it, a] = k.split('\u0001'); for (const r of q.all(it, a)) insErr.run(r.id, rk, 'M', msg, keyOf(rk, r)); } }
  }
  // Tồn quỹ tiền mặt âm: luỹ kế theo TK 111 chi tiết từ số dư đầu kỳ, theo ngày – chỉ khi dữ liệu có số dư đầu kỳ
  post({ type: 'progress', label: 'Quy tắc toàn cục: tồn quỹ tiền mặt…' });
  if (db.prepare(`SELECT 1 x FROM entries WHERE source_table='OPENING_BALANCE' LIMIT 1`).get()) {
    let cur = null, bal = 0; const neg = []; // [acc, date, bal]
    for (const r of db.prepare(`SELECT acc, d, sum(v) v FROM (SELECT acc_debit acc, account_date d, amount v FROM entries WHERE acc_debit LIKE '111%' AND NOT acc_credit LIKE '111%'
        UNION ALL SELECT acc_credit, account_date, -amount FROM entries WHERE acc_credit LIKE '111%' AND NOT acc_debit LIKE '111%') GROUP BY 1,2 ORDER BY 1,2`).iterate()) {
      if (r.acc !== cur) { cur = r.acc; bal = 0; } bal += r.v; if (bal < -0.01) neg.push([r.acc, r.d, bal]); }
    const q = db.prepare(`SELECT ${SELR}, e.ym FROM entries e WHERE e.acc_credit=? AND e.account_date=? AND e.acc_debit NOT LIKE '111%'`);
    for (const [a, d, b] of neg) for (const r of q.all(a, d)) if (inYm(r.ym)) insErr.run(r.id, 'CASH_NEGATIVE', 'H', `${a} cuối ngày ${String(d).split('-').reverse().join('/')} âm ${fmt2(b)}`, keyOf('CASH_NEGATIVE', r));
  }
  // Bút toán 112 thiếu số TK ngân hàng – chỉ khi trường đang được dùng (≥ 50% dòng 112 có ghi)
  for (const [side, col] of [['debit', 'bank_account'], ['credit', 'bank_account_cr']]) {
    const u = db.prepare(`SELECT count(*) n, sum(ifnull(${col},'')<>'') k FROM entries WHERE acc_${side} LIKE '112%' AND ${NOAUTO}`).get();
    if (!u.n || u.k / u.n < 0.5) continue;
    for (const r of db.prepare(`SELECT ${SELR} FROM entries e WHERE e.acc_${side} LIKE '112%' AND ifnull(e.${col},'')='' AND ifnull(e.source_table,'')<>'OPENING_BALANCE'${S('e.')}`).iterate())
      insErr.run(r.id, 'CASH_NO_BANK', 'L', `${side === 'debit' ? 'Nợ' : 'Có'} ${side === 'debit' ? r.dr : r.cr} không ghi ${side === 'debit' ? 'Bank Account' : 'Bank Account Credit'}`, keyOf('CASH_NO_BANK', r));
  }
  post({ type: 'progress', label: 'Quy tắc toàn cục: cặp tài khoản đối ứng hiếm…' });
  // Cặp tài khoản đối ứng hiếm
  if (db.prepare('SELECT count(*) n FROM entries').get().n >= 1000)
    for (const r of db.prepare(`SELECT ${SELR}, g.n FROM entries e JOIN (SELECT substr(acc_debit,1,3) a, substr(acc_credit,1,3) b, count(*) n FROM entries
        GROUP BY 1,2 HAVING count(*)<=2) g ON g.a=substr(e.acc_debit,1,3) AND g.b=substr(e.acc_credit,1,3) WHERE 1${S('e.')}`).all())
      insErr.run(r.id, 'RARE_PAIR', 'L', `Nợ ${r.dr.slice(0, 3)} / Có ${r.cr.slice(0, 3)} chỉ có ${r.n} lần`, keyOf('RARE_PAIR', r));
  // lỗi ghi nhận thủ công khi rà soát (VD chọn sai dòng tiền) – giữ lại sau mỗi lần phân tích
  try { const has = db.prepare(`SELECT 1 x FROM errors WHERE err_key=?`);
    for (const m of db.prepare(`SELECT m.* FROM err_manual m JOIN entries e ON e.id=m.entry_id WHERE 1${S('e.')}`).all()) if (!has.get(m.err_key)) insErr.run(m.entry_id, m.rule, m.sev, m.msg, m.err_key); } catch { }
  db.exec('COMMIT');
}

/* ---------- Phân tích dữ liệu theo kỳ (chạy toàn bộ quy tắc) ---------- */
// Quy tắc từng dòng chạy song song trên nhiều luồng CPU (mỗi luồng quét một khoảng id, chỉ đọc); luồng này gom kết quả và ghi.
function scanRange({ lo, hi, sc }) { // chạy trong luồng phụ
  const page = db.prepare(`SELECT ${SEL_ENTRY}, e.department AS _dept FROM entries e WHERE e.id>? AND e.id<=?${sc} ORDER BY e.id LIMIT ${BATCH}`);
  let last = lo, n = 0;
  for (;;) {
    const rows = page.all(last, hi); if (!rows.length) break;
    const out = [];
    // giá trị đã điều chỉnh (Điều chỉnh dữ liệu – field_adj) thay cho giá trị gốc khi rà soát
    let ADJ = new Map(); try { for (const x of db.prepare(`SELECT id, field, value FROM field_adj WHERE id>=? AND id<=?`).all(rows[0].id, rows.at(-1).id)) (ADJ.get(x.id) || ADJ.set(x.id, {}).get(x.id))[x.field] = x.value; } catch { }
    const AF = { contract: 'contract', location: 'location', plate: 'plate', asset: 'asset', dept: 'deptSub' };
    const CFR = require('./cfrule'), cfm = CFR.matcher(CFR.load((q, ...a) => db.prepare(q).all(...a))), C3 = a => /^11[123]/.test(a || '');
    let CFA = new Set(); try { CFA = new Set(db.prepare(`SELECT doc||'|'||d||'|'||dr||'|'||cr k FROM cf_adj`).all().map(x => x.k)); } catch { }
    for (const raw of rows) { const r = rowFromDb(raw), ad = ADJ.get(raw.id); if (ad) for (const f in ad) if (AF[f] && ad[f] != null && ad[f] !== '') r[AF[f]] = ad[f];
      if (CFA.size && CFA.has([r.doc, raw.date ?? '', r.dr, r.cr].join('|'))) r._cfAdj = true; // đã điều chỉnh loại dòng tiền
      // quy tắc dòng tiền: mã NV chọn đúng theo quy tắc → không báo sai; khác quy tắc → lỗi CF_RULE (chưa chọn → giữ CF_MISSING)
      else if (C3(r.dr) !== C3(r.cr)) { const rec = C3(r.dr), e = require('./rules').cfCode(r.cf), u = cfm({ dir: rec ? 'Thu' : 'Chi', other: rec ? r.cr : r.dr, bpo: rec ? r.bpCr : r.bp, t: r.tcost, ds: r.desc, erp: e });
        if (u && e && e !== 'TR') { r._cfAdj = true; if (u.code !== e) r._cfRule = u; } else if (u && e === 'TR') { r._cfAdj = true; r._cfRule = u; } }
      // khoá phụ theo Accounted Amount: giữ trạng thái xử lý đã lưu trước khi đổi cơ sở số tiền (Source / Accounted)
      const alt = r.amtAcc != null && Math.abs(r.amtAcc - r.amt) > 0.004 ? { ...r, amt: r.amtAcc } : null;
      for (const e of checkRow(r)) out.push([raw.id, e.k, e.s, e.msg, errKey(e.k, r), raw.ym, r.user, raw._dept ?? null, r.doc ?? null, alt ? errKey(e.k, alt) : null]); }
    last = rows.at(-1).id; n += rows.length; post({ type: 'errs', list: out, n: rows.length });
  }
  return { n };
}
async function analyze({ from = '', to = '', todo = false } = {}) {
  const sc0 = (from ? ` AND e.ym>='${from}'` : '') + (to ? ` AND e.ym<='${to}'` : ''), sc = sc0 + (todo ? ' AND e.id IN (SELECT id FROM scan_todo)' : '');
  const total = db.prepare(`SELECT count(*) n FROM entries e WHERE 1${sc}`).get().n;
  const t0 = Date.now();
  post({ type: 'progress', label: 'Đang xoá kết quả phân tích cũ của kỳ', pct: 0 });
  const big = total > 200000; // kỳ lớn: gỡ chỉ mục lỗi để xoá/chèn hàng loạt nhanh, dựng lại một lần ở cuối; kỳ nhỏ (1 tháng) giữ chỉ mục
  if (big) dropErrIndexes(db);
  db.exec('BEGIN');
  if (sc) db.exec(`DELETE FROM errors WHERE entry_id IN (SELECT e.id FROM entries e WHERE 1${sc})`); else db.exec('DELETE FROM errors');
  // phân tích bổ sung: quy tắc toàn cục của kỳ được tính lại (trừ lỗi ghi nhận thủ công)
  if (todo) db.exec(`DELETE FROM errors WHERE rule IN (${require('./rules').SET_RULES.map(r => r.k).filter(k => k !== 'CF_MANUAL').map(k => `'${k}'`).join(',')}) AND entry_id IN (SELECT e.id FROM entries e WHERE 1${sc0})`);
  db.exec('COMMIT');
  const rv = new Map(db.prepare(`SELECT err_key k, status s FROM reviews WHERE ifnull(status,'')<>''`).all().map(r => [r.k, r.s]));
  const ids = db.prepare(`SELECT min(e.id) lo, max(e.id) hi FROM entries e WHERE 1${sc}`).get();
  const K = total < 50000 ? 1 : Math.max(1, Math.min(6, os.cpus().length - 1));
  let done = 0;
  const mv = db.prepare(`UPDATE OR IGNORE reviews SET err_key=? WHERE err_key=?`);
  const write = list => { db.exec('BEGIN'); for (const x of list) { const alt = x.pop(); let st = rv.get(x[4]);
      if (!st && alt && rv.has(alt)) { st = rv.get(alt); mv.run(x[4], alt); rv.set(x[4], st); rv.delete(alt); } // chuyển trạng thái đã lưu sang khoá mới
      insErrFull.run(...x, st || 'open'); } db.exec('COMMIT'); };
  if (ids.lo != null) {
    const step = Math.ceil((ids.hi - ids.lo + 1) / K), parts = [];
    for (let k = 0; k < K; k++) parts.push({ lo: ids.lo - 1 + k * step, hi: Math.min(ids.hi, ids.lo - 1 + (k + 1) * step), sc });
    await Promise.all(parts.map(a => new Promise((res, rej) => {
      const w = new Worker(__filename, { workerData: { dbPath: workerData.dbPath, task: 'scan', args: a } });
      w.on('message', m => {
        if (m.type === 'errs') { write(m.list); done += m.n; post({ type: 'progress', label: `Đang phân tích từng bút toán (${K} luồng song song)`, rows: done, pct: done / total * 80, secs: (Date.now() - t0) / 1000 }); }
        else if (m.type === 'done') res(); else if (m.type === 'error') rej(new Error(m.error));
      });
      w.on('error', rej);
    })));
  }
  setRules({ from, to });
  db.exec(`DELETE FROM errors WHERE entry_id IN (SELECT id FROM entries WHERE source_table='OPENING_BALANCE')`); // số dư đầu kỳ không phải bút toán của nhân viên
  post({ type: 'progress', label: big ? 'Đang dựng chỉ mục kết quả rà soát…' : 'Đang hoàn tất…', pct: 95 });
  require('./db').fillErrCols(db); if (big) createErrIndexes(db); require('./db').rebuildErrSum(db, from, to); db.exec('PRAGMA optimize');
  const ms = db.prepare(`UPDATE months SET analyzed_ver=? WHERE 1${sc0.replace(/e\.ym/g, 'ym')} RETURNING ym`).all(RULES_VERSION).map(r => r.ym);
  return { rows: total, months: ms.length, secs: (Date.now() - t0) / 1000 };
}

/* ---------- Bổ sung mã hàng / ĐVT / kho cho dữ liệu đã nạp (không thay dữ liệu) ---------- */
async function enrichFile({ file, name }) {
  const size = fs.statSync(file).size;
  let read = 0, n = 0, matched = 0, updated = 0, notFound = 0, ambiguous = 0, skipped = 0, map = null, t0 = Date.now(), lastPost = 0;
  const rows = /\.csv$|\.txt$/i.test(name) ? csvRows(file, b => read += b) : xlsxRows(file, b => read += b);
  // Khớp theo số chứng từ + line + TK Nợ + TK Có + số tiền
  const find = db.prepare(`SELECT id, product, uom, locator, locator_credit, location, plate, asset FROM entries WHERE document_no IS ? AND line_no IS ? AND acc_debit=? AND acc_credit=? AND abs(coalesce(amount_acc,amount)-?)<0.005`);
  const updAmt = db.prepare(`UPDATE entries SET amount_acc=coalesce(?,amount_acc), amount_src=coalesce(?,amount_src), code_booking=coalesce(?,code_booking), amount=? WHERE id=?`); let amtUpd = 0, srN = 0;
  const upd = db.prepare(`UPDATE entries SET product=coalesce(?,product), uom=coalesce(?,uom), locator=coalesce(?,locator), locator_credit=coalesce(?,locator_credit),
    dist_from=coalesce(?,dist_from), dist_to=coalesce(?,dist_to), currency=coalesce(?,currency), rate=coalesce(?,rate), rate_vnd=coalesce(?,rate_vnd),
    group_cost=coalesce(?,group_cost), services=coalesce(?,services), location=coalesce(?,location), project=coalesce(?,project), period=coalesce(?,period), plate=coalesce(?,plate), asset=coalesce(?,asset), sales_region=coalesce(?,sales_region), bank_account=coalesce(?,bank_account), bank_account_cr=coalesce(?,bank_account_cr), enriched=1 WHERE id=?`);
  const samples = [];
  db.exec('BEGIN');
  try {
    for await (const vals of rows) {
      if (!map) { map = headerMap(vals); continue; }
      if (vals.every(v => v == null || v === '')) continue;
      const r = normalize(vals, map); n++;
      const hit = find.all(r.doc ?? null, r.line ?? null, r.dr, r.cr, r.amtAcc ?? r.amt); // dữ liệu cũ lưu Accounted Amount
      if (!hit.length) { notFound++; if (samples.length < 20) samples.push(`${r.doc} line ${r.line} · ${r.dr}/${r.cr} · ${r.amt}`); continue; }
      if (hit.length > 1) ambiguous++; if (r.salesRegion) srN++;
      matched++;
      if (r.amtSrc != null || r.codeBooking) for (const h of hit) { updAmt.run(r.amtAcc, r.amtSrc, r.codeBooking, r.amt, h.id); amtUpd++; } // Source Amount / Code Booking; amount theo cài đặt
      if (!r.product && !r.loc && !r.locCr && !r.uom && !r.location && !r.plate && !r.asset && !r.salesRegion && !r.bankDr && !r.bankCr && r.amtSrc == null && !r.codeBooking) skipped++; // file gốc cũng không có mã hàng/kho: chỉ đánh dấu đã đối chiếu
      for (const h of hit) { upd.run(r.product, r.uom, r.loc, r.locCr, r.distFrom, r.distTo, r.currency, r.rate, r.rateVnd, r.grpCost, r.services, r.location, r.project, r.period, r.plate, r.asset, r.salesRegion, r.bankDr, r.bankCr, h.id); if (h.product !== r.product || h.uom !== r.uom || h.locator !== r.loc || h.locator_credit !== r.locCr || (r.location && h.location !== r.location) || (r.plate && h.plate !== r.plate) || (r.asset && h.asset !== r.asset)) updated++; }
      if (n % BATCH === 0) {
        db.exec('COMMIT'); db.exec('BEGIN');
        if (Date.now() - lastPost > 400) { lastPost = Date.now(); post({ type: 'progress', rows: n, pct: Math.min(99, read / size * 100), secs: (Date.now() - t0) / 1000 }); }
      }
    }
    db.exec('COMMIT');
  } catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} throw e; }
  if (!map) throw new Error('Không đúng định dạng file hạch toán (thiếu cột Account / Accounted Amount).');
  // Thông tin hàng tồn kho thay đổi → các tháng liên quan cần phân tích lại
  db.exec(`UPDATE months SET analyzed_ver=NULL WHERE ym IN (SELECT DISTINCT ym FROM entries WHERE enriched=1)`);
  if (amtUpd || srN) { post({ type: 'progress', label: 'Đang tổng hợp lại sổ (số tiền / Sales Region mới)…' }); rebuildAgg(db); }
  return { rows: n, matched, updated, notFound, ambiguous, skipped, samples, amtUpd, secs: (Date.now() - t0) / 1000 };
}

/* ---------- Số dư đầu kỳ (file mẫu) ---------- */
// Mỗi dòng: TK + đối tượng (+ hợp đồng / đề nghị TU / khoản mục / mặt hàng) + Dư Nợ / Dư Có. Lưu như bút toán đối ứng với TK giả 'OB'.
async function importOpening({ file, name }) {
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(file);
  const ws = wb.worksheets[0]; if (!ws) throw new Error('File không có sheet dữ liệu.');
  const head = ws.getRow(1).values.slice(1).map(h => String(cell(h) ?? '').trim().toLowerCase());
  const col = (...names) => { const i = head.findIndex(h => names.some(n => h === n || h.startsWith(n))); return i < 0 ? null : i; };
  const C = { acc: col('tài khoản', 'tk', 'account'), bp: col('đối tượng', 'business partner'), contract: col('hợp đồng', 'contract'), adv: col('đề nghị tạm ứng', 'advance'),
    tcost: col('khoản mục', 'type of cost'), product: col('mặt hàng', 'product'), date: col('ngày số dư', 'ngày', 'date'), due: col('hạn thanh toán', 'due'),
    dr: col('dư nợ', 'debit'), cr: col('dư có', 'credit'), qty: col('số lượng', 'quantity'), desc: col('diễn giải', 'description') };
  if (C.acc == null || (C.dr == null && C.cr == null) || C.date == null) throw new Error('Thiếu cột bắt buộc: Tài khoản, Ngày số dư, Dư Nợ / Dư Có (dùng file mẫu).');
  const { lastInsertRowid: importId } = db.prepare(`INSERT INTO imports(file_name,file_hash,status,schema) VALUES(?,?,'pending',2)`).run('Số dư đầu kỳ: ' + name, name);
  let n = 0, skipped = 0;
  db.exec('BEGIN');
  try {
    ws.eachRow((row, i) => {
      if (i === 1) return;
      const v = row.values.slice(1), g = k => C[k] == null ? null : cell(v[C[k]]);
      const acc = String(g('acc') ?? '').trim().split(/[_\s]/)[0]; if (!acc) return;
      if (/^v[íi] d[ụu]/i.test(String(g('desc') ?? '').trim())) { skipped++; return; } // dòng ví dụ của file mẫu
      const date = isoDate(g('date')); if (!date) throw new Error(`Dòng ${i}: thiếu hoặc sai Ngày số dư.`);
      const base = { line: i, doc: 'SO-DU-DAU-KY', date, due: isoDate(g('due')), amt: 0, qty: num(g('qty')), contract: str(g('contract')), adv: str(g('adv')), tcost: str(g('tcost')),
        product: str(g('product')), desc: str(g('desc')) || 'Số dư đầu kỳ', table: 'OPENING_BALANCE', user: 'Số dư đầu kỳ', currency: 'USD' };
      const dr = num(g('dr')) || 0, cr = num(g('cr')) || 0, bp = str(g('bp'));
      if (dr) { writeRow(importId, { ...base, amt: dr, dr: acc, cr: 'OB', drName: acc, crName: 'OB_Số dư đầu kỳ', bp, bpCr: null }); n++; }
      if (cr) { writeRow(importId, { ...base, amt: cr, dr: 'OB', cr: acc, drName: 'OB_Số dư đầu kỳ', crName: acc, bp: null, bpCr: bp }); n++; }
    });
    db.exec('COMMIT');
  } catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} db.prepare('DELETE FROM imports WHERE id=?').run(importId); throw e; }
  db.prepare(`UPDATE imports SET status='ok' WHERE id=?`).run(importId);
  refreshImports();
  // tháng chỉ chứa số dư đầu kỳ: coi như đã phân tích
  db.prepare(`UPDATE months SET analyzed_ver=? WHERE ym IN (SELECT DISTINCT ym FROM entries WHERE import_id=?) AND NOT EXISTS (SELECT 1 FROM entries x WHERE x.ym=months.ym AND ifnull(x.source_table,'')<>'OPENING_BALANCE')`).run(RULES_VERSION, importId);
  return { rows: n, skipped };
}

/* ---------- Nạp lại (thay thế tháng): giữ mọi điều chỉnh, dữ liệu bổ sung và kết quả phân tích của bút toán không đổi ---------- */
// Ghép bút toán cũ → mới: trước theo toàn bộ nội dung gốc (không kể cột bổ sung), còn lại theo chữ ký (chứng từ, ngày, TK, số tiền, đối tượng); dòng trùng nhau ghép lần lượt theo line.
const ENR = ['product', 'uom', 'locator', 'locator_credit', 'dist_from', 'dist_to', 'currency', 'rate', 'rate_vnd', 'group_cost', 'services', 'location', 'project', 'period', 'plate', 'asset', 'sales_region', 'bank_account', 'bank_account_cr', 'amount_src', 'code_booking'];
const FULLX = COLS.map(c => c[1]).filter(c => !ENR.includes(c) && !['amount', 'amount_acc'].includes(c)).map(c => `ifnull(${c},'')`).join("||char(31)||") + "||char(31)||cast(round(coalesce(amount_acc,amount)*100) AS INTEGER)";
const SIGE = `document_no||'|'||account_date||'|'||acc_debit||'|'||acc_credit||'|'||cast(round(coalesce(amount_acc,amount)*100) AS INTEGER)||'|'||ifnull(partner_debit,'')||'|'||ifnull(partner_credit,'')`;
const KEEP_T = [['field_adj', 'id'], ['fa_ok', 'id'], ['lg_line', 'id'], ['dim_mark', 'id'], ['tax_period', 'id'], ['tax_auto', 'id'], ['r1388_wrong', 'id'], ['r1388_exempt', 'id'], ['adv_backup', 'id'], ['err_manual', 'entry_id']];
// Trạng thái các quy tắc toàn cục liên quan tới bút toán thay đổi (temp.chg): trung vị khoản mục (OUTLIER), TK chủ đạo / TK ít dùng (TCOST / TREV_ACC_ODD),
// số lần cặp TK cấp 3 (RARE_PAIR), tỷ lệ ghi số TK ngân hàng (CASH_NO_BANK). excl = import đang nạp (trạng thái trước khi thay).
function gstate(excl) { const X = excl ? ` AND import_id<>${+excl}` : '', st = { med: {}, odd: {}, rare: {}, bank: '' };
  const EXP = `substr(acc_debit,1,1) IN ('6','8') AND acc_debit NOT LIKE '911%' AND amount>0 AND ifnull(source_table,'') NOT LIKE '%Depreciation%' AND ifnull(source_table,'') NOT LIKE '%Distribution%' AND ifnull(source_table,'') NOT LIKE '%CIP%'`;
  const NOAUTO = `ifnull(source_table,'') NOT LIKE '%Depreciation%' AND ifnull(source_table,'') NOT LIKE '%Distribution%' AND ifnull(source_table,'') NOT LIKE '%CIP%' AND ifnull(source_table,'')<>'OPENING_BALANCE'`;
  for (const { tc } of db.prepare(`SELECT DISTINCT tc FROM temp.chg WHERE tc IS NOT NULL`).all()) {
    const L = db.prepare(`SELECT amount a FROM entries WHERE ${EXP} AND type_of_cost=?${X} ORDER BY amount`).all(tc).map(r => r.a); st.med[tc] = L.length >= 10 ? L[L.length >> 1] : null; }
  for (const [k, item, acc, cond] of [['c', 'type_of_cost', 'acc_debit', `(substr(acc_debit,1,1) IN ('6','8') AND acc_debit NOT LIKE '911%')`], ['r', 'type_of_revenue', 'acc_credit', `(acc_credit LIKE '511%' OR acc_credit LIKE '512%' OR acc_credit LIKE '515%' OR acc_credit LIKE '711%')`]])
    for (const { t } of db.prepare(`SELECT DISTINCT ${k === 'c' ? 'tc' : 'tr'} t FROM temp.chg WHERE ${k === 'c' ? 'tc' : 'tr'} IS NOT NULL`).all()) {
      const A = db.prepare(`SELECT ${acc} a, count(*) n FROM entries WHERE ${cond} AND ${item}=? AND ${NOAUTO}${X} GROUP BY 1 ORDER BY n DESC`).all(t), n = A.reduce((x, r) => x + r.n, 0);
      st.odd[k + '|' + t] = n < 10 || A[0].n / n < 0.8 ? '' : A[0].a + ':' + A.slice(1).filter(r => r.n / n <= 0.05).map(r => r.a).sort().join(','); }
  for (const { p } of db.prepare(`SELECT DISTINCT substr(dr,1,3)||'|'||substr(cr,1,3) p FROM temp.chg`).all()) { const [a, b] = p.split('|');
    st.rare[p] = db.prepare(`SELECT count(*) n FROM entries WHERE substr(acc_debit,1,3)=? AND substr(acc_credit,1,3)=?${X}`).get(a, b).n; }
  st.big = db.prepare(`SELECT count(*) n FROM entries WHERE 1${X}`).get().n >= 1000;
  st.bank = ['debit', 'credit'].map(side => { const c = side === 'debit' ? 'bank_account' : 'bank_account_cr', u = db.prepare(`SELECT count(*) n, sum(ifnull(${c},'')<>'') k FROM entries WHERE acc_${side} LIKE '112%' AND ${NOAUTO}${X}`).get(); return u.n && u.k / u.n >= 0.5 ? 1 : 0; }).join('');
  return st; }
// Tháng (ngoài các tháng vừa nạp) có kết quả quy tắc toàn cục có thể đổi do bút toán thay đổi
function affectedMonths(before, after) { const M = new Set(), q = (sql, ...a) => { for (const r of db.prepare(sql).all(...a)) M.add(r.ym); };
  q(`SELECT DISTINCT e.ym FROM entries e JOIN temp.chg c ON e.acc_debit=c.dr AND e.acc_credit=c.cr AND e.amount=c.amt`); // DUPLICATE
  q(`SELECT DISTINCT ym FROM entries WHERE document_no IN (SELECT doc FROM temp.chg WHERE doc IS NOT NULL)`); // DOC_MULTI_MONTH
  for (const tc of Object.keys(after.med)) if (before.med[tc] !== after.med[tc]) q(`SELECT DISTINCT ym FROM entries WHERE type_of_cost=?`, tc); // OUTLIER
  for (const k of Object.keys(after.odd)) if (before.odd[k] !== after.odd[k] || after.odd[k]) { const [t, v] = [k.slice(0, 1), k.slice(2)]; // TK ít dùng: tập đổi → mọi tháng có khoản mục; giữ nguyên → chỉ dòng ghi TK ít dùng (thông điệp có số đếm)
    if (before.odd[k] !== after.odd[k]) q(`SELECT DISTINCT ym FROM entries WHERE ${t === 'c' ? 'type_of_cost' : 'type_of_revenue'}=?`, v);
    else { const odd = String(after.odd[k]).split(':')[1]; if (odd) for (const a of odd.split(',')) q(`SELECT DISTINCT ym FROM entries WHERE ${t === 'c' ? 'type_of_cost=? AND acc_debit=?' : 'type_of_revenue=? AND acc_credit=?'}`, v, a); } }
  for (const p of Object.keys(after.rare)) if ((before.rare[p] <= 2 || after.rare[p] <= 2 || before.big !== after.big) && before.rare[p] !== after.rare[p]) { const [a, b] = p.split('|'); q(`SELECT DISTINCT ym FROM entries WHERE substr(acc_debit,1,3)=? AND substr(acc_credit,1,3)=?`, a, b); } // RARE_PAIR
  const d0 = (db.prepare(`SELECT min(d) d FROM temp.chg`).get() || {}).d;
  q(`SELECT DISTINCT ym FROM entries WHERE product IN (SELECT prod FROM temp.chg WHERE prod IS NOT NULL) AND account_date>=?`, d0 || '0000'); // INV_NEGATIVE (luỹ kế theo mặt hàng)
  if (db.prepare(`SELECT 1 x FROM temp.chg WHERE dr LIKE '111%' OR cr LIKE '111%' LIMIT 1`).get()) q(`SELECT DISTINCT ym FROM entries WHERE (acc_debit LIKE '111%' OR acc_credit LIKE '111%') AND account_date>=?`, d0 || '0000'); // CASH_NEGATIVE
  if (db.prepare(`SELECT 1 x FROM temp.chg WHERE dr LIKE '335%' OR cr LIKE '335%' LIMIT 1`).get()) q(`SELECT DISTINCT ym FROM entries WHERE (acc_debit LIKE '335%' OR acc_credit LIKE '335%' OR substr(acc_debit,1,1) IN ('6','8')) AND (partner_debit IN (SELECT bp FROM temp.chg) OR partner_credit IN (SELECT bpc FROM temp.chg) OR partner_credit IN (SELECT bp FROM temp.chg) OR partner_debit IN (SELECT bpc FROM temp.chg))`); // ACCRUAL_NOT_REVERSED
  if (before.bank !== after.bank) q(`SELECT ym FROM months`); // CASH_NO_BANK: tỷ lệ ghi số TK ngân hàng vượt / dưới ngưỡng
  return M; }
function carryOver(months, importId, open = false) {
  const has = t => !!db.prepare(`SELECT 1 FROM sqlite_master WHERE type='table' AND name=?`).get(t), res = { same: [], changed: [], pairs: 0, adj: 0, errs: 0, resig: [], oldLeft: [] };
  db.exec('CREATE TEMP TABLE IF NOT EXISTS idmap(o INTEGER PRIMARY KEY, n INTEGER, full INTEGER); DELETE FROM idmap;');
  const ins = db.prepare('INSERT OR IGNORE INTO idmap(o, n, full) VALUES(?,?,?)');
  db.exec('BEGIN');
  try {
    for (const m of months) { post({ type: 'progress', label: 'Đang ghép bút toán cũ – mới tháng ' + m });
      const q = w => db.prepare(`SELECT id, document_no doc, line_no ln, acc_debit||'|'||acc_credit pk, ${SIGE} s, ${FULLX} f FROM entries WHERE ym=? AND ${w} ORDER BY line_no, id`);
      const old = q('import_id<>?').all(m, importId), neu = q('import_id=?').all(m, importId);
      if (!old.length) continue; const byF = new Map(), used = new Set(), rest = [];
      for (const o of old) (byF.get(o.f) || byF.set(o.f, []).get(o.f)).push(o.id);
      for (const n of neu) { const L = byF.get(n.f); if (L && L.length) { const o = L.shift(); used.add(o); ins.run(o, n.id, 1); res.pairs++; } else rest.push(n); }
      const bySig = new Map(); for (const o of old) if (!used.has(o.id)) (bySig.get(o.s) || bySig.set(o.s, []).get(o.s)).push(o.id);
      let sig = 0; const rest2 = [];
      for (const n of rest) { const L = bySig.get(n.s); if (L && L.length) { used.add(L[0]); ins.run(L.shift(), n.id, 0); res.pairs++; sig++; } else rest2.push(n); }
      // bút toán bị sửa trên ERP (số tiền / TK / đối tượng): ghép theo số chứng từ + line khi cặp này là duy nhất ở cả hai phía
      const O = new Map(old.map(o => [o.id, o])), key = x => x.doc != null && x.ln != null ? x.doc + '\u0001' + x.ln : null, cntO = new Map(), cntN = new Map(), byDL = new Map();
      for (const o of old) { const k = key(o); if (k) cntO.set(k, (cntO.get(k) || 0) + 1); } for (const n of neu) { const k = key(n); if (k) cntN.set(k, (cntN.get(k) || 0) + 1); }
      for (const o of old) { const k = key(o); if (k && !used.has(o.id) && cntO.get(k) === 1) byDL.set(k, o.id); }
      for (const n of rest2) { const k = key(n), o = k && cntN.get(k) === 1 ? byDL.get(k) : null; if (o) { byDL.delete(k); used.add(o); ins.run(o, n.id, 0); res.pairs++; sig++; if (O.get(o).s !== n.s) res.resig.push([O.get(o).s, n.id]); } }
      const leftOld = old.length - used.size;
      for (const o of old) if (!used.has(o.id)) res.oldLeft.push(o.id); // bút toán bị bỏ – dùng để xác định tháng khác bị ảnh hưởng
      if (!rest.length && !leftOld) res.same.push(m); else res.changed.push({ ym: m, add: rest.length - sig, edit: sig, del: leftOld }); }
    // điều chỉnh / đánh dấu của người dùng
    for (const [t, c] of KEEP_T) { if (!has(t)) continue;
      res.adj += db.prepare(`UPDATE OR REPLACE ${t} SET ${c}=(SELECT n FROM idmap WHERE o=${t}.${c}) WHERE ${c} IN (SELECT o FROM idmap)`).run().changes; }
    // điều chỉnh khoá theo chữ ký nội dung (dòng tiền, bên liên quan) của bút toán bị sửa → chữ ký mới
    if (res.resig.length) { const ns = db.prepare(`SELECT ${SIGE} s, document_no doc, account_date d, acc_debit dr, acc_credit cr, coalesce(amount_acc,amount) a, partner_debit bp, partner_credit bpCr, ym FROM entries WHERE id=?`);
      const cf = has('cf_adj') && db.prepare(`UPDATE OR REPLACE cf_adj SET sig=?, doc=?, d=?, dr=?, cr=?, a=?, bp=?, bpCr=?, ym=? WHERE sig=?`), ig = has('ig_adj') && db.prepare(`UPDATE OR REPLACE ig_adj SET sig=?, doc=?, d=?, a=? WHERE sig=?`);
      for (const [os, nid] of res.resig) { const e = ns.get(nid); if (!e || e.s === os) continue;
        if (cf) res.adj += cf.run('c:' + e.s, e.doc, e.d, e.dr, e.cr, e.a, e.bp, e.bpCr, e.ym, 'c:' + os).changes; if (ig) res.adj += ig.run('r:' + e.s, e.doc, e.d, e.a, 'r:' + os).changes; } }
    if (has('field_adj')) db.exec(`UPDATE field_adj SET sig=(SELECT ${SIGE} FROM entries e WHERE e.id=field_adj.id) WHERE id IN (SELECT n FROM idmap WHERE full=0)`);
    if (has('r1388_exempt')) db.exec(`UPDATE OR REPLACE r1388_exempt SET k='e:'||id WHERE kind='e' AND id IS NOT NULL AND k<>'e:'||id`);
    // kết quả phân tích của bút toán giữ nguyên nội dung
    res.errs = db.prepare(`UPDATE errors SET entry_id=(SELECT n FROM idmap WHERE o=errors.entry_id) WHERE entry_id IN (SELECT o FROM idmap WHERE full=1)`).run().changes;
    try { db.exec(`UPDATE err_doc SET eid=(SELECT n FROM idmap WHERE o=err_doc.eid) WHERE eid IN (SELECT o FROM idmap)`); } catch { }
    // dữ liệu đã bổ sung (mã hàng, kho, vị trí, biển số, tài sản, Source Amount, Code Booking…): file mới không có thì giữ giá trị cũ
    db.exec(`UPDATE entries SET ${ENR.map(c => `${c}=coalesce(entries.${c}, o.${c})`).join(', ')}, enriched=max(ifnull(entries.enriched,0), ifnull(o.enriched,0)),
      amount=CASE WHEN entries.amount_src IS NULL AND o.amount_src IS NOT NULL THEN o.amount ELSE entries.amount END
      FROM idmap m JOIN entries o ON o.id=m.o WHERE entries.id=m.n`);
    // bút toán mới / sửa của tháng có thay đổi → chỉ phân tích các dòng này
    db.exec(`CREATE TABLE IF NOT EXISTS scan_todo(id INTEGER PRIMARY KEY); DELETE FROM scan_todo;`);
    for (const c of res.changed) db.prepare(`INSERT OR IGNORE INTO scan_todo(id) SELECT id FROM entries WHERE import_id=? AND ym=? AND id NOT IN (SELECT n FROM idmap WHERE full=1)`).run(importId, c.ym);
    res.resig = res.resig.length;
    // bút toán thêm / sửa / bỏ (cả bản cũ và mới) + trạng thái quy tắc toàn cục TRƯỚC khi nạp lại (không kể dòng mới nạp)
    db.exec(`DROP TABLE IF EXISTS temp.chg; CREATE TEMP TABLE chg AS SELECT acc_debit dr, acc_credit cr, amount amt, document_no doc, type_of_cost tc, type_of_revenue tr, product prod, partner_debit bp, partner_credit bpc, account_date d, ym FROM entries WHERE 0;
      DROP TABLE IF EXISTS temp.oldleft; CREATE TEMP TABLE oldleft(id INTEGER PRIMARY KEY);`);
    { const io = db.prepare('INSERT OR IGNORE INTO temp.oldleft(id) VALUES(?)'); for (const id of res.oldLeft) io.run(id); }
    db.exec(`INSERT INTO temp.chg SELECT acc_debit, acc_credit, amount, document_no, type_of_cost, type_of_revenue, product, partner_debit, partner_credit, account_date, ym FROM entries
      WHERE id IN (SELECT id FROM temp.oldleft) OR id IN (SELECT o FROM idmap WHERE full=0) OR id IN (SELECT id FROM scan_todo)`);
    // tháng đang làm (tháng cuối cùng của sổ): không chụp trạng thái quy tắc toàn cục cho các tháng trước – nạp lại nhanh
    if (!open) { post({ type: 'progress', label: 'Đang ghi nhận trạng thái quy tắc toàn cục trước khi thay…' }); res.before = gstate(importId); } res.oldLeft = res.oldLeft.length; res.open = open;
    db.exec('COMMIT');
  } catch (e) { try { db.exec('ROLLBACK'); } catch { } throw e; }
  return res;
}

/* ---------- Điều phối ---------- */
const TASKS = {
  import: importFile,
  enrich: enrichFile,
  opening: importOpening,
  // mode: 'replace' = thay dữ liệu tháng trùng; 'merge' = giữ dữ liệu cũ, chỉ thêm bút toán chưa có; khác = tháng mới
  async finalize({ importId, replace, mode }) {
    if (replace) mode = 'replace';
    const months = db.prepare('SELECT DISTINCT ym FROM entries WHERE import_id=? AND ym IS NOT NULL').all(importId).map(r => r.ym);
    let merged = 0;
    let keep = null; const prevOk = new Set(db.prepare('SELECT ym FROM months WHERE analyzed_ver=?').all(RULES_VERSION).map(r => r.ym));
    if (mode === 'replace') { const mx = (db.prepare(`SELECT max(ym) m FROM entries WHERE import_id<>? AND ym NOT IN (${months.map(() => '?').join(',') || "''"})`).get(importId, ...months) || {}).m || '';
      const open = !!months.length && months.every(m => m > mx); // các tháng nạp lại đều sau mọi tháng khác ⇒ tháng đang làm, chưa chốt
      try { keep = carryOver(months, importId, open); } catch (e) { keep = { err: String(e.message || e) }; } deleteMonths(months, importId); }
    if (mode === 'merge') {
      post({ type: 'progress', label: 'Đang gộp – bỏ các bút toán đã có…' });
      db.exec('BEGIN');
      merged = db.prepare(`DELETE FROM entries WHERE import_id=? AND EXISTS (SELECT 1 FROM entries x WHERE x.import_id<>entries.import_id
        AND x.document_no IS entries.document_no AND x.line_no IS entries.line_no AND x.acc_debit=entries.acc_debit AND x.acc_credit=entries.acc_credit AND abs(x.amount-entries.amount)<0.005)`).run(importId).changes;
      db.exec('COMMIT');
    }
    db.prepare(`UPDATE imports SET status='ok' WHERE id=?`).run(importId);
    refreshImports();
    post({ type: 'progress', label: 'Đang cập nhật bảng tổng hợp báo cáo…' }); rebuildAgg(db, months);
    // tháng mới nạp: chưa phân tích – trừ tháng nạp lại có nội dung y hệt (kết quả phân tích đã được chuyển sang bút toán mới)
    const same = new Set(keep && keep.same || []), mark = db.prepare('UPDATE months SET analyzed_ver=NULL WHERE ym=?'); for (const m of months) if (!same.has(m)) mark.run(m);
    // tháng có thay đổi đã phân tích trước đó: chỉ phân tích các bút toán mới / sửa (+ quy tắc toàn cục của tháng) thay vì cả tháng
    if (keep && !keep.err && keep.changed.length) { keep.inc = [];
      for (const c of keep.changed) { if (!prevOk.has(c.ym)) continue; const n = db.prepare('SELECT count(*) n FROM scan_todo t JOIN entries e ON e.id=t.id WHERE e.ym=?').get(c.ym).n;
        try { await analyze({ from: c.ym, to: c.ym, todo: true }); keep.inc.push({ ym: c.ym, n }); } catch (e) { keep.incErr = String(e.message || e); } }
      try { db.exec('DELETE FROM scan_todo'); } catch { } }
    // tháng khác đã phân tích có cùng cặp TK với bút toán thêm / sửa / bỏ → chỉ tính lại quy tắc toàn cục (không quét lại từng bút toán)
    if (keep && !keep.err && keep.changed.length && keep.before) { try {
      const done = new Set(months), ok = new Set(db.prepare('SELECT ym FROM months WHERE analyzed_ver=?').all(RULES_VERSION).map(r => r.ym)), all = db.prepare('SELECT ym FROM months ORDER BY ym').all().map(r => r.ym);
      const aff = new Set([...affectedMonths(keep.before, gstate(0))].filter(m => !done.has(m) && ok.has(m)));
      const runs = []; let cur = null; for (const m of all) { if (aff.has(m)) { if (!cur) runs.push(cur = [m, m]); else cur[1] = m; } else if (!(ok.has(m) && cur && !done.has(m))) cur = null; }
      // dải liên tiếp gồm các tháng đã phân tích (tháng ở giữa không bị ảnh hưởng vẫn tính lại – cùng kết quả); tháng chưa phân tích cắt dải
      keep.cross = []; delete keep.before; for (const [f, t] of runs) { await analyze({ from: f, to: t, todo: true }); keep.cross.push(f === t ? f : f + '→' + t); } } catch (e) { keep.crossErr = String(e.message || e); } }
    if (keep) delete keep.before;
    db.exec('PRAGMA optimize');
    return { months, merged, keep, kept: db.prepare('SELECT count(*) n FROM entries WHERE import_id=?').get(importId).n };
  },
  cancel({ importId }) { post({ type: 'progress', label: 'Đang huỷ lần nạp…' }); db.prepare('DELETE FROM imports WHERE id=?').run(importId); refreshImports(); return {}; },
  deleteMonth({ ym }) { deleteMonths([ym]); refreshImports(); rebuildAgg(db, [ym]); return {}; },
  buildAgg() { post({ type: 'progress', label: 'Đang tổng hợp sổ số dư theo tháng và bảng báo cáo…' }); rebuildAgg(db); return {}; },
  deleteImport({ id }) { post({ type: 'progress', label: 'Đang xoá lần nạp…' }); db.prepare('DELETE FROM imports WHERE id=?').run(id); refreshImports(); rebuildAgg(db); return {}; },
  clear() { post({ type: 'progress', label: 'Đang xoá toàn bộ dữ liệu…' }); db.exec(`DELETE FROM errors; DELETE FROM entries; DELETE FROM imports; DELETE FROM months; DELETE FROM agg; DELETE FROM fin_mv; DELETE FROM fin_pmv; DELETE FROM fin_close; DELETE FROM err_sum; DELETE FROM err_ent; DELETE FROM err_doc; DELETE FROM settings WHERE k='err_sum_n';`); db.exec('VACUUM'); return {}; },
  recheck() { return analyze({}); },
  analyze: args => analyze(args),
  scan: args => scanRange(args),
};
(async () => {
  try { post({ type: 'done', result: await TASKS[workerData.task](workerData.args || {}) }); }
  catch (e) { post({ type: 'error', error: String(e && e.message || e), stack: String(e && e.stack || e) }); }
  finally { db.close(); }
})();
