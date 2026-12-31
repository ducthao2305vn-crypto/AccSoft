'use strict';
// Kiểm soát Expense Report (thanh toán nội bộ / tạm ứng) và Expense Report Payment (thanh toán đối tác, chuyển theo danh sách).
// Bảng được duyệt: Document Status = Completed và có số Reimbursement; số Reimbursement = Document No trong dữ liệu hạch toán.
// Cảnh báo: chưa duyệt (Drafted…), bị từ chối, đã duyệt nhưng chưa có số Reimbursement, đã duyệt nhưng Reimbursement chưa có trong sổ,
// lệch số tiền (tổng Approved Amount các bảng cùng số Reimbursement so với tổng bút toán của chứng từ đó).
const s = v => String(v ?? '').trim(), r2 = v => Math.round((v || 0) * 100) / 100;
const nk = h => s(h).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
const COLS = { doc: ['documentno'], dtype: ['documenttype'], dept: ['department'], requester: ['requester'], expDate: ['expensedate'], reqEmail: ['requesteremail'], accEmail: ['accountantemail'],
  adv: ['advancerequest'], descr: ['description'], budget: ['budgetcenter'], reimb: ['reimbursement', 'reimbursementno', 'reimbursementreference'], docst: ['documentstatus'], action: ['documentaction'],
  amt: ['amount'], tax: ['incometaxamount'], unapp: ['unapprovedamount'], app: ['approvedamount'], vo: ['vostatus', 'vofficestatus'], reason: ['reason'], voRef: ['voreference', 'vofficereference'], voDate: ['voapproveddate'],
  createdBy: ['createdby'], updatedBy: ['updatedby'], processed: ['processed'], autoCreated: ['autocreated'], recRef: ['recordreference'] };
const num = v => { if (typeof v === 'number') return v; const t = s(v).replace(/,/g, ''); return t === '' ? 0 : +t || 0; };
// ngày theo cột: tự nhận ngày/tháng hay tháng/ngày (có giá trị phần đầu > 12 ⇒ ngày/tháng)
function dateParser(vals) { let dm = 0, md = 0; for (const v of vals) { const m = typeof v === 'string' && v.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/); if (m) { if (+m[1] > 12) dm++; if (+m[2] > 12) md++; } }
  const dayFirst = dm >= md;
  return v => { if (v == null || v === '') return ''; if (v instanceof Date) return isNaN(v) ? '' : new Date(v.getTime() - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return isNaN(d) ? '' : d.toISOString().slice(0, 10); }
    const t = s(v); let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    m = t.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/); if (m) { let y = +m[3]; if (y < 100) y += 2000; let [d, mo] = dayFirst ? [+m[1], +m[2]] : [+m[2], +m[1]]; if (mo > 12) [d, mo] = [mo, d]; return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
    m = t.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})/); if (m) { const M = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }[m[2].toLowerCase()]; let y = +m[3]; if (y < 100) y += 2000; if (M) return `${y}-${String(M).padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
    return ''; }; }

// gom email kế toán nhập tay (sai chính tả) về một người: lấy tên trước dấu chấm / @, sai khác ≤ 2 ký tự ⇒ cùng người (ưu tiên tên xuất hiện nhiều)
function lev(a, b) { const m = a.length, n = b.length; if (!m || !n) return m || n; let p = [...Array(n + 1).keys()];
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
function staffKeys(emails) { const first = e => { const l = s(e).toLowerCase().split('@')[0], t = l.split(/[.\s_\-]+/)[0].replace(/[^a-z]/g, ''); return t.length >= 3 ? t : l.replace(/[^a-z]/g, ''); };
  const cnt = new Map(); for (const e of emails) { const f = first(e); if (f) cnt.set(f, (cnt.get(f) || 0) + 1); }
  const canon = [...cnt].sort((a, b) => b[1] - a[1]).map(x => x[0]), map = new Map(), pick = new Map();
  for (const f of canon) { const K = [...pick.keys()].filter(k => pick.get(k) === k), pre = K.find(k => f.length >= 4 && (k.startsWith(f) || f.startsWith(k))),
      near = K.map(k => [k, Math.min(lev(k, f), f.length > k.length ? lev(k, f.slice(0, k.length)) + 1 : 99)]).filter(x => x[1] <= 2).sort((a, b) => a[1] - b[1])[0]; pick.set(f, pre || (near && near[0]) || f); }
  for (const e of emails) { const f = first(e); let k = f ? pick.get(f) : ''; while (k && pick.get(k) !== k) k = pick.get(k); map.set(e, k ? k[0].toUpperCase() + k.slice(1) : '(không rõ)'); } return map; }

function make(db, all, get) {
  db.exec(`CREATE TABLE IF NOT EXISTS exp_reports (doc TEXT PRIMARY KEY, kind TEXT, dtype TEXT, dept TEXT, requester TEXT, exp_date TEXT, req_email TEXT, acc_email TEXT, adv TEXT, descr TEXT, budget TEXT, reimb TEXT,
    docst TEXT, action TEXT, amt REAL, tax REAL, unapp REAL, app REAL, vo TEXT, reason TEXT, vo_ref TEXT, vo_date TEXT, created_by TEXT, updated_by TEXT, processed TEXT, auto_created TEXT, rec_ref TEXT,
    first_seen TEXT, last_seen TEXT, src TEXT, ign INTEGER DEFAULT 0, note TEXT)`);
  db.exec(`CREATE TABLE IF NOT EXISTS exp_reports_imp (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, file TEXT, kind TEXT, n INTEGER, d_min TEXT, d_max TEXT)`);

  function importAoa(aoa, file) { const hi = aoa.findIndex(r => (r || []).some(c => nk(c) === 'documentno') && (r || []).some(c => nk(c) === 'documentstatus'));
    if (hi < 0) throw new Error(`${file || 'File'}: không thấy cột "Document No" / "Document Status" – kiểm tra file Expense Report`);
    const H = aoa[hi].map(nk), ix = {}; for (const [k, alts] of Object.entries(COLS)) ix[k] = H.findIndex(h => alts.includes(h));
    if (ix.reimb < 0) throw new Error(`${file || 'File'}: thiếu cột Reimbursement`);
    const body = aoa.slice(hi + 1), g = (r, k) => ix[k] >= 0 ? r[ix[k]] : null, pd = dateParser(body.map(r => g(r, 'expDate'))), pv = dateParser(body.map(r => g(r, 'voDate')));
    const at = new Date().toISOString().slice(0, 19).replace('T', ' '); let n = 0, dmin = '', dmax = '', kinds = new Set();
    const up = db.prepare(`INSERT INTO exp_reports (doc, kind, dtype, dept, requester, exp_date, req_email, acc_email, adv, descr, budget, reimb, docst, action, amt, tax, unapp, app, vo, reason, vo_ref, vo_date, created_by, updated_by, processed, auto_created, rec_ref, first_seen, last_seen, src)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(doc) DO UPDATE SET kind=excluded.kind, dtype=excluded.dtype, dept=excluded.dept, requester=excluded.requester, exp_date=excluded.exp_date, req_email=excluded.req_email,
      acc_email=excluded.acc_email, adv=excluded.adv, descr=excluded.descr, budget=excluded.budget, reimb=excluded.reimb, docst=excluded.docst, action=excluded.action, amt=excluded.amt, tax=excluded.tax, unapp=excluded.unapp, app=excluded.app,
      vo=excluded.vo, reason=excluded.reason, vo_ref=excluded.vo_ref, vo_date=excluded.vo_date, created_by=excluded.created_by, updated_by=excluded.updated_by, processed=excluded.processed, auto_created=excluded.auto_created, rec_ref=excluded.rec_ref,
      last_seen=excluded.last_seen, src=excluded.src`);
    db.exec('BEGIN'); try { for (const r of body) { const doc = s(g(r, 'doc')); if (!doc) continue; const dt = s(g(r, 'dtype')), kind = /payment/i.test(dt) ? 'pay' : /advance/i.test(dt) ? 'adv' : 'oth', d = pd(g(r, 'expDate')); kinds.add(kind);
        up.run(doc, kind, dt, s(g(r, 'dept')), s(g(r, 'requester')), d, s(g(r, 'reqEmail')), s(g(r, 'accEmail')), s(g(r, 'adv')), s(g(r, 'descr')), s(g(r, 'budget')), s(g(r, 'reimb')), s(g(r, 'docst')), s(g(r, 'action')),
          num(g(r, 'amt')), num(g(r, 'tax')), num(g(r, 'unapp')), ix.app >= 0 ? num(g(r, 'app')) : num(g(r, 'amt')), s(g(r, 'vo')), s(g(r, 'reason')), s(g(r, 'voRef')), pv(g(r, 'voDate')), s(g(r, 'createdBy')), s(g(r, 'updatedBy')),
          s(g(r, 'processed')), s(g(r, 'autoCreated')), s(g(r, 'recRef')), at, at, file || '');
        n++; if (d) { if (!dmin || d < dmin) dmin = d; if (!dmax || d > dmax) dmax = d; } }
      db.prepare(`INSERT INTO exp_reports_imp (at, file, kind, n, d_min, d_max) VALUES (?,?,?,?,?,?)`).run(at, file || '', [...kinds].join(','), n, dmin, dmax); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    if (!n) throw new Error(`${file || 'File'}: không có dòng nào`); return { n, dmin, dmax, file, kinds: [...kinds] }; }
  function setIgn(o = {}) { const docs = [].concat(o.docs || []).map(s).filter(Boolean); if (!docs.length) throw new Error('Chưa chọn bảng'); const st = db.prepare(`UPDATE exp_reports SET ign=?, note=? WHERE doc=?`); for (const d of docs) st.run(o.ign ? 1 : 0, s(o.note), d); return docs.length; }
  function clear() { db.exec(`DELETE FROM exp_reports; DELETE FROM exp_reports_imp;`); return true; }

  const CAT = { R1: ['Đã duyệt – Reimbursement chưa có trong sổ', 3, 'Hạch toán chứng từ Reimbursement vào sổ / kiểm tra số chứng từ'],
    R2: ['Đã duyệt – lệch số tiền với sổ', 3, 'Đối chiếu số tiền bảng kê với bút toán của chứng từ Reimbursement'],
    R3: ['Đã duyệt – chưa có số Reimbursement', 2, 'Tạo Reimbursement (đưa lên chi phí) cho bảng đã duyệt'],
    D1: ['Chưa duyệt', 1, 'Duyệt (Complete) hoặc trả lại phòng ban'], D2: ['Bị từ chối / không duyệt (VOffice)', 2, 'Trả lại / huỷ bảng bị từ chối'], D3: ['Rác – số tiền 0, chưa duyệt', 2, 'Xoá bảng tạo nhầm'],
    OK: ['Đã duyệt – đã ghi sổ', 0, ''], WAIT: ['Đã duyệt – chưa nạp sổ ngày này', 0, 'Nạp dữ liệu hạch toán để đối chiếu'], IGN: ['Đã bỏ qua', 0, ''] };

  function report(o = {}) { const today = /^\d{4}-\d{2}-\d{2}$/.test(o.asOf || '') ? o.asOf : new Date().toISOString().slice(0, 10), oldD = +o.oldDays || 15, tol = Math.max(0.005, +o.tol || 0.5);
    const rows = all(`SELECT * FROM exp_reports ORDER BY exp_date DESC, doc DESC`), imps = all(`SELECT * FROM exp_reports_imp ORDER BY id DESC LIMIT 20`);
    const lMax = (get(`SELECT max(account_date) m FROM entries`) || {}).m || '', lMin = (get(`SELECT min(account_date) m FROM entries`) || {}).m || '';
    // bút toán theo số chứng từ (chỉ các số chứng từ cần tra)
    const want = [...new Set(rows.flatMap(r => [r.reimb, r.rec_ref]).map(s).filter(Boolean))], L = new Map();
    for (let i = 0; i < want.length; i += 400) { const part = want.slice(i, i + 400);
      for (const r of all(`SELECT document_no doc, min(account_date) d, count(*) n, sum(amount) a, sum(CASE WHEN acc_debit LIKE '333%' OR acc_credit LIKE '333%' THEN amount ELSE 0 END) tx, group_concat(DISTINCT acc_debit) dr, group_concat(DISTINCT acc_credit) cr FROM entries WHERE document_no IN (${part.map(() => '?').join(',')}) AND ifnull(acc_debit,'') NOT LIKE '911%' GROUP BY 1`, ...part)) L.set(r.doc, r); }
    // tổng Approved Amount theo số Reimbursement (1 Reimbursement có thể gom nhiều bảng)
    const byR = new Map(); for (const r of rows) if (s(r.reimb) && r.docst === 'Completed') (byR.get(r.reimb) || byR.set(r.reimb, []).get(r.reimb)).push(r);
    const age = d => d ? Math.max(0, Math.round((new Date(today) - new Date(d)) / 864e5)) : null, cover = d => !!d && !!lMax && d <= lMax && d >= lMin.slice(0, 7) + '-01';
    const out = rows.map(r => { const done = r.docst === 'Completed', rb = s(r.reimb), le = rb ? L.get(rb) : null, grp = rb ? byR.get(rb) || [] : [], gAmt = r2(grp.reduce((q, x) => q + x.app, 0));
      let lAmt = null, diff = null; if (le) { const cands = [r2(le.a), r2(le.a - le.tx)]; lAmt = cands.find(v => Math.abs(v - gAmt) < tol) ?? cands[0]; diff = r2(gAmt - lAmt); }
      let cat; if (r.ign) cat = 'IGN';
      else if (!done) cat = /denied|not approved|reject/i.test(r.vo) ? 'D2' : !r2(r.amt) && !r2(r.app) ? 'D3' : 'D1';
      else if (!rb) cat = r.rec_ref && L.get(r.rec_ref) ? 'OK' : 'R3';
      else if (!le) cat = cover(r.exp_date) || cover(r.vo_date) ? 'R1' : 'WAIT';
      else cat = Math.abs(diff) >= tol ? 'R2' : 'OK';
      const [label, sev, todo] = CAT[cat], a = age(r.exp_date);
      return { doc: r.doc, kind: r.kind, dtype: r.dtype, dept: r.dept, requester: r.requester, expDate: r.exp_date, accEmail: r.acc_email, reqEmail: r.req_email, adv: r.adv, descr: r.descr, budget: r.budget, reimb: rb, recRef: r.rec_ref,
        docst: r.docst, vo: r.vo, amt: r2(r.amt), tax: r2(r.tax), app: r2(r.app), createdBy: r.created_by, updatedBy: r.updated_by, processed: r.processed, age: a, cat, label, sev: cat === 'D1' && a >= oldD ? 2 : sev, todo,
        nInR: grp.length, gAmt, lAmt, diff, lDate: le ? le.d : '', lAcc: le ? `Nợ ${s(le.dr)} / Có ${s(le.cr)}` : '', ign: !!r.ign, note: r.note || '' }; });
    const SK = staffKeys([...new Set(out.map(x => x.accEmail))]); for (const x of out) x.staff = SK.get(x.accEmail) || '(không rõ)';
    const bad = x => !['OK', 'IGN', 'WAIT'].includes(x.cat), sm = X => r2(X.reduce((q, x) => q + (x.app || x.amt), 0)), c = k => out.filter(x => x.cat === k);
    const by = key => [...new Set(out.map(x => x[key] || '(không rõ)'))].map(u => { const R = out.filter(x => (x[key] || '(không rõ)') === u), B = R.filter(bad);
      return { key: u, emails: [...new Set(R.map(x => x.accEmail).filter(Boolean))], total: R.length, bad: B.length, draft: B.filter(x => x.cat[0] === 'D').length, old: B.filter(x => x.cat === 'D1' && x.age >= oldD).length, noReimb: B.filter(x => x.cat === 'R3').length, notLedger: B.filter(x => x.cat === 'R1').length,
        diff: B.filter(x => x.cat === 'R2').length, amtBad: sm(B), oldest: B.reduce((q, x) => Math.max(q, x.age || 0), 0) }; }).sort((a, b) => b.bad - a.bad);
    return { today, oldD, tol, imps, lMin, lMax, rows: out, byAcc: by('staff'), byDept: by('dept'), cats: Object.fromEntries(Object.entries(CAT).map(([k, v]) => [k, v[0]])),
      n: { total: out.length, adv: out.filter(x => x.kind === 'adv').length, pay: out.filter(x => x.kind === 'pay').length, OK: c('OK').length, R1: c('R1').length, R1a: sm(c('R1')), R2: c('R2').length, R2a: r2(c('R2').reduce((q, x) => q + Math.abs(x.diff || 0), 0)), R3: c('R3').length, R3a: sm(c('R3')),
        D1: c('D1').length, D1a: sm(c('D1')), old: c('D1').filter(x => x.age >= oldD).length, D2: c('D2').length, D3: c('D3').length, WAIT: c('WAIT').length, IGN: c('IGN').length } }; }
  return { importAoa, report, setIgn, clear };
}
module.exports = { make, dateParser };
