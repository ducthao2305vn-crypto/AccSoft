'use strict';
// Báo cáo quy trình thu – chi (Biểu 01: luồng thu – chi theo hình thức × nghiệp vụ; Biểu 02: thống kê chi theo nhóm giao dịch;
// Chi tiết GD chi). Số liệu từ bút toán tiền (111 / 112 / 113, bỏ chuyển tiền giữa quỹ / ngân hàng); phân loại theo quy tắc sửa được.
// Giao dịch = một chứng từ tiền (nguồn + số chứng từ) – nhiều dòng hạch toán cùng chứng từ = 1 giao dịch.
const s = v => String(v ?? '').trim();
const METHODS = ['Ủy nhiệm chi', 'Internet banking', 'Chi tích hợp ngân hàng', 'Chi Ví Mosan', 'Chi tiền mặt'];
const NVS = ['Chi lương', 'Phí bán hàng', 'Thanh toán đối tác', 'Nộp ngân sách', 'Chi hộ, COD…', 'Khác'];
const GRP_ORDER = ['Chi lương', 'Phí bán hàng', 'Thanh toán đối tác', 'Nộp ngân sách', 'Chi hộ, COD…', 'Khác – Tạm ứng', 'Khác – Chia lợi nhuận/cổ tức', 'Khác – Phí ngân hàng', 'Khác – Gửi tiền có kỳ hạn', 'Khác'];
// Quy tắc mặc định (thứ tự = ưu tiên; dòng đầu tiên khớp được dùng). acc: tiền tố TK (phẩy), kw: từ khoá (regex, không phân biệt hoa thường) trên diễn giải + khoản mục, bp: regex trên đối tượng
const DEF = {
  method: [
    { m: 'Chi tiền mặt', acc: '111', kw: '', bank: '' },
    { m: 'Chi Ví Mosan', acc: '11212', kw: '', bank: '' },
    { m: 'Ủy nhiệm chi', acc: '', kw: '\\bUNC\\b|ủy nhiệm chi|uy nhiem chi|payment order', bank: '' },
    { m: 'Internet banking', acc: '112,113', kw: '', bank: '' },
  ],
  biz: [
    { nv: 'Khác', grp: 'Khác – Gửi tiền có kỳ hạn', acc: '128', kw: '', bp: '' },
    { nv: 'Chi lương', grp: 'Chi lương', acc: '334', kw: '', bp: '' },
    { nv: 'Nộp ngân sách', grp: 'Nộp ngân sách', acc: '333,3383,3384,3386', kw: '', bp: '' },
    { nv: 'Chi hộ, COD…', grp: 'Chi hộ, COD…', acc: '13888', kw: '', bp: '' },
    { nv: 'Khác', grp: 'Khác – Tạm ứng', acc: '141', kw: '', bp: '' },
    { nv: 'Khác', grp: 'Khác – Chia lợi nhuận/cổ tức', acc: '421', kw: '', bp: '' },
    { nv: 'Khác', grp: 'Khác – Chia lợi nhuận/cổ tức', acc: '338', kw: 'cổ tức|co tuc|dividend|chia lợi nhuận|profit (transfer|distribution)', bp: '' },
    { nv: 'Khác', grp: 'Khác – Phí ngân hàng', acc: '635,641,642', kw: 'bank|ngân hàng|ngan hang|phí chuyển|transfer fee|charge', bp: '' },
    { nv: 'Khác', grp: 'Khác – Phí ngân hàng', acc: '', kw: '', bp: 'HOVEN00001' },
    { nv: 'Phí bán hàng', grp: 'Phí bán hàng', acc: '641', kw: '', bp: '' },
    { nv: 'Phí bán hàng', grp: 'Phí bán hàng', acc: '', kw: 'hoa hồng|hoa hong|commission|thưởng kênh|sales fee|incentive', bp: '' },
    { nv: 'Thanh toán đối tác', grp: 'Thanh toán đối tác', acc: '331,338,244,136,336,138,131,242,211,213,241,627,642', kw: '', bp: '' },
  ],
  recv: [
    { g: 'Thu hộ', acc: '3388', kw: 'thu hộ|thu ho|collection on behalf' },
    { g: 'Thu bán hàng', acc: '131,511,3387,136,336,13888', kw: '' },
  ],
  orgRe: '\\b(lda|unipessoal|limitada|limited|ltd|company|co\\.?,?\\s*ltd|corp(oration)?|jsc|joint stock|s\\.?a\\.?|plc|inc|llc|bank|banco|autoridade|minist|instituto|universidade|university|fundasaun|asosiasaun|association|agency|group|services?|telecom|telekom|edtl|inss|hotel|cooperativa|enterprise|construction|trading|viettel|televiz|edukasaun|government|governo|embassy|embaixada|technolog\\w*|solutions?|international|global|industr\\w*|engineering|logistics?|consult\\w*|holdings?|fintech|finance|insurance|seguros|energy|electric\\w*|petrol\\w*|media|networks?|systems?|software|digital|motors?|pte|gmbh|sarl|sas|bv|ag)\\b',
};
const pre = list => s(list).split(/[,;\s]+/).filter(Boolean);
const re = t => { if (!s(t)) return null; try { return new RegExp(t, 'i'); } catch { return null; } };

function make(db, all, get) {
  const getJ = (k, d) => { const r = get(`SELECT v FROM settings WHERE k=?`, k); try { return r && r.v ? JSON.parse(r.v) : d; } catch { return d; } };
  const putJ = (k, v) => db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES(?, ?)`).run(k, JSON.stringify(v));
  const rules = () => { const c = getJ('cp_rules', null) || {}; return { method: c.method || DEF.method, biz: c.biz || DEF.biz, recv: c.recv || DEF.recv, orgRe: c.orgRe ?? DEF.orgRe }; };
  const setRules = o => { const c = rules(); for (const k of ['method', 'biz', 'recv']) if (Array.isArray(o && o[k])) c[k] = o[k]; if (o && o.orgRe != null) c.orgRe = s(o.orgRe); putJ('cp_rules', c); return c; };
  const resetRules = () => { putJ('cp_rules', {}); return rules(); };
  const texts = () => getJ('cp_texts', { b01: {}, b02: {} });
  const setTexts = o => { const t = texts(); for (const sec of ['b01', 'b02']) for (const [k, v] of Object.entries((o && o[sec]) || {})) { t[sec][k] = { ...(t[sec][k] || {}), ...v }; for (const f of Object.keys(t[sec][k])) if (t[sec][k][f] == null || t[sec][k][f] === '') delete t[sec][k][f]; } putJ('cp_texts', t); return t; };
  const ptypes = () => getJ('cp_ptype', {});
  const setPtype = (bp, v) => { const m = ptypes(); if (!v) delete m[s(bp)]; else m[s(bp)] = v === 'TC' ? 'TC' : 'CN'; putJ('cp_ptype', m); return { n: Object.keys(m).length }; };

  const day = d => s(d).slice(0, 10);
  // dòng tiền theo chiều: out = Có tiền, Nợ TK khác; in = Nợ tiền, Có TK khác
  function lines(dir, from, to) {
    const inn = dir === 'in', C = inn ? 'acc_debit' : 'acc_credit', X = inn ? 'acc_credit' : 'acc_debit';
    return all(`SELECT id, account_date d, document_no doc, ifnull(source_table,'') src, ${C} cash, ${X} ca, ${inn ? 'partner_credit' : 'partner_debit'} bp, ${inn ? 'bank_account' : 'bank_account_cr'} bank,
        amount a, ifnull(description,'') ds, ifnull(type_of_cost,'') tc, ifnull(created_by,'') u FROM entries
      WHERE (${C} LIKE '111%' OR ${C} LIKE '112%' OR ${C} LIKE '113%') AND NOT (${X} LIKE '111%' OR ${X} LIKE '112%' OR ${X} LIKE '113%') AND ifnull(source_table,'')<>'OPENING_BALANCE' AND account_date>=? AND account_date<=?`, from, to);
  }
  const txk = x => (x.src || '') + '|' + (s(x.doc) || '#' + x.id);
  function classifiers() {
    const R = rules(), P = ptypes(), org = re(R.orgRe), cat = new Map(all(`SELECT code_name, kind FROM partners_cat`).map(r => [r.code_name, r.kind]));
    const M = R.method.map(r => ({ ...r, A: pre(r.acc), K: re(r.kw), B: re(r.bank) })), Bz = R.biz.map(r => ({ ...r, A: pre(r.acc), K: re(r.kw), P: re(r.bp) })), Rv = R.recv.map(r => ({ ...r, A: pre(r.acc), K: re(r.kw) }));
    const hit = (A, a) => !A.length || A.some(p => s(a).startsWith(p));
    const method = x => { const t = x.ds + ' ' + x.tc; for (const r of M) if (hit(r.A, x.cash) && (!r.K || r.K.test(t)) && (!r.B || r.B.test(s(x.bank)))) return r.m; return String(x.cash).startsWith('111') ? 'Chi tiền mặt' : 'Internet banking'; };
    const biz = x => { const t = x.ds + ' ' + x.tc; for (const r of Bz) if (hit(r.A, x.ca) && (!r.K || r.K.test(t)) && (!r.P || r.P.test(s(x.bp)))) return { nv: r.nv, grp: r.grp || r.nv }; return { nv: 'Khác', grp: 'Khác' }; };
    const recv = x => { const t = x.ds + ' ' + x.tc; for (const r of Rv) if (hit(r.A, x.ca) && (!r.K || r.K.test(t))) return r.g; return 'Thu khác'; };
    // cá nhân / tổ chức: chỉnh tay → danh mục đối tượng (nhân viên = cá nhân; ngân hàng, nội bộ, đối tác quốc tế = tổ chức) → mã EMP → tên có dấu hiệu tổ chức
    const ptype = bp => { bp = s(bp); if (!bp) return 'Tổ chức'; if (P[bp]) return P[bp] === 'TC' ? 'Tổ chức' : 'Cá nhân'; const k = cat.get(bp);
      if (k === 'NV') return 'Cá nhân'; if (['NH', 'NB', 'TT', 'BN_QT', 'ROAMING'].includes(k)) return 'Tổ chức';
      const seg = bp.split('_'); if (seg.some(x => /EMP/i.test(x))) return 'Cá nhân'; const name = seg.length > 2 ? seg.slice(2).join(' ') : bp; return org && org.test(name) ? 'Tổ chức' : 'Cá nhân'; };
    return { method, biz, recv, ptype };
  }
  // phân vị và làm tròn ngưỡng (1 / 2 / 5 × 10^k, lên trên)
  const pct = (a, q) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), i = (b.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return b[lo] + (b[hi] - b[lo]) * (i - lo); };
  const nice = v => { if (!(v > 0)) return 0; const e = Math.pow(10, Math.floor(Math.log10(v))); for (const m of [1, 2, 5, 10]) if (m * e >= v) return m * e; return 10 * e; };

  function report(o = {}) {
    const from = day(o.from) || '0000-00-00', to = day(o.to) || '9999-12-31', K = classifiers(), noDep = o.noDep !== false;
    const days = Math.max(1, Math.round((new Date(to) - new Date(from)) / 864e5) + 1), weeks = days / 7;
    // ---- chi
    const O = lines('out', from, to).map(x => { const b = K.biz(x); return { ...x, k: txk(x), m: K.method(x), nv: b.nv, grp: b.grp, pt: K.ptype(x.bp) }; }).filter(x => !(noDep && x.grp === 'Khác – Gửi tiền có kỳ hạn'));
    const cell = () => ({ keys: new Set(), a: 0, lines: 0 }), add = (c, x) => { c.keys.add(x.k); c.a += x.a; c.lines++; }, out = c => ({ n: c.keys.size, a: c.a, lines: c.lines });
    const mt = new Map(), mx = new Map(), tot = cell();
    for (const x of O) { const m = mt.get(x.m) || mt.set(x.m, cell()).get(x.m); add(m, x); const kk = x.m + '|' + x.nv; add(mx.get(kk) || mx.set(kk, cell()).get(kk), x); add(tot, x); }
    const methods = [...METHODS, ...[...mt.keys()].filter(m => !METHODS.includes(m))];
    const b01chi = methods.map(m => ({ m, total: out(mt.get(m) || cell()), rows: [...NVS, ...[...new Set(O.filter(x => x.m === m).map(x => x.nv))].filter(v => !NVS.includes(v))].map(nv => ({ nv, ...out(mx.get(m + '|' + nv) || cell()) })) }));
    // ---- thu
    const I = lines('in', from, to).map(x => ({ ...x, k: txk(x), g: K.recv(x) })).filter(x => !(noDep && String(x.ca).startsWith('128')));
    const tg = new Map(); for (const x of I) add(tg.get(x.g) || tg.set(x.g, cell()).get(x.g), x);
    const b01thu = ['Thu bán hàng', 'Thu hộ', 'Thu khác'].map(g => ({ g, ...out(tg.get(g) || cell()) }));
    // ---- Biểu 02: nhóm chi tiết × cá nhân / tổ chức; min / max / ngưỡng theo giá trị từng giao dịch (gộp dòng cùng giao dịch trong nhóm)
    const g2 = new Map(); for (const x of O) { const kk = x.grp + '|' + x.pt, g = g2.get(kk) || g2.set(kk, { grp: x.grp, nv: x.nv, pt: x.pt, tx: new Map(), a: 0, lines: 0, bps: new Map() }).get(kk); g.tx.set(x.k, (g.tx.get(x.k) || 0) + x.a); g.a += x.a; g.lines++; g.bps.set(s(x.bp), (g.bps.get(s(x.bp)) || 0) + x.a); }
    const b02 = [...g2.values()].map(g => { const v = [...g.tx.values()], n = v.length, p95 = pct(v, 0.95);
      return { key: g.grp + '|' + g.pt, grp: g.grp, nv: g.nv, pt: g.pt, n, a: g.a, avg: n ? g.a / n : 0, perDayN: n / days, perDayA: g.a / days, perWeekN: n / weeks, perWeekA: g.a / weeks, min: n ? Math.min(...v) : 0, max: n ? Math.max(...v) : 0, p90: pct(v, 0.9), p95, thr: nice(p95), over: v.filter(y => y > nice(p95)).length, nbp: g.bps.size,
        top: [...g.bps.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([bp, a]) => ({ bp, a })) }; })
      .sort((a, b) => (GRP_ORDER.indexOf(a.grp) + 1 || 99) - (GRP_ORDER.indexOf(b.grp) + 1 || 99) || a.pt.localeCompare(b.pt));
    // ---- kiểm tra: dòng rơi vào "Khác" chưa có nhóm, đối tượng tự nhận diện
    const other = O.filter(x => x.grp === 'Khác'), oth = new Map(); for (const x of other) { const kk = s(x.ca).slice(0, 4); const g = oth.get(kk) || oth.set(kk, { acc: kk, n: 0, a: 0 }).get(kk); g.n++; g.a += x.a; }
    return { from, to, days, weeks, noDep, b01: { thu: b01thu, chi: b01chi, tot: out(tot), thuTot: out([...tg.values()].reduce((c, x) => { for (const k of x.keys) c.keys.add(k); c.a += x.a; c.lines += x.lines; return c; }, cell())) },
      b02, texts: texts(), methods, nvs: NVS, check: { otherByAcc: [...oth.values()].sort((a, b) => b.a - a.a) },
      detail: O.sort((a, b) => a.d.localeCompare(b.d) || a.k.localeCompare(b.k)).map(x => ({ d: x.d, m: x.m, nv: x.nv, grp: x.grp, pt: x.pt, bp: s(x.bp), a: x.a, k: x.k, ca: x.ca, cash: x.cash, ds: x.ds })) };
  }

  // nạp phần mô tả (đầu mối, hệ thống, rủi ro, đề xuất, đối tượng, ngưỡng) từ file mẫu đã lập – số liệu luôn tính lại từ hạch toán
  function importTexts(b1, b2) {
    const T = { b01: {}, b02: {} }, cl = v => s(v).replace(/\r\n?/g, '\n'), nm = v => s(v).replace(/[–—]/g, '–').replace(/\s+/g, ' ');
    const meth = v => { const x = nm(v).replace(/\(.*?\)/g, '').trim().toLowerCase(); return METHODS.find(m => x.startsWith(m.toLowerCase())) || (x.includes('ví') || x.includes('viettelpay') ? 'Chi Ví Mosan' : x.includes('mặt') ? 'Chi tiền mặt' : ''); };
    let sec = '', m = '', n1 = 0, n2 = 0;
    { const u = /đơn vị\s*:\s*(.+?)\s*[–—-]\s*kỳ/i.exec(s((b1 && b1[1] || [])[0])); if (u) T.b01._unit = { c: u[1] }; }
    for (const r of b1 || []) { const A = s(r[0]), B = nm(r[1]), C = nm(r[2]);
      if (/^I$/i.test(A)) { sec = 'thu'; continue; } if (/^II$/i.test(A)) { sec = 'chi'; continue; } if (!sec || /^tổng/i.test(B)) continue;
      const f = { c: cl(r[2]), d: cl(r[3]), e: cl(r[4]), h: cl(r[7]), i: cl(r[8]) };
      if (sec === 'thu' && B) { T.b01['thu|' + B] = f; n1++; continue; }
      if (sec === 'chi') { if (B) m = meth(B) || B; if (!m || !C) continue; const k = m + '|' + (/^cộng$/i.test(C) ? 'Cộng' : C); delete f.c; if (!/^cộng$/i.test(C) && !NVS.includes(C)) f.c = cl(r[2]); T.b01[k] = f; n1++; } }
    for (const r of b2 || []) { const A = nm(r[0]), P = nm(r[2]);
      if (/^ghi chú/i.test(A)) { T.b02._notes = { c: (b2.slice(b2.indexOf(r) + 1).map(x => cl(x[0])).filter(Boolean)).join('\n') }; break; }
      if (!A && (s(r[6]) || s(r[9]))) { T.b02._hdr = { g: cl(r[6]), j: cl(r[9]) }; continue; }
      if (!A || !/^(cá nhân|tổ chức)$/i.test(P)) continue; T.b02[A + '|' + (/^cá/i.test(P) ? 'Cá nhân' : 'Tổ chức')] = { b: cl(r[1]), j: cl(r[9]) }; n2++; }
    putJ('cp_texts', T); return { b01: n1, b02: n2 };
  }
  // danh sách đối tượng chi trong kỳ + loại cá nhân / tổ chức (để chỉnh tay)
  function partners(o = {}) { const from = day(o.from) || '0000-00-00', to = day(o.to) || '9999-12-31', K = classifiers(), P = ptypes(), m = new Map();
    for (const x of lines('out', from, to)) { const bp = s(x.bp); if (!bp) continue; const g = m.get(bp) || m.set(bp, { bp, n: 0, a: 0 }).get(bp); g.n++; g.a += x.a; }
    return [...m.values()].map(x => ({ ...x, pt: K.ptype(x.bp), manual: P[x.bp] || '' })).sort((a, b) => b.a - a.a); }
  return { report, rules, setRules, resetRules, texts, setTexts, importTexts, partners, setPtype, DEF: () => DEF, METHODS, NVS };
}
module.exports = { make, METHODS, NVS, DEF };
