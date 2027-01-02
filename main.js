const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { Worker } = require('worker_threads');
const { open } = require('./engine/db');
const { make } = require('./engine/queries');
const R = require('./engine/reports');
const XLSX = require('./vendor/xlsx.full.min.js');
const mailer = require('./mailer');
// Ngôn ngữ file xuất: khi giao diện chọn EN, mọi file .xlsx / .docx ghi ra, PDF và email được dịch sang tiếng Anh (engine/i18n.js)
const I18 = require('./engine/i18n');
const BRAND = require('./engine/brand'); // logo Telemor trên file xuất
{ const _wfs = fs.writeFileSync; fs.writeFileSync = (p, data, ...a) => { if (I18.lang() === 'en' && typeof p === 'string' && (Buffer.isBuffer(data) || data instanceof Uint8Array)) { if (/\.xlsx$/i.test(p)) data = I18.xlsx(Buffer.from(data)); else if (/\.docx$/i.test(p)) data = I18.docx(Buffer.from(data)); } if (typeof p === 'string' && /\.docx$/i.test(p) && (Buffer.isBuffer(data) || data instanceof Uint8Array)) data = BRAND.docxFont(Buffer.from(data)); /* văn bản Word: Times New Roman */ if (typeof p === 'string' && /\.xlsx$/i.test(p) && (Buffer.isBuffer(data) || data instanceof Uint8Array)) data = BRAND.xlsx(Buffer.from(data), path.basename(p)); return _wfs(p, data, ...a); }; }
{ const _sa = mailer.sendAll; mailer.sendAll = (store, msgs) => _sa(store, msgs.map(m => {
    const en = I18.lang() === 'en', att = (m.attachments || (m.attachment ? [m.attachment] : [])).map(x => {
      if (/\.xlsx$/i.test(x.name)) { let b = Buffer.from(x.base64, 'base64'); if (en) b = I18.xlsx(b); return { ...x, base64: BRAND.xlsx(b, x.name).toString('base64') }; }
      if (/\.docx$/i.test(x.name)) { let b = Buffer.from(x.base64, 'base64'); if (en) b = I18.docx(b); return { ...x, base64: BRAND.docxFont(b).toString('base64') }; } return x; });
    const logo = BRAND.png(); if (logo.length) att.push({ name: 'telemor-logo.png', base64: logo.toString('base64'), cid: 'telemorlogo' }); // logo hiển thị trong thư (ảnh nhúng CID)
    const own = /cid:telemorlogo/.test(m.html || ''), body = (logo.length && !own ? '<div style="text-align:right;margin:0 0 8px"><img src="cid:telemorlogo" width="120" height="39" alt="Telemor" style="width:120px;height:39px"></div>' : '') + (en && !own ? I18.html(m.html) : m.html);
    return { ...m, subject: en ? I18.tr(m.subject, 'text') : m.subject, html: BRAND.mailFont(body), attachment: undefined, attachments: att }; })); }
const log = require('./engine/log');
const { RULES_VERSION } = require('./engine/rules');
const firstLine = m => String(m || '').split('\n')[0];

let dbHandle = null, win, Q, dbFile, busy = false, qSeq = 0;
// Nhóm worker truy vấn (2–3 luồng): trang đang mở không phải xếp hàng sau truy vấn nặng của trang khác.
// Bộ nhớ đệm kết quả nằm ở đây (dùng chung cho mọi luồng), xoá khi dữ liệu thay đổi; truy vấn trùng đang chạy thì dùng chung kết quả.
// Khi có luồng rảnh, tính sẵn các trang hay mở (WARM) – không bao giờ chiếm luồng khi người dùng đang chờ.
const qPool = [], qQueue = [], qCache = new Map(), qInflight = new Map();
let qEpoch = 0;
const WARM = [['overview', []], ['errorFacets', []], ['analysisStatus', []], ['months', []], ['stats', []], ['reviewPeriod', []], ['report', []], ['pl', []]];
// Khoá bộ nhớ đệm: bỏ các ô lọc trống ('' / null) để { group: '', rule: '' } trùng với {} (dùng chung kết quả tính sẵn)
const qKey = (name, args) => name + '\u0000' + JSON.stringify(args, (k, v) => (k && (v === '' || v == null) ? undefined : v));
// Ghi hẳn thay đổi vào file accsoft.db (checkpoint WAL) ngay sau mỗi lần sửa và khi thoát – tránh mất điều chỉnh khi chỉ sao chép file .db sang bản mới
let walT = 0;
function qa(name, ...args) {
  const cacheable = READ.includes(name), key = cacheable ? qKey(name, args) : null;
  if (key && qCache.has(key)) return Promise.resolve(qCache.get(key));
  if (key && qInflight.has(key)) return qInflight.get(key);
  if (!cacheable && name !== 'walCheckpoint') { clearTimeout(walT); walT = setTimeout(() => qa('walCheckpoint').catch(() => {}), 1500); }
  if (!cacheable) { qCache.clear(); qEpoch++; if (process.env.ACCSOFT_QDEBUG) fs.appendFileSync(process.env.ACCSOFT_QDEBUG, `${new Date().toISOString().slice(11, 23)} CLEAR by ${name}\n`); } // truy vấn ghi → kết quả cũ không còn đúng
  const p = new Promise((resolve, reject) => { qQueue.push({ id: ++qSeq, name, args, key, epoch: qEpoch, resolve, reject, t: Date.now() }); pump(); });
  if (key) { qInflight.set(key, p); p.finally(() => qInflight.delete(key)).catch(() => {}); }
  return p;
}
function pump() {
  for (const w of qPool) {
    if (w.job) continue;
    const job = qQueue.shift() || warmJob(); if (!job) return;
    w.job = job; w.worker.postMessage({ id: job.id, name: job.name, args: job.args, w: !job.key && job.name !== 'walCheckpoint' });
  }
}
function warmJob() {
  if (qPool.filter(w => !w.job).length < 2 && qPool.length > 1) return null; // luôn chừa ít nhất một luồng rảnh cho người dùng
  // sau khi có Tổng quan: làm nóng thêm tuổi nợ, tồn kho, danh sách cần khắc phục với tham số mặc định của giao diện
  const ov = qCache.get(qKey('overview', [])), extra = ov && ov.dmax ? [['aging', [ov.dmax, 30, 'l1', 'bp']], ['inventory', [ov.dmax, 'product', 'l1']], ['todo', ['L', '']], ['errorGroups', [{}, 0, 200]], ['errors', [{}, { k: 'sev', d: 1 }, 0, 200]]] : [];
  for (const [name, args] of [...WARM, ...extra]) { const key = qKey(name, args);
    if (!qCache.has(key) && !qInflight.has(key)) { let ok; const p = new Promise(r => { ok = r; }); qInflight.set(key, p); p.finally(() => qInflight.delete(key));
      return { id: ++qSeq, name, args, key, epoch: qEpoch, resolve: ok, reject: ok, t: Date.now(), warm: true }; } }
  return null;
}
function startQueryWorker() {
  const n = Math.max(2, Math.min(3, os.cpus().length - 1));
  for (let i = 0; i < n; i++) addQueryWorker();
}
function addQueryWorker() {
  const w = { worker: new Worker(path.join(__dirname, 'engine', 'qworker.js'), { workerData: { dbPath: dbFile } }), job: null };
  w.worker.on('message', m => { const job = w.job; w.job = null; if (job && job.id === m.id) {
      const ms = Date.now() - job.t; if (ms > 3000 && !job.warm) log.info(`Truy vấn chậm "${job.name}": ${ms} ms`);
      if (process.env.ACCSOFT_QDEBUG) fs.appendFileSync(process.env.ACCSOFT_QDEBUG, `${new Date().toISOString().slice(11, 23)} ${job.warm ? 'warm ' : ''}${job.name} ${ms}ms queue=${qQueue.length} busy=${qPool.filter(x => x.job).length}\n`);
      if (m.ok) { if (job.key && job.epoch === qEpoch) { if (qCache.size > 400) qCache.delete(qCache.keys().next().value); qCache.set(job.key, m.result); } job.resolve(m.result); }
      else job.warm ? job.resolve(null) : job.reject(Object.assign(new Error(m.error), { stack: m.stack })); }
    pump(); });
  w.worker.on('error', e => { log.error('Worker truy vấn lỗi', e); if (w.job) w.job.reject(e); qPool.splice(qPool.indexOf(w), 1); addQueryWorker(); pump(); });
  qPool.push(w);
}
const invalidateQueries = () => { qCache.clear(); qEpoch++; setTimeout(pump, 300); };
const send = (ch, m) => win && !win.isDestroyed() && win.webContents.send(ch, m);

// Chạy một tác vụ ghi nặng trong worker; tiến độ được đẩy lên giao diện
function runTask(task, args, label) {
  return new Promise((resolve, reject) => {
    const w = new Worker(path.join(__dirname, 'engine', 'worker.js'), { workerData: { dbPath: dbFile, task, args } });
    w.on('message', m => {
      if (m.type === 'done' || m.type === 'error') invalidateQueries(); // dữ liệu đã đổi → bỏ bộ nhớ đệm truy vấn
      if (m.type === 'progress') send('progress', { label, ...m });
      else if (m.type === 'done') { if (task !== 'cancel') { try { qa('excApply').catch(() => { }); } catch { } } resolve(m.result); } // áp dụng quy tắc ngoại lệ cho cảnh báo mới
      else if (m.type === 'error') reject(Object.assign(new Error(m.error), { stack: m.stack || m.error }));
    });
    w.on('error', e => { log.error(`Worker ${task} lỗi`, e); reject(e); });
  });
}
async function exclusive(fn) {
  if (busy) throw new Error('Đang có tác vụ khác chạy, vui lòng đợi.');
  busy = true;
  try { return await fn(); } finally { busy = false; send('progress', { done: true }); }
}

async function importFiles(files) {
  return exclusive(async () => {
    const out = [], impMonths = []; let failed = false;
    for (const file of files) {
      const name = path.basename(file);
      const mb = (fs.statSync(file).size / 1048576).toFixed(1);
      try {
        const r = await runTask('import', { file, name }, `Đang nạp ${name} (${mb} MB)`);
        let replace = false, mode = 'new';
        if (r.conflicts.length) {
          const { response } = await dialog.showMessageBox(win, {
            type: 'question', buttons: ['Thay thế dữ liệu các tháng này', 'Gộp – giữ dữ liệu cũ, chỉ thêm bút toán chưa có', 'Huỷ, bỏ qua file'], defaultId: 0, cancelId: 2,
            title: 'Tháng đã có dữ liệu', message: `${name}: các tháng ${r.conflicts.join(', ')} đã có dữ liệu.`,
            detail: 'Thay thế: xoá dữ liệu cũ của các tháng này rồi dùng dữ liệu mới.\nGộp: dùng khi một tháng nằm ở 2 file (vd file kết thúc giữa tháng) – chỉ thêm bút toán chưa có (so khớp chứng từ + line + TK + số tiền).\nTrạng thái & ghi chú xử lý lỗi được giữ nếu bút toán không đổi.',
          });
          if (response === 1) mode = 'merge';
          if (response === 2) { await runTask('cancel', { importId: r.importId }, 'Đang huỷ'); log.info(`Bỏ qua ${name} (tháng trùng)`); out.push(`– ${name}: bỏ qua`); continue; }
          if (mode !== 'merge') { replace = true; mode = 'replace'; }
        }
        const fin = await runTask('finalize', { importId: r.importId, mode }, 'Đang hoàn tất');
        impMonths.push(...(fin.months || []));
        try { const rb = await qa('faRebind'); if (rb && (rb.n || rb.marks || rb.ok)) log.info(`Gắn lại ${rb.n || 0} điều chỉnh, ${rb.ok || 0} xác nhận dòng tiền, ${rb.marks || 0} đánh dấu rà soát sau khi nạp lại dữ liệu`); } catch (e) { log.info('faRebind: ' + e.message); } // id bút toán đổi khi thay dữ liệu tháng
        try { const oa = await qa('orphanAuto'); if (oa && oa.n) log.info(`Tự gắn ${oa.n} điều chỉnh vào bút toán bị đổi số chứng từ / line`); } catch { }
        const msg = `${(mode === 'merge' ? fin.kept : r.rows).toLocaleString('vi')} dòng · ${r.months.join(', ')} · ${Math.round(r.secs)} giây` + (mode === 'merge' ? ` · gộp: bỏ ${fin.merged.toLocaleString('vi')} bút toán đã có` : mode === 'replace' ? ' · thay thế tháng trùng' : '') + (fin.keep && !fin.keep.err ? `\n   Giữ lại: ${fin.keep.adj.toLocaleString('vi')} điều chỉnh / đánh dấu, ${fin.keep.errs.toLocaleString('vi')} kết quả rà soát` + (fin.keep.same.length ? ` · không đổi (không cần phân tích lại): ${fin.keep.same.join(', ')}` : '') + (fin.keep.changed.length ? ` · có thay đổi: ${fin.keep.changed.map(c => `${c.ym} (+${c.add} mới, ${c.edit} sửa, −${c.del} bỏ${(fin.keep.inc || []).some(x => x.ym === c.ym) ? ' – đã tự phân tích bổ sung các dòng này' : ' – cần phân tích lại'})`).join(', ')}` : '') : fin.keep && fin.keep.err ? ' · lỗi ghép điều chỉnh: ' + fin.keep.err : '') + (fin.keep && (fin.keep.cross || []).length ? `\n   Tính lại quy tắc toàn cục (trùng lặp, bất thường…) cho tháng liên quan: ${fin.keep.cross.join(', ')}` : '');
        const msg2 = msg + (fin.keep && fin.keep.open ? `\n   Tháng đang làm (tháng cuối của sổ): nạp nhanh – không tính lại quy tắc toàn cục các tháng trước. Khi chốt tháng, chạy Phân tích lại toàn bộ để cập nhật cảnh báo liên tháng.` : '');
        log.info(`Nạp ${name} (${mb} MB) thành công (chưa phân tích): ${msg2}`, { file });
        out.push(`✓ ${name}: ${msg2}`);
      } catch (e) { failed = true; log.error(`Nạp ${name} (${mb} MB) thất bại`, e, { file }); out.push(`✗ ${name}: LỖI – ${firstLine(e.message)}`); }
    }
    // tự nhận diện danh mục mới (đối tượng, nhân viên, phòng ban, khoản mục) – xem / xác nhận ở Nạp dữ liệu → Danh mục tự nhận diện
    if (out.some(x => x.startsWith('✓'))) try { const cc = await qa('catSyncCfg'); if (cc.auto) { const c = await qa('catSyncApply', { src: files.map(f => path.basename(f)).join(', ') });
      const parts = [c.staff.created && `${c.staff.created} nhân viên tạm`, c.staff.matched && `${c.staff.matched} đối tượng ghép nhân viên`, c.partner.emp && `${c.partner.emp} đối tượng nhân viên`, c.partner.bank && `${c.partner.bank} đối tượng ngân hàng`, c.dept.created && `${c.dept.created} phòng ban mới`, c.dept.mapped && `${c.dept.mapped} phòng ban ánh xạ`, c.cost.n && `${c.cost.n} khoản mục chi phí`, c.reconcile.n && `${c.reconcile.n} nhân viên tạm chuyển mã thật`].filter(Boolean);
      if (parts.length || c.partner.pending) out.push('', `Danh mục tự nhận diện: ${parts.join(', ') || 'không có mục mới tự thêm'}${c.partner.pending ? ` · ${c.partner.pending} đối tượng mới chờ phân loại` : ''} (xem ở Nạp dữ liệu → Danh mục tự nhận diện).`); } } catch (e) { log.error('Tự nhận diện danh mục', e); }
    // tự phân tích các tháng vừa nạp còn chưa phân tích (theo cài đặt), theo từng dải tháng liên tiếp
    let autoDone = false;
    if (out.some(x => x.startsWith('✓'))) try { if (await qa('autoAnaGet')) { const ver = (await qa('analysisStatus')).version, imported = [...new Set(impMonths)], need = await qa('monthsNeed', imported, ver);
      const runs = []; for (const m of need) { const last = runs[runs.length - 1], nx = last && (y => { const [a, b] = last[1].split('-').map(Number); return b === 12 ? `${a + 1}-01` : `${a}-${String(b + 1).padStart(2, '0')}`; })(); if (last && nx === m) last[1] = m; else runs.push([m, m]); }
      for (const [f, t] of runs) { const r = await runTask('analyze', { from: f, to: t }, `Đang phân tích ${f === t ? f : f + ' → ' + t}`); out.push(`✓ Đã tự phân tích ${f === t ? f : f + ' → ' + t}: ${r.rows.toLocaleString('vi')} dòng, ${Math.round(r.secs)} giây`); }
      autoDone = true; } } catch (e) { out.push('✗ Tự phân tích lỗi: ' + firstLine(e.message)); }
    if (out.some(x => x.startsWith('✓')) && !autoDone) out.push('', 'Dữ liệu đã nạp, CHƯA phân tích. Chọn kỳ rà soát rồi bấm "Phân tích dữ liệu" để rà soát lỗi.');
    if (failed) out.push('', 'Chi tiết lỗi đã ghi vào nhật ký: ' + log.file(), '(menu Tệp → Mở nhật ký lỗi)');
    return out;
  });
}

async function enrichFiles(files) {
  return exclusive(async () => {
    const out = []; let failed = false;
    for (const file of files) {
      const name = path.basename(file), mb = (fs.statSync(file).size / 1048576).toFixed(1);
      try {
        const r = await runTask('enrich', { file, name }, `Đang bổ sung thông tin (mã vị trí, biển số xe, mã hàng, kho…) từ ${name} (${mb} MB)`);
        log.info(`Bổ sung từ ${name}: ${r.rows} dòng, khớp ${r.matched}, cập nhật ${r.updated}, số tiền / Code Booking ${r.amtUpd || 0}, không tìm thấy ${r.notFound}, trùng khoá ${r.ambiguous}, bỏ qua ${r.skipped}`, { file, samples: r.samples });
        out.push(`✓ ${name}: ${r.rows.toLocaleString('vi')} dòng · khớp ${r.matched.toLocaleString('vi')} · cập nhật ${r.updated.toLocaleString('vi')} bút toán` + (r.amtUpd ? ` · Source Amount / Code Booking: ${r.amtUpd.toLocaleString('vi')} dòng` : '') +
          (r.notFound ? ` · ${r.notFound.toLocaleString('vi')} dòng không tìm thấy (xem nhật ký)` : '') + (r.ambiguous ? ` · ${r.ambiguous} dòng trùng khoá` : '') + ` · ${Math.round(r.secs)} giây`);
        if (r.notFound) failed = true;
      } catch (e) { failed = true; log.error(`Bổ sung từ ${name} thất bại`, e, { file }); out.push(`✗ ${name}: LỖI – ${firstLine(e.message)}`); }
    }
    if (failed) out.push('', 'Chi tiết: ' + log.file());
    return out;
  });
}

/* ---------- Sao lưu / khôi phục ---------- */
const backupDir = () => path.join(path.dirname(dbFile), 'backups');
async function backupNow(reason = 'thu-cong') {
  fs.mkdirSync(backupDir(), { recursive: true });
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const file = path.join(backupDir(), `accsoft-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-${reason}.db`);
  send('progress', { label: 'Đang sao lưu cơ sở dữ liệu…' });
  await qa('backup', file);
  // giữ 10 bản gần nhất
  const files = fs.readdirSync(backupDir()).filter(f => f.endsWith('.db')).sort();
  for (const f of files.slice(0, Math.max(0, files.length - 10))) try { fs.unlinkSync(path.join(backupDir(), f)); } catch (e) { /* bỏ qua */ }
  log.info('Đã sao lưu: ' + file);
  return file;
}
function listBackups() {
  try { return fs.readdirSync(backupDir()).filter(f => f.endsWith('.db')).sort().reverse().map(f => { const st = fs.statSync(path.join(backupDir(), f)); return { file: path.join(backupDir(), f), name: f, size: st.size, at: st.mtime.toISOString() }; }); }
  catch (e) { return []; }
}
async function restoreBackup(file) {
  const { response } = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Khôi phục và khởi động lại', 'Huỷ'], defaultId: 1, cancelId: 1,
    title: 'Khôi phục dữ liệu', message: 'Khôi phục CSDL từ bản sao lưu?', detail: path.basename(file) + '\n\nDữ liệu hiện tại được sao lưu trước khi thay thế. Ứng dụng sẽ khởi động lại.' });
  if (response !== 0) return false;
  await backupNow('truoc-khoi-phuc');
  log.info('Khôi phục từ ' + file);
  for (const w of qPool) try { await w.worker.terminate(); } catch (e) { /* bỏ qua */ }
  try { Q && Q.close && Q.close(); } catch (e) { /* bỏ qua */ }
  try { dbHandle.close(); } catch (e) { /* bỏ qua */ }
  for (const ext of ['-wal', '-shm']) try { fs.unlinkSync(dbFile + ext); } catch (e) { /* không có */ }
  fs.copyFileSync(file, dbFile);
  app.relaunch(); app.exit(0);
  return true;
}

/* ---------- Số dư đầu kỳ ---------- */
function openingTemplate() {
  return R.book([['So du dau ky', [
    { 'Tài khoản': '131', 'Đối tượng': 'VTL_CUS_001_KHACH HANG A', 'Hợp đồng': '01/2025/HD', 'Đề nghị tạm ứng': '', 'Khoản mục': '', 'Mặt hàng': '', 'Ngày số dư': '31/12/2014', 'Hạn thanh toán': '31/01/2015', 'Dư Nợ': 12000, 'Dư Có': 0, 'Số lượng': '', 'Diễn giải': 'VÍ DỤ – xoá dòng này' },
    { 'Tài khoản': '331', 'Đối tượng': 'VTL_VEN_001_NHA CUNG CAP B', 'Hợp đồng': '05/2014/HD', 'Đề nghị tạm ứng': '', 'Khoản mục': '', 'Mặt hàng': '', 'Ngày số dư': '31/12/2014', 'Hạn thanh toán': '', 'Dư Nợ': 0, 'Dư Có': 8500, 'Số lượng': '', 'Diễn giải': 'VÍ DỤ – xoá dòng này' },
    { 'Tài khoản': '1411', 'Đối tượng': 'VTL_HOEMP000001_NGUYEN VAN A', 'Hợp đồng': '', 'Đề nghị tạm ứng': 'VTL_HOMTA14120001', 'Khoản mục': '', 'Mặt hàng': '', 'Ngày số dư': '31/12/2014', 'Hạn thanh toán': '', 'Dư Nợ': 500, 'Dư Có': 0, 'Số lượng': '', 'Diễn giải': 'VÍ DỤ – xoá dòng này' },
    { 'Tài khoản': '15211', 'Đối tượng': '', 'Hợp đồng': '', 'Đề nghị tạm ứng': '', 'Khoản mục': '', 'Mặt hàng': '000086_Optical Patch Cord', 'Ngày số dư': '31/12/2014', 'Hạn thanh toán': '', 'Dư Nợ': 320, 'Dư Có': 0, 'Số lượng': 40, 'Diễn giải': 'VÍ DỤ – xoá dòng này' },
    { 'Tài khoản': '335', 'Đối tượng': 'VTL_VEN_002_NHA CUNG CAP C', 'Hợp đồng': '', 'Đề nghị tạm ứng': '', 'Khoản mục': 'E17.1.7.1.5_BTS cell site electric', 'Mặt hàng': '', 'Ngày số dư': '31/12/2014', 'Hạn thanh toán': '', 'Dư Nợ': 0, 'Dư Có': 1500, 'Số lượng': '', 'Diễn giải': 'VÍ DỤ – xoá dòng này' },
  ]], ['Huong dan', [
    { 'Cột': 'Tài khoản', 'Bắt buộc': 'Có', 'Ghi chú': 'Mã TK chi tiết hoặc tổng hợp (131, 331, 1411, 15211, 335…)' },
    { 'Cột': 'Đối tượng', 'Bắt buộc': 'Nên có', 'Ghi chú': 'Ghi đúng như cột Business Partner của ERP để khớp với phát sinh' },
    { 'Cột': 'Hợp đồng / Đề nghị tạm ứng / Khoản mục / Mặt hàng', 'Bắt buộc': 'Tuỳ', 'Ghi chú': 'Để phân tích công nợ theo hợp đồng, tạm ứng theo đề nghị, 335 theo khoản mục, tồn kho theo mặt hàng' },
    { 'Cột': 'Ngày số dư', 'Bắt buộc': 'Có', 'Ghi chú': 'Ngày chốt số dư (thường là ngày cuối kỳ trước khi dữ liệu phát sinh bắt đầu); dd/mm/yyyy' },
    { 'Cột': 'Hạn thanh toán', 'Bắt buộc': 'Không', 'Ghi chú': 'Dùng để tính tuổi nợ; trống thì tính từ Ngày số dư + hạn mặc định' },
    { 'Cột': 'Dư Nợ / Dư Có', 'Bắt buộc': 'Có', 'Ghi chú': 'Một trong hai cột có số dương' },
    { 'Cột': 'Dòng ví dụ', 'Bắt buộc': '', 'Ghi chú': 'Dòng có Diễn giải bắt đầu bằng "VÍ DỤ" sẽ bị bỏ qua khi nạp' },
  ]]]);
}

/* ---------- Báo cáo tổng hợp rủi ro (PDF 1–2 trang) ---------- */
async function riskPdf() {
  const rp = await qa('reviewPeriod'), st = await qa('analysisStatus');
  const [ov, rep, staff, ag, inv, varc, rec, acc, pre] = await Promise.all([qa('overview'), qa('report'), qa('deepStaff', rp.from, rp.to),
    qa('aging', (await qa('overview')).dmax || new Date().toISOString().slice(0, 10), 30, 'l1', 'bp'), qa('inventory', (await qa('overview')).dmax || new Date().toISOString().slice(0, 10), 'product', 'l1'),
    qa('deepVariance', rp.to || '', 'tcost', 'exp'), qa('deepRecurring', rp.to || '', 12), qa('deepAccruals', (await qa('overview')).dmax), qa('deepPrepaid', (await qa('overview')).dmax)]);
  const { RULE_NAMES, GROUPS, GROUP } = R.ruleInfo();
  const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = v => v == null || isNaN(v) ? '' : Math.round(v).toLocaleString('en-US'), pc = v => isFinite(v) ? (v * 100).toFixed(1) + '%' : '–';
  const sum = k => rep.byRule.reduce((a, r) => a + r[k], 0), n = sum('n'), done = sum('fixed') + sum('ignore');
  const g = gg => rep.byRule.filter(r => GROUP[r.k] === gg).reduce((a, r) => a + r.n, 0);
  const pos = ag.items.filter(o => o.bal > 0), od90 = pos.reduce((a, o) => a + o.b[4] + o.b[5] + o.b[6], 0), tot = pos.reduce((a, o) => a + o.bal, 0);
  const ipos = inv.items.filter(o => o.bal > 0), i365 = ipos.reduce((a, o) => a + o.b[4] + o.b[5], 0), itot = ipos.reduce((a, o) => a + o.bal, 0);
  const period = !rp.from && !rp.to ? 'Toàn bộ dữ liệu' : `${rp.from || '…'} → ${rp.to || '…'}`;
  const K = (l, v, s, c = '#FA4700') => `<div class=k><div class=l>${l}</div><div class=v style="color:${c}">${v}</div><div class=s>${s || ''}</div></div>`;
  const html = `<!doctype html><html><head><meta charset=utf-8><style>
    body{font-family:'Segoe UI',Arial,sans-serif;color:#181D27;margin:0;font-size:11px}h1{font-size:20px;margin:0}h2{font-size:13px;margin:14px 0 6px;color:#A62900;border-bottom:2px solid #FFE6D6;padding-bottom:3px}
    .hd{background:linear-gradient(110deg,#D63600,#FA4700 60%,#FF6929);color:#fff;padding:16px 22px}.hd p{margin:4px 0 0;opacity:.9}.wrap{padding:6px 22px 16px}
    .ks{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.k{border:1px solid #E9EAEB;border-radius:8px;padding:8px 10px}.k .l{color:#535862}.k .v{font-size:18px;font-weight:700}.k .s{color:#717680;font-size:10px}
    table{width:100%;border-collapse:collapse}th{background:#FAFAFA;text-align:left;color:#414651;font-weight:600}th,td{border-bottom:1px solid #E9EAEB;padding:3px 5px}td.n,th.n{text-align:right}
    .two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.foot{color:#717680;font-size:9px;margin-top:10px}.red{color:#D92D20}</style></head><body>
    <div class=hd><h1>Báo cáo tổng hợp rủi ro hạch toán</h1><p>Kỳ rà soát: ${e(period)} · Dữ liệu ${e(ov.dmin || '')} → ${e(ov.dmax || '')} · Lập ngày ${new Date().toLocaleDateString('vi-VN')}${st.pending.length ? ` · <b>${st.pending.length} tháng chưa phân tích</b>` : ''}</p></div><div class=wrap>
    <h2>1. Kết quả rà soát</h2><div class=ks>${K('Cảnh báo trong kỳ', f(n), `${f(ov.high)} mức cao`)}${K('Sai sót nhân viên', f(g('staff')), 'lỗi thao tác nhập liệu', '#155EEF')}${K('Sai sót dễ bị kiểm toán', f(g('audit')), 'dấu hiệu kiểm toán chọn mẫu', '#7839EE')}${K('Đã xử lý', pc(done / n), `${f(sum('fixed'))} khắc phục · ${f(sum('ignore'))} không phải lỗi`, '#079455')}</div>
    <div class=two><div><h2>2. Top loại lỗi</h2><table><tr><th>Loại lỗi</th><th>Nhóm</th><th class=n>Số</th><th class=n>Cao</th><th class=n>Xong</th></tr>
      ${rep.byRule.slice(0, 12).map(r => `<tr><td>${e(RULE_NAMES[r.k] || r.k)}</td><td>${GROUP[r.k] === 'audit' ? 'Kiểm toán' : 'Nhân viên'}</td><td class=n>${f(r.n)}</td><td class="n red">${r.high || ''}</td><td class=n>${pc((r.fixed + r.ignore) / r.n)}</td></tr>`).join('')}</table></div>
    <div><h2>3. Nhân viên cần chú ý</h2><table><tr><th>Người nhập</th><th class=n>Điểm</th><th class=n>Lỗi/100 bt</th><th class=n>Cao</th><th>Lỗi lặp lại</th></tr>
      ${staff.items.filter(x => x.errors).slice(0, 10).map(x => `<tr><td>${e(String(x.u).split('_')[0])}</td><td class=n><b>${x.score}</b></td><td class=n>${x.rate.toFixed(1)}</td><td class="n red">${x.high || ''}</td><td>${e(x.repeat.slice(0, 2).map(r => RULE_NAMES[r.k]).join(', '))}</td></tr>`).join('')}</table></div></div>
    <h2>4. Công nợ, tồn kho, trích trước – phân bổ</h2><div class=ks>${K('Công nợ còn dư', f(tot), `quá hạn > 90 ngày: ${f(od90)} (${pc(od90 / tot)})`)}${K('Dư ngược chiều', f(ag.items.filter(o => o.bal < 0).length), 'đối tượng cần đối chiếu')}
      ${K('Hàng tồn > 1 năm', f(i365), `${pc(i365 / itot)} giá trị tồn`)}${K('335 / 242 cần xem', `${acc.items.filter(x => x.flags.length).length} / ${pre.items.filter(x => x.flags.length).length}`, 'trích trước / phân bổ có cảnh báo')}</div>
    <div class=two><div><h2>5. Biến động chi phí bất thường (${e(varc.ym || '')})</h2><table><tr><th>Khoản mục</th><th class=n>Kỳ này</th><th class=n>TB 12 tháng</th><th class=n>±%</th></tr>
      ${(varc.items || []).slice(0, 10).map(x => `<tr><td>${e(String(x.g).slice(0, 48))}</td><td class=n>${f(x.cur)}</td><td class=n>${f(x.avg)}</td><td class="n ${x.diff > 0 ? 'red' : ''}">${x.pct == null ? 'mới' : pc(x.pct)}</td></tr>`).join('') || '<tr><td colspan=4>Không có biến động vượt ngưỡng</td></tr>'}</table></div>
    <div><h2>6. Chi phí định kỳ thiếu / trùng kỳ</h2><table><tr><th>Khoản mục · đối tượng</th><th class=n>Thiếu</th><th class=n>Trùng</th></tr>
      ${(rec.items || []).slice(0, 10).map(x => `<tr><td>${e((x.t || '').slice(0, 30) + ' · ' + x.name.slice(0, 25))}</td><td class="n red">${x.missing.length || ''}</td><td class="n red">${x.double.length || ''}</td></tr>`).join('') || `<tr><td colspan=3>${e(rec.note || 'Không phát hiện')}</td></tr>`}</table></div></div>
    <div class=foot>AccSoft – báo cáo quản trị rủi ro nội bộ, không thay thế báo cáo kiểm toán. Số liệu theo dữ liệu ERP đã nạp và kết quả phân tích tại thời điểm lập.</div></div></body></html>`;
  const w = new BrowserWindow({ show: false, width: 1000, height: 1400, webPreferences: { sandbox: true } });
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(BRAND.pdfHtml(BRAND.html(I18.html(html)))));
  const pdf = await w.webContents.printToPDF(BRAND.pdfOpts(I18.lang() === 'en'));
  w.destroy();
  const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `AccSoft_BaoCaoRuiRo_${new Date().toISOString().slice(0, 10)}.pdf`, filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (canceled) return null;
  fs.writeFileSync(filePath, pdf); shell.openPath(filePath);
  return filePath;
}

// Mọi file Excel báo cáo / biểu mẫu đi qua đây để có định dạng chuẩn (file nạp lại vào app / ERP: tên khớp XF.RAW → giữ thô)
function xlsxBuffer(wb, name) { const XF = require('./engine/xlsfmt'); if (XF.RAW.test(path.basename(name || ''))) return R.toBuffer(wb); const w2 = XF.prettify(wb, path.basename(name || '')); return XF.stylize(R.toBuffer(w2), w2); }
// văn bản có chữ tiếng Việt (dấu) → chân trang "Trang x / y", ngược lại "Page x / y"
const hasVi = h => /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(String(h).replace(/<[^>]+>/g, ' '));
async function saveXlsx(defName, wb) {
  const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: defName, filters: [{ name: 'Excel', extensions: ['xlsx'] }] });
  if (canceled) return null;
  fs.writeFileSync(filePath, xlsxBuffer(wb, path.basename(defName || filePath)));
  shell.showItemInFolder(filePath);
  return filePath;
}

// Truy vấn đọc được phép gọi từ giao diện
let PACK = null; // bộ báo cáo tháng đang xuất (thư mục đích)
const READ = ['tfReport', 'tfRows', 'tkReport', 'ksReport', 'ueAudit', 'uePriceUse', 'ueReport', 'uePrices', 'ueCfg', 'invMapWork', 'invMapCompare', 'invBatches', 'invBatchRows', 'invCover', 'autoAnaGet', 'monthsNeed', 'orphanCands', 'orphanAdj', 'cfCfg', 'cfReview', 'rpPersons', 'rpPartnerPick', 'rpPersonRows', 'ifRiskNotes', 'a35Report', 'a35Detail', 'a35Accs', 'cfgExport', 'cfgPreview', 'mcStatus', 'mcSummary', 'yeCompute', 'yeBs', 'yeKqPreview', 'yeKqMeta', 'glBook', 'glPartners', 'atcReport', 'atcItems', 'taxmForm', 'taxmLists', 'taxmPk', 'taxmCerts', 'taxmCfg', 'catSyncScan', 'catSyncLast', 'catSyncCfg', 'catSyncTmp', 'eclResp', 'eclMailPlan', 'eclReport', 'eclDetail', 'eclCfg', 'eclOvs', 'jvNextDocNo', 'jvSrcDocs', 'jvToAoaMany', 'tbReport', 'tbAccs', 'itemAcc', 'itemFields', 'itemLines', 'cpReport', 'cpRules', 'cpDef', 'cpTexts', 'cpPartners', 'pfSummary', 'mgBuild', 'mgTpl', 'mgAoa', 'fsBuild', 'fsAoa', 'fkBuild', 'fkExport', 'jvList', 'jvGet', 'jvHints', 'jvToAoa', 'jvFromAoa', 'f353Report', 'f353Lines', 'bpTree', 'bpHeads', 'bpNotice', 'orReport', 'orCat', 'bsErpBanks', 'rpNote', 'rpCfg', 'bsRecon', 'bsAccounts', 'bsMonths', 'bsReport', 'bsImports', 'txReport', 'txPresets', 'txLines', 'txAccs', 'locGroups', 'ifL16', 'ifLtList', 'ifBuild', 'ifYears', 'ifRules', 'ifCfg', 'dtxCompute', 'dtxSummary', 'dtxCfg', 'bpLines', 'bpYears', 'bpList', 'bpCompare', 'tdReport', 'tdList', 'tdScan', 'todoDetail', 'tcostFacet', 'tcostList', 'excList', 'cxVers', 'cxCip', 'cxKpi', 'cxDept', 'cxAssets', 'slMapReview', 'cxList', 'cxExport', 'slIfrsBook', 'slIfrsOne', 'slDue', 'slYearEnd', 'slWht', 'slList', 'slExport', 'slCand', 'slRecon', 'slIfrs', 'slIfrsAll', 'slRate', 'p242Report', 'p242Lines', 'pfReport', 'pfDetail', 'amountBasis', 'piBanksOf', 'grReport', 'grDetail', 'grLines', 'grAssignList', 'grSigners', 'apAssignList', 'piList', 'piDetail', 'piRecipients', 'piExport', 'asDetail', 'asValues', 'faAssetTpl', 'asReport', 'asStatus', 'gsCompute', 'gsRules', 'gsDefaults', 'khPl01', 'khPl06', 'oiCompute', 'oiProcList', 'lgCross', 'lgGroup', 'lgRuns', 'lgPartners', 'r88Exempt', 'apReport', 'apDetail', 'invPartners', 'invRules', 'invCustTx', 'entrySearch', 'meta', 'getThresholds', 'deepRecurring', 'deepVariance', 'deepAccruals', 'deepPrepaid', 'deepBenford', 'deepStaff', 'deepVendors', 'deepFx', 'acc335List', 'catList', 'catExport', 'catUnmatched', 'catStats', 'grpInternal', 'grpInternalRows', 'grpBalance', 'grpYears', 'grpCompanies', 'igAdjList', 'igDocLines', 'grpIntl', 'recvAnalyze', 'recvDetail', 'finTrial', 'finBalance', 'finIncome', 'finCash', 'invCustomers', 'invCompare', 'invCell', 'r88Report', 'r88Detail', 'r88Wrong', 'llScan', 'llDetail', 'advReport', 'advDetail', 'staffList', 'staffEmailOf', 'staffByUser', 'staffPartners', 'staffBpOf', 'staffOfBp', 'fcCompute', 'fcMonthly', 'fcInternal', 'locMatrix', 'locDetail', 'locList', 'locNorms', 'kqCompute', 'kqTpl', 'kqSources', 'kqMaps', 'dmDeptList', 'dmDeptSources', 'dmCostList', 'dmCostUnmatched', 'dmExport', 'faSearch', 'faContracts', 'faValues', 'faList', 'finPartnerTB', 'cfRows', 'cfAdjList', 'finDrill', 'finNotes', 'finStatus', 'getB09Info', 'deepReversal', 'deepLines335', 'accrualSource', 'ledger', 'plRange', 'plTrend', 'analysisRange', 'analysisStatus', 'reviewPeriod', 'inventory', 'analysis', 'analysisDrill', 'errors', 'errorGroups', 'errorFacets', 'errorDetail', 'overview', 'pl', 'cost', 'aging', 'report', 'todo', 'months', 'imports', 'mailLog', 'stats', 'bsRcpGet', 'a35Tb', 'tbRecon', 'tpCfg', 'tpMonthly', 'tpByDoc', 'tpCit', 'tpOverview', 'dcMatch', 'bdReport', 'erReport', 'stReport', 'a35RevLines'];
const WRITE = ['tfImport', 'tfSetManual', 'tfSetRates', 'tfRemove', 'tkSave', 'tkRemove', 'tkImport', 'ksImport', 'ksSetDisc', 'ksSetPrices', 'ksSetCfg', 'ksRemove', 'a35SetNotes', 'a35SetTc', 'ueSetPrices', 'ueSetOv', 'ueSetCfg', 'invSetMapMany', 'invBatchDel', 'autoAnaSet', 'orphanAttach', 'orphanAuto', 'orphanDel', 'cfCfgSet', 'cfCfgReset', 'cfRuleSet', 'cfRuleDel', 'cfRuleToggle', 'rpSetPersons', 'cfgRestore', 'mcSet', 'yeSetOv', 'yeSetBsOv', 'yeKqApply', 'taxmSetCfg', 'taxmSetGross', 'taxmSetPk', 'taxmSetBpInfo', 'taxmResetCfg', 'taxmSetOv', 'catSyncApply', 'catSyncSetCfg', 'eclSetAss', 'eclSetResp', 'eclSetCfg', 'eclResetCfg', 'eclSetOv', 'jvFromEntries', 'cpSetRules', 'cpResetRules', 'cpSetTexts', 'cpImportTexts', 'cpSetPtype', 'mgImport', 'mgImportEnt', 'mgClearEnt', 'fsImport', 'fsSetManual', 'fkImport', 'fkSetManual', 'jvSave', 'jvRemove', 'jvCopy', 'jvReverse', 'f353Set', 'f353Reset', 'f353SetCfg', 'bpImportTree', 'bpSetHead', 'bpMarkSent', 'bpMoveDept', 'orImportCat', 'bsMapErp', 'rpSetCfg', 'txAnalyze', 'bsMark', 'bsImport', 'bsSetAcc', 'bsRemoveAcc', 'txConfirm', 'txSetStatus', 'txSetLag', 'txSetDateFirst', 'txOkPeriods', 'txSetActive', 'txSavePreset', 'txRemovePreset', 'txSetPeriod', 'txSetAccs', 'locSetExcl', 'locSetPick', 'ifApplyL16', 'ifClearL16', 'ifUseSched', 'ifSetLt', 'ifCopyLt', 'ifSetRules', 'ifResetRules', 'ifSetCfg', 'ifSetJe', 'ifSetMeta', 'ifSetCfAdj', 'dtxSetCfg', 'dtxSetYear', 'pfSetKind', 'tdApply', 'bpImport', 'bpSave', 'bpRemove', 'bpCopy', 'tdImport', 'tdSet', 'tdClear', 'locMark', 'faConfirmCf', 'setStatusKeys', 'excSave', 'excRemove', 'excApply', 'cxSnap', 'cxDelVer', 'cxSetLimit', 'cxLink', 'slAddMap', 'cxSave', 'cxCell', 'cxRemove', 'cxMove', 'cxRoll', 'cxImport', 'slPayMark', 'slSetWht', 'slSave', 'slRemove', 'slImport', 'slAutoMap', 'slSetMap', 'slSetRate', 'setAmountBasis', 'piImportBanks', 'grAssign', 'grSetStatus', 'grSetSigners', 'apAssign', 'piSave', 'piRemove', 'piImport', 'faAssetImport', 'gsSetRules', 'gsSetAdj', 'khSetPlan01', 'khSetPlan06', 'khSetNbMap', 'oiSetM01', 'oiProcSave', 'lgReport', 'lgSetLine', 'r88SetExempt', 'apSetStatus', 'apSetContract', 'apSetPartner', 'invSetRules', 'invBccsNeg', 'invImport', 'invSetMap', 'r88SetWrong', 'advSetAr', 'advSetBackup', 'llSave', 'llClear', 'llImport', 'advSetRecon', 'advClearRecon', 'staffSetMap', 'staffAutoMatch', 'staffUpsert', 'staffRemove', 'staffImport', 'locSetNorms', 'kqSetAutoRev', 'kqAutoMap', 'kqSetMap', 'kqClearMap', 'kqSetParams', 'kqImportTpl', 'dmDeptUpsert', 'dmDeptRemove', 'dmDeptMapSet', 'dmDeptAutoMap', 'dmCostUpsert', 'dmCostRemove', 'dmImport', 'faSet', 'faRemove', 'faRebind', 'cfAdjSet', 'cfAdjRemove', 'igAdjSet', 'igAdjRemove', 'catUpsert', 'catRemove', 'catImport', 'setB09Info', 'setThresholds', 'setReviewPeriod', 'setReviews', 'setStatusWhere', 'setStatusDoc', 'setMonths', 'setAllMonths', 'bsRcpSet', 'tpSetCfg', 'tpSetCitPat', 'tpSetMatch', 'dcSave', 'bdSetIgn', 'bdClear', 'erSetIgn', 'erClear', 'stSetIgn', 'stClear', 'stSetLink', 'stSetCfg'];

// Thư mục chứa ứng dụng: bản Portable = nơi đặt file .exe; bản cài = thư mục cài; khi phát triển = thư mục mã nguồn
function appDir() {
  if (process.env.PORTABLE_EXECUTABLE_DIR) return process.env.PORTABLE_EXECUTABLE_DIR;
  return app.isPackaged ? path.dirname(process.execPath) : __dirname;
}
function writable(dir) {
  try { fs.mkdirSync(dir, { recursive: true }); const t = path.join(dir, '.write-test'); fs.writeFileSync(t, ''); fs.unlinkSync(t); return true; } catch (e) { return false; }
}
// CSDL nằm trong <thư mục ứng dụng>/AccSoft_Data; nếu không ghi được (vd cài vào Program Files) thì dùng thư mục người dùng
function resolveDbFile() {
  const dataDir = path.join(appDir(), 'AccSoft_Data');
  const legacy = path.join(app.getPath('userData'), 'accsoft.db');
  if (!writable(dataDir)) return { file: legacy, fallback: true };
  const file = path.join(dataDir, 'accsoft.db');
  // Chuyển CSDL cũ (ở %APPDATA%) sang thư mục ứng dụng ở lần chạy đầu – bản cũ được giữ nguyên làm dự phòng
  if (!fs.existsSync(file) && fs.existsSync(legacy)) {
    try {
      const { DatabaseSync } = require('node:sqlite');
      const old = new DatabaseSync(legacy); old.exec('PRAGMA wal_checkpoint(TRUNCATE)'); old.close();
      fs.copyFileSync(legacy, file);
      return { file, migratedFrom: legacy };
    } catch (e) { try { fs.unlinkSync(file); } catch (_) {} return { file: legacy, fallback: true, error: String(e.message || e) }; }
  }
  return { file };
}

let dbInfo = {};
async function init() {
  dbInfo = resolveDbFile();
  dbFile = dbInfo.file;
  log.init(path.join(path.dirname(dbFile), 'logs'));
  log.info(`Khởi động AccSoft ${app.getVersion()}`, { dbFile, appDir: appDir(), platform: process.platform, arch: process.arch, electron: process.versions.electron, packaged: app.isPackaged, ...dbInfo });
  const handle = (ch, fn) => ipcMain.handle(ch, async (...a) => { try { return await fn(...a); } catch (e) { log.error(`Lỗi khi xử lý "${ch}"`, e); throw e; } });
  // Windows: sau alert/confirm cửa sổ mất focus bàn phím (không gõ được tới khi chuyển ứng dụng) → trả lại focus
  ipcMain.handle('win:refocus', e => { const w = BrowserWindow.fromWebContents(e.sender); if (w && !w.isDestroyed()) { w.blur(); w.focus(); w.webContents.focus(); } return true; });
  const r = open(dbFile, { cleanup: true });
  dbHandle = r.db;
  Q = make(r.db);
  startQueryWorker();
  handle('q', (_e, name, ...args) => { if (!READ.includes(name) && !WRITE.includes(name)) throw new Error('Không hỗ trợ: ' + name); return qa(name, ...args); });
  handle('q:epoch', () => qEpoch); // phiên bản dữ liệu: đổi mỗi khi có ghi / import → trang giữ sẵn biết khi nào phải tải lại
  handle('app:info', () => ({ version: app.getVersion(), dbFile, needRecheck: r.needRecheck, appDir: appDir(), ...dbInfo }));
  handle('db:openFolder', () => shell.showItemInFolder(dbFile));
  // mở file vừa xuất (chỉ file báo cáo đang tồn tại – không chạy chương trình)
  const OPENABLE = /\.(xlsx|xlsm|xls|docx|pdf|csv|txt|json|xml|zip)$/i;
  handle('file:open', (_e, f, folder) => { f = String(f || ''); if (!OPENABLE.test(f) || !path.isAbsolute(f) || !fs.existsSync(f)) return false; if (folder) shell.showItemInFolder(f); else shell.openPath(f); return true; });
  handle('import:pick', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Dữ liệu hạch toán', extensions: ['xlsx', 'csv', 'txt'] }] });
    return canceled ? null : importFiles(filePaths);
  });
  handle('import:files', (_e, files) => importFiles(files));
  handle('backup:now', () => exclusive(() => backupNow('thu-cong')));
  handle('backup:list', () => listBackups());
  handle('backup:restore', (_e, file) => restoreBackup(file));
  handle('backup:pick', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { defaultPath: backupDir(), filters: [{ name: 'AccSoft DB', extensions: ['db'] }] }); return canceled ? false : restoreBackup(filePaths[0]); });
  handle('opening:template', () => saveXlsx('AccSoft_MauSoDuDauKy.xlsx', openingTemplate()));
  handle('opening:pick', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file số dư đầu kỳ (theo mẫu)', filters: [{ name: 'Excel', extensions: ['xlsx'] }] });
    if (canceled) return null;
    return exclusive(async () => { await backupNow('truoc-so-du-dau-ky'); const r = await runTask('opening', { file: filePaths[0], name: path.basename(filePaths[0]) }, 'Đang nạp số dư đầu kỳ');
      await runTask('buildAgg', {}, 'Đang cập nhật bảng tổng hợp'); log.info(`Nạp số dư đầu kỳ ${filePaths[0]}: ${r.rows} dòng`); return r; });
  });
  handle('report:pdf', () => riskPdf());
  handle('report:a35RevErp', async (_e, items, o) => { // huỷ trích từ trang 335: mỗi số chứng từ trích gốc = 1 phiếu, số tiền âm, diễn giải thêm Adjust
    const lines = await qa('a35RevLines', items);
    if (!lines.length) throw new Error('Các bút toán đã chọn không còn số trích để huỷ.');
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `${String(o.date || '').slice(0, 7).replace('-', '.')}_Adjust_335_AccSoft.xls`, filters: [{ name: 'Excel 97-2003', extensions: ['xls'] }] });
    if (canceled) return null;
    fs.writeFileSync(filePath, R.XLSX.write(R.reversalErpBook(lines, { ...o, byDoc: true, keepDoc: o.keepDoc !== false, sheet: 'Adjust' }), { type: 'buffer', bookType: 'biff8' }));
    log.info(`Xuất file huỷ trích 335 ${filePath}: ${lines.length} dòng`); shell.showItemInFolder(filePath);
    return { file: filePath, lines: lines.length, docs: new Set(lines.map(r => r.doc)).size, total: lines.reduce((s, r) => s + r.rev, 0) }; });
  handle('report:reversalErp', async (_e, keys, o) => {
    const lines = await qa('reversalLines', keys, o.acc335 || '');
    if (!lines.length) throw new Error('Các khoản đã chọn không còn số trích treo để huỷ.');
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `${o.date.slice(0, 7).replace('-', '.')}_HUY_TRICH_AccSoft.xls`, filters: [{ name: 'Excel 97-2003', extensions: ['xls'] }] });
    if (canceled) return null;
    fs.writeFileSync(filePath, R.XLSX.write(R.reversalErpBook(lines, { ...o, byDoc: true }), { type: 'buffer', bookType: 'biff8' }));
    const chk = filePath.replace(/\.xls$/i, '') + '_DoiChieu.xlsx';
    fs.writeFileSync(chk, xlsxBuffer(R.reversalCheckBook(lines, o), 'AccSoft_DoiChieuHuyTrich.xlsx'));
    log.info(`Xuất file huỷ trích ${filePath}: ${lines.length} dòng`); shell.showItemInFolder(filePath);
    return { file: filePath, check: chk, lines: lines.length, docs: new Set(lines.map(r => r.doc)).size, total: lines.reduce((s, r) => s + r.rev, 0) };
  });
  handle('report:accrueErp', async (_e, items, o) => { // items: [{id, amt, desc}]
    const src = new Map((await qa('accrualLinesByIds', items.map(x => x.id))).map(r => [r.id, r]));
    const lines = items.filter(x => src.has(x.id) && Math.abs(x.amt) > 0.004).map(x => ({ ...src.get(x.id), out: Math.round(x.amt * 100) / 100, outDesc: x.desc, per: x.per, dup: x.dup }));
    if (!lines.length) throw new Error('Chưa có dòng nào có số tiền.');
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `${o.date.slice(0, 7).replace('-', '.')}_TRICH_TRUOC_AccSoft.xls`, filters: [{ name: 'Excel 97-2003', extensions: ['xls'] }] });
    if (canceled) return null;
    fs.writeFileSync(filePath, R.XLSX.write(R.reversalErpBook(lines, o), { type: 'buffer', bookType: 'biff8' }));
    const chk = filePath.replace(/\.xls$/i, '') + '_DoiChieu.xlsx';
    fs.writeFileSync(chk, xlsxBuffer(R.accrueCheckBook(lines, o), 'AccSoft_DoiChieuTrichTruoc.xlsx'));
    log.info(`Xuất file trích trước ${filePath}: ${lines.length} dòng`); shell.showItemInFolder(filePath);
    return { file: filePath, check: chk, lines: lines.length, total: lines.reduce((s, r) => s + r.out, 0) };
  });
  handle('report:fin', async (_e, p) => {
    const [tb, bs, pl, cf, nt, txt] = await Promise.all([qa('finTrial', p.from, p.to, p.level), qa('finBalance', p.from, p.to), qa('finIncome', p.from, p.to, p.cmpFrom, p.cmpTo), qa('finCash', p.from, p.to), qa('finNotes', p.from, p.to), qa('getB09Info')]);
    return saveXlsx(`AccSoft_BCTC_${(p.from || 'dau').replace('-', '')}-${(p.to || 'cuoi').replace('-', '')}.xlsx`, R.finBook(tb, bs, pl, p, cf, nt, txt || p.b09Def));
  });
  handle('report:recv', async (_e, acc, asOf, term) => saveXlsx(`AccSoft_PhaiThu_${acc}_${(asOf || '').replace(/-/g, '')}.xlsx`, R.recvBook(await qa('recvAnalyze', acc, asOf, term))));
  // Danh mục đối tượng: nạp từ Excel (mẫu 2026.10_DANH_MUC_KHACH_HANG_TIMOR: Code_Name, Code, Name, Kind Of Customer, Code_NB, Name_NB)
  // Nạp danh mục phòng ban / khoản mục chi phí (tự tìm dòng tiêu đề có cột "Code")
  handle('kq:template', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file mẫu báo cáo KQKD', filters: [{ name: 'Excel', extensions: ['xlsx', 'xls'] }] });
    if (canceled) return null;
    const lines = require('./engine/kqkd').parseTemplate(R.XLSX, R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer', cellFormula: true }));
    if (!lines.some(l => l.kind === 'leaf')) throw new Error('File không đúng cấu trúc mẫu (cần cột Q là công thức quý: SUM(E:G))');
    return { ...(await qa('kqImportTpl', lines)), file: path.basename(filePaths[0]) };
  });
  handle('dm:import', async (_e, kind, mode) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: kind === 'dept' ? 'Chọn file danh mục phòng ban' : 'Chọn file danh mục khoản mục chi phí', filters: [{ name: 'Excel', extensions: ['xlsx', 'xls', 'csv'] }] });
    if (canceled) return null;
    const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), aoa = R.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    const h = aoa.findIndex(r => r.some(c => /^(code|mã)$/i.test(String(c).trim()))); if (h < 0) throw new Error('Không thấy cột "Code" trong file');
    const head = aoa[h].map(c => String(c).trim()), rows = aoa.slice(h + 1).map(r => Object.fromEntries(head.map((k, i) => [k, r[i]])));
    return { ...(await qa('dmImport', kind, rows, mode)), file: path.basename(filePaths[0]) };
  });
  handle('cat:import', async (_e, mode) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file danh mục đối tượng', filters: [{ name: 'Excel', extensions: ['xlsx', 'xls', 'csv'] }] });
    if (canceled) return null;
    const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), rows = R.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null });
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
    const pick = (r, ...names) => { for (const k of Object.keys(r)) if (names.includes(norm(k))) return r[k] == null ? null : String(r[k]).trim(); return null; };
    const out = rows.map(r => { const code = pick(r, 'code', 'ma', 'madoituong'), name = pick(r, 'name', 'ten', 'tendoituong');
      return { code_name: pick(r, 'codename', 'matendoituong', 'matenten', 'doituong') || (code && name ? code + '_' + name : null), code, name,
        kind: pick(r, 'kindofcustomer', 'kind', 'nhom', 'loai', 'loaidoituong', 'nhomdoituong'), nb_code: pick(r, 'codenb', 'manoibo'), nb_name: pick(r, 'namenb', 'tennoibo', 'congtynoibo'), note: pick(r, 'note', 'ghichu') }; })
      .filter(r => r.code_name);
    if (!out.length) throw new Error('Không thấy cột "Code_Name" (hoặc Code + Name) trong file.');
    const r = await qa('catImport', out, mode === 'replace' ? 'replace' : 'merge'); log.info(`Nạp danh mục đối tượng ${filePaths[0]}: ${r.n} dòng (${mode})`); return { ...r, file: path.basename(filePaths[0]) };
  });
  // Xuất Excel nhiều sheet từ dữ liệu giao diện đã tính: sheets = [[tên sheet, [ {cột: giá trị} ]]]
  handle('ifrs:export', async (_e, y) => { const r = await qa('ifBuild', y), X = require('./engine/ifrsx'); try { r.risk = await qa('ifRiskNotes', y); } catch { }
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `Financial_Statement_IFRS_${y}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled || !filePath) return null;
    fs.writeFileSync(filePath, X.build(X.sheetsOf(r))); shell.showItemInFolder(filePath); return filePath; });
  handle('xlsx:sheets', (_e, name, sheets) => saveXlsx(name, R.book(sheets)));
  handle('report:accrual', async (_e, from, to, acc) => saveXlsx(`AccSoft_TrichTruoc_HuyTrich_${acc || '335'}_${new Date().toISOString().slice(0, 10)}.xlsx`, R.accrualBook({ ...(await qa('deepReversal', from, to, acc || '')), L: await qa('deepLines335', from, to, acc || '') })));
  handle('enrich:pick', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file ERP chỉ gồm các dòng TK 151–158', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Dữ liệu hạch toán', extensions: ['xlsx', 'csv', 'txt'] }] });
    return canceled ? null : enrichFiles(filePaths);
  });
  const TASK_LABEL = { buildAgg: 'Đang tổng hợp sổ số dư theo tháng', deleteMonth: 'Đang xoá tháng', deleteImport: 'Đang xoá lần nạp', clear: 'Đang xoá dữ liệu', recheck: 'Đang phân tích lại toàn bộ dữ liệu', analyze: 'Đang phân tích dữ liệu' };
  handle('task', (_e, task, args) => exclusive(async () => {
    if (['deleteMonth', 'deleteImport', 'clear'].includes(task)) await backupNow('truoc-' + task); // tự sao lưu trước thao tác xoá
    const r = await runTask(task, args, TASK_LABEL[task]);
    if (task === 'analyze' || task === 'recheck') log.info(`Phân tích dữ liệu ${JSON.stringify(args)}: ${r.rows} dòng, ${r.months} tháng, ${Math.round(r.secs)} giây`);
    return r;
  }));
  // Xuất Excel (dữ liệu lấy qua worker truy vấn)
  handle('export:errors', async (_e, f, sort) => {
    const rows = (await qa('errors', f, sort, 0, 2e6)).rows;
    const by = {}; for (const e of rows) { const k = e.user + '|' + e.k; by[k] = (by[k] || 0) + 1; }
    const byUser = Object.entries(by).map(([k, n]) => { const [u, c] = k.split('|'); return { 'Người nhập': u, 'Mã lỗi': c, 'Số lượng': n }; });
    return saveXlsx('AccSoft_LoiNhapLieu.xlsx', R.errorsBook(rows, byUser));
  });
  handle('export:analysis', (_e, title, rows) => saveXlsx(`AccSoft_${title}.xlsx`, R.book([[title.slice(0, 31), rows]])));
  handle('export:inventory', async (_e, asOf, by, level, acc, bp) => saveXlsx(`AccSoft_TuoiHangTonKho${bp ? '_' + String(bp).replace(/[^\w-]+/g, '_').slice(0, 40) : ''}.xlsx`, R.inventoryBook((await qa('inventory', asOf, by, level)).items.filter(o => (!acc || o.acc === acc) && (!bp || o.bp === bp)), by)));
  handle('export:aging', async (_e, asOf, term, level, grp, acc, dim, bp) => saveXlsx(`AccSoft_TuoiNo${dim === 'contract' ? '_HopDong' : dim === 'adv' ? '_TamUng' : dim === 'tcost' ? '_KhoanMuc' : ''}.xlsx`,
    R.agingBook((await qa('aging', asOf, term, level, dim)).items.filter(o => (!grp || o.grp === grp) && (!acc || o.acc === acc) && (!bp || o.bp === bp)), dim)));
  handle('export:report', async (_e, minSev, group, month) => saveXlsx(`AccSoft_BaoCaoKiemTra${month ? '_' + month : ''}.xlsx`, R.reportBook(await qa('report', { month }),
    (await qa('errors', { month, statusIn: ['fixed', 'ignore'] }, { k: 'user', d: 1 }, 0, 2e6)).rows, (await qa('errors', { minSev, group, month, statusIn: ['open', 'doing'] }, { k: 'user', d: 1 }, 0, 2e6)).rows)));
  handle('export:employee', async (_e, user, minSev, group, month) => saveXlsx(`AccSoft_CanKhacPhuc_${R.shortName(user)}${month ? '_' + month : ''}.xlsx`, R.book([['Can khac phuc', (await qa('employeeErrors', user, minSev, 100000, group, month)).map(R.errRow)]])));
  // Email
  handle('mail:preview', async (_e, user, o) => { const rows = await qa('employeeErrors', user, o.minSev, 100000, o.group, o.month || ''); return { subject: R.mailSubject(user), html: R.mailHtml(user, rows, o), count: rows.length }; });
  handle('ui:lang', (_e, l) => I18.setLang(l));
  handle('smtp:get', () => mailer.getConfig(Q));
  handle('smtp:set', (_e, cfg) => mailer.setConfig(Q, cfg));
  handle('smtp:verify', () => mailer.verify(Q).then(() => ({ ok: true }), e => ({ ok: false, error: String(e.message || e) })));
  handle('mail:send', async (_e, list, o) => {
    const msgs = [];
    for (const { user, to } of list) msgs.push(await (async () => {
      const rows = await qa('employeeErrors', user, o.minSev, 100000, o.group, o.month || '');
      return { user, rows, to, subject: R.mailSubject(user) + (o.test ? ' (THỬ)' : ''), html: R.mailHtml(user, rows, o),
        attachment: { name: `AccSoft_CanKhacPhuc_${R.shortName(user)}.xlsx`, base64: xlsxBuffer(R.book([['Can khac phuc', rows.map(R.errRow)]]), `AccSoft_CanKhacPhuc_${R.shortName(user)}.xlsx`).toString('base64') },
        employee: user, count: rows.length };
    })());
    const res = await mailer.sendAll(Q, msgs);
    if (!o.test && o.mark) {
      const ok = new Set(res.filter(r => r.ok).map(r => r.to));
      await qa('setReviews', msgs.filter(m => ok.has(m.to)).flatMap(m => m.rows.filter(e => e.status === 'open')
        .map(e => ({ key: e.key, rule: e.k, doc: e.doc, status: 'doing', note: e.note || '', snapshot: JSON.stringify({ m: e.ym, amt: e.amt, desc: String(e.desc || '').slice(0, 200) }) }))));
    }
    return res;
  });
  // gửi thư đã soạn sẵn ở giao diện (nhắc Expense Report…): [{to, cc, subject, html}]
  handle('mail:sendRaw', async (_e, msgs) => mailer.sendAll(Q, (msgs || []).filter(m => m && /@/.test(m.to || '')).map(m => ({ to: m.to, cc: m.cc, subject: String(m.subject || ''), html: String(m.html || ''), employee: m.employee || m.to, count: m.count || 0 }))));
  handle('util:emailOf', async (_e, u) => R.emailOf(u) || (await qa('staffEmailOf', u)) || '');
  handle('staff:import', async (_e, mode) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file danh sách nhân viên (LIST NAME ALL STAFF)', filters: [{ name: 'Excel', extensions: ['xlsx', 'xls', 'csv'] }] });
    if (canceled) return null;
    const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer', cellDates: true }), aoa = R.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    return { ...(await qa('staffImport', aoa, mode)), file: path.basename(filePaths[0]) };
  });
  handle('ue:prices', async (_e, mode) => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file bảng giá gói cước trả trước (PRODUCT_CODE, PRICE)', filters: [{ name: 'Excel / CSV', extensions: ['csv', 'xlsx', 'xls'] }] });
    if (canceled) return null; const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), aoa = R.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    return { ...(await qa('ueImportPrices', aoa, mode || 'merge')), file: path.basename(filePaths[0]) }; });
  // Tồn kênh tài khoản gốc: nạp file mẫu (sheet có "Target" / "How to calculate"), xuất Excel theo bố cục mẫu
  handle('tk:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file tồn kênh tài khoản gốc (mẫu có cột Target / How to calculate)', properties: ['openFile'], filters: [{ name: 'Excel', extensions: ['xls', 'xlsx'] }] });
    if (canceled) return null; const f = filePaths[0], wb = R.XLSX.read(fs.readFileSync(f), { type: 'buffer' }); let last;
    for (const n of wb.SheetNames) { const aoa = R.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true }); if (!aoa.slice(0, 15).some(r => (r || []).some(c => /how\s*to\s*calculate/i.test(String(c))))) continue; try { return await qa('tkImport', aoa, path.basename(f)); } catch (e) { last = e; } }
    throw last || new Error('Không thấy sheet mẫu tồn kênh tài khoản gốc (dòng tiêu đề "Target" / "How to calculate")'); });
  handle('tk:export', async (_e, o) => { const r = await qa('tkReport', o || {}); if (!r.months.length) throw new Error('Chưa có dữ liệu');
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `${r.year}_Ton_kenh_tai_khoan_goc_AccSoft.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] });
    if (canceled || !filePath) return null; const X = R.XLSX, PC = new Set(r.pct), M = r.months;
    const aoa = [[], ['', 'Target', '', 'How to calculate', ...M.map(m => `${m.ym.slice(5)}/${m.ym.slice(0, 4)}`)]];
    for (const row of r.rows) aoa.push([row[1], row[2], row[3], r.how[row[0]] || '', ...M.map(m => { const v = m.v[row[0]] || 0; return PC.has(row[0]) ? v : Math.round(v * 100) / 100; })]);
    aoa.push([], ['', 'Bút toán hạch toán']);
    for (const [t, k] of [['Dư đầu kỳ của 3387.02', 'open'], ['Nợ 3387.01 / Có 3387.02', 'topup'], ['Nợ 3387.02', 'use'], ['Có TK 3387.03', 'other'], ['Có TK 511', 'rev'], ['Dư cuối kỳ của 3387.02', 'close']]) aoa.push(['', '', '', t, ...M.map(m => Math.round((m.je[k] || 0) * 100) / 100)]);
    const ws = X.utils.aoa_to_sheet(aoa); ws['!cols'] = [{ wch: 6 }, { wch: 70 }, { wch: 6 }, { wch: 30 }, ...M.map(() => ({ wch: 16 }))];
    r.rows.forEach((row, i) => { if (PC.has(row[0])) M.forEach((m, j) => { const c = ws[X.utils.encode_cell({ r: 2 + i, c: 4 + j })]; if (c) c.z = '0.00%'; }); else M.forEach((m, j) => { const c = ws[X.utils.encode_cell({ r: 2 + i, c: 4 + j })]; if (c) c.z = '#,##0.00'; }); });
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'taikhoangoc'); fs.writeFileSync(filePath, X.write(wb, { type: 'buffer', bookType: 'xlsx' })); shell.showItemInFolder(filePath); return { file: filePath }; });
  // Doanh thu chưa thực hiện – tồn kit & tồn gói cước: nạp cả workbook (mọi sheet), xuất báo cáo Kit + TON KENH GOI (có công thức như mẫu)
  // kê khai thuế & phí hàng tháng (mẫu Tax_Fee_Monthly): nạp file mẫu (DM + bố cục REVENUE), BCCS, PAY, ERP_O – chọn nhiều file
  handle('tf:import', async (_e) => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file mẫu Tax_Fee_Monthly / doanh thu BCCS / payment theo hoá đơn / ERP_O', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Excel', extensions: ['xlsm', 'xlsx', 'xls'] }] });
    if (canceled) return null; const out = [], TF = require('./engine/taxfee');
    for (const f of filePaths) { const wb = R.XLSX.read(fs.readFileSync(f), { type: 'buffer', cellFormula: true }), sheets = {};
      for (const n of wb.SheetNames) sheets[n] = R.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true });
      const rv = wb.SheetNames.find(n => /^revenue$/i.test(n)); let lay = null; if (rv) { try { lay = TF.parseLayout(wb.Sheets[rv], R.XLSX); } catch (e) { lay = null; } }
      out.push(await qa('tfImport', sheets, path.basename(f), lay)); }
    return out; });
  handle('tf:export', async (_e, o) => { const r = await qa('tfReport', o || {}); if (!r.ym || !r.A) throw new Error('Chưa có dữ liệu');
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `${r.ym.replace('-', '.')}_Tax_Fee_Monthly_AccSoft.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] });
    if (canceled || !filePath) return null; const X = R.XLSX, wb = X.utils.book_new(), r2 = v => v == null ? '' : Math.round(v * 100) / 100;
    const M = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'][+r.ym.slice(5) - 1] + ' ' + r.ym.slice(0, 4), pc = v => (v * 100).toFixed(2).replace(/\.?0+$/, '') + '%';
    const A = [['', `CALCULATION OF TAXES AND FEES – ${M}`], [], ['No', 'Code', 'Category', 'Amount', 'ERP_O', 'Difference']];
    const sec = t => A.push([t]), tot = (t, v) => A.push(['', '', t, r2(v)]);
    sec(r.labels.a || 'A/ Service Tax'); r.A.forEach((l, i) => A.push([i + 1, '', l.name, r2(l.v)])); tot('Total revenue service', r.aTot); tot(`Service Tax ${pc(r.rates.st)}`, r.st); A.push([]);
    sec(r.labels.b || 'B/ Telecomunication Fee'); r.B.forEach((l, i) => A.push([i + 1, l.code, l.name, r2(l.v), r2(l.erp), r2(l.diff)])); tot('Total revenue service', r.bTot); tot(`Telecomunication Tax ${pc(r.rates.tf)}`, r.tf); A.push([]);
    sec(r.labels.c || 'C/ Income Tax'); r.C.forEach(l => A.push([l.code, l.code, l.name, r2(l.v), r2(l.erp), r2(l.diff)])); tot('Total Service tax revenue', r.cTot); A.push(['', '', 'ERP_O TOTAL REVENUE', '', r2(r.checks.erpTot), r.checks.erpTot == null ? '' : r2(r.cTot - r.checks.erpTot)]);
    tot('Service tax', r.st); tot('Total revenue', r.cNet); tot(`Profit Tax ${pc(r.rates.pt)}`, r.pt); A.push([]);
    sec(r.labels.d || 'D/ Management fee'); tot('Total Revenue', r.dBase); tot('Electric Voucher', r.elec); tot('Total revenue', r.dNet); tot(`Management fee ${pc(r.rates.mf)}`, r.mf); tot(`WHT (${pc(r.rates.wht)})`, r.wht); A.push([]); tot('Total Tax and Fee', r.total);
    const ws = X.utils.aoa_to_sheet(A); ws['!cols'] = [{ wch: 7 }, { wch: 8 }, { wch: 58 }, { wch: 16 }, { wch: 16 }, { wch: 14 }]; X.utils.book_append_sheet(wb, ws, 'REVENUE');
    const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+r.ym.slice(5) - 1] + ' - ' + r.ym.slice(0, 4), J = r.je || {};
    const JE = [['Khoản', 'Diễn giải', 'Nợ', 'Có', 'Khoản mục', 'Sales Region', 'Đối tượng', 'Số tiền']];
    for (const [k, t, v] of [['st', 'Thuế dịch vụ', r.st], ['pt', 'Thuế lợi tức', r.pt], ['mf', 'Phí quản lý', r.mf], ['wht', 'WHT phí quản lý', r.wht]]) if (J[k]) JE.push([t, String(J[k].desc || '').replace(/[A-Z][a-z]{2}\s*-\s*\d{4}/, mo), J[k].dr, J[k].cr, J[k].tc, J[k].sr, J[k].bp, r2(v)]);
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(JE), 'JE');
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Mã', 'Loại doanh thu', 'Số tiền', 'Ghi chú', 'Loại khỏi phí quản lý', 'Cộng thẻ cào thuế DV'], ...r.man.map(x => [x.code, x.name, x.amt, x.note, x.ex ? 'x' : '', x.card ? 'x' : ''])]), 'MANUAL');
    const C = r.checks; X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Kiểm tra', 'Số A', 'Số B', 'Chênh lệch'], ['BCCS Total − Amount1 đã gắn nhóm', r2(C.dtTotal), r2(C.dtMapped), r2((C.dtTotal || 0) - C.dtMapped)], ['PAY tổng − đã gắn Sales Region', r2(C.payGrand), r2(C.payMapped), r2((C.payGrand || 0) - C.payMapped)], ['PAY tổng − dòng trả sau phần C', r2(C.payGrand), r2(C.payLines), r2((C.payGrand || 0) - C.payLines)], ['ERP_O TOTAL REVENUE − dòng ERP khớp phần C', r2(C.erpTot), r2(C.cErp), r2((C.erpTot || 0) - C.cErp)], [],
      ['Mã hàng BCCS chưa có trong DM'], ['Loại dịch vụ', 'Mã hàng', 'Tên', 'Số tiền'], ...r.unD.map(u => [u.svc, u.code, u.name, r2(u.k)]), [], ['Dịch vụ PAY chưa có trong DM'], ...r.unP.map(u => [u.svc, '', '', r2(u.k)])]), 'CHECK');
    fs.writeFileSync(filePath, X.write(wb, { type: 'buffer', bookType: 'xlsx' })); shell.showItemInFolder(filePath); return filePath; });
  handle('ks:import', async (_e, asOf) => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file tồn kit / tồn gói cước / tồn thẻ cào', properties: ['openFile'], filters: [{ name: 'Excel', extensions: ['xls', 'xlsx'] }] });
    if (canceled) return null; const f = filePaths[0], wb = R.XLSX.read(fs.readFileSync(f), { type: 'buffer' }), sheets = {};
    for (const n of wb.SheetNames) sheets[n] = R.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true });
    return qa('ksImport', sheets, path.basename(f), asOf || ''); });
  handle('ks:export', async (_e, o) => { const r = await qa('ksReport', o || {}); if (!r.ym) throw new Error('Chưa có dữ liệu');
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `${r.asOf.slice(0, 7).replace('-', '.')}_Doanh_thu_chua_thuc_hien_AccSoft.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] });
    if (canceled || !filePath) return null; const X = R.XLSX, wb = X.utils.book_new(), dmy = r.asOf.split('-').reverse().join('/');
    const put = (ws, a, v, f, z) => { ws[a] = f ? { t: 'n', f, v } : typeof v === 'number' ? { t: 'n', v } : { t: 's', v: String(v ?? '') }; if (z) ws[a].z = z; };
    // sheet Kit
    { const ws = {}, n = r.kit.length, last = 12 + n; put(ws, 'A8', 'REPORT OF KITS NOT ACTIVE'); put(ws, 'A9', `Time: 24:00 - ${dmy}`);
      ['No', 'Type of Kit', 'Quantity', 'Balance at Basic account when active', 'Total', 'Notes'].forEach((h, i) => put(ws, X.utils.encode_cell({ r: 10, c: i }), h));
      put(ws, 'B12', 'Total'); put(ws, 'C12', r.kitTot.q, `SUM(C13:C${last})`, '#,##0'); put(ws, 'E12', r.kitTot.amt, `SUM(E13:E${last})`, '#,##0.00');
      r.kit.forEach((x, i) => { const R0 = 13 + i; put(ws, 'A' + R0, i + 1); put(ws, 'B' + R0, x.t); put(ws, 'C' + R0, x.q, null, '#,##0'); put(ws, 'D' + R0, x.pr); put(ws, 'E' + R0, x.amt, `C${R0}*D${R0}`, '#,##0.00'); if (x.def) put(ws, 'F' + R0, 'Chưa có đơn giá – mặc định'); });
      ws['!ref'] = `A1:F${last}`; ws['!cols'] = [{ wch: 5 }, { wch: 22 }, { wch: 12 }, { wch: 18 }, { wch: 14 }, { wch: 26 }]; X.utils.book_append_sheet(wb, ws, 'Kit'); }
    // sheet TON KENH GOI
    { const ws = {}, n = r.pkg.length, last = 13 + n; put(ws, 'A9', 'REPORT PAYMENT IN ADVANCE _ DATA PACKAGE'); put(ws, 'A10', `Time: 24:00 - ${dmy}${r.minDays ? ` (loại gói dưới ${r.minDays} ngày)` : ''}`);
      ['No', 'Data Packet', 'Registration Date', 'Expired date', 'Volume', 'Price', 'Number of Days of Use', 'Number of Days of Use in Next month', 'Amount of payment in advance', 'Used balance', "Register's Amount ", 'Notes'].forEach((h, i) => put(ws, X.utils.encode_cell({ r: 11, c: i }), h));
      put(ws, 'B13', 'Total'); [['E', 'q'], ['F', 'F'], ['G', 'G'], ['H', 'H'], ['I', 'I'], ['J', 'J'], ['K', 'K']].forEach(([c, k]) => put(ws, c + '13', r.pkgTot[k], `SUM(${c}14:${c}${last})`, '#,##0.00'));
      r.pkg.forEach((x, i) => { const R0 = 14 + i; put(ws, 'A' + R0, i + 1); put(ws, 'B' + R0, x.p); put(ws, 'C' + R0, x.regT || x.reg); put(ws, 'D' + R0, x.expT || x.exp); put(ws, 'E' + R0, x.q); put(ws, 'F' + R0, x.pr); put(ws, 'G' + R0, x.G); put(ws, 'H' + R0, x.H);
        put(ws, 'I' + R0, x.I, x.G ? `H${R0}*(F${R0}/G${R0})*E${R0}` : null, '#,##0.00'); put(ws, 'J' + R0, x.J, `K${R0}-I${R0}`, '#,##0.00'); put(ws, 'K' + R0, x.K, `E${R0}*F${R0}`, '#,##0.00'); if (x.note) put(ws, 'L' + R0, x.note); });
      ws['!ref'] = `A1:L${last}`; ws['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 20 }, { wch: 20 }, { wch: 9 }, { wch: 8 }, { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }]; X.utils.book_append_sheet(wb, ws, 'TON KENH GOI'); }
    // sheet Thẻ cào (nếu có)
    if (r.card) { const C = r.card, ws = {}, nd = C.den.length, L = c => X.utils.encode_col(c), n = C.rows.length, r0 = 5, rl = r0 + n - 1, rt = rl + 1, cT = 1 + nd, cW = cT + 1, cD = cT + 2, cV = cT + 3, cN = cT + 4;
      put(ws, 'A1', `BÁO CÁO THẺ CÀO ACTIVE – SỐ DƯ ĐẾN ${dmy}`); put(ws, 'A2', 'Đơn vị: thẻ, USD');
      ['Năm kích hoạt', ...C.den, 'Tổng thẻ', 'Tỷ trọng', 'Chiết khấu %', 'Giá trị ($)', 'Giá trị Sau chiết khấu($)'].forEach((h, i) => put(ws, L(i) + '4', h));
      C.rows.forEach((x, i) => { const R0 = r0 + i; put(ws, 'A' + R0, +x.y || x.y); x.c.forEach((v, j) => put(ws, L(1 + j) + R0, v, null, '#,##0'));
        put(ws, L(cT) + R0, x.q, `SUM(B${R0}:${L(nd)}${R0})`, '#,##0'); put(ws, L(cW) + R0, x.w, `IF($${L(cT)}$${rt}>0,${L(cT)}${R0}/$${L(cT)}$${rt},0)`, '0.00%'); put(ws, L(cD) + R0, x.d, null, '0.00%');
        put(ws, L(cV) + R0, x.val, `SUMPRODUCT(B${R0}:${L(nd)}${R0},$B$4:$${L(nd)}$4)`, '#,##0'); put(ws, L(cN) + R0, x.net, `${L(cV)}${R0}-${L(cV)}${R0}*${L(cD)}${R0}`, '#,##0.00'); });
      put(ws, 'A' + rt, 'Tổng thẻ'); for (let j = 0; j <= nd; j++) put(ws, L(1 + j) + rt, j < nd ? C.byDen[j].q : C.q, `SUM(${L(1 + j)}${r0}:${L(1 + j)}${rl})`, '#,##0');
      put(ws, L(cV) + rt, C.val, `SUM(${L(cV)}${r0}:${L(cV)}${rl})`, '#,##0'); put(ws, L(cN) + rt, C.net, `SUM(${L(cN)}${r0}:${L(cN)}${rl})`, '#,##0.00');
      put(ws, 'A' + (rt + 1), 'Giá trị ($)'); C.byDen.forEach((b, j) => put(ws, L(1 + j) + (rt + 1), b.val, `${L(1 + j)}${rt}*${L(1 + j)}$4`, '#,##0'));
      ws['!ref'] = `A1:${L(cN)}${rt + 1}`; ws['!cols'] = [{ wch: 14 }, ...C.den.map(() => ({ wch: 11 })), { wch: 12 }, { wch: 9 }, { wch: 11 }, { wch: 13 }, { wch: 16 }]; X.utils.book_append_sheet(wb, ws, 'The cao'); }
    fs.writeFileSync(filePath, X.write(wb, { type: 'buffer', bookType: 'xlsx' })); shell.showItemInFolder(filePath); return { file: filePath, total: r.total }; });
  handle('st:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file danh mục tờ trình (Statement)', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Excel / CSV', extensions: ['xls', 'xlsx', 'csv'] }] });
    if (canceled) return null; const res = [], batch = new Date().toISOString().slice(0, 19).replace('T', ' '); // cùng một lần nạp nhiều file
    for (const f of filePaths) { const wb = R.XLSX.read(fs.readFileSync(f), { type: 'buffer' }), aoa = R.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false }); res.push(await qa('stImport', aoa, path.basename(f), batch)); }
    return res; });
  handle('er:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file Expense Report / Expense Report Payment (chọn được nhiều file)', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Excel / CSV', extensions: ['xls', 'xlsx', 'csv'] }] });
    if (canceled) return null; const res = [], batch = new Date().toISOString().slice(0, 19).replace('T', ' '); // cùng một lần nạp nhiều file
    for (const f of filePaths) { const wb = R.XLSX.read(fs.readFileSync(f), { type: 'buffer' }), aoa = R.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false }); res.push(await qa('erImport', aoa, path.basename(f), batch)); }
    return res; });
  handle('bd:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file chứng từ chuyển tiền (Document No, Transfer Status, Post Status, Document Status…)', filters: [{ name: 'Excel / CSV', extensions: ['xls', 'xlsx', 'csv'] }] });
    if (canceled) return null; const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer', cellDates: true }), aoa = R.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true });
    return await qa('bdImport', aoa, path.basename(filePaths[0])); });
  handle('ue:export', async (_e, asOf, gran) => saveXlsx(`AccSoft_DoanhThuChuaThucHien_${String(asOf || '').replace('-', '')}${gran === 'q' ? '_Quy' : gran === 'y' ? '_Nam' : ''}.xlsx`, R.book(await qa('ueBook', asOf, gran))));
  // force ('skip' | 'replace') kèm again=true: dùng lại file vừa chọn bị dừng vì trùng, không phải chọn lại
  let INVF = null;
  handle('inv:import', async (_e, mode, force, again) => {
    if (!(again && INVF)) {
      const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file danh mục khách hàng + doanh thu theo hóa đơn (BCCS / phát hành / thu cước)', filters: [{ name: 'Excel', extensions: ['xlsx', 'xls'] }] });
      if (canceled) return null;
      const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer', cellDates: true }), sheets = {};
      for (const n of wb.SheetNames) sheets[n] = R.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' });
      INVF = { sheets, file: path.basename(filePaths[0]) };
    }
    const r = await qa('invImport', INVF.sheets, mode, force || false, INVF.file), file = INVF.file;
    if (!r.blocked) INVF = null;
    return { ...r, file };
  });
  handle('ll:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file thông tin chủ nhà trạm (số tài khoản, ngân hàng…)', filters: [{ name: 'Excel', extensions: ['xlsx', 'xls', 'csv'] }] });
    if (canceled) return null;
    const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer', cellDates: true }), aoa = R.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    return { ...(await qa('llImport', aoa)), file: path.basename(filePaths[0]) };
  });
  // ---- Đối chiếu công nợ tạm ứng: biên bản (Excel) & gửi email cho từng nhân viên ----
  const advSheets = (d, co, sg) => { const nm = d.staff ? d.staff.name : (d.partners[0] || d.key), f2 = v => Math.round((+v || 0) * 100) / 100;
    const head = [['BIÊN BẢN ĐỐI CHIẾU CÔNG NỢ TẠM ỨNG'], [co || ''], [], ['Nhân viên', nm], ['Mã nhân viên', d.staff ? d.staff.code : ''], ['Phòng ban / Đơn vị', d.staff ? [d.staff.dept, d.staff.unit].filter(Boolean).join(' / ') : ''], ['Mã đối tượng công nợ', d.partners.join('; ')],
      ['Kỳ đối chiếu', `${d.from} → ${d.asOf}`], [], ['Số dư đầu kỳ', f2(d.open)], ['Tạm ứng trong kỳ', f2(d.dr)], ['Hoàn ứng / quyết toán trong kỳ', f2(d.cr)], ['Số dư cuối kỳ (nhân viên còn phải hoàn / quyết toán)', f2(d.close)], [],
      ['Xác nhận của nhân viên:  ☐ Đồng ý số dư trên      ☐ Không đồng ý – số dư theo nhân viên: ................................'], ['Ghi chú: ...........................................................................................'], [],
      ['NGƯỜI TẠM ỨNG', '', 'KẾ TOÁN', '', 'GIÁM ĐỐC TÀI CHÍNH (CFO)'], ['(Ký, ghi rõ họ tên)', '', '(Ký, ghi rõ họ tên)', '', '(Ký, ghi rõ họ tên)'], [], [], [], [nm, '', (sg && sg.acc) || '', '', (sg && sg.cfo) || '']];
    const kind = (sg && sg.kind) || 'sum', AR = advArRows(d, kind), arRows = [];
    for (const a of AR) { arRows.push({ 'Đề nghị tạm ứng': a.ar, 'Ngày': a.d, 'Số chứng từ': '', 'Nội dung': a.ds, 'Số tạm ứng': f2(a.dr), 'Đã hoàn / quyết toán': f2(a.cr), 'Còn phải hoàn': f2(a.left) });
      if (kind === 'detail') for (const x of a.L) arRows.push({ 'Đề nghị tạm ứng': '', 'Ngày': x.d, 'Số chứng từ': x.doc, 'Nội dung': x.ds, 'Số tạm ứng': x.dr ? f2(x.dr) : '', 'Đã hoàn / quyết toán': x.cr ? f2(x.cr) : '', 'Còn phải hoàn': '' }); }
    arRows.push({ 'Đề nghị tạm ứng': 'Tổng cộng', 'Số tạm ứng': f2(AR.reduce((s, a) => s + a.dr, 0)), 'Đã hoàn / quyết toán': f2(AR.reduce((s, a) => s + a.cr, 0)), 'Còn phải hoàn': f2(AR.reduce((s, a) => s + a.left, 0)) });
    return { name: nm, sheets: [['Bien ban doi chieu', head], [kind === 'detail' ? 'Chi tiet theo de nghi TU' : 'Tong hop theo de nghi TU', arRows],
      ['So chi tiet', d.book.map(x => ({ 'Ngày': x.d, 'Số chứng từ': x.doc, 'TK': x.acc, 'TK đối ứng': x.oacc, 'Đề nghị tạm ứng': x.ar || '', 'Nội dung': x.ds, 'Tạm ứng (Nợ)': f2(x.dr), 'Hoàn ứng (Có)': f2(x.cr), 'Số dư': f2(x.bal) }))]] };
  };
  // Biên bản đối chiếu tạm ứng dạng PDF (A4) – 3 chữ ký: người tạm ứng, kế toán, CFO
  // Bảng theo đề nghị tạm ứng: 'sum' = tổng hợp, chỉ đề nghị còn số dư; 'detail' = mọi đề nghị (cả số dư 0) kèm từng bút toán
  const advArRows = (d, kind) => { const A = (d.ars || []).map(a => { const L = (d.arLines || []).filter(x => x.ar === a.ar), first = L.find(x => x.dr > 0) || L[0] || {};
      return { ar: a.ar, d: a.first, ds: first.ds || '', dr: a.dr, cr: a.cr, left: a.left || 0, L }; });
    return (kind === 'detail' ? A : A.filter(a => Math.abs(a.left) > 0.005)).sort((a, b) => String(a.d).localeCompare(String(b.d))); };
  // Email đối chiếu tạm ứng: bố cục bảng + style inline (Outlook / Gmail bỏ qua CSS class), logo kích thước cố định, ngôn ngữ theo giao diện
  function advMailHtml(d, kind, intro, en) {
    const e = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), r2 = v => Math.round((+v || 0) * 100) / 100;
    const f = v => r2(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), dmy = t => t ? String(t).slice(0, 10).split('-').reverse().join('/') : '';
    const L = en ? { op: 'Opening balance', adv: 'Advances in period', st: 'Settled in period', cl: 'Balance as of', h: kind === 'detail' ? 'Details by advance request (including fully settled)' : 'Outstanding advance requests', ar: 'Advance request', dt: 'Date', ds: 'Description', a: 'Advanced', s: 'Settled', l: 'Outstanding', tot: 'Total', none: 'No outstanding advance request.', att: 'The reconciliation statement (Excel and PDF) is attached. Please reply to confirm whether you <b>agree</b> or <b>disagree</b> with the balance (stating your balance if different).', ft: 'This email was sent automatically by the Finance Department – Telemor.' }
      : { op: 'Số dư đầu kỳ', adv: 'Tạm ứng trong kỳ', st: 'Hoàn ứng / quyết toán trong kỳ', cl: 'Số dư tại ngày', h: kind === 'detail' ? 'Chi tiết theo đề nghị tạm ứng (gồm đề nghị đã hoàn hết)' : 'Các đề nghị tạm ứng còn số dư', ar: 'Đề nghị tạm ứng', dt: 'Ngày', ds: 'Nội dung', a: 'Số tạm ứng', s: 'Đã hoàn', l: 'Còn phải hoàn', tot: 'Tổng cộng', none: 'Không còn đề nghị tạm ứng nào có số dư.', att: 'Biên bản đối chiếu (Excel và PDF) đính kèm thư này. Đề nghị anh/chị phản hồi xác nhận <b>đồng ý</b> hoặc <b>không đồng ý</b> (kèm số dư theo anh/chị nếu khác).', ft: 'Thư gửi tự động từ Phòng Tài chính – Telemor.' };
    const OR = '#FA4700', td = 'padding:8px 10px;border-bottom:1px solid #EAECF0;font-size:13px;color:#101828;vertical-align:top', th = 'padding:8px 10px;background:#FEF0EB;color:#B93815;font-size:12px;font-weight:600;text-align:left;border-bottom:2px solid ' + OR, n = ';text-align:right;white-space:nowrap';
    const R = advArRows(d, kind).map(a => ({ ...a, dr: r2(a.dr), cr: r2(a.cr), left: r2(a.left) })), T = k => R.reduce((x, a) => x + a[k], 0);
    const sumRow = (k, v, b) => `<tr><td style="${td}${b ? ';font-weight:700' : ''}">${k}</td><td style="${td}${n}${b ? ';font-weight:700;color:' + OR : ''}">${f(v)}</td></tr>`;
    const rows = R.map(a => `<tr><td style="${td};font-weight:600;white-space:nowrap">${e(a.ar)}</td><td style="${td};white-space:nowrap">${dmy(a.d)}</td><td style="${td};color:#475467">${e(String(a.ds).slice(0, 110))}</td><td style="${td}${n}">${f(a.dr)}</td><td style="${td}${n}">${f(a.cr)}</td><td style="${td}${n};font-weight:600">${f(a.left)}</td></tr>` +
      (kind === 'detail' ? a.L.map(x => `<tr><td style="${td};padding-left:22px;color:#667085;font-size:12px">↳ ${e(x.doc)}</td><td style="${td};color:#667085;font-size:12px">${dmy(x.d)}</td><td style="${td};color:#667085;font-size:12px">${e(String(x.ds || '').slice(0, 110))}</td><td style="${td}${n};color:#667085;font-size:12px">${x.dr ? f(x.dr) : ''}</td><td style="${td}${n};color:#667085;font-size:12px">${x.cr ? f(x.cr) : ''}</td><td style="${td}"></td></tr>`).join('') : '')).join('');
    return `<div style="background:#F2F4F7;padding:24px 0;font-family:Segoe UI,Arial,sans-serif"><table role="presentation" width="760" align="center" cellpadding="0" cellspacing="0" style="width:760px;max-width:100%;background:#fff;border-radius:8px;border-collapse:separate;overflow:hidden">
<tr><td style="padding:18px 28px;border-bottom:3px solid ${OR}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:16px;font-weight:700;color:#101828">${en ? 'Advance balance confirmation' : 'Đối chiếu công nợ tạm ứng'}<div style="font-size:12px;font-weight:400;color:#667085">${en ? 'As of' : 'Đến ngày'} ${dmy(d.asOf)}</div></td><td align="right"><img src="cid:telemorlogo" width="120" height="39" alt="Telemor" style="display:block;width:120px;height:39px;border:0"></td></tr></table></td></tr>
<tr><td style="padding:22px 28px 6px;font-size:14px;line-height:1.6;color:#101828">${e(intro).replace(/\n/g, '<br>')}</td></tr>
<tr><td style="padding:10px 28px"><table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:420px;max-width:100%;border:1px solid #EAECF0">${sumRow(`${L.op} (${dmy(d.from)})`, d.open)}${sumRow(L.adv, d.dr)}${sumRow(L.st, d.cr)}${sumRow(`${L.cl} ${dmy(d.asOf)}`, d.close, 1)}</table></td></tr>
<tr><td style="padding:14px 28px 4px;font-size:14px;font-weight:700;color:#101828">${L.h}</td></tr>
<tr><td style="padding:4px 28px 10px">${R.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #EAECF0"><tr><th style="${th}">${L.ar}</th><th style="${th}">${L.dt}</th><th style="${th}">${L.ds}</th><th style="${th};text-align:right">${L.a}</th><th style="${th};text-align:right">${L.s}</th><th style="${th};text-align:right">${L.l}</th></tr>${rows}<tr><td colspan="3" style="${td};font-weight:700;background:#F9FAFB">${L.tot}</td><td style="${td}${n};font-weight:700;background:#F9FAFB">${f(T('dr'))}</td><td style="${td}${n};font-weight:700;background:#F9FAFB">${f(T('cr'))}</td><td style="${td}${n};font-weight:700;background:#F9FAFB;color:${OR}">${f(T('left'))}</td></tr></table>` : `<i style="font-size:13px;color:#667085">${L.none}</i>`}</td></tr>
<tr><td style="padding:10px 28px 22px;font-size:13px;line-height:1.6;color:#344054">${L.att}</td></tr>
<tr><td style="padding:12px 28px;background:#F9FAFB;font-size:11px;color:#98A2B3;border-top:1px solid #EAECF0">${L.ft}</td></tr></table></div>`;
  }
  function arTable(d, kind, e, f, dmy) {
    const R = advArRows(d, kind); if (!R.length) return '<p><i>Không còn đề nghị tạm ứng nào có số dư.</i></p>';
    const T = k => R.reduce((s, a) => s + a[k], 0);
    return `<div style="margin-top:10px"><b>${kind === 'detail' ? 'Chi tiết theo đề nghị tạm ứng (gồm đề nghị đã hoàn ứng hết)' : 'Tổng hợp theo đề nghị tạm ứng còn số dư'}</b></div><table><tr><th>Đề nghị tạm ứng</th><th>Ngày</th><th>Nội dung</th><th class=n>Số tạm ứng</th><th class=n>Đã hoàn / quyết toán</th><th class=n>Còn phải hoàn</th></tr>
      ${R.map(a => `<tr><td><b>${e(a.ar)}</b></td><td>${dmy(a.d)}</td><td>${e(String(a.ds).slice(0, 90))}</td><td class=n>${f(a.dr)}</td><td class=n>${f(a.cr)}</td><td class=n><b>${f(a.left)}</b></td></tr>` +
        (kind === 'detail' ? a.L.map(x => `<tr style="color:#444"><td style="padding-left:18px">↳ ${e(x.doc)}</td><td>${dmy(x.d)}</td><td>${e(String(x.ds || '').slice(0, 90))}</td><td class=n>${x.dr ? f(x.dr) : ''}</td><td class=n>${x.cr ? f(x.cr) : ''}</td><td></td></tr>`).join('') : '')).join('')}
      <tr><td colspan=3><b>Tổng cộng</b></td><td class=n><b>${f(T('dr'))}</b></td><td class=n><b>${f(T('cr'))}</b></td><td class=n><b>${f(T('left'))}</b></td></tr></table>`;
  }
  async function advPdf(d, co, sg = {}) {
    const e = t => String(t ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]), f = v => (+v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), dmy = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
    const nm = d.staff ? d.staff.name : (d.partners[0] || d.key), st = d.staff || {};
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Biên bản đối chiếu công nợ tạm ứng – ${e(String(nm).replace(/^VTL_[A-Z]+_?\d+_/, ''))}</title><style>body{font-family:'Times New Roman',serif;font-size:13px;margin:28px 34px;color:#111}h1{text-align:center;font-size:18px;margin:14px 0 2px}.c{text-align:center}.m{color:#444}
      table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #888;padding:3px 5px;vertical-align:top;font-size:11.5px}th{background:#f2f2f2}.n{text-align:right;white-space:nowrap}.nb td{border:none;padding:2px 4px}
      .sig{display:flex;justify-content:space-between;margin-top:26px;text-align:center;page-break-inside:avoid}.sig>div{width:32%}.sig b{display:block}.sig i{display:block;font-size:12px;color:#444}.sig .nm{margin-top:70px;font-weight:bold}</style></head><body>
      <div><b>${e(co || '')}</b><br><span class=m>Phòng Tài chính – Kế toán</span></div>
      <h1>BIÊN BẢN ĐỐI CHIẾU CÔNG NỢ TẠM ỨNG</h1><div class="c m">${sg.kind === 'detail' ? '(Chi tiết)' : '(Tổng hợp)'}</div><div class="c m">Kỳ đối chiếu: ${dmy(d.from)} – ${dmy(d.asOf)}</div>
      <table class=nb style="margin-top:14px"><tr><td style="width:190px">Người tạm ứng:</td><td><b>${e(nm)}</b></td></tr><tr><td>Mã nhân viên:</td><td>${e(st.code || '')}</td></tr>
        <tr><td>Phòng ban / Đơn vị:</td><td>${e([st.dept, st.unit].filter(Boolean).join(' / '))}</td></tr><tr><td>Mã đối tượng công nợ:</td><td>${e(d.partners.join('; '))}</td></tr></table>
      <table><tr><th>Chỉ tiêu</th><th class=n style="width:150px">Số tiền</th></tr><tr><td>Số dư đầu kỳ (${dmy(d.from)})</td><td class=n>${f(d.open)}</td></tr><tr><td>Tạm ứng trong kỳ</td><td class=n>${f(d.dr)}</td></tr>
        <tr><td>Hoàn ứng / quyết toán trong kỳ</td><td class=n>${f(d.cr)}</td></tr><tr><td><b>Số dư cuối kỳ tại ${dmy(d.asOf)} (còn phải hoàn / quyết toán)</b></td><td class=n><b>${f(d.close)}</b></td></tr></table>
      ${arTable(d, sg.kind, e, f, dmy)}
      <p style="margin-top:12px">Xác nhận của người tạm ứng: &nbsp; ☐ Đồng ý số dư trên &nbsp;&nbsp; ☐ Không đồng ý – số dư theo người tạm ứng: ..............................</p>
      <p>Ghi chú / giải trình: .............................................................................................................................</p>
      <p class=m style="font-size:12px">Đề nghị người tạm ứng kiểm tra, ký xác nhận và gửi lại Phòng Tài chính trong vòng 07 ngày. Quá thời hạn trên không có phản hồi, số dư được coi là đã xác nhận.</p>
      <div class=sig><div><b>NGƯỜI TẠM ỨNG</b><i>(Ký, ghi rõ họ tên)</i><div class=nm>${e(String(nm).replace(/^VTL_[A-Z]+_?\d+_/, ''))}</div></div><div><b>KẾ TOÁN</b><i>(Ký, ghi rõ họ tên)</i><div class=nm>${e(sg.acc || '')}</div></div><div><b>GIÁM ĐỐC TÀI CHÍNH (CFO)</b><i>(Ký, ghi rõ họ tên)</i><div class=nm>${e(sg.cfo || '')}</div></div></div></body></html>`;
    const w = new BrowserWindow({ show: false, width: 900, height: 1300, webPreferences: { sandbox: true } });
    try { await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(BRAND.pdfHtml(BRAND.html(I18.html(html))))); return await w.webContents.printToPDF(BRAND.pdfOpts(I18.lang() === 'en')); } finally { w.destroy(); }
  }
  const aoaBook = sheets => { const wb = R.XLSX.utils.book_new(); for (const [n, rows] of sheets) { const ws = Array.isArray(rows[0]) || !rows.length ? R.XLSX.utils.aoa_to_sheet(rows.length ? rows : [['(không có)']]) : R.XLSX.utils.json_to_sheet(rows); R.XLSX.utils.book_append_sheet(wb, ws, n.slice(0, 31)); } return wb; };
  // Đối chiếu công nợ 331 theo hợp đồng: xuất Excel (tổng hợp + chi tiết) và/hoặc Word (xác nhận số dư) – nhiều đối tượng → chọn thư mục
  handle('xls:color', async (_e, name, sheet, aoa, opt) => { const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: name, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, require('./engine/xlscolor').build(sheet, aoa, opt)); shell.showItemInFolder(filePath); return filePath; });
  // Báo cáo "Đầu tư ra nước ngoài": xuất 6 biểu mẫu; nạp danh sách quy trình (mẫu 06) từ file Excel biểu mẫu
  // Kế hoạch năm: xuất PL01 + PL06; nạp số KH từ file mẫu (PL01: cột D–O KH năm, AL–AW KH năm sau, BI ghi chú; PL06: 4 khối KH quý từ cột P)
  // Đọc file Excel gán mã tài sản: tìm dòng tiêu đề có cột "Số chứng từ" / Document No và "Mã tài sản" / Asset
  handle('fa:assetRead', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const ExcelJS = require('exceljs'), wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(filePaths[0]);
    const txt = v => { if (v == null) return ''; if (v instanceof Date) return v.toISOString().slice(0, 10); if (typeof v === 'object') return v.result != null ? txt(v.result) : v.richText ? v.richText.map(t => t.text).join('') : v.text || ''; return String(v).trim(); };
    const K = [['doc', /^(số chứng từ|chứng từ|document no|documentno|doc)$/], ['line', /^(line|line no|dòng)$/], ['date', /^(ngày|ngày hạch toán|date|account date)$/], ['acc', /^(tk|tài khoản|account)$/], ['amt', /^(số tiền|amount|accounted amount)$/], ['asset', /^(mã tài sản|tài sản|asset|asset code|asset name)$/], ['note', /^(ghi chú|note)$/]];
    for (const ws of wb.worksheets) { let hr = 0, map = {};
      for (let r = 1; r <= Math.min(ws.rowCount, 20) && !hr; r++) { const m = {}; ws.getRow(r).eachCell((c, i) => { const h = txt(c.value).toLowerCase().replace(/\s+/g, ' '); for (const [k, rx] of K) if (rx.test(h) && !(k in m)) m[k] = i; }); if (m.doc && m.asset) { hr = r; map = m; } }
      if (!hr) continue; const rows = [];
      for (let r = hr + 1; r <= ws.rowCount; r++) { const R = ws.getRow(r), o = {}; for (const [k, i] of Object.entries(map)) o[k] = txt(R.getCell(i).value); if (o.doc && o.asset) rows.push(o); }
      return { file: path.basename(filePaths[0]), sheet: ws.name, rows };
    }
    return { file: path.basename(filePaths[0]), rows: [], err: 'Không tìm thấy dòng tiêu đề có cột "Số chứng từ" và "Mã tài sản"' };
  });
  handle('gs:export', async (_e, R) => {
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `AccSoft_GiamSatTaiChinh_${R.from}_${R.to}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, await require('./engine/gstcx').build(R)); shell.showItemInFolder(filePath); return filePath;
  });
  handle('kh:export', async (_e, P1, P6, o) => {
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `AccSoft_KeHoachNam_${(P1 || P6).Y}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, await require('./engine/khnamx').build(P1, P6, o || {})); shell.showItemInFolder(filePath); return filePath;
  });
  handle('kh:template', async (_e, P1) => {
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `AccSoft_MauNhapKeHoach_${P1.Y + 1}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, await require('./engine/khtpl').build(P1)); shell.showItemInFolder(filePath); return filePath;
  });
  handle('kh:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const ExcelJS = require('exceljs'), wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(filePaths[0]);
    const val = v => { if (v == null) return null; if (typeof v === 'object') { if (v.result !== undefined) return val(v.result); if (v.richText) return v.richText.map(t => t.text).join(''); if (v.error) return null; return null; } return v; };
    const num = v => { v = val(v); return typeof v === 'number' && isFinite(v) ? v : null; };
    const out = { file: path.basename(filePaths[0]), pl01: [], pl06: [], simple: require('./engine/khtpl').parse(wb, val, num) };
    const s1 = wb.worksheets.find(w => /^PL01/i.test(w.name)), s6 = wb.worksheets.find(w => /^PL06/i.test(w.name));
    if (s1) for (let r = 10; r <= s1.rowCount; r++) { const R = s1.getRow(r), lb = String(val(R.getCell(2).value) || '').trim(); if (!lb) continue;
      out.pl01.push({ code: String(val(R.getCell(1).value) || '').trim(), label: lb, kh: Array.from({ length: 12 }, (_, i) => num(R.getCell(4 + i).value)), kh1: Array.from({ length: 12 }, (_, i) => num(R.getCell(38 + i).value)), note: String(val(R.getCell(61).value) || '').trim() }); }
    const POS = { E: 0, F: 1, G: 2, H: 3, I: 4, K: 6, L: 7, N: 9, O: 10 };
    if (s6) for (let r = 9; r <= s6.rowCount; r++) { const R = s6.getRow(r), code = String(val(R.getCell(2).value) || '').trim(); if (!code) continue; const q = {};
      [16, 27, 38, 49].forEach((c0, i) => { const o = {}; for (const [k, p] of Object.entries(POS)) { const v = num(R.getCell(c0 + p).value); if (v) o[k] = v; } if (Object.keys(o).length) q['Q' + (i + 1)] = o; });
      out.pl06.push({ code, q }); }
    return out;
  });
  handle('oi:export', async (_e, R, o) => {
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `AccSoft_DauTuNuocNgoai_${R.from}_${R.to}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, await require('./engine/oinvx').build(R, o || {})); shell.showItemInFolder(filePath); return filePath;
  });
  // Xuất báo cáo Word "Phụ lục 01 – Báo cáo tình hình tài chính dự án ĐTRNN" theo mẫu dựng sẵn (vendor/oinv_pl01.docx) cho kỳ đang lập
  handle('oi:word', async (_e, R) => {
    const D = require('./engine/oinvdoc'), K = D.periodLbl(R.from, R.to);
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `BC_tinh_hinh_tai_chinh_DTRNN_${K.S.replace(/[^\w]+/g, '_')}.docx`, filters: [{ name: 'Word', extensions: ['docx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, D.build(fs.readFileSync(path.join(__dirname, 'vendor', 'oinv_pl01.docx')), R)); shell.showItemInFolder(filePath); return { file: filePath };
  });
  handle('cx:import', async (_e, year, mode) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file kế hoạch đầu tư (mẫu DAUTU)', filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm', 'xls'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), aoa = R.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true });
    return { ...(await qa('cxImport', aoa, year, mode)), file: path.basename(filePaths[0]) };
  });
  handle('oi:import06', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const ExcelJS = require('exceljs'), wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(filePaths[0]);
    const txt = v => { if (v == null) return ''; if (v instanceof Date) return v.toISOString().slice(0, 10); if (typeof v === 'object') return v.result != null ? txt(v.result) : v.richText ? v.richText.map(t => t.text).join('') : v.text || ''; return String(v).trim(); };
    const K = { 'loại vb': 'type', scope: 'scope', 'ký hiệu văn bản': 'code', 'tên văn bản': 'name', 'đơn vị ban hành': 'issuer', 'ngày ban hành': 'issued', 'ngày có hiệu lực': 'eff', 'ngày hết hiệu lực': 'exp', 'cần ban hành lại': 'reissue', 'ghi chú': 'note' };
    for (const ws of wb.worksheets) {
      let hr = 0, map = {};
      for (let r = 1; r <= Math.min(ws.rowCount, 30) && !hr; r++) { const m = {}; ws.getRow(r).eachCell((c, i) => { const k = K[txt(c.value).toLowerCase().replace(/\s+/g, ' ')]; if (k) m[i] = k; }); if (Object.values(m).includes('name')) { hr = r; map = m; } }
      if (!hr) continue;
      const rows = [];
      for (let r = hr + 1; r <= ws.rowCount; r++) { const o = {}; for (const [i, k] of Object.entries(map)) o[k] = txt(ws.getRow(r).getCell(+i).value); for (const k of ['issued', 'eff', 'exp']) { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(o[k] || ''); if (m) o[k] = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; } if (o.name || o.code) rows.push(o); }
      return { file: path.basename(filePaths[0]), sheet: ws.name, rows };
    }
    return { file: path.basename(filePaths[0]), rows: [], err: 'Không tìm thấy sheet có cột "Tên văn bản"' };
  });
  // ---- Đối chiếu 331: dữ liệu một đối tác, biên bản PDF, email; danh mục thông tin đối tác ----
  const apData = async (bp, o) => { const rep = await qa('apReport', o), row = rep.rows.find(r => r.bp === bp); if (!row) return null; const d = await qa('apDetail', bp, { ...o, all: true });
    return { ...d, acc: rep.acc, open: row.open, cr: row.cr, dr: row.dr, close: row.close, pay: row.pay, adv: row.adv, contracts: row.contracts }; };
  function apPdfHtml(d, bank) {
    const X = require('./engine/ap331x'), P = X.pname(d.bp, d.info), e = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const r2 = v => Math.round((+v || 0) * 100) / 100, f = v => r2(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), dmy = t => t ? String(t).slice(0, 10).split('-').reverse().join('/') : '';
    const C = d.contracts.filter(c => Math.abs(c.open) > 0.004 || Math.abs(c.cr) > 0.004 || Math.abs(c.dr) > 0.004 || Math.abs(c.close) > 0.004), inf = d.info || {}, T = k => C.reduce((q, c) => q + r2(c[k]), 0);
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:11px;color:#101828;margin:0}h1{font-size:16px;text-align:center;margin:6px 0 2px}.sub{text-align:center;color:#475467;margin-bottom:12px}
      table{border-collapse:collapse;width:100%;margin-top:8px}th{background:#FEF0EB;color:#B93815;border:1px solid #D0D5DD;padding:5px;font-size:10px}td{border:1px solid #D0D5DD;padding:4px 5px;vertical-align:top}.n{text-align:right;white-space:nowrap}.t td{font-weight:700;background:#F9FAFB}
      .info td{border:0;padding:2px 4px}.sig{display:flex;justify-content:space-between;margin-top:22px}.sig>div{width:46%;text-align:center}.sig i{color:#667085;display:block}.sig .sp{height:70px}.note{color:#475467;margin-top:10px}</style></head><body>
      <h1>CONFIRMATION OF CLOSING BALANCE</h1><div class=sub>As of ${dmy(d.to)} · Period ${dmy(d.from)} – ${dmy(d.to)} · Currency: USD</div>
      <table class=info><tr><td style="width:50%;vertical-align:top"><b>VIETTEL TIMOR UNIPESSOAL, LDA (Telemor)</b><br>Timor Plaza, CBD 10, 3rd floor, Comoro, Dom Aleixo, Dili, Timor-Leste</td>
        <td style="vertical-align:top"><b>${e(P)}</b>${inf.tin ? '<br>TIN: ' + e(inf.tin) : ''}${inf.address ? '<br>' + e(inf.address) : ''}<br><span style="color:#667085">Partner code: ${e(d.bp)}</span>${bank ? `<br>Bank account: ${e(bank.acc_no)} – ${e(bank.bank)}${bank.acc_name ? ' (' + e(bank.acc_name) + ')' : ''}` : ''}</td></tr></table>
      <table><thead><tr><th>No</th><th>Contract</th><th>Type</th><th>Opening balance</th><th>Invoiced / payable</th><th>Paid / advanced</th><th>Closing balance</th><th>Partner's balance</th><th>Difference / reason</th></tr></thead><tbody>
      ${C.map((c, i) => `<tr><td class=n>${i + 1}</td><td>${e(c.c || '(no contract)')}</td><td>${c.close < -0.004 ? 'Advance' : 'Payable'}</td><td class=n>${f(c.open)}</td><td class=n>${f(c.cr)}</td><td class=n>${f(c.dr)}</td><td class=n><b>${f(c.close)}</b></td><td></td><td></td></tr>`).join('')}
      <tr class=t><td colspan=3>Total</td><td class=n>${f(T('open'))}</td><td class=n>${f(T('cr'))}</td><td class=n>${f(T('dr'))}</td><td class=n>${f(T('close'))}</td><td></td><td></td></tr></tbody></table>
      <p class=note>Of which: amount payable by Telemor <b>${f(d.pay)}</b> · advance (prepayment) to partner <b>${f(d.adv)}</b> · net balance <b>${f(d.close)}</b> (positive = Telemor owes the partner).</p>
      <p class=note>Please check the balances above against your records. If they agree, sign and return this confirmation; if not, fill in your balance and the reason for the difference in the last two columns.</p>
      <div class=sig><div><b>CONFIRMED BY TELEMOR</b><i>Date: ……/……/………</i><div class=sp></div>Chief Accountant<br><i>(Signature, full name, stamp)</i></div><div><b>CONFIRMED BY ${e(P.toUpperCase())}</b><i>Date: ……/……/………</i><div class=sp></div>Authorised representative<br><i>(Signature, full name, stamp)</i></div></div></body></html>`;
  }
  async function apPdf(d) { const pi = await qa('piDetail', d.bp), bank = (pi.banks || [])[0], html = apPdfHtml(d, bank);
    const w = new BrowserWindow({ show: false, width: 1100, height: 1400, webPreferences: { sandbox: true } });
    try { await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(BRAND.pdfHtml(BRAND.html(html)))); return await w.webContents.printToPDF(BRAND.pdfOpts(true, { landscape: true })); } finally { w.destroy(); } }
  const apBase = (bp, d, o) => `DoiChieu331_${String(require('./engine/ap331x').pname(bp, d.info)).replace(/[^\w\-]+/g, '_').replace(/_+/g, '_').slice(0, 50)}_${String(o.to || '').replace(/-/g, '')}`;
  handle('ap:pdfPreview', async (_e, bp, o) => { const d = await apData(bp, o); if (!d) throw new Error(I18.lang() === 'en' ? 'No reconciliation data for this partner in the period' : 'Không có số liệu đối chiếu cho đối tượng này trong kỳ');
    const fp = path.join(os.tmpdir(), `${apBase(bp, d, o)}_${Date.now()}.pdf`); fs.writeFileSync(fp, await apPdf(d));
    const er = await shell.openPath(fp); if (er) throw new Error((I18.lang() === 'en' ? 'Cannot open PDF: ' : 'Không mở được PDF: ') + er); setTimeout(() => { try { fs.unlinkSync(fp); } catch { } }, 30 * 60e3).unref?.(); return fp; });
  handle('ap:pdf', async (_e, bp, o) => { const d = await apData(bp, o); if (!d) throw new Error(I18.lang() === 'en' ? 'No data' : 'Không có số liệu');
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: apBase(bp, d, o) + '.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, await apPdf(d)); shell.openPath(filePath); return filePath; });
  // Gửi email đối chiếu cho MỘT đối tác (giao diện gọi lần lượt từng đối tác): To = liên hệ vai trò To, CC = liên hệ CC + CC nhập + CC mặc định SMTP
  handle('ap:mail', async (_e, bp, o) => {
    const cfg = mailer.getConfig(Q); if (!cfg.host) throw new Error(I18.lang() === 'en' ? 'SMTP mail server is not configured. Go to Report → SMTP mail server to set it up.' : 'Chưa cấu hình máy chủ gửi mail (SMTP). Vào mục Báo cáo → Máy chủ gửi mail (SMTP) để thiết lập.');
    const rc = await qa('piRecipients', bp); if (!rc.to.length) return { ok: false, skip: true, error: I18.lang() === 'en' ? 'The partner has no contact email' : 'Đối tác chưa có email người liên hệ' };
    const d = await apData(bp, o); if (!d) return { ok: false, skip: true, error: I18.lang() === 'en' ? 'No data in this period' : 'Không có số liệu trong kỳ' };
    const X = require('./engine/ap331x'), P = X.pname(bp, d.info), r2 = v => Math.round((+v || 0) * 100) / 100, f = v => r2(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), dmy = t => String(t).slice(0, 10).split('-').reverse().join('/');
    const e = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const fill = t => String(t || '').replace(/\{partner\}/g, P).replace(/\{contact\}/g, rc.names[0] || 'Sir/Madam').replace(/\{asOf\}/g, dmy(d.to)).replace(/\{balance\}/g, f(d.close)).replace(/\{payable\}/g, f(d.pay)).replace(/\{advance\}/g, f(d.adv));
    const toL = rc.to.map(x => x.toLowerCase()), cc = [...new Set([...rc.cc, ...String(o.cc || '').split(/[;,]/), ...String(o.defCc ? cfg.cc || '' : '').split(/[;,]/)].map(x => x.trim()).filter(x => /@/.test(x) && !toL.includes(x.toLowerCase())))];
    const OR = '#FA4700', td = 'padding:7px 9px;border-bottom:1px solid #EAECF0;font-size:13px', th = 'padding:7px 9px;background:#FEF0EB;color:#B93815;font-size:12px;text-align:left;border-bottom:2px solid ' + OR, n = ';text-align:right;white-space:nowrap';
    const C = d.contracts.filter(c => Math.abs(c.close) > 0.004);
    const html = `<div style="background:#F2F4F7;padding:24px 0;font-family:Segoe UI,Arial,sans-serif"><table role="presentation" width="760" align="center" cellpadding="0" cellspacing="0" style="width:760px;max-width:100%;background:#fff;border-radius:8px">
<tr><td style="padding:18px 28px;border-bottom:3px solid ${OR}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:16px;font-weight:700;color:#101828">Confirmation of closing balance<div style="font-size:12px;font-weight:400;color:#667085">${e(P)} · as of ${dmy(d.to)}</div></td><td align="right"><img src="cid:telemorlogo" width="120" height="39" alt="Telemor" style="display:block;width:120px;height:39px;border:0"></td></tr></table></td></tr>
<tr><td style="padding:22px 28px 8px;font-size:14px;line-height:1.6;color:#101828">${e(fill(o.body)).replace(/\n/g, '<br>')}</td></tr>
<tr><td style="padding:8px 28px">${C.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #EAECF0"><tr><th style="${th}">Contract</th><th style="${th}">Type</th><th style="${th};text-align:right">Closing balance (USD)</th></tr>
${C.map(c => `<tr><td style="${td}">${e(c.c || '(no contract)')}</td><td style="${td}">${c.close < 0 ? 'Advance (prepayment)' : 'Payable'}</td><td style="${td}${n};font-weight:600">${f(Math.abs(c.close))}</td></tr>`).join('')}
<tr><td colspan="2" style="${td};font-weight:700;background:#F9FAFB">Net balance (payable − advance)</td><td style="${td}${n};font-weight:700;background:#F9FAFB;color:${OR}">${f(d.close)}</td></tr></table>` : '<i>No outstanding balance.</i>'}</td></tr>
<tr><td style="padding:10px 28px 22px;font-size:13px;line-height:1.6;color:#344054">The confirmation (PDF, Excel${o.docx ? ', Word' : ''}) is attached. Please sign and return it, or reply with your balance and the reason for any difference.</td></tr>
<tr><td style="padding:12px 28px;background:#F9FAFB;font-size:11px;color:#98A2B3;border-top:1px solid #EAECF0">Finance Department – Telemor (Viettel Timor Unipessoal, Lda)</td></tr></table></div>`;
    const base = apBase(bp, d, o), att = [{ name: base + '.pdf', base64: Buffer.from(await apPdf(d)).toString('base64') }, { name: base + '.xlsx', base64: Buffer.from(X.buildXlsx(d)).toString('base64') }];
    if (o.docx) { const vd = p => path.join(__dirname, 'vendor', p); att.push({ name: base + '.docx', base64: Buffer.from(X.buildDocx(d, fs.readFileSync(vd('c331_confirm.docx')), JSON.parse(fs.readFileSync(vd('c331_tpl.json'), 'utf8')))).toString('base64') }); }
    const res = await mailer.sendAll(Q, [{ to: rc.to.join(', '), cc: cc.length ? cc.join(', ') : undefined, subject: fill(o.subject), html, employee: bp, count: C.length, attachments: att }]);
    return { ...res[0], to: rc.to.join('; '), cc: cc.join('; ') };
  });
  // Giao việc đối chiếu 331 cho nhân viên: một thư cho nhân viên, kèm danh sách đối tác (liên hệ, số dư theo kỳ đã chọn) và biên bản từng đối tác (Word / Excel / PDF)
  handle('ap:assignMail', async (_e, bps, o) => {
    const cfg = mailer.getConfig(Q); if (!cfg.host) throw new Error(I18.lang() === 'en' ? 'SMTP mail server is not configured. Go to Report → SMTP mail server to set it up.' : 'Chưa cấu hình máy chủ gửi mail (SMTP). Vào mục Báo cáo → Máy chủ gửi mail (SMTP) để thiết lập.');
    const EN = I18.lang() === 'en', T = (vi, en) => EN ? en : vi, emails = [...new Set(String(o.email || '').split(/[;,\s]+/).filter(x => /@/.test(x)))];
    if (!emails.length) throw new Error(T('Nhân viên chưa có email', 'The staff member has no email address'));
    const X = require('./engine/ap331x'), vd = p => path.join(__dirname, 'vendor', p), kinds = o.kinds || ['docx', 'xlsx', 'pdf'];
    const r2 = v => Math.round((+v || 0) * 100) / 100, f = v => r2(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), dmy = t => t ? String(t).slice(0, 10).split('-').reverse().join('/') : '';
    const e = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const att = [], R = [];
    for (const bp of bps) { const d = await apData(bp, o); if (!d) continue; const base = apBase(bp, d, o), rc = await qa('piRecipients', bp), pi = await qa('piDetail', bp);
      if (kinds.includes('docx')) att.push({ name: base + '.docx', base64: Buffer.from(X.buildDocx(d, fs.readFileSync(vd('c331_confirm.docx')), JSON.parse(fs.readFileSync(vd('c331_tpl.json'), 'utf8')))).toString('base64') });
      if (kinds.includes('xlsx')) att.push({ name: base + '.xlsx', base64: Buffer.from(X.buildXlsx(d)).toString('base64') });
      if (kinds.includes('pdf')) att.push({ name: base + '.pdf', base64: Buffer.from(await apPdf(d)).toString('base64') });
      R.push({ bp, name: X.pname(bp, d.info), d, rc, contacts: pi.contacts.filter(c => c.email || c.phone) }); }
    if (!R.length) throw new Error(T('Các đối tác đã chọn không có số liệu trong kỳ', 'The selected partners have no data in this period'));
    const OR = '#FA4700', td = 'padding:7px 9px;border-bottom:1px solid #EAECF0;font-size:13px;vertical-align:top', th = 'padding:7px 9px;background:#FEF0EB;color:#B93815;font-size:12px;text-align:left;border-bottom:2px solid ' + OR, n = ';text-align:right;white-space:nowrap';
    const html = `<div style="background:#F2F4F7;padding:24px 0;font-family:Segoe UI,Arial,sans-serif"><table role="presentation" width="820" align="center" cellpadding="0" cellspacing="0" style="width:820px;max-width:100%;background:#fff;border-radius:8px">
<tr><td style="padding:18px 28px;border-bottom:3px solid ${OR}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:16px;font-weight:700;color:#101828">${T('Giao việc đối chiếu công nợ', 'Balance confirmation assignment')} ${e(o.acc || '331')}<div style="font-size:12px;font-weight:400;color:#667085">${T('Kỳ', 'Period')} ${dmy(o.from)} – ${dmy(o.to)} · ${R.length} ${T('đối tác', 'partners')}${o.due ? ' · ' + T('hạn hoàn thành', 'due') + ' <b style="color:' + OR + '">' + dmy(o.due) + '</b>' : ''}</div></td><td align="right"><img src="cid:telemorlogo" width="120" height="39" alt="Telemor" style="display:block;width:120px;height:39px;border:0"></td></tr></table></td></tr>
<tr><td style="padding:20px 28px 6px;font-size:14px;line-height:1.6;color:#101828">${e(String(o.body || '').replace(/\{name\}/g, o.name || '').replace(/\{n\}/g, R.length).replace(/\{from\}/g, dmy(o.from)).replace(/\{to\}/g, dmy(o.to)).replace(/\{due\}/g, dmy(o.due))).replace(/\n/g, '<br>')}</td></tr>
<tr><td style="padding:8px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #EAECF0"><tr><th style="${th}">#</th><th style="${th}">${T('Đối tác', 'Partner')}</th><th style="${th}">${T('Người liên hệ', 'Contacts')}</th><th style="${th};text-align:right">${T('Đầu kỳ', 'Opening')}</th><th style="${th};text-align:right">${T('PS Có', 'Credit')}</th><th style="${th};text-align:right">${T('PS Nợ', 'Debit')}</th><th style="${th};text-align:right">${T('Cuối kỳ', 'Closing')}</th></tr>
${R.map((x, i) => `<tr><td style="${td}">${i + 1}</td><td style="${td}"><b>${e(x.name)}</b><div style="font-size:11px;color:#667085">${e(x.bp)} · ${x.d.contracts.filter(c => Math.abs(c.close) > 0.004).length} ${T('hợp đồng còn dư', 'open contracts')}</div></td><td style="${td};font-size:12px">${x.contacts.length ? x.contacts.map(c => `${e(c.name || '')}${c.position ? ' (' + e(c.position) + ')' : ''}${c.role === 'to' ? ' <b>[To]</b>' : c.role === 'cc' ? ' [CC]' : ''}<br><span style="color:#155EEF">${e(c.email || '')}</span>${c.phone ? ' · ' + e(c.phone) : ''}`).join('<div style="height:4px"></div>') : '<span style="color:#D92D20">' + T('chưa có thông tin liên hệ – cần bổ sung', 'no contact details – please update') + '</span>'}</td><td style="${td}${n}">${f(x.d.open)}</td><td style="${td}${n}">${f(x.d.cr)}</td><td style="${td}${n}">${f(x.d.dr)}</td><td style="${td}${n};font-weight:700">${f(x.d.close)}</td></tr>`).join('')}
<tr><td colspan="3" style="${td};font-weight:700;background:#F9FAFB">${T('Tổng cộng', 'Total')}</td>${['open', 'cr', 'dr', 'close'].map(k => `<td style="${td}${n};font-weight:700;background:#F9FAFB${k === 'close' ? ';color:' + OR : ''}">${f(R.reduce((q, x) => q + r2(x.d[k]), 0))}</td>`).join('')}</tr></table></td></tr>
<tr><td style="padding:10px 28px 20px;font-size:13px;line-height:1.6;color:#344054">${T('Đính kèm biên bản đối chiếu từng đối tác', 'Attached: confirmation for each partner')} (${kinds.map(k => ({ docx: 'Word', xlsx: 'Excel', pdf: 'PDF' })[k]).join(', ')}) – ${T('số liệu phát sinh theo kỳ', 'figures for the period')} ${dmy(o.from)} – ${dmy(o.to)}. ${T('Sau khi gửi đối tác và nhận phản hồi, cập nhật trạng thái <b>Đã khớp / Chưa khớp</b> trên AccSoft.', 'After sending to the partners and receiving their replies, update the status <b>Matched / Not matched</b> in AccSoft.')}</td></tr>
<tr><td style="padding:12px 28px;background:#F9FAFB;font-size:11px;color:#98A2B3;border-top:1px solid #EAECF0">${T('Phòng Tài chính – Telemor · gửi từ AccSoft', 'Finance Department – Telemor · sent from AccSoft')}</td></tr></table></div>`;
    const cc = [...new Set([...String(o.cc || '').split(/[;,]/), ...String(o.defCc ? cfg.cc || '' : '').split(/[;,]/)].map(x => x.trim()).filter(x => /@/.test(x) && !emails.map(y => y.toLowerCase()).includes(x.toLowerCase())))];
    const subj = String(o.subject || '').replace(/\{name\}/g, o.name || '').replace(/\{n\}/g, R.length).replace(/\{from\}/g, dmy(o.from)).replace(/\{to\}/g, dmy(o.to)).replace(/\{due\}/g, dmy(o.due));
    const res = (await mailer.sendAll(Q, [{ to: emails.join(', '), cc: cc.length ? cc.join(', ') : undefined, subject: subj, html, employee: o.staff, count: R.length, attachments: att }]))[0];
    if (res.ok) await qa('apAssign', R.map(x => x.bp), { ...o, mailed: true });
    return { ...res, n: R.length, files: att.length, cc: cc.join('; ') };
  });
  // ---- Đối chiếu hàng hoá 15611 / vật tư 14121 theo đối tượng: biểu mẫu Excel + PDF, email đối tượng, giao việc nhân viên ----
  const GX = require('./engine/goodsrecx');
  const grData = async (kind, bp, o) => { const r = await qa('grDetail', bp, { ...o, kind }); if (!r.row) throw new Error(I18.lang() === 'en' ? 'No data for this partner in the period' : 'Không có số liệu của đối tượng trong kỳ'); return r; };
  // người nhận: danh mục đối tác (To / CC); không có thì nhân viên đã ghép với mã đối tượng (Danh mục nhân viên)
  const grRecip = async bp => { const rc = await qa('piRecipients', bp); if (rc.to.length) return rc; const st = await qa('staffOfBp', bp); const e = st && (st.email1 || st.email2); return { to: e ? [e] : [], cc: rc.cc, names: st ? [st.name] : [], staff: st || null }; };
  const grCo = async bp => { const pi = await qa('piDetail', bp), c = pi.contacts.find(x => x.role === 'to') || pi.contacts[0], st = c ? null : await qa('staffOfBp', bp); return c ? { contact: c.name, position: c.position } : st ? { contact: st.name, position: st.position } : {}; };
  const grBase = (kind, bp, r) => `DoiChieu${kind}_${String(GX.pname(bp, r.row.info)).replace(/[^\w\-]+/g, '_').replace(/_+/g, '_').slice(0, 50)}_${String(r.to).replace(/-/g, '')}`;
  async function grFiles(kind, bp, o) { const r = await grData(kind, bp, o), sg = await qa('grSigners'), co = await grCo(bp), B = GX.build[kind];
    const w = new BrowserWindow({ show: false, width: 1200, height: 1400, webPreferences: { sandbox: true } }); let pdf;
    try { await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(BRAND.pdfHtml(BRAND.html(B.html(r.row, r, sg, co))))); pdf = Buffer.from(await w.webContents.printToPDF(BRAND.pdfOpts(!hasVi(B.html(r.row, r, sg, co)), { landscape: true }))); /* chân trang theo ngôn ngữ biên bản */ } finally { w.destroy(); }
    const base = grBase(kind, bp, r); return { r, base, pdf, xlsx: BRAND.xlsx(await B.xlsx(r.row, r, sg, co), base + '.xlsx', { col: 0 }) }; }
  handle('gr:preview', async (_e, kind, bp, o) => { const f = await grFiles(kind, bp, o), fp = path.join(os.tmpdir(), `${f.base}_${Date.now()}.pdf`); fs.writeFileSync(fp, f.pdf);
    const er = await shell.openPath(fp); if (er) throw new Error(er); setTimeout(() => { try { fs.unlinkSync(fp); } catch { } }, 30 * 60e3).unref?.(); return fp; });
  handle('gr:export', async (_e, kind, bps, o, kinds) => { let dir = null; if (bps.length > 1) { const d = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] }); if (d.canceled) return null; dir = d.filePaths[0]; }
    const out = []; for (const bp of bps.slice(0, 300)) { const f = await grFiles(kind, bp, o);
      for (const k of kinds) { let fp = dir ? path.join(dir, `${f.base}.${k}`) : null; if (!fp) { const d = await dialog.showSaveDialog(win, { defaultPath: `${f.base}.${k}`, filters: [{ name: k.toUpperCase(), extensions: [k] }] }); if (d.canceled) continue; fp = d.filePath; }
        fs.writeFileSync(fp, k === 'pdf' ? f.pdf : f.xlsx); out.push(fp); } }
    if (out.length) shell.showItemInFolder(out[out.length - 1]); return { files: out }; });
  const grMailHtml = (title, sub, intro, table, foot) => `<div style="background:#F2F4F7;padding:24px 0;font-family:Segoe UI,Arial,sans-serif"><table role="presentation" width="820" align="center" cellpadding="0" cellspacing="0" style="width:820px;max-width:100%;background:#fff;border-radius:8px">
<tr><td style="padding:18px 28px;border-bottom:3px solid #FA4700"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:16px;font-weight:700;color:#101828">${title}<div style="font-size:12px;font-weight:400;color:#667085">${sub}</div></td><td align="right"><img src="cid:telemorlogo" width="120" height="39" alt="Telemor" style="display:block;width:120px;height:39px;border:0"></td></tr></table></td></tr>
<tr><td style="padding:20px 28px 6px;font-size:14px;line-height:1.6;color:#101828">${intro}</td></tr><tr><td style="padding:8px 28px">${table}</td></tr>
<tr><td style="padding:10px 28px 20px;font-size:13px;line-height:1.6;color:#344054">${foot}</td></tr><tr><td style="padding:12px 28px;background:#F9FAFB;font-size:11px;color:#98A2B3;border-top:1px solid #EAECF0">Finance Department – Telemor (Viettel Timor Unipessoal, Lda)</td></tr></table></div>`;
  const esc_ = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fq = v => (Math.round((+v || 0) * 10000) / 10000).toLocaleString('en-US', { maximumFractionDigits: 4 }), fa = v => (Math.round((+v || 0) * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const TD = 'padding:6px 8px;border-bottom:1px solid #EAECF0;font-size:12px', TH = 'padding:6px 8px;background:#FEF0EB;color:#B93815;font-size:11px;text-align:left;border-bottom:2px solid #FA4700', NR = ';text-align:right;white-space:nowrap';
  const grItemsTable = (kind, row) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #EAECF0"><tr><th style="${TH}">Item</th><th style="${TH}">Unit</th><th style="${TH};text-align:right">Opening</th><th style="${TH};text-align:right">Received</th><th style="${TH};text-align:right">${kind === '15611' ? 'Clear' : 'Output'}</th><th style="${TH};text-align:right">Closing qty</th>${kind === '14121' ? `<th style="${TH};text-align:right">Closing amount</th>` : ''}</tr>
${row.items.slice(0, 60).map(i => `<tr><td style="${TD}">${esc_(i.name)}<div style="color:#98A2B3;font-size:11px">${esc_(i.code)}</div></td><td style="${TD}">${esc_(i.unit)}</td><td style="${TD}${NR}">${fq(i.oq)}</td><td style="${TD}${NR}">${fq(i.iq)}</td><td style="${TD}${NR}">${fq(i.xq)}</td><td style="${TD}${NR};font-weight:700">${fq(i.cq)}</td>${kind === '14121' ? `<td style="${TD}${NR};font-weight:700">${fa(i.ca)}</td>` : ''}</tr>`).join('')}${row.items.length > 60 ? `<tr><td colspan="7" style="${TD};color:#667085">… ${row.items.length - 60} more items in the attachment</td></tr>` : ''}</table>`;
  const ccOf = (o, cfg, base, ex) => [...new Set([...base, ...String(o.cc || '').split(/[;,]/), ...String(o.defCc ? cfg.cc || '' : '').split(/[;,]/)].map(x => String(x).trim()).filter(x => /@/.test(x) && !ex.map(y => y.toLowerCase()).includes(x.toLowerCase())))];
  // email đối chiếu tới MỘT đối tượng (giao diện gọi lần lượt)
  handle('gr:mail', async (_e, kind, bp, o) => {
    const cfg = mailer.getConfig(Q); if (!cfg.host) throw new Error(I18.lang() === 'en' ? 'SMTP mail server is not configured. Go to Report → SMTP mail server to set it up.' : 'Chưa cấu hình máy chủ gửi mail (SMTP). Vào mục Báo cáo → Máy chủ gửi mail (SMTP) để thiết lập.');
    const rc = await grRecip(bp); if (!rc.to.length) return { ok: false, skip: true, error: I18.lang() === 'en' ? 'No email for this partner' : 'Đối tượng chưa có email' };
    const f = await grFiles(kind, bp, o), P = GX.pname(bp, f.r.row.info), dm = GX.dmy, fill = t => String(t || '').replace(/\{partner\}/g, P).replace(/\{contact\}/g, rc.names[0] || 'Sir/Madam').replace(/\{from\}/g, dm(f.r.from)).replace(/\{to\}/g, dm(f.r.to)).replace(/\{acc\}/g, f.r.acc);
    const html = grMailHtml(kind === '15611' ? 'Confirmation of goods' : 'Product liability confirmation', `${esc_(P)} · ${dm(f.r.from)} – ${dm(f.r.to)} · account ${esc_(f.r.acc)}`, esc_(fill(o.body)).replace(/\n/g, '<br>'), grItemsTable(kind, f.r.row), 'The confirmation (PDF and Excel) is attached. Please check, sign and return it, or reply with your figures and the reason for any difference.');
    const cc = ccOf(o, cfg, rc.cc, rc.to);
    const res = (await mailer.sendAll(Q, [{ to: rc.to.join(', '), cc: cc.length ? cc.join(', ') : undefined, subject: fill(o.subject), html, employee: bp, count: f.r.row.items.length, attachments: [{ name: f.base + '.pdf', base64: f.pdf.toString('base64') }, { name: f.base + '.xlsx', base64: f.xlsx.toString('base64') }] }]))[0];
    if (res.ok) await qa('grSetStatus', kind, [bp], 'sent', rc.to.join('; '), o.to);
    return { ...res, to: rc.to.join('; '), cc: cc.join('; ') };
  });
  // giao việc: một email cho nhân viên phụ trách, đính kèm PDF + Excel của từng đối tượng
  handle('gr:assignMail', async (_e, kind, bps, o) => {
    const EN = I18.lang() === 'en', T = (v, e) => EN ? e : v, cfg = mailer.getConfig(Q); if (!cfg.host) throw new Error(T('Chưa cấu hình máy chủ gửi mail (SMTP).', 'SMTP mail server is not configured.'));
    const emails = [...new Set(String(o.email || '').split(/[;,\s]+/).filter(x => /@/.test(x)))]; if (!emails.length) throw new Error(T('Nhân viên chưa có email', 'The staff member has no email address'));
    const att = [], R = []; for (const bp of bps) { let f; try { f = await grFiles(kind, bp, o); } catch { continue; } att.push({ name: f.base + '.pdf', base64: f.pdf.toString('base64') }, { name: f.base + '.xlsx', base64: f.xlsx.toString('base64') }); R.push({ bp, f, rc: await grRecip(bp) }); }
    if (!R.length) throw new Error(T('Các đối tượng đã chọn không có số liệu trong kỳ', 'The selected partners have no data in this period'));
    const dm = GX.dmy, r0 = R[0].f.r, sub = s0 => String(s0 || '').replace(/\{name\}/g, o.name || '').replace(/\{n\}/g, R.length).replace(/\{from\}/g, dm(r0.from)).replace(/\{to\}/g, dm(r0.to)).replace(/\{due\}/g, o.due ? dm(o.due) : '').replace(/\{acc\}/g, r0.acc);
    const tbl = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #EAECF0"><tr><th style="${TH}">#</th><th style="${TH}">${T('Đối tượng', 'Partner')}</th><th style="${TH}">${T('Email', 'Email')}</th><th style="${TH};text-align:right">${T('Số mặt hàng', 'Items')}</th><th style="${TH};text-align:right">${T('SL cuối kỳ', 'Closing qty')}</th>${kind === '14121' ? `<th style="${TH};text-align:right">${T('Giá trị cuối kỳ', 'Closing amount')}</th>` : ''}</tr>
${R.map((x, i) => `<tr><td style="${TD}">${i + 1}</td><td style="${TD}"><b>${esc_(GX.pname(x.bp, x.f.r.row.info))}</b><div style="color:#98A2B3;font-size:11px">${esc_(x.bp)}</div></td><td style="${TD}">${x.rc.to.length ? esc_(x.rc.to.join('; ')) : `<span style="color:#D92D20">${T('chưa có email', 'no email')}</span>`}</td><td style="${TD}${NR}">${x.f.r.row.items.length}</td><td style="${TD}${NR}">${fq(x.f.r.row.tot.cq)}</td>${kind === '14121' ? `<td style="${TD}${NR};font-weight:700">${fa(x.f.r.row.tot.ca)}</td>` : ''}</tr>`).join('')}</table>`;
    const html = grMailHtml(T(`Giao việc đối chiếu ${kind === '15611' ? 'hàng hoá' : 'vật tư'} ${r0.acc}`, `${kind === '15611' ? 'Goods' : 'Materials'} reconciliation assignment – ${r0.acc}`), `${T('Kỳ', 'Period')} ${dm(r0.from)} – ${dm(r0.to)} · ${R.length} ${T('đối tượng', 'partners')}${o.due ? ' · ' + T('hạn', 'due') + ' <b style="color:#FA4700">' + dm(o.due) + '</b>' : ''}`,
      esc_(sub(o.body)).replace(/\n/g, '<br>'), tbl, T(`Đính kèm biên bản đối chiếu từng đối tượng (PDF + Excel) – số liệu kỳ ${dm(r0.from)} – ${dm(r0.to)}.`, `Attached: confirmation for each partner (PDF + Excel) – figures for ${dm(r0.from)} – ${dm(r0.to)}.`));
    const cc = ccOf(o, cfg, [], emails);
    const res = (await mailer.sendAll(Q, [{ to: emails.join(', '), cc: cc.length ? cc.join(', ') : undefined, subject: sub(o.subject), html, employee: o.staff, count: R.length, attachments: att }]))[0];
    if (res.ok) await qa('grAssign', kind, R.map(x => x.bp), { ...o, mailed: true });
    return { ...res, n: R.length, files: att.length, cc: cc.join('; ') };
  });
  // Dự phòng phải thu: gửi cảnh báo khoản phải thu rủi ro cho bộ phận phụ trách (phân công theo TK + người phụ trách riêng). o.send=false → chỉ xem trước
  handle('ecl:mail', async (_e, o) => { o = o || {}; const plan = await qa('eclMailPlan', o);
    const r2 = v => Math.round((+v || 0) * 100) / 100, f = v => r2(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), dmy = t => String(t || '').slice(0, 10).split('-').reverse().join('/');
    const e = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), RC = ['#12B76A', '#F79009', '#F04438', '#B42318'];
    const fill = (t, g) => String(t || '').replace(/\{asOf\}/g, dmy(plan.asOf)).replace(/\{n\}/g, g.rows.length).replace(/\{dept\}/g, g.depts.join(', ') || '').replace(/\{balance\}/g, f(g.bal));
    const build = g => { const OR = '#FA4700', td = 'padding:6px 8px;border-bottom:1px solid #EAECF0;font-size:12px;vertical-align:top', th = 'padding:6px 8px;background:#FEF0EB;color:#B93815;font-size:11px;text-align:left;border-bottom:2px solid ' + OR, n = ';text-align:right;white-space:nowrap';
      return `<div style="background:#F2F4F7;padding:24px 0;font-family:Segoe UI,Arial,sans-serif"><table role="presentation" width="900" align="center" cellpadding="0" cellspacing="0" style="width:900px;max-width:100%;background:#fff;border-radius:8px">
<tr><td style="padding:18px 28px;border-bottom:3px solid ${OR};font-size:16px;font-weight:700;color:#101828">Cảnh báo công nợ phải thu rủi ro – đến ${dmy(plan.asOf)}<div style="font-size:12px;font-weight:400;color:#667085">${e(g.depts.join(', '))} · ${g.rows.length} khoản · số dư ${f(g.bal)} USD</div></td></tr>
<tr><td style="padding:18px 28px 6px;font-size:14px;line-height:1.6;color:#101828">${e(fill(o.body, g)).replace(/\n/g, '<br>')}</td></tr>
<tr><td style="padding:8px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #EAECF0"><tr><th style="${th}">#</th><th style="${th}">Đối tượng / TK</th><th style="${th};text-align:right">Số dư</th><th style="${th};text-align:right">Quá hạn</th><th style="${th}">Mức rủi ro</th><th style="${th}">Lần thu gần nhất</th><th style="${th};text-align:right">Dự phòng VAS / ECL</th><th style="${th}">Đề nghị xử lý</th></tr>
${g.rows.map((x, i) => `<tr><td style="${td}">${i + 1}</td><td style="${td}"><b>${e(x.p)}</b><div style="font-size:11px;color:#667085">TK ${e(x.a)}${x.ass && x.ass.status ? ' · ' + e(x.ass.status) : ''}</div></td><td style="${td}${n}"><b>${f(x.bal)}</b></td><td style="${td}${n}">${x.maxDpd ? x.maxDpd + ' ngày' : 'chưa đến hạn'}</td>
<td style="${td}"><span style="color:#fff;background:${RC[x.risk]};border-radius:10px;padding:1px 8px;font-size:11px;white-space:nowrap">${e(plan.RISK[x.risk])}</span><div style="font-size:11px;color:#667085">${e(x.why.join('; '))}</div></td><td style="${td};white-space:nowrap">${x.lastPay ? dmy(x.lastPay.d) + '<div style="font-size:11px;color:#667085">' + f(x.lastPay.a) + '</div>' : '<span style="color:#B42318">chưa có</span>'}</td>
<td style="${td}${n}">${f(x.vas)}<div style="font-size:11px;color:#667085">${f(x.ifrs)}</div></td><td style="${td}">${e((x.ass && x.ass.action) || x.sug)}${x.ass && x.ass.due ? `<div style="font-size:11px;color:#B42318">Hạn: ${dmy(x.ass.due)}</div>` : ''}</td></tr>`).join('')}
<tr><td colspan="2" style="${td};font-weight:700;background:#F9FAFB">Tổng cộng</td><td style="${td}${n};font-weight:700;background:#F9FAFB;color:${OR}">${f(g.bal)}</td><td colspan="3" style="${td};background:#F9FAFB"></td><td style="${td}${n};font-weight:700;background:#F9FAFB">${f(g.vas)}<div style="font-size:11px;color:#667085">${f(g.ifrs)}</div></td><td style="${td};background:#F9FAFB"></td></tr></table></td></tr>
<tr><td style="padding:10px 28px 20px;font-size:12px;line-height:1.6;color:#344054">Dự phòng VAS theo Thông tư 48/2019 (dòng trên) và tổn thất tín dụng dự kiến IFRS 9 (dòng dưới). Đính kèm danh sách chi tiết (Excel). Đề nghị bộ phận cập nhật tình hình thu hồi, biện pháp và hạn xử lý gửi Phòng Tài chính.</td></tr>
<tr><td style="padding:12px 28px;background:#F9FAFB;font-size:11px;color:#98A2B3;border-top:1px solid #EAECF0">Phòng Tài chính – Telemor · gửi từ AccSoft</td></tr></table></div>`; };
    const groups = plan.groups.map((g, i) => ({ i, to: g.to, cc: g.cc, depts: g.depts, n: g.rows.length, bal: g.bal, vas: g.vas, ifrs: g.ifrs, subject: fill(o.subject, g), html: build(g), keys: g.rows.map(x => x.a + '|' + x.p) }));
    if (!o.send) return { asOf: plan.asOf, groups, miss: plan.miss };
    const cfg = mailer.getConfig(Q); if (!cfg.host) throw new Error('Chưa cấu hình máy chủ gửi mail (SMTP). Vào mục Báo cáo → Máy chủ gửi mail (SMTP) để thiết lập.');
    const pick = o.only ? new Set(o.only) : null, msgs = [], sent = [];
    for (const g of plan.groups.map((g, i) => ({ ...g, i }))) { if (pick && !pick.has(g.i)) continue; const G = groups[g.i];
      const toL = g.to.map(x => x.toLowerCase()), cc = [...new Set([...g.cc, ...String(o.cc || '').split(/[;,]/), ...String(o.defCc ? cfg.cc || '' : '').split(/[;,]/)].map(x => x.trim()).filter(x => /@/.test(x) && !toL.includes(x.toLowerCase())))];
      const rows = g.rows.map(x => ({ 'TK': x.a, 'Đối tượng': x.p, 'Số dư': r2(x.bal), 'Quá hạn tối đa (ngày)': x.maxDpd, 'Mức rủi ro': plan.RISK[x.risk], 'Lý do': x.why.join('; '), 'Lần thu gần nhất': x.lastPay ? x.lastPay.d : '', 'Số thu gần nhất': x.lastPay ? r2(x.lastPay.a) : '', 'Thu hồi 12 tháng (%)': x.recov == null ? '' : r2(x.recov * 100), 'DSO (ngày)': x.dso == null ? '' : Math.round(x.dso), 'Dự phòng VAS': r2(x.vas), 'ECL IFRS 9': r2(x.ifrs), 'Trạng thái xử lý': (x.ass && x.ass.status) || '', 'Đề nghị xử lý': (x.ass && x.ass.action) || x.sug, 'Hạn xử lý': (x.ass && x.ass.due) || '' }));
      const name = `AccSoft_CanhBaoPhaiThu_${plan.asOf}.xlsx`;
      msgs.push({ to: g.to.join(', '), cc: cc.length ? cc.join(', ') : undefined, subject: G.subject, html: G.html, employee: g.depts.join(', ') || g.to[0], count: g.rows.length, attachments: [{ name, base64: xlsxBuffer(R.book([['Canh bao phai thu', rows]]), name).toString('base64') }] }); sent.push(g); }
    const res = await mailer.sendAll(Q, msgs);
    const logs = []; res.forEach((x, i) => { if (x.ok) for (const r of sent[i].rows) logs.push({ acc: r.a, p: r.p, log: `Đã gửi cảnh báo tới ${sent[i].to.join(', ')}` }); });
    if (logs.length) await qa('eclSetAss', logs);
    return { res: res.map((x, i) => ({ ...x, to: sent[i].to.join(', '), n: sent[i].rows.length })) }; });
  // Sổ chi tiết TK × đối tượng × khoản mục → Excel / PDF (xem: file tạm mở bằng trình xem PDF; save: chọn nơi lưu)
  const atcName = (R, ext) => `AccSoft_SoChiTiet_${R.P.join('-')}${R.bp ? '_' + R.bp.replace(/[^\w]+/g, '_').slice(0, 30) : ''}${R.tc ? '_' + R.tc.replace(/[^\w]+/g, '_').slice(0, 30) : ''}_${R.from || 'dau'}_${R.to || ''}_${R.mode}.${ext}`;
  handle('atc:export', async (_e, o) => { const R = await qa('atcReport', o || {}); if (!R.P.length) return null;
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: atcName(R, 'xlsx'), filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled || !filePath) return null;
    fs.writeFileSync(filePath, await require('./engine/atcbookx').build(R)); shell.showItemInFolder(filePath); return { file: filePath, n: R.lines }; });
  handle('atc:pdf', async (_e, o, save) => { const R = await qa('atcReport', o || {}); if (!R.P.length) return null;
    let fp; if (save) { const r = await dialog.showSaveDialog(win, { defaultPath: atcName(R, 'pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] }); if (r.canceled || !r.filePath) return null; fp = r.filePath; }
    else fp = path.join(os.tmpdir(), atcName(R, '').replace(/\.$/, '') + `_${Date.now()}.pdf`);
    const w = new BrowserWindow({ show: false, width: 1400, height: 1000, webPreferences: { sandbox: true } });
    try { await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(BRAND.pdfHtml(BRAND.html(I18.html(require('./engine/atcbook').html(R)))))); fs.writeFileSync(fp, await w.webContents.printToPDF(BRAND.pdfOpts(I18.lang() === 'en', { landscape: true }))); } finally { w.destroy(); }
    const er = await shell.openPath(fp); if (er) throw new Error((I18.lang() === 'en' ? 'Cannot open PDF: ' : 'Không mở được PDF: ') + er);
    if (!save) setTimeout(() => { try { fs.unlinkSync(fp); } catch { } }, 30 * 60e3).unref?.(); return { file: fp, n: R.lines }; });
  // Sổ cái (Ledger) → Excel theo các cột đã chọn. o = {acc, exact, from, to, bp, q, merge, fields}
  handle('gl:export', async (_e, o) => { o = o || {}; const R = await qa('glBook', { ...o, limit: 0 }); if (!R.P.length) return null;
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `AccSoft_SoCai_${R.P.join('-')}_${o.from || 'dau'}_${o.to || ''}${o.merge ? '_gop' : ''}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, await require('./engine/glbookx').build(R, o)); shell.showItemInFolder(filePath); return { file: filePath, n: R.n }; });
  // Tờ khai thuế tháng Timor-Leste → Excel: TAX_FORM (công thức SUMIFS theo Tax Type như file mẫu) + sheet chi tiết từng TK thuế + DM
  handle('taxm:export', async (_e, ym) => { const F = await qa('taxmForm', ym);
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `FORM_CHECK_TAX_MONTHLY_${F.year}_${String(F.month).padStart(2, '0')}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, await require('./engine/taxmx').build(F)); shell.showItemInFolder(filePath); return filePath; });
  // bộ kê khai bản mềm: chọn thư mục → ghi các file YYYY_MM_FORM / PITR / PITNR / LIST_WHT… / SERVICE_TAX / CIT (xlsx)
  handle('taxm:pack', async (_e, ym, ids) => { const P = await qa('taxmPk', ym); const one = ids && ids.length === 1 ? P.docs.find(d => d.id === ids[0]) : null;
    let dir, files;
    if (one) { const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: one.file, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled || !filePath) return null;
      files = await require('./engine/taxmpack').build(P, ids); fs.writeFileSync(filePath, files[0][1]); shell.showItemInFolder(filePath); return { dir: path.dirname(filePath), files: [path.basename(filePath)] }; }
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: `Chọn thư mục lưu bộ kê khai T${P.month}/${P.year}`, properties: ['openDirectory', 'createDirectory'] }); if (canceled || !filePaths[0]) return null;
    files = await require('./engine/taxmpack').build(P, ids); dir = filePaths[0];
    for (const [n, b] of files) fs.writeFileSync(path.join(dir, n), b); shell.openPath(dir); return { dir, files: files.map(f => f[0]) }; });
  // Giấy xác nhận khấu trừ thuế nhà thầu: certs = [{…, name, tin, address, base, rate, tax, date, payer}]; byPartner: mỗi đối tác 1 file (chọn thư mục) / 1 file chung
  handle('taxm:certs', async (_e, o) => { const C = (o && o.certs) || []; if (!C.length) return null; const W = require('./engine/whtcert'), safe = v => String(v || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'partner';
    const per = o.byPartner !== false && new Set(C.map(c => c.bp)).size > 1, tag = o.tag || '';
    if (!per) { const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `WHT_Certificate_${new Set(C.map(c => c.bp)).size === 1 ? safe(C[0].name || C[0].bp) + '_' : ''}${tag}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled || !filePath) return null;
      fs.writeFileSync(filePath, await W.book(C)); shell.showItemInFolder(filePath); return { dir: path.dirname(filePath), files: [path.basename(filePath)] }; }
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn thư mục lưu giấy xác nhận khấu trừ (mỗi đối tác 1 file)', properties: ['openDirectory', 'createDirectory'] }); if (canceled || !filePaths[0]) return null;
    const by = new Map(); for (const c of C) (by.get(c.bp) || by.set(c.bp, []).get(c.bp)).push(c); const files = [];
    for (const [, L] of by) { let n = `WHT_Certificate_${safe(L[0].name || L[0].bp)}_${tag}.xlsx`, i = 2; while (files.includes(n)) n = n.replace(/(_\d+)?\.xlsx$/, `_${i++}.xlsx`); fs.writeFileSync(path.join(filePaths[0], n), await W.book(L)); files.push(n); }
    shell.openPath(filePaths[0]); return { dir: filePaths[0], files }; });
  // Trial balance → xuất sổ cái (mỗi TK một sheet; byBp: sổ chi tiết theo đối tượng). o = {from, to, byBp, note, items: [{acc, name, exact, list, bp, bps, obBp}]}
  handle('tb:ledgerX', async (_e, o) => { o = o || {}; const items = (o.items || []).slice(0, 300); if (!items.length) return null;
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: o.name || `AccSoft_SoCai_${items.length === 1 ? items[0].acc : items.length + 'TK'}_${o.from || 'dau'}_${o.to || ''}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    const out = []; for (const it of items) out.push({ ...it, L: await qa('ledger', { kind: 'tb', acc: it.acc, exact: it.exact !== false, list: it.list || null, bp: it.bp ?? '', bps: it.bps || null, from: o.from, to: o.to, limit: 1e9 }) });
    fs.writeFileSync(filePath, await require('./engine/tbledgerx').build(out, o)); shell.showItemInFolder(filePath); return { file: filePath, lines: out.reduce((s, x) => s + x.L.total, 0) }; });
  // Quy trình thu – chi: nạp phần mô tả từ file mẫu đã lập / xuất Excel theo mẫu (Biểu 01, Biểu 02, Chi tiết GD chi)
  // ===== Bộ báo cáo tháng: chế độ xuất hàng loạt – mọi hộp thoại lưu / chọn thư mục tự trỏ vào thư mục bộ báo cáo, không mở thư mục sau mỗi file =====
  { const ssd = dialog.showSaveDialog.bind(dialog), sod = dialog.showOpenDialog.bind(dialog), sif = shell.showItemInFolder.bind(shell), sop = shell.openPath.bind(shell);
    const uniq = f => { let p = f, i = 2; const e = path.extname(f), b = e ? f.slice(0, -e.length) : f; while (fs.existsSync(p) || PACK.names.includes(p)) p = `${b} (${i++})${e}`; return p; };
    dialog.showSaveDialog = async (w, o) => { if (!PACK) return ssd(w, o); o = o && o.defaultPath !== undefined ? o : (w && w.defaultPath !== undefined ? w : o || w || {}); const f = uniq(path.join(PACK.dir, (PACK.pre || '') + path.basename(o.defaultPath || 'BaoCao.xlsx'))); PACK.names.push(f); return { canceled: false, filePath: f }; };
    dialog.showOpenDialog = async (w, o) => { if (!PACK) return sod(w, o); o = o && o.properties ? o : (w && w.properties ? w : o || w || {}); if ((o.properties || []).includes('openDirectory')) { const d = path.join(PACK.dir, PACK.sub || ((PACK.pre || '') + 'files')); fs.mkdirSync(d, { recursive: true }); return { canceled: false, filePaths: [d] }; } return sod(w, o); };
    shell.showItemInFolder = f => PACK ? undefined : sif(f); shell.openPath = f => PACK ? Promise.resolve('') : sop(f);
    const walk = d => { let L = []; try { for (const x of fs.readdirSync(d, { withFileTypes: true })) L = L.concat(x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]); } catch { } return L; };
    handle('pack:begin', async (_e, name) => { const d = await sod(win, { title: 'Chọn thư mục lưu bộ báo cáo tháng', properties: ['openDirectory', 'createDirectory'] }); if (d.canceled || !d.filePaths[0]) return null;
      const dir = path.join(d.filePaths[0], String(name || 'BoBaoCao').replace(/[\\/:*?"<>|]+/g, '_')); fs.mkdirSync(dir, { recursive: true }); PACK = { dir, names: [], at: Date.now() };
      setTimeout(() => { if (PACK && PACK.dir === dir) PACK = null; }, 30 * 60e3); return dir; });
    handle('pack:item', (_e, pre, sub) => { if (PACK) { PACK.pre = pre || ''; PACK.sub = sub || ''; } return !!PACK; });
    handle('pack:status', () => PACK ? { n: walk(PACK.dir).length } : null);
    handle('pack:end', async (_e, open) => { const b = PACK; PACK = null; if (!b) return null; const files = walk(b.dir).map(f => path.relative(b.dir, f)); if (open !== false) sop(b.dir); return { dir: b.dir, files }; });
  }
  handle('cfg:export', async () => { const d = new Date().toISOString().slice(0, 10), { canceled, filePath } = await dialog.showSaveDialog(win, { title: 'Sao lưu cấu hình', defaultPath: `AccSoft_CauHinh_${d}.json`, filters: [{ name: 'Cấu hình AccSoft', extensions: ['json'] }] });
    if (canceled || !filePath) return null; const o = await qa('cfgExport'); fs.writeFileSync(filePath, JSON.stringify(o, null, 1)); return { file: filePath, settings: Object.keys(o.settings).length, tables: Object.keys(o.tables).length }; });
  handle('cfg:pick', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file sao lưu cấu hình', filters: [{ name: 'Cấu hình AccSoft', extensions: ['json'] }], properties: ['openFile'] });
    if (canceled || !filePaths[0]) return null; const o = JSON.parse(fs.readFileSync(filePaths[0], 'utf8')); if (!o || o.app !== 'AccSoft' || o.kind !== 'config') throw new Error('File không phải bản sao lưu cấu hình AccSoft'); o.file = path.basename(filePaths[0]); return o; });
  handle('cp:importTexts', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file mẫu Quy trình thu – chi đã lập (Biểu 01, Biểu 02)', filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsb', 'xls', 'xlsm'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), pick = re => wb.SheetNames.find(n => re.test(n.replace(/\s+/g, ' ')));
    const s1 = pick(/bi[eể]u\s*0?1/i), s2 = pick(/bi[eể]u\s*0?2/i); if (!s1 && !s2) throw new Error('Không thấy sheet "Bieu 01" / "Bieu 02" trong file.');
    const aoa = n => n ? R.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true }) : [];
    return { ...(await qa('cpImportTexts', aoa(s1), aoa(s2))), file: path.basename(filePaths[0]), sheets: [s1, s2].filter(Boolean) }; });
  handle('cp:export', async (_e, o) => { const Rp = await qa('cpReport', o || {});
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `AccSoft_QuyTrinhThuChi_${Rp.from}_${Rp.to}${Rp.noDep ? '' : '_gomTGCKH'}.xlsx`, filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, await require('./engine/cashprocx').build(Rp, o || {})); shell.showItemInFolder(filePath); return filePath; });
  // KQKD quản trị nhiều đơn vị: nạp file theo dõi / tải mẫu nhập 1 đơn vị / nhập số đơn vị / xuất
  handle('mg:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file KQKD quản trị theo năm (.xlsb / .xlsx)', filters: [{ name: 'Excel', extensions: ['xlsb', 'xlsx', 'xlsm'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    return await qa('mgImport', fs.readFileSync(filePaths[0]).toString('base64'), path.basename(filePaths[0])); });
  handle('mg:tpl', async (_e, ent) => saveXlsx(`AccSoft_MauNhap_KQKD_${String(ent).replace(/[^\w]+/g, '_')}.xlsx`, aoaBook([[String(ent).slice(0, 31), await qa('mgTpl', ent)]])));
  handle('mg:importEnt', async (_e, ent) => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: `Chọn file số liệu ${ent} theo mẫu`, filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsb', 'xls', 'xlsm'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), sh = wb.SheetNames.find(n => n.trim().toUpperCase() === String(ent).trim().toUpperCase()) || wb.SheetNames[0];
    return { ...(await qa('mgImportEnt', ent, R.XLSX.utils.sheet_to_json(wb.Sheets[sh], { header: 1, defval: '', raw: true }))), sheet: sh, file: path.basename(filePaths[0]) }; });
  // Ước báo cáo năm: chọn file KQKD ước (mẫu quản trị) → trả bảng ô sheet đầu (hoặc sheet có cột "Tháng N") để xem trước
  handle('ye:pickKq', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file kết quả kinh doanh ước', filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsb', 'xls', 'xlsm'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = R.XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), sheets = wb.SheetNames.map(n => [n, R.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true })]);
    const pick = sheets.find(([, a]) => a.slice(0, 40).some(r => (r || []).some(c => /^\s*(tháng|thang|month)\s*\d{1,2}\s*$/i.test(String(c))))) || sheets[0];
    return { file: path.basename(filePaths[0]), sheet: pick[0], aoa: pick[1] }; });
  handle('mg:export', async (_e, name, o) => saveXlsx(name || 'AccSoft_KQKD_QuanTri.xlsx', aoaBook(await qa('mgAoa', o || {}))));
  // BCTC IFRS qua các năm: nạp file theo dõi (.xlsb / .xlsx) / xuất bảng tổng hợp
  handle('fs:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file theo dõi BCTC các năm (.xlsb / .xlsx)', filters: [{ name: 'Excel', extensions: ['xlsb', 'xlsx', 'xlsm'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    return await qa('fsImport', fs.readFileSync(filePaths[0]).toString('base64'), path.basename(filePaths[0])); });
  handle('fs:pdf', async (_e, html, name) => { const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: name || 'SoSanhChiTieu.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] }); if (canceled || !filePath) return null;
    const w = new BrowserWindow({ show: false, width: 1400, height: 1000, webPreferences: { sandbox: true } });
    try { await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(BRAND.pdfHtml(BRAND.html(String(html || ''))))); fs.writeFileSync(filePath, await w.webContents.printToPDF(BRAND.pdfOpts(false, { landscape: true }))); } finally { w.destroy(); }
    shell.openPath(filePath); return filePath; });
  handle('fs:export', async (_e, name) => saveXlsx(name || 'AccSoft_BCTC_IFRS.xlsx', aoaBook(await qa('fsAoa'))));
  // Chỉ tiêu tài chính dự án: nạp file mẫu của đơn vị / xuất lại chính file đó (ghi thẳng, không qua chuẩn hoá Excel của app để giữ nguyên định dạng)
  handle('fk:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file Tổng hợp các chỉ tiêu tài chính (.xlsx)', filters: [{ name: 'Excel', extensions: ['xlsx'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    return await qa('fkImport', fs.readFileSync(filePaths[0]).toString('base64'), path.basename(filePaths[0])); });
  handle('fk:export', async (_e, defName, o) => { const r = await qa('fkExport', o || {}); const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: defName || 'Tong_hop_chi_tieu_tai_chinh.xlsx', filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled || !filePath) return null;
    await fs.promises.writeFile(filePath, Buffer.from(r.b64, 'base64')); shell.openPath(filePath); return { file: filePath, n: r.n }; });
  handle('or:importCat', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file có danh mục khoản mục (sheet DM: TYPE, CATEGORY, CATEGORY_VN, Level 1, Level 2)', filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsb', 'xls'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), sh = wb.SheetNames.find(n => /^DM$/i.test(n)) || wb.SheetNames.find(n => { const r = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' }).slice(0, 20); return r.some(x => x.map(v => String(v).trim().toUpperCase()).includes('CATEGORY_VN')); });
    if (!sh) throw new Error('File không có sheet danh mục (DM)');
    return { ...(await qa('orImportCat', XLSX.utils.sheet_to_json(wb.Sheets[sh], { header: 1, defval: '', raw: false }), 'replace')), sheet: sh, file: path.basename(filePaths[0]) }; });

  // ===== Thông báo chi phí cho trưởng bộ phận (KH – TH): xem trước PDF, gửi email kèm PDF =====
  async function bpNoticePdf(n, o) { const BN = require('./engine/bpnotice'), w = new BrowserWindow({ show: false, width: 1100, height: 1400, webPreferences: { sandbox: true } });
    try { await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(BRAND.pdfHtml(BRAND.html(BN.pdfHtml(n, o || {}))))); return Buffer.from(await w.webContents.printToPDF(BRAND.pdfOpts(!!(o && o.lang === 'en')))); } finally { w.destroy(); } }
  handle('bp:stmtDocx', async (_e, o = {}) => { const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `ToTrinh_${String(o.ucode || 'MAU').replace(/[^\w\-]+/g, '_')}_${o.year || ''}${o.items && o.items.length ? '' : '_MauTrang'}.docx`, filters: [{ name: 'Word', extensions: ['docx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, require('./engine/totrinh').build(fs.readFileSync(path.join(__dirname, 'vendor', 'totrinh_tpl.docx')), o)); shell.openPath(filePath); return filePath; });
  handle('bp:treeImport', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file ngân sách có sheet DM_CP_PB (cây khoản mục)', filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsb', 'xls'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), sh = wb.SheetNames.find(n => /DM_CP/i.test(n)) || wb.SheetNames[0];
    return { ...(await qa('bpImportTree', XLSX.utils.sheet_to_json(wb.Sheets[sh], { header: 1, defval: '', raw: false }))), sheet: sh, file: path.basename(filePaths[0]) }; });
  handle('bp:noticePreview', async (_e, year, from, to, dept, o) => { const n = await qa('bpNotice', year, from, to, dept), BN = require('./engine/bpnotice');
    const fp = path.join(os.tmpdir(), `${BN.fileBase(n, o)}_${Date.now()}.pdf`); fs.writeFileSync(fp, await bpNoticePdf(n, o));
    const er = await shell.openPath(fp); if (er) throw new Error('Không mở được PDF: ' + er); setTimeout(() => { try { fs.unlinkSync(fp); } catch { } }, 30 * 60e3).unref?.(); return fp; });
  handle('bp:noticeSend', async (_e, year, from, to, depts, o = {}) => { const BN = require('./engine/bpnotice'), cfg = mailer.getConfig(Q);
    if (!cfg.host) throw new Error('Chưa cấu hình máy chủ gửi mail (SMTP). Vào Báo cáo → Máy chủ gửi mail (SMTP) để thiết lập.');
    const out = [];
    for (const dept of [].concat(depts || [])) { const n = await qa('bpNotice', year, from, to, dept);
      if (!n.head || !n.head.email) { out.push({ dept, ok: false, error: 'Chưa có email trưởng bộ phận' }); continue; }
      const cc = [...new Set([...String(n.head.cc || '').split(/[;,\s]+/), ...String(o.cc || '').split(/[;,\s]+/)].map(x => x.trim()).filter(x => /@/.test(x) && x !== n.head.email))];
      const subj = String(o.subject || (o.lang === 'en' ? 'Expense utilisation notice {period} – {dept}' : 'Thông báo tình hình sử dụng chi phí {period} – {dept}')).replace(/\{period\}/g, BN.per(n, o.lang === 'en')).replace(/\{dept\}/g, n.deptName || dept);
      const pdf = await bpNoticePdf(n, o);
      const res = (await mailer.sendAll(Q, [{ to: n.head.email, cc: cc.length ? cc.join(', ') : undefined, subject: subj, html: BN.mailHtml(n, o.body, o), employee: dept, count: n.overRows.length, attachments: [{ name: BN.fileBase(n, o) + '.pdf', base64: pdf.toString('base64') }] }]))[0];
      if (res && res.ok) await qa('bpMarkSent', dept, n.head.email);
      out.push({ dept, ok: !!(res && res.ok), to: n.head.email, error: res && res.error }); }
    return out; });
  // Phiếu trích / huỷ trích → file nhập bút toán ERP (.xls, 121 cột); nạp file ERP cũ thành phiếu nháp
  handle('jv:export', async (_e, id) => { const j = await qa('jvGet', id); if (!j) throw new Error('Không tìm thấy phiếu'); const aoa = await qa('jvToAoa', j);
    const d = String(j.hdr.DateAcct || '').split('/'), base = `${d[2] || ''}.${d[1] || ''}_${j.kind === 'rev' ? 'REVERSE' : 'ESTIMATE'}_${String(j.hdr.DocumentNo || 'PHIEU').replace(/[^\w\-]+/g, '_')}`;
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: base + '.xls', filters: [{ name: 'Excel 97-2003', extensions: ['xls'] }, { name: 'Excel', extensions: ['xlsx'] }] }); if (canceled || !filePath) return null;
    const ws = XLSX.utils.aoa_to_sheet(aoa), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Export_GL_Journal');
    fs.writeFileSync(filePath, XLSX.write(wb, { type: 'buffer', bookType: /\.xlsx$/i.test(filePath) ? 'xlsx' : 'biff8' })); shell.showItemInFolder(filePath); return filePath; });
  handle('jv:exportMany', async (_e, ids, name) => { const aoa = await qa('jvToAoaMany', ids); if (aoa.length <= 1) throw new Error('Không có phiếu để xuất'); /* 1 dòng tiêu đề + các dòng phiếu */
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: name || 'GL_Journal_REVERSE.xls', filters: [{ name: 'Excel 97-2003', extensions: ['xls'] }, { name: 'Excel', extensions: ['xlsx'] }] }); if (canceled || !filePath) return null;
    const ws = XLSX.utils.aoa_to_sheet(aoa), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Export_GL_Journal');
    fs.writeFileSync(filePath, XLSX.write(wb, { type: 'buffer', bookType: /\.xlsx$/i.test(filePath) ? 'xlsx' : 'biff8' })); shell.showItemInFolder(filePath); return filePath; });
  handle('jv:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file bút toán ERP (GL Journal) để tạo phiếu', filters: [{ name: 'Excel', extensions: ['xls', 'xlsx'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer', cellDates: true }); return { ...(await qa('jvFromAoa', XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true }))), file: path.basename(filePaths[0]) }; });
  handle('bs:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Chọn file sao kê (BNCTL, BNU, Mandiri, Mosan)', filters: [{ name: 'Sao kê', extensions: ['csv', 'xls', 'xlsx', 'txt'] }], properties: ['openFile', 'multiSelections'] }); if (canceled || !filePaths.length) return null;
    const BS = require('./engine/bankstmt'), ok = [], err = [];
    for (const f of filePaths) { try { ok.push({ ...BS.parse(fs.readFileSync(f), path.basename(f), XLSX), file: path.basename(f) }); } catch (e) { err.push(path.basename(f) + ': ' + e.message); } }
    return { res: ok.length ? await qa('bsImport', ok) : [], err }; });
  const bsTag = (banks, accs, all) => accs && accs.length ? (accs.length <= 3 ? accs.join('-') : accs.length + (all === 'All' ? 'Accounts' : 'TK')) : banks && banks.length ? banks.join('-') : all;
  handle('bs:xlsxEn', async (_e, from, to, banks, accs) => saveXlsx(`Bank_Statement_${bsTag(banks, accs, 'All')}_${from}_${to}.xlsx`, require('./engine/bankstmt').bookEn(await qa('bsReport', from, to, banks || [], accs || []), XLSX)));
  handle('bs:xlsx', async (_e, from, to, banks, accs, tol) => { const r = await qa('bsReport', from, to, banks || [], accs || []), rc = await qa('bsRecon', from, to, banks || [], tol || 5);
    if (accs && accs.length) rc.groups = rc.groups.filter(g => (g.accs || []).some(a => accs.includes(a.acc))); /* đối chiếu chỉ các nhóm TK kế toán có tài khoản đã chọn */
    return saveXlsx(`SaoKe_${bsTag(banks, accs, 'TatCa')}_${from}_${to}.xlsx`, require('./engine/bankstmt').book(r, XLSX, rc)); });
  // Gửi sao kê cho nhân viên: tạo file Excel (bản tiếng Việt kèm đối chiếu / bản English chỉ sao kê) theo kỳ + tài khoản; gửi email đính kèm hoặc mở WhatsApp (file chép sẵn vào clipboard)
  const bsFile = async (o, accs) => { const from = o.from, to = o.to, banks = o.banks || [], BS = require('./engine/bankstmt'), r = await qa('bsReport', from, to, banks, accs || []);
    let wb, name; if (o.lang === 'en') { name = `Bank_Statement_${bsTag(banks, accs, 'All')}_${from}_${to}.xlsx`; wb = BS.bookEn(r, XLSX); }
    else { const rc = await qa('bsRecon', from, to, banks, o.tol || 5); if (accs && accs.length) rc.groups = rc.groups.filter(g => (g.accs || []).some(a => accs.includes(a.acc))); name = `SaoKe_${bsTag(banks, accs, 'TatCa')}_${from}_${to}.xlsx`; wb = BS.book(r, XLSX, rc); }
    return { r, name, buf: xlsxBuffer(wb, name) }; };
  const bsAccsOf = (o, x) => { const own = String(x.accs || '').split(/[;,\s]+/).map(s => s.trim()).filter(Boolean); return own.length ? own : (o.accs || []); };
  const bsFill = (t, o, x, r) => String(t || '').replace(/\{name\}/g, x.name || '').replace(/\{from\}/g, String(o.from).split('-').reverse().join('/')).replace(/\{to\}/g, String(o.to).split('-').reverse().join('/')).replace(/\{n\}/g, r ? r.accs.length : '');
  handle('bs:mail', async (_e, o) => {
    const EN = I18.lang() === 'en', T = (v, e) => EN ? e : v, cfg = mailer.getConfig(Q); if (!cfg.host) throw new Error(T('Chưa cấu hình máy chủ gửi mail (SMTP). Vào mục Báo cáo → Máy chủ gửi mail (SMTP) để thiết lập.', 'SMTP mail server is not configured. Go to Report → SMTP mail server to set it up.'));
    const e = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), f = v => v == null ? '' : (Math.round(v * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const OR = '#FA4700', td = 'padding:6px 9px;border-bottom:1px solid #EAECF0;font-size:13px', th = 'padding:6px 9px;background:#FEF0EB;color:#B93815;font-size:12px;text-align:left;border-bottom:2px solid ' + OR, n = ';text-align:right;white-space:nowrap', out = [];
    for (const x of o.list || []) { const emails = [...new Set(String(x.email || '').split(/[;,\s]+/).filter(y => /@/.test(y)))]; if (!emails.length) { out.push({ name: x.name, ok: false, error: T('chưa có email', 'no email') }); continue; }
      try { const F = await bsFile(o, bsAccsOf(o, x)), r = F.r; if (!r.accs.length) { out.push({ name: x.name, ok: false, error: T('không có tài khoản / giao dịch trong kỳ', 'no accounts / transactions in the period') }); continue; }
        const html = `<div style="background:#F2F4F7;padding:24px 0;font-family:Segoe UI,Arial,sans-serif"><table role="presentation" width="760" align="center" cellpadding="0" cellspacing="0" style="width:760px;max-width:100%;background:#fff;border-radius:8px">
<tr><td style="padding:18px 28px;border-bottom:3px solid ${OR};font-size:16px;font-weight:700;color:#101828">${T('Sao kê ngân hàng', 'Bank statement')} ${e(bsFill('{from} – {to}', o, x))}</td></tr>
<tr><td style="padding:18px 28px 6px;font-size:14px;line-height:1.6;color:#101828">${e(bsFill(o.body, o, x, r)).replace(/\n/g, '<br>')}</td></tr>
<tr><td style="padding:8px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #EAECF0"><tr><th style="${th}">${T('Ngân hàng', 'Bank')}</th><th style="${th}">${T('Tài khoản', 'Account')}</th><th style="${th}${n}">${T('Đầu kỳ', 'Opening')}</th><th style="${th}${n}">${T('Thu', 'Receipts')}</th><th style="${th}${n}">${T('Chi', 'Payments')}</th><th style="${th}${n}">${T('Cuối kỳ', 'Closing')}</th></tr>
${r.accs.map(a => `<tr><td style="${td}">${e(a.bank)}</td><td style="${td}"><b>${e(a.alias || a.acc)}</b>${a.alias ? `<div style="font-size:11px;color:#667085">${e(a.acc)}</div>` : ''}</td><td style="${td}${n}">${f(a.open)}</td><td style="${td}${n}">${f(a.cr)}</td><td style="${td}${n}">${f(a.dr)}</td><td style="${td}${n};font-weight:700">${f(a.close)}</td></tr>`).join('')}</table></td></tr>
<tr><td style="padding:10px 28px 20px;font-size:13px;color:#344054">${T('Đính kèm', 'Attached')}: <b>${e(F.name)}</b></td></tr>
<tr><td style="padding:12px 28px;background:#F9FAFB;font-size:11px;color:#98A2B3;border-top:1px solid #EAECF0">${T('Gửi từ AccSoft', 'Sent from AccSoft')}</td></tr></table></div>`;
        const cc = [...new Set([...String(o.cc || '').split(/[;,]/), ...String(o.defCc ? cfg.cc || '' : '').split(/[;,]/)].map(y => y.trim()).filter(y => /@/.test(y) && !emails.map(z => z.toLowerCase()).includes(y.toLowerCase())))];
        const res = (await mailer.sendAll(Q, [{ to: emails.join(', '), cc: cc.length ? cc.join(', ') : undefined, subject: bsFill(o.subject, o, x, r), html, employee: x.code || x.name, count: r.accs.length, attachments: [{ name: F.name, base64: F.buf.toString('base64') }] }]))[0];
        out.push({ name: x.name, ok: !!res.ok, error: res.error, file: F.name, n: r.accs.length });
      } catch (er) { out.push({ name: x.name, ok: false, error: String(er.message || er) }); } }
    return out; });
  handle('bs:wa', async (_e, o, x) => { const { clipboard } = require('electron'), F = await bsFile(o, bsAccsOf(o, x));
    if (!F.r.accs.length) throw new Error(I18.lang() === 'en' ? 'No accounts / transactions in the period' : 'Không có tài khoản / giao dịch trong kỳ');
    const dir = path.join(app.getPath('documents'), 'AccSoft', 'SaoKe'); fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, F.name); fs.writeFileSync(file, F.buf);
    let clip = false; try { if (process.platform === 'win32') { clipboard.writeBuffer('FileNameW', Buffer.from(file + '\0', 'ucs2')); clip = true; } else if (process.platform === 'darwin') { clipboard.writeBuffer('NSFilenamesPboardType', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><array><string>${file.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</string></array></plist>`)); clip = true; } } catch { }
    shell.showItemInFolder(file);
    const ph = String(x.phone || '').replace(/\D/g, ''), txt = encodeURIComponent(bsFill(o.wa || o.body, o, x, F.r));
    if (ph) { if (o.waWeb) await shell.openExternal(`https://web.whatsapp.com/send?phone=${ph}&text=${txt}`); else try { await shell.openExternal(`whatsapp://send?phone=${ph}&text=${txt}`); } catch { await shell.openExternal(`https://wa.me/${ph}?text=${txt}`); } }
    return { file, clip, phone: ph, n: F.r.accs.length }; });
  handle('bp:import', async (_e, year, mode) => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { filters: [{ name: 'Excel', extensions: ['xlsx', 'xls', 'xlsb'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), ws = wb.Sheets[wb.SheetNames.find(n => !wb.Sheets[n]['!hidden']) || wb.SheetNames[0]];
    const r = { ...(await qa('bpImport', XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }), year, mode)), file: path.basename(filePaths[0]) };
    const st = wb.SheetNames.find(n => /DM_CP/i.test(n)); if (st) try { r.tree = (await qa('bpImportTree', XLSX.utils.sheet_to_json(wb.Sheets[st], { header: 1, defval: '', raw: false }))).n; } catch { }
    return r; });
  handle('td:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { filters: [{ name: 'Excel', extensions: ['xlsx', 'xls', 'xlsb'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), ws = wb.Sheets[wb.SheetNames.find(n => !wb.Sheets[n]['!hidden']) || wb.SheetNames[0]];
    return { ...(await qa('tdImport', XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false }))), file: path.basename(filePaths[0]) }; });
  handle('sl:import', async (_e, mode) => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { filters: [{ name: 'Excel', extensions: ['xlsx', 'xls', 'xlsb'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer', cellDates: true }), ws = wb.Sheets[wb.SheetNames.find(n => !wb.Sheets[n]['!hidden']) || wb.SheetNames[0]];
    const A = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true }); return { ...(await qa('slImport', A, mode)), file: path.basename(filePaths[0]) }; });
  handle('pi:export', async () => { const A = await qa('piExport'), wb = XLSX.utils.book_new();
    for (const [k, nm] of [['partners', 'Doi tac'], ['contacts', 'Nguoi lien he'], ['banks', 'Tai khoan ngan hang']]) { const ws = XLSX.utils.aoa_to_sheet(A[k]); ws['!cols'] = A[k][0].map((_, i) => ({ wch: i === 0 ? 34 : 22 })); XLSX.utils.book_append_sheet(wb, ws, nm); }
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: 'DANH_MUC_DoiTac_LienHe.xlsx', filters: [{ name: 'Excel', extensions: ['xlsx'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })); shell.showItemInFolder(filePath); return filePath; });
  handle('pi:importBanks', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Export_C_BPartner (Code, Name, Account No, Account Name, IsEmoney, Bank Name, SwiftCode)', filters: [{ name: 'Excel', extensions: ['xlsx', 'xls', 'xlsb', 'csv'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), A = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false }); return qa('piImportBanks', A); });
  handle('pi:import', async () => { const { canceled, filePaths } = await dialog.showOpenDialog(win, { filters: [{ name: 'Excel', extensions: ['xlsx', 'xls'] }], properties: ['openFile'] }); if (canceled || !filePaths[0]) return null;
    const wb = XLSX.read(fs.readFileSync(filePaths[0]), { type: 'buffer' }), sh = re => { const n = wb.SheetNames.find(x => re.test(x)); return n ? XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: false }) : []; };
    return qa('piImport', sh(/doi ?tac|partner/i), sh(/lien ?he|contact/i), sh(/tai ?khoan|bank/i)); });
  handle('ap:export', async (_e, bps, o, kinds) => {
    const X = require('./engine/ap331x'), vd = p => path.join(__dirname, 'vendor', p), tpl = fs.readFileSync(vd('c331_confirm.docx')), parts = JSON.parse(fs.readFileSync(vd('c331_tpl.json'), 'utf8'));
    const rep = await qa('apReport', o), safe = t => String(t).replace(/[^\w\-]+/g, '_').replace(/_+/g, '_').slice(0, 50), ymd = String(o.to || '').replace(/-/g, '');
    const build = async bp => { const row = rep.rows.find(r => r.bp === bp); if (!row) return null; const d = await qa('apDetail', bp, { ...o, all: true });
      return { ...d, acc: rep.acc, open: row.open, cr: row.cr, dr: row.dr, close: row.close, pay: row.pay, adv: row.adv, contracts: row.contracts }; };
    let dir = null; if (bps.length > 1) { const r = await dialog.showOpenDialog(win, { title: 'Chọn thư mục lưu biên bản đối chiếu', properties: ['openDirectory', 'createDirectory'] }); if (r.canceled) return null; dir = r.filePaths[0]; }
    const out = [];
    for (const bp of bps.slice(0, 300)) { const d = await build(bp); if (!d) continue; const base = `DoiChieu331_${safe(X.pname(bp, d.info))}_${ymd}`;
      for (const k of kinds) { const buf = k === 'docx' ? X.buildDocx(d, tpl, parts) : X.buildXlsx(d), ext = k === 'docx' ? 'docx' : 'xlsx';
        let fp; if (dir) fp = path.join(dir, `${base}.${ext}`); else { const r = await dialog.showSaveDialog(win, { defaultPath: `${base}.${ext}`, filters: [{ name: ext === 'docx' ? 'Word' : 'Excel', extensions: [ext] }] }); if (r.canceled) continue; fp = r.filePath; }
        fs.writeFileSync(fp, buf); out.push(fp); } }
    if (out.length) shell.showItemInFolder(out[out.length - 1]);
    return { files: out };
  });
  handle('adv:reconBook', async (_e, keys, o) => {
    const ds = []; for (const k of keys.slice(0, 60)) ds.push(await qa('advDetail', k, o));
    if (ds.length === 1) { const x = advSheets(ds[0], o.company, o.signers); return saveXlsx(`DoiChieuTamUng_${x.name.replace(/[^\w]+/g, '_').slice(0, 40)}_${o.asOf}.xlsx`, aoaBook(x.sheets)); }
    const sum = ds.map(d => ({ 'Mã NV': d.staff ? d.staff.code : '', 'Nhân viên': d.staff ? d.staff.name : d.partners[0], 'Phòng ban': d.staff ? d.staff.dept : '', 'Đầu kỳ': d.open, 'Tạm ứng': d.dr, 'Hoàn ứng': d.cr, 'Cuối kỳ': d.close, 'Khoản còn treo': d.items.length }));
    const sh = [['Tong hop', sum]]; ds.forEach((d, i) => { const x = advSheets(d, o.company, o.signers); sh.push([`${i + 1}_${x.name}`.replace(/[\\/*?:\[\]]/g, '').slice(0, 31), x.sheets[0][1].concat([[], ['KHOẢN CÒN TREO']], [['Ngày', 'Chứng từ', 'Đề nghị TƯ', 'Nội dung', 'Số tiền', 'Còn lại', 'Số ngày']], d.items.map(t => [t.d, t.doc, t.ar || '', t.ds, t.amt, t.left, t.age]))]); });
    return saveXlsx(`DoiChieuTamUng_${ds.length}NV_${o.asOf}.xlsx`, aoaBook(sh));
  });
  // Xem trước biên bản đối chiếu PDF trong cửa sổ riêng (trình xem PDF tích hợp) – không cần lưu file
  handle('adv:reconPdfPreview', async (_e, key, o) => { const d = await qa('advDetail', key, o), nm = d.staff ? d.staff.name : (d.partners[0] || key);
    const fp = path.join(os.tmpdir(), `AccSoft_XemTruoc_${String(nm).replace(/[^\w]+/g, '_').slice(0, 40)}_${Date.now()}.pdf`);
    fs.writeFileSync(fp, await advPdf(d, o.company, o.signers));
    // Mở bằng trình đọc PDF mặc định của máy (cửa sổ PDF nội bộ Electron không hiển thị được trên một số máy); file tạm xoá sau 30 phút / khi thoát
    const er = await shell.openPath(fp); if (er) throw new Error((I18.lang() === 'en' ? 'Cannot open PDF: ' : 'Không mở được PDF: ') + er);
    setTimeout(() => { try { fs.unlinkSync(fp); } catch { } }, 30 * 60e3).unref?.(); app.once('will-quit', () => { try { fs.unlinkSync(fp); } catch { } }); return fp; });
  handle('adv:reconPdf', async (_e, key, o) => { const d = await qa('advDetail', key, o), nm = d.staff ? d.staff.name : (d.partners[0] || key);
    const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: `DoiChieuTamUng_${nm.replace(/[^\w]+/g, '_').slice(0, 40)}_${d.asOf}.pdf`, filters: [{ name: 'PDF', extensions: ['pdf'] }] }); if (canceled) return null;
    fs.writeFileSync(filePath, await advPdf(d, o.company, o.signers)); shell.openPath(filePath); return filePath; });
  handle('adv:reconMail', async (_e, keys, o) => {
    if (!mailer.getConfig(Q).host) throw new Error(I18.lang() === 'en' ? 'SMTP mail server is not configured. Go to Report → SMTP mail server to set it up.' : 'Chưa cấu hình máy chủ gửi mail (SMTP). Vào mục Báo cáo → Máy chủ gửi mail (SMTP) để thiết lập.');
    const esc = t => String(t ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]), fmt = v => (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }), msgs = [], skip = [];
    for (const k of keys) { const d = await qa('advDetail', k, o), to = d.staff && (d.staff.email1 || d.staff.email2); if (!to) { skip.push(k); continue; }
      const x = advSheets(d, o.company, o.signers), nm = x.name, fill = t => String(t || '').replace(/\{name\}/g, nm).replace(/\{balance\}/g, fmt(d.close)).replace(/\{asOf\}/g, String(d.asOf).split('-').reverse().join('/'));
      const html = advMailHtml(d, (o.signers && o.signers.kind) || 'sum', fill(o.body), I18.lang() === 'en');
      const fn = `DoiChieuTamUng_${nm.replace(/[^\w]+/g, '_').slice(0, 40)}_${d.asOf}`, att = [{ name: fn + '.xlsx', base64: xlsxBuffer(aoaBook(x.sheets), fn + '.xlsx').toString('base64') }];
      if (o.pdf !== false) att.push({ name: fn + '.pdf', base64: Buffer.from(await advPdf(d, o.company, o.signers)).toString('base64') });
      const ccl = [...new Set([...String(o.cc || '').split(/[;,]/), ...String(o.defCc ? mailer.getConfig(Q).cc || '' : '').split(/[;,]/)].map(x => x.trim()).filter(x => /@/.test(x) && x.toLowerCase() !== String(to).toLowerCase()))]; // CC = CC nhập khi gửi + CC mặc định trong cấu hình SMTP
      msgs.push({ key: k, to, cc: ccl.length ? ccl.join(', ') : undefined, subject: fill(o.subject), html, employee: nm, count: d.items.length, amount: d.close, attachments: att });
    }
    const res = await mailer.sendAll(Q, msgs), ok = new Set(res.filter(r => r.ok).map(r => r.to));
    for (const m of msgs) if (ok.has(m.to)) await qa('advSetRecon', [m.key], o.asOf, 'sent', { amount: m.amount, sent: m.to });
    return { res, skipped: skip.length };
  });
  // Gửi email tự soạn cho nhân viên: {name} {code} {position} {dept} trong tiêu đề / nội dung được thay theo từng người
  handle('staff:mail', async (_e, list, subject, body) => {
    const esc = t => String(t || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]), fill = (t, p) => String(t || '').replace(/\{(name|code|position|dept|unit)\}/g, (_, k) => p[k] || '');
    const msgs = list.filter(p => p.to).map(p => ({ to: p.to, subject: fill(subject, p), html: `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.6">${esc(fill(body, p)).replace(/\n/g, '<br>')}</div>`, employee: p.code || p.name, count: 0 }));
    return mailer.sendAll(Q, msgs);
  });
  handle('log:renderer', (_e, msg, stack) => log.error('Lỗi giao diện: ' + msg, stack));
  handle('log:open', () => shell.openPath(log.dir()));
  handle('log:file', () => log.file());
  // Không tự phân tích khi khởi động: tháng nào chưa phân tích (hoặc phân tích bằng bộ quy tắc cũ) sẽ được nhắc trên giao diện
  Q.setSetting('rules_version', String(RULES_VERSION));
  return Q.aggEmpty() || Q.finEmpty() ? 'agg' : false;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1000, minHeight: 640, backgroundColor: '#FAFAFA',
    title: `AccSoft ${app.getVersion()} – Phân tích sổ hạch toán`,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

Menu.setApplicationMenu(Menu.buildFromTemplate([
  { label: 'Tệp', submenu: [{ label: 'Mở nhật ký lỗi', click: () => log.dir() && shell.openPath(log.dir()) }, { role: 'reload', label: 'Tải lại' }, { type: 'separator' }, { role: 'quit', label: 'Thoát' }] },
  { label: 'Xem', submenu: [{ role: 'zoomIn', label: 'Phóng to' }, { role: 'zoomOut', label: 'Thu nhỏ' }, { role: 'resetZoom', label: 'Cỡ gốc' },
    { type: 'separator' }, { role: 'togglefullscreen', label: 'Toàn màn hình' }, { role: 'toggleDevTools', label: 'Công cụ phát triển' }] },
]));

process.on('uncaughtException', e => log.error('Lỗi không bắt được (main)', e));
process.on('unhandledRejection', e => log.error('Promise bị từ chối không xử lý (main)', e));
app.commandLine.appendSwitch('lang', 'en-GB'); // ô ngày hiển thị dd/mm/yyyy
app.whenReady().then(init).then(async needRecheck => {
  createWindow();
  // CSDL từ phiên bản cũ: tính lại bảng lỗi một lần
  if (needRecheck === 'agg') win.webContents.once('did-finish-load', () => exclusive(() => runTask('buildAgg', {}, 'Đang tổng hợp sổ số dư theo tháng để lập báo cáo nhanh (chỉ lần đầu)')).then(() => { log.info('Đã tạo bảng tổng hợp agg'); send('reload'); }).catch(e => log.error('Tạo bảng tổng hợp thất bại', e)));
  else if (needRecheck) win.webContents.once('did-finish-load', () => exclusive(() => runTask('recheck', {}, 'Đang rà soát lại dữ liệu theo bộ quy tắc mới')).then(() => { Q.setSetting('rules_version', String(RULES_VERSION)); log.info('Đã rà soát lại theo quy tắc phiên bản ' + RULES_VERSION); send('reload'); }).catch(e => { log.error('Nâng cấp CSDL thất bại', e); dialog.showErrorBox('AccSoft', firstLine(e.message) + '\n\nChi tiết: ' + log.file()); }));
}).catch(err => {
  log.error('Không khởi động được ứng dụng', err);
  dialog.showErrorBox('AccSoft – lỗi mở cơ sở dữ liệu', String(err && err.stack || err));
  app.quit();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
let walDone = false;
app.on('before-quit', e => { if (walDone || !dbFile) return; e.preventDefault(); walDone = true; try { const { DatabaseSync } = require('node:sqlite'); const d = new DatabaseSync(dbFile); d.exec('PRAGMA busy_timeout=5000; PRAGMA wal_checkpoint(TRUNCATE)'); d.close(); } catch { } app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
