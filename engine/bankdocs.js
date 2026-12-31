'use strict';
// Kiểm soát chứng từ chuyển tiền (file xuất từ hệ thống ERP: Document No, Transfer Status, Post Status, Document Status…).
// Dữ liệu độc lập với sổ hạch toán; nạp nhiều lần thì cập nhật theo số chứng từ (giữ ghi chú / bỏ qua của người dùng).
// Phân loại: đã chuyển tiền chưa hạch toán; đã hạch toán nhưng chuyển thất bại; đã hạch toán nhưng không có / lệch trong sổ đã nạp;
// rác (chuyển thất bại / bị từ chối / số tiền 0 / trùng) nên huỷ; chứng từ treo chưa chuyển chưa hạch toán (theo tuổi); đang chuyển.
const s = v => String(v ?? '').trim(), r2 = v => Math.round((v || 0) * 100) / 100;
const nk = h => s(h).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
const COLS = { doc: ['documentno'], rec: ['documentrecord'], dtype: ['documenttype'], dept: ['department'], org: ['organization'], accDate: ['accountdate'], txDate: ['transactiondate'],
  descr: ['description'], bank: ['bankaccount'], tcode: ['transfercode'], cur: ['currency'], amt: ['totalamount'], amtConv: ['totalamountconvert'], transfer: ['transferstatus'], resp: ['responsemessage'],
  ref: ['referencebankcheque', 'referencebank'], post: ['poststatus'], docst: ['documentstatus'], vo: ['vofficestatus'], voRef: ['vofficereference'], voDate: ['voapproveddate'],
  createdBy: ['createdby'], updatedBy: ['updatedby'], action: ['documentaction'], autoCreated: ['autocreated'], autoPay: ['isautopayment'], reimb: ['reimbursementreference'] };
// ngày: số serial Excel, Date, "12/29/26" (tháng/ngày/năm – nếu số đầu > 12 thì ngày/tháng), "2026-12-29"
function isoDate(v) { if (v == null || v === '') return ''; if (v instanceof Date) return isNaN(v) ? '' : v.toISOString().slice(0, 10);
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return isNaN(d) ? '' : d.toISOString().slice(0, 10); }
  const t = s(v); let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/); if (m) { let a = +m[1], b = +m[2], y = +m[3]; if (y < 100) y += 2000; const [mo, d] = a > 12 ? [b, a] : [a, b]; return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
  return ''; }
const num = v => { if (typeof v === 'number') return v; const t = s(v).replace(/,/g, ''); return t === '' ? 0 : +t || 0; };

function make(db, all, get) {
  db.exec(`CREATE TABLE IF NOT EXISTS bank_docs (doc TEXT PRIMARY KEY, rec TEXT, dtype TEXT, dept TEXT, org TEXT, acc_date TEXT, tx_date TEXT, descr TEXT, bank TEXT, tcode TEXT, cur TEXT,
    amt REAL, amt_conv REAL, transfer TEXT, resp TEXT, ref TEXT, post TEXT, docst TEXT, vo TEXT, vo_ref TEXT, vo_date TEXT, created_by TEXT, updated_by TEXT, action TEXT, auto_created TEXT, auto_pay TEXT, reimb TEXT,
    first_seen TEXT, last_seen TEXT, src TEXT, ign INTEGER DEFAULT 0, note TEXT)`);
  db.exec(`CREATE TABLE IF NOT EXISTS bank_docs_imp (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, file TEXT, n INTEGER, d_min TEXT, d_max TEXT)`);

  function importAoa(aoa, file, batch) { const hi = aoa.findIndex(r => (r || []).some(c => nk(c) === 'documentno')); if (hi < 0) throw new Error('Không thấy cột "Document No" – kiểm tra lại file xuất chứng từ chuyển tiền');
    const H = aoa[hi].map(nk), ix = {}; for (const [k, alts] of Object.entries(COLS)) ix[k] = H.findIndex(h => alts.includes(h));
    for (const k of ['transfer', 'post', 'docst']) if (ix[k] < 0) throw new Error(`Thiếu cột ${({ transfer: 'Transfer Status', post: 'Post Status', docst: 'Document Status' })[k]}`);
    const at = String(batch || '').trim() || new Date().toISOString().slice(0, 19).replace('T', ' '), g = (r, k) => ix[k] >= 0 ? r[ix[k]] : null; let n = 0, del = 0, dmin = '', dmax = ''; const M = new Set();
    const up = db.prepare(`INSERT INTO bank_docs (doc, rec, dtype, dept, org, acc_date, tx_date, descr, bank, tcode, cur, amt, amt_conv, transfer, resp, ref, post, docst, vo, vo_ref, vo_date, created_by, updated_by, action, auto_created, auto_pay, reimb, first_seen, last_seen, src)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(doc) DO UPDATE SET rec=excluded.rec, dtype=excluded.dtype, dept=excluded.dept, org=excluded.org, acc_date=excluded.acc_date, tx_date=excluded.tx_date,
      descr=excluded.descr, bank=excluded.bank, tcode=excluded.tcode, cur=excluded.cur, amt=excluded.amt, amt_conv=excluded.amt_conv, transfer=excluded.transfer, resp=excluded.resp, ref=excluded.ref, post=excluded.post, docst=excluded.docst,
      vo=excluded.vo, vo_ref=excluded.vo_ref, vo_date=excluded.vo_date, created_by=excluded.created_by, updated_by=excluded.updated_by, action=excluded.action, auto_created=excluded.auto_created, auto_pay=excluded.auto_pay, reimb=excluded.reimb,
      last_seen=excluded.last_seen, src=excluded.src`);
    db.exec('BEGIN'); try { for (const r of aoa.slice(hi + 1)) { const doc = s(g(r, 'doc')); if (!doc) continue; const ad = isoDate(g(r, 'accDate')), td = isoDate(g(r, 'txDate')), amt = num(g(r, 'amt')), ac = ix.amtConv >= 0 ? num(g(r, 'amtConv')) : amt;
        up.run(doc, s(g(r, 'rec')), s(g(r, 'dtype')), s(g(r, 'dept')), s(g(r, 'org')), ad, td, s(g(r, 'descr')), s(g(r, 'bank')), s(g(r, 'tcode')), s(g(r, 'cur')), amt, ac, s(g(r, 'transfer')), s(g(r, 'resp')), s(g(r, 'ref')),
          s(g(r, 'post')), s(g(r, 'docst')), s(g(r, 'vo')), s(g(r, 'voRef')), isoDate(g(r, 'voDate')), s(g(r, 'createdBy')), s(g(r, 'updatedBy')), s(g(r, 'action')), s(g(r, 'autoCreated')), s(g(r, 'autoPay')), s(g(r, 'reimb')), at, at, file || '');
        n++; const d = ad || td; M.add((d || '').slice(0, 7)); if (d) { if (!dmin || d < dmin) dmin = d; if (!dmax || d > dmax) dmax = d; } }
      // nạp lại = thay các THÁNG có trong file: chứng từ của các tháng đó không còn trong file (đã xoá trên hệ thống) bị xoá; tháng khác giữ nguyên
      if (n) del = db.prepare(`DELETE FROM bank_docs WHERE ifnull(last_seen,'')<>? AND substr(coalesce(nullif(acc_date,''), tx_date, ''),1,7) IN (${[...M].map(() => '?').join(',')})`).run(at, ...M).changes;
      db.prepare(`INSERT INTO bank_docs_imp (at, file, n, d_min, d_max) VALUES (?,?,?,?,?)`).run(at, file || '', n, dmin, dmax); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    if (!n) throw new Error('File không có dòng chứng từ nào'); return { n, del, dmin, dmax, file }; }

  function setIgn(o = {}) { const docs = [].concat(o.docs || o.doc || []).map(s).filter(Boolean); if (!docs.length) throw new Error('Chưa chọn chứng từ');
    const st = db.prepare(`UPDATE bank_docs SET ign=?, note=? WHERE doc=?`); for (const d of docs) st.run(o.ign ? 1 : 0, s(o.note), d); return docs.length; }
  function clear() { db.exec(`DELETE FROM bank_docs; DELETE FROM bank_docs_imp;`); return true; }

  const CAT = { S1: ['Đã chuyển tiền – chưa hạch toán', 3, 'Hạch toán ngay (Complete + Post) – tiền đã ra khỏi tài khoản'],
    S2: ['Đã hạch toán – chuyển tiền thất bại', 3, 'Kiểm tra lại: sổ ghi đã chi nhưng tiền chưa đi – huỷ bút toán hoặc chuyển lại'],
    S3: ['Đã hạch toán – không có trong sổ đã nạp', 2, 'Đối chiếu sổ: chứng từ Posted nhưng không tìm thấy số chứng từ trong dữ liệu hạch toán'],
    S4: ['Đã hạch toán – lệch số tiền với sổ', 2, 'Đối chiếu số tiền giữa chứng từ chuyển tiền và bút toán ngân hàng'],
    J1: ['Rác – chuyển thất bại, chưa hạch toán', 2, 'Huỷ / xoá chứng từ nếu không chuyển lại'], J2: ['Rác – VOffice từ chối', 2, 'Huỷ / xoá chứng từ bị từ chối'],
    J3: ['Rác – số tiền 0', 2, 'Xoá chứng từ tạo nhầm'], J4: ['Nghi trùng chứng từ', 2, 'Kiểm tra trùng – xoá bản thừa'],
    S5: ['Đã hạch toán – nghi trùng', 2, 'Kiểm tra hạch toán / chuyển tiền trùng'],
    P1: ['Đang chuyển tiền', 1, 'Theo dõi kết quả chuyển tiền'], P2: ['Treo – chưa chuyển, chưa hạch toán', 1, 'Nộp hồ sơ chuyển tiền hoặc huỷ chứng từ'],
    OK: ['Đã hạch toán', 0, ''], IGN: ['Đã bỏ qua', 0, ''] };

  function report(o = {}) { const today = /^\d{4}-\d{2}-\d{2}$/.test(o.asOf || '') ? o.asOf : new Date().toISOString().slice(0, 10), oldD = +o.oldDays || 30, warnD = +o.warnDays || 7;
    const imps = all(`SELECT * FROM bank_docs_imp ORDER BY id DESC LIMIT 20`), last = imps[0] || null, rows = all(`SELECT * FROM bank_docs ORDER BY acc_date DESC, doc DESC`);
    // sổ đã nạp: số tiền bút toán ngân hàng (112) theo số chứng từ; các tháng có dữ liệu
    const L = new Map(); for (const r of all(`SELECT document_no doc, sum(CASE WHEN acc_debit LIKE '112%' THEN amount ELSE 0 END) dr, sum(CASE WHEN acc_credit LIKE '112%' THEN amount ELSE 0 END) cr, count(*) n FROM entries WHERE ifnull(document_no,'')<>'' AND ifnull(acc_debit,'') NOT LIKE '911%' GROUP BY 1`)) L.set(r.doc, r);
    const months = new Set(all(`SELECT DISTINCT ym FROM entries`).map(r => r.ym)), lMax = (get(`SELECT max(account_date) m FROM entries`) || {}).m || '', inLedger = d => !!d && months.has(d.slice(0, 7)) && d <= lMax, age = d => d ? Math.max(0, Math.round((new Date(today) - new Date(d)) / 864e5)) : null;
    // nghi trùng: cùng số tiền + ngân hàng + diễn giải GIỐNG HỆT (giữ cả số: ngày, kỳ, số hợp đồng, số hoá đơn).
    // Diễn giải chỉ khác phần số (vd. kỳ 01/08 – 31/08 và 01/09 – 30/09, phí ngày 02 và 10) ⇒ khoản khác nhau, không coi là trùng – chỉ ghi chú để tham khảo.
    // Một bản chuyển lỗi (Transfer fail) và một bản chuyển lại cùng nội dung ⇒ là chuyển lại, không phải trùng.
    const nt = t => s(t).toLowerCase().replace(/\s+/g, ' ').replace(/\s*([,.:;\-_/()$])\s*/g, '$1').trim();
    const dk = r => `${r2(r.amt_conv)}|${s(r.bank)}|${nt(r.descr)}`, pk = r => `${r2(r.amt_conv)}|${s(r.bank)}|${nt(r.descr).replace(/\d+/g, '#')}`, dup = new Map(), sim = new Map();
    for (const r of rows) if (r2(r.amt_conv) > 0) { (dup.get(dk(r)) || dup.set(dk(r), []).get(dk(r))).push(r); (sim.get(pk(r)) || sim.set(pk(r), []).get(pk(r))).push(r); }
    const isFail = r => /fail/i.test(r.transfer), numDiff = (a, b) => { const A = nt(a).match(/[\d][\d/.\-,]*/g) || [], B = nt(b).match(/[\d][\d/.\-,]*/g) || [];
      for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) return `${A[i] || '–'} ↔ ${B[i] || '–'}`; return ''; };
    const out = rows.map(r => { const posted = r.post === 'Posted' && r.docst === 'Completed', tr = s(r.transfer).toLowerCase(), succ = /success/.test(tr), fail = /fail/.test(tr), prog = /progress/.test(tr), ym = (r.acc_date || '').slice(0, 7);
      const le = L.get(r.doc) || (r.rec ? L.get(r.rec) : null), lAmt = le ? r2(Math.max(le.dr, le.cr)) : null, a = age(r.acc_date || r.tx_date); let cat, lst = '';
      if (le) lst = Math.abs(lAmt - r2(r.amt_conv)) < 0.5 || !lAmt ? 'Có trong sổ' : `Sổ ${lAmt.toLocaleString('en-US')}`; else lst = inLedger(r.acc_date) ? 'Không có trong sổ' : 'Chưa nạp sổ ngày này';
      const D = (dup.get(dk(r)) || []).filter(x => x.doc !== r.doc && isFail(x) === isFail(r)), RT = (dup.get(dk(r)) || []).filter(x => x.doc !== r.doc && isFail(x) !== isFail(r));
      const SIM = (sim.get(pk(r)) || []).filter(x => x.doc !== r.doc && dk(x) !== dk(r)), dRe = D.filter(x => s(x.reimb) && s(r.reimb) && x.reimb !== r.reimb);
      const dupTxt = D.length ? `trùng nội dung với ${D.slice(0, 3).map(x => x.doc + (s(x.reimb) && s(r.reimb) ? (x.reimb === r.reimb ? ' (cùng Reimbursement)' : ` (khác Reimbursement ${x.reimb} ↔ ${r.reimb} – nghi lập 2 bảng cho cùng khoản chi)`) : '')).join(', ')}` : '';
      const note2 = [RT.length ? (isFail(r) ? `đã chuyển lại bằng ${RT.slice(0, 3).map(x => `${x.doc} (${s(x.transfer)})`).join(', ')}` : `là bản chuyển lại của ${RT.slice(0, 3).map(x => `${x.doc} (${s(x.transfer)})`).join(', ')} – không phải trùng`) : '', SIM.length ? `giống mẫu ${SIM.slice(0, 3).map(x => `${x.doc} nhưng khác ${numDiff(x.descr, r.descr)}`).join('; ')} – không coi là trùng` : ''].filter(Boolean).join(' · ');
      if (r.ign) cat = 'IGN';
      else if (succ && !posted) cat = 'S1'; else if (posted && fail) cat = 'S2';
      else if (posted && !le && inLedger(r.acc_date)) cat = 'S3'; else if (posted && le && lAmt && Math.abs(lAmt - r2(r.amt_conv)) >= 0.5) cat = 'S4';
      else if (posted && D.some(x => x.post === 'Posted' && x.docst === 'Completed')) cat = 'S5';
      else if (posted) cat = 'OK';
      else if (!r2(r.amt_conv) && !r2(r.amt)) cat = 'J3'; else if (/denied|reject/i.test(r.vo)) cat = 'J2'; else if (fail) cat = 'J1';
      else if (D.length) cat = 'J4'; else if (prog) cat = 'P1'; else cat = 'P2';
      const [label, sev, todo] = CAT[cat], lvl = cat === 'P2' ? (a >= oldD ? 2 : a >= warnD ? 1 : 0) : sev;
      return { doc: r.doc, rec: r.rec, reimb: r.reimb, dept: r.dept, accDate: r.acc_date, txDate: r.tx_date, descr: r.descr, bank: r.bank, cur: r.cur, amt: r2(r.amt_conv || r.amt), transfer: r.transfer, resp: r.resp, post: r.post, docst: r.docst, vo: r.vo,
        createdBy: r.created_by, updatedBy: r.updated_by, autoPay: r.auto_pay, autoCreated: r.auto_created, action: r.action, posted, cat, label, sev: lvl, todo: [todo, D.length && cat !== 'OK' && cat !== 'IGN' ? dupTxt : ''].filter(Boolean).join(' · '), dup: D.map(x => x.doc), dupTxt, dupRe: dRe.length > 0, rel: note2, descrs: D.concat(SIM).slice(0, 4).map(x => ({ doc: x.doc, descr: x.descr, reimb: x.reimb, transfer: x.transfer, post: x.post })), age: a,
        ledger: lst, lAmt, ign: !!r.ign, note: r.note || '', gone: !!(last && r.last_seen < last.at && r.acc_date >= last.d_min && r.acc_date <= last.d_max) }; });
    const act = out.filter(x => !x.gone), bad = x => !['OK', 'IGN'].includes(x.cat), sm = L2 => r2(L2.reduce((q, x) => q + x.amt, 0)), c = k => act.filter(x => x.cat === k);
    const staff = [...new Set(act.map(x => x.createdBy || '(không rõ)'))].map(u => { const R = act.filter(x => (x.createdBy || '(không rõ)') === u), B = R.filter(bad);
      return { user: u, total: R.length, urgent: B.filter(x => ['S1', 'S2'].includes(x.cat)).length, junk: B.filter(x => x.cat[0] === 'J').length, pend: B.filter(x => x.cat[0] === 'P').length, old: B.filter(x => x.cat === 'P2' && x.age >= oldD).length,
        ledger: B.filter(x => ['S3', 'S4', 'S5'].includes(x.cat)).length, bad: B.length, amtPend: sm(B.filter(x => x.cat[0] !== 'J')), oldest: B.reduce((q, x) => Math.max(q, x.age || 0), 0) }; }).sort((a, b) => b.bad - a.bad || b.urgent - a.urgent);
    return { today, oldD, warnD, last, imps, rows: out, staff, cats: Object.fromEntries(Object.entries(CAT).map(([k, v]) => [k, v[0]])),
      n: { S5: c('S5').length, total: act.length, ok: c('OK').length, S1: c('S1').length, S1a: sm(c('S1')), S2: c('S2').length, S2a: sm(c('S2')), S3: c('S3').length, S4: c('S4').length, junk: act.filter(x => x.cat[0] === 'J').length,
        P1: c('P1').length, P2: c('P2').length, P2a: sm(c('P2')), old: c('P2').filter(x => x.age >= oldD).length, ign: c('IGN').length, gone: out.filter(x => x.gone).length, ledgerMonths: months.size, lMax } }; }
  return { importAoa, report, setIgn, clear };
}
module.exports = { make, isoDate };
