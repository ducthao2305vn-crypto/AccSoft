'use strict';
// Kết quả kinh doanh quản trị nhiều đơn vị (file theo dõi "DLG_CT": khối cột VTL | TFU | Cộng ngang × các năm 2013 → 2030,
// dòng = đúng mẫu Báo cáo KQKD của app). Các năm đã có giữ số của file; năm hiện tại của đơn vị dùng app (VTL) lấy từ
// Báo cáo KQKD tính trên hạch toán; đơn vị khác (TFU) nhập theo mẫu. Dòng tổng / Cộng ngang tính lại bằng công thức của file;
// dòng tổng phụ chỉ có số dán cứng trong file → tính lại theo công thức của mẫu KQKD.
const FK = require('./finkpi');
const { parseBook, evaluate, colS } = FK;
const KQK = require('./kqkd');
const norm = s => String(s ?? '').trim();
const nk = s => norm(s).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '');
const isNum = v => typeof v === 'number' && isFinite(v);

// Tính đủ các dòng của mẫu từ số dòng lá / tham số (giống kqkd.compute)
function evalRows(L, P, leaf) {
  const fn = new Map(); for (const l of L) if (l.kind === 'calc') { try { fn.set(l.row, KQK.compile(l.expr)); } catch { fn.set(l.row, null); } }
  const byRow = new Map(L.map(l => [l.row, l])), memo = new Map(), stack = new Set();
  const V = row => { row = +row; if (memo.has(row)) return memo.get(row); const l = byRow.get(row); let v = 0;
    if (!l) v = 0; else if (l.kind === 'leaf' || l.kind === 'label') v = leaf.get(row) || 0; else if (l.kind === 'param') v = leaf.has(row) ? leaf.get(row) : (P[row] != null ? +P[row] : 0);
    else if (l.kind === 'calc' && fn.get(row) && !stack.has(row)) { stack.add(row); try { v = fn.get(row)(V, (a, b) => { let s = 0; for (let k = +a; k <= +b; k++) s += V(k); return s; }, (x, y) => (isFinite(x) ? x : y)); } catch { v = 0; } stack.delete(row); }
    if (!isFinite(v)) v = 0; memo.set(row, v); return v; };
  return Object.fromEntries(L.map(l => [l.row, V(l.row)]));
}

// Bố cục: dòng tiêu đề năm (≥ 10 ô năm), các khối năm liên tiếp; tên khối ở dòng trên (vd "VTL _2013_2030")
function layout(S) {
  const C = S.cells, v = a => (C[a] || {}).v;
  for (let r = 1; r <= Math.min(S.mr, 10); r++) {
    const runs = []; let run = [];
    for (let c = 1; c <= S.mc + 1; c++) { const x = v(colS(c) + r); if (isNum(x) && Number.isInteger(x) && x >= 2000 && x <= 2100) run.push({ c, y: x }); else { if (run.length >= 5) runs.push(run); run = []; } }
    if (runs.reduce((s, x) => s + x.length, 0) < 10) continue;
    let lab = 0; for (let c = 1; c < runs[0][0].c; c++) for (let rr = 1; rr <= r; rr++) if (/khoản mục.*tiếng việt/i.test(String(v(colS(c) + rr) ?? ''))) lab = c;
    const stt = 1, en = (() => { for (let c = 1; c < runs[0][0].c; c++) for (let rr = 1; rr <= r; rr++) if (/khoản mục.*tiếng anh/i.test(String(v(colS(c) + rr) ?? ''))) return c; return 0; })();
    const blocks = runs.map((rn, i) => { let name = ''; for (let rr = r - 1; rr >= 1 && !name; rr--) for (let c = rn[0].c; c >= Math.max(1, rn[0].c - 2) && !name; c--) { const x = v(colS(c) + rr); if (typeof x === 'string' && x.trim()) name = x.trim(); }
      name = (name.split(/[ _]+(?=\d{4}|_)/)[0] || name).replace(/_\d{4}.*$/, '').trim() || `Khối ${i + 1}`;
      return { name, sum: /cộng|tổng|total|consol/i.test(name), cols: rn }; });
    return { hr: r, lab: lab || 4, en, stt, blocks };
  }
  return null;
}

function make(db, all, get, KQ) {
  db.exec(`CREATE TABLE IF NOT EXISTS mg_store(k TEXT PRIMARY KEY, v BLOB)`);
  const getS = k => { const r = get(`SELECT v FROM mg_store WHERE k=?`, k); return r ? r.v : null; };
  const putS = (k, v) => db.prepare(`INSERT OR REPLACE INTO mg_store(k, v) VALUES(?, ?)`).run(k, v);
  const J = (k, d) => { const s = getS(k); try { return s == null ? d : JSON.parse(Buffer.isBuffer(s) || s instanceof Uint8Array ? Buffer.from(s).toString('utf8') : s); } catch { return d; } };
  let cache = null, cver = null;
  const book = () => { const ver = String(getS('ver') ?? ''); if (!(cache && cver === ver)) { cache = J('book', null); cver = ver; } return cache; };
  const imp = () => J('imp', {}); // {đơn vị: {năm: {dòng: số}}}
  const tpl = () => KQ.tpl(), params = () => { try { return KQ.compute([]).params || {}; } catch { return {}; } };

  function importBook(data, name) {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'base64');
    const B = parseBook(buf); let pick = null;
    for (const n of B.names) { const L = layout(B.sheets[n]); if (L && L.blocks.length >= 2) { pick = { n, L }; break; } }
    if (!pick) throw new Error('Không thấy sheet có các khối năm theo đơn vị (vd: VTL 2013…2030 | TFU 2013…2030 | Cộng ngang)');
    const S = B.sheets[pick.n], T = tpl(); let ok = 0; for (const l of T) if (nk((S.cells[colS(pick.L.lab) + l.row] || {}).v) === nk(l.vn)) ok++;
    if (ok < T.length * 0.8) throw new Error(`Dòng của sheet ${pick.n} không khớp mẫu Báo cáo KQKD (${ok}/${T.length} dòng trùng tên) – cần đúng mẫu DLG_CT`);
    const doc = { name: norm(name) || 'file', at: new Date().toISOString(), sheet: pick.n, cells: S.cells, mr: S.mr, mc: S.mc, L: pick.L, match: ok };
    putS('book', JSON.stringify(doc)); putS('ver', doc.at);
    return { file: doc.name, sheet: pick.n, blocks: pick.L.blocks.map(b => `${b.name} ${b.cols[0].y}–${b.cols[b.cols.length - 1].y}`), rows: ok, of: T.length };
  }

  const ledgerEnt = b => { const L = b.L, own = L.blocks.filter(x => !x.sum); return (own.find(x => /vtl|viettel|telemor/i.test(x.name)) || own[0] || {}).name; };

  function build(opt = {}) {
    const b = book(); if (!b) return { empty: true };
    const T = tpl(), P = params(), L = b.L, sh = b.sheet, own = ledgerEnt(b);
    const ms = all(`SELECT DISTINCT ym FROM entries WHERE ym>=? ORDER BY ym`, '2000-01').map(r => r.ym), Y = ms.length ? +ms[ms.length - 1].slice(0, 4) : new Date().getFullYear();
    const msY = ms.filter(m => m.startsWith(Y + '-')), to = msY.includes(opt.to) ? opt.to : msY[msY.length - 1] || null;
    const C = { ...b.cells }, B = { names: [sh], sheets: { [sh]: { cells: C, mr: b.mr, mc: b.mc } } }, ov = {}, src = {};
    const setYear = (blk, y, vals, why) => { const col = (blk.cols.find(o => o.y === y) || {}).c; if (!col) return 0; let n = 0;
      for (const l of T) { const a = colS(col) + l.row; const v = vals[l.row]; /* ghi đè cả ô công thức: mẫu KQKD tính khớp file, công thức file có ô đọc lỗi */ if (!isNum(v)) continue; ov[sh + '!' + a] = v; src[a] = why; n++; } return n; };
    // VTL năm hiện tại: Báo cáo KQKD trên hạch toán
    let kqInfo = null;
    if (to) { const blk = L.blocks.find(x => x.name === own); if (blk) { const r = KQ.compute([{ key: 'y', from: `${Y}-01`, to }]); setYear(blk, Y, r.values[0] || {}, 'ledger'); kqInfo = { unmapped: (r.unmapped || []).length }; } }
    // đơn vị khác: số đã nhập theo mẫu (lá) → tính đủ các dòng theo mẫu
    const I = imp();
    for (const [ent, years] of Object.entries(I)) { const blk = L.blocks.find(x => x.name === ent); if (!blk) continue;
      for (const [y, rows] of Object.entries(years)) setYear(blk, +y, evalRows(T, P, new Map(Object.entries(rows).map(([k, v]) => [+k, +v]))), 'import'); }
    // khối Cộng ngang của các năm có số mới: dòng lá = tổng dòng lá các đơn vị, tham số (thuế suất, tỷ lệ sở hữu…) theo đơn vị dùng app → tính đủ theo mẫu
    // (file chỉ có công thức ở dòng tổng chính; dòng tổng phụ chi tiết là số dán cứng nên phải tính lại)
    const sumB = L.blocks.find(x => x.sum), unitB = L.blocks.filter(x => !x.sum), ownB = unitB.find(x => x.name === own) || unitB[0];
    const changed = new Set([...(to ? [Y] : []), ...Object.values(I).flatMap(z => Object.keys(z).map(Number))]);
    const cellV = (blk, y, row) => { const o = blk.cols.find(z => z.y === y); if (!o) return 0; const a = colS(o.c) + row, k = sh + '!' + a; if (k in ov) return ov[k]; const c = C[a]; return c && isNum(c.v) ? c.v : 0; };
    if (sumB) for (const y of changed) { const leaf = new Map();
      for (const l of T) if (l.kind === 'leaf' || l.kind === 'label') leaf.set(l.row, unitB.reduce((s, blk) => s + cellV(blk, y, l.row), 0)); else if (l.kind === 'param') leaf.set(l.row, cellV(ownB, y, l.row));
      setYear(sumB, y, evalRows(T, P, leaf), 'calc'); }
    const E = evaluate(B, ov, false);
    const val = (col, row) => { const v = E.val(sh, colS(col) + row).v; return isNum(v) ? v : null; };
    const years = [...new Set(L.blocks.flatMap(x => x.cols.map(o => o.y)))].sort((a, b2) => a - b2);
    const ents = L.blocks.map(blk => ({ name: blk.name, sum: blk.sum, own: blk.name === own,
      v: Object.fromEntries(T.map(l => [l.row, years.map(y => { const o = blk.cols.find(z => z.y === y); return o ? val(o.c, l.row) : null; })])),
      s: Object.fromEntries(blk.cols.map(o => [o.y, blk.name === own && o.y === Y && to ? 'ledger' : I[blk.name] && I[blk.name][o.y] ? 'import' : blk.sum && (o.y === Y && to || Object.values(I).some(z => z[o.y])) ? 'calc' : null]).filter(x => x[1]))}));
    const lines = T.map(l => ({ row: l.row, stt: l.stt, vn: l.vn, en: norm((C[colS(L.en || 2) + l.row] || {}).v) || l.en, kind: l.kind, sec: l.sec, expr: l.expr || null }));
    return { file: b.name, at: b.at, sheet: sh, Y, to, months: msY, own, years, ents, lines, imp: Object.fromEntries(Object.entries(I).map(([k, v]) => [k, Object.keys(v).map(Number).sort()])), kqInfo };
  }

  // Mẫu nhập cho 1 đơn vị: Dòng | STT | Khoản mục EN | Khoản mục VN | Loại | các năm (số hiện có)
  function template(ent) { const r = build(); if (r.empty) throw new Error('Chưa nạp file KQKD quản trị'); const e = r.ents.find(x => x.name === ent); if (!e) throw new Error('Không có đơn vị ' + ent);
    const head = ['Dòng', 'STT', 'Khoản mục (Tiếng Anh)', 'Khoản mục (Tiếng Việt)', 'Loại', ...r.years.map(String)];
    return [[`MẪU NHẬP KQKD QUẢN TRỊ – ${ent} (chỉ nhập dòng Loại = Nhập; dòng Tự tính bỏ qua; đơn vị USD; giữ nguyên cột Dòng)`], head,
      ...r.lines.map(l => [l.row, l.stt, l.en, l.vn, l.kind === 'leaf' ? 'Nhập' : l.kind === 'param' ? 'Tham số' : 'Tự tính', ...e.v[l.row].map(v => l.kind === 'leaf' || l.kind === 'param' ? (v == null ? '' : Math.round(v * 100) / 100) : '')])]; }

  // Nhập số 1 đơn vị từ bảng (aoa): khớp theo cột "Dòng" (hoặc tên tiếng Việt); năm có cột trong file → thay toàn bộ năm đó
  function importEnt(ent, aoa) {
    const b = book(); if (!b) throw new Error('Chưa nạp file KQKD quản trị'); if (!b.L.blocks.some(x => x.name === ent && !x.sum)) throw new Error('Không có đơn vị ' + ent);
    const T = tpl(), byRow = new Map(T.map(l => [l.row, l])), byVn = new Map(); for (const l of T) { const k = nk(l.vn); if (!byVn.has(k)) byVn.set(k, l); }
    let hr = -1, cRow = -1, cVn = -1, ycols = [];
    for (let i = 0; i < Math.min(aoa.length, 15) && hr < 0; i++) { const r = aoa[i] || [], ys = []; r.forEach((x, c) => { const t = String(x ?? '').trim(); if (/^\d{4}$/.test(t) && +t >= 2000 && +t <= 2100) ys.push({ c, y: +t }); });
      if (ys.length) { hr = i; ycols = ys; r.forEach((x, c) => { const t = String(x ?? '').trim(); if (/^dòng$|^row$/i.test(t)) cRow = c; if (/tiếng việt/i.test(t)) cVn = c; }); } }
    if (hr < 0) throw new Error('Không thấy dòng tiêu đề có các năm (2013, 2014…) trong file nhập');
    const out = {}; let nr = 0, miss = 0;
    for (const r of aoa.slice(hr + 1)) { if (!r) continue; let l = cRow >= 0 && isFinite(+r[cRow]) && r[cRow] !== '' ? byRow.get(+r[cRow]) : null; if (!l && cVn >= 0) l = byVn.get(nk(r[cVn]));
      if (!l) { if (r.some(x => x !== '' && x != null)) miss++; continue; } if (l.kind !== 'leaf' && l.kind !== 'param') continue; nr++;
      for (const { c, y } of ycols) { const t = r[c]; if (t === '' || t == null) continue; const v = +String(t).replace(/,/g, ''); if (!isFinite(v)) continue; (out[y] = out[y] || {})[l.row] = v; } }
    const I = imp(); I[ent] = I[ent] || {}; for (const { y } of ycols) I[ent][y] = out[y] || {};
    putS('imp', JSON.stringify(I));
    return { ent, years: ycols.map(o => o.y), rows: nr, cells: Object.values(out).reduce((s, x) => s + Object.keys(x).length, 0), skipped: miss };
  }
  const clearEnt = (ent, y) => { const I = imp(); if (I[ent]) { if (y) delete I[ent][y]; else delete I[ent]; } putS('imp', JSON.stringify(I)); return { ok: 1 }; };

  // Xuất: mỗi đơn vị 1 sheet (Dòng, STT, Khoản mục, các năm)
  function aoa(o = {}) { const r = build(o); if (r.empty) throw new Error('Chưa nạp file KQKD quản trị');
    return r.ents.map(e => [e.name.slice(0, 31), [['STT', 'Khoản mục (Tiếng Việt)', 'Khoản mục (Tiếng Anh)', ...r.years.map(y => y === r.Y && r.to ? `${y} (đến ${r.to.slice(5)}/${y})` : String(y))],
      ...r.lines.map(l => [l.stt, l.vn, l.en, ...e.v[l.row].map(v => v == null ? '' : v)])]]); }

  return { importBook, build: o => build(o || {}), template, importEnt, clearEnt, aoa };
}

module.exports = { make, layout, evalRows };
