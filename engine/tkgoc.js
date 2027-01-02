'use strict';
// Tồn kênh tài khoản gốc (nghĩa vụ cam kết cung cấp cho khách hàng – TK 3387.02) theo tháng, đúng bố cục mẫu: mỗi dòng = một chỉ tiêu (khoá = số dòng của mẫu),
// ô nhập tay (ô xanh dương của mẫu) lưu theo tháng; các dòng còn lại tính theo công thức mẫu. Đầu kỳ tháng sau mặc định lấy cuối kỳ tháng trước.
// Thuế: VAT = số × r/(1+r), tiêu thụ đặc biệt = (số − VAT) × e/(1+e); mặc định r = e = 0 như mẫu.
const r2 = v => Math.round((v || 0) * 100) / 100;
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const t = String(v ?? '').replace(/,/g, '').trim(); return t === '' ? 0 : +t || 0; };
// [dòng mẫu, STT, chỉ tiêu, mã (cột C), dòng nhóm]
const ROWS = [
  [3,"1","1. Account balance at the beginning of the Period","1",1],
  [4,"","- Par value corresponding to the outstanding account of customers at the beginning of the period (including original account and promotional account)","2",0],
  [5,"","- VAT","3",0],
  [6,"","- Excise Tax","4",0],
  [7,"","- Discount rate + average bonus","5",0],
  [8,"","- Discount + Bonus","6",0],
  [9,"1.1","Obligation to commit to provide to customers at the beginning of the period","7",1],
  [10,"","Openning Basic Balance of the period","8",1],
  [11,"","- Total basic balance of account before conversion","9",0],
  [12,"","- VAT","10",0],
  [13,"","- Excise Tax","11",0],
  [15,"","Openning promotion Balance of the period","12",1],
  [16,"","Data","13",0],
  [17,"","Voice","14",0],
  [18,"","SMS","15",0],
  [19,"","Amount","16",0],
  [20,"1.2","Obligation to commit to provide customers at the beginning of the redemption period","17",1],
  [21,"","Openning Basic Balance after conversion","18",1],
  [22,"","Openning promotion Balance after conversion","22",1],
  [23,"","Data","23",0],
  [24,"","Voice","24",0],
  [25,"","SMS","25",0],
  [26,"","Amount","26",0],
  [27,"2","Topup in account during the period","27",1],
  [28,"","Recharge in the period with scratch cards","28",0],
  [29,"","- Face value of the original account","29",0],
  [30,"","- VAT","30",0],
  [31,"","- Excise Tax","31",0],
  [32,"","- Discount rate, average bonus","32",0],
  [33,"","- Discounts, bonuses","33",0],
  [34,"","Recharge in the period with pincode","34",0],
  [35,"","- Face value of the original account","35",0],
  [36,"","- VAT","36",0],
  [37,"","- Excise Tax","37",0],
  [38,"","- Discount rate, average bonus","38",0],
  [39,"","- Discounts, bonuses","39",0],
  [40,"","Recharge in the period with topup, anypay","40",0],
  [41,"","- Face value of the original account","41",0],
  [42,"","- VAT","42",0],
  [43,"","- Excise Tax","43",0],
  [44,"","- Discount rate, average bonus","44",0],
  [45,"","- Discounts, bonuses","45",0],
  [46,"","Recharge in the period with e-wallet","46",0],
  [47,"","- Face value of the original account","47",0],
  [48,"","- VAT","48",0],
  [49,"","- Excise Tax","49",0],
  [50,"","- Discount rate, average bonus","50",0],
  [51,"","- Discounts, bonuses","51",0],
  [52,"","Direct recharge from another (activation kit; free according to the report;...)","52",0],
  [53,"","- Face value of the original account","53",0],
  [54,"","- VAT","54",0],
  [55,"","- Excise Tax","55",0],
  [56,"","- Discount rate, average bonus","56",0],
  [57,"","- Discounts, bonuses","57",0],
  [58,"2.1","Obligations committed to provide customers arising in the period","58",1],
  [59,"","Basic account arising in the period","59",1],
  [60,"","- Total balance of the principal account before conversion","60",0],
  [61,"","- VAT","61",0],
  [62,"","- Excise Tax","62",0],
  [64,"","Promotion account arising in the period","63",1],
  [65,"","Data","64",0],
  [66,"","Voice","65",0],
  [67,"","SMS","66",0],
  [68,"","Amount","67",0],
  [69,"2.2","Obligations committed to provide customers arising in the redemption period","68",1],
  [70,"","Basic account arising in the conversion period","69",1],
  [71,"","Promotion account arising in the conversion period","73",1],
  [72,"","Data","74",0],
  [73,"","Voice","75",0],
  [74,"","SMS","76",0],
  [75,"","Amount","77",0],
  [76,"3","Consumption that does not belong to the pay as you go group (games, household collection, add-on packages...)","78",1],
  [77,"","Consumption that does not belong to the pay as you go group (games, household collection, add-on packages...)","79",0],
  [78,"","- VAT","",0],
  [79,"","- Excise Tax","",0],
  [80,"","Conversion Rate","80",0],
  [81,"4","Telecom account consumption","81",1],
  [82,"4.1","Consumption pay as you go before redemption","82",1],
  [83,"","Consumption at the basic account","83",1],
  [84,"","Deduct for basic accounts for use pay-as-you-go","84",0],
  [85,"","- VAT","85",0],
  [86,"","- Excise Tax","86",0],
  [87,"","Consumption at the promotion account","87",1],
  [88,"","Data","88",0],
  [89,"","Voice","89",0],
  [90,"","SMS","90",0],
  [91,"","Amount","91",0],
  [92,"4.2","Consumption pay as you go after redemption","92",1],
  [93,"","Conversion Factor","92A",1],
  [94,"","Consumption at the original account","93",1],
  [95,"","Trừ TKG pay as you go","94",0],
  [96,"","Consumption at the promotional account","97",1],
  [97,"","Data","98",0],
  [98,"","Voice","99",0],
  [99,"","SMS","100",0],
  [100,"","Amount","101",0],
  [101,"5","Balance at the end of the period","102",1],
  [102,"","- Par value corresponding to the outstanding account of customers at the beginning of the period (including original account and promotional account)","103",0],
  [103,"","- VAT","104",0],
  [104,"","- Excise Tax","105",0],
  [105,"","- Discount rate + average bonus","106",0],
  [106,"","- Discount + Bonus","107",0],
  [107,"5.1","Obligation to commit to provide to customers at the end of the period","108",1],
  [108,"","Original account balance at the end of the period","109",1],
  [109,"","- Total balance of the principal account before conversion","110",0],
  [110,"","- VAT","111",0],
  [111,"","- Excise Tax","112",0],
  [112,"","Residual End-of-Term Promotion","113",1],
  [113,"","Data","114",0],
  [114,"","Voice","115",0],
  [115,"","SMS","116",0],
  [116,"","Amount","117",0],
  [117,"5.2","Obligation to commit to provide customers at the end of the redemption period","118",1],
  [118,"","Original account balance at the end of the conversion period","119",1],
  [119,"","- Total balance of the principal account before conversion","120",0],
  [120,"","- VAT","121",0],
  [121,"","- Excise Tax","122",0],
  [122,"","Balance of Promotional Account at the end of the conversion period","123",1],
  [123,"","Data","124",0],
  [124,"","Voice","125",0],
  [125,"","SMS","126",0],
  [126,"","Amount","127",0]
];
// ô nhập tay theo tháng (ô xanh dương) + tham số thuế suất
const IN = [3, 7, 11, 16, 17, 18, 19, 28, 29, 30, 31, 33, 41, 47, 50, 53, 65, 66, 67, 68, 77, 84, 88, 89, 90, 91]; // đúng các ô xanh dương của mẫu (+ (1) đầu kỳ: mặc định = cuối kỳ tháng trước)
const PAR = [44, 56]; // hằng số trong mẫu (ô trắng): tỷ lệ chiết khấu topup / nạp trực tiếp – sửa ở khối Tham số
const OPT = [28]; // ô xanh nhưng để trống thì tính theo công thức: (28) = (29) − (30) − (31) − (33)
const PCT = new Set([7, 38, 44, 50, 56, 32, 80, 93, 105]); // dòng tỷ lệ
// mặc định lấy từ tháng trước: đầu kỳ = cuối kỳ
const CARRY = { 3: 101, 7: 105, 11: 109, 16: 113, 17: 114, 18: 115, 19: 116 };
const DEFV = { 44: 0, 56: 1 };
const HOW = { 3: 'Đầu kỳ sau quy đổi = cuối kỳ tháng trước (5)', 7: 'Tỷ lệ chiết khấu + bonus bình quân tháng n−1 (mặc định = (106) tháng trước)', 11: 'Tồn TK gốc tất cả khách hàng tại thời điểm chốt', 21: '=(8) × (1) / (7)', 22: '=(12) × (1) / (7)',
  27: '=(28)+(34)+(40)+(46)+(52)', 28: 'Nạp thẻ cào sau chiết khấu (chi tiết thẻ nạp); để trống = (29)−(30)−(31)−(33)', 34: '=(35)−(36)−(37)−(39)', 40: '=(41)−(42)−(43)−(45)', 46: '=(47)−(48)−(49)−(51)', 52: '=(53)−(54)−(55)−(57)', 58: '=(59)+(63)', 70: '=(59) × (27) / (58)', 71: '=(63) × (27) / (58)',
  76: '=((79) − VAT − TTĐB) × (80)', 80: '=((1)+(27)) / ((8)+(12)+(59)+(63))', 92: '=(93)+(97)', 95: '=(83) × (92A)', 101: '=(1)+(27)−(78)−(81)', 105: 'Chiết khấu bình quân = Σ chiết khấu / Σ mệnh giá', 109: '=(2)+(29)+(35)+(41)+(47)+(53)−(84)−(79)',
  119: '=(110) × (102) / (108)', 16: 'Số lưu lượng × đơn giá KD quy ước', 65: 'Số lưu lượng × đơn giá KD quy ước', 88: 'Số lưu lượng × đơn giá KD quy ước' };

function calc(inp, prev) {
  const v = {}, I = k => (inp && inp[k] !== undefined && inp[k] !== '' && inp[k] !== null) ? num(inp[k]) : (prev && CARRY[k] ? prev[CARRY[k]] : DEFV[k] !== undefined ? DEFV[k] : 0);
  const src = {}; for (const k of [...IN, ...PAR]) { v[k] = I(k); src[k] = inp && inp[k] !== undefined && inp[k] !== '' && inp[k] !== null ? 'in' : prev && CARRY[k] ? 'carry' : 'def'; }
  const vr = num(inp && inp.vat), er = num(inp && inp.exc), VAT = b => vr ? b * vr / (1 + vr) : 0, EXC = (b, t) => er ? (b - t) * er / (1 + er) : 0, D = (a, b) => b ? a / b : 0;
  v[4] = v[11]; v[5] = VAT(v[4]); v[6] = EXC(v[4], v[5]); v[8] = (v[4] - v[5]) * v[7];
  v[12] = VAT(v[11]); v[13] = EXC(v[11], v[12]); v[10] = v[11] - v[12] - v[13]; v[15] = v[16] + v[17] + v[18] + v[19]; v[9] = v[10] + v[15];
  v[21] = D(v[10] * v[3], v[9]); v[22] = D(v[15] * v[3], v[9]); for (const k of [23, 24, 25, 26]) v[k] = D(v[k - 7] * v[3], v[9]); v[20] = v[21] + v[22];
  if (src[28] !== 'in') { v[28] = v[29] - v[30] - v[31] - v[33]; src[28] = 'calc'; }
  v[35] = num(inp && inp[35]); v[38] = num(inp && inp[38]); v[32] = D(v[33], v[29] - v[30] - v[31]); /* pincode: mẫu không có ô nhập – giữ số cũ nếu đã lưu */
  v[36] = VAT(v[35]); v[37] = EXC(v[35], v[36]); v[39] = (v[35] - v[36]) * v[38]; v[34] = v[35] - v[36] - v[37] - v[39];
  for (const b of [41, 47, 53]) { v[b + 1] = VAT(v[b]); v[b + 2] = EXC(v[b], v[b + 1]); v[b + 4] = (v[b] - v[b + 1]) * v[b + 3]; v[b - 1] = v[b] - v[b + 1] - v[b + 2] - v[b + 4]; }
  v[27] = v[28] + v[34] + v[40] + v[46] + v[52];
  v[60] = v[29] + v[35] + v[41] + v[47] + v[53]; v[61] = v[30] + v[36] + v[42] + v[48] + v[54]; v[62] = v[31] + v[37] + v[43] + v[49] + v[55]; v[59] = v[60] - v[61] - v[62];
  v[64] = v[65] + v[66] + v[67] + v[68]; v[58] = v[59] + v[64];
  v[70] = D(v[59] * v[27], v[58]); v[71] = D(v[64] * v[27], v[58]); for (const k of [72, 73, 74, 75]) v[k] = D(v[k - 7] * v[27], v[58]); v[69] = v[70] + v[71];
  v[80] = D(v[3] + v[27], v[10] + v[15] + v[59] + v[64]); v[78] = VAT(v[77]); v[79] = EXC(v[77], v[78]); v[76] = (v[77] - v[78] - v[79]) * v[80];
  v[85] = VAT(v[84]); v[86] = EXC(v[84], v[85]); v[83] = v[84] - v[85] - v[86]; v[87] = v[88] + v[89] + v[90] + v[91]; v[82] = v[83] + v[87];
  v[93] = v[80]; v[95] = v[83] * v[93]; v[94] = v[95]; for (const k of [97, 98, 99, 100]) v[k] = v[k - 9] * v[93]; v[96] = v[97] + v[98] + v[99] + v[100]; v[92] = v[94] + v[96]; v[81] = v[92];
  v[101] = v[3] + v[27] - v[76] - v[81];
  v[109] = v[4] + v[29] + v[35] + v[41] + v[47] + v[53] - v[84] - v[77]; v[110] = VAT(v[109]); v[111] = EXC(v[109], v[110]); v[108] = v[109] - v[110] - v[111];
  v[102] = v[109]; v[103] = VAT(v[102]); v[104] = EXC(v[102], v[103]); v[105] = D(v[8] + v[33] + v[39] + v[45] + v[51] + v[57], v[4] + v[29] + v[35] + v[41] + v[47] + v[53]); v[106] = v[102] * v[105];
  for (const k of [113, 114, 115, 116]) v[k] = v[k - 97] + v[k - 48] - v[k - 25]; v[112] = v[113] + v[114] + v[115] + v[116]; v[107] = v[108] + v[112];
  v[119] = D(v[109] * v[101], v[107]); v[120] = VAT(v[119]); v[121] = EXC(v[119], v[120]); v[118] = v[119] - v[120] - v[121];
  for (const k of [123, 124, 125, 126]) v[k] = D(v[k - 10] * v[101], v[107]); v[122] = v[123] + v[124] + v[125] + v[126]; v[117] = v[118] + v[122];
  // bút toán: dư đầu 3387.02; Nợ 3387.01 / Có 3387.02 = nạp trong kỳ; Nợ 3387.02 = tiêu dùng; Có 3387.03 = (78); Có 511 = (92); dư cuối
  const je = { open: v[3], topup: v[27], use: v[76] + v[81], other: v[76], rev: v[92], close: v[101] };
  return { v, src, je };
}

function make(db, all, get) {
  db.exec(`CREATE TABLE IF NOT EXISTS tkg_m (ym TEXT PRIMARY KEY, inp TEXT, at TEXT, src TEXT)`);
  const rowsAll = () => all(`SELECT ym, inp, at, src FROM tkg_m ORDER BY ym`).map(r => ({ ...r, inp: JSON.parse(r.inp || '{}') }));
  // tính lần lượt các tháng (tháng sau lấy đầu kỳ từ cuối kỳ tháng trước liền kề)
  // draft: { ym: { dòng: giá trị | null } } – xem trước số liệu đang sửa, không lưu
  function series(draft) { const L = rowsAll(), out = []; let prev = null, pym = null;
    if (draft) { for (const [ym, ch] of Object.entries(draft)) { if (!/^\d{4}-\d\d$/.test(ym)) continue; let r = L.find(x => x.ym === ym); if (!r) { r = { ym, inp: {}, sv: {}, draft: true }; L.push(r); } else { r.sv = r.inp; r.inp = { ...r.inp }; }
      for (const [k, v] of Object.entries(ch || {})) { if (v === null || v === '') delete r.inp[k]; else r.inp[k] = num(v); } } L.sort((a, b) => a.ym.localeCompare(b.ym)); }
    for (const r of L) { const [y, m] = pym ? pym.split('-').map(Number) : [0, 0], nx = pym ? (m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`) : null;
      const c = calc(r.inp, nx === r.ym ? prev : null); out.push({ ym: r.ym, at: r.at, file: r.src, inp: r.inp, sv: r.sv || r.inp, draft: !!r.draft, ...c }); prev = c.v; pym = r.ym; }
    return out; }
  function report(o = {}) { const S = series(o.draft), years = [...new Set(S.filter(x => !x.draft || o.year === x.ym.slice(0, 4)).map(x => x.ym.slice(0, 4)))].sort().reverse(), year = o.year && years.includes(o.year) ? o.year : years[0] || String(new Date().getFullYear());
    const months = S.filter(x => x.ym.startsWith(year)), last = S.at(-1);
    return { rows: ROWS, inputs: IN, params: PAR, opt: OPT, pct: [...PCT], carry: CARRY, how: HOW, years, year, months, last: last ? { ym: last.ym, v: last.v } : null, all: S.filter(x => !x.draft).map(x => x.ym) }; }
  // m: { ym: { dòng: giá trị | null (xoá ⇒ mặc định) , vat, exc } }
  function save(m) { const st = db.prepare(`INSERT INTO tkg_m(ym, inp, at, src) VALUES(?,?,?,?) ON CONFLICT(ym) DO UPDATE SET inp=excluded.inp, at=excluded.at`);
    for (const [ym, ch] of Object.entries(m || {})) { if (!/^\d{4}-\d\d$/.test(ym)) continue; const cur = (get(`SELECT inp FROM tkg_m WHERE ym=?`, ym) || {}).inp, o = JSON.parse(cur || '{}');
      for (const [k, v] of Object.entries(ch || {})) { if (v === null || v === '') delete o[k]; else o[k] = num(v); }
      st.run(ym, JSON.stringify(o), new Date().toISOString().slice(0, 19).replace('T', ' '), (get(`SELECT src FROM tkg_m WHERE ym=?`, ym) || {}).src || 'nhập tay'); }
    return series().length; }
  function remove(ym) { return db.prepare(`DELETE FROM tkg_m WHERE ym=?`).run(ym).changes; }
  // nạp từ file mẫu: sheet có cột "How to calculate"; mỗi cột tháng có ngày ở dòng tiêu đề; lấy các ô nhập tay theo mã cột C (dự phòng: đúng số dòng mẫu)
  function importAoa(aoa, file) {
    const hi = aoa.findIndex((r, i) => i < 15 && (r || []).some(c => /how\s*to\s*calculate/i.test(String(c))) && (r || []).some(c => /^target$/i.test(String(c).trim())));
    if (hi < 0) throw new Error(`${file || 'File'}: không thấy dòng tiêu đề "Target" / "How to calculate" của mẫu tồn kênh tài khoản gốc`);
    const H = aoa[hi], iB = H.findIndex(c => /^target$/i.test(String(c).trim())), iC = iB + 1, iD = H.findIndex(c => /how\s*to\s*calculate/i.test(String(c)));
    const cols = []; for (let c = iD + 1; c < H.length; c++) { const v = H[c]; let ym = '';
      if (typeof v === 'number' && v > 30000 && v < 80000) ym = new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 7);
      else { const t = String(v ?? '').trim(); let mm = t.match(/^(\d{4})[-/.](\d{1,2})/); if (mm) ym = `${mm[1]}-${mm[2].padStart(2, '0')}`; else if ((mm = t.match(/^(\d{1,2})[-/.](\d{4})$/) || t.match(/^\d{1,2}[-/.](\d{1,2})[-/.](\d{4})/))) ym = mm.length === 3 ? `${mm[2]}-${mm[1].padStart(2, '0')}` : ''; }
      if (ym) cols.push([c, ym]); }
    if (!cols.length) throw new Error('Không thấy cột tháng (ngày ở dòng tiêu đề, cạnh cột "How to calculate")');
    const code2row = new Map(ROWS.filter(r => r[3]).map(r => [r[3], r[0]])), rowAt = new Map();
    aoa.forEach((r, i) => { if (i <= hi) return; const c = String((r || [])[iC] ?? '').trim(); if (c && code2row.has(c) && !rowAt.has(code2row.get(c))) rowAt.set(code2row.get(c), i); });
    const m = {}; for (const [c, ym] of cols) { const o = {}; let any = false;
      for (const k of [...IN, ...PAR]) { const i = rowAt.has(k) ? rowAt.get(k) : hi + k - 2, v = (aoa[i] || [])[c]; if (v === '' || v == null || isNaN(num(v))) continue; o[k] = num(v); any = true; }
      if (any) m[ym] = o; }
    if (!Object.keys(m).length) throw new Error('File không có số liệu ô nhập');
    const st = db.prepare(`INSERT INTO tkg_m(ym, inp, at, src) VALUES(?,?,?,?) ON CONFLICT(ym) DO UPDATE SET inp=excluded.inp, at=excluded.at, src=excluded.src`), at = new Date().toISOString().slice(0, 19).replace('T', ' ');
    for (const [ym, o] of Object.entries(m)) st.run(ym, JSON.stringify(o), at, file || '');
    return { months: Object.keys(m).sort(), n: Object.keys(m).length }; }
  return { report, save, remove, importAoa, series };
}
module.exports = { make, calc, ROWS, IN, PAR };
