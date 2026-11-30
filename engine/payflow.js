'use strict';
// Báo cáo dòng tiền thanh toán: mọi dòng ghi Có tiền (111 / 112 / 113), Nợ không phải tiền (bỏ chuyển tiền nội bộ giữa quỹ / ngân hàng).
// Phân nhóm theo TK Nợ + nhóm đối tượng Nợ (Danh mục đối tượng – partners_cat.kind):
//  1. Thanh toán quốc tế  – đối tượng BN_QT (đối tác quốc tế), ROAMING
//  2. Thanh toán nội bộ   – NB (tập đoàn: VTG, TFU…), TT (trung tâm / chi nhánh nội bộ)
//  3. Thanh toán nội địa  – nhà trạm (đối tượng có Nợ 24211 / Có 331), đối tác Timor & hợp đồng khác
//  4. Chi tạm ứng nhân viên – Nợ 141x
//  5. Khác – thuế (333), lương (334), gửi có kỳ hạn (128), đối tượng chưa phân loại
const G = [
  { k: 'intl', vi: '1. Thanh toán quốc tế', en: '1. International payments' },
  { k: 'int', vi: '2. Thanh toán nội bộ (tập đoàn, chi nhánh)', en: '2. Intra-group payments' },
  { k: 'dom', vi: '3. Thanh toán đối tác nội địa', en: '3. Domestic partner payments' },
  { k: 'adv', vi: '4. Chi tạm ứng nhân viên', en: '4. Staff advances' },
  { k: 'oth', vi: '5. Chi khác', en: '5. Other payments' },
];
const SUB = { BN_QT: ['Đối tác quốc tế', 'International partners'], ROAMING: ['Đối tác roaming', 'Roaming partners'], NB: ['Tập đoàn / công ty trong tập đoàn', 'Group companies'], TT: ['Trung tâm / chi nhánh nội bộ', 'Internal centres / branches'],
  LL: ['Chủ nhà trạm (thuê trạm)', 'Site landlords'], DOM: ['Đối tác Timor / hợp đồng khác', 'Timor partners / other contracts'], ADV: ['Tạm ứng nhân viên (141)', 'Staff advances (141)'],
  TAX: ['Thuế, phí nộp NSNN (333)', 'Taxes (333)'], SAL: ['Lương, thưởng nhân viên (334)', 'Salaries (334)'], DEP: ['Gửi tiền có kỳ hạn (128)', 'Term deposits (128)'], NV: ['Chi khác cho nhân viên', 'Other staff payments'], NH: ['Ngân hàng / quỹ', 'Banks / funds'], UNK: ['Đối tượng chưa phân loại', 'Unclassified partners'], NONE: ['Không có đối tượng', 'No partner'] };
// Chiều THU (Nợ tiền, Có TK khác): cùng danh mục đối tượng; thêm nhóm theo TK Có cho các khoản thu không theo đối tượng
const G_IN = [
  { k: 'intl', vi: '1. Thu từ đối tác quốc tế', en: '1. International receipts' },
  { k: 'int', vi: '2. Thu nội bộ (tập đoàn, chi nhánh)', en: '2. Intra-group receipts' },
  { k: 'dom', vi: '3. Thu từ khách hàng, đối tác nội địa', en: '3. Customer / domestic receipts' },
  { k: 'adv', vi: '4. Thu hoàn tạm ứng nhân viên', en: '4. Advance refunds' },
  { k: 'oth', vi: '5. Thu khác', en: '5. Other receipts' },
];
const SUB_IN = { ...SUB, LL: ['Chủ nhà trạm (hoàn trả)', 'Site landlords (refunds)'], DOM: ['Đối tác Timor / hợp đồng khác', 'Timor partners / other contracts'], ADV: ['Hoàn tạm ứng (141)', 'Advance refunds (141)'],
  TAX: ['Hoàn thuế, phí (333)', 'Tax refunds (333)'], SAL: ['Thu hồi lương (334)', 'Salary recoveries (334)'], DEP: ['Rút / tất toán tiền gửi có kỳ hạn (128)', 'Term deposit withdrawals (128)'], NV: ['Thu khác từ nhân viên', 'Other staff receipts'],
  CUS: ['Thu tiền khách hàng, doanh thu (131, 511)', 'Customer collections (131, 511)'], FIN: ['Lãi tiền gửi, thu tài chính (515)', 'Interest / financial income (515)'] };
SUB.CUS = SUB_IN.CUS; SUB.FIN = SUB_IN.FIN;
const GOF = { CUS: 'dom', FIN: 'oth',  BN_QT: 'intl', ROAMING: 'intl', NB: 'int', TT: 'int', LL: 'dom', DOM: 'dom', ADV: 'adv', TAX: 'oth', SAL: 'oth', DEP: 'oth', NV: 'oth', NH: 'oth', UNK: 'oth', NONE: 'oth' };
const ACT = [
  { k: 'kd', re: /^0/, vi: 'I. Hoạt động kinh doanh', en: 'I. Operating activities' },
  { k: 'dt', re: /^2/, vi: 'II. Hoạt động đầu tư', en: 'II. Investing activities' },
  { k: 'tc', re: /^3/, vi: 'III. Hoạt động tài chính', en: 'III. Financing activities' },
  { k: 'na', re: /.*/, vi: 'IV. Chưa xác định chỉ tiêu dòng tiền', en: 'IV. Unclassified' },
];
const PG = { intl: ['Quốc tế', 'Intl'], int: ['Nội bộ', 'Intra-group'], dom: ['Nội địa', 'Domestic'], adv: ['Tạm ứng', 'Advance'], oth: ['Khác', 'Other'],
  // nhóm "Khác" tách rõ: thuế, lương, nhân viên, ngân hàng, chưa phân loại…
  TAX: ['Thuế NSNN', 'Taxes'], SAL: ['Lương', 'Salaries'], DEP: ['Tiền gửi kỳ hạn', 'Term deposits'], NV: ['Nhân viên', 'Staff'], NH: ['Ngân hàng / quỹ', 'Banks'], UNK: ['Chưa phân loại', 'Unclassified'], NONE: ['Không đối tượng', 'No partner'] };
function make(db, all, FIN) {
  const s = v => String(v ?? '').trim(), day = d => s(d).slice(0, 10);
  const pkey = (d, per) => per === 'y' ? d.slice(0, 4) : per === 'q' ? d.slice(0, 4) + '-Q' + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1) : d.slice(0, 7);
  // dir 'out' = chi (Có tiền, Nợ TK khác); 'in' = thu (Nợ tiền, Có TK khác). Bỏ chuyển tiền giữa quỹ / ngân hàng. ca / bp = TK / đối tượng đối ứng.
  function lines(o) {
    const from = day(o.from) || '0000-00-00', to = day(o.to) || '9999-12-31', inn = o.dir === 'in', C = inn ? 'acc_debit' : 'acc_credit', X = inn ? 'acc_credit' : 'acc_debit';
    return all(`SELECT id, account_date d, document_no doc, acc_debit dr, acc_credit cr, ${X} ca, ${inn ? 'partner_credit' : 'partner_debit'} bp, ${inn ? 'partner_debit' : 'partner_credit'} bpCr, coalesce(amount_acc, amount) aa, cashflow cf, amount a, description ds, contract, created_by u FROM entries
      WHERE (${C} LIKE '111%' OR ${C} LIKE '112%' OR ${C} LIKE '113%') AND NOT (${X} LIKE '111%' OR ${X} LIKE '112%' OR ${X} LIKE '113%')
      AND account_date>=? AND account_date<=?${o.noDep ? ` AND NOT (${X} LIKE '128%')` : ''}`, from, to); /* noDep: bỏ gửi / rút tiền có kỳ hạn (TK 128) */
  }
  function classifier() {
    // khớp danh mục như Danh mục đối tượng: đúng mã_tên, hoặc theo mã (phần trước dấu _ cuối dần)
    const cat = all(`SELECT code_name, code, kind FROM partners_cat`), exact = new Map(cat.map(r => [r.code_name, r.kind])), byCode = new Map(cat.filter(r => r.code).map(r => [r.code, r.kind])), memo = new Map();
    const kind = { get: p => { if (memo.has(p)) return memo.get(p); let k = exact.get(p); if (!k && p) { const seg = p.split('_'); for (let i = seg.length - 1; i >= 1 && !k; i--) k = byCode.get(seg.slice(0, i).join('_')); } memo.set(p, k); return k; } };
    const ll = new Set(all(`SELECT DISTINCT partner_credit p FROM entries WHERE acc_debit LIKE '24211%' AND acc_credit LIKE '331%' AND ifnull(partner_credit,'')<>''`).map(r => r.p));
    return (x, inn) => { const dr = s(x.ca ?? x.dr), bp = s(x.bp), k = kind.get(bp);
      if (dr.startsWith('141')) return 'ADV'; if (dr.startsWith('128')) return 'DEP'; if (dr.startsWith('333')) return 'TAX'; if (dr.startsWith('334')) return 'SAL';
      if (k === 'BN_QT' || k === 'ROAMING' || k === 'NB' || k === 'TT') return k;
      if (inn && dr.startsWith('515')) return 'FIN'; if (inn && (dr.startsWith('131') || dr.startsWith('511') || dr.startsWith('3387'))) return 'CUS'; if (ll.has(bp)) return 'LL';
      if (k === 'BN_TM' || k === 'NO') return 'DOM'; if (k === 'NV') return 'NV'; if (k === 'NH') return 'NH'; return bp ? 'UNK' : 'NONE'; };
  }
  // gắn mã dòng tiền hiệu lực (sau điều chỉnh) + nhóm đối tượng cho từng dòng
  function annotate(o, cls) { const L = lines(o); if (!FIN) return L; const f = day(o.from).slice(0, 7), t = day(o.to).slice(0, 7), C = FIN.cfAfter(L, f, t);
    L.forEach((x, i) => { x.code = C[i] || ''; x.sub0 = cls(x, o.dir === 'in'); x.pg = GOF[x.sub0]; x.pt = x.pg === 'oth' ? x.sub0 : x.pg; }); return L; }
  // Đối tượng chưa phân loại trong Danh mục đối tượng (để phân loại nhanh ngay trên báo cáo)
  function unkOf(L) { const m = new Map(); for (const x of L) if (x._u) { const b = m.get(s(x.bp)) || m.set(s(x.bp), { bp: s(x.bp), a: 0, n: 0 }).get(s(x.bp)); b.a += x.a; b.n++; }
    return [...m.values()].sort((a, b) => b.a - a.a).slice(0, 1000); }
  function setKind(bp, kind) { bp = s(bp); kind = s(kind).toUpperCase(); if (!bp) throw new Error('Thiếu đối tượng');
    const code = bp.split('_').slice(0, -1).join('_') || bp, name = bp.split('_').slice(-1)[0];
    db.prepare(`INSERT INTO partners_cat(code_name, code, name, kind, updated_at) VALUES(?,?,?,?,datetime('now','localtime')) ON CONFLICT(code_name) DO UPDATE SET kind=excluded.kind, updated_at=excluded.updated_at`).run(bp, code, name, kind || null);
    return { ok: 1 }; }
  // Số giao dịch = số chứng từ chi tiền khác nhau (một phiếu chi nhiều dòng = 1 giao dịch), theo từng kỳ và cả khoảng
  const dk = x => x.doc ? 'D' + x.doc : '#' + x.id;
  const cnt = (o, p, x) => { const k = dk(x); (o._p = o._p || {}); (o._p[p] = o._p[p] || new Set()).add(k); (o._t = o._t || new Set()).add(k); };
  const fin = o => { const cn = {}; for (const p in (o._p || {})) cn[p] = o._p[p].size; const docs = o._t ? o._t.size : 0; delete o._p; delete o._t; o.cn = cn; o.docs = docs; return o; };
  function reportCf(o) { const per = ['m', 'q', 'y'].includes(o.per) ? o.per : 'm', cls = classifier(), en = o.lang === 'en', P = new Set(), S = new Map(), BP = new Map(), CFN = (FIN && FIN.CFN) || {};
    const L = annotate(o, cls).filter(x => !o.pg || x.pg === o.pg);
    const GA = {}, TA = {};
    for (const x of L) { const sub = x.code || '??', p = pkey(x.d, per); P.add(p);
      const q = S.get(sub) || S.set(sub, { sub, g: (ACT.find(a => a.k !== 'na' && a.re.test(sub)) || ACT[3]).k, by: {}, a: 0, n: 0 }).get(sub); q.by[p] = (q.by[p] || 0) + x.a; q.a += x.a; q.n++; cnt(q, p, x); cnt(GA[q.g] = GA[q.g] || {}, p, x); cnt(TA, p, x);
      const kb = sub + '|' + x.pt + '|' + s(x.bp), b = BP.get(kb) || BP.set(kb, { sub, pg: x.pt, bp: s(x.bp) || '(không có đối tượng)', by: {}, a: 0, n: 0 }).get(kb); b.by[p] = (b.by[p] || 0) + x.a; b.a += x.a; b.n++; cnt(b, p, x); }
    for (const o of [...S.values(), ...BP.values()]) fin(o);
    const periods = [...P].sort();
    const groups = ACT.map(g => { const subs = [...S.values()].filter(q => q.g === g.k).sort((a, b) => a.sub.localeCompare(b.sub)).map(q => ({ ...q, name: q.sub === '??' ? (en ? 'No cash-flow code' : 'Không xác định mã') : q.sub + ' – ' + (CFN[q.sub] || ''),
        partners: [...BP.values()].filter(b => b.sub === q.sub).sort((a, b) => b.a - a.a).slice(0, 300).map(b => ({ ...b, tag: PG[b.pg] ? PG[b.pg][en ? 1 : 0] : '' })),
        mix: Object.entries([...BP.values()].filter(b => b.sub === q.sub).reduce((m, b) => (m[b.pg] = (m[b.pg] || 0) + b.a, m), {})).map(([k, a]) => ({ k, name: PG[k] ? PG[k][en ? 1 : 0] : k, a })).sort((a, b) => b.a - a.a) }));
      const by = {}; for (const q of subs) for (const p in q.by) by[p] = (by[p] || 0) + q.by[p];
      const c = fin(GA[g.k] || {}); return { k: g.k, name: en ? g.en : g.vi, subs, by, a: subs.reduce((t, q) => t + q.a, 0), n: subs.reduce((t, q) => t + q.n, 0), cn: c.cn, docs: c.docs }; }).filter(g => g.n || g.k !== 'na');
    const by = {}; for (const g of groups) for (const p in g.by) by[p] = (by[p] || 0) + g.by[p]; const tc = fin(TA);
    return { mode: 'cf', dir: o.dir === 'in' ? 'in' : 'out', unk: unkOf(L.map(x => ({ ...x, _u: x.sub0 === 'UNK' }))), from: day(o.from), to: day(o.to), per, periods, groups, tot: { by, a: groups.reduce((t, g) => t + g.a, 0), n: L.length, cn: tc.cn, docs: tc.docs } };
  }
  function report(o = {}) { if (o.by === 'cf') return reportCf(o);
    const per = ['m', 'q', 'y'].includes(o.per) ? o.per : 'm', cls = classifier(), L = lines(o), P = new Set(), S = new Map(), BP = new Map();
    const GA = {}, TA = {};
    const inn = o.dir === 'in';
    for (const x of L) { const sub = cls(x, inn), p = pkey(x.d, per); P.add(p);
      const q = S.get(sub) || S.set(sub, { sub, g: GOF[sub], by: {}, a: 0, n: 0 }).get(sub); q.by[p] = (q.by[p] || 0) + x.a; q.a += x.a; q.n++; cnt(q, p, x); cnt(GA[q.g] = GA[q.g] || {}, p, x); cnt(TA, p, x);
      const kb = sub + '|' + s(x.bp), b = BP.get(kb) || BP.set(kb, { sub, bp: s(x.bp) || '(không có đối tượng)', by: {}, a: 0, n: 0 }).get(kb); b.by[p] = (b.by[p] || 0) + x.a; b.a += x.a; b.n++; cnt(b, p, x); }
    for (const o of [...S.values(), ...BP.values()]) fin(o);
    const periods = [...P].sort(), en = o.lang === 'en';
    const groups = (inn ? G_IN : G).map(g => { const subs = [...S.values()].filter(q => q.g === g.k).sort((a, b) => b.a - a.a).map(q => ({ ...q, name: (inn ? SUB_IN : SUB)[q.sub][en ? 1 : 0],
        partners: [...BP.values()].filter(b => b.sub === q.sub).sort((a, b) => b.a - a.a).slice(0, 300) }));
      const by = {}; for (const q of subs) for (const p in q.by) by[p] = (by[p] || 0) + q.by[p];
      const c = fin(GA[g.k] || {}); return { k: g.k, name: en ? g.en : g.vi, subs, by, a: subs.reduce((t, q) => t + q.a, 0), n: subs.reduce((t, q) => t + q.n, 0), cn: c.cn, docs: c.docs }; });
    const by = {}; for (const g of groups) for (const p in g.by) by[p] = (by[p] || 0) + g.by[p]; const tc = fin(TA);
    return { dir: inn ? 'in' : 'out', unk: unkOf(L.map(x => ({ ...x, _u: cls(x, inn) === 'UNK' }))), from: day(o.from), to: day(o.to), per, periods, groups, tot: { by, a: groups.reduce((t, g) => t + g.a, 0), n: L.length, cn: tc.cn, docs: tc.docs } };
  }
  // Tổng hợp thu – chi theo kỳ: tiền đầu kỳ, thu (theo nhóm), chi (theo nhóm), dòng tiền thuần, tiền cuối kỳ (= đầu kỳ + thu − chi)
  function summary(o = {}) {
    const R = report({ ...o, dir: 'in' }), Pm = report({ ...o, dir: 'out' }), per = R.per, periods = [...new Set([...R.periods, ...Pm.periods])].sort(), from = day(o.from) || '0000-00-00';
    const cash = `(acc_debit LIKE '111%' OR acc_debit LIKE '112%' OR acc_debit LIKE '113%')`, cashC = cash.replace(/acc_debit/g, 'acc_credit');
    let open = all(`SELECT ifnull(sum(CASE WHEN ${cash} THEN amount ELSE 0 END),0) - ifnull(sum(CASE WHEN ${cashC} THEN amount ELSE 0 END),0) v FROM entries WHERE account_date<? AND (${cash} OR ${cashC})`, from)[0].v;
    if (o.noDep) { /* bỏ 128: số dư tiền không đổi; dòng thu / chi 128 được tách riêng để tiền cuối kỳ vẫn đúng sổ */ }
    const dep = o.noDep ? { in: report({ ...o, dir: 'in', noDep: false }), out: report({ ...o, dir: 'out', noDep: false }) } : null;
    const rows = [], ob = {}, cb = {}, net = {}, depNet = {};
    for (const p of periods) { ob[p] = open; const i = R.tot.by[p] || 0, c = Pm.tot.by[p] || 0; net[p] = i - c;
      const dn = dep ? ((dep.in.tot.by[p] || 0) - i) - ((dep.out.tot.by[p] || 0) - c) : 0; depNet[p] = dn; open += i - c + dn; cb[p] = open; }
    return { per, periods, from: R.from, to: R.to, in: R, out: Pm, open: ob, close: cb, net, depNet: dep ? depNet : null };
  }
  // chứng từ chi tiết của một nhóm con (và một đối tượng / một kỳ nếu có)
  function detail(o = {}) { const per = o.per || 'm', cls = classifier();
    if (o.by === 'cf') return annotate(o, cls).filter(x => (x.code || '??') === o.sub && (!o.pg || x.pg === o.pg) && (o.bpg == null || x.pt === o.bpg) && (o.bp == null || (s(x.bp) || '(không có đối tượng)') === o.bp) && (!o.p || pkey(x.d, per) === o.p)).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5000);
    return lines(o).filter(x => cls(x, o.dir === 'in') === o.sub && (o.bp == null || (s(x.bp) || '(không có đối tượng)') === o.bp) && (!o.p || pkey(x.d, per) === o.p)).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5000); }
  return { report, detail, setKind, summary };
}
module.exports = { make };
