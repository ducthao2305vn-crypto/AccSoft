'use strict';
// Truy vấn đọc cho giao diện – mọi phép tổng hợp chạy bằng SQL, giao diện chỉ nhận kết quả đã gọn
const { COLS, rowFromDb } = require('./db');
const { meta, ST, RULES_VERSION, GROUP, CFG, CFG_DEFAULT, setConfig } = require('./rules');
const deep = require('./deep');
const RULES_OF = g => Object.keys(GROUP).filter(k => GROUP[k] === g).map(k => `'${k}'`).join(',');

const INC = `e.ym IN (SELECT ym FROM months WHERE included=1)`;
const STATUS = `coalesce(er.st,'open')`; // trạng thái ghi sẵn trong errors.st (đồng bộ khi đổi trạng thái)
const SEVN = `CASE er.sev WHEN 'H' THEN 0 WHEN 'M' THEN 1 ELSE 2 END`;
const like = (col, pres) => '(' + pres.map(p => `${col} LIKE '${p}%'`).join(' OR ') + ')';
// Dạng khoảng (dùng được chỉ mục): '131' → col >= '131' AND col < '132'
const nextStr = p => p.slice(0, -1) + String.fromCharCode(p.charCodeAt(p.length - 1) + 1);
// Lấy các dòng có TK thuộc danh sách ở phía Nợ hoặc phía Có: 2 truy vấn riêng, mỗi truy vấn dùng chỉ mục của cột mình → trả về [dòng, phía]
function sidePairs(all, sel, pres, where, args) {
  const a = all(`SELECT ${sel}, e.id _id FROM entries e WHERE ${where} AND ${rng('e.acc_debit', pres)}`, ...args).map(r => [r, 'dr']);
  const b = all(`SELECT ${sel}, e.id _id FROM entries e WHERE ${where} AND ${rng('e.acc_credit', pres)}`, ...args).map(r => [r, 'cr']);
  return a.concat(b).sort((x, y) => (x[0].date < y[0].date ? -1 : x[0].date > y[0].date ? 1 : x[0]._id - y[0]._id));
}
const rng = (col, pres) => '(' + pres.map(p => `(${col} >= '${p}' AND ${col} < '${nextStr(p)}')`).join(' OR ') + ')';

function make(db) {
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const get = (sql, ...a) => db.prepare(sql).get(...a);

  /* ---------- Kỳ rà soát lỗi: chỉ phân tích lỗi trong khoảng tháng này; dữ liệu ngoài kỳ vẫn dùng cho phân tích ---------- */
  const okYm = v => (/^\d{4}-\d{2}$/.test(v || '') ? v : '');
  function reviewPeriod() { return { from: okYm(getSetting('review_from')), to: okYm(getSetting('review_to')) }; }
  function setReviewPeriod(from, to) { setSetting('review_from', okYm(from)); setSetting('review_to', okYm(to)); return reviewPeriod(); }
  function RV(t = 'e') { const { from, to } = reviewPeriod(); return (from ? ` AND ${t}.ym>='${from}'` : '') + (to ? ` AND ${t}.ym<='${to}'` : ''); }
  // Lọc lỗi trực tiếp trên bảng errors (cột ym/u/dept/doc/st ghi sẵn) – không nối entries trừ khi cần
  const EINC = `er.ym IN (SELECT ym FROM months WHERE included=1)`;
  // Bảng đếm lỗi tổng hợp err_sum / err_ent (db.rebuildErrSum) – dùng cho mọi con số tổng, không quét bảng errors
  const SINC = `s.ym IN (SELECT ym FROM months WHERE included=1)`, SW = () => `WHERE ${SINC}${RV('s')}`;
  const SUMMABLE = ['rule', 'group', 'dom', 'sev', 'minSev', 'user', 'month', 'dept', 'status', 'statusIn'];
  function sumWhere(f) { // điều kiện tương đương where() nhưng trên err_sum; null nếu bộ lọc cần dữ liệu chi tiết
    if (Object.keys(f).some(k => f[k] != null && f[k] !== '' && !SUMMABLE.includes(k))) return null;
    const w = [SINC + RV('s')], a = [];
    if (f.rule) { w.push('s.rule=?'); a.push(f.rule); }
    if (f.group === 'staff' || f.group === 'audit') w.push(`s.rule IN (${RULES_OF(f.group)})`);
    if (f.dom) { w.push('s.dom=?'); a.push(f.dom); }
    if (f.sev) { w.push('s.sev=?'); a.push(f.sev); }
    if (f.minSev) w.push({ H: `s.sev='H'`, M: `s.sev IN ('H','M')`, L: '1' }[f.minSev] || '1');
    if (f.user) { w.push('s.u=?'); a.push(f.user); }
    if (f.month) { w.push('s.ym=?'); a.push(f.month); }
    if (f.dept) { w.push('s.dept=?'); a.push(f.dept); }
    if (f.status) { w.push('s.st=?'); a.push(f.status); }
    if (f.statusIn) { w.push(`s.st IN (${f.statusIn.map(() => '?').join(',')})`); a.push(...f.statusIn); }
    return { sql: 'WHERE ' + w.join(' AND '), args: a };
  }

  /* ---------- Lỗi nhập liệu ---------- */
  function where(f = {}) {
    const w = [EINC + RV('er')], a = [];
    if (f.rule) { w.push('er.rule=?'); a.push(f.rule); }
    if (f.group === 'staff' || f.group === 'audit') w.push(`er.rule IN (${RULES_OF(f.group)})`);
    if (f.dom) { w.push('er.dom=?'); a.push(f.dom); }
    if (f.sev) { w.push('er.sev=?'); a.push(f.sev); }
    if (f.minSev) w.push({ H: `er.sev='H'`, M: `er.sev IN ('H','M')`, L: '1' }[f.minSev] || '1');
    if (f.user) { w.push('er.u=?'); a.push(f.user); }
    if (f.month) { w.push('er.ym=?'); a.push(f.month); }
    if (f.dept) { w.push('er.dept=?'); a.push(f.dept); }
    if (f.acc) { w.push('(e.acc_debit LIKE ? OR e.acc_credit LIKE ?)'); a.push(f.acc + '%', f.acc + '%'); }
    if (f.tcost) { if (f.tcost === '__none') w.push(`ifnull(e.type_of_cost,'')=''`); else { w.push('e.type_of_cost LIKE ?'); a.push('%' + f.tcost + '%'); } }
    if (f.trev) { w.push('e.type_of_revenue=?'); a.push(f.trev); }
    if (f.min != null && f.min !== '') { w.push('abs(e.amount)>=?'); a.push(+f.min); }
    if (f.max != null && f.max !== '') { w.push('abs(e.amount)<=?'); a.push(+f.max); }
    if (f.status) { w.push(`${STATUS}=?`); a.push(f.status); }
    if (f.statusIn) { w.push(`${STATUS} IN (${f.statusIn.map(() => '?').join(',')})`); a.push(...f.statusIn); }
    if (f.text) {
      // một ô tìm: chứng từ, diễn giải, đối tượng, nội dung lỗi, ghi chú, người nhập, phòng ban, tên loại lỗi (textRules do giao diện khớp sẵn)
      const TR = Array.isArray(f.textRules) ? f.textRules.filter(x => typeof x === 'string').slice(0, 200) : [];
      w.push(`(e.document_no LIKE ? OR e.description LIKE ? OR e.partner_debit LIKE ? OR e.partner_credit LIKE ? OR er.msg LIKE ? OR rv.note LIKE ? OR er.u LIKE ? OR er.dept LIKE ?${TR.length ? ` OR er.rule IN (${TR.map(() => '?').join(',')})` : ''})`);
      a.push(...Array(8).fill('%' + f.text + '%'), ...TR);
    }
    const needE = !!(f.tcost || f.trev || f.acc || (f.min != null && f.min !== '') || (f.max != null && f.max !== '') || f.text);
    return { sql: 'WHERE ' + w.join(' AND '), args: a, from: needE ? FROM : 'FROM errors er' + (f.text ? ' LEFT JOIN reviews rv ON rv.err_key=er.err_key' : '') };
  }
  const FROM = `FROM errors er JOIN entries e ON e.id=er.entry_id LEFT JOIN reviews rv ON rv.err_key=er.err_key`;
  const ERR_COLS = `er.id eid, er.rule k, er.sev, er.msg, er.err_key key, e.id rid, e.account_date date, e.document_no doc, e.line_no line,
    e.acc_debit dr, e.acc_credit cr, e.acc_debit_name drName, e.acc_credit_name crName, e.amount amt, e.description "desc", e.type_of_cost tcost, e.cashflow cf,
    e.created_by user, e.department dept, e.ym, ${STATUS} status, rv.note, rv.updated_at at`;
  const SORTS = { sev: SEVN, date: 'e.account_date', amt: 'abs(e.amount)', doc: 'e.document_no', rule: 'er.rule', user: 'e.created_by', st: STATUS };

  function errors(f = {}, sort = { k: 'sev', d: 1 }, offset = 0, limit = 200) {
    const { sql, args, from } = where(f), sw = sumWhere(f);
    const total = sw ? (get(`SELECT sum(n) n FROM err_sum s ${sw.sql}`, ...sw.args).n || 0) : get(`SELECT count(*) n ${from} ${sql}`, ...args).n;
    const k = SORTS[sort.k] ? sort.k : 'sev', dir = sort.d < 0 ? 'DESC' : 'ASC';
    if (['sev', 'rule', 'user', 'st', 'doc'].includes(k)) { // sắp xếp được trên chính bảng errors: lấy trang id trước rồi mới nối entries
      const lite = { sev: SEVN, rule: 'er.rule', user: 'er.u', st: STATUS, doc: 'er.doc' }[k];
      const ids = all(`SELECT er.id ${from} ${sql} ORDER BY ${lite} ${dir}, ${SEVN}, er.id LIMIT ? OFFSET ?`, ...args, limit, offset).map(r => r.id);
      if (!ids.length) return { total, rows: [] };
      const by = new Map(all(`SELECT ${ERR_COLS} ${FROM} WHERE er.id IN (${ids.join(',')})`).map(r => [r.eid, r]));
      return { total, rows: ids.map(i => by.get(i)).filter(Boolean) };
    }
    const rows = all(`SELECT ${ERR_COLS} ${FROM} ${sql} ORDER BY ${SORTS[k]} ${dir}, ${SEVN}, er.id LIMIT ? OFFSET ?`, ...args, limit, offset);
    return { total, rows };
  }
  function errorGroups(f = {}, offset = 0, limit = 200) {
    // Bộ lọc theo người nhập / tháng / bộ phận / trạng thái / nhóm lỗi → đọc bảng gom sẵn err_doc (nhanh); lọc khác → gom trực tiếp
    const DOCF = ['user', 'month', 'dept', 'status', 'statusIn', 'group', 'dom'];
    if (!Object.keys(f).some(k => f[k] != null && f[k] !== '' && !DOCF.includes(k))) {
      const w = [`d.ym IN (SELECT ym FROM months WHERE included=1)${RV('d')}`], a = [];
      if (f.user) { w.push('d.u=?'); a.push(f.user); }
      if (f.month) { w.push('d.ym=?'); a.push(f.month); }
      if (f.dept) { w.push('d.dept=?'); a.push(f.dept); }
      if (f.status) { w.push('d.st=?'); a.push(f.status); }
      if (f.statusIn) { w.push(`d.st IN (${f.statusIn.map(() => '?').join(',')})`); a.push(...f.statusIn); }
      if (f.group === 'staff' || f.group === 'audit') { w.push('d.g=?'); a.push(f.group); }
      if (f.dom) { w.push('d.dom=?'); a.push(f.dom); }
      const W = 'WHERE ' + w.join(' AND ');
      const total = get(`SELECT count(DISTINCT d.doc) n FROM err_doc d ${W}`, ...a).n;
      const rows = all(`SELECT nullif(d.doc,'') doc, sum(d.n) n, sum(d.high) high, sum(CASE WHEN d.st IN ('open','doing') THEN d.n ELSE 0 END) open,
          group_concat(d.rules) rules, min(nullif(d.u,'')) user, min(d.eid) eid FROM err_doc d ${W} GROUP BY d.doc ORDER BY high DESC, n DESC LIMIT ? OFFSET ?`, ...a, limit, offset);
      for (const r of rows) r.rules = [...new Set(String(r.rules || '').split(','))].join(',');
      if (rows.length) { const ph = rows.map(() => '?').join(','), d = new Map(all(`SELECT document_no k, min(account_date) d FROM entries WHERE document_no IN (${ph}) GROUP BY 1`, ...rows.map(r => r.doc)).map(r => [r.k, r.d]));
        for (const r of rows) r.date = d.get(r.doc) || null; }
      return { total, rows };
    }
    const { sql, args, from } = where(f);
    const total = get(`SELECT count(DISTINCT er.doc) n ${from} ${sql}`, ...args).n;
    const rows = all(`SELECT er.doc doc, count(*) n, sum(er.sev='H') high,
        sum(${STATUS} IN ('open','doing')) open, group_concat(DISTINCT er.rule) rules, min(er.u) user, min(er.id) eid
      ${from} ${sql} GROUP BY er.doc ORDER BY high DESC, n DESC LIMIT ? OFFSET ?`, ...args, limit, offset);
    if (rows.length) { const ph = rows.map(() => '?').join(','), d = new Map(all(`SELECT document_no k, min(account_date) d FROM entries WHERE document_no IN (${ph}) GROUP BY 1`, ...rows.map(r => r.doc)).map(r => [r.k, r.d]));
      for (const r of rows) r.date = d.get(r.doc) || null; }
    return { total, rows };
  }
  let _tc = null; const tcostList = () => _tc || (_tc = all(`SELECT DISTINCT type_of_cost t FROM entries WHERE ifnull(type_of_cost,'')<>'' ORDER BY 1 LIMIT 3000`).map(r => r.t));
  // khoản mục chi phí có trong các cảnh báo đang lọc (không lọc theo chính khoản mục) kèm số lượng
  function tcostFacet(f = {}) { const g = { ...f }; delete g.tcost; if (!g.rule && !g.acc && !g.text && !g.user && !g.dept && !g.month) return tcostList().map(t => ({ t, n: null }));
    const { sql, args } = where(g); return all(`SELECT ifnull(e.type_of_cost,'') t, count(*) n ${FROM} ${sql} GROUP BY 1 ORDER BY n DESC LIMIT 500`, ...args); }
  function errorFacets(f = {}) {
    const base = `FROM err_sum s ${SW()}`;
    // số lỗi theo loại: theo đúng trạng thái / tháng / người nhập / bộ phận / mức đang lọc (không lọc theo chính loại lỗi)
    // lọc liên hoàn: mỗi danh sách chỉ gồm giá trị còn cảnh báo theo các bộ lọc khác đang chọn (không tự lọc theo chính nó)
    const COLF = { dom: 's.dom', status: 's.st', month: 's.ym', user: 's.u', dept: 's.dept', sev: 's.sev', rule: 's.rule' };
    const wf = excl => { const w = [], a = []; for (const k in COLF) if (k !== excl && f[k]) { w.push(COLF[k] + '=?'); a.push(f[k]); } return [base + (w.length ? ' AND ' + w.join(' AND ') : ''), a]; };
    const [rb, fa] = wf('rule'), [ub, ua] = wf('user'), [mb, ma] = wf('month'), [db_, da] = wf('dept');
    const sc = { open: 0, doing: 0, fixed: 0, ignore: 0 };
    for (const r of all(`SELECT s.st s, sum(s.n) n ${base}${f.dom ? ' AND s.dom=?' : ''} GROUP BY 1`, ...(f.dom ? [f.dom] : []))) sc[r.s] = r.n;
    const [ob, oa] = wf('dom'), doms = {}; for (const r of all(`SELECT s.dom d, sum(s.n) n ${ob} GROUP BY 1`, ...oa)) doms[r.d] = r.n; /* số cảnh báo theo lĩnh vực (thẻ) */
    const P = reviewPeriod();
    const gone = all(`SELECT rv.err_key key, rv.rule, rv.document_no doc, rv.status, rv.note, rv.updated_at at, rv.snapshot FROM reviews rv
      WHERE NOT EXISTS (SELECT 1 FROM errors x WHERE x.err_key=rv.err_key)`).filter(r => {
      try { const m = JSON.parse(r.snapshot).m; return (!P.from || m >= P.from) && (!P.to || m <= P.to) && get('SELECT included FROM months WHERE ym=?', m)?.included === 1; } catch (e) { return false; }
    });
    return {
      status: sc, gone, doms,
      rules: all(`SELECT s.rule k, sum(s.n) n ${rb} GROUP BY 1 HAVING sum(s.n)>0 ORDER BY n DESC`, ...fa),
      users: all(`SELECT s.u u ${ub} AND s.u<>'' GROUP BY 1 HAVING sum(s.n)>0 ORDER BY 1`, ...ua).map(r => r.u),
      months: all(`SELECT s.ym m ${mb} GROUP BY 1 HAVING sum(s.n)>0 ORDER BY 1`, ...ma).map(r => r.m),
      depts: all(`SELECT s.dept d ${db_} AND s.dept<>'' GROUP BY 1 HAVING sum(s.n)>0 ORDER BY 1`, ...da).map(r => r.d),
    };
  }
  // Khoản mục làm gốc: khoản mục chi phí (TK Nợ 6/8) hoặc loại doanh thu (TK Có 5/7) × tài khoản – TK chủ đạo, TK ít dùng (cùng ngưỡng quy tắc TCOST_ACC_ODD / TREV_ACC_ODD)
  function itemAcc(kind = 'cost') {
    const rev = kind === 'rev', P = reviewPeriod(), W = `ym IN (SELECT ym FROM months WHERE included=1)${P.from ? ` AND ym>='${P.from}'` : ''}${P.to ? ` AND ym<='${P.to}'` : ''}`;
    const rows = all(rev ? `SELECT trev t, acc, max(acc_name) name, sum(n) n, sum(amount) a FROM agg WHERE side='cr' AND (acc LIKE '511%' OR acc LIKE '512%' OR acc LIKE '515%' OR acc LIKE '711%') AND ifnull(trev,'')<>'' AND ${W} GROUP BY 1,2`
      : `SELECT tcost t, acc, max(acc_name) name, sum(n) n, sum(amount) a FROM agg WHERE side='dr' AND (acc LIKE '6%' OR acc LIKE '8%') AND ifnull(tcost,'')<>'' AND ${W} GROUP BY 1,2`);
    const M = new Map(); for (const r of rows) { const g = M.get(r.t) || M.set(r.t, { t: r.t, n: 0, a: 0, accs: [] }).get(r.t); g.n += r.n; g.a += r.a; g.accs.push({ acc: r.acc, name: r.name, n: r.n, a: r.a }); }
    const items = [...M.values()].map(g => { g.accs.sort((x, y) => y.n - x.n); const top = g.accs[0], sh = g.n ? top.n / g.n : 1;
      for (const x of g.accs) { x.sh = g.n ? x.n / g.n : 0; x.odd = g.n >= 10 && sh >= 0.8 && x !== top && x.sh <= 0.05; }
      return { ...g, top: top.acc, topSh: sh, mixed: g.accs.length > 1 && sh < 0.8, nOdd: g.accs.filter(x => x.odd).reduce((s, x) => s + x.n, 0) }; });
    const noItem = get(rev ? `SELECT sum(n) n, sum(amount) a FROM agg WHERE side='cr' AND (acc LIKE '511%' OR acc LIKE '512%' OR acc LIKE '515%' OR acc LIKE '711%') AND ifnull(trev,'')='' AND ${W}`
      : `SELECT sum(n) n, sum(amount) a FROM agg WHERE side='dr' AND (acc LIKE '6%' OR acc LIKE '8%') AND ifnull(tcost,'')='' AND ${W}`);
    return { kind, items: items.sort((x, y) => (y.nOdd > 0) - (x.nOdd > 0) || y.mixed - x.mixed || (y.accs.length > 1) - (x.accs.length > 1) || y.a - x.a), single: items.filter(x => x.accs.length === 1).length, total: items.length, noItem };
  }
  // Độ đầy đủ trường theo khoản mục (mã vị trí, biển số, hợp đồng, đối tượng, mã tài sản, phòng ban…) – có tính giá trị đã chỉnh ở Điều chỉnh dữ liệu
  const adjv = (col, f) => `coalesce(nullif(trim(${col}),''), (SELECT nullif(trim(fa.value),'') FROM field_adj fa WHERE fa.id=e.id AND fa.field='${f}'))`;
  const IFLD = { loc: ['Mã vị trí (BTS Site / Location)', `coalesce(nullif(trim(e.bts_site),''), ${adjv('e.location', 'location')})`], plate: ['Biển số xe', adjv('e.plate', 'plate')], contract: ['Hợp đồng', adjv('e.contract', 'contract')],
    bp: ['Đối tượng', `coalesce(nullif(trim(e.partner_debit),''), nullif(trim(e.partner_credit),''))`], asset: ['Mã tài sản', adjv('e.asset', 'asset')], dept: ['Phòng ban', `nullif(trim(e.department),'')`],
    inv: ['Hoá đơn', `nullif(trim(e.invoice),'')`], srev: ['Sales Region', `nullif(trim(e.sales_region),'')`], desc: ['Diễn giải (≥ 10 ký tự)', `CASE WHEN length(trim(ifnull(e.description,'')))>=10 THEN e.description END`] };
  function itemBase(kind) { const P = reviewPeriod(), rev = kind === 'rev';
    return { rev, item: rev ? 'e.type_of_revenue' : 'e.type_of_cost', acc: rev ? 'e.acc_credit' : 'e.acc_debit',
      W: `${rev ? `(e.acc_credit LIKE '511%' OR e.acc_credit LIKE '512%' OR e.acc_credit LIKE '515%' OR e.acc_credit LIKE '711%')` : `(substr(e.acc_debit,1,1) IN ('6','8') AND e.acc_debit NOT LIKE '911%')`}
        AND ifnull(e.source_table,'')<>'OPENING_BALANCE' AND e.ym IN (SELECT ym FROM months WHERE included=1)${P.from ? ` AND e.ym>='${P.from}'` : ''}${P.to ? ` AND e.ym<='${P.to}'` : ''}` }; }
  function itemFields(kind = 'cost', field = 'loc') { const B = itemBase(kind), F = IFLD[field] || IFLD.loc;
    const items = all(`SELECT ifnull(${B.item},'') t, count(*) n, sum(e.amount) a, sum(x IS NULL) nm, sum(CASE WHEN x IS NULL THEN e.amount ELSE 0 END) am, count(DISTINCT x) nv
      FROM (SELECT e.*, ${F[1]} x FROM entries e WHERE ${B.W}) e GROUP BY 1`);
    return { kind, field, label: F[0], fields: Object.fromEntries(Object.entries(IFLD).map(([k, v]) => [k, v[0]])), items };
  }
  // dòng hạch toán của một khoản mục (× TK, × thiếu / có trường) – xem toàn bộ, không chỉ dòng có cảnh báo
  function itemLines(o = {}) { const B = itemBase(o.kind), F = IFLD[o.field] || null, w = [B.W], a = [];
    if (o.item != null) { if (o.item === '') w.push(`ifnull(${B.item},'')=''`); else { w.push(`${B.item}=?`); a.push(o.item); } }
    if (o.acc) { w.push(`${B.acc}=?`); a.push(o.acc); }
    if (F && o.missing === true) w.push(`${F[1]} IS NULL`); if (F && o.missing === false) w.push(`${F[1]} IS NOT NULL`);
    const lim = Math.min(+o.limit || 3000, 20000), W = w.join(' AND ');
    const tot = get(`SELECT count(*) n, sum(e.amount) a FROM entries e WHERE ${W}`, ...a);
    const rows = all(`SELECT e.id, e.account_date d, e.document_no doc, e.acc_debit dr, e.acc_credit cr, e.amount a, coalesce(nullif(e.partner_debit,''), e.partner_credit) bp, e.description ds,
        ${B.item} item, e.department dept, e.created_by u, ${F ? F[1] : 'NULL'} fv, ${IFLD.loc[1]} loc, ${IFLD.plate[1]} plate, (SELECT count(*) FROM errors x WHERE x.entry_id=e.id) ne
      FROM entries e WHERE ${W} ORDER BY e.account_date DESC, e.id LIMIT ${lim}`, ...a);
    return { ...tot, rows, lim, flabel: F ? F[0] : '' };
  }
  function errorDetail(eid) {
    const e = get(`SELECT ${ERR_COLS} ${FROM} WHERE er.id=?`, eid);
    if (!e) return null;
    const full = get(`SELECT ${COLS.map(c => c[1] + ' AS "' + c[0] + '"').join(',')}, i.file_name file FROM entries e JOIN imports i ON i.id=e.import_id WHERE e.id=?`, e.rid);
    const rowErrs = all(`SELECT er.id eid, er.rule k, er.sev, er.msg, er.err_key key, ${STATUS} status FROM errors er WHERE er.entry_id=?`, e.rid);
    const lines = all(`SELECT e.id rid, e.line_no line, e.account_date date, e.acc_debit_name drName, e.acc_credit_name crName, e.amount amt,
        e.partner_debit bp, e.partner_credit bpCr, e.description "desc", e.type_of_cost tcost,
        (SELECT json_group_array(json_object('k',x.rule,'sev',x.sev,'msg',x.msg,'key',x.err_key)) FROM errors x WHERE x.entry_id=e.id) errs
      FROM entries e WHERE e.document_no IS ? ORDER BY e.line_no LIMIT 2000`, e.doc).map(l => ({ ...l, errs: JSON.parse(l.errs) }));
    return { e, full, rowErrs, lines };
  }
  function reviewTargets(f) { // khoá lỗi cho thao tác hàng loạt
    const { sql, args } = where(f);
    return all(`SELECT er.err_key key, er.rule k, e.document_no doc, e.ym m, e.amount amt, substr(e.description,1,200) d, rv.note ${FROM} ${sql}`, ...args);
  }
  function setReviews(list) {
    const del = db.prepare('DELETE FROM reviews WHERE err_key=?'), st = db.prepare('UPDATE errors SET st=? WHERE err_key=?');
    const grp = db.prepare(`SELECT ifnull(ym,'') ym, rule, sev, coalesce(st,'open') st, ifnull(u,'') u, ifnull(dept,'') dept, ifnull(dom,'oth') dom, count(*) n FROM errors WHERE err_key=? GROUP BY 1,2,3,4,5,6,7`);
    const dec = db.prepare('UPDATE err_sum SET n=n-? WHERE ym=? AND rule=? AND sev=? AND st=? AND u=? AND dept=? AND dom=?');
    const inc = db.prepare('INSERT INTO err_sum VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET n=n+excluded.n');
    const docs = new Set(), docOf = db.prepare('SELECT DISTINCT doc FROM errors WHERE err_key=?');
    const move = (key, to) => { for (const g of grp.all(key)) if (g.st !== to) { dec.run(g.n, g.ym, g.rule, g.sev, g.st, g.u, g.dept, g.dom); inc.run(g.ym, g.rule, g.sev, to, g.u, g.dept, g.dom, g.n); } };
    const up = db.prepare(`INSERT INTO reviews(err_key,rule,document_no,status,note,snapshot,updated_at) VALUES(?,?,?,?,?,?,datetime('now','localtime'))
      ON CONFLICT(err_key) DO UPDATE SET status=excluded.status,note=excluded.note,snapshot=excluded.snapshot,updated_at=excluded.updated_at`);
    db.exec('BEGIN');
    for (const r of list) { if (!r.status && !r.note) del.run(r.key); else up.run(r.key, r.rule, r.doc, r.status || '', r.note || '', r.snapshot || ''); move(r.key, r.status || 'open'); st.run(r.status || 'open', r.key); for (const d of docOf.all(r.key)) docs.add(d.doc); }
    require('./db').refreshErrDoc(db, docs);
    db.exec('DELETE FROM err_sum WHERE n<=0');
    db.exec('COMMIT');
    return list.length;
  }
  function setStatusWhere(f, status, note) {
    const t = reviewTargets(f);
    setReviews(t.map(x => ({ key: x.key, rule: x.k, doc: x.doc, status, note: note != null && note !== '' ? note : (x.note || ''), snapshot: JSON.stringify({ m: x.m, amt: x.amt, desc: x.d }) })));
    return t.length;
  }
  // đặt trạng thái cho các dòng đã tick (theo khoá lỗi)
  function setStatusKeys(keys, status, note) { const K = [].concat(keys || []); if (!K.length) return 0; let n = 0;
    for (let i = 0; i < K.length; i += 400) { const ch = K.slice(i, i + 400);
      const t = all(`SELECT er.err_key key, er.rule k, e.document_no doc, e.ym m, e.amount amt, substr(e.description,1,200) d, rv.note ${FROM} WHERE er.err_key IN (${ch.map(() => '?').join(',')}) GROUP BY er.err_key`, ...ch);
      setReviews(t.map(x => ({ key: x.key, rule: x.k, doc: x.doc, status, note: note != null && note !== '' ? note : (x.note || ''), snapshot: JSON.stringify({ m: x.m, amt: x.amt, desc: x.d }) }))); n += t.length; }
    return n; }
  // Quy tắc ngoại lệ: lưu một bộ lọc (quy tắc, TK, từ khoá, người nhập, bộ phận, khoảng tiền) + trạng thái + lý do; tự áp dụng cho cảnh báo "Chưa xử lý" sau mỗi lần nạp / rà soát
  const EXC = () => { try { return JSON.parse((get(`SELECT v FROM settings WHERE k='err_exc'`) || {}).v || '[]'); } catch { return []; } };
  const excPut = L => db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES('err_exc', ?)`).run(JSON.stringify(L));
  const EXC_KEYS = ['rule', 'group', 'dom', 'sev', 'user', 'dept', 'acc', 'min', 'max', 'text'];
  function excSave(o) { const L = EXC(), f = Object.fromEntries(EXC_KEYS.filter(k => o.filter && o.filter[k] != null && o.filter[k] !== '').map(k => [k, o.filter[k]]));
    if (!Object.keys(f).length) throw new Error('Bộ lọc trống – chọn ít nhất quy tắc / tài khoản / từ khoá');
    const x = { id: Date.now(), name: String(o.name || '').trim() || 'Ngoại lệ', filter: f, status: o.status || 'ignore', note: String(o.note || '').trim(), at: new Date().toISOString().slice(0, 10) };
    L.push(x); excPut(L); x.applied = excApply(x.id); return x; }
  function excRemove(id) { excPut(EXC().filter(x => x.id !== +id)); return true; }
  function excApply(id) { let n = 0; for (const x of EXC()) { if (id && x.id !== +id) continue; const c = setStatusWhere({ ...x.filter, status: 'open' }, x.status, `[Ngoại lệ: ${x.name}] ${x.note}`.trim()); x.last = c; n += c; } return n; }
  const excList = () => EXC().map(x => { const { sql, args, from } = where({ ...x.filter, status: x.status }); let now = 0; try { now = get(`SELECT count(*) n ${from.includes('JOIN entries') ? from : FROM} ${sql}`, ...args).n; } catch { } return { ...x, now }; });
  function setStatusDoc(doc, status, note) {
    const t = all(`SELECT er.err_key key, er.rule k, e.document_no doc, e.ym m, e.amount amt, substr(e.description,1,200) d FROM errors er JOIN entries e ON e.id=er.entry_id WHERE e.document_no IS ?`, doc);
    return setReviews(t.map(x => ({ key: x.key, rule: x.k, doc: x.doc, status, note, snapshot: JSON.stringify({ m: x.m, amt: x.amt, desc: x.d }) })));
  }

  /* ---------- Tổng quan ---------- */
  function overview() {
    const ES = `FROM ent_sum s WHERE ${SINC}`;
    const b = get(`SELECT sum(n) rows, sum(docs) docs, min(dmin) dmin, max(dmax) dmax ${ES}`);
    const er = { ...get(`SELECT sum(s.n * (s.sev='H')) high, sum(s.n) n, sum(s.n * (coalesce(s.st,'open')='open')) open, sum(s.n * (s.sev='H' AND coalesce(s.st,'open')='open')) openH FROM err_sum s ${SW()}`), rows: get(`SELECT sum(s.n) n FROM err_ent s ${SW()}`).n };
    const rvRows = get(`SELECT sum(n) n ${ES}${RV('s')}`).n || 0;
    const byRule = all(`SELECT s.rule k, max(s.sev) sev, sum(s.n) n, sum(s.n * (coalesce(s.st,'open')='open')) open FROM err_sum s ${SW()} GROUP BY 1 ORDER BY open DESC, n DESC`);
    const tot = all(`SELECT u, sum(n) n ${ES}${RV('s')} GROUP BY u`);
    const bad = Object.fromEntries(all(`SELECT s.u u, sum(s.nhm) n FROM err_ent s ${SW()} GROUP BY 1`).map(r => [r.u, r.n]));
    const byUser = tot.map(r => ({ u: r.u, total: r.n, bad: bad[r.u] || 0 })).sort((a, c) => c.bad - a.bad).slice(0, 12);
    const P = pl(), last = P.years.at(-1) || {};
    const trend = P.months.slice(-12);
    return { ...b, review: reviewPeriod(), rvRows, errRows: er.rows || 0, errs: er.n || 0, high: er.high || 0, open: er.open || 0, openH: er.openH || 0, byRule, byUser, net: last.net || 0, pat: last.pat || 0, year: last.k, trend };
  }

  /* ---------- Kết quả kinh doanh ---------- */
  const PLG = [['rev', ['511', '512'], -1], ['ded', ['521'], 1], ['cogs', ['621', '622', '623', '627', '632'], 1], ['finInc', ['515'], -1], ['finExp', ['635'], 1],
    ['sell', ['641'], 1], ['admin', ['642'], 1], ['othInc', ['711'], -1], ['othExp', ['811'], 1], ['tax', ['821'], 1]];
  // Khoảng tháng [from, to] (YYYY-MM); trống = không giới hạn
  const RNG = (from, to) => (okYm(from) ? ` AND e.ym>='${okYm(from)}'` : '') + (okYm(to) ? ` AND e.ym<='${okYm(to)}'` : '');
  function plBy(keyExpr, from, to, allMonths = false) {
    // đọc từ bảng tổng hợp agg (nhanh hơn rất nhiều so với quét entries)
    const cols = PLG.map(([k, pres, sign]) =>
      `${sign} * (sum(CASE WHEN e.side='dr' AND ${like('e.acc', pres)} THEN e.amount ELSE 0 END) - sum(CASE WHEN e.side='cr' AND ${like('e.acc', pres)} THEN e.amount ELSE 0 END)) AS ${k}`).join(',');
    return all(`SELECT ${keyExpr} k, ${cols} FROM agg e WHERE ${allMonths ? '1' : INC}${RNG(from, to)} GROUP BY k ORDER BY k`).map(r => {
      const net = r.rev - r.ded, gp = net - r.cogs, op = gp + r.finInc - r.finExp - r.sell - r.admin, other = r.othInc - r.othExp, pbt = op + other;
      return { ...r, net, gp, op, other, pbt, pat: pbt - r.tax };
    });
  }
  function pl() { return { years: plBy('substr(e.ym,1,4)'), months: plBy('e.ym') }; }
  // Kết quả kinh doanh của một khoảng tháng (một con số cho mỗi chỉ tiêu)
  function plRange(from, to) {
    const r = plBy(`'x'`, from, to)[0];
    return r || { rev: 0, ded: 0, cogs: 0, finInc: 0, finExp: 0, sell: 0, admin: 0, othInc: 0, othExp: 0, tax: 0, net: 0, gp: 0, op: 0, other: 0, pbt: 0, pat: 0 };
  }
  const plTrend = (from, to, gran = 'm') => plBy(PERIOD[gran] || PERIOD.m, from, to);

  /* ---------- Chi phí ---------- */
  function cost() {
    const EXPD = `(substr(e.acc_debit,1,1) IN ('6','8') AND e.acc_debit NOT LIKE '911%')`, EXPC = `(substr(e.acc_credit,1,1) IN ('6','8') AND e.acc_credit NOT LIKE '911%')`;
    const V = `sum(CASE WHEN ${EXPD} THEN e.amount ELSE 0 END) - sum(CASE WHEN ${EXPC} THEN e.amount ELSE 0 END)`;
    const W = `WHERE ${INC} AND (${EXPD} OR ${EXPC}) AND e.acc_credit NOT LIKE '911%'`;
    return {
      byType: all(`SELECT coalesce(e.type_of_cost,'(chưa phân loại)') t, substr(e.ym,1,4) y, ${V} v FROM entries e ${W} GROUP BY t, y`),
      byDept: all(`SELECT coalesce(e.department,'(trống)') d, ${V} v FROM entries e ${W} GROUP BY d ORDER BY v DESC LIMIT 12`),
    };
  }

  /* ---------- Phân tích doanh thu – chi phí theo tài khoản / khoản mục ---------- */
  const ACC1 = { '511': 'Doanh thu bán hàng & CCDV', '512': 'Doanh thu nội bộ', '515': 'Doanh thu hoạt động tài chính', '711': 'Thu nhập khác',
    '621': 'Chi phí NVL trực tiếp', '622': 'Chi phí nhân công trực tiếp', '623': 'Chi phí sử dụng máy', '627': 'Chi phí sản xuất chung', '632': 'Giá vốn hàng bán',
    '635': 'Chi phí tài chính', '641': 'Chi phí bán hàng', '642': 'Chi phí quản lý doanh nghiệp', '811': 'Chi phí khác', '821': 'Chi phí thuế TNDN' };
  const PERIOD = { m: 'e.ym', q: `substr(e.ym,1,4)||'-Q'||((cast(substr(e.ym,6,2) AS INTEGER)+2)/3)`, y: 'substr(e.ym,1,4)' };
  function sides(kind) {
    const exp = s => `(substr(e.acc_${s},1,1) IN ('6','8') AND e.acc_${s} NOT LIKE '911%')`;
    const rev = s => `(e.acc_${s} LIKE '511%' OR e.acc_${s} LIKE '512%' OR e.acc_${s} LIKE '515%' OR e.acc_${s} LIKE '711%')`;
    const no911 = `e.acc_debit NOT LIKE '911%' AND e.acc_credit NOT LIKE '911%'`;
    // [phía TK, điều kiện, dấu]: chi phí = Nợ − Có; doanh thu = Có − Nợ
    return kind === 'rev' ? [['credit', `${rev('credit')} AND ${no911}`, 1], ['debit', `${rev('debit')} AND ${no911}`, -1]]
      : [['debit', `${exp('debit')} AND ${no911}`, 1], ['credit', `${exp('credit')} AND ${no911}`, -1]];
  }
  function groupExpr(kind, by, side) {
    if (by === 'acc1') return `substr(e.acc_${side},1,3)`;
    if (by === 'acc') return `coalesce(e.acc_${side}_name, e.acc_${side})`;
    if (by === 'dept') return `coalesce(e.department,'(trống)')`;
    return kind === 'rev' ? `coalesce(e.sales_region,e.type_of_revenue,'(chưa phân loại)')` : `coalesce(e.type_of_cost,'(chưa phân loại)')`;
  }
  // Điều kiện & nhóm trên bảng tổng hợp agg
  const AGK = kind => kind === 'rev' ? `(e.acc LIKE '511%' OR e.acc LIKE '512%' OR e.acc LIKE '515%' OR e.acc LIKE '711%')` : `substr(e.acc,1,1) IN ('6','8')`;
  const AGS = kind => kind === 'rev' ? `CASE e.side WHEN 'cr' THEN 1 ELSE -1 END` : `CASE e.side WHEN 'dr' THEN 1 ELSE -1 END`;
  const AGG = (kind, by) => by === 'acc1' ? 'substr(e.acc,1,3)' : by === 'acc' ? 'coalesce(e.acc_name, e.acc)' : by === 'dept' ? `coalesce(e.dept,'(trống)')`
    : kind === 'rev' ? `coalesce(e.srev,e.trev,'(chưa phân loại)')` : `coalesce(e.tcost,'(chưa phân loại)')`;
  function analysis(kind = 'exp', by = 'acc1', period = 'm', from = '', to = '') {
    const P = PERIOD[period] || PERIOD.m;
    const rows = all(`SELECT ${AGG(kind, by)} g, ${P} p, sum(e.amount*${AGS(kind)}) v, sum(e.n) n FROM agg e WHERE ${INC}${RNG(from, to)} AND ${AGK(kind)} GROUP BY g, p`);
    return { rows: rows.map(r => ({ ...r, name: by === 'acc1' ? (ACC1[r.g] || '') : '' })), periods: [...new Set(rows.map(r => r.p))].sort() };
  }
  // Tổng theo nhóm trong một khoảng tháng
  function analysisRange(kind = 'exp', by = 'acc1', from = '', to = '') {
    return all(`SELECT ${AGG(kind, by)} g, sum(e.amount*${AGS(kind)}) v, sum(e.n) n FROM agg e WHERE ${INC}${RNG(from, to)} AND ${AGK(kind)} GROUP BY g`).map(r => ({ ...r, name: by === 'acc1' ? (ACC1[r.g] || '') : '' }));
  }
  function analysisDrill(kind, by, g, from = '', to = '', limit = 500) {
    const parts = sides(kind).map(([side, cond, sign]) => `SELECT e.id rid, e.document_no doc, e.account_date date, e.acc_debit_name drName, e.acc_credit_name crName,
        e.amount*${sign} amt, e.description "desc", e.created_by user, e.type_of_cost tcost, e.type_of_revenue trev, e.department dept, e.partner_debit bp, e.partner_credit bpCr,
        (SELECT min(er.id) FROM errors er WHERE er.entry_id=e.id) eid
      FROM entries e WHERE ${INC}${RNG(from, to)} AND ${cond} AND ${groupExpr(kind, by, side)}=?`);
    const args = [g, g];
    const sql = parts.join(' UNION ALL ');
    const tot = get(`SELECT count(*) n, sum(amt) v FROM (${sql})`, ...args);
    return { total: tot.n, sum: tot.v, rows: all(`SELECT * FROM (${sql}) ORDER BY abs(amt) DESC LIMIT ?`, ...args, limit) };
  }

  /* ---------- Công nợ – tuổi nợ (FIFO) ---------- */
  // Tài khoản công nợ: [mã cấp 1, tên, nhóm, chiều số dư tự nhiên (1 = dư Nợ, -1 = dư Có)]
  const AG_ACC = [
    ['131', 'Phải thu khách hàng', 'thu', 1], ['136', 'Phải thu nội bộ', 'thu', 1], ['1388', 'Phải thu khác', 'thu', 1], ['1412', 'Tạm ứng vật tư', 'thu', 1], ['141', 'Tạm ứng', 'thu', 1],
    ['331', 'Phải trả người bán', 'tra', -1], ['335', 'Chi phí phải trả (trích trước)', 'tra', -1], ['336', 'Phải trả nội bộ', 'tra', -1], ['334', 'Phải trả người lao động', 'tra', -1], ['3388', 'Phải trả, phải nộp khác', 'tra', -1]];
  const NO_BP = '(không có đối tượng)';
  const AG_LONG = acc => acc && AG_ACC.some(a => a[0] === acc) ? AG_ACC.map(a => a[0]).filter(p => p.length > acc.length && p.startsWith(acc)) : [];
  // Đối tượng gắn theo phía hạch toán: TK bên Nợ ↔ Đối tượng Nợ (Business Partner), TK bên Có ↔ Đối tượng Có (Bpartner credit)
  const refOf = (dim, r) => dim === 'contract' ? (r.contract || '(không có hợp đồng)') : dim === 'adv' ? (r.adv || '(không có đề nghị tạm ứng)') : dim === 'tcost' ? (r.tcost || '(không có khoản mục)') : '';
  // dim: 'bp' = theo đối tượng; 'contract' = đối tượng × hợp đồng; 'adv' = đối tượng × đề nghị tạm ứng (Advance Request)
  // Nhóm TK theo cấp phân tích: chi tiết = đúng mã; tổng hợp = tiền tố trong danh sách (dài trước) – dùng để loại bút toán Nợ – Có cùng nhóm, cùng đối tượng (tự triệt tiêu)
  const grpSql = (col, defs, level) => level === 'detail' ? col : 'CASE ' + defs.map(d => d[0]).sort((a, b) => b.length - a.length).map(p => `WHEN ${col} LIKE '${p}%' THEN '${p}'`).join(' ') + ` ELSE substr(${col},1,3) END`;
  const selfX = (defs, level, extra = '') => `NOT (${grpSql('e.acc_debit', defs, level)}=${grpSql('e.acc_credit', defs, level)} AND ifnull(e.partner_debit,'')=ifnull(e.partner_credit,'')${extra})`;
  function aging(asOf, term = 30, level = 'l1', dim = 'bp') {
    const asD = new Date(asOf), map = new Map();
    const pres = AG_ACC.map(a => a[0]);
    // Cộng gộp sẵn bằng SQL theo ngày × hạn × TK × đối tượng × mã tham chiếu (chỉ cột cần cho dim) → ít dòng hơn nhiều để tính FIFO
    const refCol = { contract: "coalesce((SELECT f.value FROM field_adj f WHERE f.id=e.id AND f.field='contract'), e.contract)", adv: 'e.advance_request', tcost: 'e.type_of_cost' }[dim];
    const refAs = { contract: 'contract', adv: 'adv', tcost: 'tcost' }[dim];
    const q = (col, partner, nameAs, accAs, bpAs) => all(`SELECT e.account_date date, e.due_date due, e.acc_${col} ${accAs}, e.acc_${col}_name ${nameAs}, e.${partner} ${bpAs}${refCol ? `, ${refCol} ${refAs}` : ''}, sum(e.amount) amt
      FROM entries e WHERE e.account_date<=? AND ${selfX(AG_ACC, level)} AND ${rng('e.acc_' + col, pres)} GROUP BY 1,2,3,4,5${refCol ? ',6' : ''}`, asOf);
    const pairs = q('debit', 'partner_debit', 'drName', 'dr', 'bp').map(r => [r, 'dr']).concat(q('credit', 'partner_credit', 'crName', 'cr', 'bpCr').map(r => [r, 'cr']))
      .sort((x, y) => (x[0].date < y[0].date ? -1 : x[0].date > y[0].date ? 1 : 0));
    for (const [r, side] of pairs) {
      {
        const accCode = String(r[side] || '');
        const def = AG_ACC.find(a => accCode.startsWith(a[0]));
        if (!def) continue;
        const [pre, name, grp, nat] = def;
        const bp = (side === 'dr' ? r.bp : r.bpCr) || NO_BP;
        const acc = level === 'detail' ? accCode : pre;
        const accName = level === 'detail' ? (String(side === 'dr' ? r.drName : r.crName).split('_').slice(1).join('_') || name) : name;
        const ref = refOf(dim, r);
        const key = acc + '|' + bp + '|' + ref; let o = map.get(key);
        if (!o) map.set(key, o = { acc, accName, parent: pre, grp, bp, ref, bal: 0, dr: 0, cr: 0, inc: [], first: r.date, last: r.date });
        if (r.date < o.first) o.first = r.date; if (r.date > o.last) o.last = r.date;
        if (side === 'dr') o.dr += r.amt; else o.cr += r.amt;
        const v = (side === 'dr' ? 1 : -1) * nat * r.amt; o.bal += v;
        if (v > 0) { const d = r.due ? new Date(r.due) : new Date(new Date(r.date).getTime() + term * 864e5); o.inc.push({ d, v }); }
      }
    }
    const bucket = d => d <= 0 ? 0 : d <= 30 ? 1 : d <= 60 ? 2 : d <= 90 ? 3 : d <= 180 ? 4 : d <= 365 ? 5 : 6;
    const out = [];
    for (const o of map.values()) {
      if (Math.abs(o.bal) <= 0.005) continue;
      const b = Array(7).fill(0); let rem = o.bal, maxAge = 0;
      if (rem > 0) {
        o.inc.sort((x, y) => y.d - x.d);
        for (const it of o.inc) { if (rem <= 0) break; const take = Math.min(rem, it.v); rem -= take; const age = Math.floor((asD - it.d) / 864e5); b[bucket(age)] += take; maxAge = Math.max(maxAge, age); }
        if (rem > 0) b[6] += rem;
      }
      const { inc, ...rest } = o; void inc;
      out.push({ ...rest, b, maxAge });
    }
    return { accounts: AG_ACC.map(a => ({ k: a[0], n: a[1], grp: a[2] })), items: out, ledger: Object.fromEntries(Object.entries(ledgerBal(AG_ACC, asOf, level)).map(([k, v]) => [k, v * (AG_ACC.find(a => k.startsWith(a[0]))?.[3] || 1)])) };
  }

  // Số dư sổ cái (Nợ − Có, toàn bộ dữ liệu đến ngày, không lọc kỳ rà soát) theo TK – dùng để đối chiếu với số dư phân tích theo đối tượng / mặt hàng
  function ledgerBal(defs, asOf, level) {
    const pres = defs.map(a => a[0]), m = {};
    for (const [col, sg] of [['acc_debit', 1], ['acc_credit', -1]]) for (const r of all(`SELECT ${col} a, sum(amount) v FROM entries e WHERE e.account_date<=? AND ${rng('e.' + col, pres)} GROUP BY 1`, asOf)) {
      const code = String(r.a || ''), def = defs.find(x => code.startsWith(x[0])); if (!def) continue; const k = level === 'detail' ? code : def[0]; m[k] = (m[k] || 0) + sg * r.v; }
    return m;
  }
  /* ---------- Tuổi hàng tồn kho (FIFO theo ngày nhập) ---------- */
  const INV_ACC = [['151', 'Hàng mua đang đi đường'], ['152', 'Nguyên liệu, vật liệu'], ['153', 'Công cụ, dụng cụ'], ['155', 'Thành phẩm'],
    ['156', 'Hàng hoá'], ['157', 'Hàng gửi đi bán'], ['158', 'Hàng hoá kho bảo thuế'], ['1412', 'Tạm ứng vật tư (chưa nhập kho)']];
  // Đối tượng theo phía hạch toán: dòng ghi Nợ TK kho lấy thông tin phía Nợ, dòng ghi Có lấy thông tin phía Có
  const INV_OBJ = {
    product: () => '',
    loc: side => side === 'dr' ? 'loc' : 'locCr',
    bp: side => side === 'dr' ? 'bp' : 'bpCr',
    bp_product: () => '',
    product_loc: side => side === 'dr' ? 'loc' : 'locCr',
  };
  // Bút toán Nợ – Có cùng nhóm TK tồn kho tự triệt tiêu theo cách xem: theo mặt hàng → luôn (một dòng chỉ có một mặt hàng); theo kho → khi cùng kho; theo đối tượng → khi cùng đối tượng
  const invSelf = (by, level) => { const G = `${grpSql('e.acc_debit', INV_ACC, level)}=${grpSql('e.acc_credit', INV_ACC, level)}`;
    const extra = by === 'product' ? '' : by === 'loc' || by === 'product_loc' ? ` AND ifnull(e.locator,'')=ifnull(e.locator_credit,'')` : ` AND ifnull(e.partner_debit,'')=ifnull(e.partner_credit,'')`;
    return `NOT (${G}${extra})`; };
  function inventory(asOf, by = 'product', level = 'l1') {
    const asD = new Date(asOf), map = new Map(), pres = INV_ACC.map(a => a[0]);
    const pairs = sidePairs(all, `e.account_date date, e.acc_debit dr, e.acc_credit cr, e.acc_debit_name drName, e.acc_credit_name crName, e.amount amt, e.quantity qty,
        e.product, e.uom, e.locator loc, e.locator_credit locCr, e.partner_debit bp, e.partner_credit bpCr
     `, pres, `e.account_date<=? AND ${invSelf(by, level)}`, [asOf]);
    const NONE = { product: '(không có mã hàng)', loc: '(không có kho)', bp: '(không có đối tượng)' };
    for (const [r, side] of pairs) {
      {
        const code = String(r[side] || ''), def = INV_ACC.find(a => code.startsWith(a[0]));
        if (!def) continue;
        // Bút toán chuyển nội bộ cùng TK kho (Nợ 152 / Có 152) vẫn tính hai phía: tăng ở đối tượng Nợ, giảm ở đối tượng Có
        const acc = level === 'detail' ? code : def[0];
        const accName = level === 'detail' ? (String(side === 'dr' ? r.drName : r.crName).split('_').slice(1).join('_') || def[1]) : def[1];
        let obj;
        if (by === 'product') obj = r.product || NONE.product;
        else if (by === 'product_loc') obj = (r.product || NONE.product) + ' @ ' + (r[INV_OBJ.loc(side)] || NONE.loc);
        else if (by === 'bp_product') obj = (r[INV_OBJ.bp(side)] || NONE.bp) + ' · ' + (r.product || NONE.product);
        else obj = r[INV_OBJ[by](side)] || NONE[by];
        const key = acc + '|' + obj; let o = map.get(key);
        if (!o) map.set(key, o = { acc, accName, obj, bp: r[INV_OBJ.bp(side)] || NONE.bp, prod: r.product || NONE.product, uom: r.uom || '', valIn: 0, valOut: 0, qtyIn: 0, qtyOut: 0, lastIn: null, lastOut: null, inc: [] });
        const q = Math.abs(r.qty || 0);
        if (side === 'dr') { o.valIn += r.amt; o.qtyIn += q; o.lastIn = r.date; if (r.amt > 0) o.inc.push({ d: new Date(r.date), v: r.amt }); }
        else { o.valOut += r.amt; o.qtyOut += q; o.lastOut = r.date; }
      }
    }
    // 0–30 · 31–90 · 91–180 · 181–365 · 1–2 năm · > 2 năm
    const bucket = d => d <= 30 ? 0 : d <= 90 ? 1 : d <= 180 ? 2 : d <= 365 ? 3 : d <= 730 ? 4 : 5;
    const out = [];
    for (const o of map.values()) {
      const bal = o.valIn - o.valOut;
      if (Math.abs(bal) <= 0.005 && Math.abs(o.qtyIn - o.qtyOut) < 1e-9) continue;
      const b = Array(6).fill(0); let rem = bal, maxAge = 0;
      if (rem > 0) {
        o.inc.sort((x, y) => y.d - x.d);
        for (const it of o.inc) { if (rem <= 0) break; const take = Math.min(rem, it.v); rem -= take; const age = Math.max(0, Math.floor((asD - it.d) / 864e5)); b[bucket(age)] += take; maxAge = Math.max(maxAge, age); }
        if (rem > 0) b[5] += rem;
      }
      const sinceOut = o.lastOut ? Math.floor((asD - new Date(o.lastOut)) / 864e5) : null, sinceIn = o.lastIn ? Math.floor((asD - new Date(o.lastIn)) / 864e5) : null;
      const { inc, ...rest } = o; void inc;
      out.push({ ...rest, bal, qtyBal: o.qtyIn - o.qtyOut, b, maxAge, sinceOut, sinceIn });
    }
    const missing = get(`SELECT count(*) n FROM entries e JOIN imports i ON i.id=e.import_id WHERE ${INC} AND i.schema<2 AND e.product IS NULL AND ifnull(e.enriched,0)=0 AND (${like('e.acc_debit', pres)} OR ${like('e.acc_credit', pres)})`).n;
    return { accounts: INV_ACC.map(a => ({ k: a[0], n: a[1] })), items: out, oldImportRows: missing, ledger: ledgerBal(INV_ACC, asOf, level) };
  }

  /* ---------- Chi tiết bút toán (nhấn đúp vào số liệu) ---------- */
  // spec.kind: 'ag' công nợ, 'inv' tồn kho, 'pl' chỉ tiêu KQKD. Trả về các dòng kèm phát sinh Nợ/Có của chính tài khoản đang xem.
  function ledger(spec = {}) {
    if (spec.kind === 'tb') return tbl().ledger(spec); /* Trial balance: sổ cái TK / TK × đối tượng có số dư đầu kỳ */
    const LIM = 3000, out = [];
    const SEL = `e.id rid, e.account_date date, e.document_no doc, e.line_no line, e.acc_debit dr, e.acc_credit cr, e.acc_debit_name drName, e.acc_credit_name crName,
      e.amount amt, e.partner_debit bp, e.partner_credit bpCr, coalesce((SELECT f.value FROM field_adj f WHERE f.id=e.id AND f.field='contract'), e.contract) contract, e.advance_request adv, e.type_of_cost tcost, e.product, e.locator loc, e.locator_credit locCr,
      e.description "desc", e.created_by user, (SELECT min(er.id) FROM errors er WHERE er.entry_id=e.id) eid`;
    if (spec.kind === 'ag' || spec.kind === 'inv') {
      const acc = String(spec.acc || '');
      const pairs = sidePairs(all, SEL, [acc], `1${spec.asOf ? ' AND e.account_date<=?' : ''}${RNG(spec.from, spec.to)}`, spec.asOf ? [spec.asOf] : []);
      const NONE = { bp: '(không có đối tượng)', product: '(không có mã hàng)', loc: '(không có kho)' };
      for (const [r, side] of pairs) {
        if (!String(r[side] || '').startsWith(acc)) continue;
        if (spec.kind === 'ag') {
          if (AG_LONG(acc).some(p => String(r[side] || '').startsWith(p))) continue; // vd. TK 141 tổng hợp không gồm 1412 (đã tách riêng)
          if (spec.bp != null && ((side === 'dr' ? r.bp : r.bpCr) || NONE.bp) !== spec.bp) continue;
          if (spec.dim && spec.dim !== 'bp' && spec.ref != null && refOf(spec.dim, r) !== spec.ref) continue;
        } else if (spec.obj != null) {
          const loc = (side === 'dr' ? r.loc : r.locCr) || NONE.loc, bp = (side === 'dr' ? r.bp : r.bpCr) || NONE.bp, prod = r.product || NONE.product;
          const obj = spec.by === 'loc' ? loc : spec.by === 'bp' ? bp : spec.by === 'bp_product' ? bp + ' · ' + prod : spec.by === 'product_loc' ? prod + ' @ ' + loc : prod;
          if (obj !== spec.obj) continue;
        }
        out.push({ ...r, side, debit: side === 'dr' ? r.amt : 0, credit: side === 'cr' ? r.amt : 0 });
      }
    } else if (spec.kind === 'or') { // Kết quả hoạt động: khoản mục doanh thu (Sales Region / Type of revenue) hoặc chi phí (Type of cost)
      const F = spec.rk === 'rev' ? 'coalesce(e.sales_region, e.type_of_revenue)' : 'e.type_of_cost', L = spec.rk === 'rev' ? ['5', '7'] : ['6', '8'], c = String(spec.code || '');
      const cond = c === '(TRỐNG)' ? `${F} IS NULL` : `(upper(${F})=? OR upper(${F}) LIKE ? ESCAPE '\\')`, args = c === '(TRỐNG)' ? [] : [c.toUpperCase(), c.toUpperCase().replace(/[%_\\]/g, m => '\\' + m) + '\\_%'];
      const rows = all(`SELECT ${SEL} FROM entries e WHERE e.ym>=? AND e.ym<=? AND e.acc_debit NOT LIKE '911%' AND e.acc_credit NOT LIKE '911%' AND (substr(e.acc_debit,1,1) IN (?,?) OR substr(e.acc_credit,1,1) IN (?,?)) AND ${cond} ORDER BY e.account_date, e.id`, spec.from || '0000-00', spec.to || '9999-12', ...L, ...L, ...args);
      for (const r of rows) for (const side of ['dr', 'cr']) if (L.includes(String(r[side] || '')[0])) out.push({ ...r, side, debit: side === 'dr' ? r.amt : 0, credit: side === 'cr' ? r.amt : 0 });
    } else if (spec.kind === 'pl') {
      const g = PLG.find(x => x[0] === spec.key), keys = { net: ['rev', 'ded'], gp: ['rev', 'ded', 'cogs'], op: ['rev', 'ded', 'cogs', 'finInc', 'finExp', 'sell', 'admin'], other: ['othInc', 'othExp'] }[spec.key];
      const pres = g ? g[1] : PLG.filter(x => (keys || PLG.map(y => y[0])).includes(x[0])).flatMap(x => x[1]);
      const rows = all(`SELECT ${SEL} FROM entries e WHERE ${INC}${RNG(spec.from, spec.to)} AND e.acc_debit NOT LIKE '911%' AND e.acc_credit NOT LIKE '911%'
        AND (${like('e.acc_debit', pres)} OR ${like('e.acc_credit', pres)}) ORDER BY e.account_date, e.id`);
      for (const r of rows) for (const side of ['dr', 'cr']) if (pres.some(p => String(r[side] || '').startsWith(p))) out.push({ ...r, side, debit: side === 'dr' ? r.amt : 0, credit: side === 'cr' ? r.amt : 0 });
    }
    const tot = out.reduce((a, r) => ({ debit: a.debit + r.debit, credit: a.credit + r.credit }), { debit: 0, credit: 0 });
    return { total: out.length, ...tot, truncated: out.length > LIM, rows: out.length > LIM ? out.slice(-LIM) : out, before: out.length > LIM ? out.slice(0, -LIM).reduce((s, r) => s + r.debit - r.credit, 0) : 0 };
  }

  /* ---------- Báo cáo & thông báo ---------- */
  function report(o = {}) { const mw = o.month ? ` AND s.ym=?` : '', ma = o.month ? [o.month] : [];
    const cross = col => all(`SELECT ${col} k, sum(s.n) n, sum(s.n*(s.sev='H')) high, sum(s.n*(s.st='open')) open, sum(s.n*(s.st='doing')) doing,
        sum(s.n*(s.st='fixed')) fixed, sum(s.n*(s.st='ignore')) ignore FROM err_sum s ${SW()}${mw} GROUP BY k HAVING sum(s.n)>0 ORDER BY n DESC`, ...ma);
    const P = reviewPeriod();
    const months = all(`SELECT ym FROM months WHERE included=1 ORDER BY ym`).map(r => r.ym).filter(m => (!P.from || m >= P.from) && (!P.to || m <= P.to));
    return { review: P, byRule: cross('s.rule'), byUser: cross('s.u'), months };
  }
  function todo(minSev, group, month) {
    const { sql, args, from } = where({ minSev, group, month, statusIn: ['open', 'doing'] });
    return all(`SELECT er.u u, count(*) n, sum(er.sev='H') high, count(DISTINCT er.doc) docs ${from} ${sql} GROUP BY u ORDER BY n DESC`, ...args);
  }
  function employeeErrors(user, minSev, limit = 100000, group = '', month = '') {
    const { sql, args } = where({ minSev, user, group, month, statusIn: ['open', 'doing'] });
    return all(`SELECT ${ERR_COLS} ${FROM} ${sql} ORDER BY ${SEVN}, e.account_date LIMIT ?`, ...args, limit);
  }
  // chi tiết còn phải khắc phục (chưa xử lý / đang xử lý) của mọi nhân viên – để thông báo, đánh giá
  function todoDetail(minSev, group, month, limit = 5000) {
    const { sql, args } = where({ minSev, group, month, statusIn: ['open', 'doing'] });
    // chọn trước các lỗi cần lấy chỉ trên bảng errors (không nối 1,3 triệu dòng bút toán để sắp xếp), rồi mới nối bút toán cho đúng số dòng lấy ra
    const { from: F0 } = where({ minSev, group, month, statusIn: ['open', 'doing'] });
    return all(`SELECT ${ERR_COLS}, e.partner_debit bp, e.partner_credit bpCr ${FROM} WHERE er.id IN (SELECT er.id ${F0} ${sql} ORDER BY er.u, ${SEVN}, er.ym, er.doc LIMIT ?)
      ORDER BY er.u, ${SEVN}, e.account_date, e.document_no`, ...args, limit);
  }

  /* ---------- Dữ liệu ---------- */
  // Đếm theo chỉ mục (ym, import_id) – không quét/nối từng dòng hạch toán
  const months = () => all(`SELECT m.ym, m.included, m.analyzed_ver, coalesce(c.n,0) n, c.files FROM months m LEFT JOIN
      (SELECT x.ym, sum(x.n) n, group_concat(i.file_name, ', ') files FROM (SELECT ym, import_id, count(*) n FROM entries GROUP BY ym, import_id) x JOIN imports i ON i.id=x.import_id GROUP BY x.ym) c
      ON c.ym=m.ym ORDER BY m.ym`);
  const imports = () => all(`SELECT id, file_name file, row_count rows, date_from "from", date_to "to", imported_at at FROM imports WHERE status='ok' ORDER BY date_from, id`);
  function setMonths(list, included) { const st = db.prepare('UPDATE months SET included=? WHERE ym=?'); db.exec('BEGIN'); for (const m of list) st.run(included ? 1 : 0, m); db.exec('COMMIT'); }
  function setAllMonths(included) { db.prepare('UPDATE months SET included=?').run(included ? 1 : 0); }
  const getSetting = k => get('SELECT v FROM settings WHERE k=?', k)?.v ?? null;
  const setSetting = (k, v) => { db.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, v); };
  const logMail = (employee, to, subject, count, status, info) =>
    db.prepare('INSERT INTO mail_log(employee,to_addr,subject,error_count,status,info) VALUES(?,?,?,?,?,?)').run(employee, to, subject, count, status, info);
  const mailLog = () => all(`SELECT sent_at at, employee, to_addr "to", error_count count, status, CASE WHEN status='ok' THEN '' ELSE info END error FROM mail_log ORDER BY id DESC LIMIT 500`);
  // Trạng thái phân tích của các tháng trong kỳ rà soát
  function analysisStatus() {
    const P = reviewPeriod(), V = +RULES_VERSION;
    const ms = all(`SELECT ym, analyzed_ver v FROM months WHERE 1${P.from ? ` AND ym>='${P.from}'` : ''}${P.to ? ` AND ym<='${P.to}'` : ''} ORDER BY ym`);
    return { review: P, version: V, months: ms.length, pending: ms.filter(m => m.v !== V).map(m => ({ ym: m.ym, old: m.v != null })) };
  }
  const aggEmpty = () => !!get('SELECT 1 x FROM entries LIMIT 1') && (!require('./db').hasPartnerIdx(db) ||!get('SELECT 1 x FROM agg LIMIT 1') || !get('SELECT 1 x FROM ent_sum LIMIT 1')
    || String(getSetting('err_sum_n')) !== String(get('SELECT count(*) n FROM errors').n) || (!get('SELECT 1 x FROM err_doc LIMIT 1') && !!get('SELECT 1 x FROM errors LIMIT 1')));
  // Ngưỡng cảnh báo
  try { setConfig(JSON.parse(getSetting('thresholds') || '{}')); } catch (e) { /* mặc định */ }
  const getThresholds = () => ({ cfg: { ...CFG }, def: { ...CFG_DEFAULT } });
  function setThresholds(c) {
    setSetting('thresholds', JSON.stringify(c || {})); setConfig(c);
    db.prepare('UPDATE months SET analyzed_ver=NULL').run(); // ngưỡng đổi → cần phân tích lại
    return getThresholds();
  }
  // Sao lưu nóng an toàn (VACUUM INTO tạo bản sao nhất quán khi đang dùng)
  function backup(file) { db.prepare('VACUUM INTO ?').run(file); return file; }
  const D = deep.make(db, { INC, all, get, okYm });
  // BCTC dùng toàn bộ dữ liệu (không lọc tháng "đưa vào phân tích") để số liệu liên tục với sổ số dư
  const RECV = require('./recv').make(all, okYm);
  const PC = require('./partners').make(db, all, get, okYm);
  const FIN = require('./fin').make(all, okYm, '1', (f, t) => plBy(`'x'`, f, t, true)[0] || plRange('9999-01', '9999-01'), (q, ...a) => db.prepare(q).run(...a));
  const DM = require('./catalogs').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  const KQ = require('./kqkd').make(db, all, get, (q, ...a) => db.prepare(q).run(...a), okYm, (f, t) => plBy(`'x'`, f, t, true)[0] || null);
  const LC = require('./loccost').make(db, all, get, okYm);
  const TD = require('./tcdept').make(db, all, get, okYm);
  const BP = require('./budget').make(db, all);
  const OPR = require('./opres').make(db, all);
  const F353 = require('./fund353').make(db, all, get);
  const FK = require('./finkpi').make(db, all, get, KQ);
  let YE = null; const yest = () => YE || (YE = require('./yearest').make(() => plBy('e.ym', '0000-00', '9999-12', true), (k, d) => { const r = get(`SELECT v FROM settings WHERE k=?`, k); try { return r && r.v ? JSON.parse(r.v) : d; } catch { return d; } },
    (k, v) => db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES(?, ?)`).run(k, JSON.stringify(v)), () => ((get(`SELECT group_concat(k || '=' || v) n FROM data_ver`) || {}).n || ''), (f, t) => FIN.balanceSheet(f, t))); /* ước thực hiện năm */
  let ATC = null; const atc = () => ATC || (ATC = require('./atcbook').make(db, all)); /* sổ chi tiết TK × đối tượng × khoản mục */
  let GLB = null; const glb = () => GLB || (GLB = require('./glbook').make(db, all, get)); /* sổ cái (ledger) theo TK */
  let TXM = null; const txm = () => TXM || (TXM = require('./taxm').make(db, all, get)); /* tờ khai thuế tháng Timor-Leste */
  let ECL = null; const ecl = () => ECL || (ECL = require('./ecl').make(db, all, get)); /* dự phòng phải thu IFRS 9 & VAS */
  let TPY = null; const tpy = () => TPY || (TPY = require('./taxpay').make(db, all, get)); /* kiểm tra nộp thuế */
  let STK = null; const stk = () => STK || (STK = require('./statements').make(db, all, get)); /* tờ trình */
  let ERK = null; const erk = () => ERK || (ERK = require('./expreports').make(db, all, get)); /* expense report */
  let BDK = null; const bdk = () => BDK || (BDK = require('./bankdocs').make(db, all, get)); /* chứng từ chuyển tiền */
  let DCM = null; const dcm = () => DCM || (DCM = require('./dcmatch').make(db, all, get));
  let TBL = null; const tbl = () => TBL || (TBL = require('./tbal').make(db, all, get)); /* Trial balance theo ngày */
  let CPM = null; const cpm = () => CPM || (CPM = require('./cashproc').make(db, all, get)); /* quy trình thu – chi */
  let MGK = null; const mgk = () => MGK || (MGK = require('./mgkq').make(db, all, get, KQ)); /* KQKD quản trị nhiều đơn vị */
  let FSH = null; const fsh = () => FSH || (FSH = require('./fshist').make(db, all, get, IFR, persist('ifBuild', IFR.build))); /* lịch sử BCTC IFRS theo năm (tạo khi dùng: IFR khai báo sau) */
  const JV = require('./jvoucher').make(db, all, get);
  const BKS = require('./bankstmt').make(db, all, FIN);
  let CFB = null; const cfb = () => CFB || (CFB = require('./cfgbackup').make(db, all, get)); /* sao lưu / khôi phục cấu hình */
  let A35 = null; const a35 = () => A35 || (A35 = require('./acr335').make(db, all)); /* trích trước 335 – số dư theo đối tượng × khoản mục */
  let MCL = null; const mcl = () => MCL || (MCL = require('./monthclose').make(db, all, get, { todo: ym => todo(undefined, '', ym), jvList: () => JV.list(), a35: e => a35().report(e, '') })); /* việc tháng này – checklist khoá sổ */
  const TXA = require('./taxacc').make(db, all);
  const DTX = require('./dtax').make(db, all, FIN);
  const IFR = require('./ifrs').make(db, all, FIN, DTX, () => SL);
  // B01 (VAS): phần dài hạn của phải trả người bán / nợ thuê / vay lấy theo phân loại dài hạn ở trang BCTC IFRS (cùng năm của thời điểm lập).
  // Tính nặng (dựng TB + lịch nợ thuê) → bộ nhớ đệm bền: đổi khi dữ liệu hạch toán, số dài hạn nhập tay, cấu hình IFRS hoặc hợp đồng thuê thay đổi.
  { const ltC = new Map(); let ltP = null;
    const ltCalc = y => { const o = { pay: 0, lease: 0, bor: 0 }; try { for (const r of IFR.ltList(+y).rows) if (r.lt > 0.004) o[r.kind in o ? r.kind : 'pay'] += r.lt; } catch { } return o; };
    FIN.setLt(ym => { const y = +String(ym).slice(0, 4), sv = k => (get(`SELECT v FROM settings WHERE k=?`, k) || {}).v || '';
      let sc = ''; try { sc = (get(`SELECT count(*) || ':' || ifnull(max(rowid),0) n FROM site_contract`) || {}).n || ''; } catch { }
      const fp = [sv('ifrs_lt_' + y), sv('ifrs_cfg'), sc].join('#'), k = y + '|' + fp + '|' + ((get(`SELECT group_concat(k || '=' || v) n FROM data_ver`) || {}).n || '');
      if (ltC.has(k)) return ltC.get(k); ltP = ltP || persist('finLt', (yy, _fp) => ltCalc(yy), true); const o = ltP(y, fp);
      if (ltC.size > 20) ltC.clear(); ltC.set(k, o); return o; }); }
  const ST = require('./staff').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  let CSY = null; const csy = () => CSY || (CSY = require('./catsync').make(db, all, get, PC, ST, DM)); /* tự nhận diện danh mục mới sau khi nạp */
  const LLD = require('./landlord').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  const R88 = require('./recv1388').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  const INV = require('./inv1388').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  let _UE = null; const UE = () => _UE || (_UE = require('./unearned').make(db, all, get, (q, ...a) => db.prepare(q).run(...a)));
  const OI = require('./oinv').make(db, all, get, (q, ...a) => db.prepare(q).run(...a), FIN);
  const KH = require('./khnam').make(db, all, get, (q, ...a) => db.prepare(q).run(...a), FIN, PC);
  const GS = require('./gstc').make(db, all, get, (q, ...a) => db.prepare(q).run(...a), FIN, OI);
  const AS = require('./asset').make(db, all, get);
  const LG = require('./ledgerx').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  const AP = require('./ap331').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  const GR = require('./goodsrec').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  const PF = require('./payflow').make(db, all, FIN);
  const CX = require('./capex').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  const P242 = require('./prepaid242').make(db, all);
  const SL = require('./sitelease').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  const PI = require('./partnerinfo').make(db, all, get, (q, ...a) => db.prepare(q).run(...a));
  const ADV = require('./advance').make(db, all, get, (q, ...a) => db.prepare(q).run(...a), okYm);
  // Chi phí cố định định kỳ (thuê trạm, điện, xăng dầu, thuê văn phòng…) theo tháng × dòng B02 (giá vốn 62x/632, bán hàng 641, quản lý 642) – dùng cho dự báo
  const FXC = `CASE WHEN instr(e.type_of_cost,'_')>0 THEN substr(e.type_of_cost,1,instr(e.type_of_cost,'_')-1) ELSE e.type_of_cost END`;
  const fixedCosts = (codes) => { if (!codes.length) return []; const ph = codes.map(() => '?').join(','), out = new Map();
    for (const [side, sg] of [['debit', 1], ['credit', -1]]) for (const r of all(`SELECT e.ym, CASE WHEN e.acc_${side} LIKE '641%' THEN 'sell' WHEN e.acc_${side} LIKE '642%' THEN 'admin' ELSE 'cogs' END k, sum(e.amount) a FROM entries e
        WHERE (e.acc_${side} LIKE '62%' OR e.acc_${side} LIKE '632%' OR e.acc_${side} LIKE '641%' OR e.acc_${side} LIKE '642%') AND ${FXC} IN (${ph}) GROUP BY 1,2`, ...codes)) {
      const o = out.get(r.ym) || out.set(r.ym, { ym: r.ym, cogs: 0, sell: 0, admin: 0 }).get(r.ym); o[r.k] += sg * r.a; }
    return [...out.values()].sort((a, b) => a.ym.localeCompare(b.ym)); };
  const fixedGroups = () => [...LC.groups('location').map(g => ({ ...g, d: 'location' })), ...LC.groups('plate').map(g => ({ ...g, d: 'plate' }))];
  // Đầu tư TSCĐ (Nợ 211/213/241, không phải kết chuyển nội bộ giữa các TK tài sản) và khấu hao (Có 214) theo năm – cho dự báo dòng tiền
  const capexDep = () => { const m = new Map(), g = y => m.get(y) || m.set(y, { y, capex: 0, dep: 0 }).get(y);
    for (const r of all(`SELECT substr(ym,1,4) y, sum(amount) a FROM entries WHERE (acc_debit LIKE '211%' OR acc_debit LIKE '213%' OR acc_debit LIKE '241%') AND NOT (acc_credit LIKE '211%' OR acc_credit LIKE '213%' OR acc_credit LIKE '241%' OR acc_credit LIKE '214%') GROUP BY 1`)) g(r.y).capex += r.a;
    for (const r of all(`SELECT substr(ym,1,4) y, sum(amount) a FROM entries WHERE acc_credit LIKE '214%' AND NOT (acc_debit LIKE '211%' OR acc_debit LIKE '213%' OR acc_debit LIKE '214%') GROUP BY 1`)) g(r.y).dep += r.a;
    return [...m.values()].sort((a, b) => a.y.localeCompare(b.y)); };
  const FC = require('./forecast').make(FIN, () => months(), PC, { fixedCosts, fixedGroups, capexDep });
  const FA = require('./fieldadj').make(db, all, (q, ...a) => db.prepare(q).run(...a), okYm, FIN);
  // Điều chỉnh trường (hợp đồng / vị trí / biển số / mã tài sản) đã bổ sung giá trị → các lỗi "thiếu trường" tương ứng của bút toán chuyển "Đã khắc phục"
  const ADJ_RULES = { contract: ['AP3311_NO_CONTRACT', 'BIG_NO_REF'], location: ['RENT_NO_SITE'], plate: ['VEHICLE_NO_PLATE'], asset: ['ASSET_NO_CODE'] };
  const ADJ_NAME = { contract: 'Hợp đồng', location: 'Mã vị trí', plate: 'Biển số xe', asset: 'Mã tài sản' };
  function markAdjFixed(ids) { const L = [];
    for (const [f, rules] of Object.entries(ADJ_RULES)) {
      const w = ids ? ` AND a.id IN (${ids.map(() => '?').join(',')})` : '';
      for (const x of all(`SELECT er.err_key key, er.rule, er.doc, a.value v FROM field_adj a JOIN errors er ON er.entry_id=a.id WHERE a.field=? AND ifnull(a.value,'')<>'' AND er.rule IN (${rules.map(() => '?').join(',')}) AND coalesce(er.st,'open') IN ('open','doing')${w}`, f, ...rules, ...(ids || [])))
        L.push({ key: x.key, rule: x.rule, doc: x.doc, status: 'fixed', note: `Đã điều chỉnh ${ADJ_NAME[f]}: ${x.v}` }); }
    return L.length ? setReviews(L) : 0; }
  db.exec(`CREATE TABLE IF NOT EXISTS err_manual(err_key TEXT PRIMARY KEY, entry_id INTEGER, rule TEXT, sev TEXT, msg TEXT, note TEXT, at TEXT)`);
  // lỗi ghi nhận thủ công (VD rà soát thấy chọn sai dòng tiền) → đưa vào danh sách lỗi của người nhập, trạng thái "Đã khắc phục" (đã sửa bằng điều chỉnh)
  function addManual(list, rule = 'CF_MANUAL', sev = 'M', status = 'fixed') { let n = 0; const inc = db.prepare('INSERT INTO err_sum VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET n=n+excluded.n'), docs = new Set();
    db.exec('BEGIN'); try {
      for (const x of list) { const e = get(`SELECT id, ym, created_by u, department dept, document_no doc, acc_debit dr, acc_credit cr FROM entries WHERE id=?`, +x.id); if (!e) continue; const key = `M|${rule}|${e.id}`;
        db.prepare(`INSERT OR REPLACE INTO err_manual(err_key, entry_id, rule, sev, msg, note, at) VALUES(?,?,?,?,?,?,datetime('now','localtime'))`).run(key, e.id, rule, sev, x.msg, x.note || '');
        const old = get(`SELECT count(*) n FROM errors WHERE err_key=?`, key).n;
        if (!old) { const dm = require('./rules').domOf(rule, e.dr, e.cr); db.prepare('INSERT INTO errors(entry_id, rule, sev, msg, err_key, ym, u, dept, doc, st, dom) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(e.id, rule, sev, x.msg, key, e.ym, e.u, e.dept, e.doc, status, dm); inc.run(e.ym || '', rule, sev, status, e.u || '', e.dept || '', dm, 1); }
        else db.prepare('UPDATE errors SET msg=? WHERE err_key=?').run(x.msg, key);
        db.prepare(`INSERT INTO reviews(err_key,rule,document_no,status,note,snapshot,updated_at) VALUES(?,?,?,?,?,?,datetime('now','localtime')) ON CONFLICT(err_key) DO UPDATE SET note=excluded.note, updated_at=excluded.updated_at`).run(key, rule, e.doc, status, x.note || '', '');
        docs.add(e.doc); n++; }
      require('./db').refreshErrDoc(db, docs); db.exec('COMMIT'); } catch (er) { db.exec('ROLLBACK'); throw er; }
    return n; }
  const RS = require('./rules');
  const faSetMark = (items, field, value, note, opt = {}) => { const r = FA.set(items, field, value, note);
    try { if (ADJ_RULES[field]) r.fixed = markAdjFixed([].concat(items || []).map(x => +x.id).filter(Boolean));
      else if (field === 'cf' && String(value || '').trim()) { const ids = [].concat(items || []).map(x => +x.id).filter(Boolean);
        if (ids.length) { const L = all(`SELECT err_key key, rule, doc FROM errors WHERE entry_id IN (${ids.map(() => '?').join(',')}) AND rule IN ('CF_WRONG','CF_MISSING') AND coalesce(st,'open') IN ('open','doing')`, ...ids).map(x => ({ ...x, status: 'fixed', note: 'Đã điều chỉnh loại dòng tiền: ' + value })); r.fixed = L.length ? setReviews(L) : 0; }
        // ghi nhận lỗi "chọn sai dòng tiền" cho người nhập (chỉ dòng đã có Cashflow trên ERP và khác mã mới)
        if (opt.logErr) { const M = [].concat(items || []).filter(x => x.id && String(x.cf || '').trim() && RS.cfCode(x.cf) !== value).map(x => ({ id: x.id, msg: `Chọn "${String(x.cf).slice(0, 60)}" – đúng: ${value}${opt.name ? ' ' + opt.name : ''}`, note: note || 'Rà soát thủ công dòng tiền' }));
          r.logged = M.length ? addManual(M) : 0; } } } catch (er) { r.logErr = String(er.message || er); } return r; };
  const faAssetImportMark = (...a) => { const r = FA.assetImport(...a); try { r.fixed = markAdjFixed(null); } catch { } return r; };
  // Dòng huỷ trích cho các khoản đã chọn: đảo các dòng trích (Có 335) theo đúng TK, đối tượng, khoản mục; phân bổ số còn treo từ dòng trích mới nhất trở về trước
  // Dòng trích trước của một kỳ dịch vụ (làm mẫu lập trích kỳ mới) + đánh dấu khoản đã có trích ở kỳ đích
  function accrualSource(per, target, acc = '') {
    const G = require('./accrual').match(all, { acc }).groups, has = new Set(G.filter(g => g.per === target && g.accrued > 0).map(g => g.p + '|' + g.t)), ids = [];
    for (const g of G) if (g.per === per) ids.push(...g.accIds);
    const pers = [...new Set(G.filter(g => g.accrued > 0).map(g => g.per))].sort().reverse();
    if (!ids.length) return { pers, rows: [] };
    const rows = [];
    for (let i = 0; i < ids.length; i += 500) { const c = ids.slice(i, i + 500);
      rows.push(...all(`SELECT id, document_no doc, account_date d, acc_debit_name drName, acc_credit_name crName, amount a, partner_debit bp, partner_credit bpCr, type_of_cost t, description ds,
        department_sub deptSub, group_cost grpCost, services, location, project, currency, created_by u FROM entries WHERE id IN (${c.map(() => '?').join(',')}) ORDER BY partner_credit, type_of_cost, id`, ...c)); }
    return { pers, rows: rows.map(r => ({ ...r, per, dup: has.has((r.bpCr || '') + '|' + (r.t || '')) })) };
  }
  function accrualLinesByIds(ids) { return ids.length ? all(`SELECT id, document_no doc, account_date d, due_date due, acc_debit_name drName, acc_credit_name crName, amount a, partner_debit bp, partner_credit bpCr, type_of_cost t,
    description ds, department_sub deptSub, group_cost grpCost, services, location, project, currency FROM entries WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : []; }
  // huỷ trích từ trang Trích trước 335: items [{id, rev}] – rev = số còn lại chưa huỷ của bút toán trích
  function a35RevLines(items) { const M = new Map((items || []).filter(x => +x.id && +x.rev > 0.005).map(x => [+x.id, Math.round(+x.rev * 100) / 100])); if (!M.size) return [];
    const ids = [...M.keys()], out = [];
    for (let i = 0; i < ids.length; i += 500) { const c = ids.slice(i, i + 500);
      out.push(...all(`SELECT id, document_no doc, account_date d, due_date due, acc_debit_name drName, acc_credit_name crName, acc_debit dr, acc_credit cr, amount a, partner_debit bp, partner_credit bpCr, type_of_cost t,
        description ds, description_parent dsp, department dept, department_sub deptSub, group_cost grpCost, services, location, project, currency FROM entries WHERE id IN (${c.map(() => '?').join(',')})`, ...c)); }
    // bút toán thuế (nhà thầu…) cùng số chứng từ: huỷ cả chứng từ ⇒ kèm mọi dòng có TK 333 của các chứng từ đã chọn, huỷ toàn bộ số tiền
    const docs = [...new Set(out.map(r => r.doc).filter(Boolean))], tax = [];
    for (let i = 0; i < docs.length; i += 500) { const c = docs.slice(i, i + 500);
      tax.push(...all(`SELECT id, document_no doc, account_date d, due_date due, acc_debit_name drName, acc_credit_name crName, acc_debit dr, acc_credit cr, amount a, partner_debit bp, partner_credit bpCr, type_of_cost t,
        description ds, description_parent dsp, department dept, department_sub deptSub, group_cost grpCost, services, location, project, currency FROM entries
        WHERE document_no IN (${c.map(() => '?').join(',')}) AND (acc_debit LIKE '333%' OR acc_credit LIKE '333%') AND amount<>0`, ...c).filter(r => !M.has(r.id)).map(r => ({ ...r, rev: Math.round(r.a * 100) / 100, tax: true }))); }
    // bút toán thuế ghi Nợ 335 (trừ thẳng vào số trích) cùng chứng từ đã làm giảm số còn lại của dòng trích ⇒ huỷ kèm thì dòng trích phải huỷ đủ phần đó
    const R0 = out.map(r => ({ ...r, rev: M.get(r.id) }));
    for (const t of tax) if (String(t.dr || '').startsWith('335')) { const c = R0.filter(r => r.doc === t.doc && r.cr === t.dr), g = c.find(r => r.bpCr === t.bp && r.rev < r.a - 0.005) || c.find(r => r.rev < r.a - 0.005);
      if (g) g.rev = Math.round(Math.min(g.a, g.rev + t.a) * 100) / 100; }
    return R0.concat(tax).map(r => ({ ...r, drName: r.drName || r.dr, crName: r.crName || r.cr })).sort((p, q) => String(p.doc).localeCompare(String(q.doc)) || !!p.tax - !!q.tax || p.id - q.id); }
  function reversalLines(keys, acc = '') {
    const want = new Set(keys), out = [];
    for (const g of require('./accrual').match(all, { acc }).groups) {
      if (!want.has(g.key) || g.remain <= 0.005 || !g.accIds.length) continue;
      const rows = all(`SELECT id, document_no doc, account_date d, due_date due, acc_debit_name drName, acc_credit_name crName, amount a, partner_debit bp, partner_credit bpCr, type_of_cost t,
          description ds, description_parent dsp, department_sub deptSub, group_cost grpCost, services, location, project, currency, contract, invoice inv, product FROM entries WHERE id IN (${g.accIds.map(() => '?').join(',')}) ORDER BY account_date DESC, id DESC`, ...g.accIds);
      let left = Math.round(g.remain * 100) / 100;
      for (const r of rows) { if (left <= 0.005) break; const v = Math.min(left, r.a); left = Math.round((left - v) * 100) / 100; out.push({ ...r, rev: Math.round(v * 100) / 100, key: g.key, per: g.per, users: g.users }); }
    }
    return out;
  }
  const stats = () => get(`SELECT (SELECT count(*) FROM entries) entries, (SELECT count(*) FROM errors) errors, (SELECT count(*) FROM months WHERE included=1) monthsOn, (SELECT count(*) FROM months) months`);

  // Tra cứu bút toán: tìm tự do (mọi trường) + lọc theo trường cụ thể
  // Số tiền dùng cho mọi báo cáo: 'src' = Source Amount (mặc định), 'acc' = Accounted Amount. Đổi cài đặt → cập nhật cột amount của dữ liệu đã nạp và dựng lại sổ tổng hợp.
  const amountBasis = () => { const v = (get(`SELECT v FROM settings WHERE k='amount_basis'`) || {}).v; const n = get(`SELECT count(*) n FROM entries WHERE amount_src IS NOT NULL OR amount_acc IS NOT NULL`).n, t = get(`SELECT count(*) n FROM entries`).n, d = get(`SELECT count(*) n FROM entries WHERE amount_src IS NOT NULL AND amount_acc IS NOT NULL AND abs(amount_src-amount_acc)>0.005`).n; return { basis: v === 'acc' ? 'acc' : 'src', withBoth: n, total: t, diff: d }; };
  function setAmountBasis(b) { b = b === 'acc' ? 'acc' : 'src'; db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES('amount_basis', ?)`).run(b);
    const r = db.prepare(b === 'acc' ? `UPDATE entries SET amount=coalesce(amount_acc, amount_src, amount) WHERE amount_acc IS NOT NULL OR amount_src IS NOT NULL` : `UPDATE entries SET amount=coalesce(amount_src, amount_acc, amount) WHERE amount_acc IS NOT NULL OR amount_src IS NOT NULL`).run();
    require('./db').rebuildAgg(db); if (r.changes) db.exec(`UPDATE months SET analyzed_ver=NULL`); // số tiền đổi → cần phân tích lại các quy tắc rà soát
    return { ...amountBasis(), changed: r.changes }; }
  function entrySearch(o = {}) {
    const W = [], A = [], like = (cols, v) => { W.push('(' + cols.map(c => `${c} LIKE ?`).join(' OR ') + ')'); cols.forEach(() => A.push('%' + v + '%')); };
    const T = ['document_no', 'description', 'partner_debit', 'partner_credit', 'contract', 'location', 'plate', 'created_by', 'invoice', 'advance_request', 'bts_site', 'project', 'department', 'acc_debit', 'acc_credit'];
    for (const w of String(o.q || '').trim().split(/\s+/).filter(Boolean)) { const n = +w.replace(/,/g, ''); if (/^-?[\d,]+(\.\d+)?$/.test(w) && Number.isFinite(n)) { W.push('(abs(amount-?)<0.005 OR ' + T.map(c => `${c} LIKE ?`).join(' OR ') + ')'); A.push(n, ...T.map(() => '%' + w + '%')); } else like(T, w); }
    const F = { cb: ['code_booking'], doc: ['document_no'], desc: ['description'], bp: ['partner_debit', 'partner_credit'], contract: ['contract'], loc: ['location', 'bts_site'], plate: ['plate'], user: ['created_by'], acc: ['acc_debit', 'acc_credit'], inv: ['invoice'], adv: ['advance_request'] };
    for (const k in F) if (String(o[k] || '').trim()) like(F[k], String(o[k]).trim());
    // Tài khoản Nợ / Có (theo đầu số) và đối tượng Nợ / Có; gõ "trống" (hoặc "=", "blank") = đối tượng để trống
    const BL = v => /^(\(?trống\)?|blank|empty|=|-)$/i.test(v);
    for (const [k, c] of [['accDr', 'acc_debit'], ['accCr', 'acc_credit']]) { const v = String(o[k] || '').trim(); if (v) { W.push(`${c} LIKE ?`); A.push(v + '%'); } }
    for (const [k, c] of [['bpDr', 'partner_debit'], ['bpCr', 'partner_credit']]) { const v = String(o[k] || '').trim(); if (!v) continue; if (BL(v)) W.push(`ifnull(${c},'')=''`); else { W.push(`${c} LIKE ?`); A.push('%' + v + '%'); } }
    if (o.amtMin !== '' && o.amtMin != null && Number.isFinite(+o.amtMin)) { W.push('amount>=?'); A.push(+o.amtMin); }
    if (o.amtMax !== '' && o.amtMax != null && Number.isFinite(+o.amtMax)) { W.push('amount<=?'); A.push(+o.amtMax); }
    if (o.from) { W.push('account_date>=?'); A.push(o.from); } if (o.to) { W.push('account_date<=?'); A.push(o.to + ' 99'); }
    if (!W.length) return { rows: [], n: 0 };
    const lim = Math.min(+o.limit || 500, 3000), wh = W.join(' AND ');
    const rows = all(`SELECT id, account_date d, document_no doc, code_booking cb, amount_src asrc, amount_acc aacc, acc_debit dr, acc_credit cr, partner_debit pd, partner_credit pc, amount a, description ds, contract, location loc, plate, created_by u, department dept FROM entries WHERE ${wh} ORDER BY account_date DESC, id DESC LIMIT ${lim}`, ...A);
    const n = rows.length < lim ? rows.length : get(`SELECT count(*) n FROM entries WHERE ${wh}`, ...A).n;
    return { rows, n, lim, sum: rows.reduce((x, r) => x + r.a, 0) };
  }
  // Chuyển phòng ban theo quy tắc khoản mục: lấy bút toán của các nhóm đã chọn ở phía máy chủ rồi ghi điều chỉnh (không đẩy hàng chục nghìn dòng qua giao diện)
  const tdApply = (from, to, pairs, note) => { let n = 0; for (const [target, rows] of TD.rowsOf(from, to, pairs)) for (let i = 0; i < rows.length; i += 5000) n += faSetMark(rows.slice(i, i + 5000), 'dept', target, note || '').n || 0; return { n }; };

  // ===== Giữ mọi điều chỉnh / đánh dấu của người dùng khi nạp lại dữ liệu (id bút toán đổi) =====
  // Bảng khoá theo id bút toán: thêm cột chữ ký nội dung (sig) + trigger tự điền khi ghi; sau mỗi lần nạp gắn lại id theo chữ ký.
  const SIGX = id => `(SELECT document_no||'|'||account_date||'|'||acc_debit||'|'||acc_credit||'|'||cast(round(coalesce(amount_acc,amount)*100) AS INTEGER)||'|'||ifnull(partner_debit,'')||'|'||ifnull(partner_credit,'') FROM entries WHERE id=${id})`;
  // ---- Kết quả tính sẵn bền vững (giữ qua lần mở app sau): khoá = tên hàm + tham số; hợp lệ khi "phiên bản dữ liệu" không đổi.
  // Phiên bản dữ liệu = id bút toán lớn nhất + lần nạp + số lần sửa / xoá bút toán (trigger) + số lệnh ghi từ giao diện + tháng được phân tích + cài đặt.
  try { db.exec(`CREATE TABLE IF NOT EXISTS qcache(k TEXT PRIMARY KEY, dv TEXT, v TEXT, at TEXT);
    CREATE TABLE IF NOT EXISTS data_ver(k TEXT PRIMARY KEY, v INTEGER); INSERT OR IGNORE INTO data_ver(k, v) VALUES('e', 0), ('w', 0);
    CREATE TRIGGER IF NOT EXISTS tg_dv_eu AFTER UPDATE ON entries BEGIN UPDATE data_ver SET v=v+1 WHERE k='e'; END;
    CREATE TRIGGER IF NOT EXISTS tg_dv_ed AFTER DELETE ON entries BEGIN UPDATE data_ver SET v=v+1 WHERE k='e'; END;`); } catch { }
  const dataVer = (eOnly) => { try { const g = q => (all(q)[0] || {}).v ?? '';
    return [g(`SELECT max(id) v FROM entries`), g(`SELECT max(id) || ':' || count(*) v FROM imports`), g(`SELECT group_concat(k || '=' || v) v FROM data_ver${eOnly ? " WHERE k='e'" : ''}`),
      g(`SELECT group_concat(ym) v FROM (SELECT ym FROM months WHERE included=1 ORDER BY ym)`), eOnly ? '' : g(`SELECT count(*) || ':' || sum(length(v)) || ':' || group_concat(substr(v,1,8)) v FROM settings`)].join('|'); } catch { return String(Math.random()); } };
  const bumpVer = () => { try { db.prepare(`UPDATE data_ver SET v=v+1 WHERE k='w'`).run(); } catch { } };
  // eOnly: kết quả chỉ phụ thuộc bút toán → thao tác ghi khác (đánh dấu, cài đặt…) không làm mất đệm
  const persist = (name, fn, eOnly) => (...args) => { const rf = args[0] && typeof args[0] === 'object' && args[0].refresh, k = name + '\u0000' + JSON.stringify(args, (kk, v) => kk === 'refresh' ? undefined : v), dv = dataVer(eOnly);
    // refresh: true (nút tính lại) → bỏ qua kết quả lưu sẵn, tính mới rồi lưu đè
    if (!rf) try { const r = get(`SELECT dv, v FROM qcache WHERE k=?`, k); if (r && r.dv === dv) return JSON.parse(r.v); } catch { }
    const v = fn(...args);
    try { db.prepare(`INSERT OR REPLACE INTO qcache(k, dv, v, at) VALUES(?,?,?,datetime('now','localtime'))`).run(k, dv, JSON.stringify(v)); db.prepare(`DELETE FROM qcache WHERE k IN (SELECT k FROM qcache ORDER BY at DESC LIMIT -1 OFFSET 300)`).run(); } catch { }
    return v; };
  const KEEP = [['lg_line', 'id'], ['r1388_wrong', 'id'], ['r1388_exempt', 'id'], ['err_manual', 'entry_id'], ['dim_mark', 'id'], ['fa_ok', 'id'], ['tax_period', 'id'], ['tax_auto', 'id']];
  for (const [t, c] of KEEP) { try {
    if (!all(`PRAGMA table_info(${t})`).length) continue;
    if (!all(`PRAGMA table_info(${t})`).some(x => x.name === 'sig')) db.exec(`ALTER TABLE ${t} ADD COLUMN sig TEXT`);
    db.exec(`CREATE TRIGGER IF NOT EXISTS tg_keep_${t}_i AFTER INSERT ON ${t} WHEN NEW.sig IS NULL AND NEW.${c} IS NOT NULL BEGIN UPDATE ${t} SET sig=${SIGX('NEW.' + c)} WHERE rowid=NEW.rowid; END;
      CREATE TRIGGER IF NOT EXISTS tg_keep_${t}_u AFTER UPDATE OF ${c} ON ${t} WHEN NEW.${c} IS NOT NULL AND EXISTS(SELECT 1 FROM entries WHERE id=NEW.${c}) BEGIN UPDATE ${t} SET sig=${SIGX('NEW.' + c)} WHERE rowid=NEW.rowid; END;`);
    db.exec(`UPDATE ${t} SET sig=${SIGX(t + '.' + c)} WHERE sig IS NULL AND ${c} IS NOT NULL AND EXISTS(SELECT 1 FROM entries e WHERE e.id=${t}.${c})`);
  } catch { } }
  function rebindKeep() { let n = 0;
    for (const [t, c] of KEEP) { try {
      for (const x of all(`SELECT k.rowid r, k.sig FROM ${t} k LEFT JOIN entries e ON e.id=k.${c} WHERE e.id IS NULL AND k.sig IS NOT NULL AND k.${c} IS NOT NULL`)) { const [doc, d, dr, cr, cents, bp, bpCr] = String(x.sig).split('|');
        const e = all(`SELECT id FROM entries WHERE document_no=? AND account_date=? AND acc_debit=? AND acc_credit=? AND round(coalesce(amount_acc,amount)*100)=? AND ifnull(partner_debit,'')=? AND ifnull(partner_credit,'')=? LIMIT 1`, doc, d, dr, cr, +cents, bp, bpCr)[0];
        if (e) { try { db.prepare(`UPDATE ${t} SET ${c}=? WHERE rowid=?`).run(e.id, x.r); n++; } catch { } } }
    } catch { } }
    return n; }
  // Điều chỉnh / đánh dấu không còn khớp bút toán nào (bút toán đã bị xoá hoặc sửa trên ERP rồi nạp lại)
  const ORPH = [['field_adj', 'id', 'Điều chỉnh dữ liệu', r => `${r.field}: ${r.value ?? ''}`], ['fa_ok', 'id', 'Xác nhận dòng tiền đúng', r => r.cf || ''], ['lg_line', 'id', 'Đối chiếu sổ chi tiết', r => `${r.acc || ''} ${r.status || ''} ${r.note || ''}`],
    ['dim_mark', 'id', 'Đánh dấu chi phí vị trí / biển số', r => `${r.dim || ''}: ${r.st || ''} ${r.note || ''}`], ['tax_period', 'id', 'Kỳ thuế', r => `${r.period || ''} ${r.note || ''}`], ['r1388_wrong', 'id', 'Phải thu 1388 – sai đối tượng', r => `${r.to_bp || ''} ${r.note || ''}`],
    ['r1388_exempt', 'id', 'Phải thu 1388 – miễn theo dõi', r => r.note || ''], ['adv_backup', 'id', 'Tạm ứng dự phòng', r => r.note || ''], ['err_manual', 'entry_id', 'Lỗi ghi nhận thủ công', r => r.msg || '']];
  function orphanAdj() { const out = [], has = t => !!get(`SELECT 1 x FROM sqlite_master WHERE type='table' AND name=?`, t);
    for (const [t, c, lab, info] of ORPH) { if (!has(t)) continue; const cols = all(`PRAGMA table_info(${t})`).map(x => x.name);
      for (const r of all(`SELECT k.rowid _r, k.* FROM ${t} k LEFT JOIN entries e ON e.id=k.${c} WHERE k.${c} IS NOT NULL AND e.id IS NULL${t === 'r1388_exempt' ? " AND k.kind='e'" : ''}`)) {
        const sg = String(r.sig || '').split('|'); out.push({ t, r: r._r, lab, sigRaw: r.sig || '', doc: r.doc || sg[0] || '', d: r.d || sg[1] || '', acc: sg[2] ? `${sg[2]} / ${sg[3]}` : '', a: sg[4] ? +sg[4] / 100 : null, info: info(r), at: r.updated_at || r.at || '' }); } }
    // điều chỉnh dòng tiền / bên liên quan khoá theo chữ ký nội dung
    const sigSet = docs => { const S = new Set(); for (let i = 0; i < docs.length; i += 400) { const c = docs.slice(i, i + 400);
        for (const e of all(`SELECT document_no||'|'||account_date||'|'||acc_debit||'|'||acc_credit||'|'||cast(round(coalesce(amount_acc,amount)*100) AS INTEGER)||'|'||ifnull(partner_debit,'')||'|'||ifnull(partner_credit,'') s, document_no d FROM entries WHERE document_no IN (${c.map(() => '?').join(',')})`, ...c)) { S.add(e.s); S.add('d:' + e.d); } } return S; };
    for (const [t, pre, lab] of [['cf_adj', 'c:', 'Điều chỉnh dòng tiền'], ['ig_adj', 'r:', 'Bên liên quan – loại / gán lại giao dịch']]) { if (!has(t)) continue;
      const L = all(`SELECT rowid _r, * FROM ${t}`), S = sigSet([...new Set(L.map(x => x.doc).filter(Boolean))]);
      for (const x of L) { const sg = String(x.sig || ''); const ok = sg.startsWith('d:') ? S.has(sg) : S.has(sg.slice(2)); if (ok) continue; const p = sg.slice(2).split('|');
        out.push({ t, r: x._r, lab, sigRaw: sg.startsWith('d:') ? '' : sg.slice(2), doc: x.doc || p[0] || '', d: x.d || p[1] || '', acc: p[2] ? `${p[2]} / ${p[3]}` : '', a: p[4] ? +p[4] / 100 : x.a, info: t === 'cf_adj' ? `→ mã ${x.code}${x.note ? ' · ' + x.note : ''}` : `${x.action === 'out' ? 'Loại khỏi nội bộ' : 'Gán lại → ' + (x.to_key || '')}${x.note ? ' · ' + x.note : ''}`, at: x.updated_at || '' }); } }
    return out.sort((a, b) => String(b.at).localeCompare(String(a.at))); }
  // Gắn tay / tự gắn điều chỉnh mồ côi vào bút toán hiện có: ứng viên chấm điểm theo chứng từ, TK, số tiền, ngày, đối tượng
  const SIGQ = `document_no||'|'||account_date||'|'||acc_debit||'|'||acc_credit||'|'||cast(round(coalesce(amount_acc,amount)*100) AS INTEGER)||'|'||ifnull(partner_debit,'')||'|'||ifnull(partner_credit,'')`;
  function orphanCands(x, n = 5) { const p = { doc: x.doc || '', d: x.d || '', ym: String(x.d || '').slice(0, 7) }, [, , dr, cr, cents, bp, bpCr] = String(x.sigRaw || '').split('|');
    const acc = String(x.acc || '').split(' / '), DR = dr || acc[0] || '', CR = cr || acc[1] || '', A = cents ? +cents : x.a != null ? Math.round(x.a * 100) : null;
    const busy = new Set(); try { const c = (ORPH.find(o => o[0] === x.t) || [])[1]; if (c) for (const r of all(`SELECT ${c} id FROM ${x.t}${x.t === 'field_adj' ? ` WHERE field=(SELECT field FROM field_adj WHERE rowid=${+x.r})` : ''}`)) busy.add(r.id); } catch { } // bút toán đã có điều chỉnh cùng loại
    const L = all(`SELECT id, document_no doc, line_no ln, account_date d, acc_debit dr, acc_credit cr, coalesce(amount_acc,amount) a, partner_debit bp, partner_credit bpCr, description ds, created_by u FROM entries
        WHERE ym=? AND (document_no=? OR (acc_debit=? AND acc_credit=?) OR (account_date=? AND round(coalesce(amount_acc,amount)*100)=?)) LIMIT 3000`, p.ym, p.doc, DR, CR, p.d, A ?? -1);
    return L.map(e => { let sc = 0; if (e.doc === p.doc) sc += 3; if (e.dr === DR && e.cr === CR) sc += 2; if (A != null && Math.round(e.a * 100) === A) sc += 3; else if (A != null && Math.abs(e.a * 100 - A) <= Math.max(100, Math.abs(A) * 0.01)) sc += 1;
        if (e.d === p.d) sc += 1; if ((bp || bpCr) && (e.bp || '') === (bp || '') && (e.bpCr || '') === (bpCr || '')) sc += 2;
        // cùng toàn bộ nội dung (ngày, TK, số tiền, đối tượng) chỉ khác số chứng từ / line → rất có thể là bút toán bị đổi số
        if (e.doc !== p.doc && e.d === p.d && e.dr === DR && e.cr === CR && A != null && Math.round(e.a * 100) === A && (e.bp || '') === (bp || '') && (e.bpCr || '') === (bpCr || '')) sc += 3;
        if (e.doc !== p.doc && p.doc && e.doc && (String(e.doc).startsWith(p.doc) || p.doc.startsWith(String(e.doc)))) sc += 1;
        if (busy.has(e.id)) sc -= 3; return { ...e, sc }; })
      .filter(e => e.sc >= 4).sort((a, b) => b.sc - a.sc || String(a.doc).localeCompare(String(b.doc))).slice(0, n); }
  function orphanAttach(x, id) { const ok = new Set([...ORPH.map(o => o[0]), 'cf_adj', 'ig_adj']); if (!ok.has(x.t)) throw new Error('Loại điều chỉnh không hợp lệ');
    const e = get(`SELECT ${SIGQ} s, document_no doc, account_date d, acc_debit dr, acc_credit cr, coalesce(amount_acc,amount) a, partner_debit bp, partner_credit bpCr, ym FROM entries WHERE id=?`, +id); if (!e) throw new Error('Không tìm thấy bút toán');
    if (x.t === 'cf_adj') return { n: db.prepare(`UPDATE OR REPLACE cf_adj SET sig=?, doc=?, d=?, dr=?, cr=?, a=?, bp=?, bpCr=?, ym=? WHERE rowid=?`).run('c:' + e.s, e.doc, e.d, e.dr, e.cr, e.a, e.bp, e.bpCr, e.ym, +x.r).changes };
    if (x.t === 'ig_adj') { const g = get(`SELECT sig FROM ig_adj WHERE rowid=?`, +x.r); const ns = String(g && g.sig || '').startsWith('d:') ? 'd:' + e.doc : 'r:' + e.s; return { n: db.prepare(`UPDATE OR REPLACE ig_adj SET sig=?, doc=?, d=?, a=? WHERE rowid=?`).run(ns, e.doc, e.d, e.a, +x.r).changes }; }
    const c = ORPH.find(o => o[0] === x.t)[1], cols = all(`PRAGMA table_info(${x.t})`).map(z => z.name);
    const n = db.prepare(`UPDATE OR REPLACE ${x.t} SET ${c}=?${cols.includes('sig') ? ', sig=?' : ''}${x.t === 'r1388_exempt' ? ", k='e:'||?" : ''} WHERE rowid=?`).run(+id, ...(cols.includes('sig') ? [e.s] : []), ...(x.t === 'r1388_exempt' ? [+id] : []), +x.r).changes;
    return { n }; }
  function orphanAuto() { let n = 0, skip = 0; for (const x of orphanAdj()) { const C = orphanCands(x, 2); if (C.length && C[0].sc >= 10 && (!C[1] || C[1].sc <= C[0].sc - 3)) { try { n += orphanAttach(x, C[0].id).n; } catch { skip++; } } else skip++; } return { n, skip }; }
  const orphanDel = items => { let n = 0; const ok = new Set([...ORPH.map(x => x[0]), 'cf_adj', 'ig_adj']); for (const x of [].concat(items || [])) if (ok.has(x.t)) n += db.prepare(`DELETE FROM ${x.t} WHERE rowid=?`).run(+x.r).changes; return { n }; };
  const walCheckpoint = () => { try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch { } return true; };
  // Tóm tắt thuyết minh bên liên quan năm Y (B09 VII.1 và Notes IFRS – IAS 24): số dư trình bày theo bản chất (dư ngược chiều chuyển sang phía kia)
  function rpSum(Y) { try { const r = PC.rpNote(String(Y), false), z = { thu: 0, tra: 0 };
      const sal = t => t ? t.salesNet : 0, svc = t => t ? t.buy627 + t.buy641 + t.buy642 + t.buyExpO : 0, gds = t => t ? t.buyGoods + t.buyAsset : 0, Z = v => Math.abs(v || 0) > 0.004;
      const cos = r.cos.map(o => ({ company: o.company, rel: o.note || 'Công ty trong cùng tập đoàn', pass: o.pass,
        person: !!o.person, tx: Object.fromEntries([String(Y), r.prev].map(y => [y, { sal: sal(o.tx && o.tx[y]), svc: svc(o.tx && o.tx[y]), gds: gds(o.tx && o.tx[y]), oth: (o.tx && o.tx[y] && o.tx[y].other) || 0 }])),
        bal: Object.fromEntries([String(Y), r.prev].map(y => [y, o.bal ? (b => ({ thu: Math.max(0, b.thu) + Math.max(0, -b.tra), tra: Math.max(0, b.tra) + Math.max(0, -b.thu), adv: b.thu < -0.004 || b.tra < -0.004 }))(o.bal[y]) : z])) }))
        .filter(o => o.person || [String(Y), r.prev].some(y => Z(o.tx[y].sal) || Z(o.tx[y].svc) || Z(o.tx[y].gds) || Z(o.tx[y].oth) || Z(o.bal[y].thu) || Z(o.bal[y].tra)));
      return { year: String(Y), prev: r.prev, cos, excluded: (r.excluded || []).length }; } catch (e) { return { year: String(Y), err: e.message, cos: [] }; } }
  // Notes IFRS: IAS 24 + IFRS 7 (rủi ro tín dụng: ma trận ECL, giai đoạn, tập trung khách hàng, dự phòng trên sổ)
  function ifRiskNotes(y) { y = String(y); const out = { year: y, rp: rpSum(y) };
    try { const R = ecl().report({ asOf: y + '-12-31' }), tot = R.tot.bal || 0, top = R.rows.slice().sort((a, b) => b.bal - a.bal);
      let km = new Map(); try { km = PC.kindMap().map; } catch { }
      const PP = new Set((PC.rpPersons ? PC.rpPersons() : []).map(x => x.p)), rpBal = R.rows.filter(x => { const c = km.get(x.p); return (c && c.kind === 'NB') || PP.has(x.p); }).reduce((q, x) => q + x.bal, 0);
      out.credit = { asOf: R.asOf, accs: R.accs, tot, ecl: R.tot.ifrs, book: R.book, provAcc: R.provAcc, ib: R.ib.map(b => ({ name: b.name, bal: b.bal, ecl: b.ecl, rate: b.rate })), stages: R.stages,
        top5: top.slice(0, 5).map(x => ({ p: x.p, a: x.a, bal: x.bal, pc: tot ? x.bal / tot : 0 })), top5pc: tot ? top.slice(0, 5).reduce((q, x) => q + x.bal, 0) / tot : 0, n: R.rows.length, rpBal, rpPc: tot ? rpBal / tot : 0 };
    } catch (e) { out.credit = { err: e.message }; }
    try { out.kmp = JSON.parse(getSetting('b09Info') || 'null') || {}; } catch { out.kmp = {}; }
    return out; }
  return { a35Report: (asOf, acc) => a35().report(asOf, acc), a35Detail: (asOf, acc, p) => a35().detail(asOf, acc, p), a35Accs: () => a35().accs(), atcReport: o => atc().report(o), atcItems: o => atc().items(o), a35SetNotes: L => a35().setNotes(L), a35RevLines, a35SetTc: L => a35().setTc(L), a35Tb: o => a35().tb(o), cfgExport: () => cfb().exportCfg(), cfgPreview: o => cfb().preview(o), cfgRestore: (o, sel) => cfb().restore(o, sel), mcStatus: ym => mcl().status(ym), mcSummary: () => mcl().summary(), mcSet: (ym, items, off) => mcl().set(ym, items, off), walCheckpoint, asReport: AS.report, asStatus: AS.status, asDetail: AS.detail, asValues: AS.values, gsCompute: GS.compute, gsRules: GS.rules, gsSetRules: GS.setRules, gsSetAdj: GS.setInvestAdj, gsDefaults: GS.defaults, khPl01: KH.pl01, khSetPlan01: KH.setPlan01, khPl06: KH.pl06, khSetPlan06: KH.setPlan06, khSetNbMap: KH.setNbMap, oiCompute: OI.compute, oiSetM01: OI.setM01, oiProcList: OI.procList, oiProcSave: OI.procSave, entrySearch, meta, getThresholds, setThresholds, backup, deepRecurring: D.recurring, deepVariance: D.variance, deepAccruals: D.accruals, deepPrepaid: D.prepaid, deepBenford: D.benford, deepStaff: D.staff, deepVendors: D.vendors, deepFx: D.fx, catList: PC.list, catUpsert: PC.upsert, catRemove: PC.remove, catImport: PC.importRows, catExport: PC.exportAll, catUnmatched: PC.unmatched, catStats: PC.kindStats, grpInternal: PC.internal, grpInternalRows: PC.internalRows, grpBalance: PC.internalBalance, grpYears: PC.internalYears, rpNote: PC.rpNote, rpPersons: () => PC.rpPersons(), rpSetPersons: L => PC.rpSetPersons(L), rpPartnerPick: (q, n) => PC.partnerPick(q, n), rpPersonRows: (from, to) => ({ rows: PC.personRows(from, to) }), rpCfg: PC.rpCfg, rpSetCfg: PC.rpSetCfg, grpCompanies: PC.companies, finPartnerTB: PC.partnerTB, igAdjList: PC.adjList, igAdjSet: PC.adjSet, igAdjRemove: PC.adjRemove, igDocLines: PC.docLines, grpIntl: PC.intlPayments, recvAnalyze: RECV.analyze, recvDetail: RECV.detail, acc335List: () => all(`SELECT acc, max(name) name, sum(dr) dr, sum(cr) cr FROM fin_mv WHERE acc>='335' AND acc<'336' GROUP BY acc ORDER BY acc`), finTrial: FIN.trial, finBalance: FIN.balanceSheet, finIncome: FIN.income, finCash: FIN.cashFlow, dmDeptList: DM.deptList, dmDeptUpsert: DM.deptUpsert, dmDeptRemove: DM.deptRemove, dmDeptSources: DM.deptSources, dmDeptMapSet: DM.deptMapSet, dmDeptAutoMap: DM.deptAutoMap, dmCostList: DM.costList, dmCostUpsert: DM.costUpsert, dmCostRemove: DM.costRemove, dmCostUnmatched: DM.costUnmatched, dmImport: DM.importRows, dmExport: DM.exportAll, kqCompute: KQ.compute, kqSetAutoRev: KQ.setAutoRev, kqTpl: KQ.tpl, kqSources: KQ.sources, kqMaps: KQ.maps, kqAutoMap: KQ.autoMap, kqSetMap: KQ.setMap, kqClearMap: KQ.clearMap, kqSetParams: KQ.setParams, kqImportTpl: KQ.importTemplate, invImport: INV.importBook, ueReport: (a, o) => UE().report(a, o), ueAudit: (a, o) => UE().audit(a, o), ueBook: (a, g) => UE().book(a, g), uePrices: () => UE().prices(), uePriceUse: () => UE().priceUse(), ueSetPrices: L => UE().setPrices(L), ueImportPrices: (aoa, m) => UE().importPrices(aoa, m), ueSetOv: (k, o) => UE().setOv(k, o), ueCfg: () => UE().cfg(), ueSetCfg: c => UE().setCfg(c), invMapWork: INV.mapWork, invMapCompare: INV.mapCompare, invSetMapMany: INV.setMapMany, invBatches: INV.batches, invBatchRows: INV.batchRows, invBatchDel: INV.batchDel, invCover: INV.coverage, invCustomers: INV.customers, invSetMap: INV.setMap, invCompare: INV.compare, invCell: INV.cellDetail, invBccsNeg: INV.bccsNeg, invCustTx: INV.custTx, invRules: INV.getRules, grReport: GR.report, grDetail: GR.detail, grLines: GR.lines, grAssign: GR.assign, grAssignList: GR.assignList, grSetStatus: GR.setStatus, grSigners: GR.signers, grSetSigners: GR.setSigners, slList: SL.list, slSave: SL.save, slRemove: SL.remove, slImport: SL.importAoa, slExport: SL.exportAoa, slCand: SL.candidates, slAutoMap: SL.autoMap, slSetMap: SL.setMap, slRecon: SL.reconcile, slIfrs: SL.ifrs16, slIfrsAll: SL.ifrs16All, slRate: SL.defRate, slSetRate: SL.setRate, slWht: SL.whtRate, slYearEnd: SL.yearEnd, slDue: SL.due, slMapReview: SL.mapReview, slAddMap: SL.addMap, cxList: CX.list, cxSnap: CX.snapshot, cxVers: CX.versions, cxDelVer: CX.delVersion, cxCip: CX.cipAging, cxKpi: CX.kpis, cxDept: CX.deptReport, cxSetLimit: CX.setLimit, cxAssets: CX.assets, cxLink: CX.linkAsset, cxSave: CX.save, cxCell: CX.setCell, cxRemove: CX.remove, cxMove: CX.move, cxRoll: CX.rollForward, cxImport: CX.importAoa, cxExport: CX.exportAoa, slIfrsBook: SL.ifrsBook, slIfrsOne: SL.ifrsOne, slPayMark: SL.payMark, slSetWht: SL.setWht, p242Report: persist('p242Report', P242.report), p242Lines: P242.lines, pfReport: PF.report, pfSummary: PF.summary, pfDetail: PF.detail, pfSetKind: PF.setKind, amountBasis, setAmountBasis, piList: PI.list, piDetail: PI.detail, piSave: PI.save, piRemove: PI.remove, piRecipients: PI.recipients, piExport: PI.exportAoa, piImport: PI.importAoa, piImportBanks: PI.importBanks, piBanksOf: PI.banksOf, apAssign: AP.assign, apAssignList: AP.assignList, apReport: persist('apReport', AP.report), lgPartners: LG.partners, lgRuns: LG.runs, lgGroup: LG.group, lgCross: LG.cross, lgReport: LG.report, lgSetLine: LG.setLine, apDetail: AP.detail, apSetContract: AP.setContract, apSetPartner: AP.setPartner, apSetStatus: AP.setStatus, invPartners: () => INV.erpPartners(), invSetRules: INV.setRules, r88Report: R88.report, r88Detail: R88.detail, r88SetWrong: R88.setWrong, r88Wrong: R88.wrongList, r88SetExempt: R88.setExempt, r88Exempt: R88.exemptList, llScan: LLD.scan, llDetail: LLD.detail, llSave: LLD.save, llClear: LLD.clear, llImport: LLD.importAoa, advReport: persist('advReport', ADV.report), advDetail: ADV.detail, advSetRecon: ADV.setRecon, advClearRecon: ADV.clearRecon, advSetBackup: ADV.setBackup, advSetAr: ADV.setAr, staffList: ST.list, staffUpsert: ST.upsert, staffRemove: ST.remove, staffImport: (aoa, mode) => { const r = ST.importAoa(aoa, mode); try { r.reconcile = csy().reconcileTmp(); } catch { } return r; }, catSyncScan: () => csy().scan(), catSyncApply: o => csy().apply(o), catSyncLast: () => csy().last(), catSyncCfg: () => csy().cfg(), catSyncSetCfg: o => csy().setCfg(o), catSyncTmp: () => csy().tmpStaff(), staffEmailOf: ST.emailOf, staffByUser: ST.byUser, staffPartners: ST.partners, staffSetMap: ST.setMap, staffAutoMatch: ST.autoMatch, staffBpOf: ST.bpOfStaff, staffOfBp: ST.staffOfBp, fcCompute: persist('fcCompute', FC.compute), bumpVer, fcMonthly: FC.monthly, fcInternal: FC.internal, locMatrix: LC.matrix, locDetail: LC.detail, locMark: LC.mark, locGroups: (d, from, to) => ({ groups: LC.groups(d, true, from, to), mode: LC.pickMode(d) }), locSetPick: LC.setPick, locSetExcl: LC.setExcl, tdImport: TD.importAoa, tdList: TD.list, tdSet: TD.setRow, tdClear: TD.clear, tdScan: TD.scan, tdApply, tdReport: TD.report, bpYears: BP.years, bpList: BP.list, bpImport: BP.importAoa, bpSave: BP.save, bpRemove: BP.remove, bpMoveDept: BP.moveDept, bpHeads: BP.heads, bpSetHead: BP.setHead, bpMarkSent: BP.markSent, bpNotice: BP.notice, bpTree: BP.tree, bpImportTree: BP.importTree, bpCopy: BP.copyYear, bpCompare: BP.compare, txReport: TXA.report, txAnalyze: TXA.analyze, txLines: TXA.lines, txSetPeriod: TXA.setPeriod, txSetStatus: TXA.setStatus, txConfirm: TXA.confirm, txSetLag: TXA.setLag, txSetDateFirst: TXA.setDateFirst, txOkPeriods: TXA.okPeriods, txPresets: TXA.presets, txSetActive: TXA.setActive, txSavePreset: TXA.savePreset, txRemovePreset: TXA.removePreset, txAccs: TXA.accs, txSetAccs: TXA.setAccs, ifBuild: persist('ifBuild', IFR.build), ifLtList: IFR.ltList, ifSetLt: IFR.setLt, ifCopyLt: IFR.copyLt, ifUseSched: IFR.useSched, ifL16: IFR.l16, ifApplyL16: IFR.applyL16, ifClearL16: IFR.clearL16, ifYears: IFR.years, ifRules: IFR.rules, ifSetRules: IFR.setRules, ifResetRules: IFR.resetRules, ifCfg: IFR.cfg, ifSetCfg: IFR.setCfg, ifSetJe: IFR.setJe, ifSetMeta: IFR.setMeta, ifSetCfAdj: IFR.setCfAdj, dtxCompute: persist('dtxCompute', DTX.compute), dtxSummary: persist('dtxSummary', DTX.summary), dtxCfg: DTX.cfg, dtxSetCfg: DTX.setCfg, dtxSetYear: DTX.setYear, bpLines: BP.lines, locList: LC.values, locNorms: LC.norms, locSetNorms: o => { db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES('veh_norm', ?)`).run(JSON.stringify(o || {})); return o; }, faSearch: FA.search, faAssetTpl: FA.assetTemplate, faAssetImport: faAssetImportMark, faContracts: FA.contractsOf, faValues: FA.values, faSet: faSetMark, faConfirmCf: FA.confirmCf, faRemove: FA.remove, faList: FA.list, bsRcpGet: () => { try { return JSON.parse(getSetting('bs_rcp') || '[]'); } catch { return []; } }, bsRcpSet: L => { setSetting('bs_rcp', JSON.stringify((L || []).filter(x => x && (x.name || x.email || x.phone)))); return true; }, autoAnaGet: () => getSetting('auto_analyze') === '1', autoAnaSet: on => { setSetting('auto_analyze', on ? '1' : '0'); return on; }, monthsNeed: (ms, ver) => all(`SELECT ym FROM months WHERE included=1 AND (analyzed_ver IS NULL OR analyzed_ver<>?) ORDER BY ym`, +ver).map(r => r.ym).filter(m => !ms || ms.includes(m)), orphanAdj: () => orphanAdj(), orphanDel: L => orphanDel(L), orphanCands: x => orphanCands(x), orphanAttach: (x, id) => orphanAttach(x, id), orphanAuto: () => orphanAuto(), faRebind: () => { const r = FA.rebind(); try { r.marks = LC.rebindMarks().n; } catch { } try { r.taxp = TXA.rebind().n; } catch { } try { r.keep = rebindKeep(); } catch { } return r; }, cfRows: FIN.cfRows, cfAdjSet: FIN.cfAdjSet, cfAdjRemove: FIN.cfAdjRemove, cfReview: (f, t) => FIN.cfReview(f, t), cfCfg: () => ({ cfg: FIN.cfCfg(), users: FIN.cashUsers(), codes: FIN.CFN }), cfCfgSet: o => FIN.cfCfgSet(o), cfCfgReset: () => FIN.cfCfgReset(), cfRuleSet: u => FIN.cfRuleSet(u), cfRuleDel: id => FIN.cfRuleDel(id), cfRuleToggle: (id, on) => FIN.cfRuleToggle(id, on), cfAdjList: FIN.cfAdjList, finDrill: FIN.drill, finNotes: (from, to) => {
      // ngưỡng chi tiết đối tượng (B09) + nhận diện bên liên quan theo danh mục (nhóm NB) + thuyết minh bên liên quan năm của kỳ
      const info = (() => { try { return JSON.parse(getSetting('b09Info') || 'null') || {}; } catch { return {}; } })(), th = Math.min(50, Math.max(1, +info.th || 10)) / 100;
      let km = new Map(); try { km = PC.kindMap().map; } catch { }
      const PP = new Map((PC.rpPersons ? PC.rpPersons() : []).map(x => [x.p, x.rel]));
      const rp = bp => { const c = km.get(bp); if (c && c.kind === 'NB') return c.nb_name || c.nb_code || 'Công ty trong tập đoàn'; return PP.has(bp) ? 'Cá nhân – ' + PP.get(bp) : null; };
      const nt = FIN.notes(from, to, { th, rp });
      const Y = String(nt.to || to || '').slice(0, 4);
      if (/^\d{4}$/.test(Y)) nt.rp = rpSum(Y);
      // V.6 Nợ xấu (từ trang Dự phòng phải thu): khoản quá hạn từ 6 tháng hoặc có dự phòng VAS → giá gốc, giá trị có thể thu hồi; dự phòng trên sổ vs theo tính toán
      const eom = ym => { if (!ym) return null; const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`; };
      const tEnd = eom(nt.to), pEnd = eom(nt.prev);
      try { const E = ecl(), M = new Map(), sn = { cb: null, ob: null };
        for (const [k, d] of [['cb', tEnd], ['ob', pEnd]]) { if (!d) continue; const R = E.report({ asOf: d }); sn[k] = { book: R.book, req: R.tot.vas, bal: R.tot.bal, vb: R.vb.map(x => ({ name: x.name, bal: x.bal })), provAcc: R.provAcc };
          for (const x of R.rows) { if (!(x.maxDpd >= 180 || x.vas > 0.005)) continue; const key = x.a + '|' + x.p, o = M.get(key) || M.set(key, { a: x.a, p: x.p, cb: 0, cbRec: 0, ob: 0, obRec: 0, dpd: 0 }).get(key);
            o[k] = x.bal; o[k + 'Rec'] = Math.max(0, x.bal - x.vas); if (k === 'cb') o.dpd = x.maxDpd; } }
        const rows = [...M.values()].sort((a, b) => b.cb - a.cb || b.ob - a.ob), S = f => rows.reduce((q, o) => q + o[f], 0);
        const i5 = nt.sections.findIndex(x => x.code === 'V.5');
        nt.sections.splice(i5 + 1, 0, { code: 'V.6', title: 'Nợ xấu', type: 'bad', rows, tot: { cb: S('cb'), cbRec: S('cbRec'), ob: S('ob'), obRec: S('obRec') }, snap: sn,
          basis: 'Khoản phải thu quá hạn thanh toán từ 6 tháng trở lên hoặc đã đánh giá cần trích dự phòng (trang Dự phòng phải thu IFRS 9 & VAS); giá trị có thể thu hồi = giá gốc − dự phòng theo mức trích VAS' });
      } catch (e) { const i5 = nt.sections.findIndex(x => x.code === 'V.5'); nt.sections.splice(i5 + 1, 0, { code: 'V.6', title: 'Nợ xấu', type: 'bad', err: e.message, rows: [], tot: { cb: 0, cbRec: 0, ob: 0, obRec: 0 }, snap: {} }); }
      // V.12 c) Số nợ phải trả người bán quá hạn chưa thanh toán (hạn = ngày đến hạn trên chứng từ, trống = ngày hạch toán + 30 ngày)
      try { const v12 = nt.sections.find(x => x.code === 'V.12'), M = new Map();
        for (const [k, d] of [['cb', tEnd], ['ob', pEnd]]) { if (!d) continue; for (const it of aging(d, 30).items) { if (it.parent !== '331' || it.bal <= 0.005) continue; const od = it.b.slice(1).reduce((q, v) => q + v, 0); if (od <= 0.005) continue;
          const o = M.get(it.bp) || M.set(it.bp, { p: it.bp, cb: 0, ob: 0, d90: 0 }).get(it.bp); o[k] += od; if (k === 'cb') o.d90 += it.b.slice(4).reduce((q, v) => q + v, 0); } }
        const L = [...M.values()].sort((a, b) => b.cb - a.cb || b.ob - a.ob);
        if (v12) v12.over = { rows: L.slice(0, 30), other: { n: Math.max(0, L.length - 30), cb: L.slice(30).reduce((q, o) => q + o.cb, 0), ob: L.slice(30).reduce((q, o) => q + o.ob, 0) }, tot: { cb: L.reduce((q, o) => q + o.cb, 0), ob: L.reduce((q, o) => q + o.ob, 0), d90: L.reduce((q, o) => q + o.d90, 0) } };
      } catch (e) { const v12 = nt.sections.find(x => x.code === 'V.12'); if (v12) v12.over = { err: e.message, rows: [], other: { n: 0, cb: 0, ob: 0 }, tot: { cb: 0, ob: 0, d90: 0 } }; }
      return nt;
    }, ifRiskNotes, finStatus: FIN.status, finEmpty: () => !get('SELECT 1 x FROM fin_close LIMIT 1') && !!get('SELECT 1 x FROM entries LIMIT 1'), getB09Info: () => JSON.parse(getSetting('b09Info') || 'null'), setB09Info: o => { setSetting('b09Info', JSON.stringify(o || {})); return o; }, deepReversal: D.reversal, bsImport: BKS.importParsed, bsAccounts: BKS.accounts, bsMonths: BKS.months, bsSetAcc: BKS.setAcc, bsRemoveAcc: BKS.removeAcc, bsReport: BKS.report, bsImports: BKS.imports, bsRecon: BKS.recon, jvList: JV.list, jvGet: JV.one, jvSave: JV.save, jvRemove: JV.remove, jvCopy: JV.copyNext, jvReverse: JV.reverse, jvHints: JV.hints, jvFromAoa: JV.fromAoa, jvToAoa: JV.toAoa, jvToAoaMany: JV.toAoaMany, jvSrcDocs: JV.srcDocs, jvFromEntries: JV.fromEntries, jvNextDocNo: JV.nextDocNo, yeCompute: o => yest().compute(o), yeSetOv: l => yest().setOv(l), yeBs: o => yest().bs(o), yeSetBsOv: l => yest().setBsOv(l), yeKqPreview: (aoa, y) => yest().kqPreview(aoa, y), yeKqApply: o => yest().kqApply(o), yeKqMeta: y => yest().kqMeta(y), glBook: o => glb().book(o), glPartners: o => glb().partners(o), taxmForm: (ym, o) => txm().form(ym, o), taxmLists: ym => txm().lists(ym), taxmPk: o => typeof o === 'string' ? txm().pack(o) : txm().pack(o.ym, o.D), taxmSetPk: o => txm().setPack(o.ym, o.D), taxmCerts: o => txm().certs(o), taxmSetBpInfo: l => txm().setBpInfo(l), taxmSetGross: (ym, v) => txm().setGross(ym, v), taxmCfg: () => txm().cfg(), taxmSetCfg: o => txm().setCfg(o), taxmResetCfg: () => txm().resetCfg(), taxmSetOv: l => txm().setOv(l), eclReport: o => ecl().report(o), eclDetail: o => ecl().detail(o), eclCfg: () => ecl().cfg(), eclSetCfg: o => ecl().setCfg(o), eclResetCfg: () => ecl().resetCfg(), eclOvs: () => ecl().ovs(), eclSetOv: l => ecl().setOv(l), eclSetAss: l => ecl().setAss(l), eclResp: () => ecl().resp(), eclSetResp: l => ecl().setResp(l), eclMailPlan: o => ecl().mailPlan(o), tbReport: o => tbl().report(o), tpCfg: () => tpy().cfg(), tpSetCfg: o => tpy().setCfg(o), tpMonthly: o => tpy().monthly(o), tpByDoc: o => tpy().byDoc(o), tpCit: o => tpy().cit(o), erImport: (aoa, f, b) => erk().importAoa(aoa, f, b), stImport: (aoa, f, b) => stk().importAoa(aoa, f, b), stReport: o => stk().report(o), stSetIgn: o => stk().setIgn(o), stClear: () => stk().clear(), stSetLink: o => stk().setLink(o), stSetCfg: o => stk().setCfg(o), erReport: o => erk().report(o), erSetIgn: o => erk().setIgn(o), erClear: () => erk().clear(), bdImport: (aoa, f, b) => bdk().importAoa(aoa, f, b), bdReport: o => bdk().report(o), bdSetIgn: o => bdk().setIgn(o), bdClear: () => bdk().clear(), dcMatch: o => dcm().match(o), dcSave: o => dcm().save(o), tpSetCitPat: o => tpy().setCitPat(o), tpSetMatch: o => tpy().setMatch(o), tpOverview: o => tpy().overview(o), tbRecon: o => tbl().recon(o), tbAccs: () => tbl().accList(), cpReport: o => cpm().report(o), cpRules: () => cpm().rules(), cpDef: () => cpm().DEF(), cpSetRules: o => cpm().setRules(o), cpResetRules: () => cpm().resetRules(), cpTexts: () => cpm().texts(), cpSetTexts: o => cpm().setTexts(o), cpImportTexts: (a, b) => cpm().importTexts(a, b), cpPartners: o => cpm().partners(o), cpSetPtype: (bp, v) => cpm().setPtype(bp, v), mgBuild: o => mgk().build(o), mgImport: (d, n) => mgk().importBook(d, n), mgTpl: e => mgk().template(e), mgImportEnt: (e, a) => mgk().importEnt(e, a), mgClearEnt: (e, y) => mgk().clearEnt(e, y), mgAoa: o => mgk().aoa(o), fsBuild: o => fsh().build(o), fsImport: (d, n) => fsh().importBook(d, n), fsSetManual: o => fsh().setManual(o), fsAoa: () => fsh().aoa(), fkBuild: FK.build, fkImport: FK.importBook, fkSetCfg: FK.setCfg, fkSetManual: FK.setManual, fkExport: o => { const r = FK.exportBuf(o); return { b64: r.buf.toString('base64'), n: r.n }; }, f353Report: F353.report, f353Set: F353.set, f353Reset: F353.reset, f353Lines: F353.docLines, f353SetCfg: F353.setCfg, orReport: OPR.report, orCat: OPR.cat, orImportCat: OPR.importCat, bsErpBanks: BKS.erpBanks, bsMapErp: BKS.mapErp, bsMark: BKS.mark, deepLines335: D.lines335, reversalLines, accrualSource, accrualLinesByIds, aggEmpty, ledger, plRange, plTrend, analysisRange, analysisStatus, reviewPeriod, setReviewPeriod, inventory: persist('inventory', inventory, true), analysis, analysisDrill, errors, errorGroups, errorFacets, errorDetail, itemAcc, itemFields, itemLines, setReviews, setStatusWhere, setStatusKeys, todoDetail, addManual, tcostList, tcostFacet, excList, excSave, excRemove, excApply, setStatusDoc, overview, pl, cost, aging: persist('aging', aging),
    report, todo, employeeErrors, months, imports, setMonths, setAllMonths, getSetting, setSetting, logMail, mailLog, stats, rowFromDb };
}
module.exports = { make };
