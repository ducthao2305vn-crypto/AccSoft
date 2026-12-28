'use strict';
// Sổ chi tiết theo Tài khoản × Đối tượng × Khoản mục chi phí (Type of cost).
// Chọn TK (bắt buộc, tiền tố / nhiều TK) → toàn bộ; thêm đối tượng → chỉ đối tượng đó; thêm khoản mục → chỉ khoản mục đó.
// Đối tượng = đối tượng ở vế của TK (ghi Nợ → Business Partner, ghi Có → Bpartner credit). Khoản mục = type_of_cost của dòng.
// Mỗi nhóm TK chi tiết × đối tượng × khoản mục có: đầu kỳ (luỹ kế trước ngày "từ", kể cả số dư đầu kỳ), phát sinh Nợ / Có, cuối kỳ.
// Hiển thị: line = từng dòng hạch toán · doc = gom theo phiếu (số chứng từ + ngày) · month = tổng từng tháng · year = tổng từng năm.
const s = v => String(v ?? '').trim();
const okD = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '';
const r2 = v => Math.round((+v || 0) * 100) / 100;
const NOBP = '(trống)', NOTC = '(trống)';
const MODES = { line: 'Từng dòng hạch toán', doc: 'Gom theo phiếu', month: 'Tổng theo tháng', year: 'Tổng theo năm' };

function make(db, all) {
  const pres = a => [...new Set(String(a || '').split(/[,;\s]+/).map(x => x.replace(/[^0-9A-Za-z]/g, '')).filter(Boolean))];
  const accW = (P, c, exact) => '(' + P.map(p => exact ? `${c}='${p}'` : `${c} LIKE '${p}%'`).join(' OR ') + ')';
  // điều kiện đối tượng / khoản mục (giá trị đúng; '(trống)' = rỗng)
  const eqW = (col, v) => v == null || v === '' ? ['', []] : v === NOBP ? [` AND ifnull(trim(${col}),'')=''`, []] : [` AND trim(${col})=?`, [v]];

  function report(o = {}) {
    const P = pres(o.acc), exact = !!o.exact, f = okD(o.from) || '0000-01-01', t = okD(o.to) || '9999-12-31', mode = MODES[o.mode] ? o.mode : 'line';
    const bp = s(o.bp), tc = s(o.tc), q = s(o.q).toLowerCase();
    const base = { P, exact, from: okD(o.from), to: okD(o.to), mode, modeName: MODES[mode], bp, tc, q: s(o.q), accs: [], ob: 0, dr: 0, cr: 0, cb: 0, lines: 0, groups: 0 };
    if (!P.length) return base;
    const G = new Map(), key = (a, b, c) => a + '\u0001' + b + '\u0001' + c;
    const gOf = (a, b, c) => G.get(key(a, b, c)) || G.set(key(a, b, c), { acc: a, bp: b, tc: c, ob: 0, dr: 0, cr: 0, L: [] }).get(key(a, b, c));
    const [tW, tA] = eqW('e.type_of_cost', tc);
    for (const side of ['dr', 'cr']) {
      const ac = side === 'dr' ? 'e.acc_debit' : 'e.acc_credit', pc = side === 'dr' ? 'e.partner_debit' : 'e.partner_credit', ct = side === 'dr' ? 'e.acc_credit' : 'e.acc_debit';
      const [bW, bA] = eqW(pc, bp), sg = side === 'dr' ? 1 : -1;
      // đầu kỳ
      for (const r of all(`SELECT ${ac} a, ifnull(nullif(trim(${pc}),''),'${NOBP}') b, ifnull(nullif(trim(e.type_of_cost),''),'${NOTC}') c, sum(e.amount) v FROM entries e
          WHERE e.account_date<? AND ${accW(P, ac, exact)}${bW}${tW} GROUP BY 1,2,3`, f, ...bA, ...tA)) gOf(r.a, r.b, r.c).ob += sg * (r.v || 0);
      // phát sinh trong kỳ
      for (const r of all(`SELECT e.id rid, e.account_date d, e.ym, e.document_no doc, e.line_no line, ${ac} a, ${ct} ctr, e.amount v, ifnull(nullif(trim(${pc}),''),'${NOBP}') b,
          ifnull(nullif(trim(e.type_of_cost),''),'${NOTC}') c, e.description ds, e.contract, e.created_by u, e.source_table src FROM entries e
          WHERE e.account_date>=? AND e.account_date<=? AND ${accW(P, ac, exact)}${bW}${tW}`, f, t, ...bA, ...tA)) {
        if (q && ![r.doc, r.ds, r.contract, r.ctr, r.b, r.c].join(' ').toLowerCase().includes(q)) continue;
        const g = gOf(r.a, r.b, r.c), x = { rid: r.rid, d: r.d, ym: r.ym || String(r.d).slice(0, 7), doc: s(r.doc), line: r.line, ctr: s(r.ctr), ds: s(r.ds), contract: s(r.contract), u: s(r.u), dr: side === 'dr' ? r.v : 0, cr: side === 'cr' ? r.v : 0, ob: r.src === 'OPENING_BALANCE' };
        g.dr += x.dr; g.cr += x.cr; g.L.push(x);
      }
    }
    // tên TK
    const N = new Map(); for (const c of ['acc_debit', 'acc_credit']) for (const r of all(`SELECT ${c} a, max(${c}_name) n FROM entries WHERE ${accW(P, c, exact)} AND ifnull(${c}_name,'')<>'' GROUP BY 1`)) if (!N.has(r.a)) N.set(r.a, r.n);
    const byD = (x, y) => String(x.d).localeCompare(String(y.d)) || x.doc.localeCompare(y.doc) || (x.line ?? 0) - (y.line ?? 0) || x.rid - y.rid;
    const rowsOf = g => {
      g.L.sort(byD); let R;
      if (mode === 'line') R = g.L.map(x => ({ d: x.d, doc: x.doc, ctr: x.ctr, ds: x.ds, contract: x.contract, u: x.u, dr: x.dr, cr: x.cr }));
      else { const M = new Map(), uniq = (a, v) => { if (v && !a.includes(v)) a.push(v); };
        for (const x of g.L) { const k = mode === 'doc' ? x.d + '|' + (x.doc || '#' + x.rid) : mode === 'month' ? x.ym : String(x.d).slice(0, 4);
          let r = M.get(k); if (!r) M.set(k, r = { k, d: x.d, doc: mode === 'doc' ? x.doc : '', n: 0, dr: 0, cr: 0, C: [], D: [], K: [] });
          r.n++; r.dr += x.dr; r.cr += x.cr; uniq(r.C, x.ctr); uniq(r.D, x.ds); uniq(r.K, x.doc); }
        R = [...M.values()].map(r => ({ d: r.d, doc: r.doc, per: mode === 'month' ? r.k : mode === 'year' ? r.k : '', n: r.n, nDoc: r.K.length, ctr: r.C.join(', '), ds: mode === 'doc' ? r.D.slice(0, 3).join(' | ') + (r.D.length > 3 ? ` (+${r.D.length - 3})` : '') : '', dr: r.dr, cr: r.cr })); }
      let b = g.ob; for (const r of R) { b += r.dr - r.cr; r.bal = r2(b); r.dr = r2(r.dr); r.cr = r2(r.cr); }
      return R; };
    // cây TK → đối tượng → khoản mục
    const A = new Map();
    for (const g of G.values()) { if (Math.abs(g.ob) < 0.005 && !g.L.length) continue;
      const a = A.get(g.acc) || A.set(g.acc, { acc: g.acc, name: N.get(g.acc) || '', ob: 0, dr: 0, cr: 0, B: new Map() }).get(g.acc);
      const b = a.B.get(g.bp) || a.B.set(g.bp, { bp: g.bp, ob: 0, dr: 0, cr: 0, tcs: [] }).get(g.bp);
      const it = { tc: g.tc, ob: r2(g.ob), dr: r2(g.dr), cr: r2(g.cr), cb: r2(g.ob + g.dr - g.cr), n: g.L.length, rows: rowsOf(g) };
      b.tcs.push(it); for (const z of [a, b]) { z.ob += g.ob; z.dr += g.dr; z.cr += g.cr; } }
    const fin = z => { z.ob = r2(z.ob); z.dr = r2(z.dr); z.cr = r2(z.cr); z.cb = r2(z.ob + z.dr - z.cr); return z; };
    const accs = [...A.values()].sort((x, y) => x.acc.localeCompare(y.acc)).map(a => { fin(a);
      a.bps = [...a.B.values()].sort((x, y) => x.bp.localeCompare(y.bp)).map(b => { fin(b); b.tcs.sort((x, y) => x.tc.localeCompare(y.tc)); return b; }); delete a.B; return a; });
    const tot = accs.reduce((q2, a) => ({ ob: q2.ob + a.ob, dr: q2.dr + a.dr, cr: q2.cr + a.cr }), { ob: 0, dr: 0, cr: 0 });
    let lines = 0, groups = 0; for (const a of accs) for (const b of a.bps) for (const c of b.tcs) { lines += c.n; groups++; }
    return { ...base, accs, ob: r2(tot.ob), dr: r2(tot.dr), cr: r2(tot.cr), cb: r2(tot.ob + tot.dr - tot.cr), lines, groups };
  }
  // khoản mục của TK (+ đối tượng) trong kỳ – để chọn
  function items(o = {}) {
    const P = pres(o.acc); if (!P.length) return [];
    const f = okD(o.from) || '0000-01-01', t = okD(o.to) || '9999-12-31', bp = s(o.bp), G = new Map();
    for (const side of ['dr', 'cr']) { const ac = side === 'dr' ? 'e.acc_debit' : 'e.acc_credit', pc = side === 'dr' ? 'e.partner_debit' : 'e.partner_credit', [bW, bA] = eqW(pc, bp);
      for (const r of all(`SELECT ifnull(nullif(trim(e.type_of_cost),''),'${NOTC}') c, sum(CASE WHEN e.account_date>=? THEN 1 ELSE 0 END) n, sum(CASE WHEN e.account_date>=? THEN e.amount ELSE 0 END) v, sum(e.amount) b
          FROM entries e WHERE e.account_date<=? AND ${accW(P, ac, !!o.exact)}${bW} GROUP BY 1`, f, f, t, ...bA)) {
        const g = G.get(r.c) || G.set(r.c, { tc: r.c, n: 0, dr: 0, cr: 0, cb: 0 }).get(r.c); g.n += r.n || 0; g[side] += r.v || 0; g.cb += (side === 'dr' ? 1 : -1) * (r.b || 0); } }
    return [...G.values()].filter(g => g.n || Math.abs(g.cb) > 0.004).map(g => ({ ...g, dr: r2(g.dr), cr: r2(g.cr), cb: r2(g.cb) })).sort((a, b) => a.tc.localeCompare(b.tc));
  }
  return { report, items };
}

// HTML để in / xuất PDF (ngang A4)
const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const vn = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
const fm = v => Math.abs(v) < 0.005 ? '' : (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const perLb = (m, p) => m === 'month' ? `T${+p.slice(5)}/${p.slice(0, 4)}` : p;
function html(R, co = {}) {
  const m = R.mode, line = m === 'line', doc = m === 'doc', sum = m === 'month' || m === 'year';
  const head = sum ? ['Kỳ', 'Đối tượng', 'Khoản mục', 'Số phiếu', 'Số dòng', 'TK đối ứng'] : ['Ngày', 'Số chứng từ', 'Đối tượng', 'Khoản mục', ...(doc ? ['Số dòng'] : []), 'TK đối ứng', 'Diễn giải'];
  const bt = (b, c) => `<td class=bt>${esc(b.bp)}</td><td class=bt>${esc(c.tc)}</td>`;
  const nc = head.length + 3;
  const tr = (cells, cls = '') => `<tr class="${cls}">${cells}</tr>`;
  const money = (o, dr, cr, cb) => `<td class=n>${fm(dr)}</td><td class=n>${fm(cr)}</td><td class=n>${fm(cb)}</td>`;
  const lbRow = (lb, z, cls) => tr(`<td colspan=${head.length}>${lb}</td>${money(z, z.dr, z.cr, z.cb)}`, cls);
  let body = '';
  for (const a of R.accs) {
    body += tr(`<td colspan=${nc}>Tài khoản ${esc(a.acc)}${a.name ? ' – ' + esc(a.name) : ''}</td>`, 'h1');
    for (const b of a.bps) {
      body += tr(`<td colspan=${nc}>Đối tượng: ${esc(b.bp)}</td>`, 'h2');
      for (const c of b.tcs) {
        body += tr(`<td colspan=${head.length}>Khoản mục: ${esc(c.tc)} · đầu kỳ</td><td class=n></td><td class=n></td><td class=n>${fm(c.ob)}</td>`, 'h3');
        for (const r of c.rows) body += tr(sum ? `<td>${esc(perLb(m, r.per))}</td>${bt(b, c)}<td class=n>${r.nDoc}</td><td class=n>${r.n}</td><td>${esc(r.ctr)}</td>${money(0, r.dr, r.cr, r.bal)}`
          : `<td>${vn(r.d)}</td><td>${esc(r.doc)}</td>${bt(b, c)}${doc ? `<td class=n>${r.n}</td>` : ''}<td>${esc(r.ctr)}</td><td class=ds>${esc(r.ds)}</td>${money(0, r.dr, r.cr, r.bal)}`);
        body += lbRow(`Cộng khoản mục ${esc(c.tc)}`, c, 't3');
      }
      if (b.tcs.length > 1) body += lbRow(`Cộng đối tượng ${esc(b.bp)} (đầu kỳ ${fm(b.ob) || '0'})`, b, 't2');
    }
    body += lbRow(`Cộng tài khoản ${esc(a.acc)} (đầu kỳ ${fm(a.ob) || '0'})`, a, 't1');
  }
  if (R.accs.length > 1) body += lbRow(`Tổng cộng (đầu kỳ ${fm(R.ob) || '0'})`, R, 't0');
  const flt = [`Tài khoản: ${esc(R.P.join(', '))}${R.exact ? ' (đúng mã)' : ''}`, `Đối tượng: ${esc(R.bp || 'Tất cả')}`, `Khoản mục: ${esc(R.tc || 'Tất cả')}`, `Từ ${vn(R.from) || '…'} đến ${vn(R.to) || '…'}`, esc(R.modeName)].join(' · ');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:Arial,Helvetica,sans-serif;font-size:9.5px;color:#101828;margin:0}h1{font-size:15px;margin:0 0 2px;color:#E8501C}.sub{color:#475467;margin-bottom:8px}
    table{width:100%;border-collapse:collapse}th{background:#1F3864;color:#fff;padding:4px;border:1px solid #98A2B3;font-size:9px}td{padding:3px 4px;border:1px solid #D0D5DD;vertical-align:top}
    td.n{text-align:right;white-space:nowrap}td.ds{max-width:300px}td.bt{max-width:130px;font-size:8.5px}thead{display:table-header-group}tr{page-break-inside:avoid}
    .h1 td{background:#E8501C;color:#fff;font-weight:700}.h2 td{background:#FFF1EB;font-weight:700}.h3 td{background:#F9FAFB;font-style:italic}
    .t3 td{font-weight:700;background:#F2F4F7}.t2 td{font-weight:700;background:#FDEAD7}.t1 td{font-weight:700;background:#FCD9BD}.t0 td{font-weight:700;background:#1F3864;color:#fff}
  </style></head><body><h1>SỔ CHI TIẾT TÀI KHOẢN × ĐỐI TƯỢNG × KHOẢN MỤC</h1><div class="sub">${co.name ? esc(co.name) + ' · ' : ''}${flt}</div>
  <table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}<th>Nợ</th><th>Có</th><th>Số dư (Nợ +, Có −)</th></tr></thead><tbody>${body || `<tr><td colspan=${nc}>Không có số liệu</td></tr>`}</tbody></table></body></html>`;
}
module.exports = { make, html, MODES, NOBP };
