'use strict';
// Phiếu trích / huỷ trích chi phí → file nhập bút toán ERP (GL Journal, 121 cột).
// Cột A–J: phần chung của phiếu (chỉ ghi ở dòng đầu); cột K…: từng dòng chi tiết.
// Lưu: jv(id, kind 'acc' trích | 'rev' huỷ trích, hdr JSON {tên cột: giá trị}, lines JSON [{tên cột: giá trị}], src id phiếu gốc).
const GLH = require('./gl_journal_headers.json'), COLS = GLH.headers; // mẫu nhập GL Journal hiện hành của ERP: 126 cột (thêm InNorm, Budget Center, Period Budget, Funding Type, Expense Group), MỘT dòng tiêu đề = tên trường
const NH = 10; // số cột phần chung (A–J)
const C = { appr: 'ApprovedStatus[Name]', dept: 'C_Department_ID[Name]', doctype: 'C_DocType_ID[Name]', docno: 'DocumentNo', date: 'DateAcct', period: 'C_Period_ID[Name]', desc: 'Description', check: 'CheckStatus[Name]',
  due: 'GL_JournalLine>DueDate', ldesc: 'GL_JournalLine>Description', debt: 'GL_JournalLine>AmtDueDebt', prov: 'GL_JournalLine>ProvisionRate', cur: 'GL_JournalLine>C_Currency_ID[ISO_Code]', rate: 'GL_JournalLine>CurrencyRate',
  dr: "GL_JournalLine>Account_ID[Value||'-'||Name]", amt: 'GL_JournalLine>AmtSource', cr: "GL_JournalLine>Account_Cr_ID[Value||'-'||Name]", conv: 'GL_JournalLine>AmountConvert',
  bpDr: "GL_JournalLine>C_BPartner_ID[Value||'-'||Name]", bpCr: "GL_JournalLine>C_Bpartner_Cr_ID[Value||'-'||Name]", tcost: "GL_JournalLine>User4_ID[Value||'-'||Name]", dsub: 'GL_JournalLine>C_DepartmentSub_ID[Name]',
  u6: "GL_JournalLine>User6_ID[Value||'-'||Name]", u1: "GL_JournalLine>User1_ID[Value||'-'||Name]", loc: 'GL_JournalLine>UserElement10_ID[Value]', qty: 'GL_JournalLine>Qty', price: 'GL_JournalLine>PriceActual', dist: 'GL_JournalLine>IsDistribution',
  contract: 'GL_JournalLine>UserElement2_ID[Value]', innorm: 'GL_JournalLine>InNorm', bcenter: "GL_JournalLine>C_BudgetCenter_ID[Value||'-'||Name]", pbudget: 'GL_JournalLine>C_PeriodBudget_ID[Name]', fund: 'GL_JournalLine>FundingType[Name]', egroup: "GL_JournalLine>C_ExpenseGroup_ID[Value||'-'||Name]" };
const NUM = new Set([C.debt, C.prov, C.rate, C.amt, C.conv, C.qty, C.price]);
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = n => String(n).padStart(2, '0');
const dmy = d => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
const parseDmy = s => { const m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])) : null; };
const eom = (y, m) => new Date(Date.UTC(y, m + 1, 0)); // m: 0–11
const periodOf = s => { const d = parseDmy(s); return d ? `${d.getUTCFullYear()}_${pad(d.getUTCMonth() + 1)}` : ''; };
const r2 = v => Math.round((+v || 0) * 100) / 100;
// Tổng tiền phiếu (theo nguyên tệ AmtSource)
const total = j => (j.lines || []).reduce((a, l) => a + (+l[C.amt] || 0), 0);
// Đổi tháng trong diễn giải: "October 2026" → "November 2026", "10/2026" → "11/2026", "2026_10" → "2026_11"
function shiftText(s, from, to) { let t = String(s || '');
  t = t.replace(new RegExp(`${MON[from.m]}(\\s+)${from.y}`, 'g'), `${MON[to.m]}$1${to.y}`);
  t = t.replace(new RegExp(`(^|[^\\d])${pad(from.m + 1)}/${from.y}`, 'g'), `$1${pad(to.m + 1)}/${to.y}`);
  t = t.replace(new RegExp(`${from.y}_${pad(from.m + 1)}`, 'g'), `${to.y}_${pad(to.m + 1)}`);
  return t; }
function make(db, all, get) {
  db.exec(`CREATE TABLE IF NOT EXISTS jv(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, hdr TEXT, lines TEXT, src INTEGER, created_at TEXT, updated_at TEXT)`);
  const row = r => r && { id: r.id, kind: r.kind, src: r.src, hdr: JSON.parse(r.hdr || '{}'), lines: JSON.parse(r.lines || '[]'), created_at: r.created_at, updated_at: r.updated_at };
  const list = () => all(`SELECT * FROM jv ORDER BY updated_at DESC, id DESC`).map(row).map(j => ({ id: j.id, kind: j.kind, src: j.src, docno: j.hdr[C.docno] || '', date: j.hdr[C.date] || '', period: j.hdr[C.period] || '', desc: j.hdr[C.desc] || '', n: j.lines.length, total: r2(total(j)), updated_at: j.updated_at }));
  const one = id => row(get(`SELECT * FROM jv WHERE id=?`, +id));
  function save(j) { const hdr = { ...(j.hdr || {}) }; if (hdr[C.date]) hdr[C.period] = periodOf(hdr[C.date]) || hdr[C.period] || '';
    const lines = (j.lines || []).map(l => { const o = { ...l }; for (const k of NUM) if (o[k] !== '' && o[k] != null) o[k] = +o[k] || 0; o[C.conv] = r2((+o[C.amt] || 0) * (+o[C.rate] || 1)); return o; });
    if (j.id) { db.prepare(`UPDATE jv SET kind=?, hdr=?, lines=?, updated_at=datetime('now','localtime') WHERE id=?`).run(j.kind || 'acc', JSON.stringify(hdr), JSON.stringify(lines), +j.id); return one(j.id); }
    const r = db.prepare(`INSERT INTO jv(kind, hdr, lines, src, created_at, updated_at) VALUES(?,?,?,?,datetime('now','localtime'),datetime('now','localtime'))`).run(j.kind || 'acc', JSON.stringify(hdr), JSON.stringify(lines), j.src || null);
    return one(r.lastInsertRowid); }
  const remove = ids => { const st = db.prepare(`DELETE FROM jv WHERE id=?`); let n = 0; for (const i of [].concat(ids || [])) n += st.run(+i).changes; return { n }; };
  // Sao chép sang tháng sau (hoặc ngày hạch toán chọn): đổi ngày, kỳ, tháng trong diễn giải; bỏ số chứng từ (ERP cấp mới)
  function copyNext(id, o = {}) { const j = one(id); if (!j) throw new Error('Không tìm thấy phiếu');
    const d0 = parseDmy(j.hdr[C.date]) || new Date(), d1 = o.date ? parseDmy(o.date) : eom(d0.getUTCFullYear(), d0.getUTCMonth() + 1);
    if (!d1) throw new Error('Ngày hạch toán không hợp lệ (dd/mm/yyyy)');
    const f = { y: d0.getUTCFullYear(), m: d0.getUTCMonth() }, t = { y: d1.getUTCFullYear(), m: d1.getUTCMonth() }, sh = s => shiftText(s, f, t);
    const hdr = { ...j.hdr, [C.docno]: '', [C.date]: dmy(d1), [C.desc]: sh(j.hdr[C.desc]) };
    return save({ kind: j.kind, hdr, lines: j.lines.map(l => ({ ...l, [C.ldesc]: sh(l[C.ldesc]) })), src: j.id }); }
  // Phiếu huỷ trích từ phiếu trích (theo cách hạch toán của đơn vị): giữ nguyên TK Nợ / Có, đối tượng Nợ / Có, khoản mục…; số tiền ÂM; diễn giải thêm "Adjust" ở đầu
  function reverse(id, o = {}) { const j = one(id); if (!j) throw new Error('Không tìm thấy phiếu');
    const d0 = parseDmy(j.hdr[C.date]) || new Date(), d1 = o.date ? parseDmy(o.date) : eom(d0.getUTCFullYear(), d0.getUTCMonth() + 1);
    if (!d1) throw new Error('Ngày hạch toán không hợp lệ (dd/mm/yyyy)');
    const pre = o.prefix ?? 'VTL: Adjust ', px = s => s ? pre + String(s).replace(/^VTL[:_\s]*/i, '') : s;
    const hdr = { ...j.hdr, [C.docno]: '', [C.date]: dmy(d1), [C.desc]: px(j.hdr[C.desc]) };
    const lines = j.lines.map(l => ({ ...l, [C.amt]: -Math.abs(+l[C.amt] || 0), [C.ldesc]: px(l[C.ldesc]) }));
    return save({ kind: 'rev', hdr, lines, src: j.id }); }
  // Đọc file ERP (sheet đầu, dòng 1 = tiêu đề cột) → phiếu (chưa lưu) để người dùng xem lại rồi Lưu
  function fromAoa(aoa) { const hi = Math.max(0, (aoa || []).slice(0, 5).findIndex(r => (r || []).some(x => String(x || '').trim() === C.docno))); aoa = aoa.slice(hi); const H = (aoa[0] || []).map(x => String(x || '').trim()); if (!H.includes(C.docno) || !H.includes(C.amt)) throw new Error('File không đúng mẫu GL Journal (thiếu cột DocumentNo / GL_JournalLine>AmtSource)');
    const rows = aoa.slice(1).filter(r => r.some(v => v !== '' && v != null)), val = v => v instanceof Date ? dmy(new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()))) : v;
    const hdr = {}, lines = [];
    rows.forEach((r, i) => { H.forEach((h, c) => { if (!h) return; const v = val(r[c]); if (COLS.indexOf(h) > -1 && COLS.indexOf(h) < NH) { if (i === 0 && v !== '' && v != null) hdr[h] = v; } });
      const l = {}; H.forEach((h, c) => { const k = COLS.indexOf(h); if (k >= NH) { const v = val(r[c]); if (v !== '' && v != null) l[h] = v; } }); if (Object.keys(l).length) lines.push(l); });
    return { kind: /revers|huỷ|hủy|^\s*(VTL[:_\s]*)?adjust/i.test(String(hdr[C.desc] || '')) || (lines.length && lines.every(l => +l[C.amt] < 0)) ? 'rev' : 'acc', hdr, lines }; }
  // Bảng xuất: đúng mẫu nhập ERP (1 dòng tiêu đề tên trường, 126 cột); phần chung chỉ ở dòng đầu của mỗi phiếu
  function toAoa(j, o = {}) { const out = o.noHead ? [] : [COLS.slice()], L = j.lines.length ? j.lines : [{}];
    L.forEach((l, i) => out.push(COLS.map((h, c) => { const v = c < NH ? (i === 0 ? j.hdr[h] : '') : l[h]; return v == null ? '' : v; })));
    return out; }
  // Gợi ý nhập liệu: giá trị đã dùng ở các phiếu trước (mỗi trường)
  function hints() { const S = {}; for (const j of all(`SELECT hdr, lines FROM jv ORDER BY id DESC LIMIT 200`).map(row)) { for (const [k, v] of Object.entries(j.hdr)) (S[k] = S[k] || new Set()).add(String(v));
      for (const l of j.lines) for (const [k, v] of Object.entries(l)) if (!NUM.has(k)) (S[k] = S[k] || new Set()).add(String(v)); }
    return Object.fromEntries(Object.entries(S).map(([k, s]) => [k, [...s].filter(Boolean).slice(0, 300)])); }
  // ---- Huỷ trích từ chứng từ trích trên sổ (chỉ các dòng ghi Có TK 335x) ----
  const vd = s => s == null || s === '' ? '' : String(s).replace('_', '-');
  const bpVd = require('./reports').bpVd;
  const ymOf = d => String(d || '').slice(0, 7);
  // danh sách chứng từ có dòng Có 335 (kỳ trích from–to: YYYY-MM), tìm theo số CT / diễn giải / đối tượng / hợp đồng
  function srcDocs(o = {}) { const w = [`acc_credit LIKE '335%'`, `ifnull(source_table,'')<>'OPENING_BALANCE'`, `ifnull(document_no,'')<>''`], a = [];
    if (/^\d{4}-\d{2}$/.test(o.from || '')) { w.push('ym>=?'); a.push(o.from); } if (/^\d{4}-\d{2}$/.test(o.to || '')) { w.push('ym<=?'); a.push(o.to); }
    if (o.q) { w.push(`(document_no LIKE ? OR description LIKE ? OR partner_credit LIKE ? OR partner_debit LIKE ? OR contract LIKE ? OR type_of_cost LIKE ?)`); a.push(...Array(6).fill('%' + o.q + '%')); }
    const done = new Map(); for (const j of all(`SELECT id, hdr FROM jv WHERE kind='rev'`)) { try { const h = JSON.parse(j.hdr || '{}'); for (const d of String(h._srcDoc || '').split(',').filter(Boolean)) done.set(d, j.id); } catch { } }
    return all(`SELECT document_no doc, min(account_date) d, count(*) n, sum(amount) a, group_concat(DISTINCT acc_credit) cr, group_concat(DISTINCT acc_debit) dr,
        max(coalesce(nullif(description_parent,''), description)) ds, group_concat(DISTINCT ifnull(partner_credit, partner_debit)) bp, group_concat(DISTINCT type_of_cost) tc, max(created_by) u
      FROM entries WHERE ${w.join(' AND ')} GROUP BY document_no ORDER BY min(account_date) DESC, document_no LIMIT 3000`, ...a).map(r => ({ ...r, jv: done.get(r.doc) || null })); }
  // o: {docs: [số CT], period 'YYYY-MM' (kỳ huỷ trích) | date 'dd/mm/yyyy', prefix ('Adjust '), dept, doctype, check} → mỗi chứng từ một phiếu huỷ trích (đã lưu)
  function fromEntries(o = {}) { const docs = [...new Set([].concat(o.docs || []).map(String).filter(Boolean))]; if (!docs.length) throw new Error('Chưa chọn chứng từ');
    let d1 = o.date ? parseDmy(o.date) : null; if (!d1 && /^\d{4}-\d{2}$/.test(o.period || '')) d1 = eom(+o.period.slice(0, 4), +o.period.slice(5, 7) - 1);
    if (!d1) throw new Error('Chọn kỳ huỷ trích (tháng / năm)');
    const due = eom(d1.getUTCFullYear(), d1.getUTCMonth() + 1), pre = o.prefix ?? 'Adjust ', px = s => { const x = String(s || '').trim(); return x ? (x.toLowerCase().startsWith(pre.trim().toLowerCase()) ? x : pre + x) : x; };
    // Budget Center = mã phòng ban danh mục + tên (theo ánh xạ Department Sub → phòng ban)
    let bc = new Map(); try { const cat = new Map(all(`SELECT code, name FROM dept_cat`).map(r => [r.code, r.name])); for (const r of all(`SELECT src, code FROM dept_map`)) bc.set(String(r.src).trim().toUpperCase(), r.code + '-' + (cat.get(r.code) || r.src)); for (const [c, n] of cat) bc.set(String(n || '').trim().toUpperCase(), c + '-' + n); } catch { }
    // Funding Type / Expense Group (và Budget Center nếu thiếu) không có trong dữ liệu hạch toán → lấy theo khoản mục từ các phiếu đã có (phiếu nạp từ file ERP / nhập tay)
    const memo = new Map(); for (const j of all(`SELECT lines FROM jv ORDER BY id`)) { try { for (const l of JSON.parse(j.lines || '[]')) { const k = String(l[C.tcost] || '').trim(); if (!k) continue; const m = memo.get(k) || {}; for (const f of [C.fund, C.egroup, C.bcenter]) if (l[f]) m[f] = l[f]; memo.set(k, m); } } catch { } }
    // số chứng từ: o.docStart (vd VTLMN26110086) → tăng dần phần số cuối cho từng phiếu; trống = để ERP tự cấp
    const m0 = /^(.*?)(\d+)$/.exec(String(o.docStart || '').trim()); let seq = m0 ? +m0[2] : 0;
    const nextNo = () => { if (!m0) return ''; const s = String(seq++).padStart(m0[2].length, '0'); return m0[1] + s; };
    const out = [], skipped = [];
    for (const doc of docs) {
      const L = all(`SELECT * FROM entries WHERE document_no=? AND acc_credit LIKE '335%' AND ifnull(source_table,'')<>'OPENING_BALANCE' ORDER BY line_no, id`, doc);
      if (!L.length) { skipped.push(doc); continue; }
      const d0 = L[0].account_date, ds0 = L[0].description_parent || L[0].description || '';
      const lines = L.map(e => { const amt = +(e.amount_src ?? e.amount) || 0, rate = +e.rate || 1, dsub = e.department_sub || '';
        return { [C.due]: dmy(due), [C.ldesc]: px(e.description || ds0), [C.debt]: 0, [C.prov]: 0, [C.cur]: e.currency || 'USD', [C.rate]: rate,
          [C.dr]: vd(e.acc_debit_name || e.acc_debit), [C.amt]: -Math.abs(amt) * Math.sign(amt || 1), [C.cr]: vd(e.acc_credit_name || e.acc_credit), [C.conv]: r2(-Math.abs(amt) * Math.sign(amt || 1) * rate),
          [C.bpDr]: bpVd(e.partner_debit) || '', [C.bpCr]: bpVd(e.partner_credit) || '', [C.tcost]: vd(e.type_of_cost), [C.dsub]: dsub, [C.u6]: vd(e.group_cost), [C.u1]: vd(e.services),
          [C.contract]: e.contract || '', [C.loc]: vd(e.location), [C.qty]: 1, [C.price]: 0, [C.dist]: 'N', [C.innorm]: 'Y', [C.bcenter]: bc.get(dsub.trim().toUpperCase()) || '', [C.pbudget]: String(e.account_date || '').slice(0, 7).replace('-', '_') }; });
      for (const l of lines) { const m = memo.get(String(l[C.tcost] || '').trim()) || {}; for (const f of [C.fund, C.egroup, C.bcenter]) if (!l[f] && m[f]) l[f] = m[f]; }
      for (const l of lines) for (const k of Object.keys(l)) if (l[k] === '' || l[k] == null) delete l[k];
      const hdr = { [C.dept]: o.dept || 'VTL_Finance Dept.', [C.doctype]: o.doctype || 'GL Journal (Sub)', [C.docno]: nextNo(), [C.date]: dmy(d1), [C.desc]: px(ds0), [C.appr]: o.approved ?? 'Approved', [C.check]: o.check ?? 'Approved', _srcDoc: doc, _srcDate: d0 };
      for (const k of [C.appr, C.check]) if (!hdr[k]) delete hdr[k];
      out.push(save({ kind: 'rev', hdr, lines }));
    }
    return { jvs: out.map(j => ({ id: j.id, n: j.lines.length, total: r2(total(j)), src: j.hdr._srcDoc })), skipped };
  }
  // gợi ý số chứng từ tiếp theo cho kỳ huỷ trích: tiền tố (vd VTLMN) + YY + MM + số thứ tự 4 chữ số – lớn nhất trên sổ và trong các phiếu AccSoft + 1
  function nextDocNo(period, prefix = 'VTLMN') { if (!/^\d{4}-\d{2}$/.test(period || '')) return ''; const pre = String(prefix || 'VTLMN').replace(/[^\w]/g, '') + period.slice(2, 4) + period.slice(5, 7);
    let mx = 0; for (const r of all(`SELECT document_no d FROM entries WHERE document_no LIKE ? GROUP BY document_no`, pre + '%')) { const m = new RegExp('^' + pre + '(\\d+)$').exec(r.d || ''); if (m) mx = Math.max(mx, +m[1]); }
    for (const j of all(`SELECT hdr FROM jv`)) { try { const d = JSON.parse(j.hdr || '{}')[C.docno] || '', m = new RegExp('^' + pre + '(\\d+)$').exec(d); if (m) mx = Math.max(mx, +m[1]); } catch { } }
    return { pre, next: pre + String(mx + 1).padStart(4, '0'), max: mx }; }
  // nhiều phiếu → một file nhập ERP (mỗi phiếu phần chung ở dòng đầu của phiếu)
  const toAoaMany = ids => { const out = [COLS.slice()]; for (const id of [].concat(ids || [])) { const j = one(id); if (j) out.push(...toAoa(j, { noHead: true })); } return out; };
  return { list, one, save, remove, copyNext, reverse, fromAoa, toAoa, toAoaMany, srcDocs, fromEntries, nextDocNo, hints };
}
module.exports = { make, COLS, C, NH, periodOf, total };
