'use strict';
// Gắn Nợ – Có theo chứng từ cho một tài khoản bất kỳ (vd 33888, 335, 3311, 138812).
// Bên PHÁT SINH: Có (TK nợ phải trả / nguồn vốn) hoặc Nợ (TK đầu 1, 2, 6, 8); bên TẤT TOÁN: phía còn lại. Số âm đổi bên.
// Các dòng cùng TK + số chứng từ (+ đối tượng nếu ghép theo đối tượng) gộp thành một đơn vị; khoá đơn vị ổn định qua nạp lại dữ liệu.
// Tự gắn: ⓪ thủ công ① cùng số chứng từ ② diễn giải bên tất toán ghi số chứng từ bên phát sinh ③ cùng kỳ ghi trong diễn giải (trích / huỷ trích)
//         ④ theo ngày: 1 – 1 đúng số tiền, không có thì 1 tất toán = tổng nhiều phát sinh ⑤ 1 phát sinh = tổng nhiều tất toán. Bút toán người dùng "nhả" chờ gắn thủ công, không tự gắn lại.
const s = v => String(v ?? '').trim(), r2 = v => Math.round((v || 0) * 100) / 100;
const okD = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '';
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// kỳ ghi trong diễn giải → YYYY-MM ("Mar 2026", "03/2026", "T3/2026", "tháng 3/2026", "2026-03")
function period(t) { t = String(t || '').toLowerCase(); let m;
  if ((m = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s.\-/']*(\d{2,4})\b/))) { const y = +m[2] < 100 ? 2000 + +m[2] : +m[2]; return `${y}-${String(MON[m[1]]).padStart(2, '0')}`; }
  if ((m = t.match(/\b(20\d{2})[-/.](0?[1-9]|1[0-2])\b/))) return `${m[1]}-${m[2].padStart(2, '0')}`;
  if ((m = t.match(/(?:\bt|tháng|thang|month|m)?\s*\b(0?[1-9]|1[0-2])\s*[/.\-]\s*(20\d{2})\b/))) return `${m[2]}-${m[1].padStart(2, '0')}`;
  return ''; }
function subset(C, target, kMax, tolC) { let steps = 0, best = null; const n = C.length, suf = []; for (let i = n - 1, t = 0; i >= 0; i--) { t += C[i].c; suf[i] = t; }
  const go = (i, sum, pick) => { if (best || ++steps > 120000) return; if (Math.abs(sum - target) <= tolC && pick.length > 1) { best = pick.slice(); return; }
    if (pick.length >= kMax || i >= n || sum > target + tolC || sum + suf[i] < target - tolC) return;
    pick.push(C[i]); go(i + 1, sum + C[i].c, pick); pick.pop(); go(i + 1, sum, pick); };
  go(0, 0, []); return best; }

function make(db, all, get) {
  const gset = k => { const r = get(`SELECT v FROM settings WHERE k=?`, k); try { return r && r.v ? JSON.parse(r.v) : null; } catch { return null; } };
  const sset = (k, v) => db.prepare(`INSERT OR REPLACE INTO settings(k, v) VALUES(?, ?)`).run(k, JSON.stringify(v));
  const store = acc => gset('dcm_' + acc) || { man: [], hold: [] };
  const normAcc = a => s(a).replace(/[^0-9A-Za-z]/g, '');

  function load(o) { const acc = normAcc(o.acc); if (!acc) throw new Error('Nhập tài khoản');
    const to = okD(o.to) || '9999-12-31', exact = !!o.exact, byBp = o.byBp !== false && o.byBp !== 0 && o.byBp !== '0';
    const mt = c => exact ? `${c}=?` : `${c} LIKE ? || '%'`, isA = a => exact ? s(a) === acc : s(a).startsWith(acc);
    const assetLike = /^[1268]/.test(acc), A = [], B = [];
    for (const x of all(`SELECT id, account_date d, document_no doc, acc_debit dr, acc_credit cr, amount a, description ds, partner_debit bpD, partner_credit bpC, type_of_cost tc FROM entries WHERE account_date<=? AND (${mt('acc_debit')} OR ${mt('acc_credit')}) AND ifnull(acc_debit,'') NOT LIKE '911%' AND ifnull(acc_credit,'') NOT LIKE '911%' ORDER BY account_date, id`, to, acc, acc)) {
      for (const side of ['dr', 'cr']) { if (!isA(x[side])) continue;
        const bp = s(side === 'dr' ? x.bpD : x.bpC), raw = { id: x.id, acc: s(x[side]), d: x.d, doc: s(x.doc), a: Math.abs(x.a), ds: x.ds || '', bp, tc: s(x.tc), other: s(side === 'dr' ? x.cr : x.dr), side };
        if (!x.a) continue; const credit = (side === 'cr') === (x.a > 0); ((credit !== assetLike) ? A : B).push(raw); } }
    const unit = (L, tag) => { const m = new Map(); for (const x of L) { const k = `${tag}|${x.acc}|${byBp ? x.bp : ''}|${x.doc || '#' + x.id}`; let u = m.get(k);
        if (!u) m.set(k, u = { k, acc: x.acc, bp: x.bp, doc: x.doc || '(không số)', d: x.d, a: 0, n: 0, ds: x.ds, per: '', lines: [] });
        u.a += x.a; u.n++; if (x.d < u.d) u.d = x.d; u.lines.push({ id: x.id, d: x.d, a: r2(x.a), ds: x.ds, bp: x.bp, tc: x.tc, other: x.other, side: x.side }); }
      const U = [...m.values()].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0); for (const u of U) { u.a = r2(u.a); u.c = Math.round(u.a * 100); u.g = 0; u.per = period(u.lines.map(l => l.ds).join(' ')); } return U; };
    return { acc, to, exact, byBp, assetLike, A: unit(A, 'A'), B: unit(B, 'B') }; }

  function match(o = {}) { const L = load(o), { A, B } = L, from = okD(o.from) || '0000-01-01', tol = Math.max(0.005, +o.tol || 0.5), tolC = Math.round(tol * 100), ST = store(L.acc), hold = new Set(ST.hold || []);
    const fA = x => !x.g && !hold.has(x.k), fM = x => !x.g, eqC = (x, y) => Math.abs(x - y) <= tolC, sameBp = (x, y) => !L.byBp || x.bp === y.bp, groups = [];
    const mk = (a, b, how, force) => { if (!a.length || !b.length) return false;       const id = groups.length + 1, sa = r2(a.reduce((q, x) => q + x.a, 0)), sb = r2(b.reduce((q, x) => q + x.a, 0)); for (const x of a.concat(b)) x.g = id;
      groups.push({ id, how, bp: a[0].bp, a, b, sa, sb, diff: r2(sa - sb), d: a.concat(b).map(x => x.d).sort().pop() }); return true; };
    const byK = new Map(A.concat(B).map(x => [x.k, x]));
    // ⓪ thủ công
    for (const m of ST.man || []) { const a = m.a.map(k => byK.get(k)).filter(x => x && fM(x) && x.k[0] === 'A'), b = m.b.map(k => byK.get(k)).filter(x => x && fM(x) && x.k[0] === 'B'); if (a.length && b.length) mk(a, b, 'Gắn thủ công', true); }
    // ① cùng số chứng từ
    const dK = x => `${x.acc}|${L.byBp ? x.bp : ''}|${x.doc}`, bByDoc = new Map(); for (const b of B) if (b.doc !== '(không số)') (bByDoc.get(dK(b)) || bByDoc.set(dK(b), []).get(dK(b))).push(b);
    for (const a of A) { if (!fA(a) || a.doc === '(không số)') continue; const b = (bByDoc.get(dK(a)) || []).filter(fA); if (b.length) mk([a], b, 'Cùng số chứng từ'); }
    // ② diễn giải bên tất toán ghi số chứng từ bên phát sinh
    const up = t => String(t || '').toUpperCase(), aDocs = new Map(); for (const a of A) if (a.doc.length >= 4) (aDocs.get(up(a.doc)) || aDocs.set(up(a.doc), []).get(up(a.doc))).push(a);
    if (aDocs.size && aDocs.size < 20000) for (const b of B) { if (!fA(b)) continue; const t = up(b.lines.map(l => l.ds).join(' ')), hit = [];
      for (const w of t.split(/[^0-9A-Z_\-/.]+/)) { const L2 = aDocs.get(w); if (L2) for (const a of L2) if (fA(a) && sameBp(a, b) && !hit.includes(a)) hit.push(a); }
      if (hit.length && eqC(hit.reduce((q, x) => q + x.c, 0), b.c)) mk(hit, [b], 'Diễn giải ghi số chứng từ'); }
    // ③ cùng kỳ trong diễn giải (trích kỳ M ↔ huỷ trích kỳ M), cùng đối tượng, tổng bằng nhau
    const pk = x => `${x.acc}|${x.bp}|${x.per}`, pa = new Map(), pb = new Map();
    for (const a of A) if (fA(a) && a.per) (pa.get(pk(a)) || pa.set(pk(a), []).get(pk(a))).push(a); for (const b of B) if (fA(b) && b.per) (pb.get(pk(b)) || pb.set(pk(b), []).get(pk(b))).push(b);
    for (const [k, a] of pa) { const b = (pb.get(k) || []).filter(fA), a2 = a.filter(fA); if (b.length && a2.length && eqC(a2.reduce((q, x) => q + x.c, 0), b.reduce((q, x) => q + x.c, 0))) mk(a2, b, 'Cùng kỳ trong diễn giải'); }
    // ④ theo ngày tất toán: 1 – 1 đúng số tiền; không có thì 1 tất toán = tổng nhiều phát sinh (≤ 10, trong 366 ngày trước)
    const dAdd = (d, k) => new Date(new Date(d).getTime() + k * 864e5).toISOString().slice(0, 10), idx = new Map(), ik = x => `${x.acc}|${L.byBp ? x.bp : ''}|${x.c}`;
    for (const a of A) (idx.get(ik(a)) || idx.set(ik(a), []).get(ik(a))).push(a);
    const pool = new Map(), pkk = x => `${x.acc}|${L.byBp ? x.bp : ''}`; for (const a of A) (pool.get(pkk(a)) || pool.set(pkk(a), []).get(pkk(a))).push(a);
    for (const b of B) { if (!fA(b)) continue; let a = (idx.get(ik(b)) || []).find(a => fA(a) && a.d <= b.d);
      if (!a && tolC) for (const dc of [-1, 1]) for (let c = 1; c <= tolC && !a; c++) a = (idx.get(`${b.acc}|${L.byBp ? b.bp : ''}|${b.c + dc * c}`) || []).find(a => fA(a) && a.d <= b.d);
      if (a && mk([a], [b], 'Đúng số tiền')) continue;
      const lo = dAdd(b.d, -366), C = (pool.get(pkk(b)) || []).filter(a => fA(a) && a.d <= b.d && a.d >= lo).slice(-22), S = subset(C, b.c, 10, tolC); if (S) mk(S, [b], 'Một bút toán tất toán cho nhiều chứng từ'); }
    // ⑤ 1 phát sinh = tổng nhiều tất toán (≤ 6, trong 366 ngày sau)
    const poolB = new Map(); for (const b of B) (poolB.get(pkk(b)) || poolB.set(pkk(b), []).get(pkk(b))).push(b);
    for (const a of A) { if (!fA(a)) continue; const hi = dAdd(a.d, 366), C = (poolB.get(pkk(a)) || []).filter(b => fA(b) && b.d >= a.d && b.d <= hi).slice(0, 16), S = subset(C, a.c, 6, tolC); if (S) mk([a], S, 'Nhiều bút toán tất toán cho một chứng từ'); }
    // ⑥ cùng kỳ + cùng đối tượng nhưng lệch số tiền (huỷ trích thiếu / thừa) – gom thành nhóm lệch
    for (const [k, a] of pa) { const b = (pb.get(k) || []).filter(fA), a2 = a.filter(fA); if (b.length && a2.length) mk(a2, b, 'Cùng kỳ – lệch số tiền'); }
    for (const g of groups) if (Math.abs(g.diff) >= tol) g.hint = g.diff > 0 ? `Bên tất toán thiếu ${g.diff.toLocaleString('en-US')} (còn treo)` : `Bên tất toán thừa ${(-g.diff).toLocaleString('en-US')}`;
    const inR = d => d >= from && d <= L.to, out = x => { const { c, g, ...y } = x; return { ...y, prior: y.d < from, hold: hold.has(y.k) }; };
    const bp = s(o.bp), okBp = x => !bp || (bp === '(không có đối tượng)' ? !x.bp : x.bp === bp);
    const G = groups.filter(g => g.a.concat(g.b).some(x => inR(x.d)) && (okBp(g.a[0]) || okBp(g.b[0]))).map(g => ({ ...g, a: g.a.map(out), b: g.b.map(out) }));
    const oA = A.filter(x => fM(x) && okBp(x)).map(out), oB = B.filter(x => fM(x) && okBp(x)).map(out), sm = (Lx, f = () => true) => r2(Lx.filter(f).reduce((q, x) => q + x.a, 0));
    const allA = A.filter(okBp), allB = B.filter(okBp), gAll = groups.filter(g => okBp(g.a[0]));
    const sum = { ob: r2(sm(allA, x => x.d < from) - sm(allB, x => x.d < from)), aIn: sm(allA, x => inR(x.d)), bIn: sm(allB, x => inR(x.d)), bal: r2(sm(allA) - sm(allB)),
      openAPrior: sm(oA, x => x.prior), openAIn: sm(oA, x => !x.prior), openB: sm(oB), gDiff: r2(gAll.reduce((q, g) => q + g.diff, 0)) };
    const bps = [...new Set(A.concat(B).map(x => x.bp || '(không có đối tượng)'))].sort();
    return { acc: L.acc, exact: L.exact, byBp: L.byBp, assetLike: L.assetLike, from: from === '0000-01-01' ? '' : from, to: L.to === '9999-12-31' ? '' : L.to, tol,
      sideA: L.assetLike ? 'Phát sinh Nợ' : 'Phát sinh Có', sideB: L.assetLike ? 'Có (tất toán)' : 'Nợ (tất toán)', groups: G, openA: oA, openB: oB, sum, bps, nHold: hold.size,
      n: { groups: G.length, gOk: G.filter(g => Math.abs(g.diff) < tol).length, gDiff: G.filter(g => Math.abs(g.diff) >= tol).length, man: G.filter(g => g.how === 'Gắn thủ công').length } }; }

  // thao tác: add {a:[keys], b:[keys]} gắn thủ công; release {keys:[...], how} nhả nhóm (thủ công → xoá, tự động → chặn tự gắn lại); unblock: bỏ hết chặn
  function save(o = {}) { const acc = normAcc(o.acc); if (!acc) throw new Error('Nhập tài khoản'); const ST = store(acc); ST.man = ST.man || []; ST.hold = ST.hold || [];
    if (o.add) { const a = [].concat(o.add.a || []).map(String), b = [].concat(o.add.b || []).map(String); if (!a.length || !b.length) throw new Error('Chọn ít nhất 1 bút toán mỗi bên');
      const used = new Set(a.concat(b)); ST.man = ST.man.filter(m => !m.a.concat(m.b).some(k => used.has(k))); ST.man.push({ a, b, at: new Date().toISOString().slice(0, 10) }); ST.hold = ST.hold.filter(k => !used.has(k)); }
    // nhả: bỏ nhóm thủ công chứa các bút toán này; các bút toán được giữ lại "chờ gắn thủ công" (máy không tự gắn lại)
    if (o.release) { const ks = new Set([].concat(o.release.keys || []).map(String)); ST.man = ST.man.filter(m => !m.a.concat(m.b).some(k => ks.has(k))); for (const k of ks) if (!ST.hold.includes(k)) ST.hold.push(k); }
    if (o.unhold) { const ks = o.unhold === true ? null : new Set([].concat(o.unhold).map(String)); ST.hold = ks ? ST.hold.filter(k => !ks.has(k)) : []; }
    sset('dcm_' + acc, ST); return { man: ST.man.length, hold: ST.hold.length }; }
  return { match, save };
}
module.exports = { make, period };
