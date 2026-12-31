'use strict';
// Kiểm soát tờ trình (Statement): Document Status Completed = đã PO; VO Status Approved = đã được phê duyệt; Finished = tờ trình đã hoàn thành.
// 1) Tờ trình chưa Completed / VOffice chưa Approved ⇒ cảnh báo xoá.
// 2) Tờ trình đã Approved, chưa Finished ⇒ dò bút toán chi phí SAU ngày tờ trình có nội dung khớp (số tờ trình hoặc từ khoá diễn giải):
//    đã chi đủ ⇒ cảnh báo chuyển Finished; chi một phần; chưa chi ⇒ danh sách tờ trình chưa thanh toán.
const { dateParser } = require('./expreports');
const s = v => String(v ?? '').trim(), r2 = v => Math.round((v || 0) * 100) / 100;
const nk = h => s(h).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
const num = v => { if (typeof v === 'number') return v; const t = s(v).replace(/,/g, ''); return t === '' ? 0 : +t || 0; };
const COLS = { doc: ['documentno'], dept: ['department'], requester: ['requester'], approver: ['approver'], reqDate: ['requestdate'], descr: ['description'], deadline: ['deadlineclear'], cur: ['currency'],
  amt: ['totalamount'], amtConv: ['totalamountconvert'], hard: ['documentnoonhardcopy'], hardDate: ['dateonhardcopy'], check: ['checkstatus'], reason: ['reason'], docst: ['documentstatus'], vo: ['vostatus', 'vofficestatus'],
  voRef: ['voreference'], voDate: ['voapproveddate'], createdBy: ['createdby'], updatedBy: ['updatedby'], created: ['created'], finished: ['finished'], dtype: ['documenttype'], action: ['documentaction'] };
// từ không mang nghĩa phân biệt (để dò nội dung)
const STOP = new Set(('statement statements about regarding regard on of the for to and in at by with from into a an as is are be this that these those plan plans proposal request requests money payment payments pay paid make making '
  + 'purchase purchases purchasing procurement procure buy buying cost costs expense expenses fee fees amount total usd dollar dollars vtl telemor viettel timor company month year date period follow following based base approved approval '
  + 'mr mrs ms ceo cco cfo dept department center centre branch office clear advance support new no number code').split(' '));
const norm = t => s(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const toks = t => [...new Set(norm(t).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !STOP.has(w) && !/^\d{1,2}$/.test(w) && !/^(19|20)\d\d$/.test(w)).map(w => w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))];
const DEF = { acc: '6,8,211,213,241,242,1531,1534', full: 90, min: 0.5, days: 400 };

function make(db, all, get) {
  db.exec(`CREATE TABLE IF NOT EXISTS stmts (k TEXT PRIMARY KEY, doc TEXT, dept TEXT, requester TEXT, approver TEXT, req_date TEXT, descr TEXT, deadline TEXT, cur TEXT, amt REAL, amt_conv REAL, hard TEXT, hard_date TEXT, chk TEXT, reason TEXT,
    docst TEXT, vo TEXT, vo_ref TEXT, vo_date TEXT, created_by TEXT, updated_by TEXT, created TEXT, finished TEXT, dtype TEXT, action TEXT, first_seen TEXT, last_seen TEXT, src TEXT, ign INTEGER DEFAULT 0, note TEXT)`);
  db.exec(`CREATE TABLE IF NOT EXISTS stmts_imp (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, file TEXT, n INTEGER, d_min TEXT, d_max TEXT)`);
  const getS = k => { try { return JSON.parse((get(`SELECT v FROM settings WHERE k=?`, k) || {}).v || 'null'); } catch { return null; } };
  const setS = (k, v) => db.prepare(`INSERT INTO settings(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`).run(k, JSON.stringify(v));
  const cfg = () => ({ ...DEF, ...(getS('stmt_cfg') || {}) });

  function importAoa(aoa, file, batch) { const hi = aoa.findIndex(r => (r || []).some(c => nk(c) === 'documentno') && (r || []).some(c => nk(c) === 'vostatus'));
    if (hi < 0) throw new Error(`${file || 'File'}: không thấy cột "Document No" / "VO Status" – kiểm tra file danh mục tờ trình`);
    const H = aoa[hi].map(nk), ix = {}; for (const [k, alts] of Object.entries(COLS)) ix[k] = H.findIndex(h => alts.includes(h));
    const body = aoa.slice(hi + 1), g = (r, k) => ix[k] >= 0 ? r[ix[k]] : null, P = {}; for (const k of ['reqDate', 'deadline', 'hardDate', 'voDate', 'created']) P[k] = dateParser(body.map(r => g(r, k)));
    const at = s(batch) || new Date().toISOString().slice(0, 19).replace('T', ' '), seen = new Map(), M = new Set(); let n = 0, del = 0, dmin = '', dmax = '';
    const up = db.prepare(`INSERT INTO stmts (k, doc, dept, requester, approver, req_date, descr, deadline, cur, amt, amt_conv, hard, hard_date, chk, reason, docst, vo, vo_ref, vo_date, created_by, updated_by, created, finished, dtype, action, first_seen, last_seen, src)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(k) DO UPDATE SET doc=excluded.doc, dept=excluded.dept, requester=excluded.requester, approver=excluded.approver, req_date=excluded.req_date, descr=excluded.descr,
      deadline=excluded.deadline, cur=excluded.cur, amt=excluded.amt, amt_conv=excluded.amt_conv, hard=excluded.hard, hard_date=excluded.hard_date, chk=excluded.chk, reason=excluded.reason, docst=excluded.docst, vo=excluded.vo, vo_ref=excluded.vo_ref,
      vo_date=excluded.vo_date, created_by=excluded.created_by, updated_by=excluded.updated_by, created=excluded.created, finished=excluded.finished, dtype=excluded.dtype, action=excluded.action, last_seen=excluded.last_seen, src=excluded.src`);
    db.exec('BEGIN'); try { for (const r of body) { const doc = s(g(r, 'doc')); if (!doc) continue;
        // một số tờ trình trùng Document No với nội dung khác ⇒ khoá theo số + thứ tự xuất hiện
        const i = (seen.get(doc) || 0) + 1; seen.set(doc, i); const k = i > 1 ? `${doc}#${i}` : doc, d = P.reqDate(g(r, 'reqDate'));
        up.run(k, doc, s(g(r, 'dept')), s(g(r, 'requester')), s(g(r, 'approver')), d, s(g(r, 'descr')), P.deadline(g(r, 'deadline')), s(g(r, 'cur')), num(g(r, 'amt')), ix.amtConv >= 0 ? num(g(r, 'amtConv')) : num(g(r, 'amt')),
          s(g(r, 'hard')), P.hardDate(g(r, 'hardDate')), s(g(r, 'check')), s(g(r, 'reason')), s(g(r, 'docst')), s(g(r, 'vo')), s(g(r, 'voRef')), P.voDate(g(r, 'voDate')), s(g(r, 'createdBy')), s(g(r, 'updatedBy')), P.created(g(r, 'created')),
          s(g(r, 'finished')), s(g(r, 'dtype')), s(g(r, 'action')), at, at, file || '');
        n++; M.add((d || '').slice(0, 7)); if (d) { if (!dmin || d < dmin) dmin = d; if (!dmax || d > dmax) dmax = d; } }
      // nạp lại = thay các THÁNG (theo Request Date) có trong file: tờ trình không còn trong file bị xoá; tháng khác giữ nguyên
      if (n) del = db.prepare(`DELETE FROM stmts WHERE ifnull(last_seen,'')<>? AND substr(ifnull(req_date,''),1,7) IN (${[...M].map(() => '?').join(',')})`).run(at, ...M).changes;
      db.prepare(`INSERT INTO stmts_imp (at, file, n, d_min, d_max) VALUES (?,?,?,?,?)`).run(at, file || '', n, dmin, dmax); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    if (!n) throw new Error(`${file || 'File'}: không có dòng nào`); return { n, del, dmin, dmax, file }; }
  function setIgn(o = {}) { const ks = [].concat(o.keys || []).map(s).filter(Boolean); if (!ks.length) throw new Error('Chưa chọn tờ trình'); const st = db.prepare(`UPDATE stmts SET ign=?, note=? WHERE k=?`); for (const k of ks) st.run(o.ign ? 1 : 0, s(o.note), k); return ks.length; }
  function clear() { db.exec(`DELETE FROM stmts; DELETE FROM stmts_imp;`); return true; }
  // điều chỉnh tay theo số chứng từ hạch toán (ổn định khi nạp lại): ex = loại khỏi tờ trình, add = gắn vào tờ trình
  function setLink(o = {}) { const k = s(o.k), doc = s(o.doc); if (!k || !doc) throw new Error('Thiếu tờ trình / số chứng từ'); const A = getS('stmt_adj') || {}, a = A[k] || (A[k] = { ex: [], add: [] });
    a.ex = a.ex.filter(x => x !== doc); a.add = a.add.filter(x => x !== doc); if (o.op === 'ex') a.ex.push(doc); else if (o.op === 'add') { if (!get(`SELECT 1 x FROM entries WHERE document_no=? LIMIT 1`, doc)) throw new Error(`Không có chứng từ ${doc} trong dữ liệu hạch toán`); a.add.push(doc); }
    if (!a.ex.length && !a.add.length) delete A[k]; setS('stmt_adj', A); return true; }
  function setCfg(o = {}) { const c = cfg(); for (const k of Object.keys(DEF)) if (o[k] != null && o[k] !== '') c[k] = typeof DEF[k] === 'number' ? +o[k] : s(o[k]); setS('stmt_cfg', c); return c; }

  const CAT = { X1: ['Chưa Completed (chưa PO) – xoá / Finished', 2, 'Xoá tờ trình nháp / chưa hoàn tất'], X2: ['VOffice bị từ chối – xoá / Finished', 2, 'Xoá tờ trình bị từ chối (Denied)'],
    X3: ['VOffice chưa phê duyệt', 1, 'Theo dõi trình ký; không trình nữa thì xoá'], A1: ['Đã chi đủ – chưa Finished', 3, 'Chuyển tờ trình sang Finished'], A2: ['Đã chi một phần', 1, 'Theo dõi phần còn lại; xong thì Finished'],
    A3: ['Đã duyệt – chưa thanh toán', 0, ''], F: ['Đã Finished (đã đóng / không dùng)', 0, ''], IGN: ['Đã bỏ qua', 0, ''] };

  function report(o = {}) { const C = cfg(), today = /^\d{4}-\d{2}-\d{2}$/.test(o.asOf || '') ? o.asOf : new Date().toISOString().slice(0, 10), oldD = +o.oldDays || 30;
    const rows = all(`SELECT * FROM stmts ORDER BY req_date DESC, k DESC`), imps = all(`SELECT * FROM stmts_imp ORDER BY id DESC LIMIT 10`), adj = getS('stmt_adj') || {};
    const lMax = (get(`SELECT max(account_date) m FROM entries`) || {}).m || '', lMin = (get(`SELECT min(account_date) m FROM entries`) || {}).m || '';
    const age = d => d ? Math.max(0, Math.round((new Date(today) - new Date(d)) / 864e5)) : null;
    const pre = C.acc.split(/[,;\s]+/).map(s).filter(Boolean), accW = pre.length ? '(' + pre.map(p => `acc_debit LIKE '${p.replace(/[^0-9A-Za-z]/g, '')}%'`).join(' OR ') + ')' : '1';
    const act = rows.filter(r => !r.ign && r.docst === 'Completed' && /approved/i.test(r.vo) && !/^y/i.test(r.finished));
    // bút toán chi phí từ ngày tờ trình sớm nhất cần dò (bỏ khấu hao / phân bổ / kết chuyển)
    const d0 = act.reduce((m, r) => !m || (r.req_date && r.req_date < m) ? r.req_date : m, '') || today;
    const E = act.length && lMax ? all(`SELECT id, document_no doc, account_date d, acc_debit dr, acc_credit cr, amount a, description ds, description_parent dp, advance_request adv, department dept, partner_credit bp FROM entries
      WHERE account_date>=? AND ${accW} AND ifnull(acc_debit,'') NOT LIKE '911%' AND ifnull(acc_credit,'') NOT LIKE '214%' AND ifnull(acc_credit,'') NOT LIKE '242%' AND ifnull(acc_credit,'') NOT LIKE '911%'
      AND ifnull(source_table,'') NOT LIKE '%Depreciation%' AND ifnull(source_table,'') NOT LIKE '%Distribution%' AND ifnull(source_table,'')<>'OPENING_BALANCE'`, d0) : [];
    // chỉ mục ngược token → dòng; trọng số hiếm (idf)
    const inv = new Map(); for (const e of E) { e.nt = norm(`${e.ds || ''} ${e.dp || ''} ${e.adv || ''}`).replace(/[^a-z0-9]/g, ''); for (const w of toks(`${e.ds || ''} ${e.dp || ''}`)) (inv.get(w) || inv.set(w, []).get(w)).push(e); } const N = E.length || 1;
    const idf = w => Math.log(1 + N / ((inv.get(w) || []).length + 1)), ndept = t => norm(t).replace(/[^a-z]/g, '');
    // mã có cả chữ và số (biển số xe, mã trạm, mã hợp đồng…): tờ trình có mã mà bút toán ghi mã KHÁC ⇒ không phải cùng khoản
    const codes = T => T.filter(w => /\d/.test(w) && /[a-z]/.test(w)), pairs = [], totK = new Map();
    for (const r of act) { const T = toks(r.descr), W = T.reduce((q, w) => q + idf(w), 0), SC = codes(T), ex = new Set((adj[r.k] || {}).ex || []), hard = /\d/.test(r.hard) && s(r.hard).length >= 6 ? norm(r.hard).replace(/[^a-z0-9]/g, '') : '', dn = norm(r.doc).replace(/[^a-z0-9]/g, '').replace(/^vtl/, ''); // so khớp bỏ dấu câu: VTL_HOST… / VTL-HOST… / 7647VTL_HOST…
      totK.set(r.k, r2(r.amt_conv || r.amt));
      const hit = new Map(); for (const w of T) for (const e of inv.get(w) || []) if (e.d >= r.req_date) (hit.get(e) || hit.set(e, []).get(e)).push(w);
      // tham chiếu trực tiếp số tờ trình / số tờ trình bản cứng
      for (const e of E) if (e.d >= r.req_date && !hit.has(e) && (e.nt.includes(dn) || (hard && e.nt.includes(hard)))) hit.set(e, []);
      const G = new Map(); for (const [e, ws] of hit) { if (ex.has(e.doc)) continue; const direct = e.nt.includes(dn) || (hard && e.nt.includes(hard));
        if (!direct && SC.length) { const EC = codes(toks(`${e.ds || ''} ${e.dp || ''}`)); if (EC.length && !EC.some(c => SC.includes(c))) continue; }
        const m = ws.reduce((q, w) => q + idf(w), 0) / (W || 1), dep = r.dept && e.dept && ndept(r.dept) === ndept(e.dept) ? 0.1 : 0, sc = direct ? 1.5 : m + dep;
        if (!direct && (ws.length < 2 || sc < C.min)) continue;
        const g = G.get(e.doc) || G.set(e.doc, { k: r.k, doc: e.doc, d: e.d, a: 0, n: 0, sc: 0, ws: new Set(), acc: new Set(), ds: e.ds || '', direct: false, man: false }).get(e.doc);
        g.a += e.a; g.n++; g.sc = Math.max(g.sc, sc); ws.forEach(w => g.ws.add(w)); g.acc.add(e.dr); g.direct = g.direct || direct; if (e.d < g.d) g.d = e.d; }
      for (const g of G.values()) { g.a = r2(g.a); g.ws = [...g.ws]; g.acc = [...g.acc].join(', '); if (Math.abs(g.a - totK.get(r.k)) < 0.5) g.sc += 0.3; g.sc = r2(g.sc); pairs.push(g); } }
    // gán: mỗi chứng từ hạch toán chỉ thuộc 1 tờ trình; ưu tiên điểm cao (số tờ trình > trùng số tiền > từ khoá hiếm); không vượt số tiền tờ trình (trừ khi ghi số tờ trình)
    const manual = new Map(); for (const [k, a] of Object.entries(adj)) for (const d of a.add || []) manual.set(d, k);
    const used = new Map(), paidK = new Map(), asg = new Map(), alt = new Map();
    if (manual.size) for (const e of all(`SELECT document_no doc, min(account_date) d, sum(amount) a, group_concat(DISTINCT acc_debit) acc, min(description) ds FROM entries WHERE document_no IN (${[...manual.keys()].map(() => '?').join(',')}) AND ${accW} GROUP BY 1`, ...manual.keys())) {
      const k = manual.get(e.doc), g = { k, doc: e.doc, d: e.d, a: r2(e.a), n: 1, sc: 2, ws: [], acc: e.acc, ds: e.ds || '', direct: true, man: true }; used.set(e.doc, k); paidK.set(k, (paidK.get(k) || 0) + g.a); (asg.get(k) || asg.set(k, []).get(k)).push(g); }
    for (const g of pairs.sort((p, q) => q.sc - p.sc || q.a - p.a)) { const tot = totK.get(g.k) || 0, cur = paidK.get(g.k) || 0;
      if (used.has(g.doc)) { if (used.get(g.doc) !== g.k) (alt.get(g.k) || alt.set(g.k, []).get(g.k)).push({ ...g, why: `đã gán tờ trình ${used.get(g.doc).split('#')[0]}` }); continue; }
      if (!g.direct && tot && cur + g.a > tot * 1.05 + 0.5) { (alt.get(g.k) || alt.set(g.k, []).get(g.k)).push({ ...g, why: 'vượt số tiền tờ trình' }); continue; }
      used.set(g.doc, g.k); paidK.set(g.k, cur + g.a); (asg.get(g.k) || asg.set(g.k, []).get(g.k)).push(g); }
    const out = rows.map(r => { const done = r.docst === 'Completed', appr = /approved/i.test(r.vo), fin = /^y/i.test(r.finished), total = r2(r.amt_conv || r.amt), a = age(r.req_date);
      const docs = new Map((asg.get(r.k) || []).map(g => [g.doc, g]));
      const D = [...docs.values()].sort((p, q) => p.d < q.d ? -1 : 1), paid = r2(D.reduce((q, g) => q + g.a, 0)), pct = total ? Math.round(paid / total * 100) : (paid ? 100 : 0);
      let cat; if (r.ign) cat = 'IGN'; else if (fin) cat = 'F'; else if (!done) cat = 'X1'; else if (/denied|reject|not approved/i.test(r.vo)) cat = 'X2'; else if (!appr) cat = 'X3';
      else if (D.length && pct >= C.full) cat = 'A1'; else if (D.length) cat = 'A2'; else cat = 'A3';
      // tờ trình đã qua tháng lập không xoá được trên hệ thống ⇒ chuyển Finished để đánh dấu không còn sử dụng (Finished = Yes ⇒ coi như đã đóng)
      const pastM = !!r.req_date && r.req_date.slice(0, 7) < today.slice(0, 7), todoX = cat === 'X3' ? (pastM ? 'Đã qua tháng: không trình nữa thì chuyển Finished (không xoá được)' : CAT.X3[2]) : (cat === 'X1' || cat === 'X2') && pastM ? 'Đã qua tháng – không xoá được: chuyển Finished để đánh dấu không còn sử dụng' : null;
      const [label, sev, todo0] = CAT[cat], todo = todoX || todo0, over = cat[0] === 'A' && r.deadline && r.deadline < today;
      return { k: r.k, doc: r.doc, dept: r.dept, requester: r.requester, approver: r.approver, reqDate: r.req_date, descr: r.descr, deadline: r.deadline, cur: r.cur, total, hard: r.hard, docst: r.docst, vo: r.vo, voDate: r.vo_date,
        createdBy: r.created_by, finished: r.finished, age: a, cat, label, sev: cat === 'X3' && a >= oldD ? 2 : cat === 'A3' && over ? 1 : sev, todo: over && cat !== 'A1' ? [todo, `quá hạn clear ${r.deadline.split('-').reverse().join('/')}`].filter(Boolean).join(' · ') : todo,
        pastM, over, paid, pct, left: r2(total - paid), docs: D, alt: (alt.get(r.k) || []).sort((p, q) => q.sc - p.sc).slice(0, 8), ign: !!r.ign, note: r.note || '', toks: toks(r.descr) }; });
    const bad = x => ['X1', 'X2', 'X3', 'A1'].includes(x.cat), sm = X => r2(X.reduce((q, x) => q + x.total, 0)), c = k => out.filter(x => x.cat === k);
    const by = key => [...new Set(out.map(x => x[key] || '(không rõ)'))].map(u => { const R = out.filter(x => (x[key] || '(không rõ)') === u);
      return { key: u, total: R.length, del: R.filter(x => ['X1', 'X2'].includes(x.cat)).length, pend: R.filter(x => x.cat === 'X3').length, fin: R.filter(x => x.cat === 'A1').length, part: R.filter(x => x.cat === 'A2').length,
        unpaid: R.filter(x => x.cat === 'A3').length, over: R.filter(x => x.over && x.cat !== 'A1').length, left: r2(R.filter(x => ['A2', 'A3'].includes(x.cat)).reduce((q, x) => q + Math.max(0, x.left), 0)) }; })
      .sort((p, q) => (q.del + q.pend + q.fin) - (p.del + p.pend + p.fin) || q.unpaid - p.unpaid);
    return { today, cfg: C, imps, lMin, lMax, nE: E.length, rows: out, byDept: by('dept'), cats: Object.fromEntries(Object.entries(CAT).map(([k, v]) => [k, v[0]])),
      n: { total: out.length, X1: c('X1').length, X2: c('X2').length, X3: c('X3').length, A1: c('A1').length, A1a: r2(c('A1').reduce((q, x) => q + x.paid, 0)), A2: c('A2').length, A2l: r2(c('A2').reduce((q, x) => q + Math.max(0, x.left), 0)),
        A3: c('A3').length, A3a: sm(c('A3')), over: out.filter(x => x.over && ['A2', 'A3'].includes(x.cat)).length, F: c('F').length, IGN: c('IGN').length, bad: out.filter(bad).length } }; }
  return { importAoa, report, setIgn, clear, setLink, setCfg, cfg };
}
module.exports = { make, toks };
