'use strict';
// Đối chiếu doanh thu theo hóa đơn (file báo cáo thu cước theo hóa đơn) với ghi nhận ERP TK 138812, theo tháng × đối tượng ERP.
// Danh mục khách hàng (sheet DMKH): Account chuẩn hoá ↔ Code ERP (người dùng map / sửa trong phần mềm).
// Hóa đơn (sheet TH_1): Pay date, Subscriber (account), Total amount, Invoice no, Year_month_Cuoc (kỳ cước)…
const codeOf = p => { const m = String(p || '').match(/^([A-Za-z]+_(?:[A-Za-z]+_)?[A-Za-z]*\d+)/); return m ? m[1].toUpperCase() : String(p || '').toUpperCase(); };

function make(db, all, get, run) {
  db.exec(`CREATE TABLE IF NOT EXISTS inv_cust(acc TEXT PRIMARY KEY, name TEXT, bw TEXT, price REAL, fee REAL, erp_code TEXT, erp_name TEXT, note TEXT, updated_at TEXT);
    CREATE TABLE IF NOT EXISTS inv_line(pay_date TEXT, ym_pay TEXT, ym_bill TEXT, contract TEXT, acc TEXT, cust TEXT, amt_notax REAL, amt_tax REAL, total REAL, invoice TEXT, collection TEXT, staff TEXT, service TEXT, src TEXT, UNIQUE(invoice, acc, pay_date, total));
    CREATE INDEX IF NOT EXISTS ix_inv_line_acc ON inv_line(acc);
    CREATE TABLE IF NOT EXISTS inv_issue(issue_date TEXT, ym TEXT, ym_bill TEXT, acc TEXT, cust TEXT, contract TEXT, invoice TEXT, service TEXT, amt_notax REAL, amt_tax REAL, total REAL, src TEXT, UNIQUE(invoice, acc, ym, total));
    CREATE INDEX IF NOT EXISTS ix_inv_issue_acc ON inv_issue(acc)`);
  for (const c of ['kind TEXT', 'shop TEXT', 'staff TEXT', 'txtype TEXT', 'neg_adj INTEGER', 'batch INTEGER']) { try { db.exec(`ALTER TABLE inv_issue ADD COLUMN ${c}`); } catch { } }
  try { db.exec(`ALTER TABLE inv_line ADD COLUMN batch INTEGER`); } catch { }
  try { db.exec(`ALTER TABLE inv_line ADD COLUMN product TEXT`); } catch { }
  // Nhật ký các lần nạp file (xem lại / xoá theo lần nạp)
  db.exec(`CREATE TABLE IF NOT EXISTS inv_batch(id INTEGER PRIMARY KEY, file TEXT, at TEXT, sheets TEXT, how TEXT, n_new INTEGER, n_rep INTEGER, n_skip INTEGER, n_cust INTEGER, n_fix INTEGER);
    CREATE INDEX IF NOT EXISTS ix_inv_issue_b ON inv_issue(batch); CREATE INDEX IF NOT EXISTS ix_inv_line_b ON inv_line(batch)`);
  try { db.exec(`UPDATE inv_issue SET kind='cuoc' WHERE kind IS NULL`); } catch { }
  const s = v => v == null ? '' : String(v).replace(/\s+/g, ' ').trim(), num = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : 0; let t = String(v || '').replace(/[\s\u00a0,]/g, '').replace(/[\u2212\u2012\u2013\u2014]/g, '-'), neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); } if (/-$/.test(t)) { neg = true; t = t.slice(0, -1); } const n = +t; return Number.isFinite(n) ? (neg ? -Math.abs(n) : n) : 0; };
  const dmy = v => { if (v instanceof Date && !isNaN(v)) return new Date(v.getTime() + 12 * 36e5 - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); if (typeof v === 'number' && v > 20000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
    const m = s(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s(v).slice(0, 10); };
  const ymOf = v => { const t = s(v), m = t.match(/^(\d{4})[_\-\/.](\d{1,2})$/); return m ? `${m[1]}-${m[2].padStart(2, '0')}` : ''; };

  // Nạp workbook: sheets = { name: aoa }. Nhận sheet danh mục (có cột "Account" + "Code ERP") và sheet hóa đơn (có "Invoice no" + "Subscriber")
  // force: false → gặp hóa đơn đã nạp thì DỪNG cả file; 'skip' (hoặc true) → bỏ qua dòng trùng, chỉ nạp dòng mới;
  // 'replace' → thay dòng cũ bằng dòng của file mới (giữ điều chỉnh âm BCCS người dùng đã đánh dấu)
  function importBook(sheets, mode = 'merge', force = false, file = '') {
    const REP = force === 'replace', repDone = new Set(); let nRep = 0, BID = 0;
    // dòng trùng: chế độ thay thế → xoá dòng cũ (1 lần / khoá) rồi cho nạp dòng mới; trả về true nếu phải bỏ qua dòng
    const dupHandle = (set, tbl, inv, acc, info) => { const k = inv + '|' + acc; if (!set.has(k)) return false; if (!REP) { dupEx.push(info); return true; }
      if (!repDone.has(tbl + k)) { repDone.add(tbl + k); const old = all(`SELECT ${tbl === 'inv_issue' ? 'neg_adj' : '0 neg_adj'} FROM ${tbl} WHERE invoice=? AND acc=?`, inv, acc); nRep += old.length; if (old.some(o => o.neg_adj)) NEG.add(k); run(`DELETE FROM ${tbl} WHERE invoice=? AND acc=?`, inv, acc); } return false; };
    const NEG = new Set();
    // Chống nạp trùng: hóa đơn (số HĐ + account) đã có trong dữ liệu từ lần nạp trước → cảnh báo, KHÔNG nạp cả file
    const FX = [], exL = new Set(all(`SELECT invoice||'|'||acc k FROM inv_line`).map(r => r.k)), exI = new Set(all(`SELECT invoice||'|'||acc k FROM inv_issue`).map(r => r.k)), dupEx = [];
    const chk = (set, inv, acc, info) => { if (set.has(inv + '|' + acc)) { dupEx.push(info); return true; } return false; };
    let prodCol = '', nC = 0, nL = 0, dup = 0, nI = 0, dupI = 0, nB = 0, dupB = 0, fixB = 0, sheetC = '', sheetL = '', sheetI = '', sheetB = '';
    db.exec('BEGIN'); try {
      BID = run(`INSERT INTO inv_batch(file, at, sheets, how) VALUES(?, datetime('now','localtime'), ?, ?)`, String(file || ''), Object.keys(sheets).join(', '), REP ? 'replace' : force ? 'skip' : 'new').lastInsertRowid;
      if (mode === 'replace') { run(`DELETE FROM inv_line`); } if (mode === 'replaceIssue') run(`DELETE FROM inv_issue`);
      for (const [name, aoa] of Object.entries(sheets)) {
        const low = r => (r || []).map(c => s(c).toLowerCase());
        let h = aoa.findIndex(r => low(r).some(c => /account/.test(c)) && low(r).some(c => /code erp/.test(c)));
        if (h >= 0) { const H = low(aoa[h]), c = re => H.findIndex(x => re.test(x)); sheetC = name;
          const C = { name: c(/customer name|tên/), acc: c(/account/), bw: c(/bandwidth/), price: c(/unit price/), fee: c(/monthly fee/), code: c(/code erp/), ename: c(/name erp/) };
          for (const r of aoa.slice(h + 1)) { const acc = s(r[C.acc]).toLowerCase(); if (!acc || /^\d+$/.test(acc)) continue; const old = get(`SELECT * FROM inv_cust WHERE acc=?`, acc) || {};
            const code = s(r[C.code]) || old.erp_code || '', en = s(r[C.ename]) || old.erp_name || '';
            run(`INSERT OR REPLACE INTO inv_cust(acc, name, bw, price, fee, erp_code, erp_name, note, updated_at) VALUES(?,?,?,?,?,?,?,?,datetime('now','localtime'))`, acc, s(r[C.name]), s(r[C.bw]), num(r[C.price]), num(r[C.fee]), (old.erp_code || code).toUpperCase(), old.erp_code ? (old.erp_name || en) : en, old.note || ''); nC++; } // giữ map đã chọn trong phần mềm
          continue; }
        // Doanh thu bán hàng BCCS: cột Transaction code + Invoice no + After tax (+ Name of customer, Code ERP…)
        { const hb = aoa.findIndex(r => { const L = low(r); return L.includes('transaction code') && L.includes('invoice no') && L.some(c => /after tax/.test(c)); });
          if (hb >= 0) { const H = low(aoa[hb]), c = re => H.findIndex(x => re.test(x)); sheetB = name;
            const C = { txc: c(/^transaction code$/), shop: c(/^shop$/), st: c(/^staff$/), tt: c(/transaction type/), d: c(/date of creation|^date$/), bt: c(/before tax/), tx: c(/^tax$/), at: c(/after tax/), status: c(/^status$/), reason: c(/^reason$/), inv: c(/^invoice no$/), cust: c(/name of customer|customer/), isdn: c(/^isdn$/), con: c(/contract/), code: c(/^code erp$/), ename: c(/^mã erp$|name erp/), ym: c(/^năm_tháng$|^nam_thang$|year_month/), yy: c(/^năm$|^year$/), mm: c(/^tháng$|^month$/) };
            for (const r of aoa.slice(hb + 1)) { const inv = s(r[C.inv]), st = s(r[C.status]); if (!inv || /not created/i.test(st)) continue;
              const cust = s(r[C.cust]), code0 = s(r[C.code]).toUpperCase(), m = cust.match(/^([A-Za-z]+_(?:[A-Za-z]+_)?[A-Za-z]*\d+)\s*[-_]/), code = code0 || (m ? m[1].toUpperCase() : '');
              const acc = code ? 'erp:' + code.toLowerCase() : 'bccs:' + cust.toLowerCase().replace(/\s+/g, ' ').trim();
              const d = dmy(r[C.d]), REV = /return|refund|cancel|destroy|revers|credit note|adjust.*(down|decrease)|hủy|huỷ|trả lại|điều chỉnh giảm/i.test(s(r[C.tt]) + ' ' + st + ' ' + s(r[C.reason])), sg = x => { const n = num(x); return REV && n > 0 ? -n : n; }, tot = sg(r[C.at]);
              // Tháng ghi nhận = tháng / năm trên hóa đơn (cột Năm_tháng hoặc Năm + Tháng), không phải ngày lập / ngày nạp
              const ymI = (C.ym >= 0 && ymOf(r[C.ym])) || (C.yy >= 0 && C.mm >= 0 && +r[C.yy] > 1990 && +r[C.mm] >= 1 && +r[C.mm] <= 12 ? `${+r[C.yy]}-${String(+r[C.mm]).padStart(2, '0')}` : '') || d.slice(0, 7);
              const invK = inv + (C.txc >= 0 && s(r[C.txc]) ? '#' + s(r[C.txc]) : ''); if (tot < 0 && run(`UPDATE inv_issue SET total=?, amt_notax=-abs(amt_notax), amt_tax=-abs(amt_tax) WHERE kind='bccs' AND invoice=? AND acc=? AND total=?`, tot, invK, acc, -tot).changes) { fixB++; FX.push([tot, invK, acc]); continue; } if (dupHandle(exI, 'inv_issue', invK, acc, { sheet: name, kind: 'BCCS', invoice: inv, acc: cust, ym: ymI, amt: tot })) continue; run(`DELETE FROM inv_issue WHERE kind='bccs' AND invoice=? AND acc=? AND ym<>?`, invK, acc, ymI); // bản nạp cũ theo ngày lập → sửa theo tháng hóa đơn
              const x = run(`INSERT INTO inv_issue(issue_date, ym, ym_bill, acc, cust, contract, invoice, service, amt_notax, amt_tax, total, src, kind, shop, staff, txtype, batch) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(invoice, acc, ym, total) DO NOTHING`,
                d, ymI, ymI, acc, cust, s(r[C.con]) || s(r[C.isdn]), inv + (C.txc >= 0 && s(r[C.txc]) ? '#' + s(r[C.txc]) : ''), s(r[C.tt]), sg(r[C.bt]), sg(r[C.tx]), tot, name, 'bccs', s(r[C.shop]), s(r[C.st]), s(r[C.tt]), BID);
              if (x.changes) { nB++; if (NEG.has(invK + '|' + acc) && tot > 0) run(`UPDATE inv_issue SET total=-abs(total), amt_notax=-abs(amt_notax), amt_tax=-abs(amt_tax), neg_adj=1 WHERE rowid=?`, x.lastInsertRowid); } else dupB++;
              if (!get(`SELECT 1 x FROM inv_cust WHERE acc=?`, acc)) run(`INSERT INTO inv_cust(acc, name, erp_code, erp_name, note, updated_at) VALUES(?,?,?,?,?, datetime('now','localtime'))`, acc, cust, code, s(r[C.ename]), 'BCCS');
              else if (code) run(`UPDATE inv_cust SET erp_code=? WHERE acc=? AND (erp_code IS NULL OR erp_code='')`, code, acc); }
            continue; } }
        // Báo cáo PHÁT HÀNH hóa đơn: có cột số hóa đơn + account/subscriber + ngày phát hành / kỳ cước, KHÔNG có "Pay date"
        { const hi = aoa.findIndex(r => { const L = low(r); return L.some(c => /invoice|hóa đơn|hoa don/.test(c)) && L.some(c => /subscriber|account|thuê bao|isdn/.test(c)) && L.some(c => /issue|phát hành|invoice date|ngày hóa đơn|bill (cycle|month|period)|kỳ cước|cycle/.test(c)) && !L.some(c => /^pay date$/.test(c)); });
          if (hi >= 0 && (mode === 'issue' || !/pay/i.test(name))) { const H = low(aoa[hi]), c = re => H.findIndex(x => re.test(x)); sheetI = name;
            const C = { d: c(/issue date|ngày phát hành|invoice date|ngày hóa đơn|^date$|ngày/), cyc: c(/bill (cycle|month|period)|kỳ cước|cycle|year_month|bill_month/), acc: c(/subscriber|account|thuê bao|isdn/), cust: c(/customer|khách hàng|tên/), con: c(/contract|hợp đồng/), inv: c(/invoice no|số hóa đơn|invoice number|^invoice$|hóa đơn/), svc: c(/service|dịch vụ/),
              nt: c(/not tax|before tax|chưa thuế|trước thuế|amount excl/), tx: c(/^tax$|amount tax|tiền thuế|vat/), tot: c(/total|tổng tiền|thành tiền|amount with tax|^amount$/) };
            for (const r of aoa.slice(hi + 1)) { const acc = s(r[C.acc]).toLowerCase(), inv = s(r[C.inv]); if (!acc || !inv || /^\d+$/.test(acc) && acc.length < 3) continue;
              const d = dmy(r[C.d]), ymb = ymOf(r[C.cyc]) || (C.cyc >= 0 ? dmy(r[C.cyc]).slice(0, 7) : '') || d.slice(0, 7), tot = num(r[C.tot]) || (num(r[C.nt]) + num(r[C.tx]));
              if (!tot && !num(r[C.nt])) continue;
              if (dupHandle(exI, 'inv_issue', inv, acc, { sheet: name, kind: 'Phát hành', invoice: inv, acc, ym: ymb, amt: tot })) continue;
              const x = run(`INSERT OR IGNORE INTO inv_issue(issue_date, ym, ym_bill, acc, cust, contract, invoice, service, amt_notax, amt_tax, total, src, batch) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`, d, (d || ymb).slice(0, 7), ymb, acc, s(r[C.cust]), s(r[C.con]), inv, s(r[C.svc]), num(r[C.nt]), num(r[C.tx]), tot, name, BID); run(`UPDATE inv_issue SET kind='cuoc' WHERE kind IS NULL`);
              if (x.changes) nI++; else dupI++;
              if (!get(`SELECT 1 x FROM inv_cust WHERE acc=?`, acc)) run(`INSERT INTO inv_cust(acc, name, erp_code, updated_at) VALUES(?,?, '', datetime('now','localtime'))`, acc, s(r[C.cust])); }
            continue; } }
        h = aoa.findIndex(r => low(r).some(c => c === 'invoice no') && low(r).some(c => c === 'subscriber'));
        if (h >= 0) { const H = low(aoa[h]), c = re => H.findIndex(x => re.test(x)); sheetL = name;
          const C = { pd: c(/^pay date$/), con: c(/^contract no$/), acc: c(/^subscriber$/), cust: c(/^customer name$/), nt: c(/amount not tax/), at: c(/^amount tax$/), tot: c(/^total amount$/), inv: c(/^invoice no$/), col: c(/collection code/), st: c(/payment staff/), svc: c(/^service$/), ymb: c(/year_month/), prod: c(/^product[ _]?(code|name)?$|^package|gói cước|goi cuoc|^plan$|tariff|^offer/) };
          // không có tiêu đề gói cước quen thuộc → dò cột có giá trị trùng mã gói trong bảng giá (Doanh thu chưa thực hiện)
          if (C.prod < 0) { let PK = new Set(); try { PK = new Set(JSON.parse((get(`SELECT v FROM settings WHERE k='ue_prices'`) || {}).v || '[]').map(p => String(p.code || '').toUpperCase().replace(/[\s_\-.]+/g, ''))); } catch { }
            if (PK.size) { const used = new Set(Object.values(C).filter(i => i >= 0 && i !== C.svc)), body = aoa.slice(h + 1, h + 1001); let best = -1, bestN = 0;
              for (let j = 0; j < H.length; j++) { if (used.has(j)) continue; let n = 0, ne = 0; for (const r of body) { const v = s(r[j]); if (!v) continue; ne++; if (PK.has(v.toUpperCase().replace(/[\s_\-.]+/g, ''))) n++; } if (n > bestN && n >= Math.max(3, ne * 0.05)) { best = j; bestN = n; } }
              if (best >= 0 && best !== C.svc) C.prod = best; } }
          prodCol = C.prod >= 0 ? (aoa[h][C.prod] || '') : '';
          for (const r of aoa.slice(h + 1)) { if (typeof r[0] !== 'number' && !/^\d+$/.test(s(r[0]))) continue; const acc = s(r[C.acc]).toLowerCase(); if (!acc) continue;
            const pd = dmy(r[C.pd]), ymb = ymOf(r[C.ymb]) || pd.slice(0, 7);
            if (C.prod >= 0 && s(r[C.prod])) run(`UPDATE inv_line SET product=? WHERE invoice=? AND acc=? AND coalesce(product,'')=''`, s(r[C.prod]), s(r[C.inv]), acc); // bổ sung mã gói cho dòng đã nạp
            if (dupHandle(exL, 'inv_line', s(r[C.inv]), acc, { sheet: name, kind: 'Thu cước', invoice: s(r[C.inv]), acc, ym: ymb, amt: num(r[C.tot]) })) continue;
            const x = run(`INSERT OR IGNORE INTO inv_line(pay_date, ym_pay, ym_bill, contract, acc, cust, amt_notax, amt_tax, total, invoice, collection, staff, service, src, batch, product) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
              pd, pd.slice(0, 7), ymb, s(r[C.con]), acc, s(r[C.cust]), num(r[C.nt]), num(r[C.at]), num(r[C.tot]), s(r[C.inv]), s(r[C.col]), s(r[C.st]), s(r[C.svc]), name, BID, C.prod >= 0 ? s(r[C.prod]) : null);
            if (x.changes) nL++; else dup++;
            if (!get(`SELECT 1 x FROM inv_cust WHERE acc=?`, acc)) run(`INSERT INTO inv_cust(acc, name, erp_code, updated_at) VALUES(?,?, '', datetime('now','localtime'))`, acc, s(r[C.cust])); }
        }
      }
      if (dupEx.length && !force) { db.exec('ROLLBACK'); for (const [t, i, a] of FX) run(`UPDATE inv_issue SET total=?, amt_notax=-abs(amt_notax), amt_tax=-abs(amt_tax) WHERE kind='bccs' AND invoice=? AND acc=? AND total=?`, t, i, a, -t); return { fixB, blocked: true, nDup: dupEx.length, sample: dupEx.slice(0, 60), months: [...new Set(dupEx.map(d => d.ym))].sort(), kinds: [...new Set(dupEx.map(d => d.kind))] }; }
      if (!sheetC && !sheetL && !sheetI && !sheetB) { db.exec('ROLLBACK'); throw new Error('Không thấy sheet danh mục (Account + Code ERP), sheet thu cước (Invoice no + Subscriber + Pay date), sheet phát hành hóa đơn (số hóa đơn + account + ngày phát hành / kỳ cước) hoặc sheet doanh thu BCCS (Transaction code + Invoice no + After tax)'); }
      const nNew = nL + nI + nB, nSkip = dup + dupI + dupB + (REP ? 0 : dupEx.length);
      if (!nNew && !nRep && !fixB && !nC) run(`DELETE FROM inv_batch WHERE id=?`, BID); else run(`UPDATE inv_batch SET n_new=?, n_rep=?, n_skip=?, n_cust=?, n_fix=? WHERE id=?`, nNew, nRep, nSkip, nC, fixB, BID);
      db.exec('COMMIT');
    } catch (e) { try { db.exec('ROLLBACK'); } catch { } throw e; }
    if (!sheetC && !sheetL && !sheetI && !sheetB) throw new Error('Không thấy sheet danh mục (Account + Code ERP), sheet thu cước (Invoice no + Subscriber + Pay date) hoặc sheet phát hành hóa đơn (số hóa đơn + account + ngày phát hành / kỳ cước)');
    return { prodCol: String(prodCol || ''), batch: BID, nRep, nSkipEx: REP ? 0 : dupEx.length, nC, nL, dup, nI, dupI, nB, dupB, fixB, sheetB, bccs: get(`SELECT count(*) n FROM inv_issue WHERE kind='bccs'`).n, sheetC, sheetL, sheetI, issues: get(`SELECT count(*) n FROM inv_issue`).n, cust: get(`SELECT count(*) n FROM inv_cust`).n, lines: get(`SELECT count(*) n FROM inv_line`).n };
  }

  // Đối tượng ERP của TK (mã + tên) để chọn khi map
  function erpPartners(acc = '138812') {
    const m = new Map();
    for (const r of all(`SELECT p, count(*) n FROM (SELECT partner_debit p FROM entries WHERE acc_debit=? UNION ALL SELECT partner_credit FROM entries WHERE acc_credit=?) WHERE p IS NOT NULL AND p<>'' GROUP BY 1`, acc, acc)) {
      const k = codeOf(r.p), o = m.get(k) || m.set(k, { code: k, name: String(r.p).slice(k.length).replace(/^[_\-\s]+/, ''), full: r.p, n: 0 }).get(k); o.n += r.n; }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }
  const STOP = new Set(['unip', 'lda', 'timor', 'leste', 'viettel', 'branch', 'company', 'ltd', 'limited', 'unipessoal', 'the', 'and', 'office', 'centre', 'center', 'national', 'nasional', 'block', 'dili', 'uni']);
  const nz = t => s(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  // Thu hộ: hóa đơn Payment do đơn vị thu hộ gạch nợ (vd Collection code / Payment staff chứa MOSAN) → tính cho đối tượng ERP thu hộ (vd Telemor Fintech)
  const getRules = () => { try { return JSON.parse((get(`SELECT v FROM settings WHERE k='invCollect'`) || {}).v || '[]').filter(r => r.pat && r.code); } catch { return []; } };
  function setRules(L) { const v = JSON.stringify((L || []).map(r => ({ pat: s(r.pat).toUpperCase(), code: s(r.code).toUpperCase(), name: s(r.name) })).filter(r => r.pat)); run(`INSERT INTO settings(k, v) VALUES('invCollect', ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`, v); return getRules(); }
  // biểu thức SQL account hiệu lực của dòng Payment: '@MÃ_ERP' nếu khớp quy tắc thu hộ
  const effAcc = () => { const R = getRules(); if (!R.length) return { x: 'acc', a: [] }; return { x: `CASE ${R.map(() => `WHEN upper(coalesce(collection,'')||' '||coalesce(staff,'')) LIKE ? THEN ?`).join(' ')} ELSE acc END`, a: R.flatMap(r => ['%' + r.pat + '%', '@' + r.code]) }; };
  function customers(o = {}) {
    const P = erpPartners(o.acc), byCode = new Map(P.map(p => [p.code, p])), C = all(`SELECT c.*, coalesce(l.n,0)+coalesce(b.n,0) n, coalesce(l.amt,0)+coalesce(b.amt,0) amt, max(coalesce(l.last,''), coalesce(b.last,'')) last, CASE WHEN c.acc LIKE 'bccs:%' OR c.acc LIKE 'erp:%' OR c.note='BCCS' THEN 'bccs' ELSE 'cuoc' END srcK FROM inv_cust c LEFT JOIN (SELECT acc, count(*) n, sum(total) amt, max(pay_date) last FROM inv_line GROUP BY acc) l ON l.acc=c.acc LEFT JOIN (SELECT acc, count(*) n, sum(total) amt, max(issue_date) last FROM inv_issue WHERE kind='bccs' GROUP BY acc) b ON b.acc=c.acc ORDER BY c.name`);
    const PN = P.map(p => ({ ...p, t: new Set(nz(p.name).split(' ').filter(w => w.length > 2 && !STOP.has(w))) }));
    for (const c of C) { c.erpName = c.erp_code ? ((byCode.get(c.erp_code) || {}).name || c.erp_name || '(không có trên ERP)') : '';
      if (!c.erp_code) { const t = nz(c.name).split(' ').filter(w => w.length > 2 && !STOP.has(w)); let best = null; for (const p of PN) { const hit = t.filter(w => p.t.has(w)).length; if (hit >= Math.min(2, t.length) && hit > 0 && (!best || hit > best.hit)) best = { hit, p }; } c.sug = best ? best.p.code : ''; c.sugName = best ? best.p.name : ''; } }
    let rows = C; const q = nz(o.q); if (q) rows = rows.filter(c => nz(c.acc + ' ' + c.name + ' ' + c.erp_code + ' ' + c.erpName).includes(q));
    if (o.src === 'bccs' || o.src === 'cuoc') rows = rows.filter(c => c.srcK === o.src); if (o.only === 'unmapped') rows = rows.filter(c => !c.erp_code); else if (o.only === 'mapped') rows = rows.filter(c => c.erp_code);
    return { rows, partners: P.map(({ code, name, n }) => ({ code, name, n })), total: C.length, mapped: C.filter(c => c.erp_code).length };
  }
  function setMap(accs, code, name = '') { let n = 0; for (const a of [].concat(accs || [])) { n += run(`UPDATE inv_cust SET erp_code=?, erp_name=?, updated_at=datetime('now','localtime') WHERE acc=?`, s(code).toUpperCase(), name, a).changes; } return { n }; }

  // Đối chiếu theo tháng × đối tượng ERP. basis 'bill': hóa đơn theo kỳ cước ↔ Nợ 138812 (doanh thu); 'pay': theo ngày nộp ↔ Có 138812 (thu tiền)
  function compare(o = {}) {
    const acc = s(o.acc) || '138812', basis = ['pay', 'issue', 'issuecyc'].includes(o.basis) ? o.basis : 'bill', f = s(o.from), t = s(o.to), side = basis === 'pay' ? 'credit' : 'debit', TBL = basis.startsWith('issue') ? 'inv_issue' : 'inv_line';
    const map0 = new Map(all(`SELECT acc, erp_code FROM inv_cust`).map(r => [r.acc, r.erp_code || ''])), map = { get: a => String(a).startsWith('@') ? String(a).slice(1) : map0.get(a) }, EA = effAcc(), P = erpPartners(acc), pname = new Map(P.map(p => [p.code, p.name]));
    const ymCol = basis === 'pay' ? 'ym_pay' : basis === 'issue' ? 'ym' : 'ym_bill', W = [], A = []; if (f) { W.push(`${ymCol}>=?`); A.push(f); } if (t) { W.push(`${ymCol}<=?`); A.push(t); }
    const G = new Map(), cell = (k, ym) => { const g = G.get(k) || G.set(k, { key: k, accs: new Set(), m: {}, inv: 0, erp: 0 }).get(k); return g.m[ym] || (g.m[ym] = { inv: 0, bccs: 0, cuoc: 0, erp: 0, pay: 0, nInv: 0, nErp: 0, nPay: 0 }); };
    if (TBL === 'inv_issue' && o.src && o.src !== 'all') { W.push('kind=?'); A.push(o.src); }
    for (const r of all(`SELECT ${TBL === 'inv_line' ? EA.x : 'acc'} acc, ${ymCol} ym, ${TBL === 'inv_issue' ? 'kind' : `'cuoc'`} k, sum(${o.notax ? 'amt_notax' : 'total'}) a, count(*) n FROM ${TBL} ${W.length ? 'WHERE ' + W.join(' AND ') : ''} GROUP BY 1,2,3`, ...(TBL === 'inv_line' ? EA.a : []), ...A)) {
      const code = map.get(r.acc) || ('?' + r.acc), c = cell(code, r.ym); c.inv += r.a; if (r.k === 'bccs') c.bccs += r.a; else c.cuoc += r.a; c.nInv += r.n; G.get(code).accs.add(r.acc); }
    // Cước phát sinh (file thu cước theo hóa đơn – TH_1) cũng là doanh thu: gộp theo kỳ cước khi so doanh thu (nguồn 'all' / 'cuoc'), trừ khi đã có báo cáo phát hành cước riêng
    if (TBL === 'inv_issue' && (!o.src || o.src === 'all' || o.src === 'cuoc') && !get(`SELECT 1 x FROM inv_issue WHERE kind='cuoc' LIMIT 1`)) {
      const W2 = [], A2 = []; if (f) { W2.push('ym_bill>=?'); A2.push(f); } if (t) { W2.push('ym_bill<=?'); A2.push(t); }
      for (const r of all(`SELECT ${EA.x} acc, ym_bill ym, sum(${o.notax ? 'amt_notax' : 'total'}) a, count(*) n FROM inv_line ${W2.length ? 'WHERE ' + W2.join(' AND ') : ''} GROUP BY 1,2`, ...EA.a, ...A2)) {
        const code = map.get(r.acc) || ('?' + r.acc), c = cell(code, r.ym); c.inv += r.a; c.cuoc += r.a; c.nInv += r.n; G.get(code).accs.add(r.acc); } }
    const WE = [], AE = []; if (f) { WE.push('ym>=?'); AE.push(f); } if (t) { WE.push('ym<=?'); AE.push(t); }
    for (const r of all(`SELECT partner_${side} p, ym, sum(amount) a, count(*) n FROM entries WHERE acc_${side}=? ${WE.length ? 'AND ' + WE.join(' AND ') : ''} GROUP BY 1,2`, acc, ...AE)) {
      const c = cell(codeOf(r.p), r.ym); c.erp += r.a; c.nErp += r.n; }
    // Doanh thu BCCS đối tượng BC19 ghi Nợ 138811 (cấu hình được): cộng thêm vào phía ERP
    const x11 = s(o.extra11 ?? 'BC19'); if (side === 'debit' && x11) for (const r of all(`SELECT partner_debit p, ym, sum(amount) a, count(*) n FROM entries WHERE acc_debit='138811' AND upper(partner_debit) LIKE ? ${WE.length ? 'AND ' + WE.join(' AND ') : ''} GROUP BY 1,2`, x11.toUpperCase() + '%', ...AE)) {
      const c = cell(codeOf(r.p), r.ym); c.erp += r.a; c.nErp += r.n; }
    // Nộp tiền (ERP Có 138812): cột riêng để biết tháng đó đối tác có nộp tiền – không tính vào chênh lệch doanh thu
    if (side === 'debit') for (const r of all(`SELECT partner_credit p, ym, sum(amount) a, count(*) n FROM entries WHERE acc_credit=? ${WE.length ? 'AND ' + WE.join(' AND ') : ''} GROUP BY 1,2`, acc, ...AE)) {
      const c = cell(codeOf(r.p), r.ym); c.pay += r.a; c.nPay += r.n; }
    if (side === 'debit' && x11) for (const r of all(`SELECT partner_credit p, ym, sum(amount) a, count(*) n FROM entries WHERE acc_credit='138811' AND upper(partner_credit) LIKE ? ${WE.length ? 'AND ' + WE.join(' AND ') : ''} GROUP BY 1,2`, x11.toUpperCase() + '%', ...AE)) {
      const c = cell(codeOf(r.p), r.ym); c.pay += r.a; c.nPay += r.n; }
    const months = [...new Set([...G.values()].flatMap(g => Object.keys(g.m)))].sort();
    const rows = [...G.values()].map(g => { let inv = 0, erp = 0, pay = 0, bccs = 0, cuoc = 0; for (const v of Object.values(g.m)) { inv += v.inv; bccs += v.bccs; cuoc += v.cuoc; erp += v.erp; pay += v.pay || 0; }
      const unm = g.key.startsWith('?'), diffM = months.filter(m => g.m[m] && Math.abs(g.m[m].inv - g.m[m].erp) > 0.5).length;
      return { key: g.key, code: unm ? '' : g.key, name: unm ? (get(`SELECT name FROM inv_cust WHERE acc=?`, g.key.slice(1)) || {}).name || g.key.slice(1) : (pname.get(g.key) || (get(`SELECT erp_name FROM inv_cust WHERE erp_code=? AND erp_name<>'' LIMIT 1`, g.key) || {}).erp_name || ''),
        accs: [...g.accs], unmapped: unm, m: g.m, inv, bccs, cuoc, erp, pay, diff: inv - erp, diffM,
        status: unm ? 'unmapped' : Math.abs(inv - erp) <= 0.5 && !diffM ? 'ok' : !inv ? 'erp_only' : !erp ? 'inv_only' : 'diff' }; });
    // Gợi ý ghi nhầm đối tượng: cùng tháng, đối tượng A thiếu (hóa đơn > ERP) đúng bằng đối tượng B thừa (ERP > hóa đơn)
    const sus = [];
    for (const m of months) { const pos = [], neg = []; for (const r of rows) { const c = r.m[m]; if (!c || r.unmapped) continue; const d = c.inv - c.erp; if (d > 0.5) pos.push({ r, d }); else if (d < -0.5) neg.push({ r, d: -d }); }
      for (const a of pos) for (const b of neg) if (Math.abs(a.d - b.d) <= Math.max(0.5, a.d * 0.001)) sus.push({ ym: m, amt: a.d, short: a.r.key, shortName: a.r.name, over: b.r.key, overName: b.r.name }); }
    rows.sort((a, b) => (a.status === 'ok') - (b.status === 'ok') || Math.abs(b.diff) - Math.abs(a.diff));
    const tm = Object.fromEntries(months.map(m => [m, { inv: rows.reduce((x, r) => x + (r.m[m] ? r.m[m].inv : 0), 0), erp: rows.reduce((x, r) => x + (r.m[m] ? r.m[m].erp : 0), 0), pay: rows.reduce((x, r) => x + (r.m[m] ? r.m[m].pay : 0), 0) }]));
    return { acc, basis, months, rows, tm, sus, pay: rows.reduce((x, r) => x + r.pay, 0), totBccs: rows.reduce((x, r) => x + r.bccs, 0), totCuoc: rows.reduce((x, r) => x + r.cuoc, 0), inv: rows.reduce((x, r) => x + r.inv, 0), erp: rows.reduce((x, r) => x + r.erp, 0), lines: get(`SELECT count(*) n FROM inv_line`).n, issues: get(`SELECT count(*) n FROM inv_issue`).n, bccs: get(`SELECT count(*) n FROM inv_issue WHERE kind='bccs'`).n };
  }
  function cellDetail(key, ym, o = {}) {
    const acc = s(o.acc) || '138812', basis = ['pay', 'issue', 'issuecyc'].includes(o.basis) ? o.basis : 'bill', side = basis === 'pay' ? 'credit' : 'debit', ymCol = basis === 'pay' ? 'ym_pay' : basis === 'issue' ? 'ym' : 'ym_bill', TBL = basis.startsWith('issue') ? 'inv_issue' : 'inv_line';
    const accs = key.startsWith('?') ? [key.slice(1)] : all(`SELECT acc FROM inv_cust WHERE erp_code=?`, key).map(r => r.acc), R = !ym && o.from && o.to ? [o.from, o.to] : null, Y = ym ? ` AND ${ymCol}=?` : R ? ` AND ${ymCol} BETWEEN ? AND ?` : '', YP = ym ? [ym] : R || [];
    const SRC = TBL === 'inv_issue' && o.src && o.src !== 'all' ? ` AND kind='${o.src === 'bccs' ? 'bccs' : 'cuoc'}'` : '';
    const inv = accs.length ? all(`SELECT rowid rid, * FROM ${TBL} WHERE acc IN (${accs.map(() => '?').join(',')})${Y}${SRC} ORDER BY ${TBL === 'inv_issue' ? 'issue_date' : 'pay_date'} LIMIT 20000`, ...accs, ...YP) : [];
    const x11 = s(o.extra11 ?? 'BC19'), accs2 = side === 'debit' && x11 && key.toUpperCase().startsWith(x11.toUpperCase()) ? [acc, '138811'] : [acc];
    const erp = key.startsWith('?') ? [] : all(`SELECT id, account_date d, ym, document_no doc, acc_debit dr, acc_credit cr, partner_${side} p, amount a, description ds FROM entries WHERE acc_${side} IN (${accs2.map(() => '?').join(',')}) AND upper(partner_${side}) LIKE ?${ym ? ' AND ym=?' : R ? ' AND ym BETWEEN ? AND ?' : ''} ORDER BY account_date, id LIMIT 20000`, ...accs2, key + '%', ...YP);
    const pay = key.startsWith('?') || side !== 'debit' ? [] : all(`SELECT id, account_date d, ym, document_no doc, acc_debit dr, acc_credit cr, partner_credit p, amount a, description ds FROM entries WHERE acc_credit IN (${accs2.map(() => '?').join(',')}) AND upper(partner_credit) LIKE ?${ym ? ' AND ym=?' : R ? ' AND ym BETWEEN ? AND ?' : ''} ORDER BY account_date, id LIMIT 20000`, ...accs2, key + '%', ...YP);
    if (TBL === 'inv_issue' && (!o.src || o.src === 'all' || o.src === 'cuoc') && !get(`SELECT 1 x FROM inv_issue WHERE kind='cuoc' LIMIT 1`)) { const EA = effAcc(), A3 = accs.concat(key.startsWith('?') ? [] : ['@' + key]);
      for (const l of all(`SELECT * FROM (SELECT *, ${EA.x} eacc FROM inv_line) WHERE eacc IN (${A3.map(() => '?').join(',')})${ym ? ' AND ym_bill=?' : R ? ' AND ym_bill BETWEEN ? AND ?' : ''} ORDER BY pay_date LIMIT 20000`, ...EA.a, ...A3, ...YP)) inv.push({ ...l, issue_date: l.pay_date, kind: 'cuoc', amt_tax: l.amt_tax, collector: String(l.eacc).startsWith('@') }); }
    // Ghép từng hóa đơn ↔ bút toán ERP: 1) số hóa đơn nằm trong diễn giải ERP; 2) account (Acc …) trong diễn giải + cùng số tiền; 3) cùng số tiền (duy nhất)
    const match = [], usedI = new Set(), U = x => String(x || '').toUpperCase(), invNo = t => U(String(t.invoice || '').split('#')[0]).trim(), byNo = new Map();
    inv.forEach((t, i) => { const k = invNo(t); if (k) (byNo.get(k) || byNo.set(k, []).get(k)).push(i); });
    const pend = [];
    for (const e of erp) { const D = U(e.ds), toks = D.match(/[A-Z0-9_\-\/]{4,}/g) || []; let hit = [];
      for (const k of toks) { const L = byNo.get(k); if (L) hit = hit.concat(L.filter(i => !usedI.has(i))); }
      if (hit.length) { hit.forEach(i => usedI.add(i)); const a = hit.reduce((x, i) => x + inv[i].total, 0); match.push({ e, inv: hit.map(i => inv[i]), how: 'Số hóa đơn', d: a - e.a }); } else pend.push(e); }
    const amtEq = (a, b) => Math.abs(a - b) <= 0.005;
    for (const e of pend.splice(0)) { const D = U(e.ds); const i = inv.findIndex((t, j) => !usedI.has(j) && amtEq(t.total, e.a) && t.acc && D.includes(U(t.acc)));
      if (i >= 0) { usedI.add(i); match.push({ e, inv: [inv[i]], how: 'Account + số tiền', d: 0 }); } else pend.push(e); }
    for (const e of pend.splice(0)) { const C = inv.map((t, j) => j).filter(j => !usedI.has(j) && amtEq(inv[j].total, e.a)), ok = C.length === 1 && erp.filter(x => amtEq(x.a, e.a)).length === 1;
      if (ok) { usedI.add(C[0]); match.push({ e, inv: [inv[C[0]]], how: 'Số tiền', d: 0 }); } else match.push({ e, inv: [], how: '', d: -e.a }); }
    inv.forEach((t, i) => { if (!usedI.has(i)) match.push({ e: null, inv: [t], how: '', d: t.total }); });
    return { key, ym, from: R && R[0], to: R && R[1], accs, inv, erp, pay, match, issue: TBL === 'inv_issue' };
  }
  // Điều chỉnh hóa đơn BCCS thành âm (báo cáo BCCS xuất số dương cho hóa đơn điều chỉnh giảm). Chỉ BCCS – không áp cho hóa đơn cước.
  function bccsNeg(rids, neg = true) { let n = 0; for (const id of [].concat(rids || [])) n += run(`UPDATE inv_issue SET total=${neg ? '-abs(total)' : 'abs(total)'}, amt_notax=${neg ? '-abs(amt_notax)' : 'abs(amt_notax)'}, amt_tax=${neg ? '-abs(amt_tax)' : 'abs(amt_tax)'}, neg_adj=${neg ? 1 : 'NULL'} WHERE rowid=? AND kind='bccs'`, +id).changes; return { n }; }
  // Giao dịch gần nhất của một account / khách hàng (để nhận diện khi map): hóa đơn BCCS / phát hành + Payment (thu cước)
  function custTx(acc, lim = 100) { const c = get(`SELECT * FROM inv_cust WHERE acc=?`, acc) || { acc };
    const issue = all(`SELECT rowid rid, * FROM inv_issue WHERE acc=? ORDER BY issue_date DESC LIMIT ${+lim}`, acc), pay = all(`SELECT rowid rid, * FROM inv_line WHERE acc=? ORDER BY pay_date DESC LIMIT ${+lim}`, acc);
    return { c, issue, pay, nIssue: get(`SELECT count(*) n FROM inv_issue WHERE acc=?`, acc).n, nPay: get(`SELECT count(*) n FROM inv_line WHERE acc=?`, acc).n }; }
  // ---- Dữ liệu đã nạp: theo lần nạp, theo loại × tháng ----
  const KIND = { bccs: 'Doanh thu BCCS', cuoc: 'Phát hành hóa đơn', line: 'Thu cước (Payment)' };
  // các dòng hiện có, gom theo lần nạp; dòng nạp trước khi có nhật ký → gom theo sheet nguồn ('L|loại|sheet')
  const UNI = `SELECT CASE WHEN batch IS NULL THEN 'L|'||coalesce(kind,'cuoc')||'|'||coalesce(src,'') ELSE batch END b, coalesce(kind,'cuoc') k, ym, total FROM inv_issue
    UNION ALL SELECT CASE WHEN batch IS NULL THEN 'L|line|'||coalesce(src,'') ELSE batch END, 'line', ym_pay, total FROM inv_line`;
  function batches() {
    const B = new Map(all(`SELECT * FROM inv_batch ORDER BY id DESC`).map(b => [String(b.id), { ...b, id: String(b.id), legacy: false, kinds: {}, n: 0, amt: 0, m1: '', m2: '' }]));
    for (const r of all(`SELECT b, k, min(ym) m1, max(ym) m2, count(*) n, sum(total) a FROM (${UNI}) GROUP BY b, k`)) {
      const id = String(r.b); let o = B.get(id); if (!o) { const [, k, src] = id.split('|'); o = { id, legacy: true, file: '(nạp trước khi có nhật ký)', sheets: src, at: '', how: '', kinds: {}, n: 0, amt: 0, m1: '', m2: '' }; B.set(id, o); }
      o.kinds[r.k] = { n: r.n, amt: r.a, m1: r.m1, m2: r.m2 }; o.n += r.n; o.amt += r.a; o.m1 = !o.m1 || r.m1 < o.m1 ? r.m1 : o.m1; o.m2 = r.m2 > o.m2 ? r.m2 : o.m2; }
    return [...B.values()].sort((a, b) => (b.legacy - a.legacy) * -1 || (+b.id || 0) - (+a.id || 0));
  }
  // điều kiện chọn dòng: theo lần nạp (id) hoặc theo loại + tháng
  const sel = o => { const W = { issue: [], line: [] }, A = { issue: [], line: [] };
    if (o.batch != null) { const id = String(o.batch); if (id.startsWith('L|')) { const [, k, src] = id.split('|'); if (k === 'line') { W.line.push('batch IS NULL AND coalesce(src,\'\')=?'); A.line.push(src); W.issue.push('0'); } else { W.issue.push('batch IS NULL AND coalesce(kind,\'cuoc\')=? AND coalesce(src,\'\')=?'); A.issue.push(k, src); W.line.push('0'); } }
      else { W.issue.push('batch=?'); A.issue.push(+id); W.line.push('batch=?'); A.line.push(+id); } }
    if (o.kind) { if (o.kind === 'line') W.issue.push('0'); else { W.line.push('0'); W.issue.push('coalesce(kind,\'cuoc\')=?'); A.issue.push(o.kind); } }
    if (o.ym) { W.issue.push('ym=?'); A.issue.push(o.ym); W.line.push('ym_pay=?'); A.line.push(o.ym); }
    if (!W.issue.length && !W.line.length) throw new Error('Thiếu điều kiện chọn dữ liệu');
    return { wi: W.issue.join(' AND ') || '1', ai: A.issue, wl: W.line.join(' AND ') || '1', al: A.line }; };
  function batchRows(o = {}, lim = 5000) { const q = sel(o);
    const I = all(`SELECT coalesce(kind,'cuoc') k, ym, issue_date d, acc, cust, invoice, service, total, src, batch, neg_adj FROM inv_issue WHERE ${q.wi} ORDER BY ym, issue_date LIMIT ${+lim}`, ...q.ai);
    const L = all(`SELECT 'line' k, ym_pay ym, pay_date d, acc, cust, invoice, service, total, src, batch, 0 neg_adj FROM inv_line WHERE ${q.wl} ORDER BY ym_pay, pay_date LIMIT ${+lim}`, ...q.al);
    const n = get(`SELECT count(*) n FROM inv_issue WHERE ${q.wi}`, ...q.ai).n + get(`SELECT count(*) n FROM inv_line WHERE ${q.wl}`, ...q.al).n;
    return { n, rows: I.concat(L).slice(0, lim), amt: get(`SELECT coalesce(sum(total),0) a FROM inv_issue WHERE ${q.wi}`, ...q.ai).a + get(`SELECT coalesce(sum(total),0) a FROM inv_line WHERE ${q.wl}`, ...q.al).a };
  }
  function batchDel(o = {}) { const q = sel(o); let n = 0; db.exec('BEGIN'); try {
      n += run(`DELETE FROM inv_issue WHERE ${q.wi}`, ...q.ai).changes; n += run(`DELETE FROM inv_line WHERE ${q.wl}`, ...q.al).changes;
      if (o.batch != null && !String(o.batch).startsWith('L|') && !o.kind && !o.ym) run(`DELETE FROM inv_batch WHERE id=?`, +o.batch);
      db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    return { n }; // danh mục khách hàng và map ERP được giữ nguyên
  }
  // phủ dữ liệu: loại × tháng (số dòng, tổng tiền, số lần nạp) + số bút toán ERP 138812 theo tháng
  function coverage(acc = '138812') {
    const C = all(`SELECT k, ym, count(*) n, sum(total) a, count(DISTINCT b) nb FROM (${UNI}) GROUP BY k, ym ORDER BY ym`);
    const E = all(`SELECT ym, count(*) n, sum(CASE WHEN acc_debit=? THEN amount ELSE 0 END) dr, sum(CASE WHEN acc_credit=? THEN amount ELSE 0 END) cr FROM entries WHERE acc_debit=? OR acc_credit=? GROUP BY ym ORDER BY ym`, acc, acc, acc, acc);
    return { cells: C, erp: E, kinds: KIND };
  }
  // ---- Bàn làm việc map: gom account theo tên khách hàng, gợi ý mã ERP có điểm tin cậy ----
  // Điểm: mã ERP xuất hiện trong tên (+12) · account cùng tên đã map (+10) · khớp số tiền tháng hóa đơn ↔ Nợ 138812 của đối tượng (+4/tháng, tối đa 16) · trùng từ trong tên (+3/từ)
  function invByAcc() { const M = new Map(), add = (a, ym, v) => { if (!ym) return; const m = M.get(a) || M.set(a, {}).get(a); m[ym] = (m[ym] || 0) + v; };
    const hasI = new Set(all(`SELECT DISTINCT acc FROM inv_issue`).map(r => r.acc));
    for (const r of all(`SELECT acc, ym, sum(total) a FROM inv_issue GROUP BY 1,2`)) add(r.acc, r.ym, r.a);
    for (const r of all(`SELECT acc, ym_bill ym, sum(total) a FROM inv_line GROUP BY 1,2`)) if (!hasI.has(r.acc)) add(r.acc, r.ym, r.a);
    return M; }
  function erpByPartner(acc = '138812') { const M = new Map(); for (const r of all(`SELECT partner_debit p, ym, sum(amount) a, count(*) n FROM entries WHERE acc_debit=? AND partner_debit IS NOT NULL AND partner_debit<>'' GROUP BY 1,2`, acc)) {
      const k = codeOf(r.p), m = M.get(k) || M.set(k, {}).get(k); m[r.ym] = (m[r.ym] || 0) + r.a; } return M; }
  function mapWork(o = {}) {
    const acc = s(o.acc) || '138812', P = erpPartners(acc), byCode = new Map(P.map(p => [p.code, p])), IA = invByAcc(), EP = erpByPartner(acc);
    const C = all(`SELECT c.acc, c.name, c.erp_code, c.erp_name, c.note, coalesce(l.n,0)+coalesce(b.n,0) n, coalesce(l.amt,0)+coalesce(b.amt,0) amt, max(coalesce(l.last,''), coalesce(b.last,'')) last,
      CASE WHEN c.acc LIKE 'bccs:%' OR c.acc LIKE 'erp:%' OR c.note='BCCS' THEN 'bccs' ELSE 'cuoc' END srcK FROM inv_cust c
      LEFT JOIN (SELECT acc, count(*) n, sum(total) amt, max(pay_date) last FROM inv_line GROUP BY acc) l ON l.acc=c.acc
      LEFT JOIN (SELECT acc, count(*) n, sum(total) amt, max(issue_date) last FROM inv_issue GROUP BY acc) b ON b.acc=c.acc`);
    // chỉ số số tiền ERP theo tháng → đối tượng (làm tròn đơn vị) để dò khớp nhanh
    const AX = new Map(); for (const [code, m] of EP) for (const [ym, a] of Object.entries(m)) { if (Math.abs(a) < 0.5) continue; const k = ym + '|' + Math.round(a); (AX.get(k) || AX.set(k, []).get(k)).push([code, a]); }
    const PN = P.map(p => ({ code: p.code, t: new Set(nz(p.name).split(' ').filter(w => w.length > 2 && !STOP.has(w))) }));
    const G = new Map(); for (const c of C) { const k = nz(c.name) || ('#' + c.acc); const g = G.get(k) || G.set(k, { key: k, name: c.name || c.acc, accs: [], n: 0, amt: 0, last: '', src: new Set(), codes: new Set(), m: {} }).get(k);
      g.accs.push({ acc: c.acc, code: c.erp_code || '', n: c.n, amt: c.amt, last: c.last }); g.n += c.n; g.amt += c.amt; if (c.last > g.last) g.last = c.last; g.src.add(c.srcK); if (c.erp_code) g.codes.add(c.erp_code);
      for (const [ym, a] of Object.entries(IA.get(c.acc) || {})) g.m[ym] = (g.m[ym] || 0) + a; }
    const mappedBy = new Map(); for (const c of C) if (c.erp_code) mappedBy.set(c.erp_code, (mappedBy.get(c.erp_code) || 0) + 1);
    const rows = []; for (const g of G.values()) {
      const unm = g.accs.filter(a => !a.code).length, code = g.codes.size === 1 ? [...g.codes][0] : '', S = new Map(), add = (c, sc, why) => { if (!byCode.has(c)) return; const x = S.get(c) || S.set(c, { code: c, score: 0, why: [] }).get(c); x.score += sc; x.why.push(why); };
      if (unm || o.all) {
        const cm = String(g.name).match(/^([A-Za-z]+_(?:[A-Za-z]+_)?[A-Za-z]*\d+)/); if (cm) add(cm[1].toUpperCase(), 12, 'mã ERP có trong tên');
        if (g.codes.size) for (const c of g.codes) add(c, 10, 'account khác cùng tên đã map');
        const hits = new Map(); for (const [ym, a] of Object.entries(g.m)) { if (Math.abs(a) < 0.5) continue; for (const d of [-1, 0, 1]) for (const [c, e] of AX.get(ym + '|' + (Math.round(a) + d)) || []) if (Math.abs(e - a) <= Math.max(0.5, Math.abs(a) * 0.002)) { const h = hits.get(c) || hits.set(c, new Set()).get(c); h.add(ym); } }
        for (const [c, h] of hits) add(c, Math.min(16, 4 * h.size), `khớp số tiền ${h.size} tháng (${[...h].sort().slice(-3).map(y => y.slice(5) + '/' + y.slice(2, 4)).join(', ')})`);
        const t = nz(g.name).split(' ').filter(w => w.length > 2 && !STOP.has(w)); if (t.length) for (const p of PN) { const w = t.filter(x => p.t.has(x)); if (w.length && (w.length >= Math.min(2, t.length) || w.some(x => x.length >= 6))) add(p.code, 3 * w.length + (w.length === t.length && t.length >= 2 ? 4 : 0), (w.length === t.length && t.length >= 2 ? 'tên khớp đủ: ' : 'trùng tên: ') + w.join(' ')); }
      }
      const sug = [...S.values()].sort((a, b) => b.score - a.score).slice(0, 3).map(x => ({ ...x, name: byCode.get(x.code).name, why: x.why.join(' · ') }));
      const conf = sug.length ? (sug[0].score >= 12 && (!sug[1] || sug[0].score - sug[1].score >= 4) ? 'high' : sug[0].score >= 6 ? 'mid' : 'low') : '';
      rows.push({ key: g.key, name: g.name, accs: g.accs, nAcc: g.accs.length, unm, n: g.n, amt: g.amt, last: g.last, src: [...g.src], code, mixed: g.codes.size > 1, codeName: code ? ((byCode.get(code) || {}).name || '(không có trên ERP 138812)') : '', sug, conf });
    }
    const T = { groups: rows.length, accs: C.length, mappedAcc: C.filter(c => c.erp_code).length, amt: C.reduce((a, c) => a + c.amt, 0), amtMapped: C.filter(c => c.erp_code).reduce((a, c) => a + c.amt, 0), high: rows.filter(r => r.unm && r.conf === 'high').length };
    return { rows, partners: P.map(p => ({ code: p.code, name: p.name, n: p.n, k: mappedBy.get(p.code) || 0 })), T };
  }
  // so tháng: hóa đơn của nhóm account ↔ Nợ 138812 của các đối tượng ứng viên
  function mapCompare(accs, codes, acc = '138812') { const IA = invByAcc(), EP = erpByPartner(acc), inv = {}; for (const a of [].concat(accs || [])) for (const [ym, v] of Object.entries(IA.get(a) || {})) inv[ym] = (inv[ym] || 0) + v;
    const E = {}; for (const c of [].concat(codes || []).filter(Boolean)) E[c] = EP.get(c) || {};
    const months = [...new Set([...Object.keys(inv), ...Object.values(E).flatMap(m => Object.keys(m))])].sort(); const others = {};
    for (const c of Object.keys(E)) others[c] = all(`SELECT acc, name FROM inv_cust WHERE erp_code=?`, c);
    return { months, inv, erp: E, others }; }
  // lưu nhiều map một lần: [{accs, code, name}]
  function setMapMany(L) { let n = 0; db.exec('BEGIN'); try { for (const x of [].concat(L || [])) n += setMap(x.accs, x.code, x.name || '').n; db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } return { n }; }
  return { mapWork, mapCompare, setMapMany, batches, batchRows, batchDel, coverage, importBook, customers, setMap, compare, cellDetail, erpPartners, bccsNeg, custTx, getRules, setRules };
}
module.exports = { make, codeOf };
