'use strict';
// Kiểm tra trường hợp biên (chạy: npm run check:edge): tạo CSDL tạm với dữ liệu giả lập, thêm các dòng "xấu"
// (số tiền 0 / gần 0, thiếu số chứng từ, diễn giải, đối tượng, khoản mục) rồi chạy các phân tích chính – không được ném lỗi.
// Không dùng dữ liệu thật; CSDL tạm bị xoá sau khi chạy.
const fs = require('fs'), os = require('os'), path = require('path');
const file = path.join(os.tmpdir(), `accsoft_edge_${process.pid}.db`);
const { db } = require('../engine/db').open(file);
const imp = db.prepare(`INSERT INTO imports(file_name, row_count) VALUES('edgecheck', 0)`).run().lastInsertRowid;
const ins = (o) => { const k = Object.keys(o); db.prepare(`INSERT INTO entries(import_id, ${k.join(',')}) VALUES(?, ${k.map(() => '?').join(',')})`).run(imp, ...k.map(c => o[c])); };
const ACC = ['331', '3311', '3351', '3358', '138812', '1388', '141', '1121', '131', '6427', '511', '33381', '333524', '333311', '3334', '242'];
const BP = ['V_S_001_A', 'V_S_002_B', '', null], TC = ['KM1', 'KM2', '', null];
let n = 0;
for (const a of ACC) for (let m = 1; m <= 12; m++) for (let i = 0; i < 4; i++) {
  const d = `2026-${String(m).padStart(2, '0')}-${String(5 + i * 6).padStart(2, '0')}`, dr = i % 2 === 0, bp = BP[i % 4], v = [100, 0, 0.001, -40][i];
  ins({ account_date: d, ym: d.slice(0, 7), document_no: i === 3 ? null : `E${a}-${m}-${i}`, line_no: i, acc_debit: dr ? a : '6427', acc_credit: dr ? '1121' : a, amount: v,
    partner_debit: dr ? bp : null, partner_credit: dr ? null : bp, type_of_cost: TC[i % 4], description: i === 2 ? null : (i === 1 ? 'Reverse Mar 2026' : 'Estimate Mar 2026') }); n++;
}
const Q = require('../engine/queries').make(db);
const F = '2026-01-01', T = '2026-12-31', bad = []; let ok = 0;
const t = (name, f) => { try { f(); ok++; } catch (e) { bad.push(`${name}: ${e.message}`); } };
for (const a of ACC) {
  t(`glPartners ${a}`, () => Q.glPartners({ acc: a, from: F, to: T }));
  for (const p of Q.glPartners({ acc: a, from: F, to: T })) t(`lgReport ${a} ${p.bp}`, () => Q.lgReport({ acc: a, bp: p.bp === '(trống)' ? '' : p.bp, from: F, to: T, reanalyze: true }));
  t(`lgReport ${a} (tất cả)`, () => Q.lgReport({ acc: a, bp: '', from: F, to: T, reanalyze: true }));
  for (const mode of ['line', 'doc', 'month', 'year']) t(`atcReport ${a} ${mode}`, () => Q.atcReport({ acc: a, from: F, to: T, mode }));
  t(`atcItems ${a}`, () => Q.atcItems({ acc: a, from: F, to: T }));
  t(`glBook ${a}`, () => Q.glBook({ acc: a, from: F, to: T }));
  t(`dcMatch ${a}`, () => Q.dcMatch({ acc: a, from: F, to: T })); t(`dcMatch ${a} không theo đối tượng`, () => Q.dcMatch({ acc: a, to: T, byBp: false, exact: true }));
}
t('a35Report', () => Q.a35Report(T, '')); t('a35Tb', () => Q.a35Tb({ from: F, to: T }));
for (const p of Q.a35Report(T, '').partners) t(`a35Detail ${p.p}`, () => Q.a35Detail(T, '', p.p));
for (const [k, f] of [['recvAnalyze', () => Q.recvAnalyze('138812', T)], ['advReport', () => Q.advReport({ asOf: T, acc: '141' })], ['apReport', () => Q.apReport({ acc: '331', from: F, to: T })],
  ['r88Report', () => Q.r88Report({ asOf: T })], ['tbReport', () => Q.tbReport({ from: F, to: T })], ['deepLines335', () => Q.deepLines335('2026-01', '2026-12', '')], ['p242Report', () => Q.p242Report({ asOf: T })], ['tpMonthly', () => Q.tpMonthly({ from: '2026-01', to: '2026-12' })], ['tpByDoc', () => Q.tpByDoc({ from: F, to: T })], ['bdReport', () => Q.bdReport({})], ['erReport', () => Q.erReport({})], ['stReport', () => Q.stReport({})], ['tpCit', () => Q.tpCit({ from: '2026-01', to: '2026-12' })], ['tpOverview', () => Q.tpOverview({ from: '2026-01', to: '2026-12' })]]) t(k, f);
try { db.close(); } catch { } for (const x of ['', '-wal', '-shm']) try { fs.unlinkSync(file + x); } catch { }
console.log(`${n} dòng giả lập · ${ok} phép kiểm tra đạt · ${bad.length} lỗi`); if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
