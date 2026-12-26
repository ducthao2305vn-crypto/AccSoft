'use strict';
// Việc tháng này – checklist khoá sổ tháng: mỗi bước có số liệu tự tính từ dữ liệu (gợi ý) + trạng thái người dùng xác nhận.
// Trạng thái lưu settings 'mclose' = { ym: { key: { st: 'done'|'wip'|'na'|'', note, at } } }; bước ẩn: settings 'mclose_off' = [key]
const STEPS = [
  { k: 'data', t: 'Nạp dữ liệu hạch toán tháng', p: 'data', d: 'File hạch toán ERP của tháng đã nạp đủ' },
  { k: 'bank', t: 'Nạp sao kê ngân hàng & đối chiếu tiền', p: 'bank', d: 'Sao kê các tài khoản ngân hàng, đối chiếu với 112' },
  { k: 'errors', t: 'Rà soát lỗi nhập liệu', p: 'errors', d: 'Xử lý / gửi thông báo các lỗi hạch toán của tháng' },
  { k: 'recv', t: 'Đối chiếu phải thu 131 / 1388', p: 'r88', d: 'Số dư theo đối tượng, bút toán sai đối tượng' },
  { k: 'inv88', t: 'Đối chiếu hoá đơn – 138812', p: 'inv88', d: 'Doanh thu theo hoá đơn so với ghi nhận ERP' },
  { k: 'adv', t: 'Tạm ứng 141', p: 'adv', d: 'Khoản tạm ứng còn treo, quá hạn' },
  { k: 'ap', t: 'Đối chiếu phải trả 331', p: 'ap331', d: 'Số dư theo đối tượng × hợp đồng' },
  { k: 'jv', t: 'Trích / huỷ trích chi phí', p: 'jv', d: 'Lập phiếu trích, huỷ trích chi phí của tháng' },
  { k: 'a335', t: 'Rà soát trích trước 335 chưa huỷ', p: 'acr335', d: 'Số dư 335 theo đối tượng × khoản mục, huỷ vượt, đối chiếu TB' },
  { k: 'p242', t: 'Phân bổ chi phí trả trước 242', p: 'p242', d: 'Khoản hết kỳ còn dư, chưa / chậm phân bổ' },
  { k: 'tb', t: 'Kiểm tra Trial balance', p: 'tbal', d: 'Số dư bất thường, tài khoản lưỡng tính' },
  { k: 'taxm', t: 'Tờ khai thuế tháng & bộ kê khai', p: 'taxm', d: 'Thuế lương, WHT, dịch vụ, tạm nộp TNDN' },
  { k: 'cert', t: 'Xác nhận khấu trừ thuế cho đối tác', p: 'taxm', tab: 'cert', d: 'Xuất xác nhận WHT gửi đối tác' },
  { k: 'f353', t: 'Quỹ khen thưởng – phúc lợi', p: 'fund353', d: 'Phân loại chi quỹ của tháng' },
  { k: 'locc', t: 'Chi phí theo vị trí / xe', p: 'locc', d: 'Tháng thiếu chi phí, chi phí không có vị trí' },
  { k: 'fin', t: 'Báo cáo tài chính', p: 'fin', d: 'B01, B02, B03 của tháng' },
  { k: 'boss', t: 'Báo cáo cấp trên', p: 'gstc', d: 'Giám sát tài chính, kế hoạch năm, đầu tư ra nước ngoài' },
];
function make(db, all, get, D = {}) {
  const sget = (k, d) => { const r = get(`SELECT v FROM settings WHERE k=?`, k); try { return r && r.v ? JSON.parse(r.v) : d; } catch { return d; } };
  const sset = (k, v) => db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES(?,?)`).run(k, JSON.stringify(v));
  const one = (sql, ...a) => { try { return get(sql, ...a) || {}; } catch { return {}; } };
  const Z = 0.005;
  const fm = v => (Math.round((+v || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // số liệu tự tính: auto = 'done' | 'todo' | '' (không tự kết luận), m = mô tả ngắn
  function metrics(ym) {
    const M = {}, n = one(`SELECT count(*) n, max(account_date) d FROM entries WHERE ym=?`, ym);
    const imp = one(`SELECT max(i.imported_at) at FROM imports i WHERE EXISTS (SELECT 1 FROM entries e WHERE e.import_id=i.id AND e.ym=?)`, ym);
    M.data = n.n ? { auto: 'done', m: `${n.n.toLocaleString('en-US')} dòng · đến ngày ${String(n.d || '').slice(0, 10)}${imp.at ? ' · nạp lúc ' + imp.at : ''}` } : { auto: 'todo', m: 'Chưa có dữ liệu tháng này' };
    const bk = one(`SELECT count(*) n, count(DISTINCT acc) a FROM bank_tx WHERE substr(d,1,7)=?`, ym);
    M.bank = bk.n ? { auto: '', m: `${bk.n.toLocaleString('en-US')} giao dịch sao kê · ${bk.a} tài khoản` } : { auto: 'todo', m: 'Chưa nạp sao kê tháng này' };
    try { const t = (D.todo ? D.todo(ym) : []), o = t.reduce((s, x) => s + x.n, 0), h = t.reduce((s, x) => s + (x.high || 0), 0);
      M.errors = n.n ? (o ? { auto: 'todo', m: `${o.toLocaleString('en-US')} lỗi chưa xử lý${h ? ` (${h} mức cao)` : ''} · ${t.length} người nhập` } : { auto: 'done', m: 'Không còn lỗi chưa xử lý' }) : { auto: '', m: '' }; } catch { M.errors = { auto: '', m: '' }; }
    const np = (pfx) => one(`SELECT count(*) n FROM entries WHERE ym=? AND ((${pfx.map(p => `acc_debit LIKE '${p}%'`).join(' OR ')}) AND ifnull(partner_debit,'')='' OR (${pfx.map(p => `acc_credit LIKE '${p}%'`).join(' OR ')}) AND ifnull(partner_credit,'')='')`, ym).n || 0;
    const mv = (pfx) => { const r = one(`SELECT sum(CASE WHEN ${pfx.map(p => `acc_debit LIKE '${p}%'`).join(' OR ')} THEN amount ELSE 0 END) dr, sum(CASE WHEN ${pfx.map(p => `acc_credit LIKE '${p}%'`).join(' OR ')} THEN amount ELSE 0 END) cr, count(*) n FROM entries WHERE ym=? AND (${pfx.map(p => `acc_debit LIKE '${p}%' OR acc_credit LIKE '${p}%'`).join(' OR ')})`, ym); return r; };
    const desc = (pfx) => { const r = mv(pfx), x = np(pfx); return { auto: r.n ? '' : 'na', m: r.n ? `${r.n.toLocaleString('en-US')} bút toán · Nợ ${fm(r.dr)} · Có ${fm(r.cr)}${x ? ` · ⚠ ${x} dòng thiếu đối tượng` : ''}` : 'Không phát sinh trong tháng', warn: x }; };
    M.recv = desc(['131', '1388']); M.inv88 = desc(['138812']); M.adv = desc(['141']); M.ap = desc(['331']); M.p242 = desc(['242']); M.f353 = desc(['353']);
    try { const L = D.jvList ? D.jvList() : [], k = L.filter(j => String(j.date || '').slice(0, 7) === ym || String(j.period || '').includes(ym)); M.jv = { auto: '', m: k.length ? `${k.length} phiếu có ngày trong tháng` : 'Chưa có phiếu trích / huỷ trích của tháng' }; } catch { M.jv = { auto: '', m: '' }; }
    try { if (D.a35) { const e = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).toISOString().slice(0, 10), R = D.a35(e), old = R.lines.filter(x => x.age > 60);
      M.a335 = { auto: R.partners.length ? '' : 'na', m: R.partners.length ? `Còn ${R.lines.length} bút toán chưa huỷ · ${fm(R.open)}${old.length ? ` · ⚠ ${old.length} bút toán > 60 ngày` : ''}${R.over > Z ? ` · ⚠ huỷ vượt ${fm(R.over)}` : ''}${Math.abs(R.diff) > Z ? ' · ⚠ lệch TB' : ''}` : 'Không có số dư 335', warn: old.length + (R.over > Z ? 1 : 0) }; } } catch { M.a335 = { auto: '', m: '' }; }
    const tx = mv(['333']); M.taxm = { auto: '', m: (tx.n ? `Thuế phát sinh (Có 333) ${fm(tx.cr)}` : 'Không phát sinh thuế') + ((sget('taxm_pk', {})[ym]) ? ' · bộ kê khai đã có chỉnh sửa lưu' : '') };
    const w = one(`SELECT count(*) n, sum(amount) a FROM entries WHERE ym=? AND (acc_credit LIKE '333521%' OR acc_credit LIKE '333522%' OR acc_credit LIKE '33381%')`, ym);
    M.cert = { auto: w.n ? '' : 'na', m: w.n ? `${w.n} dòng WHT · ${fm(w.a)}` : 'Không có thuế nhà thầu trong tháng' };
    const lc = one(`SELECT count(*) n FROM entries WHERE ym=? AND ifnull(trim(location),'')='' AND (type_of_cost LIKE 'E17.1.7.2.%' OR type_of_cost LIKE 'E17.1.7.1.5%' OR type_of_cost LIKE 'E17.1.7.1.6%') AND (acc_debit LIKE '6%' OR acc_debit LIKE '8%')`, ym);
    M.locc = { auto: '', m: lc.n ? `⚠ ${lc.n} dòng thuê trạm / điện trạm chưa có mã vị trí` : 'Thuê trạm / điện trạm đều có mã vị trí', warn: lc.n };
    M.tb = { auto: '', m: '' }; M.fin = { auto: '', m: '' }; M.boss = { auto: '', m: '' };
    return M;
  }
  function status(ym) {
    if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) return { ym, steps: [] };
    const S = sget('mclose', {})[ym] || {}, off = new Set(sget('mclose_off', [])), M = metrics(ym);
    const steps = STEPS.map(s => { const u = S[s.k] || {}, m = M[s.k] || {}; return { ...s, st: u.st || '', note: u.note || '', at: u.at || '', auto: m.auto || '', m: m.m || '', warn: m.warn || 0, off: off.has(s.k), eff: u.st || m.auto || 'todo' }; });
    const on = steps.filter(s => !s.off);
    return { ym, steps, n: on.length, done: on.filter(s => s.eff === 'done' || s.eff === 'na').length, wip: on.filter(s => s.eff === 'wip').length };
  }
  // ghi trạng thái: items = [{k, st, note}], off = [key] (tuỳ chọn)
  function set(ym, items, off) {
    if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) throw new Error('Kỳ không hợp lệ');
    const A = sget('mclose', {}), S = A[ym] || (A[ym] = {}), now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    for (const x of [].concat(items || [])) { if (!STEPS.some(s => s.k === x.k)) continue; const o = S[x.k] || {};
      if (!x.st && !x.note) { delete S[x.k]; continue; } if (o.st !== x.st || o.note !== x.note) S[x.k] = { st: x.st || '', note: x.note || '', at: now }; }
    if (!Object.keys(S).length) delete A[ym]; sset('mclose', A);
    if (Array.isArray(off)) sset('mclose_off', off.filter(k => STEPS.some(s => s.k === k)));
    return status(ym);
  }
  // tổng quan nhiều tháng (để chọn tháng còn tồn)
  function summary() { const ms = all(`SELECT DISTINCT ym FROM entries WHERE ym IS NOT NULL ORDER BY ym DESC LIMIT 24`).map(r => r.ym), A = sget('mclose', {}), off = new Set(sget('mclose_off', []));
    const on = STEPS.filter(s => !off.has(s.k)); return ms.map(ym => { const S = A[ym] || {}; return { ym, done: on.filter(s => S[s.k] && (S[s.k].st === 'done' || S[s.k].st === 'na')).length, n: on.length }; }); }
  return { status, set, summary, STEPS };
}
module.exports = { make, STEPS };
