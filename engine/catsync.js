'use strict';
// Tự nhận diện danh mục mới sau mỗi lần nạp dữ liệu: đối tượng công nợ, nhân viên, phòng ban, khoản mục chi phí.
//   Chắc chắn → tự thêm / tự ghép:
//     · Khoản mục chi phí (Type of cost "E17.1.10.4.3.3_Tên…") chưa có trong danh mục → thêm (mã + tên).
//     · Phòng ban (Department Sub / Department) chưa ánh xạ: trùng tên / mã / mô tả phòng ban danh mục → ánh xạ; không trùng → thêm phòng ban mới (mã = tên trên dữ liệu), ánh xạ.
//     · Đối tượng là nhân viên (mã có EMP, vd VTL_HOEMP000375_…, VTL_EMP_143_…) → Danh mục đối tượng nhóm NV; ghép nhân viên trùng họ tên;
//       chưa có nhân viên → tạo NHÂN VIÊN TẠM (mã TMP_…, tên, phòng ban hay dùng nhất) và ghép – khi nạp danh sách nhân viên có người trùng tên, tự chuyển sang mã thật, xoá bản tạm.
//     · Đối tượng có tên ngân hàng → nhóm NH.
//   Không chắc → danh sách chờ xác nhận (đối tượng khác chưa phân loại).
const s = v => String(v ?? '').trim();
const nz = v => s(v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
const isEmp = bp => /(^|_)[A-Z]*EMP[_\-]?\d+/i.test(s(bp));
const empCode = bp => { const m = s(bp).match(/^(?:[A-Z]{2,5}_)?([A-Z]*EMP[_\-]?\d+)/i); return m ? m[1].toUpperCase().replace(/-/g, '_') : ''; };
const empName = bp => { const m = s(bp).match(/^(?:[A-Z]{2,5}_)?[A-Z]*EMP[_\-]?\d+[_\-\s]+(.+)$/i); return m ? s(m[1]) : s(bp); };
const BANK = /(^|[^a-z])(bank|banco|bnctl|bnu|mandiri|anz|caixa|bri|bni)([^a-z]|$)/i; // '_' là ký tự chữ với \b → dùng biên tự định nghĩa
const today = () => new Date().toISOString().slice(0, 10).split('-').reverse().join('/');

function make(db, all, get, PC, ST, DM) {
  const run = (q, ...a) => db.prepare(q).run(...a);
  const tx = fn => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const getJ = (k, d) => { const r = get(`SELECT v FROM settings WHERE k=?`, k); try { return r && r.v ? JSON.parse(r.v) : d; } catch { return d; } };
  const putJ = (k, v) => run(`INSERT OR REPLACE INTO settings(k, v) VALUES(?, ?)`, k, JSON.stringify(v));
  const cfg = () => ({ auto: true, newDept: true, tmpStaff: true, ...getJ('catsync_cfg', {}) });
  const setCfg = o => { const c = { ...cfg() }; for (const k of ['auto', 'newDept', 'tmpStaff']) if (o && o[k] != null) c[k] = !!o[k]; putJ('catsync_cfg', c); return c; };

  // nhân viên tạm → nhân viên thật trùng họ tên (sau khi nạp danh sách nhân viên)
  function reconcileTmp() { const L = all(`SELECT code, name FROM staff`), real = new Map(); for (const r of L) if (!/^TMP_/i.test(r.code)) { const k = nz(r.name); real.set(k, real.has(k) ? null : r.code); }
    let n = 0; const moved = [];
    tx(() => { for (const t of L.filter(r => /^TMP_/i.test(r.code))) { const c = real.get(nz(t.name)); if (!c) continue;
      run(`UPDATE staff_bp SET code=?, auto=1, updated_at=datetime('now','localtime') WHERE code=?`, c, t.code); run(`DELETE FROM staff WHERE code=?`, t.code); n++; moved.push({ from: t.code, to: c, name: t.name }); } });
    return { n, moved }; }
  // quét: những gì mới / chưa có trong danh mục (không ghi)
  function scan() {
    const C = cfg();
    const cost = DM.costUnmatched();
    const deptCat = all(`SELECT * FROM dept_cat`), idx = new Map(); for (const d of deptCat) for (const k of [d.name, d.code, d.descr]) if (s(k)) idx.set(nz(k), d.code);
    const depts = DM.deptSources().filter(x => !x.code).map(x => ({ src: x.src, n: x.n, sub: x.sub, to: idx.get(nz(x.src)) || '' }));
    const unm = PC.unmatched(5000), parts = unm.map(x => ({ p: x.code_name, n: x.n, d: x.last })).filter(x => x.p);
    const pEmp = parts.filter(x => isEmp(x.p)), pBank = parts.filter(x => !isEmp(x.p) && BANK.test(x.p)), pOther = parts.filter(x => !isEmp(x.p) && !BANK.test(x.p));
    const sp = ST.partners({}).rows.filter(x => !x.code); // đối tượng nhân viên chưa ghép
    return { cfg: C, cost, depts, pEmp, pBank, pOther, staff: sp.map(x => ({ bp: x.bp, name: x.name, n: x.n, last: x.last, sug: x.sug, sugName: x.sugName, how: x.sugHow })) };
  }
  // áp dụng: tự thêm / tự ghép các mục chắc chắn
  function apply(o = {}) {
    const C = { ...cfg(), ...o }, S = scan(), note = `Tự thêm từ dữ liệu hạch toán ${today()} (AccSoft)`, out = { at: new Date().toISOString().slice(0, 16).replace('T', ' '), src: s(o.src) };
    out.reconcile = reconcileTmp();
    // khoản mục chi phí
    out.cost = tx(() => { let n = 0; for (const c of S.cost) { if (!c.code) continue; run(`INSERT OR IGNORE INTO cost_cat(code, name, active, note, updated_at) VALUES(?,?,?,?,datetime('now','localtime'))`, c.code, c.name || c.t, 'Y', note); n++; } return { n, list: S.cost.slice(0, 50).map(c => c.code + ' ' + (c.name || '')) }; });
    // phòng ban: ánh xạ theo tên trùng; còn lại thêm phòng ban mới
    out.dept = tx(() => { let mapped = 0, created = 0; const list = [];
      for (const d of S.depts) { if (d.to) { run(`INSERT OR REPLACE INTO dept_map(src, code) VALUES(?,?)`, d.src, d.to); mapped++; list.push(`${d.src} → ${d.to}`); continue; }
        if (!C.newDept) continue; const code = s(d.src).slice(0, 60);
        run(`INSERT OR IGNORE INTO dept_cat(code, name, descr, note, updated_at) VALUES(?,?,?,?,datetime('now','localtime'))`, code, d.src, '', note); run(`INSERT OR REPLACE INTO dept_map(src, code) VALUES(?,?)`, d.src, code); created++; list.push(`${d.src} (mới)`); }
      return { mapped, created, list: list.slice(0, 50) }; });
    // đối tượng: nhân viên → NV, ngân hàng → NH
    out.partner = tx(() => { let emp = 0, bank = 0;
      for (const x of S.pEmp) { PC.upsert({ code_name: x.p, code: s(x.p).split('_').slice(0, -1).join('_') || x.p, name: empName(x.p), kind: 'NV', note }); emp++; }
      for (const x of S.pBank) { PC.upsert({ code_name: x.p, code: s(x.p).split('_').slice(0, -1).join('_') || x.p, name: s(x.p).split('_').slice(-1)[0], kind: 'NH', note }); bank++; }
      return { emp, bank, pending: S.pOther.length, pendingList: S.pOther.slice(0, 200) }; });
    // nhân viên: ghép theo họ tên; chưa có → nhân viên tạm
    const am = ST.autoMatch(); out.staff = { matched: am.n || 0, created: 0, list: [] };
    if (C.tmpStaff) tx(() => { for (const x of ST.partners({}).rows.filter(r => !r.code && isEmp(r.bp))) {
      const code = 'TMP_' + (empCode(x.bp) || s(x.bp).replace(/[^\w]+/g, '_').slice(0, 30)), dept = (get(`SELECT department_sub d, count(*) n FROM entries WHERE (partner_debit=? OR partner_credit=?) AND ifnull(department_sub,'')<>'' GROUP BY 1 ORDER BY 2 DESC LIMIT 1`, x.bp, x.bp) || {}).d || '';
      if (!get(`SELECT 1 x FROM staff WHERE code=?`, code)) run(`INSERT INTO staff(code, name, dept, status, note, updated_at) VALUES(?,?,?,?,?,datetime('now','localtime'))`, code, empName(x.bp) || x.name, dept, 'active', `Nhân viên tạm – ${note}; nạp danh sách nhân viên có người trùng họ tên sẽ tự chuyển sang mã thật`);
      run(`INSERT OR REPLACE INTO staff_bp(bp, code, auto, updated_at) VALUES(?,?,1,datetime('now','localtime'))`, x.bp, code); out.staff.created++; out.staff.list.push(`${x.bp} → ${code}`); } });
    out.total = out.cost.n + out.dept.mapped + out.dept.created + out.partner.emp + out.partner.bank + out.staff.matched + out.staff.created + out.reconcile.n;
    putJ('catsync_last', out); return out;
  }
  const last = () => getJ('catsync_last', null);
  const tmpStaff = () => all(`SELECT s.code, s.name, s.dept, (SELECT group_concat(bp, '; ') FROM staff_bp b WHERE b.code=s.code) bps FROM staff s WHERE s.code LIKE 'TMP_%' ORDER BY s.name`);
  return { scan, apply, last, cfg, setCfg, reconcileTmp, tmpStaff };
}
module.exports = { make, isEmp, empCode, empName };
