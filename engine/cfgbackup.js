'use strict';
// Sao lưu / khôi phục CẤU HÌNH (không kèm dữ liệu hạch toán): bảng settings (bỏ khoá bộ nhớ đệm) + các bảng danh mục / quy tắc.
// Dùng khi chuyển sang máy khác, chia sẻ cấu hình cho người khác, hoặc lưu lại trước khi thử nghiệm.
const TABLES = {
  dept_cat: 'Danh mục phòng ban', dept_map: 'Ánh xạ phòng ban dữ liệu gốc', dept_head: 'Trưởng phòng ban', cost_cat: 'Danh mục khoản mục chi phí',
  tc_dept: 'Quy tắc khoản mục → phòng ban', or_cat: 'Danh mục kết quả hoạt động', kq_map: 'Ánh xạ mẫu KQKD', td_tpl: 'Mẫu báo cáo phòng ban', bank_acc: 'Tài khoản ngân hàng', cf_rule: 'Quy tắc dòng tiền',
};
// khoá settings là bộ nhớ đệm / cờ nội bộ – không sao lưu
const SKIP = /(^|_)(built|cache|tzfix|ver|v\d+)$|^err_sum|^taxacc_df|^cf_same|^fin_built|^qc_|^persist_|^rules_version$|^taxacc_datefirst$/i;
function make(db, all, get) {
  const has = t => !!get(`SELECT 1 x FROM sqlite_master WHERE type='table' AND name=?`, t);
  const cols = t => all(`PRAGMA table_info(${t})`).map(c => c.name);
  function exportCfg() {
    const settings = {}; for (const r of all(`SELECT k, v FROM settings ORDER BY k`)) if (!SKIP.test(r.k)) settings[r.k] = r.v;
    const tables = {}; for (const t of Object.keys(TABLES)) if (has(t)) { const c = cols(t); tables[t] = { cols: c, rows: all(`SELECT * FROM ${t}`).map(r => c.map(k => r[k])) }; }
    return { app: 'AccSoft', kind: 'config', ver: 1, at: new Date().toISOString(), settings, tables };
  }
  const chk = o => { if (!o || o.app !== 'AccSoft' || o.kind !== 'config') throw new Error('File không phải bản sao lưu cấu hình AccSoft'); return o; };
  // so sánh file với cấu hình hiện tại
  function preview(o) { chk(o); const cur = new Map(all(`SELECT k, v FROM settings`).map(r => [r.k, r.v]));
    const settings = Object.entries(o.settings || {}).filter(([k]) => !SKIP.test(k)).map(([k, v]) => ({ k, st: !cur.has(k) ? 'new' : cur.get(k) === v ? 'same' : 'chg', size: String(v || '').length }));
    const tables = Object.entries(o.tables || {}).filter(([t]) => TABLES[t]).map(([t, x]) => { const ok = has(t), n = ok ? (get(`SELECT count(*) n FROM ${t}`) || {}).n || 0 : 0;
      const same = ok && JSON.stringify(all(`SELECT * FROM ${t}`).map(r => x.cols.map(k => r[k]))) === JSON.stringify(x.rows); return { t, n: TABLES[t], cur: n, inc: (x.rows || []).length, ok, st: same ? 'same' : 'chg' }; });
    return { at: o.at, settings, tables };
  }
  // ghi: sel = { settings: [k], tables: [t] } – bảng được chọn thay toàn bộ nội dung
  function restore(o, sel = {}) { chk(o); const S = new Set(sel.settings || []), T = new Set(sel.tables || []); let ns = 0, nt = 0;
    db.exec('BEGIN'); try {
      const up = db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES(?,?)`);
      for (const [k, v] of Object.entries(o.settings || {})) if (S.has(k) && !SKIP.test(k)) { up.run(k, v); ns++; }
      for (const [t, x] of Object.entries(o.tables || {})) { if (!T.has(t) || !TABLES[t] || !has(t)) continue; const c = cols(t), use = x.cols.map((k, i) => [k, i]).filter(([k]) => c.includes(k));
        db.exec(`DELETE FROM ${t}`); const ins = db.prepare(`INSERT INTO ${t}(${use.map(([k]) => k).join(',')}) VALUES(${use.map(() => '?').join(',')})`);
        for (const r of x.rows || []) ins.run(...use.map(([, i]) => r[i] ?? null)); nt++; }
      db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    try { db.exec(`UPDATE data_ver SET v = v + 1`); } catch { }
    return { settings: ns, tables: nt }; }
  return { exportCfg, preview, restore, TABLES };
}
module.exports = { make, TABLES };
