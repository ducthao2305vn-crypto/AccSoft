'use strict';
// Quy tắc dòng tiền (bảng cf_rule) – dùng chung cho B03 (fin.js) và rà soát lỗi người nhập (worker.js)
// x = { dir: 'Thu'|'Chi', other: TK đối ứng, bpo: đối tượng phía đối ứng, t: khoản mục, ds: diễn giải, erp: mã B03 từ Cashflow ERP ('TR' = chuyển nội bộ, null = chưa chọn) }
const score = u => ['dir', 'ctr', 'bp', 'tc', 'kw', 'erp'].reduce((s, k) => s + (String(u[k] || '').trim() ? (k === 'ctr' ? 1 + String(u.ctr).length / 10 : k === 'bp' || k === 'kw' ? 2 : 1) : 0), 0);
function hit(u, x) {
  if (u.dir && u.dir !== x.dir) return false; if (u.ctr && !String(x.other || '').startsWith(u.ctr)) return false; if (u.bp && u.bp !== (x.bpo || '')) return false;
  if (u.tc && !String(x.t || '').startsWith(u.tc)) return false; if (u.kw && !String(x.ds || '').toLowerCase().includes(String(u.kw).toLowerCase())) return false;
  if (u.erp) { if (u.erp === '-') { if (x.erp && x.erp !== 'TR') return false; } else if (x.erp !== u.erp) return false; }
  return true;
}
const matcher = rules => { const L = rules.map(u => ({ ...u, sc: score(u) })).sort((a, b) => b.sc - a.sc || b.id - a.id); return x => L.find(u => hit(u, x)) || null; };
const load = all => { try { return all(`SELECT * FROM cf_rule WHERE "on"=1`); } catch { return []; } };
module.exports = { score, hit, matcher, load };
