'use strict';
// Phân tích sổ chi tiết (ledger) theo tài khoản × đối tượng: tự đánh giá tình trạng khớp từng dòng hạch toán và lưu lại kết quả.
// Mỗi dòng = một vế của bút toán trên tài khoản đã chọn (vế Nợ: +số tiền, vế Có: −số tiền).
// Thứ tự tự khớp (đặt mã nhóm khớp cho các dòng cộng lại = 0):
//   1) Cùng chứng từ: các vế của cùng số chứng từ cộng lại = 0 (điều chỉnh / chuyển đối tượng / đảo bút toán)
//   2) Cặp đúng số tiền: một dòng Nợ X và một dòng Có X (ưu tiên gần ngày nhất, cùng tham chiếu trong diễn giải)
//   3) Nhóm theo tham chiếu chung trong diễn giải (số đề nghị, số hoá đơn, mã…) có tổng = 0
//   4) Còn lại: FIFO Nợ ↔ Có → các dòng được bù trừ hết = "Cần phân tích" (khớp tương đối); phần còn treo = "Chưa khớp"
// Kết quả lưu ở bảng lg_line (theo id + vế). Lần sau: dòng đã "Khớp" giữ nguyên; trạng thái / ghi chú người dùng sửa tay không bị ghi đè;
// chỉ các dòng mới hoặc chưa khớp được phân tích lại (để khớp với phát sinh mới).
function make(db, all, get, run) {
  db.exec(`CREATE TABLE IF NOT EXISTS lg_line(id INTEGER, side TEXT, acc TEXT, bp TEXT, status TEXT, grp TEXT, how TEXT, note TEXT, manual INTEGER DEFAULT 0, left REAL, at TEXT, PRIMARY KEY(id, side));
    CREATE INDEX IF NOT EXISTS ix_lg_line_bp ON lg_line(acc, bp);
    CREATE TABLE IF NOT EXISTS lg_meta(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS lg_run(acc TEXT, bp TEXT, from_d TEXT, to_d TEXT, at TEXT, n INTEGER, n_ok INTEGER, n_check INTEGER, n_open INTEGER, open_amt REAL, close REAL, PRIMARY KEY(acc, bp));`);
  const s = v => String(v ?? '').trim(), day = d => String(d || '').slice(0, 10), Z = v => Math.abs(v) < 0.005;
  const accL = a => (s(a).replace(/[^0-9]/g, '') || '0') + '%';
  // đối tượng có phát sinh trên tài khoản
  function partners(acc) { const L = accL(acc);
    return all(`SELECT p, count(*) n, sum(v) bal FROM (SELECT partner_debit p, amount v FROM entries WHERE acc_debit LIKE ? UNION ALL SELECT partner_credit, -amount FROM entries WHERE acc_credit LIKE ?) GROUP BY 1 ORDER BY 2 DESC LIMIT 5000`, L, L)
      .map(r => ({ bp: r.p || '', n: r.n, bal: r.bal })); }
  function legs(acc, bp, to) { const L = accL(acc), t = day(to) || '9999-12-31', B = bp === '*' ? '' : ' AND ifnull(p,\'\')=?';
    return all(`SELECT * FROM (
      SELECT e.id, 'dr' side, e.account_date d, e.document_no doc, e.description ds, e.acc_debit dr, e.acc_credit cr, e.acc_debit acc, e.acc_credit oacc, e.partner_debit p, e.amount a, e.amount v, e.created_by u, e.invoice inv, e.advance_request ar, e.contract c FROM entries e WHERE e.acc_debit LIKE ? AND e.account_date<=?
      UNION ALL
      SELECT e.id, 'cr', e.account_date, e.document_no, e.description, e.acc_debit, e.acc_credit, e.acc_credit, e.acc_debit, e.partner_credit, e.amount, -e.amount, e.created_by, e.invoice, e.advance_request, e.contract FROM entries e WHERE e.acc_credit LIKE ? AND e.account_date<=?) WHERE 1${B} ORDER BY d, id, side`, L, t, L, t, ...(bp === '*' ? [] : [s(bp)])); }
  // tham chiếu trong diễn giải: chuỗi có chữ số, dài ≥ 5 (số chứng từ, đề nghị, hoá đơn…), bỏ ngày tháng / năm / số tiền
  const refs = x => { const t = new Set((String(x.ds || '').toUpperCase().match(/[A-Z0-9][A-Z0-9\/\-_.]{4,}/g) || []).filter(w => /\d/.test(w) && /[A-Z]/.test(w) || /\d{6,}/.test(w)).filter(w => !/^\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}$/.test(w)));
    for (const k of [x.inv, x.ar]) if (s(k)) t.add(s(k).toUpperCase()); return t; };
  function analyze(L, FULL, PRM = {}) { FULL = FULL || new Map(); const TOL = Math.max(0, Math.round((+PRM.tol || 0) * 100)), WM = Math.min(36, Math.max(1, +PRM.win || 5)); // L: các dòng cần phân tích (chưa khớp) – trả Map key→{status, grp, how, left}
    const R = new Map(), key = x => x.id + '|' + x.side, done = new Set(); let g = 0;
    const RUN = Date.now().toString(36).slice(-4).toUpperCase(), mark = (xs, how) => { g++; const id = RUN + '-' + g; for (const x of xs) { done.add(key(x)); R.set(key(x), { status: 'ok', grp: id, how, left: 0 }); } };
    // 1) cùng chứng từ
    const byDoc = new Map(); for (const x of L) { const k = s(x.doc); if (k) (byDoc.get(k) || byDoc.set(k, []).get(k)).push(x); }
    for (const [k, xs] of byDoc) if (xs.length > 1 && xs.length === (FULL.get(k) || xs.length) && Z(xs.reduce((q, x) => q + x.v, 0))) mark(xs, 'B0: chứng từ tự cân (Nợ = Có)');
    const rest = () => L.filter(x => !done.has(key(x))), RF = new Map(L.map(x => [key(x), refs(x)]));
    // Nguyên tắc khớp theo CHỨNG TỪ (không tách dòng của một chứng từ), các chứng từ khớp phải trong vòng 5 tháng:
    //  B1) tổng chứng từ A = − tổng chứng từ B (A Nợ = B Có) → khớp; ưu tiên cùng diễn giải, gần ngày nhất
    //  B2) chứng từ A + chứng từ B + chứng từ C = 0 (vd A Có = B Nợ + C Nợ) → khớp
    { const WIN = Math.round(WM * 30.6) * 864e5, C100 = v => Math.round(v * 100), wd = t => new Set(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 3 && !/^\d+$/.test(w)));
      const D = new Map(); for (const x of rest()) { const k = s(x.doc) || ('#' + x.id); const u = D.get(k) || D.set(k, { k, xs: [], v: 0, t: Infinity, w: new Set() }).get(k); u.xs.push(x); }
      const U = [...D.values()].map(u => { u.v = C100(u.xs.reduce((q, x) => q + x.v, 0)); u.t = Math.min(...u.xs.map(x => Date.parse(x.d))); for (const x of u.xs) for (const w of wd(x.ds)) u.w.add(w); return u; }).filter(u => u.v !== 0 && u.xs.length === (FULL.get(u.k) || u.xs.length)).sort((a, b) => a.t - b.t); // chỉ chứng từ còn nguyên vẹn (mọi dòng của chứng từ đều chưa khớp)
      const sim = (a, b) => { let c = 0; for (const w of a.w) if (b.w.has(w)) c++; return c / Math.max(1, Math.min(a.w.size, b.w.size)); };
      const byV = new Map(); for (const u of U) (byV.get(u.v) || byV.set(u.v, []).get(u.v)).push(u);
      const near = (a, b) => Math.abs(a.t - b.t) <= WIN;
      // B1
      for (const a of U) { if (a.used || a.v <= 0) continue; const C = []; for (let t = -TOL; t <= TOL; t++) for (const b of (byV.get(-a.v + t) || [])) if (!b.used && near(a, b)) C.push(b); if (!C.length) continue;
        const b = C.map(b => ({ b, sm: sim(a, b), dd: Math.abs(a.t - b.t) })).sort((x, y) => y.sm - x.sm || x.dd - y.dd)[0].b; a.used = b.used = true; mark([...a.xs, ...b.xs], 'B1: chứng từ ↔ chứng từ (cùng số tiền, ≤ 5 tháng)'); }
      // B2
      for (const a of U) { if (a.used) continue; const W = U.filter(b => !b.used && b !== a && near(a, b)); if (W.length < 2) continue; const M = new Map(); for (const b of W) (M.get(b.v) || M.set(b.v, []).get(b.v)).push(b);
        let best = null; for (const b of W) { const need = -a.v - b.v; for (let t = -TOL; t <= TOL; t++) for (const c of (M.get(need + t) || [])) { if (c === b || c.used || !near(b, c)) continue; const sc = sim(a, b) + sim(a, c), dd = Math.abs(a.t - b.t) + Math.abs(a.t - c.t); if (!best || sc > best.sc || (sc === best.sc && dd < best.dd)) best = { b, c, sc, dd }; } }
        if (best) { a.used = best.b.used = best.c.used = true; mark([...a.xs, ...best.b.xs, ...best.c.xs], 'B2: chứng từ A = chứng từ B + chứng từ C (≤ 5 tháng)'); } } }
    // 4) FIFO
    const P = rest().filter(x => x.v > 0).map(x => ({ x, left: x.v })), N = rest().filter(x => x.v < 0).map(x => ({ x, left: -x.v }));
    let i = 0, j = 0; while (i < P.length && j < N.length) { const q = Math.min(P[i].left, N[j].left); P[i].left -= q; N[j].left -= q; if (P[i].left < 0.005) i++; if (N[j].left < 0.005) j++; }
    for (const x of rest()) if (Z(x.v) && !R.has(key(x))) R.set(key(x), { status: 'ok', grp: '', how: 'Dòng số tiền 0 (không ảnh hưởng số dư)', left: 0 });
    for (const o of P.concat(N)) R.set(key(o.x), Z(o.left) ? { status: 'check', grp: '', how: 'Bù trừ FIFO (tương đối)', left: 0 } : { status: 'open', grp: '', how: o.left < Math.abs(o.x.v) - 0.004 ? 'Còn treo một phần (FIFO)' : 'Chưa có khoản đối ứng', left: (o.x.v > 0 ? 1 : -1) * o.left });
    return R; }
  // Tổng Nợ − Có, số dòng, ngày nhỏ / lớn nhất của từng nhóm khớp (theo toàn bộ thành viên đã lưu, không giới hạn kỳ)
  function grpStat(G) { const M = new Map(); const L = [...G].filter(Boolean); for (let i = 0; i < L.length; i += 500) { const P = L.slice(i, i + 500);
      for (const r of all(`SELECT l.grp g, sum(CASE WHEN l.side='dr' THEN e.amount ELSE -e.amount END) v, count(*) n, min(e.account_date) d0, max(e.account_date) d1 FROM lg_line l JOIN entries e ON e.id=l.id WHERE l.grp IN (${P.map(() => '?').join(',')}) GROUP BY 1`, ...P)) M.set(r.g, r); } return M; }
  // Báo cáo: phân tích (dùng kết quả đã lưu) và trả các dòng trong kỳ
  function report(o = {}) {
    const acc = s(o.acc), bp = o.bp == null ? '' : String(o.bp), to = day(o.to) || new Date().toISOString().slice(0, 10), from = day(o.from) || '1900-01-01';
    if (!acc) throw new Error('Chọn tài khoản cần phân tích');
    const L = legs(acc, bp, to), key = x => x.id + '|' + x.side;
    const S = new Map(all(`SELECT * FROM lg_line WHERE id IN (SELECT id FROM entries WHERE (acc_debit LIKE ? OR acc_credit LIKE ?) AND account_date<=?)`, accL(acc), accL(acc), to).map(r => [r.id + '|' + r.side, r]));
    // các dòng đã khớp (tự động) hoặc đã sửa tay giữ nguyên; phần còn lại phân tích lại
    // nhóm khớp tự động đã lưu phải cân (Nợ = Có); nhóm lệch (vd mã nhóm trùng của bản cũ, dữ liệu nạp lại) → phân tích lại
    const GS0 = grpStat(new Set([...S.values()].filter(r => r.status === 'ok' && !r.manual).map(r => r.grp))), badG = new Set([...GS0].filter(([, r]) => Math.abs(r.v) > 0.005).map(([g]) => g));
    const ALG = '4|' + (+o.win || 5) + '|' + (+o.tol || 0), algOld = ((get(`SELECT v FROM lg_meta WHERE k='alg'`) || {}).v || '') !== ALG; if (algOld) { run(`UPDATE lg_line SET status='open', grp='' WHERE manual=0`); run(`INSERT OR REPLACE INTO lg_meta(k, v) VALUES('alg', ?)`, ALG); for (const r of S.values()) if (!r.manual) { r.status = 'open'; r.grp = ''; } }
    const keep = x => { const r = S.get(key(x)); return r && (r.manual || (r.status === 'ok' && r.grp && !badG.has(r.grp))) && (!o.reanalyze || r.manual); };
    const FULL = new Map(); for (const x of L) { const k = s(x.doc) || ('#' + x.id); FULL.set(k, (FULL.get(k) || 0) + 1); }
    const todo = L.filter(x => !keep(x)), A = analyze(todo, FULL, { win: o.win, tol: o.tol }), stamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
    db.exec('BEGIN'); try {
      for (const x of todo) { const a = A.get(key(x)) || { status: 'check', grp: '', how: 'Chưa xác định được', left: 0 }, r = S.get(key(x));
        run(`INSERT INTO lg_line(id, side, acc, bp, status, grp, how, note, manual, left, at) VALUES(?,?,?,?,?,?,?,?,0,?,?) ON CONFLICT(id, side) DO UPDATE SET acc=excluded.acc, bp=excluded.bp, status=excluded.status, grp=excluded.grp, how=excluded.how, left=excluded.left, at=excluded.at`,
          x.id, x.side, x.acc, x.p || '', a.status, a.grp, a.how, r ? r.note : '', a.left, stamp); S.set(key(x), { ...(r || {}), ...a, note: r ? r.note : '', manual: 0 }); }
      db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    const GS = grpStat(new Set([...S.values()].filter(r => r.status === 'ok').map(r => r.grp)));
    let PREV = null;
    let open = 0; const rows = [];
    // nhóm khớp có thành viên trong kỳ → kèm các dòng đối ứng trước kỳ (đánh dấu outP) để tổng Nợ = Có của nhóm hiện đủ trên bảng
    const gIn = new Set(L.filter(x => x.d >= from).map(x => (S.get(key(x)) || {}).grp).filter(Boolean));
    for (const x of L) { const r = S.get(key(x)) || {}; if (x.d < from) { open += x.v; if (!(r.status === 'ok' && r.grp && gIn.has(r.grp))) continue; }
      rows.push({ outP: x.d < from, id: x.id, side: x.side, d: x.d, doc: x.doc, ds: x.ds, dr: x.dr, cr: x.cr, acc: x.acc, oacc: x.oacc, bp: x.p || '', a: x.a, v: x.v, u: x.u, status: r.status || 'open', grp: r.grp || '', how: r.how || '', gbal: r.status === 'ok' && r.grp && GS.get(r.grp) ? GS.get(r.grp).v : (r.status === 'ok' ? x.v : 0), gout: r.status === 'ok' && r.grp && GS.get(r.grp) ? (GS.get(r.grp).d0 < from || GS.get(r.grp).d1 > to) : false, note: r.note || '', manual: !!r.manual, left: r.left ?? x.v }); }
    { const c = k => [...S.values()].filter(r => r.status === k).length; let close = 0; for (const x of L) close += x.v;
      PREV = get(`SELECT * FROM lg_run WHERE acc=? AND bp=?`, acc, bp) || null;
      run(`INSERT OR REPLACE INTO lg_run(acc, bp, from_d, to_d, at, n, n_ok, n_check, n_open, open_amt, close) VALUES(?,?,?,?,datetime('now','localtime'),?,?,?,?,?,?)`, acc, bp, from, to, L.length, L.filter(x => (S.get(key(x)) || {}).status === 'ok').length, L.filter(x => (S.get(key(x)) || {}).status === 'check').length, L.filter(x => (S.get(key(x)) || {}).status === 'open').length, L.reduce((q, x) => q + (((S.get(key(x)) || {}).status === 'open') ? ((S.get(key(x)) || {}).left || 0) : 0), 0), close); }
    const cnt = k => rows.filter(r => !r.outP && r.status === k).length, sum = k => rows.filter(r => !r.outP && r.status === k).reduce((q, r) => q + r.v, 0);
    return { acc, bp, from, to, open, dr: rows.filter(r => !r.outP && r.side === 'dr').reduce((q, r) => q + r.a, 0), cr: rows.filter(r => !r.outP && r.side === 'cr').reduce((q, r) => q + r.a, 0), close: open + rows.filter(r => !r.outP).reduce((q, r) => q + r.v, 0),
      rows, n: { ok: cnt('ok'), open: cnt('open'), check: cnt('check') }, sum: { ok: sum('ok'), open: rows.filter(r => !r.outP && r.status === 'open').reduce((q, r) => q + (r.left || 0), 0), check: sum('check') }, analyzed: todo.length, total: L.length, reset: badG.size, prev: PREV };
  }
  // Sửa tay: trạng thái và / hoặc ghi chú cho các dòng [{id, side}]; status '' = giữ nguyên trạng thái, chỉ sửa ghi chú; status 'auto' = trả về tự động
  function setLine(keys, status, note, grp) { let n = 0; const MG = 'M' + Date.now().toString(36).toUpperCase();
    for (const k of [].concat(keys || [])) { let r = get(`SELECT * FROM lg_line WHERE id=? AND side=?`, +k.id, k.side);
      if (!r) { const e = get(`SELECT * FROM entries WHERE id=?`, +k.id); if (!e) continue; run(`INSERT INTO lg_line(id, side, acc, bp, status, grp, how, note, manual, left, at) VALUES(?,?,?,?, 'open', '', '', '', 0, 0, datetime('now','localtime'))`, e.id, k.side, k.side === 'dr' ? e.acc_debit : e.acc_credit, (k.side === 'dr' ? e.partner_debit : e.partner_credit) || ''); r = {}; }
      if (status === 'auto') run(`UPDATE lg_line SET manual=0, status='open', grp='', at=NULL WHERE id=? AND side=?`, +k.id, k.side);
      else if (status) run(`UPDATE lg_line SET status=?, manual=1, how=?, grp=? WHERE id=? AND side=?`, status, 'Người dùng đánh dấu', status === 'ok' ? (grp || MG) : '', +k.id, k.side);
      if (note != null) run(`UPDATE lg_line SET note=? WHERE id=? AND side=?`, s(note), +k.id, k.side); n++; }
    return { n }; }
  function runs() { return all(`SELECT * FROM lg_run ORDER BY at DESC LIMIT 500`); }
  // Các dòng cùng nhóm khớp (để người dùng xem / điều chỉnh)
  function group(g) { return all(`SELECT l.id, l.side, l.status, l.grp, l.how, l.note, l.manual, e.account_date d, e.document_no doc, e.description ds, e.acc_debit dr, e.acc_credit cr, e.amount a, CASE WHEN l.side='dr' THEN e.amount ELSE -e.amount END v, CASE WHEN l.side='dr' THEN e.partner_debit ELSE e.partner_credit END bp FROM lg_line l JOIN entries e ON e.id=l.id WHERE l.grp=? ORDER BY e.account_date, l.id`, s(g)); }
  // Rà hạch toán sai: với các dòng chưa khớp, tìm bút toán ngược chiều cùng số tiền trong cửa sổ thời gian nhưng
  //  (a) cùng tài khoản – KHÁC đối tượng (nghi chọn sai đối tượng) hoặc (b) cùng đối tượng – KHÁC tài khoản (nghi hạch toán sai tài khoản)
  function cross(acc, bp, items, win = 5, tol = 0) { const A = (s(acc).replace(/[^0-9]/g, '') || '0'), L = [].concat(items || []).slice(0, 3000); if (!L.length) return {};
    const W = Math.round((+win || 5) * 30.6) * 864e5, T = Math.max(0, +tol || 0), ds = L.map(x => Date.parse(x.d)), d0 = new Date(Math.min(...ds) - W).toISOString().slice(0, 7), d1 = new Date(Math.max(...ds) + W).toISOString().slice(0, 7);
    const amts = [...new Set(L.map(x => Math.round(Math.abs(x.v) * 100) / 100))], out = {};
    for (let i = 0; i < amts.length; i += 400) { const P = amts.slice(i, i + 400);
      const C = all(`SELECT id, account_date d, document_no doc, description ds, acc_debit dr, acc_credit cr, partner_debit pd, partner_credit pc, amount a FROM entries WHERE ym BETWEEN ? AND ? AND (${T ? P.map(() => 'abs(amount-?)<=?').join(' OR ') : `amount IN (${P.map(() => '?').join(',')})`}) LIMIT 50000`, d0, d1, ...(T ? P.flatMap(a => [a, T + 0.0001]) : P));
      for (const x of L) { const a = Math.abs(x.v), t0 = Date.parse(x.d), want = x.v > 0 ? 'cr' : 'dr', key = x.id + '|' + x.side, R = out[key] || (out[key] = []);
        for (const c of C) { if (Math.abs(c.a - a) > T + 0.005 || Math.abs(Date.parse(c.d) - t0) > W || c.id === x.id) continue;
          const cacc = want === 'cr' ? c.cr : c.dr, cbp = (want === 'cr' ? c.pc : c.pd) || '', onAcc = String(cacc || '').startsWith(A);
          if (onAcc && cbp !== (bp || '')) R.push({ ...c, kind: 'bp', acc: cacc, bp: cbp, side: want });
          else if (!onAcc && cbp && cbp === bp && !/^11[123]/.test(cacc || '')) R.push({ ...c, kind: 'acc', acc: cacc, bp: cbp, side: want });
          if (R.length >= 12) break; } } }
    for (const k in out) { out[k].sort((a, b) => Math.abs(Date.parse(a.d) - Date.parse(L.find(x => x.id + '|' + x.side === k).d)) - Math.abs(Date.parse(b.d) - Date.parse(L.find(x => x.id + '|' + x.side === k).d))); if (!out[k].length) delete out[k]; }
    return out; }
  return { partners, report, setLine, runs, group, cross };
}
module.exports = { make };
