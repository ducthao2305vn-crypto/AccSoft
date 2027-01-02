---
name: accsoft
description: Phát triển, sửa lỗi, kiểm thử và phát hành AccSoft — ứng dụng desktop Electron + SQLite rà soát rủi ro hạch toán (dữ liệu ERP Export_Accounts_DuLieuHachToan của Viettel Timor). Dùng khi thêm/sửa quy tắc rà soát lỗi, phân tích tuổi nợ/tồn kho/335/242, báo cáo, giao diện, hiệu năng dữ liệu lớn, hoặc ra phiên bản/Release mới.
---

# AccSoft – hướng dẫn làm việc

Người dùng: chuyên gia tài chính/kiểm toán, giao tiếp tiếng Việt, ngắn gọn, chỉ thẳng nếu họ sai.
Mục đích phần mềm: **quản trị rủi ro khi nhân viên hạch toán**, kèm bộ báo cáo tài chính lập tự động (mục "Báo cáo tài chính").

## Kiến trúc
| File | Vai trò |
|---|---|
| `main.js` | Tiến trình chính Electron: IPC, hộp thoại, sao lưu/khôi phục, PDF, mail. Mọi truy vấn đi qua `qa(name,...args)` tới `engine/qworker.js`, **không** chạy SQL trên main (tránh treo). IPC `q` chỉ cho phép tên trong mảng `READ` / `WRITE`. |
| `engine/worker.js` | Tác vụ ghi chạy trong worker_threads: `import` (exceljs stream / csv-parse, lô 5000), `finalize` (mode `replace`/`merge`), `analyze` (chạy quy tắc theo kỳ), `enrich`, `opening` (số dư đầu kỳ), `buildAgg`, xoá tháng/lần nạp. |
| `engine/qworker.js` | Worker đọc thường trực, gọi `engine/queries.js`. |
| `engine/db.js` | Lược đồ SQLite (`node:sqlite`, WAL). `COLS` = ánh xạ cột ERP → cột `entries`; cột thiếu tự `ALTER TABLE`. Bảng `agg` tổng hợp sẵn TK 5–8 (bỏ 911, bỏ OPENING_BALANCE). |
| `engine/rules.js` | 37 quy tắc theo dòng (`RULES` {k,s:H/M/L,n,d,fix,f}) + `GROUP` staff/audit, `AUDIT_WHY`, ngưỡng `CFG`/`setConfig`, `RULES_VERSION`. |
| `engine/queries.js` | Truy vấn báo cáo: overview, errors, aging (FIFO, gom SQL 2 phía), inventory, pl/plRange/plTrend (từ `agg`), cost, ledger (drill-down), thresholds, backup. |
| `engine/fin.js` | Báo cáo tài chính: Bảng cân đối số phát sinh, B01, B02, B03 (Thông tư 99/2025). |
| `engine/accrual.js` | Đối chiếu trích trước – huỷ trích 335. |
| `engine/deep.js` | Phân tích chuyên sâu: recurring, variance, accruals (335), prepaid (242), benford, staff, vendors, fx. |
| `engine/reports.js` | Xuất Excel, nội dung mail, `ruleInfo()`. |
| `index.html` + `app.js` | Giao diện (TLM Design, cam #FA4700 chủ đạo, Chart.js). Mỗi trang là `<section id>` + hàm trong `VIEWS`. Nhấn đúp số liệu → `openLedger(title, sub, spec, nat)`. |
| `preload.js` | `window.api.*`. |
| `scripts/bundle.js` | esbuild → `out/`; electron-builder đóng gói `out/`. |

DB: `<thư mục app>/AccSoft_Data/accsoft.db` (portable: `PORTABLE_EXECUTABLE_DIR`). Log: `AccSoft_Data/logs/`. Sao lưu: `AccSoft_Data/backups` (giữ 10 bản). Không commit `AccSoft_Data`.

## Hiệu năng dữ liệu lớn (v3.9–4.1) – bắt buộc giữ
Người dùng có 1,1–1,5 triệu dòng (2015 → nay, còn tăng) và hàng trăm nghìn tới hàng triệu cảnh báo. **Mọi tính năng mới phải chạy được ở quy mô này.**

**Mục tiêu đo trên 1,3 triệu dòng / 3 triệu cảnh báo:**

| Thao tác | Mục tiêu |
|---|---|
| Mở app đến khi thấy Tổng quan | ~1,5 s |
| Mở trang lần đầu | ≤ 2,5 s |
| Mở lại trang | ≤ 0,5 s |
| Báo cáo tài chính | ≤ 0,2 s |
| Phân tích 1 tháng | ~15 s |
| Phân tích toàn bộ | ~140 s (song song) |

### Nguyên tắc
1. **Không quét `entries` hoặc `errors` để đếm hay tổng hợp khi đã có bảng tổng hợp.** Các bảng sẵn có:

   | Bảng | Nội dung | Dựng / cập nhật ở đâu |
   |---|---|---|
   | `agg` | P&L, doanh thu – chi phí theo tháng × TK × bộ phận × khoản mục | `rebuildAgg` |
   | `fin_mv`, `fin_pmv`, `fin_close` | Sổ số dư tháng cho BCTC | `rebuildFin`, gọi trong `rebuildAgg` |
   | `ent_sum` | Bút toán theo tháng × người nhập: n, nx (không tính số dư đầu kỳ), docs, dmin/dmax | `rebuildAgg` |
   | `err_sum` | Cảnh báo theo tháng × quy tắc × mức × trạng thái × người nhập × bộ phận | `rebuildErrSum(db, from, to)` sau phân tích (chỉ các tháng trong kỳ); `setReviews` cộng trừ tại chỗ |
   | `err_ent` | Số dòng có lỗi / có lỗi mức H–M theo tháng × người nhập | cùng `rebuildErrSum` |
   | `err_doc` | Lỗi theo chứng từ × tháng × người nhập × bộ phận × trạng thái × nhóm (n, high, rules, eid) | `rebuildErrSum`; `setReviews` gọi `refreshErrDoc(docs)` |

   - `syncErrSum` tự dựng lại khi `settings.err_sum_n` khác `count(errors)`.
   - Khi khởi động, `aggEmpty()` kiểm tra thiếu hoặc lệch → chạy task nền `buildAgg`, không khoá cửa sổ.
   - **Không** gọi `rebuildErrSum` trong `open()`: chậm, khoá cửa sổ.
   - Thêm thống kê mới thì mở rộng các bảng này; đừng viết `GROUP BY` trên entries hoặc errors trong truy vấn trang.
2. **Bảng `errors` ghi sẵn `ym, u, dept, doc, st`:**
   - Ghi khi chèn: `insErrFull` cho quy tắc từng dòng; `insErr` (INSERT … SELECT) cho quy tắc toàn cục.
   - `fillErrCols()` bổ sung các dòng còn trống.
   - Lọc lỗi bằng `EINC + RV('er')`; chỉ nối `entries` khi lọc theo TK, số tiền hoặc chữ (`where().from`).
   - Trang danh sách: lấy id theo trang trước (sắp xếp theo sev/rule/user/st/doc) rồi mới nối dữ liệu chi tiết.
   - Tổng số dòng lấy từ `err_sum` qua `sumWhere(f)`, trả null nếu bộ lọc cần dữ liệu chi tiết.
   - `errorGroups` dùng `err_doc` khi bộ lọc chỉ gồm user/month/dept/status/statusIn/group; lọc khác thì gom trực tiếp. Kiểm tra: so `{...}` với `{..., minSev:'L'}` (ép đi nhánh cũ), kết quả phải khớp từng dòng.
3. **Chỉ mục:**
   - Chỉ mục lỗi khai báo trong `ERR_IDX`. Phân tích kỳ trên 200k dòng thì `dropErrIndexes` trước, `createErrIndexes` sau; kỳ nhỏ giữ nguyên.
   - Chỉ mục `entries` cần có: `ix_e_ym`, `ix_e_ym_imp` (để `months()` đếm theo chỉ mục), `ix_e_dup(acc_debit, acc_credit, amount)` (quy tắc trùng), `ix_e_accd`, `ix_e_accc`, `ix_e_doc`.
   - Lọc TK theo khoảng (`acc>='335' AND acc<'336'`), không dùng `LIKE`.
4. **Phân tích:**
   - `analyze()` (async) chia khoảng id cho K = số nhân − 1 (tối đa 6) luồng phụ chạy task `scan`. Luồng phụ mở DB với `{light: true}`, chỉ đọc, gửi `errs` về; luồng chính ghi.
   - Quy tắc toàn cục khi phân tích theo kỳ phải giới hạn theo kỳ. Ví dụ DUPLICATE: dựng bảng tạm `dk` gồm các khoá (TK Nợ, TK Có, số tiền) của dòng trong kỳ; `dg` gom trước `nd` và `ds` (danh sách chứng từ); duyệt từ dòng trong kỳ (`entries e CROSS JOIN dg`).
   - Mỗi bước có nhãn tiến độ "Quy tắc toàn cục: …".
5. **Nhóm worker truy vấn (`main.js`):**
   - `qPool` gồm 2–3 `qworker`. Hàng đợi `qQueue`. Bộ nhớ đệm `qCache` chỉ cho tên trong `READ`; xoá khi có truy vấn ghi hoặc task ghi xong (`invalidateQueries`). `qInflight` gộp các truy vấn trùng đang chạy.
   - `warmJob()` chỉ chạy khi còn ít nhất 2 luồng rảnh. `WARM` gồm overview, errorFacets, report, pl…, cộng thêm aging/inventory/todo theo tham số mặc định của giao diện. Nếu đổi mặc định ô chọn trên giao diện thì sửa `WARM` theo.
   - Khoá cache `qKey()` bỏ các ô lọc trống, nên `{group:''}` dùng chung kết quả với `{}`.
   - Truy vấn đọc mới **phải** thêm vào `READ`; nếu không, nó bị coi là truy vấn ghi và xoá cache.
   - Debug: `ACCSOFT_QDEBUG=/tmp/q.log` ghi thời gian từng truy vấn, số việc trong hàng đợi, số luồng bận.
6. **Giao diện:**
   - Gọi truy vấn bằng `aq()` (đếm phần để vẽ thanh tiến độ). **Không** khai báo lại `api`: trùng biến của contextBridge làm hỏng toàn bộ app.js.
   - Chuyển trang hoặc tab nặng thì bọc trong `loadWith(key, sec, fn)` để có thanh tiến độ (ước lượng theo `pageMs` trong localStorage).
   - Không vẽ quá 1.000 dòng (`tbl()` tự cắt). Bảng có ô nhập phải phân trang và có ô tìm (`mkTable`): hàng nghìn ô nhập làm treo giao diện 10–20 giây.

### Đo hiệu năng (`scripts/bench/`)
- `node scripts/bench/queries.js [db]`: thời gian lạnh từng truy vấn chính; dòng vượt 1 s có dấu ⚠.
- `node scripts/bench/analyze.js '{"from":"2026-10","to":"2026-10"}' [db]`: mốc thời gian từng bước phân tích.
- `node scripts/bench/make-big-db.js <db-thử> [N]`: nhân đôi dữ liệu (lùi N năm) để tạo dữ liệu thử lớn. **Chỉ chạy trên bản sao.**
  - Sau đó chạy `analyze.js '{}'` và `rebuildAgg`.
- Đo giao diện bằng Playwright Electron (`xvfb-run -a`):
  - Đợi `.content>section:not(.hide)` hết class `loading` và `#pageLoad` có class `hide`, rồi đo từng trang hai vòng (lạnh / có cache).
  - Nếu có thời gian chờ mà không có truy vấn nào (xem bằng `ACCSOFT_QDEBUG`), nguyên nhân là phía giao diện. Dùng CDP `Profiler` để tìm hàm tốn thời gian (thường là bảng quá nhiều phần tử).
- Kiểm tra tính đúng sau tối ưu:
  - `sum(err_sum.n) = count(errors)` và phép EXCEPT giữa hai cách nhóm cho 0 dòng lệch.
  - Số cảnh báo theo quy tắc trước và sau phải bằng nhau.
  - BCTC: tổng Nợ = tổng Có, B01 `diff` = 0, B03 `check` = 0.

## Quy ước nghiệp vụ (bắt buộc giữ)
- Công nợ / tồn kho: **TK Nợ ↔ đối tượng Nợ (partner_debit), TK Có ↔ đối tượng Có (partner_credit)**. Dùng `sidePairs`.
- Phải thu: 131/136/1388/141. Phải trả: 331/335/336/334/3388. Tồn kho: 151–158, trừ 154.
- 331 theo hợp đồng, 1411 theo đề nghị tạm ứng, 335 theo đối tượng × khoản mục.
- Import **không** phân tích. Phân tích riêng bằng nút "Phân tích dữ liệu" theo kỳ rà soát (tháng/quý/năm). Trạng thái lưu ở `months.analyzed_ver`.
- Dòng `source_table='OPENING_BALANCE'` (TK giả `OB`) không bao giờ là lỗi và không vào `agg`.
- Trạng thái và ghi chú lỗi lưu ở `reviews` theo `err_key`, giữ qua các lần phân tích lại.
- Dữ liệu thật: RateToVND = 0 nên kiểm tra tỷ giá báo "không có dữ liệu".

## Báo cáo tài chính (v3.5–3.7, `engine/fin.js`)
- **Văn bản áp dụng:** Thông tư **99/2025/TT-BTC**, thay Thông tư 200 từ năm tài chính 2026. Người dùng có thể gọi nhầm là "Thông tư 49"; nếu vậy thì nói thẳng là nhầm.
  - Tên mẫu: B01-DN "Báo cáo tình hình tài chính", B02-DN "Kết quả hoạt động kinh doanh", B03-DN "Lưu chuyển tiền tệ".
  - Mã số B03 theo cấu trúc chuẩn: 01–07, 20, 21–27, 30, 31–36, 40, 50, 60, 61, 70.
  - Chưa đối chiếu được với nguyên văn Thông tư 99 (mạng chặn). Nếu người dùng gửi mẫu chuẩn thì chỉnh lại theo mẫu đó.
- **Sổ số dư tổng hợp (v4.0, `db.rebuildFin`)**:
  - Bảng `fin_mv(ym, acc, name, dr, cr)`, `fin_pmv(ym, a3, p, v)` và `fin_close(ym, acc, ob, dr, cr, cb)` (luỹ kế mọi tháng liên tục).
  - Được dựng lại trong `rebuildAgg`, tức sau mỗi lần nạp/xoá dữ liệu: chỉ tính lại phát sinh các tháng thay đổi, rồi cộng dồn lại toàn bộ `fin_close` trong JS.
  - BCTC đọc số đầu kỳ bằng `closeAt(prevYm(from))` và phát sinh từ `fin_mv`; **không quét bảng entries**, trừ B03 (dòng tiền theo TK đối ứng, có chỉ mục).
  - BCTC dùng **mọi tháng** (INC = '1', plBy với allMonths = true).
  - Khi CSDL chưa có sổ, lúc khởi động tự chạy `buildAgg`. `finStatus` trả trạng thái sổ.
- **Hàm dữ liệu:**
  - `make(all, okYm, INC, plRange)` tạo các hàm báo cáo; queries xuất ra `finTrial`, `finBalance`, `finIncome`, `finCash` (đã có trong mảng READ).
- **`trial(from,to,level)` – bảng cân đối số phát sinh:**
  - Số đầu kỳ = luỹ kế mọi bút toán có `ym < from` (gồm cả số dư đầu kỳ nhập từ file mẫu với TK giả `OB`). Không có dữ liệu trước kỳ thì bằng 0 và `hasOpening=false`.
  - `level` 1 là TK cấp 1 (3 số), 0 là TK chi tiết. Tên TK lấy từ bảng `L1`.
- **`balanceSheet` – B01:**
  - Danh sách `L` gồm `[mã, tên, hàm(w), cấp, các mã con]`; `w` = 'cb' (cuối kỳ) hoặc 'ob' (đầu kỳ, tức cuối tháng trước `from`).
  - Công nợ 131/331/138/338/141/136/336 tách dư Nợ / dư Có theo đối tượng bằng `partnerSplits`.
  - Số dư còn lại của TK loại 5–9 đưa vào mã 421b. TK OB là dòng riêng.
  - Trả về `diff` (phải bằng 0) và `unmapped` (TK chưa gán chỉ tiêu). Thêm TK mới thì thêm vào cả `L` và tập `used`.
- **`income` – B02:** dùng lại `plRange` (bảng `agg`, không tính 911). Có kỳ so sánh `cmpFrom/cmpTo`.
- **`cashFlow` – B03:**
  - Tiền = TK 111–113. Mỗi khoản thu/chi tiền được phân loại theo TK đối ứng qua bảng `IN`/`OUT` (regex, quy tắc đầu tiên khớp được áp dụng); chuyển tiền giữa các TK tiền bị loại.
  - Phương pháp gián tiếp: lợi nhuận trước thuế + khấu hao (biến động 214) + dự phòng − doanh thu tài chính + biến động vốn lưu động lấy từ bảng cân đối số phát sinh. **Mã 07 là số cân đối** để mã 20 bằng dòng tiền thực tế.
  - Kiểm tra: `check` = 50 + 60 + 61 − tiền cuối kỳ phải bằng 0.
- **Giao diện (`vFin` trong `app.js`):**
  - Các tab tb/bs/pl/cf; B03 có nút chuyển trực tiếp/gián tiếp (`FP.cfm`).
  - Kỳ báo cáo `FP.mode`: m (tháng), q (quý), y (năm), ytd (luỹ kế đầu năm), r (khoảng tháng); mode suy ra `from/to`. Kỳ chưa đủ tháng được cắt đến tháng cuối có dữ liệu (`partial`).
  - So sánh B02: cùng kỳ năm trước = lùi 12 tháng; kỳ liền trước = lùi N tháng (m: 1, q: 3, y/ytd: 12), luôn cùng số tháng.
  - Nhấn đúp chỉ tiêu B02 mở `openLedger` kind 'pl'.
- **`notes` – B09:**
  - Danh sách `sections`, mỗi mục có `code` (V.x, VI.x), `title`, `type`:
    - 'mov': `mov(pres, nat)` lấy từ bảng CĐSPS chi tiết, gồm đầu kỳ / tăng / giảm / cuối kỳ (`nat` −1 cho TK dư Có).
    - 'top': 10 đối tượng dư lớn nhất qua `partnerTop`; một truy vấn gom sẵn 131/331 để nhanh.
    - 'kv': cặp tên – giá trị.
  - Văn bản phần I–IV, VII lưu trong `settings` khoá `b09Info` (getB09Info/setB09Info); mặc định ở hàm `b09Def()` trong `app.js`.
  - Kiểm tra: V.1 = mã 110, V.3 = 131, V.12 = 311 trên B01.
- **Excel:** IPC `report:fin` gọi `reports.finBook(tb, bs, pl, o, cf)`, tạo 8 sheet: CDSPS, B01-DN, B02-DN, B03 trực tiếp, B03 gián tiếp, B09-DN, B03 phân loại, Thông tin.
- **Kiểm thử:**
  - Gọi `require('./engine/queries')(db)` với DB chỉ đọc.
  - Kiểm tra: tổng Nợ = tổng Có (đầu kỳ, phát sinh, cuối kỳ); B01 `diff` ≈ 0 và `diffOb` ≈ 0; B03 `check` ≈ 0; bản gián tiếp cộng ra đúng mã 20.
- **Chưa có:** tách ngắn hạn/dài hạn theo kỳ hạn; lãi vay đã trả (mã 04) đang suy từ 635/3351; ảnh hưởng tỷ giá (mã 61) theo 413 (RateToVND trong dữ liệu đều bằng 0).

## Danh mục đối tượng & phân tích theo nhóm (v4.7, `engine/partners.js`)
### Phòng ban = Department Sub (v4.29.2)
- Báo cáo chi phí theo phòng ban (`DIMS.dept`) và trường điều chỉnh `dept` dùng cột **department_sub** (phòng ban ngân sách), không dùng `department` (phòng ban hạch toán).
- `deptSources` liệt kê tên ở cả hai cột để ánh xạ.

### Bổ sung cột cho dữ liệu cũ (v4.29.1)
- `worker.enrichFile` (nút "Bổ sung thông tin" ở Quản lý dữ liệu) cập nhật bằng `coalesce` các cột product/uom/locator/dist/rate/group_cost/services/location/project/period/plate.
- `SRC` khai báo dạng mảng tên cột thì so khớp không phân biệt hoa thường và lấy cột đầu tiên có giá trị (`normalize`).
- Khi thêm cột mới vào COLS/SRC, nhớ thêm cột đó vào `enrichFile` để dữ liệu đã nạp được bổ sung mà không cần nạp lại.

### Chi phí theo vị trí / xe / phòng ban (v4.29, `engine/loccost.js` dùng chung)
- v4.30: vị trí/xe sắp khoản mục → mã, dòng cộng `data-dsub` + tổng `data-dtot`; lọc `dmG_<d>` (khoản mục) và `dK_<d>` (giá trị, `DIMF.key`). Nhấn đúp ô Tổng → `dimDetail` với `k:null` = mọi giá trị (`loccost.detail` key==null, giới hạn 30000 dòng).
- `DIMS`: `location` (e.location, field_adj 'location'), `plate` (e.plate, 'plate'), `dept` (e.department, 'dept').
- Nhóm chi phí:
  - `GROUPS.location` / `GROUPS.plate` ghi đè được bằng `settings.loc_groups` / `settings.veh_groups`.
  - `dept` nhóm theo `cost_cat.grp`, thêm nhóm '(khoản mục ngoài danh mục)'.
- `matrix(d, from, to, keys)` trả về `gaps` (chỉ dim location), `high`, `over` (so với định mức `settings.veh_norm`, chỉ dim plate), `ratio` (tổng kỳ / trung vị cùng nhóm, cần ≥ 3 dòng) và `cat` (phòng ban danh mục).
- IPC: `locMatrix(d, …)`, `locDetail(d, key, g, from, to)`, `locList(d)`, `locNorms` nằm trong READ; `locSetNorms` nằm trong WRITE.
- `fieldadj.FIELDS` có thêm `dept` (cột department).
- UI: `vDim(d)`, `dimDraw`, `dimDetail` dùng chung cho 3 trang `locc`, `vehc`, `deptc`.

### Chi phí theo vị trí (v4.28, `engine/loccost.js`)
- `GROUPS`: danh sách nhóm và mã khoản mục, có thể ghi đè bằng `settings.loc_groups`.
- Mã vị trí hiệu lực = `coalesce(field_adj(location).value, e.location)`, lấy qua LEFT JOIN, không dùng subquery tương quan (chậm hơn khoảng 20 lần).
- Truy vấn có điều kiện `type_of_cost LIKE 'E17.1.%'` để tăng tốc; nếu thêm nhóm với mã khác tiền tố này thì phải bỏ điều kiện.
- `matrix(from, to, keys)` đọc thêm 12 tháng trước kỳ để xác định tháng đầu tiên phát sinh, trả về `gaps` (tháng thiếu) và `dbl` (tháng > 1,8 lần bình quân). `detail(loc, g, from, to)` trả bút toán; `locations()` trả danh sách mã vị trí.
- UI: trang `locc` gồm `vLoc`, `locDraw`, `locDetail`. Đổi mã vị trí gọi `faSet(…, 'location')`. Lưu ý trùng id: ô nhập tháng trên trang dùng `lcPF`/`lcPT`, còn `lcT` là bảng trong cửa sổ chi tiết.

### KQKD khớp B02 (v4.27.1)
- Cộng theo khoản mục, chỉ trên vế TK loại 5/7 (doanh thu) và 6/8 (chi phí, trừ 821); không gồm 911.
- Thuế TNDN: khoản mục Profit/Minimum tax và 8211 vào dòng 74, 8212 vào dòng 75 (dòng label nhưng vẫn nhận giá trị).
- `EXP_DEF`: chi phí chưa ánh xạ vào dòng mặc định theo TK.
- `compute` trả thêm `b02` (từ `plBy`) để UI so dòng 68 với mã 50 và dòng 76 với mã 60.

### Cột bảng & tự phân loại doanh thu (v4.27)
- `COLP` (cuối `app.js`) xử lý kéo đổi độ rộng ở mép phải `thead th` (vùng 7px) và ẩn / hiện cột qua menu chuột phải.
  - Cài đặt lưu trong `localStorage['accsoft.colPrefs']`, khoá = tên các cột lá, đọc từ `dataset.cn` (dùng textContent, không dùng innerText vì th đang ẩn sẽ ra chuỗi rỗng).
  - `MutationObserver` tự áp cài đặt khi bảng mới xuất hiện.
- `kqkd.REV_RULES` / `autoRev(acc, trev, accName)` phân loại doanh thu chưa ánh xạ. Bật/tắt bằng `settings.kqkd_autorev`. Kết quả `compute` có thêm `lines[].auto` và `autoOn`.

### KQKD theo mẫu (v4.26, `engine/kqkd.js`)
- **Đọc mẫu:** `parseTemplate(XLSX, wb)` đọc sheet đầu: cột A là STT, B là tên tiếng Anh, C là tên tiếng Việt; công thức chuẩn lấy ở cột Q (quý 1).
  - Dòng lá: Q = SUM(E r : G r).
  - Dòng tính: Q là công thức, `Qnn` được đổi thành `Rnn`.
  - Dòng tham số: không có Q, chỉ có giá trị E.
- **Lưu trữ:** mẫu mặc định ở `kqkd_template.json`; mẫu người dùng nạp lưu trong `settings.kqkd_tpl`. `compile(expr)` dịch R/SUM/IFERROR sang JS.
- **Bảng ánh xạ:** `kq_map(row, cost[], rev[], acc[{p, side}])`.
- **Tính số:** `compute(cols)` đọc bảng `agg` (ym, side, acc, tcost, trev), cộng vào các dòng lá, rồi tính các dòng tính theo từng kỳ. Kết quả gồm `values`, `totals` (rev/exp và phần đã map) và `unmapped`.
- `autoMap` khớp theo tên trong `cost_cat` và tên trong dữ liệu. UI tự gọi `autoMap` khi chưa có ánh xạ nào.
- IPC: `kqCompute`, `kqTpl`, `kqSources`, `kqMaps` nằm trong READ; `kq*` còn lại nằm trong WRITE; `kq:template` để nạp mẫu.
- `fin.drill` nhận `tc` (mã khoản mục) và `tr` (loại doanh thu).
- UI: `FT = 'kq'`, `kqMapDrawer(r)`.

### Danh mục phòng ban & khoản mục chi phí (v4.25, `engine/catalogs.js`)
- Bảng dữ liệu:
  - `dept_cat(code, name, descr, note)`: danh mục phòng ban.
  - `dept_map(src PK, code)`: ánh xạ nhiều tên phòng ban gốc → một phòng ban danh mục.
  - `cost_cat(code, name, descr, level, active, has_loc, has_prod, grp, vn, kd1, note)`: khoản mục chi phí.
- `ensure(db)` được gọi trong `db.open`: tạo bảng, nạp dữ liệu từ `seed_catalogs.json` nếu bảng còn trống, và tự ánh xạ theo tên trùng lần đầu.
- IPC: `dmDeptList`, `dmDeptSources`, `dmCostList`, `dmCostUnmatched`, `dmExport` nằm trong READ; các hàm `dm*` còn lại nằm trong WRITE. `dm:import` tự tìm dòng tiêu đề có cột "Code".
- Tra cứu khi lập báo cáo: `deptOf()` (src → {code, name}), `costOf()` (code → khoản mục), `tocCode(type_of_cost)`.
- UI: trang `dmc` → `vDM`, `dmDept`, `dmMap`, `dmCost`. Tên file xuất `DANH_MUC_*` khớp `RAW` nên giữ dạng thô để nạp lại được.

### Chọn hợp đồng (v4.24.3)
- `fieldadj.contractsOf(bp)` (IPC `faContracts`, nằm trong READ) trả về các hợp đồng trong entries và field_adj của đối tượng, ở cả hai phía Nợ/Có.
- Trong openLedger: `#lHdS` là ô chọn hợp đồng, giá trị `__EMPTY__` nghĩa là xoá trống; `#lHdM` là ô tích nhập thủ công, bật nó thì hiện ô nhập `#lHd`.

### Tuổi nợ cấp đối tượng (v4.24.2)
- `vAging` luôn tải thêm `AGBP = aging(dim = 'bp')` khi dim khác 'bp'. KPI, bảng theo TK, biểu đồ và `#tAgBp` dùng `AGBP` (biến `sel`/`pos`/`abn`). Bảng `#tAging` và `#tAbn` dùng dữ liệu theo dim (biến `selD`/`posD`/`abnD`).
- Quy tắc: tổng hợp theo đối tượng phải bằng số dư sổ cái. FIFO theo hợp đồng chỉ dùng để rà soát hợp đồng ghi lệch.

### Bút toán tự triệt tiêu (v4.24, cập nhật 4.24.1)
- `grpSql(col, defs, level)`: khi level là `detail` thì dùng đúng mã TK; ngược lại dùng tiền tố trong defs (tiền tố dài xét trước), không khớp thì lấy 3 số đầu.
- `selfX(AG_ACC, level)` dùng cho aging; `invSelf(by, level)` dùng cho tồn kho. Với recv/accrual, loại khi cả 2 vế cùng nằm trong khoảng TK phân tích và cùng đối tượng.
- Điều kiện loại: `NOT (acc_debit=acc_credit AND ifnull(partner_debit,'')=ifnull(partner_credit,''))`. Với tồn kho, thêm điều kiện `locator = locator_credit`.
- Áp dụng cho: `aging`, `inventory`, `recv.js` (cả phía phải thu và phía thu tiền), `accrual.js` (nguồn 335), `partners.rowsOfKinds`, và mọi truy vấn `${INC}` trong `deep.js`.
- Không áp dụng cho: `trial` / `fin_mv`, `partnerTB`, ledger (vì phải khớp ERP).
- Bút toán cùng TK nhưng khác đối tượng được giữ lại.

### Tuổi nợ theo hợp đồng & sổ chi tiết (v4.23)
- `aging`, `inventory`, và `ledger` (kind `ag`/`inv`) không còn lọc INC: số dư phải bằng CĐPS. INC chỉ còn dùng cho rà soát lỗi và P&L.
- `agBpDetail(x, tab = 'acc' | 'ct')`: tab `ct` gọi `aging(dim = 'contract')`. Đối chiếu bằng `finPartnerTB('', asOf ym, accs, [], '', bp)`; nhóm TK lấy qua `AG_GRP` (thu/tra).
- `openLedger(title, sub, spec, nat, after)`:
  - Bộ lọc dựng bằng `fltBar`/`bindFlt`.
  - Với `kind === 'ag'`: có checkbox chọn dòng và nút đổi hợp đồng, gọi `faSet(items {id: rid, …}, 'contract', v)`.
  - Cột Hợp đồng trong SEL đã là giá trị sau điều chỉnh (`coalesce` với field_adj).
- CSS: `#drawer .pane{width:100%}` cho mọi cửa sổ chi tiết.

### Điều chỉnh dữ liệu quản trị (v4.22, `engine/fieldadj.js`)
- Bảng `field_adj(id, field, value, orig, sig, doc, d, ym, note, PK(id, field))`, với field là `contract | location | plate` (Mã vị trí = cột ERP **Location**, Biển số xe = **License Plate**). Riêng `cf` ghi vào `cf_adj` qua `FIN.cfAdjSet` (sig dạng `'c:'+…`).
- Hàm: `search` (tối đa 5000 dòng, trả kèm `xxxNew`), `values`, `set`, `remove`, `list`, `rebind` (gắn lại theo `sig` sau khi nạp lại dữ liệu).
- IPC: `faSearch`, `faValues`, `faList` nằm trong READ; `faSet`, `faRemove`, `faRebind` nằm trong WRITE.
- Cột `entries.plate` lấy từ nhiều tên tiêu đề có thể có; `worker.SRC` chấp nhận mảng tên.
- Hợp đồng hiệu lực = `coalesce(field_adj.value, e.contract)`, dùng trong aging (dim contract) và ledger.
- UI: trang `fadj` → `vFA`, `faRun`, `faDraw`, `faHist`.

### CĐPS theo đối tượng (v4.21)
- `partners.partnerTB(from, to, accs, kinds, company, q)` (IPC `finPartnerTB`, nằm trong READ): gom bút toán theo (TK, đối tượng cùng phía, trước/trong kỳ) bằng 2 truy vấn SQL (phía Nợ, phía Có). Kết quả gồm `rows {p, kind, company, coKey, acc, ob, dr, cr, cb}` và `tot`.
- UI: `FT = 'ptb'`, tham số lưu trong `FP.ptbAcc | ptbCustom | ptbKind | ptbCo | ptbQ | ptbV`.
- `fin.drill` nhận thêm `bp`, chỉ lấy phía có đúng đối tượng; khi có `bp` thì không trả bảng TK cấu thành.
- Quy tắc: `internalBalance` không áp dụng `ig_adj` (luôn dùng dữ liệu gốc). Kiểm tra: số dư nội bộ của một công ty phải bằng CĐPS theo đối tượng khi lọc cùng công ty và cùng danh sách TK.

### Phân cấp tab (v4.20)
- **Cấp 1** (chọn chuyên đề, vd `#dpTabs`): class `navtabs`, kiểu gạch chân, kèm nhãn `navlbl`.
- **Cấp 2** (chọn báo cáo trong chuyên đề): `subbar` gồm `.crumb` (tên chuyên đề) và `.subtabs` (nút tròn).
- Mọi phần tử `.tabs` nằm trong `#dpCtl` tự hiển thị kiểu nút tròn.
- Bộ lọc đặt trong `.filterrow`.
- Không dùng `.tabs` cho cả hai cấp nữa.

### Nhóm nội bộ & định dạng Excel (v4.19)
- **Lọc công ty:** `partners.js` có `coMatch(k, f)`. Giá trị `f` có thể là '' (tất cả), một mã công ty, hoặc `'G:1:TFU,VTC,…'` / `'G:2:…'` (nhóm 2 = ngoài danh sách nhóm 1).
- **UI:** `IG.par` (danh sách nhóm 1) và `IG.split`. Hàm `SPL(list, key, row, sub, nc)` tạo dòng tiêu đề nhóm và dòng "Cộng nhóm".
- **Excel (`engine/xlsfmt.js`):** `main.saveXlsx` gọi `prettify(wb, tên file)`, sau đó `stylize(buffer, wb)`.
  - `prettify` thêm 4 dòng đầu (tiêu đề cột ở dòng 5), gán định dạng số theo kiểu cột, đặt độ rộng cột, autofilter, đổi tên sheet có dấu (`SHEET_VN`), lấy tên báo cáo theo tên file (`TITLE`).
  - `stylize` dùng CFB để mở gói zip và chèn font/fill/border/xf vào styles.xml, gán `s` cho từng ô, thêm freeze pane.
  - Tên file khớp `RAW` (mẫu số dư đầu kỳ, DANH_MUC) được giữ dạng thô.
- Lưu ý khi chèn XML: Excel kiểm tra nghiêm ngặt thứ tự các thẻ con của `worksheet` (sheetPr, dimension, sheetViews, sheetFormatPr, cols, sheetData, …, autoFilter, …). openpyxl và LibreOffice bỏ qua lỗi thứ tự, nên không phát hiện được. Không chèn thẻ mới nếu chưa chắc vị trí đúng.
- Không dùng được xlsx-js-style (bị chặn cài code bên ngoài), nên phải tự chèn kiểu như trên.
- **Thêm báo cáo Excel mới:**
  - Đặt tên file theo dạng `AccSoft_<Ten>_<từ>_<đến>.xlsx`. Ngày dạng `YYYY-MM` hoặc `YYYY-MM-DD` trong tên file được đưa lên dòng "Kỳ báo cáo"; hai ngày thành "từ – đến", một ngày thành "Tại".
  - Thêm một dòng `[/^AccSoft_<Ten>/, 'TIÊU ĐỀ']` vào `TITLE`, đặt trước các mẫu tổng quát hơn.
  - Tên sheet không dấu (tối đa 31 ký tự) thì thêm vào `SHEET_VN`.
  - Dữ liệu là mảng object, cột là key. Giữ số dạng number (không format sẵn thành chuỗi) và ngày dạng chuỗi `YYYY-MM-DD`.
- **Quy tắc định dạng theo tên cột:**
  - Có '%' và giá trị ≤ 5 → 0.0%.
  - Tên cột đúng là Năm/Tháng/Kỳ/Mã/TK/Số hiệu/Line → để nguyên số.
  - Bắt đầu bằng "SL" hoặc "Số lượng" → #,##0.##.
  - Bắt đầu bằng "Số dòng", "Số lần", "Số TK", "Tuổi"… → #,##0.
  - Còn lại → số tiền #,##0.00, âm màu đỏ, 0 hiện "-".
- **Dòng in đậm:** dòng bắt đầu bằng Tổng/Cộng/Total, hoặc dòng chữ in hoa có khoảng trắng và dài hơn 10 ký tự (vd "A. TÀI SẢN NGẮN HẠN").
- **File cần nạp lại** (vào ứng dụng hoặc ERP) phải giữ dạng thô: đặt tên khớp `RAW`, hoặc ghi trực tiếp bằng `R.XLSX.write` như file GL Journal (biff8).
- **Nhóm nội bộ:**
  - Mặc định nhóm 1 là `'TFU,VTC,STL,VTG'`, lưu trong `localStorage` (khoá `igPick.par`), so sánh với `coKey` (= nb_code trong danh mục). Mã công ty sai so với Code_NB thì công ty đó rơi sang nhóm 2.
  - Lọc nhóm truyền qua tham số `company`/`key` sẵn có của `grpInternal`, `grpInternalRows`, `grpBalance`, `grpYears`, không thêm tham số mới.
  - `SPL` chỉ tách khi `IG.split` bật và không chọn một công ty đơn lẻ.
  - Khi thêm bảng mới theo công ty: dùng `SPL(list, o=>o.key, row, (L,lab)=>dòng cộng, số cột)`, và thêm cột `'Nhóm nội bộ': GN[gOf(o.key)]` khi xuất Excel.

### Sắp xếp theo tiêu đề cột (v4.17)
- Cuối `app.js` có một IIFE bắt sự kiện click trên `thead th`. `colOf` tính vị trí cột khi tiêu đề có rowspan/colspan; `num_` chuyển ô thành số hoặc ngày để so sánh.
- Dòng ghim cuối bảng: dòng colspan, hoặc dòng có style `font-weight:700` / `brand-25`.
- Không sắp xếp khi bảng có dòng ghim nằm giữa, khi tiêu đề đầu là "Chỉ tiêu", hoặc khi bảng có `data-nosort`.
- Quy tắc `MANUAL_CASH`: chứng từ `^VTLMN` có TK `11[123]` ở bên Nợ hoặc Có. Từ bản này `RULES_VERSION = 13`.

### Sao chép chuột phải (v4.16)
- Cuối `app.js` có một IIFE bắt sự kiện `contextmenu` trên mọi `td/th` và mở menu `#ctxMenu`.
- `hgrid` gộp tiêu đề nhiều tầng (rowspan/colspan). `clean` chuẩn hoá số trước khi sao chép.
- Bảng mới không cần làm gì thêm. Lưu ý: bảng dùng `tbl()` chỉ hiện tối đa 1000 dòng; muốn đủ dữ liệu thì xuất Excel.

### Truy nguồn & điều chỉnh dòng tiền (v4.15, `engine/fin.js`)
- **Mã dòng tiền:** `ERP(cf)` đổi mã trên ERP `0102_…` thành mã B03 `02` (01xx → 0x, 02xx → 2x, 03xx → 3x, 04 = chuyển nội bộ). `baseCode` = mã ERP, nếu không có thì dùng `autoCode` (phân loại theo TK đối ứng, tức IN/OUT).
- **Bảng điều chỉnh:** `cf_adj(sig PK, code, note, doc, d, ym, dr, cr, a, cf, bp, bpCr)`, với `sig = 'c:'+doc|d|dr|cr|cent|bp|bpCr`. Các dòng giống hệt nhau được điều chỉnh cùng lúc (`a` = số tiền × số dòng).
- **Tính toán:**
  - `cfGroups(from, to, adjusted)` gom bút toán theo (dr, cr, code); điều chỉnh được áp dụng dưới dạng cặp delta.
  - `cfBuild(groups)` lập cả trực tiếp và gián tiếp. `nop` lấy theo mã dòng tiền đã điều chỉnh, nên mục II/III của gián tiếp = trực tiếp.
  - `cashFlow` trả `direct`/`indirect` (sau điều chỉnh) và `directBefore`/`indirectBefore`.
- **IPC:** `cfRows`, `cfAdjList`, `finDrill` nằm trong READ; `cfAdjSet`, `cfAdjRemove` nằm trong WRITE. `drill({accs, from, to, pl})` trả về TK cấu thành và bút toán (tối đa 50.000 dòng).
- **UI:** `finDrawer`, `cfDrawer`, `fltBar`/`bindFlt`; bảng ánh xạ `BACC` (mã B01 → TK) và `PLA`/`PLK` (B02).

### B03 gián tiếp (v4.14, `engine/fin.js` `cashFlow`)
- Gom bút toán theo cặp (TK Nợ, TK Có) trong kỳ:
  - Bỏ bút toán chuyển giữa các TK tiền.
  - `full[k]`: biến động Nợ − Có của TK k.
  - `nop[k]`: phần biến động của k đến từ bút toán tiền có mã 21–36 hoặc 61.
- Khoá `key()`: các TK 5–9 (trừ 821) và bút toán kết chuyển 421 ↔ 911 gộp vào khoá 'PL'. 3334 và 214 có khoá riêng.
- Công thức:
  - Mã 01 = −full.PL. Mã 05 = nop.PL.
  - Các mã còn lại = −(full − nop) theo nhóm TK (hàm `take`). Phần còn lại vào mã 07, chi tiết trong `indOther`.
  - Đồng nhất thức bút toán kép bảo đảm mã 20 gián tiếp = mã 20 trực tiếp; độ lệch trả về trong `indCheck`.

### Đối chiếu sổ cái (v4.13)
- `ledgerBal(defs, asOf, level)` tính Nợ − Có theo TK (không lọc INC). Kết quả trả về trong `inventory().ledger` và `aging().ledger` (aging nhân với dấu bản chất TK).
- UI: `LG` (tồn kho) và `AGLG` (công nợ) so sánh số dư thuần với sổ cái.
- "Giá trị tồn" và "Số dư" chỉ cộng các dòng dương; phần âm nằm ở cột "Tồn âm" / "Dư ngược".

### Tuổi hàng tồn theo đối tượng (v4.12)
- `inventory(by='bp_product')`: `obj = bp + ' · ' + product`. Mỗi item có thêm `bp` và `prod`. Ledger `kind: 'inv'` nhận `by: 'bp_product'`.
- UI `#ivBp`: lọc theo `o.bp`. Khi đang ở `by` product/loc/bp, chọn một đối tượng sẽ tự chuyển sang `bp_product`.
- `export:inventory` nhận thêm tham số `bp`.
- CSS `section` không giới hạn chiều rộng (trước đây `max-width: 1500px`).

### Số dư nội bộ theo nhóm (v4.11)
- Từ v4.18, `internalBalance(asOf, withTT, excl, company, from)` chỉ tính các TK trong danh sách `IB_ACC` (TK công nợ). Đầu kỳ `ob` = các dòng có ngày < `from`; `dr`/`cr` = phát sinh trong kỳ; `bal` = số dư cuối kỳ. Mỗi công ty có `obThu`, `obTra`, `psDr`, `psCr`.
- `accGroup(acc, bal)` trả về `{grp: thu|tra|von, grpName, a3, a3Name (ACC3), rev, revName}`.
- `internalBalance` trả thêm `groups[]` (nhóm → accs (TK cấp 3) → sub (TK chi tiết)). Mỗi phần tử trong `companies[]` có thêm `thu, tra, von, est, rev`.

### Tuổi nợ theo đối tượng (v4.10)
- `AG_ACC` đặt `1412` trước `141`, vì `find` lấy tiền tố khớp đầu tiên. Ledger `kind: 'ag'` loại các TK con đã tách riêng, qua `AG_LONG(acc)`. `INV_ACC` có thêm 1412.
- UI `#tAgBp`: dữ liệu gộp theo `o.bp` từ `AGDATA.items`; `AGV.bpPick` dùng để lọc `#tAging`; `agBpDetail(x)` mở drawer theo từng TK.
- Click trên bảng được trì hoãn bằng timer (`AGBT`), nếu không lần render lại sẽ làm mất sự kiện dblclick.
- `agingBook` có thêm sheet 'Theo doi tuong'.

### Điều chỉnh đối tượng nội bộ (v4.9)
- Lưu trong bảng `ig_adj(sig PK, scope row|doc, action out|move, to_key, doc, d, a, ds, from_key, note)`.
- Khoá của dòng: `sig = 'r:'+doc|d|dr|cr|round(a*100)|bp|bpCr`. Khoá này không phụ thuộc id, nên vẫn khớp khi nạp lại dữ liệu. Khoá cả chứng từ: `'d:'+doc`.
- `picker(map, kinds, adjMap())` áp dụng điều chỉnh trước. `rowsOfKinds` nạp thêm các chứng từ đã gán lại (`move`), kể cả khi đối tượng gốc không thuộc nhóm nội bộ.
- `internalBalance` bỏ dòng `out`; với `move`, gán công ty mới cho vế TK công nợ.
- `suspect()` đánh dấu khi diễn giải nhắc tới nb_code / nb_name của công ty khác.
- IPC: `igAdjList` và `igDocLines` nằm trong READ; `igAdjSet` và `igAdjRemove` nằm trong WRITE.
- UI: `igGrid(host, rows, cos, onChange, opt)` gồm lọc, chọn dòng và hành động; `igDrawer` dùng `#drawer.full`. Chế độ `IG.m='adj'`.

### Báo cáo nội bộ (v4.8)
- `partners.js` cung cấp các hàm sau:
  - `EST`: nhận diện bút toán ước tính 335/1317, dùng cho tham số `excl`.
  - `picker`: khi cả hai vế đều là NB thì chọn vế công nợ.
  - `companies`, `internal`, `internalRows`, `internalBalance(asOf)`, `internalYears(years)`; danh sách cột theo năm nằm trong `YCOL`.
- IPC tương ứng: `grpBalance`, `grpYears`, `grpCompanies` (đều nằm trong READ).
- Trên UI: `vInternal` dùng state `IG {m:sum|bal|det|year, co, tt, ex, years}` và lưu vào localStorage với khoá `igPick`.

- **Bảng `partners_cat`** gồm `code_name` (khoá chính = đúng chuỗi partner_debit / partner_credit trong dữ liệu), code, name, kind, nb_code, nb_name, note.
  - Nạp từ Excel bằng IPC `cat:import` (chấp nhận tiêu đề Code_Name/Code/Name/Kind Of Customer/Code_NB/Name_NB hoặc tiếng Việt), mode merge | replace.
  - Truy vấn: `catList`, `catUpsert(r, oldKey)`, `catRemove(keys)`, `catExport`, `catUnmatched`, `catStats`. Các hàm ghi đã có trong mảng `WRITE`.
- **`kindMap()`:** ghép theo `code_name`, nếu không khớp thì theo `code` (cắt dần từ phải các đoạn "_"). Dữ liệu tháng 10 khớp 622/624 đối tượng.
- **Nhóm:** NV, BN_TM, BN_QT, ROAMING, NB (nội bộ, có nb_code như TFU, VTC), TT (business center), NH, NO.
- **`internal(from,to,withTT)`:** phân loại nghiệp vụ bằng `category()` theo cặp TK; `internalRows` trả chi tiết.
- **`intlPayments(from,to,fee)`:** lần chuyển = (chứng từ, đối tượng, tháng) có Có 111/112/113; phí = flat + % (trong khoảng min/max); so với phí đã hạch toán (Nợ 635/642/627 có từ khoá fee/charge/SWIFT).
- **Chỉ mục `ix_e_pd`, `ix_e_pc`:** tạo ở tác vụ nền `buildAgg` (`ensurePartnerIdx`), vì mất khoảng 36 giây với 1,3 triệu dòng. **Không** tạo trong `open()`.
- **Giao diện:**
  - Trang `cat` (`vCat`, `catForm`); tab `intg` và `intl` trong Phân tích chuyên sâu.
  - Xuất Excel chung qua IPC `xlsx:sheets(name, [[sheet, rows]])`.
  - `dpCtl` xử lý checkbox bằng `checked`.

## Phải thu theo đối tượng – TK 138812 (v4.3, `engine/recv.js`)
- **Dữ liệu thật:**
  - Có 138812 là thu tiền (Nợ 1122, từ sổ phụ ngân hàng). Đối tượng ghi ở `partner_credit`. Diễn giải chứa mã thuê bao (`dil0046_gftth_thao`), số điện thoại `7xxxxxxx` và kỳ ("AUGUST 2026").
  - Nợ 138812 là ghi nhận doanh thu trả sau, đối tượng ở `partner_debit`. File tháng 10 chưa có dòng nào → hiển thị banner `noRevenue`.
- **`analyze(acc, asOf, term)`:**
  - Phân bổ theo trình tự thời gian (sự kiện doanh thu trước, thu tiền sau trong cùng ngày). Ưu tiên: mã tham chiếu (`refs()`), rồi đúng số tiền + kỳ (`period()`), rồi cũ trước. Tiền trả trước nằm trong `avail`, trừ dần cho doanh thu sau.
  - Hạn = `due_date`, nếu trống thì ngày ghi nhận + `term`.
- **Cảnh báo:**
  - PAY_OTHER: tiền thu có thể của đối tượng khác (theo mã, số tiền hoặc tên ≥ 2 từ đặc trưng, nhiều hơn số từ khớp với tên chính đối tượng).
  - REV_OTHER, REV_MISSING (một dòng mỗi đối tượng; mức L nếu thuộc 2 tháng đầu dữ liệu hoặc không có doanh thu nào), REV_PERIOD, REV_GAP, OVERPAID, CREDIT_BAL, GENERIC_PARTNER.
  - OVERPAID và GENERIC_PARTNER gộp một dòng cho mỗi đối tượng để tránh nhiễu.
- **Mức rủi ro:** Cao nếu có cảnh báo H hoặc điểm ≥ 4 (H = 3, M = 1, quá hạn > 90 ngày = 2, tuổi > 365 ngày = 2, dư Có = 1).
- **Giao diện:**
  - Tab `recv`: tab con của Phân tích chuyên sâu; `recvDetail(p)` mở bảng chi tiết bên phải. Phần HTML dùng chung `recvDetailHtml(d, inline)`.
  - Bộ lọc `RCF` (p = mã đối tượng từ ô chọn `#rcSel`, q = chuỗi tìm). **Không** dùng `<datalist>` cho ô chọn đối tượng: trình duyệt chỉ gợi ý theo chữ đang có trong ô nên không đổi được đối tượng. Các trường còn lại: risk, type, flag, bal (debt / credit / any / zero theo `o.bal` tại asOf, ngưỡng 0,5; ô chọn đối tượng hiện số dư và chỉ liệt kê đối tượng thoả `bal`) lưu ở `ls 'rcFilter'`, lọc phía giao diện trên kết quả `recvAnalyze` (đã cache).
  - Lọc còn đúng một đối tượng thì hiện chi tiết ngay trong trang. Gõ tìm: chờ 600 ms rồi vẽ lại; giữ con trỏ trong ô bằng cờ `window.__rcFocus`.
  - `#pageLoad` phải có `pointer-events:none`, nếu không sẽ che các tab.
  - Xuất Excel: IPC `report:recv` (`reports.recvBook`).
  - `vDeep` xoá các sự kiện `B.on*` ở đầu hàm; mỗi tab tự gắn sự kiện của mình. **Không** dùng `else B.onclick=null` sau từng khối.
- **Test:** `/tmp`-style bảng in-memory với các ca: mã tham chiếu chéo, số tiền khớp đối tượng khác, thu không có doanh thu, thiếu tháng, trả trước.

## Trích trước – huỷ trích 335 (v3.1–3.4)
Mẫu hạch toán trong ERP:
| Nghiệp vụ | Bút toán | Diễn giải mẫu |
|---|---|---|
| Trích trước | Nợ 6xx / Có 335x, số **dương** | "Estimate … In April 2026" |
| Huỷ trích | Nợ 6xx / Có 335x, số **ÂM** (hoặc Nợ 335 / Có 6xx) | cùng kỳ dịch vụ |
| Chi phí thực tế | Nợ 6xx / Có 331, 111, 112… (có hoá đơn) | "Real … In April 2026" |
| Quyết toán qua 335 (đúng) | Nợ 335 / Có 331 | |

- **`engine/accrual.js`**
  - `period(desc)` đọc kỳ dịch vụ trong diễn giải (tháng tiếng Anh + năm, "tháng m/yyyy", "mm/yyyy"; lấy kỳ cuối cùng xuất hiện).
  - `match(all, {acc})`: `acc` là TK chi tiết 335 (vd '3353'); trống thì xét mọi TK 335. Hàm `accRange` đổi thành điều kiện khoảng. Truyền `acc` xuyên suốt: `deepReversal(from,to,acc)`, `deepAccruals(asOf,acc)`, `accrualSource(per,target,acc)`, `reversalLines(keys,acc)` (`o.acc335`), `report:accrual`. Danh sách TK lấy từ `acc335List` (đọc `fin_mv`); giao diện lưu ở `DPS.a335`.
  - `match(all)` ghép theo khoá **đối tượng × khoản mục × kỳ dịch vụ**; diễn giải không có kỳ thì lấy tháng hạch toán, và chi phí thực tế ghép với khoản trích còn dư sớm nhất. Trả về `{groups, flagged}`.
  - Mỗi group có: `accrued`, `released`, `remain`, `actual`, `paid`/`unpaid`/`lastPay`, `status`, `sev`, `accIds`, `accDocs`, `actDocs`, `invs`, `users`, `age`.
  - Các tình trạng: Chưa huỷ trích (H khi khớp đúng kỳ, M khi kỳ suy ra), Huỷ trích vượt số đã trích, Chưa có chi phí thực tế, Đã huỷ trích, Đã huỷ / quyết toán, Huỷ trích của kỳ trước dữ liệu.
  - Thanh toán: các khoản Nợ 331 của đối tượng trả dần cho hoá đơn Có 331 cũ nhất trước (FIFO). Dữ liệu thanh toán ERP không có số hoá đơn, nên số đã thanh toán của từng hoá đơn chỉ là ước tính.
  - Truy vấn dùng điều kiện khoảng (`acc_credit>='335' AND <'336'`) để dùng được chỉ mục, chạy khoảng 0,5 giây trên 650k dòng; không đổi sang `LIKE`.
  - `summarize()`, `STATUSES`, `AGE` dùng cho báo cáo.
- **Quy tắc `ACCRUAL_NOT_REVERSED`** (SET_RULES, nhóm staff): sinh trong `setRules()` của `worker.js`, gắn lỗi vào bút toán **chi phí thực tế** để nó vào email nhắc nhân viên.
- **`deep.reversal(from,to)`**: dữ liệu cho trang "Phân tích chuyên sâu → Trích – huỷ trích 335", gồm 7 chế độ (`RVM`): detail, per, p, t, u, age, make. Excel 6 sheet: `reports.accrualBook`.
- **Xuất file import ERP** theo mẫu GL Journal 126 cột:
  - Tiêu đề cột lấy từ `engine/gl_journal_headers.json` (lấy từ file mẫu `2026.08_HUY_IT_SLA_2026.xls`).
  - Ghi bằng `reports.reversalErpBook(lines, o)`, xuất `.xls` dạng biff8. Thông tin chứng từ (cột 1–7) chỉ ở dòng đầu; dòng: 12 DueDate, 13 Description, 18/20 TK Nợ/Có, 19/21 số tiền, 22/23 đối tượng, 24 khoản mục, 25 Department Sub, 27 Group cost, 29 Services, 36 Location.
  - Đổi `mã_tên` của dữ liệu xuất ERP sang `mã-tên` của file import: `vd()` thay `_` đầu tiên (TK, khoản mục, Group cost…); `bpVd()` tách mã đối tượng theo quy tắc, ví dụ `VTL_INTER_0002_TIMOR…` thành `VTL_INTER_0002-TIMOR…`.
  - **Huỷ trích**: IPC `report:reversalErp(keys,o)`, dùng `queries.reversalLines`. Đảo dòng trích gốc với số âm bằng `remain`, phân bổ từ dòng trích mới nhất. Kèm file `_DoiChieu.xlsx` (`reversalCheckBook`).
  - **Trích trước kỳ mới**: IPC `report:accrueErp(items,o)`, dùng `queries.accrualSource(per,target)` và `accrualLinesByIds`. Mỗi dòng truyền `out` (số dương) và `outDesc`; `swapPeriod()` trong `app.js` đổi tháng trong diễn giải. Khoản đã có trích ở kỳ đích được đánh `dup` và mặc định bỏ chọn. File đối chiếu: `accrueCheckBook`.
  - Các cột Group cost, Services, Location, Project, Period có từ v3.3. Dữ liệu cũ bổ sung bằng tác vụ `enrich`.
- **Test**:
  - Dựng bảng `entries` in-memory với các ca trích / huỷ / thực tế / quyết toán qua 335, rồi gọi `match()`.
  - Hoặc chèn dòng TEST vào bản sao DB, chạy Electron (mock `dialog.showSaveDialog`), so file xuất với mẫu: cùng 126 cột, cùng tên sheet. Sau đó khôi phục DB.

## Thêm / sửa quy tắc
1. Quy tắc theo dòng: thêm `{k,s,n,d,fix,f:r=>…&&'thông báo'}` vào `RULES`, gán `GROUP[k]` (staff/audit), và `AUDIT_WHY[k]` nếu thuộc nhóm audit. Ngưỡng số đặt trong `CFG_DEFAULT`, sau đó thêm nhãn vào `THL` trong `app.js`.
2. Quy tắc theo tập (trùng, ngoại lai, chia nhỏ…): viết trong `setRules()` của `worker.js` và thêm mã vào danh sách DELETE ở đầu hàm.
3. **Tăng `RULES_VERSION`** để các tháng hiện "Cần phân tích lại".
4. Chống báo nhầm: bỏ qua bút toán tự động / 911 / OB; đếm theo số chứng từ khác nhau.

## Thêm truy vấn hoặc trang
- Viết hàm trong `queries.js` hoặc `deep.js`, thêm vào object return, rồi thêm tên vào `READ` (hoặc `WRITE`) trong `main.js`.
- UI gọi `api.q('ten', ...args)`. Trang mới cần: nút `data-p` trong `#nav`, `<section id>`, `TITLES`, `VIEWS`.
- Dữ liệu lớn (~650k dòng, 500–600 MB): gom bằng SQL (GROUP BY), dùng `agg` khi có thể, tránh OR qua 2 cột (dùng `sidePairs`). Truy vấn > 3 giây sẽ bị ghi log.

## Kiểm thử
```bash
node -c main.js && node -c engine/worker.js && node -e "new Function(require('fs').readFileSync('app.js','utf8'))"
npm run -s bundle
```
Chạy Electron thật bằng Playwright (cần `xvfb-run -a`):
```js
const {_electron}=require('playwright');
const app=await _electron.launch({executablePath:'node_modules/electron/dist/electron',args:['.','--no-sandbox']});
const p=await app.firstWindow(); p.on('pageerror',e=>console.log('PAGEERR',e.message));
await app.evaluate(({dialog})=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:['file.xlsx']}); dialog.showSaveDialog=async()=>({canceled:false,filePath:'/tmp/out'}); dialog.showMessageBox=async()=>({response:0})});
await p.evaluate(()=>window.api.q('stats'));
```
- Sao lưu `AccSoft_Data/accsoft.db` trước khi thử thao tác ghi, và khôi phục sau đó (xoá `-wal`/`-shm`).
- Kiểm tra bản đóng gói: `npm run -s dist:linux -- --dir --publish never`.

## Phát hành
1. Tăng `version` trong `package.json`. Thêm mục đầu `CHANGELOG.md` (`## vX.Y.Z – dd/mm/yyyy`, tiếng Việt). Cập nhật README nếu có tính năng mới.
2. Commit, rồi `git push -u origin <nhánh làm việc>`. Workflow `.github/workflows/build-desktop.yml` tự tạo tag và Release `vX.Y.Z` (Setup .exe, Portable .exe, .dmg, .AppImage) từ phiên bản trong package.json, sau khoảng 2–3 phút.
3. Kiểm tra bằng GitHub MCP: `actions_list` (list_workflow_runs) và `get_latest_release`.
4. Không tạo PR nếu người dùng không yêu cầu.

### Tìm nhanh trong select (v4.31)
- Cuối `app.js`: MutationObserver tự chèn `input.selsrch` trước mọi `<select>` ≥ 25 option (không multiple). Gõ → ẩn option không khớp (bỏ dấu), đặt value = mục khớp đầu (không bắn change); Enter → bắn `change`. Không cần sửa từng màn hình. Select có class `srch` luôn có ô tìm (vd `#lHdS` chọn hợp đồng); option thêm sau vẫn kích hoạt.

### Hiệu năng ô tìm (v4.31.6)
- Dùng `deb(fn, ms=250)` (đầu `app.js`) cho mọi `oninput` vẽ lại bảng; `bindFlt` đã debounce ô text. Bảng trong drawer không vẽ quá ~400 dòng một lần (nút Hiện thêm) – layout bảng 3.000 dòng mất ~1–3 giây.

### Focus sau alert/confirm (v4.31.7)
- Đầu `app.js` bọc `alert/confirm/prompt` → gọi `api.refocus()` (IPC `win:refocus` ở main.js: `blur(); focus(); webContents.focus()`), rồi focus lại phần tử cũ. Không dùng hộp thoại native khác mà bỏ qua wrapper này.

### Lớp giao diện v4.32
- Cuối `<style>` trong `index.html` có khối "v4.32 – lớp hoàn thiện": style chung cho mọi input/select/textarea, bảng (zebra, hover), KPI, animation trang/drawer. Không cần thêm class cho ô nhập mới. Không dùng font/ảnh từ mạng (app chạy offline).

### UI v4.33
- `confirm()` đã thay bằng `await ask(msg)` (Promise, hộp thoại trong app) – hàm gọi phải là async. `alert()` bị ghi đè thành `uiModal` (không chặn). Viết mới: dùng `await ask(...)`, không dùng `confirm`.
- Theme: `html[data-theme=dark]` (CSS cuối `<style>`), `body.mini` (menu thu gọn), `body.focusm` (ẩn aside + topbar); trạng thái lưu `ls ui_dark / ui_mini / ui_focus`.
- Nút ẩn: tự gắn cho `.kpis`, `.hero`, `.card > .hint` dài (class `.hidetg`, lưu `ls uiHide`). Màu nền viết inline (#FFF6F2, #FEE4E2…) được ánh xạ sang tối bằng selector `[style*=...]`.

### Dự báo tài chính (v4.34, `engine/forecast.js`)
- `history()` gọi `FIN.income`/`FIN.balanceSheet` từng năm (cache 15 phút, `refresh` để đọc lại); năm < 12 tháng nhân 12/n. `forecastSeries(y,h,model)` – 7 mô hình + `ens` (trọng số 1/MAPE rolling-origin). `compute(o)` → `{hist, fc:[{y,P,B}], compare, mape, bsMape}`; P dùng khoá dòng B02 (`rev, net, cogs, gp, op, pbt, tax, pat…`), B dùng mã B01. IPC `fcCompute` (READ). UI `vFC`/`fcDraw` (trang `fcst`).
- v4.35: `FC.monthly(o)` (IPC `fcMonthly`): `monthHist` = FIN.income từng tháng (cache); `mmethod` season (tỷ trọng TB 3 năm đủ 12 tháng × dự báo năm) / hw (Holt-Winters cộng tính L=12) / avg. UI `fcMon` (tab `mon`).
- v4.36: `monthly()` trả thêm `bsM` (B01 từng tháng từ `lastYm`+1 tới 12/Y, nội suy tuyến tính startB→fc[0].B, vốn chủ cộng LNST, Tiền plug) và `cfM` (LCTT gián tiếp từ ΔB01; `cfGroups` opA/liab/invA). UI `fcMonBS`, `fcBSRows`, `fcCFRows`; FCF.ms = pl/bs/cf.
- v4.37: `FC.internal(o)` (IPC `fcInternal`, make(FIN, months, PC)) – dùng `PC.internalYears` (YCOL), quy năm dở dang, `forecastSeries` từng công ty × cột ICOL; buyTot/salesNet tính lại. UI `fcIG` (tab `ig`, state `ls fcIG`).
- v4.38: chi phí cố định định kỳ – `queries.fixedCosts(codes)` (theo tháng × cogs/sell/admin theo TK Nợ/Có 62x-632/641/642, mã khoản mục trước dấu `_`), `fixedGroups()` = nhóm loc + plate. `forecast.fixedPart(o)`: base = T12 gần nhất / tháng cuối / BQ 3 tháng; fc = base×12×(1+g)^(năm−năm gốc); series mô hình = dòng − phần cố định. Tuỳ chọn `fixed, fixedBase, fixedG, fixedKeys`. `fcChartSafe` vẽ biểu đồ sau 2 rAF.
- v4.38.1: B01 `bsMode` ratio (mặc định): 130/140/150 + mục C = tỷ lệ/doanh thu thuần TB 3 năm × net dự báo; 120/250/240/260 giữ số dư cuối; còn lại mô hình; chặn ≥0 nếu lịch sử không âm (`bsHow`). Dòng B02 không âm trong lịch sử → chặn ≥0.
- v4.39: `o.inv` [{y,amt,life,loan%,rate%,opex%,rev}] → invY (dep/opex vào cogs, int vào finExp, rev cộng doanh thu; BS 220 += capCum−accDep, nợ C += loanBal); `o.divPct` chia LNST (giảm vốn chủ, tiền); `o.costFloor` (mặc định) chi phí không < năm cuối × tăng trưởng doanh thu; ratio mode giữ 220.
- v4.40: `queries.capexDep()` (năm: capex Nợ 211/213/241 trừ đối ứng TK TS/214; dep Có 214). compute: `cap[]` (maint = TB 3 năm hoặc `o.capexMaint`/`capexMode:'dep'`, depE TB 3 năm, + invY), 220 roll-forward; `cfY` B03 năm (cfo = pat+dep±WC±nợ trừ vay; cfi = −capex±đầu tư; cff = Δvay−chia LN). monthly `cfM` cùng logic. UI tab `cf` (`fcCFYear`), `fcCFRows(r,yearly)`.

### Danh mục nhân viên (v4.41, `engine/staff.js`)
- Bảng `staff(code PK, …FIELDS, updated_at)`. `importAoa(aoa, mode)` dò dòng tiêu đề chứa "Employee code", cột gộp "Phòng ban/Unit" = chức danh|phòng ban|đơn vị; chỉ dòng có mã chứa số + tên. `emailOf(u)`/`byUser(u)`: u dạng `USER_email` → khớp email, erp_user, code, phần trước @. IPC: READ staffList/staffEmailOf/staffByUser, WRITE staffUpsert/staffRemove/staffImport; `staff:import` (chọn file), `staff:mail` (list, subject, body – biến {name}…). UI `vStaff`, `stForm`, `stMail` (trang `staff`). Không commit dữ liệu nhân viên vào repo.
- v4.42: bảng `staff_bp(bp PK, code, auto)`. `partners(o)` = đối tượng có `…EMP\d+` (+ đã ghép), tên = phần sau mã; `suggest` trùng tên chuẩn hoá hoặc trùng tập từ (duy nhất). `autoMatch`, `setMap(bps, code|'')`, `bpOfStaff`, `staffOfBp` (dùng cho báo cáo công nợ nhân viên sau này). UI `vStaffBp` (STF.tab='bp').

### Công nợ tạm ứng (v4.43, `engine/advance.js`)
- `lines(acc, asOf, bps)` hai phía Nợ/Có TK 141x; gộp theo `staff_bp` (key `S:<mã NV>` hoặc `P:<đối tượng>`); `fifo` khoản treo + tuổi; `report(o)` / `detail(key,o)`; bảng `adv_recon(key, as_of, status sent|confirmed|disputed, amount, confirmed, note, sent_to)`. main: `adv:reconBook` (biên bản xlsx, ≤60 NV), `adv:reconMail` (thư + đính kèm, set 'sent'). UI `vAdv`, `advDetail`, `advMail` (trang `adv`). `askText()` thay `prompt()` (Electron không hỗ trợ).

### Chủ nhà trạm (v4.44, `engine/landlord.js`)
- `scan(o)`: đối tượng Có 331 khi Nợ 24211 (gộp theo partner_credit), paid Nợ 331/Có 11x, bal 331; site regex `[A-Z]{2}\d{4}` từ partner/contract/bts_site/location/diễn giải; period `dd/mm/yyyy - dd/mm/yyyy`, rate `$x/month` hoặc `$x * n months`. Bảng `landlord(bp PK, site, bank_acc, bank_name, acc_holder, phone, address, contract_end, rent_month, status, note)` ghi đè. IPC READ llScan/llDetail, WRITE llSave/llClear/llImport, `ll:import`. UI `vLL`, `llForm` (trang `landl`).
- v4.45: bảng `adv_backup(id = entries.id của dòng Nợ 141, key, note)`; `fifo(L, asOf, BK)` 2 hàng đợi (thường / backup), Có 141 trừ hàng thường trước rồi backup; report `bkAmt, bkOver` (quá `backupMonths`×30.4 ngày); detail `advances` (round = chẵn chục), `bkItems`; WRITE `advSetBackup(ids, key, on)`.
- v4.45.1: advance.lines luôn loại `1412%` (tạm ứng vật tư thuộc tuổi tồn kho); acc '1412' bị đổi về '141'.
- v4.45.2: `fifo` mới: bal = Σ(Nợ−Có); backup = các dòng Nợ đã đánh dấu, lấp từ mới nhất tới min(bal); phần còn lại lấp các dòng Nợ thường từ mới nhất → Σbuckets + bkAmt = max(0, close).
- v4.46: `lines()` ar = coalesce(field_adj field 'ar', advance_request), ar0 gốc. `fifoAR` (o.mode='ar'): nhóm theo AR, nhóm âm + nhóm không AR dồn vào pool trừ nhóm dương cũ nhất; trong nhóm lấp backup rồi khoản thường từ mới nhất; `ars[]` bảng theo đề nghị. `setAr(ids, value)` ghi field_adj (sig như fieldadj); FIELDS thêm `ar`. UI: `#adM` (bp|ar), bảng AR + chọn dòng sổ chi tiết đổi AR.

### Ô tìm bảng tự động (v4.47)
- Cuối `app.js`: MutationObserver gắn `.tsrchw input.tsrch` trước mọi `.tbl` – trong `#dPane` khi ≥ 2 dòng, trên trang khi ≥ 6 dòng và card chưa có ô tìm riêng. Lọc ẩn `tr` theo text (bỏ dấu, nhiều từ = AND). Bảng mới không cần làm gì thêm.
- v4.47.1–2: advance mặc định `group='bp'` (key P:<mã đối tượng>), `group='staff'` gộp S:<mã NV>. adv_recon luôn key P:; key S: cũ tự chuyển; setRecon/clearRecon `expand` S: → các P:.

### Công nợ 138811/138812 (v4.48, `engine/recv1388.js`)
- `lines` hai phía TK 138811/138812, bảng `r1388_wrong(id, side dr|cr, note, to_bp)`: to_bp rỗng = loại khỏi tuổi nợ, có = chuyển sang đối tượng đó. `aging` = lấp số dư (dòng hợp lệ) bằng Nợ mới nhất. report: close theo sổ (đối tượng gốc), adj sau loại/chuyển. IPC READ r88Report/r88Detail/r88Wrong, WRITE r88SetWrong. UI `vR88`, `r88Detail`, `r88Wrong` (trang `r88`).

### Đối chiếu hóa đơn 138812 (v4.49, `engine/inv1388.js`)
- Bảng `inv_cust(acc PK, name, fee, erp_code…)`, `inv_line(pay_date, ym_pay, ym_bill, acc, total, invoice… UNIQUE(invoice, acc, pay_date, total))`. `importBook(sheets)` dò sheet có cột Account + Code ERP (danh mục) và Invoice no + Subscriber (hóa đơn, dòng có Index số). `codeOf(partner)` = tiền tố mã (VTL_HOVEN00316 / VTL_VEN_197). `compare(o)` basis bill (ym_bill ↔ Nợ 138812) | pay (ym_pay ↔ Có 138812); `sus` cặp thiếu–thừa bằng nhau cùng tháng. IPC `inv:import`, READ invCustomers/invCompare/invCell, WRITE invImport/invSetMap. UI `vInv88` (trang `inv88`).
- v4.50: bảng `inv_issue(issue_date, ym, ym_bill, acc, invoice, amt_notax, amt_tax, total… UNIQUE(invoice, acc, ym, total))`; sheet phát hành = có cột hóa đơn + account + ngày phát hành/kỳ cước, không có 'Pay date'. compare basis `issue` (ym) | `issuecyc` (ym_bill) ↔ Nợ 138812, `notax`.
- v4.51: inv_issue thêm `kind (cuoc|bccs), shop, staff, txtype`; sheet BCCS = cột Transaction code + Invoice no + After tax; invoice lưu `số HĐ#mã giao dịch`; acc = `erp:<code>` nếu có Code ERP / tên dạng mã, ngược lại `bccs:<tên>`. compare issue/issuecyc: `src` all|cuoc|bccs, khi chưa có báo cáo phát hành cước thì gộp inv_line theo ym_bill làm cước phát sinh; ERP debit + Nợ 138811 partner LIKE `extra11` (mặc định BC19).

- v4.51.2: inv1388.importBook(sheets,mode,force) chặn nạp trùng — hóa đơn (invoice|acc) đã có trong inv_line/inv_issue → ROLLBACK, trả {blocked,nDup,sample,months,kinds}; app.invImp hiện danh sách trùng trong drawer. Trùng trong cùng 1 file vẫn cho phép.

- v4.51.3: invCell(x,ym,erpFirst) — ô Tổng gửi from/to = tháng đầu/cuối đang hiển thị (IVM); cellDetail lọc BETWEEN cho hóa đơn và ERP.

- v4.52.0: tab Map (inv88): IVF.cl1/cl2 lọc c.last; checkbox data-ick + #icBulk/#icApply/#icClear gọi invSetMap(accs[],code,name) một lần.

- v4.52.4: inv1388 num() hiểu (x), x-, U+2212; BCCS REV regex (return/cancel/hủy…) → âm; nạp lại: hóa đơn âm khớp dòng cũ total=-tot → UPDATE đổi dấu (FX, áp cả khi blocked).

- v4.53.0: inv_issue.neg_adj; INV.bccsNeg(rids,neg) chỉ WHERE kind=bccs (WRITE invBccsNeg); cellDetail trả rid; nút data-bneg trong invCell.

- v4.54.0: compare() cell.pay = ERP Có 138812 theo tháng (không vào diff); bỏ basis pay ở UI; cellDetail trả pay[].

- v4.56.0: cellDetail.match (số HĐ trong diễn giải → acc+tiền → tiền duy nhất); invMatchCard; footSum() tfoot động; customers() srcK bccs/cuoc + thống kê inv_issue bccs, lọc o.src.

- v4.57.0: queries.entrySearch(o) (READ) + entryFind() popup #efWrap, Ctrl+K, nút #btnFind.

- v4.58.0: settings invCollect [{pat,code,name}]; inv1388 effAcc() CASE trên collection||staff → @CODE cho inv_line trong compare/cellDetail; UI invCollDlg (#ivColl).

- v4.60.0: engine/ap331.js (report/detail/setContract field_adj contract/setPartner ap331_partner), engine/ap331x.js (buildXlsx style tự chèn, buildDocx từ vendor/c331_confirm.docx + vendor/c331_tpl.json {row,adv}, token {{DATE}} {{PARTNER}} {{PEND}} {{PSTART}} {{PAY}} {{ADVROW}} {{ROWS}}); main ap:export; trang ap331.

- v4.66.0: recv1388 r1388_exempt(k bp:<bp>|e:<id>, note, exp); markEx → overAmt loại khoản ex.live, exAmt/expAmt; r88SetExempt/r88Exempt.

- v4.67.0: engine/ledgerx.js (lg_line id+side lưu status/grp/how/note/manual/left; report = WRITE lgReport), trang lgr.

### Đầu tư ra nước ngoài (v4.82, `engine/oinv.js`, xuất `engine/oinvx.js`)
- Trang `oinv`. `oiCompute({from, to, term, keepM})` trả `m01`…`m06`.
- 131 và 331 lấy ròng theo đối tượng ở cấp 3 số, giống B01, nên tổng khớp mã 131, 132, 311, 312. Các TK khác lấy theo tiền tố.
- Tuổi nợ FIFO dùng ngày đến hạn, nếu không có thì ngày hạch toán + `term`.
- Số nhập tay mẫu 01 lưu `settings.oinv_m01[from_to]`. Danh sách quy trình lưu `settings.oinv_proc`.
- Xuất bằng ExcelJS ở main (`oi:export`). Nạp mẫu 06 qua `oi:import06`, chuẩn hoá ngày dd/mm/yyyy thành ISO.

### Kế hoạch năm (v4.83, `engine/khnam.js`, xuất `engine/khnamx.js`)
- Trang `khnam`.
- `khPl01({from, to})`:
  - Danh sách dòng `ROWS`, mỗi dòng có loại `t`: `l` luồng (cộng theo kỳ), `b` số dư (quý/năm lấy tháng cuối), `f` công thức, `r` tỷ lệ, `q` VCSH bình quân.
  - `evalCol` tính công thức lặp 4 vòng, vì có dòng tham chiếu dòng phía dưới.
- Số TH lấy theo cặp TK 4 ký tự theo tháng, bỏ đối ứng 911 và 154. Số dư lấy từ `FIN.balanceSheet`.
- KH lưu `settings.kh_pl01[năm][dòng][tháng]`, ghi chú lưu `kh_pl01.note[năm]`.
- `khPl06({from, to})`:
  - Lấy dữ liệu từ `PC.internalRows`; `cls()` phân loại cột E..O.
  - Ánh xạ mã công ty (nb_code) sang dòng mẫu: `ALIAS`, trùng mã/tên gọi khác, hoặc `settings.kh_nbmap`.
  - KH lưu `settings.kh_pl06[năm sau][Q1..Q4][mã dòng][cột]`. Dòng cha (VTT, BC, CTCT) = số của chính nó + các dòng con.
- `kh:import` đọc file mẫu:
  - PL01: cột D–O và AL–AW, khớp dòng theo nội dung.
  - PL06: khối quý bắt đầu từ cột P, 11 cột mỗi khối. Bỏ qua dòng cha để không cộng trùng.

### Nguyên tắc B01 công nợ (v4.85, `engine/fin.js`)
- `DUAL = 138812, 13111, 33111, 33121`: dư Nợ / dư Có tính theo đối tượng (`dualSplit(ym)`, đọc trực tiếp từ entries, có cache theo max(id) + count).
- Các TK công nợ khác: `G(prefixes, side)` lấy số dư ròng từng TK chi tiết từ `trial(…, 0)`, bỏ TK DUAL và 14121.
- `INV_ADV = 14121`: tính vào mã 140 (hàng tồn kho), mục V.7 thuyết minh và mã 10 của B03 gián tiếp (tính l10 trước l09).

### Giám sát tài chính (v4.87, `engine/gstc.js`, xuất `engine/gstcx.js`)
- `gsCompute({from, to, term})` trả `ar`, `ap`, `inv`, `invest`, `tax`.
- Công nợ dùng `OI.debtsG(kind)`, cùng nguyên tắc B01 với Mẫu 03 / 05. Phải trả thêm mục V gồm 333, 334, 335, 341, 343. Tuổi nợ `ag = [chưa đến hạn, < 6T, 6T–1N, 1–2N, 2–3N, ≥ 3N]`.
- Tồn kho: `OI.m04(from, to, 0)`, gộp theo TK × mặt hàng.
- Phân loại theo `settings.gs_rules` = `{ar, ap, inv, tax}`, mỗi quy tắc `[tiền tố TK, regex, nhóm]`, dòng khớp đầu tiên được dùng; mặc định ở `DEF`.
- 7.4: điều chỉnh lưu `settings.gs_adj74[ym]`, tỷ giá lưu `gs_rate74[ym]`.

### Ngôn ngữ giao diện (v4.91, `i18n_en.js`)
- `LANG = ls.get('lang')`; nút `#uiLang` đổi ngôn ngữ rồi tải lại trang.
- Khi `LANG === 'en'`, MutationObserver dịch mọi text node và thuộc tính placeholder / title:
  - khớp nguyên chuỗi theo `I18N_EN` (bỏ dấu ":" cuối hoặc ký hiệu đầu dòng nếu cần);
  - không khớp thì thay theo cụm `I18N_PH`; riêng ô dữ liệu (`tbody td`, `.clamp`, `textarea`) chỉ khớp nguyên chuỗi.
- Thêm chuỗi mới: bổ sung vào `I18N_EN`, không cần sửa mã giao diện.

- Danh mục đối tác (engine/partnerinfo.js, v4.96): ap331_partner (thông tin chung) + pc_contact (nhiều liên hệ, role to/cc/"") + pc_bank. piRecipients(bp) → {to, cc}. Email 331: handle ap:mail (một đối tác / lần, renderer lặp), PDF: apPdfHtml trong main.js.
- Giao việc 331 (v4.97): bảng ap331_assign(bp, ym, staff…), apAssign/apAssignList; email: handle ap:assignMail (một thư / nhân viên, đính kèm biên bản từng đối tác theo kỳ from–to).
- Đối chiếu 15611/14121 (v4.98): engine/goodsrec.js (report theo đối tượng × product, gr_assign, gr_status, settings gr_signers), engine/goodsrecx.js (Excel ExcelJS + HTML theo mẫu), handlers gr:preview/export/mail/assignMail; trang grec (vGR).
- Dòng tiền thanh toán (v4.99.17): engine/payflow.js (Có 111/112/113, phân nhóm theo TK Nợ + partners_cat.kind, chủ nhà trạm = Nợ 24211/Có 331), trang payf (vPF, pfDetail).
- Chi phí trả trước 242 (v4.99.18): engine/prepaid242.js (khoản = TK × hợp đồng, kỳ từ dist_from/to hoặc diễn giải, trạng thái expired/never/over/slow/fast/noperiod), trang p242 (vP2, p2Lines).
- Hợp đồng thuê trạm (v4.99.20): engine/sitelease.js (site_contract; autoMap; reconcile dùng prepaid242.analyze/period; ifrs16), trang slease (vSL, slEdit, slIfrs); prepaid242.analyze = sai sót phân bổ theo đợt.

## Nguyên tắc số tiền (bắt buộc, nhất quán)
- MỌI số tính toán / báo cáo / IFRS / đối chiếu / đầu tư dùng cột `amount` = **Source Amount** (cài đặt `amount_basis` mặc định `'src'`). Không viết SQL tính toán trên `amount_acc`.
- `amount_acc` (Accounted) chỉ dùng làm khoá nhận diện ổn định (chữ ký điều chỉnh sigOf / sigRow: `coalesce(amount_acc, amount)`) và để hiển thị song song.
- Module mới phải đọc `amount`; nếu cần đối chiếu Accounted thì chỉ hiển thị, không cộng vào báo cáo.

## Hợp đồng thuê trạm – ghép mã ERP
- Tab "Ghép mã ERP": `mapReview` chấm điểm mã ERP (cột Contract có phát sinh 242) chưa thuộc HĐ nào: trùng mã HĐ +5, trùng phần đầu mã HĐ +4, chứa mã HĐ +3, mã trạm trong mã ERP +3, mã trạm trong diễn giải +2, cùng đối tượng +2; `addMap` chỉ THÊM mã.

## Theo dõi đầu tư (engine/capex.js, trang `capex`)
- `cx_item` cây hạng mục (parent), nhóm normal/station/freq; tháng proc/pay/ast (+ _a thực hiện); `acodes` = mã tài sản (cột Asset, `*` = tiền tố) → số TH tự động: Nợ 211/213 (lên TS), Nợ 241 (cip_a), Nợ 331/Có 11x có mã (pay_a). Gói thầu: vendor, cval, adv, appr; hạn mức `cx_limit`, KPI `cx_kpi_inv`.
- `cx_ver` phiên bản kế hoạch (snapshot); `cipAging` 241 tồn đọng theo mã TS; `kpis`; `deptReport`.

## Nguyên tắc trải nghiệm người dùng (bắt buộc khi viết giao diện mới)
- Không bắt người dùng chọn lại cái đã rõ từ ngữ cảnh: mặc định theo bộ lọc đang dùng (VD tìm "chỉ bút toán thu/chi tiền" → trường điều chỉnh = Loại dòng tiền).
- Nhớ lựa chọn gần nhất (ls.set) – trường, giá trị vừa áp dụng, bộ lọc, ẩn/hiện thẻ; sau thao tác giữ nguyên bộ lọc, vị trí cuộn, kết quả.
- Danh sách chọn chỉ gồm giá trị hợp lệ theo ngữ cảnh (lọc liên hoàn, theo chiều thu/chi, theo kết quả đang xem) kèm số lượng; chặn lựa chọn sai và giải thích.
- Thao tác hàng loạt: tick / chọn hết, áp dụng một lần, báo kết quả; có hoàn tác (bỏ điều chỉnh).
- Mỗi thẻ có tiêu đề thu gọn được; bảng dài có lọc trong kết quả; xuất Excel đúng những gì đang xem.

- Chi tiết chi phí theo chiều (loccost.detail): tình trạng rà soát lưu ở `dim_mark(id, dim, st ok|wip|bad, note, at)`, ghi qua `locMark(d, ids, st, note)` (st rỗng = bỏ). Lọc Type of cost phải truyền vào SQL (tham số tc) — không lọc sau LIMIT.
- So khớp Type of cost (hoặc mọi chuỗi gốc ERP) từ giao diện: không truyền chuỗi qua thuộc tính HTML (CR\/LF bị chuẩn hoá) — dùng chỉ số mảng; ở SQL so sánh qua NORM().
- Quy tắc khoản mục → phòng ban: engine/tcdept.js, bảng `tc_dept(code, dept_raw, dept_code, name)`; dept_code rỗng = Chưa phân (nhiều phòng ban, không tự chuyển). Khi chuyển ghi Department Sub = tên gốc dùng nhiều nhất đang ánh xạ về mã danh mục đích (để báo cáo nhận đúng), qua faSet field dept.
- Báo cáo theo mẫu (tdReport): mẫu lưu ở `td_tpl` khi nạp file quy tắc; phân cấp theo STT (A\/B = 0, còn lại = số đoạn), dòng lá = dòng sau không sâu hơn, dòng tổng = cộng các lá bên trong. Mục doanh thu khớp theo mã trước "_" của type_of_revenue — mã ERP (1305…) khác mã mẫu (A0xx) nên cần ánh xạ.
- Dòng tiền thanh toán theo chức năng: payflow.reportCf dùng FIN.cfAfter (mã B03 sau cf_adj, khớp theo sigOf) — cần cột amount_acc, partner_credit, cashflow trong lines().
- Kế hoạch chi phí: engine\/budget.js, bảng `bud_plan(year, ord, code, en, vn, dept_raw, dept_code, m JSON 12 tháng)`; TH = Nợ−Có 6xx\/8xx bỏ 911, khoá mã = phần trước "_" của type_of_cost, phòng ban hiệu lực (field_adj dept) ánh xạ dept_map → dept_cat. KH năm tính lại từ tổng 12 tháng (không dùng cột KH năm trong file).
- Định nghĩa chi phí \/ doanh thu dùng chung: loại HẲN bút toán có một vế 911 (điều kiện ở WHERE cho cả hai vế), không chỉ bỏ vế 911 — nếu không vế 6xx\/5xx đối ứng của bút toán kết chuyển sẽ bị trừ. Kiểm tra chéo: tổng locMatrix(dept) = bpCompare.total.A = tdReport (E mẫu + E ngoài mẫu).
- Tránh truy vấn lồng đếm entries theo từng dòng danh mục (không có index department_sub) — GROUP BY 1 lần rồi ghép ở JS.
- Sales Region (entries.sales_region) = mã khoản mục doanh thu A0xx; tcdept dùng KM = coalesce(type_of_cost, sales_region). Sau finalize import, main.js gọi faRebind (field_adj + dim_mark theo sig) vì id bút toán đổi khi thay dữ liệu tháng; fa_ok (xác nhận dòng tiền) chưa có sig nên chưa gắn lại được.
- fa_ok có cột sig (trigger tg_fa_ok_sig tự điền khi INSERT); FA.rebind gắn lại field_adj + fa_ok, LC.rebindMarks gắn dim_mark — main.js gọi faRebind sau mỗi finalize import.
- Thuế TNDN \& hoãn lại: engine\/dtax.js (settings dtax_cfg, dtax_y_<năm>); số dư cuối năm qua FIN.closeAt (fin_close), phát sinh năm theo cặp TK Nợ\/Có bỏ 911. Vật tư trong TS ghi tăng bị trừ khỏi dòng 10 (tránh trừ hai lần) — ước tính = vật tư xuất thẳng lên TS + TS kết chuyển từ 241 × tỷ lệ vật tư trong 241 năm đó, cho nhập tay số chính xác.
- BCTC IFRS: engine\/ifrs.js (tb → sofp → build), engine\/ifrsx.js (xuất nhiều sheet có định dạng). TB tách đối tượng ở cấp TK chi tiết × đối tượng (đầu kỳ từ bút toán trước năm), phần không gắn được đối tượng thành dòng "chênh lệch". settings: ifrs_rules, ifrs_cfg, ifrs_je_<năm>, ifrs_cfadj_<năm>, ifrs_meta.
- Ngắn \/ dài hạn: settings ifrs_lt_<năm> {"TK|đối tượng": {lt, kind}}; tb() gắn r.parts [{line, v}] cho dòng đối tượng được tách — mọi chỗ cộng theo chỉ tiêu phải đi qua parts (byLine, sofp.accs, xuất TB).
- Nối nợ thuê với lịch IFRS 16: ifrs.leaseSched(y) gọi SL.ifrs16(id, {asOf: 31\/12}) cho hợp đồng có bp, khớp chủ nhà theo mã đối tượng (phần "VTL_HOVEN01192" trước tên); bỏ hợp đồng ngắn hạn (≤ 12 tháng). Cờ cfg.leaseAuto.
- Bút toán IFRS 16 (ifrs.l16 \/ applyL16): dòng một vế, gắn nhãn "[IFRS16] " để thay khi tạo lại; nợ thuê ghi vào TK giả L16S \/ L16L (classify luôn đưa vào leaseS \/ leaseL). Cân bằng: GTCL − nợ thuê − trả trước ERP = luỹ kế (thuê ERP − khấu hao − lãi).
- Biển số: ưu tiên cột "Lisence plate" (giá trị danh mục) trước "License plate" (gõ tay). enrich ghi đè plate bằng giá trị mới (coalesce(?, plate)).
- Chi phí theo xe / vị trí: groups(plate|location) dựng động theo khoản mục gốc (mã có plate trong dữ liệu ∪ GROUPS.plate), tên lấy từ type_of_cost \/ cost_cat; không còn dùng setting veh_groups.
- Khoản mục loại khỏi theo dõi (xe \/ vị trí): settings grp_excl_plate \/ grp_excl_location; groups(d, withExcl) – locGroups trả cả khoản mục bị loại (excl: true).
- Tìm chức năng: NAVKW (từ khoá không dấu theo trang) và NAVFEAT ([tên, trang, việc làm sau khi mở, từ khoá]) trong app.js – thêm trang \/ tab mới thì bổ sung vào đây.
- Phân tích TK thuế: engine\/taxacc.js, bảng tax_period(id, side, period, note, st, sig) – 1 dòng phân tích \/ vế TK thuế; settings taxacc_accs, taxacc_lag; faRebind gắn lại theo sig.
- TK thuế: tax_ok(acc, period, credit, debit, n) = ảnh chụp lúc xác nhận; report so ảnh chụp ⇒ conf ok | stale; trạng thái hiệu lực dòng stEff: tay > kỳ xác nhận > tự động nghi ngờ (kỳ chênh ≠ 0).
- TK thuế – phân tích tự động: autoProfile(LA) lập từ TOÀN BỘ TK thuế (không theo lọc TK) + reasonsOf(x) → x.why [{k, t}]; stEff: tay > sus (lý do cấp dòng) > chk (chỉ kỳ lệch) > ok.
- Ô date \/ month: bộ lọc toàn cục (capture) trong app.js chặn change khi năm chưa hợp lệ (regex ^(19|20|21)\\d\\d), trì hoãn 800 ms, phát ngay khi Enter \/ blur – trang mới không cần tự xử lý.
- Kỳ kê khai mặc định: descPeriod(diễn giải) > lag (dòng nộp tiền) > ngày CT; x.pSrc = desc | lag | date.

- 335 từng bút toán: `deep.lines335` (IPC `deepLines335`) dựa trên `accrual.match` (group có `accRows`/`relRows`); huỷ phân bổ FIFO theo ngày trong group. UI: Phân tích chuyên sâu › Trích trước › tab `lines`.

- Sao kê ngân hàng: `engine/bankstmt.js` (parse 4 mẫu + bảng bank_acc/bank_tx/bank_imp; nạp = xoá dòng TK trong [d1,d2] rồi chèn). Mosan sắp xếp nối chuỗi số dư trước/sau. BNCTL: dòng đầu file có số dư sau GD, số dư đầu = bal − cr + dr của dòng đầu (header Opening của ngân hàng không tin được). IPC `bs:import`, `bs:xlsx`; trang `bank`.

- Đối chiếu sao kê ↔ 112: `bankstmt.recon(from,to,banks,tol)` gom tài khoản NH theo `bank_acc.gl` (mặc định 1122, MOSAN 11212; so khớp theo đầu số). ERP không có chiều tài khoản NH trên dòng 112 nên các NH cùng TK được khớp chung một kho bút toán. Đánh dấu tay lưu `bank_mark` theo chữ ký dòng. Lưu ý: `tbl()` nhận mảng dòng, không `.join('')`.

- Thuế: `taxacc.report().balChk` – số dư cuối (SQL toàn bộ đến `o.to`, theo mức TK) so với credit của kỳ cuối có kê khai ≤ kỳ của `o.to`; `prior` = kỳ trước còn chênh.

- Thuế: trạng thái tự động lưu `tax_auto(id, side, st, auto, why, sig)`, chỉ ghi khi `txAnalyze` (= report({run:true})); report chỉ đọc. Ưu tiên: st tay > đổi kỳ chờ xác nhận (chg) > tax_auto > chưa phân tích. rebind gắn lại cả tax_period và tax_auto.

- Thuế: setting `taxacc_datefirst` {accs, lag} – TK theo kỳ hạch toán (pSrc 'date' / 'dflag'), không dùng descPeriod.

- Phân tích TK theo kỳ: `taxacc` có preset (`taxacc_presets`, `taxacc_active`); preset 'tax' dùng khoá cài đặt cũ, preset khác khoá `<key>@<id>`. Bảng tax_period/tax_ok/tax_auto dùng chung (khoá theo bút toán/TK). IPC txPresets/txSetActive/txSavePreset/txRemovePreset.

- Thuyết minh bên liên quan: `partners.rpNote(year)` (giao dịch = internalYears có điều chỉnh, excl ước tính; số dư cuối năm áp dụng ig_adj out/move, tách TK thu hộ của công ty `rp_cfg.passCos`). UI IG.m='rp' trong vInternal.

- Trường mới: entries.bank_account / bank_account_cr (SRC bankDr/bankCr). bank_acc.erp = danh sách TK ngân hàng ERP ghép (phân cách |). agg.srev = sales_region; phân tích doanh thu dùng coalesce(srev, trev); KQKD vẫn theo trev (mẫu).

- Kết quả hoạt động: `engine/opres.js` (bảng or_cat nạp từ sheet DM; report từ agg: rev = coalesce(srev,trev) TK 5/7 Có−Nợ, exp = tcost TK 6/8 Nợ−Có; mã = phần trước '_'). Ledger kind 'or'. Trang `opres`.

- NGUYÊN TẮC: mọi dữ liệu người dùng gắn với bút toán phải sống sót khi nạp lại (id đổi). Bảng mới khoá theo id → thêm vào KEEP trong queries.js (cột sig + trigger + rebindKeep chạy trong faRebind sau finalize), hoặc khoá theo chữ ký nội dung ngay từ đầu.

- Thông báo chi phí trưởng bộ phận: bảng dept_head (dept_code → staff_code, cc, sent_at); budget.notice(); engine/bpnotice.js (pdfHtml / mailHtml); IPC bp:noticePreview, bp:noticeSend; tab BPF.tab='notice'.

- CSDL WAL: main.js tự checkpoint (qa('walCheckpoint')) 1,5 s sau mỗi WRITE và khi before-quit, để accsoft.db luôn đủ dữ liệu khi người dùng sao chép sang bản mới.

- Cây ngân sách: bảng bud_tree (nạp từ DM_CP_PB); bpnotice.treeRows / app bpTreeRows (nhóm cha cộng con, bỏ 0). Tab tờ trình BPF.tab='stmt' (bpStmtTab).

- Tờ trình Word: engine/totrinh.js build(vendor\/totrinh_tpl.docx), IPC bp:stmtDocx; tab stmt nút #stDoc/#stBlank. Mẫu dựng bằng python-docx, placeholder {{UNIT}},{{TITLE}},{{R_NO}}...
- bpnotice: f() làm tròn số nguyên; trow dùng chung cho bảng chi tiết và bảng vượt (treeRows).
- bp:import tự gọi bpImportTree khi có sheet DM_CP_PB; treeRows: cây rỗng → danh sách phẳng.
- bpnotice.pdfHtml: thead display:table-header-group (lặp tiêu đề), tr break-inside:avoid; mục đánh số La Mã; khổ dọc.
- bpnotice: T.vi \/ T.en, o.lang; mailHtml(n, body, o); fileBase(n, o). UI notice: NT.lang, NT[lang].subject\/body, CC chips (email1||email2) qua datalist ntCcList.
- bpNotice: en = cost_cat.name ưu tiên; treeRows leaf en = x.en || tree.en.
- treeRows(tree, rows, cat): nhóm en = cat[PFX+stt] (PFX suy từ lá có code kết thúc bằng .stt); n.catEn từ cost_cat.name.
- mailer.sendAll: KHÔNG đặt chú thích // trên cùng dòng với thuộc tính sendMail (từng làm mất subject/html từ 4.97.2 đến 5.8.7).
- mailer.sendAll: retry 3 lần với transport mới cho lỗi kết nối.
- fund353.js: fund_cls(doc, side, y) lưu typ (kt|pl|mix|none), fy, kt; mix chưa nhập kt → tính chưa phân loại. Trang fund353 (vFQ), cấu hình TK quỹ settings.fund353_cfg.
- fund353: doc.ob khi mọi dòng đối ứng OB; report.ob {kt,pl,un,tot,data,manual}; byFund dk/ktDk/plDk + cum = cuối kỳ; cfg.ob nhập tay.
- Nguyên tắc UI: thay đổi dữ liệu phải ghi nháp + nút Lưu + ask() xác nhận; không tự lưu khi change, không để dòng nhảy khỏi bộ lọc sau khi lưu (FQP\/FQMV như TXPEND\/TXMV).
- aq(): WOPS = lệnh ghi cần xác nhận (uiModal), bỏ qua nếu ask/askText được đồng ý trong 6 s (cửa sổ trượt); Huỷ ném lỗi cancelled, vẽ lại VIEWS[PAGE]. Lệnh ghi mới thêm vào main.js WRITE thì thêm vào WOPS (trừ lệnh chỉ lưu trạng thái xem).
- Bộ lọc lưu localStorage: luôn kiểm giá trị còn nằm trong danh sách chọn, không thì bỏ (tránh select hiện "Tất cả" mà vẫn lọc).
- vFQ: data-fqgo trên ô tổng hợp → FQF {amt (kt|pl|un: phần >0 của CT, gồm CT trích chung đã tách), side, fy, y, nob (bỏ CT số dư), lbl}.
- bpnotice.rnd(n): báo cáo hiển thị số nguyên thì làm tròn ở dòng lá trước, tổng = tổng số đã làm tròn.
- Hiệu năng: lọc TK theo khoảng (acc>='112' AND acc<'113') để dùng ix_e_accd\/ix_e_accc, không dùng LIKE '112%' hay substr(); không trả object lồng (vd t.a chứa a.rows) qua IPC.
- Rà soát hiệu năng 11\/2026 (1,3 tr bút toán): còn chậm 1,5–4 s ở fcst, inv\/data, grec, ifrs, capex, dtax, aging, p242, ap331, adv do mỗi câu SQL quét toàn bảng (~0,45 s). Hướng xử lý: dùng bảng tổng hợp (fin_mv\/fin_pmv\/agg) hoặc lọc TK theo khoảng; danh sách năm lấy từ months.
- db.js: ix_e_cov(acc_debit, acc_credit, account_date, amount, ym) + ANALYZE lấy mẫu khi chưa có sqlite_stat1 (thiếu thống kê thì chỉ mục phủ ít tác dụng).
- Bộ lọc lưu localStorage khai báo bằng lsF(key, defaults) (đăng ký FREG, ghi nhận trang dùng qua Proxy); go() gọi staleFix() + fltBtn(). Trường FKEEP (tab, view…) và FDATE (from, to, asOf, year…) không bị Bỏ lọc.
- Menu: navExtra() dựng #navX (ghim ls navPins, gần đây ls navRecent) bằng bản sao nút gốc; gọi trong go().
- draftBar(anchor, n, txt, onSave, onCancel): thanh nháp dùng chung (class draftBar, tìm theo anchor). Bảng nhập nhiều ô dùng nháp + Lưu, không aq() trong onchange.
- qcache + data_ver (trigger UPDATE\/DELETE entries = e; mỗi lệnh ghi từ giao diện = w, qworker gọi bumpVer khi job.w). persist(name, fn, eOnly) bọc hàm nặng (inventory eOnly, fcCompute); args.refresh bỏ qua đệm. Giữ tối đa 300 kết quả.
- persist thêm aging, p242Report (không eOnly vì phụ thuộc điều chỉnh \/ danh mục). Tính nền trong app.js (setTimeout 8 s) dùng đúng tham số mặc định của trang.
- persist thêm dtxSummary, dtxCompute, ifBuild; tính nền theo DTF.year \/ IFF.year.
- persist thêm apReport, advReport; apArgs()\/advArgs() dùng chung giữa trang và tính nền (khoá đệm phải trùng tham số).
- UI: tab chuyển màn hình dùng class ptab (.on), không dùng btn primary. fmt2 cố định 2 số lẻ. Badge trung tính b-out.
- overview(): open \/ openH (st=open), byRule.open; "chưa xử lý" = trạng thái open (khớp tab Chưa xử lý trang Lỗi).
- Trang Lỗi: where() text tìm thêm er.u, er.dept và er.rule IN textRules (giao diện khớp tên loại lỗi qua fTextRules). Select fRule\/fUser\/fDept đặt data-srch="1" để không gắn ô tìm phụ.
- CSS: .subtabs button.on \/ #dpCtl .tabs button.on cùng kiểu ptab.on; .kpi .v dùng container query (cqi) để tự co.
- moreMenu(sec): MOREMENU[sec] = id các nút chuyển vào menu "Thao tác khác" (MutationObserver tự gom lại khi trang vẽ lại; giữ nguyên nút và sự kiện).
- jvoucher.js: COLS = 121 tiêu đề GL Journal (A–J phần chung, K… dòng). jv(hdr JSON, lines JSON) giữ mọi cột kể cả cột ẩn → xuất trùng file gốc. Xuất biff8 (.xls) ở main jv:export.
- KHÔNG chèn chú thích // giữa dòng mã một dòng dài (đã gây lỗi 2 lần) – dùng \/* *\/.
- Huỷ trích (quy tắc đơn vị): giữ nguyên TK Nợ\/Có + đối tượng Nợ\/Có + khoản mục của bút toán trích, số tiền ÂM, diễn giải tiền tố "VTL: Adjust"; mỗi số CT trích gốc = 1 phiếu (reversalErpBook byDoc).
- CHUẨN FILE EXCEL XUẤT RA (bắt buộc):
  1. Báo cáo dạng bảng: dòng 1 = tiêu đề cột → đi qua saveXlsx / xlsxBuffer(wb, name) (prettify + stylize: 3 dòng tiêu đề báo cáo, tiêu đề cột nền cam, số #,##0.00, ngày dd/mm/yyyy, lọc, cố định dòng, co vừa trang in). Thêm tên báo cáo vào TITLE (xlsfmt.js) theo tiền tố tên file.
  2. Biểu mẫu (dòng 1 chỉ có 1 ô = tên biểu mẫu): prettify tự nhận diện → formify (giữ bố cục). Không đặt thông tin rời (số dư, ghi chú) ở dòng 1 của bảng – để sheet riêng.
  3. File nạp ERP / nạp lại app: giữ thô (XLSX.write trực tiếp hoặc tên khớp XF.RAW). Mẫu điền rồi nạp lại → thêm tiền tố vào RAW.
  KHÔNG ghi R.toBuffer(wb) thẳng ra file / đính kèm cho báo cáo – luôn dùng xlsxBuffer.
- PDF: chân trang theo ngôn ngữ văn bản – hasVi(html) ở main.js. Ô vàng trong báo cáo Word ĐTRNN là chủ ý (đơn vị tự bổ sung).
- Phông văn bản: Times New Roman – PDF qua BRAND.pdfHtml (CSS), Word qua BRAND.docxFont (hook fs.writeFileSync .docx + đính kèm email).
- Excel: BRAND.xlsx = xlsxLogo + xlsxFont (Times New Roman, bỏ scheme theme) – áp cho mọi .xlsx ghi ra \/ đính kèm, trừ RAW.
- Email: BRAND.mailFont(html) trong wrapper mailer.sendAll (main.js) – mọi thư Times New Roman.
- Phông giao diện: biến CSS --font (index.html) = Times New Roman; biểu đồ lấy theo phông body.
- Minh hoạ trạng thái trống: ILL {start, empty, search, done} + emptyRow() trong tbl0 (chọn hình theo câu thông báo qua illOf).
- 5.13.1: #ovDone (vOverview: o.errs>0 && !o.open) dùng ILL.done; bảng #tErr trống → emptyRow(n, errEmptyTxt()) – 🎉 trong câu = hình 'done'. illOf thứ tự: 🎉 → done; phù hợp/lọc/không tìm thấy → search; regex xong → done. Hero có svg.hero-art (CSS ẩn < 1180px, .hero padding-right 280px).
- 5.13.2: Phông GIAO DIỆN = --font Segoe UI… (sans-serif); Times New Roman CHỈ cho văn bản xuất (BRAND.*) – không đổi lại giao diện sang serif. Cỡ chữ: api.zoom (preload webFrame.setZoomFactor), ZOOMS / zoomGet / zoomSet (ls ui_zoom), select #uiZoom trong .uitools. Nhãn nút topbar bọc <span class="tl"> – container query trên .topbar ẩn khi hẹp. Không dùng font-size < 10px.
- 5.14.0: engine/finkpi.js (FK) – trang fkpi (vFK). Bảng fk_store(k,v): file (xlsx gốc), book (JSON ô {v,f}), ver, manual {'Sheet!A1': số}. detect(): bảng chính = dòng tiêu đề ≥5 năm + 1 ô dd/mm/yyyy (cột năm hiện tại); Nộp thuế = tiêu đề 'Năm YYYY' (+ cột Account); KQKD = tiêu đề 'Khoản mục ( Tiếng Việt)', cột số liệu bên phải, khớp dòng mẫu kqkd theo tên + độ lệch dòng phổ biến. evaluate(): bộ tính công thức Excel (+-*/^ %, SUM/AVERAGE/MIN/MAX/ABS/ROUND/IF/IFERROR, tham chiếu sheet khác); ô không phụ thuộc ô ghi đè → giữ số cache của file; liên kết file ngoài [n] → giữ cache. Ô trống cột hiện tại + cột trước có công thức → shiftFormula (dv) và ghi công thức khi xuất. Xuất = patchXlsx vá XML file gốc + fullCalcOnLoad; main ghi bằng fs.promises.writeFile (tránh hook BRAND.xlsx đổi phông file của đơn vị). Không đưa số liệu file của đơn vị vào repo.
- 5.15.0: engine/fshist.js – trang fshist (vFS, fsDetail). Bảng fs_store(book, ver, manual). Dùng lại finkpi.parseBook / evaluate / shiftFormula; fixXlsb() sửa tham chiếu tương đối xlsb (D1048582 → D6). layout(): dãy ≥5 cột năm liên tiếp; năm hiện tại = năm lớn nhất; cột tên = A hoặc B (nhiều chữ hơn); cột Đ.vị / Tiêu chuẩn = meta. rowsOf(): dừng ở 'Top Side entries' / '* The lines…' hoặc dòng cuối có ≥3 số; bỏ dòng 'Check' và dòng không tên có số < 10. ledgerOv(): ifBuild(Y) (persist) → SOPL theo I, SOFP theo LINES key + mục (AC/AN/LC/LN/EQ), SOCF theo cf (phần 'other' chưa phân loại dồn vào dòng trade payables), Aset theo notes.ppe/intg; tiền cuối kỳ = cf.close (file có công thức '+D50+D51-1'). Ô trống năm hiện tại + cột năm trước có công thức → kéo công thức. Ratio tự tính qua công thức file.
- 5.15.1: fsCompare() – FSF.cmp ['Sheet|row'] (≤8, ls fsPick), FSF.cv {type, idx, from, to}; FSPRE nhóm gợi ý theo kind + regex nhãn; 2 trục khi trộn USD với chỉ số (fsUnit ≠ 'USD' → y1); quy về 100 = v/|năm đầu khác 0|·100; CAGR bỏ năm hiện tại.
- 5.15.2: fsCompare: cfgOf(pdf) dùng chung cho màn hình / PDF; #fsPdf vẽ Chart ngoài màn hình (responsive:false, devicePixelRatio 2, plugin nền trắng, Chart.defaults.font.family tạm = Times New Roman) → toDataURL → HTML → api.fsPdf → main 'fs:pdf' (BRAND.pdfHtml(BRAND.html) + printToPDF landscape).
- 5.16.0: engine/mgkq.js (trang mgkq, vMG, mgDetail). mg_store(book, ver, imp {đơn vị: {năm: {dòng: số}}}). layout(): dòng tiêu đề ≥10 ô năm, khối năm liên tiếp, tên khối ở dòng trên (khối có 'Cộng' = tổng). Dòng file = row của mẫu kqkd (đã kiểm 522/522). evalRows(T, P, leaf) tính đủ dòng theo mẫu (dùng kqkd.compile) – khớp 100% số file từng đơn vị. Năm có số mới: ghi đè MỌI dòng của khối (kể cả ô công thức: file có ô công thức đọc lỗi, vd BE96 '95,40'); Cộng ngang = Σ dòng lá đơn vị (+ tham số của đơn vị dùng app) → evalRows. Năm cũ giữ số file (file có Cộng ngang ≠ VTL+TFU ở dòng 50 Lãi vay ngân hàng 2013/15/16/17 – giữ nguyên). vendor/xlsx.full.min.js: BrtName (hàm fg) bọc try/catch khi đọc Ptg tên vùng ('Bad SerAr: 63') – khi nâng cấp SheetJS phải vá lại.
- 5.16.1: vMG MGF.lvl 'sum' | 'det' | 'both' (dòng tiêu đề {hd}); mgTerms(expr) → [{row, k ±1 | null nếu có × ÷}] (SUM(Ra:Rb,…) ± Rn, gộp hệ số – 'SUM(R99:R117)-R103-R104' bỏ 103/104); mgCompo() bảng cấu thành trong mgDetail (MGF.cy năm). Đã kiểm: 149 dòng cộng/trừ × 3 khối × 2025/2026 khớp 100%.
- 5.16.2: fin.balanceSheet: INV_ADV=['1412'] (cả oinv); prov('1'..'4') tách 229 theo TK chi tiết (không có 229x → 229 = phải thu); 133/333 dư Nợ–Có theo TK chi tiết (G); 242 ngắn hạn theo tên TK /short-term|ngắn hạn/ → '151b'; mã mới '141b','149','151b','330','331b','337b','338b','341b' (347 rời '322'). FIN.setLt(fn) – queries gắn IFR.ltList(y) (persist 'finLt', khoá = ifrs_lt_y + ifrs_cfg + site_contract). oinv m02 theo mã B01; AP_SEC: 138812 dư Có ở mục III. BACC (app) cập nhật mã mới. Chưa xử lý: tương đương tiền trong 128 (cần biết TK / tiền gửi ≤ 3 tháng).
- 5.16.3 – NGUYÊN TẮC CÔNG NỢ (người dùng chốt, áp dụng mọi báo cáo): CHỈ 1311, 3311, 138812 tách dư Nợ / dư Có theo đối tượng; TK khác = số dư ròng theo TK chi tiết (không theo đối tượng). fin.js / oinv.js DUAL = ['1311','3311','138812'] (tiền tố); ifrs.js CFG.split = cùng danh sách, tb(): isDual / needP (ltAccs chỉ để tách dài hạn, xếp chiều theo số dư ròng TK); cfg() chuyển cấu hình cũ '131,331,138'. Kiểm thử bằng DB nhỏ dựng có chủ đích (mỗi TK đối tượng A dư Nợ 100, B dư Có 40).
- 5.17.0: fin.balanceSheet(from, to, {trace:true}) → result.trace[code] = [{key, acc, name, tag, ob, cb, d, dr, cr}] – ghi nhận trong sum / G / D / P4 / prep / invAdv / lt / pl (TR toàn cục trong hàm; quiet() cho pos). Dấu trừ trong bảng L phải viết thành tham số (sum(…, w, -1), lt(k, w, -1), G(…, side, -1)) để truy nguồn đúng dấu – KHÔNG viết `-sum(...)`. Dòng '~' = phần chưa truy được (phải luôn rỗng). oinv m02: rows[i].codes (mã B01), m02.detail (dòng lá B01 + path cha); UI oi2Draw (OI2 {sel, chg, sort}); oinvx sheet '02-CT'.
- 5.17.1: payflow report / reportCf trả thêm cn {kỳ: số chứng từ khác nhau} và docs (tổng) ở tổng, nhóm (GA), nhóm con, đối tượng – khoá chứng từ dk(x) = document_no (không có → id). UI vPF: PFF.show 'b' | 'a' | 'n', cột Số GD, sheet Excel 'So giao dich'.
- 5.17.2: payflow lines(o): o.noDep → bỏ Nợ 128%; UI PFF.dep (mặc định true) → noDep cho pfReport / pfDetail.
- 5.18.0: payflow lines(o): o.dir 'in' (Nợ tiền) | 'out' (Có tiền); ca / bp = TK / đối tượng đối ứng (classifier dùng x.ca, tham số inn: 515 → FIN, 131 / 511 / 3387 → CUS). G_IN / SUB_IN cho chiều thu. summary(o) = report in + out → open / close / net theo kỳ (đầu kỳ = số dư tiền trước from từ entries), depNet khi noDep. UI: PFF.dir 'in' | 'out' | 'sum', pfTabs / pfTabsOn, pfSum (READ 'pfSummary').
- 5.19.0: engine/cashproc.js (make(db, all, get)) – trang 'cproc' (vCP, cpB01 / cpB02 / cpDet / cpRule, CPF). lines(dir) = bút toán tiền 111/112/113 không đối ứng tiền, bỏ OPENING_BALANCE; giao dịch = source_table|document_no (txk). Quy tắc settings 'cp_rules' {method, biz, recv, orgRe} (DEF trong file; khớp dòng đầu tiên), mô tả 'cp_texts' {b01: {'thu|nv' | 'hình thức|nv' | 'hình thức|Cộng', _unit}, b02: {'nhóm|Cá nhân/Tổ chức', _hdr, _notes}}, chỉnh tay CN/TC 'cp_ptype'. importTexts(aoa Bieu 01, aoa Bieu 02) đọc file mẫu (main 'cp:importTexts'). Xuất Excel engine/cashprocx.js build(report, {label}) qua main 'cp:export'. Nhóm 'Khác – Gửi tiền có kỳ hạn' bị loại khi noDep (mặc định).
- 5.20.0: Lĩnh vực lỗi (errors.dom, err_sum.dom, err_doc.dom; migration drop + dựng lại err_sum / err_doc khi thiếu cột). rules.js: DOMS, DOM_RULES, DOM[k] ('*' = theo TK – domAcc), domOf(k, dr, cr), domSql(rule, dr, cr) dùng trong db.fillErrCols (điền dom IS NULL). Mọi INSERT err_sum có 8 cột (… dept, dom, n). Bộ lọc f.dom ở where / sumWhere / errorGroups(err_doc) / errorFacets (COLF.dom, doms = số theo thẻ); f.trev lọc type_of_revenue. Set rules mới trong worker.setRules: TCOST_ACC_ODD, TREV_ACC_ODD (≥10 dòng, TK chủ đạo ≥80%, TK ≤5%), CASH_NEGATIVE (luỹ kế 111 theo ngày, cần OPENING_BALANCE), CASH_NO_BANK (trường dùng ≥50%); row rules INV_ODD_PAIR, INV_NO_QTY. queries.itemAcc(kind 'cost'|'rev') từ agg. UI: #domTabs, #domHint, #iaCard (details) – FIL.dom lưu ls 'errDom'. RULES_VERSION 17.
- 5.20.1: queries.itemAcc trả mọi khoản mục (kể cả 1 TK); itemFields(kind, field) – IFLD {loc, plate, contract, bp, asset, dept, inv, srev, desc} (loc = bts_site → location → field_adj 'location'); itemLines({kind, item, acc, field, missing, limit}) – toàn bộ dòng hạch toán. UI iaDraw (IAF = lsF('iaPick') v 'acc'|'fld', all, q, fld, srt) + iaLines (drawer, xuất Excel).
- 5.21.0: engine/tbal.js make(db, all, get): report({from, to (ngày), accs (tiền tố), view 'acc'|'bp', q, hideZero}) → groups (cấp 3) → kids (TK chi tiết) → bps (đối tượng; NOBP '(không có đối tượng)'); ledger({acc, bp, exact, list, from, to}) trả ob, before (đầu kỳ + phần bị cắt), rows {side, debit, credit}. queries.ledger(spec.kind==='tb') chuyển sang tbal; tbReport / tbAccs. UI vTB (TBF = lsF('tbPick'), TBX mở rộng), bấm td.n dòng tr.tbA → openLedger; nhấn đúp tr.tbP → openLedger TK × đối tượng; openLedger KPI số dư cuối kỳ dùng d.ob khi có.
- 5.21.1: tbal.report o.kinds (mã kind partners_cat; '__none' chưa phân loại, '__nobp' không đối tượng) – luôn tính theo đối tượng rồi gộp về TK; kindOf(parts) khớp code_name hoặc tiền tố mã như partners.kindMap; trả kindNames, kindCounts, kids[].bpl (acc view + lọc nhóm), bps[].k. tbal.ledger o.bps = danh sách đối tượng (IN) khi lọc nhóm. UI TBF.kinds (chuỗi phẩy), #tbK.
- 5.22.0: engine/tbledgerx.js build(items [{acc, name, L = tbal.ledger, obBp}], {from, to, byBp, note}) – ExcelJS, sheet 'Tong hop' + mỗi TK một sheet, số dư luỹ kế công thức J{r-1}+H-I. main 'tb:ledgerX' (preload api.tbLedgerX(o)) gọi qa('ledger', {kind:'tb', …, limit:1e9}) cho từng item (≤ 300). UI: #tbLX trên trang; openLedger thêm nút khi spec.kind==='tb' && spec.xl (tbSpec dựng spec + xl).
- 5.23.0: budget.compare trả lastYm (tháng cuối có bút toán trong năm). bpStmtTab: SF.scope 'dept'|'co' – co dùng compare view 'co' (dept '') + 'bydept' cho bảng theo phòng ban; dept dùng thêm compare 'co' để hiện so sánh toàn công ty; cảnh báo short khi tháng cuối < BPF.to; tr[data-stl] nhấn đúp → bpLines(x, dept|'', {year, from:1, to}).
- 5.24.0: jvoucher COLS = gl_journal_headers.json headers (126) + labels (dòng nhãn) – toAoa xuất 2 dòng tiêu đề (o.noHead bỏ), fromAoa tìm dòng có 'DocumentNo' trong 5 dòng đầu. C thêm contract, innorm, bcenter, pbudget, fund, egroup. srcDocs({from, to, q}) chứng từ có Có 335 (jv = id phiếu huỷ đã tạo qua hdr._srcDoc); fromEntries({docs, period 'YYYY-MM' | date, prefix, dept}) – mỗi CT một jv kind 'rev', chỉ dòng Có 335, số âm, memo fund / egroup / bcenter theo khoản mục từ jv cũ; toAoaMany(ids) + main 'jv:exportMany'. UI jvSrcPick (JVS), xuất gộp #jvXM.
- 5.24.1: mẫu nhập GL Journal = MỘT dòng tiêu đề (tên trường) – toAoa / toAoaMany không xuất dòng nhãn. C.appr = 'ApprovedStatus[Name]'; fromEntries đặt appr / check = 'Approved', o.docStart (vd VTLMN26110086) đánh số tăng dần; nextDocNo(period, prefix='VTLMN') = tiền tố + YY + MM + max(4 số) + 1 từ entries và jv.
- 5.25.0: jvoucher.accrualStatus() → Map id dòng trích (Có 335, a>0) → {st: rev | settle | bal0 | open, doc, d}: khớp 1-1 với N|cr|dr|đối tượng Có (số âm) hoặc D|tk335 Nợ|đối tượng Nợ (số dương; Có 6/7/8 = rev, khác = settle), đúng số tiền, ngày ≥; chưa khớp mà số dư 335 × đối tượng ≈ 0 → bal0. srcDocs o.st 'open'|'done'|'all' trả status (open/part/rev/settle/bal0), nOpen, aOpen, revDocs. fromEntries mặc định chỉ dòng 'open' (o.all = mọi dòng). main jv:exportMany: aoa ≤ 1 dòng mới báo trống (mẫu 1 dòng tiêu đề).
- 5.25.1: jvSrcPick – thay đổi checkbox KHÔNG gọi draw() (draw dựng lại innerHTML → mất ô tìm tsrch tự gắn và vị trí cuộn); foot() cập nhật #jsSum / #jsMk; #jsAll chỉ chọn dòng đang hiện (tr hiển thị). Nguyên tắc chung: thao tác chọn trong bảng có ô tìm tự gắn (.tsrch) không được vẽ lại bảng.
- 5.26.0: engine/ecl.js make(db, all, get): report({asOf, accs, term, q, kinds}) – load() theo TK × đối tượng của vế TK (bỏ Nợ – Có cùng nhóm cùng đối tượng), open(L, at, term) phân bổ số dư cho khoản Nợ gần nhất (FIFO), rollRates(S, asOf, n) ảnh chụp cuối tháng, nhóm tháng 0..12 (12 = > 360 vỡ nợ), rr / pd; rateM = pd × LGD × (1 + fl) hoặc ma trận tay (MB2IB). VAS theo số tháng quá hạn (vbOf). Cấu hình settings 'ecl_cfg' (DEF), đánh giá riêng 'ecl_ov' {'TK|đối tượng' hoặc '|đối tượng': {ifrs, vas, note}}. book = số dư provAcc (2293). UI vECL (ECF), eclSum / eclBp / eclMx / eclJe, eclDet, eclOv, eclExport.
- 5.27.0: ecl.report rows thêm lastPay, sincePay, bill12, coll12, recov, dso, bal3, riskAuto / risk (0–3, RISK), why[], sug, ass (settings 'ecl_ass' {'TK|đối tượng': {risk, status, dept, owner, action, due, comment, log[]}}), resp (settings 'ecl_resp' [{acc, dept, to, cc}]). mailPlan(o) nhóm theo người nhận; main 'ecl:mail' (send=false xem trước, true gửi + log vào ass). UI eclAssess (thay eclOv), eclMailTab (ECM), tab 'mail'.
- 5.27.1: staff.js isEmp / bpName chấp nhận EMP[_-]?\d+ (VTL_EMP_143_Tên). app.js staffPick(bp, after) – ngăn tìm nhân viên (staffList q, dự phòng tìm từng từ) → staffSetMap; nút [data-adg] trên bảng tạm ứng cho dòng chưa ghép.
- 5.28.0: engine/catsync.js make(db, all, get, PC, ST, DM): scan() (cost = DM.costUnmatched, depts chưa ánh xạ + gợi ý theo tên, đối tượng chưa có trong partners_cat chia pEmp / pBank / pOther, staff chưa ghép), apply(o) (reconcileTmp → cost_cat INSERT OR IGNORE → dept_map / dept_cat mới → PC.upsert NV / NH → ST.autoMatch → nhân viên tạm TMP_<mã EMP> + staff_bp auto=1), settings 'catsync_cfg' {auto, newDept, tmpStaff}, 'catsync_last'. main importFiles gọi catSyncApply sau khi nạp (cfg.auto). queries.staffImport gọi reconcileTmp. UI catSyncDraw (#csCard trên trang Nạp dữ liệu). Lưu ý regex biên từ: '_' là ký tự chữ nên \\b không tách được VTL_…_Banco – dùng (^|[^a-z]).
- 5.28.1: xlsfmt.printFit chèn pageMargins / pageSetup TRƯỚC phần tử đầu tiên trong (headerFooter|rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing…|tableParts|extLst) – SheetJS luôn ghi <ignoredErrors>; sai thứ tự CT_Worksheet → Excel đòi sửa file. Khi chèn XML vào worksheet luôn theo thứ tự: sheetPr dimension sheetViews sheetFormatPr cols sheetData … autoFilter … mergeCells … conditionalFormatting dataValidations hyperlinks printOptions pageMargins pageSetup headerFooter rowBreaks colBreaks … ignoredErrors smartTags drawing legacyDrawing … tableParts extLst.
- 5.28.2: gstc.tax(to) – kỳ T1 → tháng của `to` (YYYY-MM), trả {year, to, m}; compute truyền `to` (không còn to.slice(0,4)). matcher gstc chọn tiền tố dài nhất (hoà → dòng trước). DEF tax: TNCN = 333524, 333522 = withholding trong nước; rules() lọc bỏ quy tắc cũ ['3335','','Thuế TNCN'] trong gs_rules đã lưu.
- 5.28.3: gstc DEF tax thêm 333521 → withholding trong nước; rules() tự thêm 333521 / 333522 vào gs_rules đã lưu nếu thiếu. TK thuế Telemor: 333524 TNCN, 333521 + 333522 withholding trong nước, 33381 withholding nước ngoài.
- 5.29.0: trang `taxm` (engine/taxm.js + taxmx.js, main 'taxm:export', preload taxmExport). taxmForm(ym) → lines trên TK thuế (cfg.accs), ghi Nợ đối ứng 111/112/113 = paid (không vào tờ khai); Tax Type: override settings `taxm_ov` theo chữ ký doc|line|dr|cr|amount|date → theo TK → kw regex (cfg.kw) → suy thuế suất từ dòng cùng chứng từ. book.{due,paid,next} (next = nộp tháng sau). Excel TAX_FORM = SUMIFS(sheet!L Amount, O Tax Type, N Year, M Month) với $I$2 tháng / $I$3 năm; fullCalcOnLoad.
- 5.29.1: taxm.form trả tb[] (acc, obD/obC, dr/cr tháng, clD/clC, sec) + SEC; book[k].tb = PS Có tháng theo nhóm. OPENING_BALANCE luôn tính vào đầu kỳ. Excel sheet TB (G = Arising Credit, M = mục) và TAX_FORM cột J = SUMIF(TB!$M:$M, mục, TB!$G:$G), K = F − J.
- 5.29.2: taxm EXCL = 'Không tính (loại khỏi tờ khai)' – override giá trị Tax Type (taxm_ov) → không khớp SUMIFS nên tự loại; form trả excluded {n,a}, EXCL. DM thêm EXCL cuối danh sách (data validation A2:A{TYPES+2}).
- 5.29.3: taxm ghi chú dòng ở settings `taxm_note` {sig: text≤500}; taxmSetOv nhận [{sig, type?, note?}] – chỉ cập nhật trường có mặt ('type' in x / 'note' in x). lines[].note. UI nháp TMN song song TMD.
- 5.30.0: trang `gl` Sổ cái (engine/glbook.js book{acc,exact,from,to,bp,q,merge,limit}; glbookx.js; main 'gl:export', preload glExport; READ glBook). Đầu kỳ = account_date < from (gồm OPENING_BALANCE); contract/location = coalesce(field_adj, entries); merge theo date|doc; UI limit 5000, Excel limit 0 (đủ).
- 5.30.1: bank (vBS) BSF.xa (TK chọn xuất, ∩ TK đang hiện), BSF.xf/xt (kỳ xuất tháng). bs:xlsxEn nhận accs (preload bsXlsxEn(f,t,b,a)); bs:xlsx lọc rc.groups theo accs; tên file bsTag.
- 5.31.0: trang `yest` (engine/yearest.js; queries yeCompute/yeSetOv; nguồn plBy('e.ym',…,true) theo agg, cache theo data_ver). compute{year,cut,hist,methods,scen} → lines (BASE rev…tax ước theo tháng; DER net/gp/op/other/pbt/pat tính lại), bt = sai số kiểm định từng phương pháp, check = ước vs thực các tháng > cut đã có số. Chỉnh tay settings `ye_ov` key 'năm|k|tháng'.

- 5.32.0: yearest.bs(o) (query yeBs, WRITE yeSetBsOv, setting ye_bs_ov key year|code|m = số dư cuối tháng). bsFn = FIN.balanceSheet (lines có kids; lá = kids null). Tiền 110 = plug, 421b += PAT tháng ước, 421 giữ nguyên. CF gián tiếp map lá → mục 01..36. UI: tab bs/cf trong vYE, YEB cache, YEF.bsMethods.
- 5.33.0: yearest DRV map (code → khoá B02), drvFit(S,cut,code,dv) LS 3 lag + ridge, dv.bal lấy số dư tháng năm trước qua bsAt; mkDv(yr,code) dùng pm (B02 tháng của năm ước) cho tháng > cut. chosen 'auto-b02' khi khoá driver có kind 'man'. Test t27.db (mkye2.js: thu tiền 131 trễ 1–2 tháng) → drv sai số 0,4% < season 1,1%.
- 5.33.1: yearest.compute cut = min(o.cut, dataLast) (tháng chưa có số không là 'thực'); #yeC disable option > dataLast; bs() lấp S[m] trống = S[m-1].
- 5.34.0: yearest.kqPreview(aoa, year) (nhận dạng dòng theo nhãn bỏ dấu KQR, cột 'Tháng N'), kqApply({year, months, file, clear}) → ye_ov + ye_nat (year|dep/prov/pay|m) + ye_kq_meta; bs() dùng ye_nat cho 229b / 138 (natSrc). main ye:pickKq (sheet có cột Tháng N), preload yePickKq; READ yeKqPreview, yeKqMeta; WRITE yeKqApply. UI #yeKqB, #yeKqP preview + draftBar, #yeKqClr.
- 5.35.0: taxm.lists(ym) (LISTS map loại WHT → file/sheet/tiêu đề; PIT gộp HOEMP, R/NR), setGross (taxm_gw), setOv thêm bp (taxm_bp) / pit (taxm_pit); classify tìm đối tác gốc (bpReal/bpHow) chỉ cho loại WHT – cfg.taxAuth regex (mặc định (^|[^A-Z])TAX([^A-Z]|$)… vì tên dạng VTL_VEN_x_TAX), refs = số chứng từ + mã chứng từ trong diễn giải. engine/taxmpack.js build(F, L) → [[file, buf]]; main taxm:pack (chọn thư mục), preload taxmPack. UI tab 'att' txmAtt, TMB/TMP drafts. Test tx10.db (mktx10.js).

- 5.35.1 taxm: TK whtD (333522/333521) không bao giờ vào WAGE; kw 'wage' bị lọc ở cfg()/classify; dòng whtD không khớp → C.whtDdef (mặc định '2.3', 'mặc định nội địa'); whtF 33381 → 2.8 theo TK.

- 5.36.0 taxm bộ kê khai: taxm.pack(ym, D?) → {docs:[{id,file,kind form|pit|wht|svc|cit,cols,rows(key,auto,ed,del,man),iss,edited,out}], edits}; setPack(ym,D) / pkMerge chuẩn hoá; setting taxm_pk[ym][DOC]={t,r:{key:{f:v}},del,add:[{key}]}, FORM={v:{tin,company,other}} + gw→taxm_gw. Queries taxmPk / taxmSetPk (WOPS). taxmpack.build(P, ids). UI app.js txmAtt/pkDraw/pkSheet/pkFormHtml (PKD nháp, xem trước qua taxmPk {ym,D}); CSS .pk-*, .xlt, .pkf trong index.html. draftBar có tham số hint.

- 5.37.0 fund353 UI: tab 'time' (FQF.ty năm, FQF.tk kt|pl) tính client từ R.docs side dr, tháng = d1; FQC/fqCat nhóm nội dung theo regex diễn giải; tab docs thêm lọc FQF.m (YYYY-MM) & FQF.cat. CSS biến --fq-* (KT #257de0, PL #f47230).

- 5.38.0 giấy xác nhận khấu trừ WHT: taxm.certs({from,to,split}) gom rows wht của pack(ym) theo bp+k(+ym); thông tin in: taxm_bpinfo (setBpInfo) → ap331_partner → partners_cat; cfg.address. engine/whtcert.js + whtcert_layout.json (bố cục trích từ mẫu, không dữ liệu khách hàng; ô gộp: gán style object mới từng ô). IPC taxm:certs (api.taxmCertX). UI txmCert/tcDraw (TCF, TCB nháp thông tin đối tác, TCD ngày, TCS chọn).

- 5.38.1 fund353 tab time: FQF.bs 'y'|'fy'; trục AX = tháng YYYY-MM (năm quỹ: mở rộng theo d1 của chứng từ gán quỹ), PRV = kỳ trước dịch +12 tháng; drill-down base {y}|{fy} + m.

- 5.38.2 fund353: autoFy = năm CT (cfg.crossYear=false mặc định); hintFy = năm trong diễn giải khác năm CT; report nCross/nHint; UI lọc only 'xfy'|'hint', checkbox #fqCross.

- 5.39.0 locc/vehc: cấu hình khoản mục hiển thị – engine/loccost.js `setPick(d,{mode:'pick'|'all',codes})`: pick → settings `grp_incl_<d>` (whitelist, mã mới không tự hiện); all → xoá grp_incl, ghi `grp_excl_<d>`. `groups(d,withExcl,from,to)` trả thêm std (tên nhóm chuẩn GROUPS), a/cnt phát sinh kỳ. queries `locGroups(d,from,to)` → {groups,mode}; `locSetPick` trong WRITE + WOPS. UI `dimExcl(d)` (drawer full, nháp + draftBar, bảng data-ts=1 tắt ô tìm tự động).

- 5.40.0 Kỳ làm việc chung: cuối app.js – GP=ls 'gPer' {mode m|q|y|ytd|r, from, to (YYYY-MM), v}; GPSEEN ls 'gPerSeen'{page:v}; GPA[page]={set(g),get()} chuyển sang state riêng (helpers gpDR ngày, gpMR tháng, gpAS asOf, gpYM, gpYR). go(): gpApply(p) trước loadWith (chỉ khi GP.v mới với trang đó), gpBar() sau. Trang mới có kỳ → thêm vào GPA. staleFix không reset khoá FDATE nữa.

- 5.41.0 Việc tháng này (page mclose, #mcBody): engine/monthclose.js STEPS {k,t,p,tab?,d}; metrics(ym) tự tính {auto:'done'|'todo'|'na'|'', m, warn}; settings 'mclose' {ym:{k:{st,note,at}}}, 'mclose_off' [k]. queries mcStatus/mcSummary (READ), mcSet(ym,items,off) (WRITE+WOPS). UI vMC() cuối app.js, MCF lsF 'mcPick', GPA.mclose, mcNav() đếm #navMc. Thêm bước: thêm vào STEPS + metrics.

- 5.42.0 Gộp menu: HUBS (cuối app.js) {k,n,ic,pages}; hubBuild() thêm nút [data-hub] trước trang con đầu, trang con thêm class hubm (ẩn trong .grp:not(.navx), vẫn còn trong DOM cho ghim / gần đây); #hubBar (đầu #content) thanh tab; ls 'hubLast', 'navCfg' {hub, hidden[]} (class navoff). go() gọi hubRemember + hubBuild. navCfgOpen() = Tuỳ chỉnh menu (#ncBtn).

- 5.43.0 Cấu hình chung (page cfgc, #cfgBody): CFGL [nhóm,[{t,d,p,pre,click,scroll,run}]] – thêm cấu hình mới vào đây; cfgGo(). engine/cfgbackup.js: TABLES danh mục, SKIP regex khoá cache; queries cfgExport/cfgPreview (READ), cfgRestore(o,{settings,tables}) (WRITE+WOPS); main IPC cfg:export / cfg:pick; preload cfgExport/cfgPick. CFGK(k) = nhãn nhóm cho khoá settings.

- 5.44.0 Bộ báo cáo tháng: main.js biến PACK + khối patch dialog.showSaveDialog / showOpenDialog(openDirectory) / shell.showItemInFolder / openPath khi PACK bật; IPC pack:begin(name) / pack:item(pre,sub) / pack:status / pack:end(open). app.js PKL [{k,t,p,pre,before,run,btn,sub,def}] – thêm báo cáo = thêm dòng với id nút xuất của trang; packOpen() chọn, packRun() go(p) → click btn → chờ số file trong thư mục tăng; uiModal / alert tạm thay để không chặn.

- 5.45.0 Trích trước 335 (page acr335, #a3Body): engine/acr335.js analyse(asOf, acc) – dòng 335 theo vế, v>0 trích / v<0 huỷ, FIFO theo đối tượng × khoản mục rồi theo đối tượng cho huỷ không khoản mục; TB độc lập (Có − Nợ theo partner, như tbal). queries a35Report / a35Detail / a35Accs (READ). UI vA35 / a35Draw / a35Det, A3F lsF 'a35Pick', GPA.acr335. monthclose bước a335 (dep a35). PKL a335.

- 5.45.1 acr335: a35Det(p,{only,t}) – ô có data-a3c="open" (hoặc dòng data-a3m="open") mở chế độ chỉ còn dư, data-a3i = khoản mục để lọc; trong drawer toggle data-a3v, lọc khoản mục data-a3f.

- 5.46.0 Bảng thông minh (thay khối v4.47 trong app.js): mọi .tbl ≥ 2 dòng được gắn ▾ lọc / sắp xếp cột (cols() dựng lưới tiêu đề rowspan / colspan), thanh .tsrchw (tìm, thẻ lọc .sxchip, Excel dòng đang lọc, gợi ý nhấn đúp). Ô tìm chỉ hiện khi bảng ≥ 6 dòng (hoặc trong #dPane) và trang chưa có ô tìm riêng; tắt ô tìm: data-ts="1"; tắt lọc cột: data-sx="0". Dòng dữ liệu = số ô bằng số cột và không phải dòng tổng (isTot); sắp xếp bị tắt nếu bảng có dòng nhóm giữa bảng.

- 5.47.0 Bảng thông minh:
  - Trạng thái lưu ở ls 'sx.<sectionId>.<hash tiêu đề>.<idx>' (skey / state / save; bảng trong #dPane không lưu).
  - foot() thêm tfoot.sxsum "Cộng n dòng đang lọc" (bỏ cột theo regex NOSUM) và ẩn các tfoot cũ khi đang lọc.
  - Chọn ô: Ctrl / Shift + bấm (td.sxon, #sxSel); Ctrl+C sao chép; phím / focus ô tìm; clip() + toast #sxToast; ls 'sxUsed' ẩn gợi ý ▾.

- 5.48.0 Bảng thông minh:
  - aoa(box) dựng mảng 2 chiều (dòng đang hiện + tfoot); ô có data-x dùng giá trị đó khi xuất / lọc.
  - drawerXl() tự gắn [data-dxl] "Xuất Excel" vào #dPane .ph nếu chưa có nút Excel riêng.
  - Cứu nhấn đúp: 2 lần click < 450ms cùng điểm trên .dbl đã bị vẽ lại → phát dblclick vào phần tử cùng data-* trong cùng host id.
  - Bộ kiểm thử bao quát: scratchpad/dual/crawl.js <db> (mọi trang: ▾, nhấn đúp dòng .dbl đầu, Excel cửa sổ chi tiết).

- 5.48.1 Bảng thông minh: sắp xếp theo đoạn giữa các dòng không phải dữ liệu (dòng nhóm / tổng giữ chỗ); box._orig lưu thứ tự gốc, bỏ sắp xếp thì khôi phục, bảng vẽ lại thì xoá _orig.

- 5.49.0 window.alert: thông báo bắt đầu "Đã xuất / Đã lưu file / Đã tạo file" → uiToast(msg, file) (xFile tách đường dẫn ở cuối thông báo), nút Mở file / Mở thư mục qua api.openFile → IPC 'file:open' (chỉ mở file báo cáo đang tồn tại, đuôi xlsx/docx/pdf/csv…).
  - Rà soát trải nghiệm: scratchpad/dual/audit4.js <db> <trang,...> (bấm mọi nút, nhấn đúp mỗi loại .dbl, kiểm tra tràn ngang, ghi nội dung thông báo); chạy chia nhóm song song vì toàn bộ mất khoảng 20 phút.

- 5.50.0 B09:
  - fin.notes(from, to, {th, rp}); p10() trả type 'p10' {rows ≥ th theo cuối HOẶC đầu kỳ, other, tot, rp[], rpTot}.
  - queries.finNotes đọc b09Info.th (%), rp = PC.kindMap() kind 'NB'; nt.rp từ PC.rpNote(năm của kỳ), số dư phân loại lại theo bản chất (thu = max(thu, 0) + max(−tra, 0)…), excluded.
  - kindMap đọc thêm cột note (mối quan hệ). b09Info thêm th, k1..k5 c / p (thu nhập quản lý chủ chốt), rpTerms. reports.b09Rows xuất p10 + VII.1.
  - Trang rp: igGrid toàn bộ grpInternalRows năm (gộp cờ sus của revAll) để loại / gán lại.

- 5.51.0 Thuyết minh:
  - queries.finNotes chèn section 'V.6' type 'bad' (ecl().report tại cuối kỳ / đầu kỳ: maxDpd ≥ 180 hoặc vas > 0; snap.book / req / vb) và V.12.over (aging(…, 30) TK 331 b[1..6]); fin p10: short / lt (ltOf = LTF.pay).
  - rpSum(Y) dùng chung cho B09 VII.1 và ifRiskNotes(y) (READ) → Notes IFRS mục 27 (IAS 24) / 28 (IFRS 7); ifrs:export gắn r.risk, ifrsx xuất mục 27 / 28.

- 5.52.0 Bên liên quan cá nhân:
  - settings 'rp_persons' [{p, rel}] (partners.rpPersons / rpSetPersons — WRITE + WOPS; partnerPick).
  - personRows: phía cá nhân, bỏ 133 / 333 / 334, áp ig_adj 'out'; coKey 'P:' + p.
  - personNote gộp vào rpNote.cos (person: true, tx.other); rpSum có tx.oth.
  - finNotes rp(bp) nhận cả cá nhân; app gOf 'P:' → nhóm 3.

- 5.53.0 Dòng tiền:
  - Bảng cf_rule (dir, ctr, bp, tc, kw, erp '-' = chưa chọn, code, on).
  - fin.cashLines là nguồn duy nhất: before = ERP | smart; after = cf_adj > rule (điểm cụ thể) > before. smart dùng profile 331 theo đối tượng (cap ≥ 0.8 → 21, byBp).
  - cfReview (nhóm + users + rules hit); cfRuleSet / Del / Toggle (WRITE + WOPS).
  - UI: cfReviewDrawer.

- 5.54.0 Dòng tiền:
  - engine/cfrule.js (score / hit / matcher / load) dùng chung fin.js + worker.js.
  - worker: khớp quy tắc → _cfAdj (bỏ CF_WRONG); mã khác quy tắc → _cfRule → rule CF_RULE (RULES_VERSION 18).
  - fin.ruleMonths đặt analyzed_ver = NULL cho tháng bị ảnh hưởng khi đổi quy tắc.
  - smart: profile 'C|' + khách hàng (disp / o711 → 22 / mix); KW 138 / 338 / 335 → sg.kw (khoá nhóm + điều kiện quy tắc).

- 5.55.0 Cấu hình gợi ý dòng tiền:
  - settings 'cf_cfg' {capVen, capMix, dispC, dispMix, o711 (%), capUsers[], kwOn, kw[{ctr, dir, words, code, lab, on}]}.
  - fin.cfCfg / cfCfgSet / cfCfgReset / cashUsers; smart(r, P, C) với C.isCap (capUserOf: khớp mã hoặc phần trước '_') và C.kw (kwCompile).
  - UI: cfCfgDrawer(back). cf_rule có trong cfgbackup TABLES.
  - Không ghi tên người dùng thật vào repo.

- 5.56.0 Nạp lại (replace): worker.carryOver(months, importId) chạy TRƯỚC deleteMonths.
  - idmap (o, n, full): ghép theo FULLX (cột gốc, không kể ENR), sau đó theo SIGE.
  - Remap KEEP_T (field_adj, fa_ok, lg_line, dim_mark, tax_period, tax_auto, r1388_wrong, r1388_exempt (+k), adv_backup, err_manual); errors / err_doc theo full = 1; copy cột ENR (coalesce) + amount khi Source Amount cũ.
  - Tháng y hệt giữ nguyên analyzed_ver.
  - Bảng mới khoá theo id bút toán phải thêm vào KEEP_T (worker) và KEEP (queries).

- 5.57.0 Nạp lại:
  - carryOver có pass 3 (doc + line duy nhất) → res.resig: đổi sig cf_adj ('c:') / ig_adj ('r:'), field_adj.sig.
  - scan_todo (bút toán mới / sửa của tháng đổi) → finalize (async) gọi analyze({from, to, todo: true}) cho tháng đã phân tích đúng RULES_VERSION; todo xoá SET_RULES của tháng (trừ CF_MANUAL) rồi setRules.
  - queries.orphanAdj / orphanDel; UI orphanDraw ở vData.

- 5.58.0:
  - queries.orphanCands(x) (điểm; +3 cùng nội dung khác chứng từ; −3 busy) / orphanAttach(x, id) / orphanAuto (≥ 10, cách ≥ 3), tự chạy sau faRebind ở main.
  - worker: carryOver gom res.pk (cặp TK thêm / sửa / bỏ → temp.pk_todo); finalize chạy analyze({todo: true}) với scan_todo rỗng theo dải tháng đã phân tích có cặp TK đó (keep.cross).

- 5.59.0:
  - worker.gstate(excl) / affectedMonths(before, after): temp.chg (bút toán thêm / sửa / bỏ cả bản cũ + mới); keep.before chụp trước deleteMonths (loại import mới).
  - Quy tắc toàn cục mới phải bổ sung điều kiện vào affectedMonths.
  - Setting auto_analyze (autoAnaGet / autoAnaSet, monthsNeed) → main tự runTask('analyze') sau khi nạp.

- 5.60.0: go(p) đóng #drawer trước khi chuyển trang (ask nếu thấy chữ 'chưa lưu'); cfgGo bỏ x.click nếu PAGE đã đổi; drawerXl bỏ qua .ph[data-noxl]; bảng cfReviewDrawer dùng table-layout:fixed + colgroup.

- 5.61.0: inv_batch + cột batch ở inv_issue / inv_line; importBook(sheets, mode, force=false|'skip'|'replace', file); INV.batches / batchRows / batchDel({batch|kind,ym}) / coverage; batch 'L|kind|src' = dữ liệu cũ chưa có batch; main inv:import(mode, force, again) giữ file vừa bị chặn (INVF).

- 5.62.0: tab map 138812 = invMapTab (app.js) + INV.mapWork (gom theo nz(tên), sug score: mã trong tên 12, cùng tên đã map 10, khớp tiền 4/tháng ≤16, trùng từ 3/từ +4 khớp đủ; high ≥12 & cách ≥4) / mapCompare / setMapMany (WOPS). Nháp IVD Map; window.__pgDirty được go() kiểm tra. IVF.mv (bộ lọc), IVF.cs (sắp xếp).

- 5.63.0: engine/unearned.js (settings ue_prices / ue_cfg, bảng ue_ov khoá invoice|acc); queries ueReport/ueBook/ueSetPrices/ueImportPrices/ueSetOv/ueSetCfg; IPC ue:prices, ue:export; inv_line.product; UI ueTab trong inv88 (IVF.tab='ue', IVF.ueAt).

- 5.64.0: uePriceDrawer nháp (from = mã gốc, del = đánh dấu xoá), refresh tại chỗ khi gõ; UE.priceUse() đếm GD theo gói; setPrices đổi mã cập nhật ue_ov.product.

- 5.65.0: UE rows có mT/mN (làm tròn), recT/recN = mT×done (done≥n → tổng), ueT = total − recT; report {all:true} trả mọi HĐ trả trước; UI #ueDet + ueSchedDrawer (lịch từng tháng), IVF.ueShow.

- 5.66.0: UE resolver: ov.product → inv_line.product (nếu có thì chỉ dùng cột này, ngoài bảng giá = không tính) → service khớp đúng mã; cfg.guess (mặc định false) mới suy theo số tiền. importBook dò cột gói theo giá trị khớp ue_prices khi không có tiêu đề, trả prodCol. report trả dataPk / nProd / nAll.

- 5.67.0: UE resolver product (nếu trong bảng giá) rồi service; report.byStaff (inv_line.staff = Payment staff); UI lọc IVF.ueStf.

- 5.68.0: UE cfg.method 'day30' (mặc định, idx30/dateOf30 30/360, bắt đầu pay_date hoặc ov.start ngày) | 'month'; mỗi row có sch [{ym,d,t,nt}] làm tròn cộng dồn, D/unit/startD/endD/dT; recT = Σ sch ≤ asOf. UE.audit → accounts (m: tháng sau mốc), byMonth; book thêm sheet kiểm toán. UI #ueAud (IVF.ueA).

- 5.69.0: UE.audit(asOf,{gran:'m'|'q'|'y'}) → inv (theo HĐ), accounts, cols/colLbl, byPeriod; book(asOf, gran); IPC ue:export(asOf, gran). UI ueAudDraw: IVF.ueA ('inv'|'mat'|'mon'), IVF.ueG.

- 5.69.1: các section trang ẩn vẫn nằm trong DOM → ID trong drawer phải khác ID mọi trang (dimDetail dùng tiền tố dd*, Danh mục báo cáo dùng dm*). Kiểm tra: smokedup.js in ra DUP id trùng giữa các section.

- 5.70.0: UE cfg.chain (mặc định true): lines() duyệt theo pay_date, rowid; LAST acc→{e,inv}; HĐ sau start = e+1 (ngày 30/360 hoặc tháng) nếu chồng lấn, trừ khi có ov.start; row.after, dup (acc|ngày|tiền), sameInv, nAcc. UI #ueCh, lọc ueF 'multi'/'dup'.

- 5.70.1: UE accounts() thêm items[] (invoice, date, code, total, startD, endD, after, dup); invRows có after/dup.

- 5.71.0: UE.audit: byPeriod[].items (HĐ + doanh thu trong kỳ), dups [{kind:'dup'|'inv', acc, items, extra}]. UI ueAudDraw view 'mon' (bấm dòng mở .uaSub), 'dup' (UECTX={r,P,re} để mở ueSchedDrawer).

- 5.71.1: glbook.partners(o) → glPartners (READ); book(o.bpExact) lọc '=' ('(trống)' = rỗng). UI #glB là select.srch; GLF.bp '~x' = chứa x (giá trị cũ được chuyển, cờ GLF.bpV).

- 5.71.2: tbal.report(o.qExact) + trả bpAll [{p,n,cb}] (view bp, trước lọc đối tượng). UI #tbQ select.srch; TBF.q '~x' = chứa (cờ TBF.qV); tbQ() → {q,qExact}.

- 5.71.3: aging #agBp0 (select.srch trong span flex) lọc sel/selD theo o.bp; IPC export:aging thêm tham số bp.

- 5.71.4: khApplyImport chỉ gọi khSetPlan01 cho năm có số trong file (setPlan01 thay cả năm). Mẫu nạp = file Xuất Excel: PL01 hàng ≥10, cột B tên chỉ tiêu, D–O KH Y, AL–AW KH Y+1, BI ghi chú; PL06 hàng ≥9, cột B mã, khối quý P/AA/AL/AW = KH Y+1.

- 5.72.0: engine/khtpl.js build(KHR1)/parse(wb,val,num) – sheet 'Nhap KH <năm>' (C2 = năm, hàng ≥6, cột D–O tháng, Q ghi chú, R khoá ẩn row.k). IPC kh:template; kh:import trả thêm simple[]; khApplyImport nhận simple cho năm Y / Y+1.

- 5.73.0: i18n_en3.js (từ điển câu đầy đủ, ~3.8k khoá; khoá có số viết bằng §, giá trị điền số theo thứ tự hoặc §1 §2). tr() trong app.js và engine/i18n.js thêm bước tra mẫu số sau tiền tố ký hiệu. Nạp ở index.html, scripts/bundle.js, engine/i18n.js. Kiểm tra: scratchpad enscan (EN) – còn lại chỉ là dữ liệu.

- 5.74.0: acr335 khớp huỷ trích: (1) kỳ = accrual.period(diễn giải) – trích không có thì ym; huỷ có kỳ khớp trích cùng kỳ (cùng KM; huỷ không KM: cùng đối tượng), đúng số tiền trước; (2) FIFO KM; (3) FIFO đối tượng. via: Theo kỳ / FIFO khoản mục / FIFO theo đối tượng. report.all = mọi dòng (st, per, perSrc, perMiss, alloc, note, fu); lines giữ như cũ (monthclose dùng). Bảng a35_note(k=doc|line|TK|vế|số tiền) – a35SetNotes (WRITE/WOPS). UI: #a3P đối tượng, tab l có lọc tình trạng F.st, nháp A3N.

- 5.74.1: acr335 tab l: #a3Tc (F.tc) lọc khoản mục; dòng cuối đối chiếu TB theo đối tượng PS (partners có dòng trong LA, hoặc F.bp): Σan vs Σtb.

- 5.75.0: trang atc – engine/atcbook.js report({acc,exact,from,to,bp,tc,q,mode line|doc|month|year}) cây accs→bps→tcs (ob,dr,cr,cb,rows bal), items() danh sách khoản mục; html() cho PDF; atcbookx.js Excel (So chi tiet + Du lieu). IPC atc:export, atc:pdf(o, save). Đối tượng dùng glPartners; "(trống)" = rỗng.

- 5.75.1: atcbookx sheet So chi tiet thêm cột acc/bp/tc mỗi dòng (BT chèn sau Ngày+CT hoặc sau Kỳ); sheet Du lieu dùng C0.

- 5.75.2: atcbook.html() thêm cột Đối tượng, Khoản mục (td.bt) mỗi dòng.

- 5.75.3: atShow thêm cột Đối tượng, Khoản mục mỗi dòng.

- 5.76.0: Gửi sao kê – bsSendDlg (app.js), IPC bs:mail (mailer, đính kèm theo từng người, accs riêng) và bs:wa (lưu Documents/AccSoft/SaoKe, clipboard FileNameW/NSFilenamesPboardType, whatsapp://send hoặc web.whatsapp.com). Danh sách người nhận: settings bs_rcp (bsRcpGet/bsRcpSet, WOPS).

- 5.77.0: acr335 nút #a3XO – xlsxSheets 5 sheet (Thong tin, Tong hop DT x KM, Chua huy, Huy mot phan, Huy thua) từ R.all theo F.bp/F.tc; huỷ thừa = a<0 && open<0.

- 5.77.1: acr335 tab x "Cần xử lý" dùng a3Pend(R,F) (chung với Excel #a3XO), F.xs lọc nhóm all/a0/a1/ov.

- 5.78.0: acr335 tb(o{from,to,acc,bp}) cân đối TK×đối tượng (Có−Nợ); a35Tb READ; UI a35TbHtml trên tabs, A3F.from (#a3F).

- 5.78.1: ledgerx analyze – dòng v=0 không vào P/N → thiếu kết quả → lỗi status; nay đánh ok, report có fallback check.

- 5.78.2: scripts/edgecheck.js (npm run check:edge) – CSDL tạm, dòng biên (0, 0.001, thiếu CT/diễn giải/đối tượng/khoản mục), chạy lg/atc/gl/a35/recv/adv/ap/r88/tb/p242. Chạy trước mỗi lần phát hành khi sửa engine.

- 5.79.0 – **QUY TẮC CỐ ĐỊNH (người dùng yêu cầu): mọi trang phân tích / báo cáo theo tài khoản (chi phí, công nợ, quỹ, trả trước…) PHẢI có đối chiếu với Trial balance** (vd trang 242 so số dư 242 với TB). Dùng chung: engine `tbal.recon({accs, exact, to, from, byBp, bp})` (query `tbRecon`, READ) + UI `tbRecon(host, {accs, to, sign 1 Nợ−Có | -1 Có−Nợ, by 'tot'|'acc'|'bp'|'accbp', rep, val 'cb'|'mv', subset, bp, skip, top, title, note})` – chèn thẻ `.tbrc` sau thẻ lọc đầu tiên. Gắn bằng hàm bọc (`vX` gọi `vX_0` rồi `tbRecon`) để vẽ lại vẫn còn. Đã gắn: p242, fund353, r88, ecl, lgr (lgDraw), atc (atShow). Trang mới làm phải gắn ngay.

- 5.79.1: vCost bọc vCost_0 + tbRecon(val mv, keyLen 3, no911, incl, noOb) so với analysisRange(kind, acc1). recon thêm tuỳ chọn no911 / incl / noOb.

- 5.80.0: trang taxp (vTP, TQF, id tq*, #tqBody) – engine/taxpay.js: cfg/setCfg (settings taxpay_cfg: accs, doc tự nhận theo tên TK, excl), monthly (số dư cuối N vs nộp tiền N+1, st ok/okOth/under/over/unpaid/neg/wait, hints nộp nhầm), byDoc (khớp nộp ↔ chứng từ: cùng số CT, diễn giải, đúng số tiền, FIFO). tbRecon gắn sẵn. Lưu ý: TPF/#tpF đã dùng cho ngăn chi phí phòng ban – không đặt trùng.

- 5.81.0: taxpay.cit (tạm nộp N+1 = citRate% × doanh thu citRev tháng N; tháng 1..citDue năm sau phần vượt = quyết toán; years: tax=Có−Nợ không qua tiền, need=tax−inst) + overview (lines kind m/cit/d × months, bal cho tbRecon). Tab o mặc định, tab c TNDN. TK TNDN (cfg.cit) bị loại khỏi monthly.

- 5.82.0: taxpay.cit phân loại bút toán Có TK TNDN: tạm tính (citKw – từ khoá trong diễn giải/số CT, tách bằng dấu phẩy, bỏ từ < 3 ký tự) vs thuế thực; citMode entry (mặc định: req = bút toán tạm tính tháng N, tháng không có → % DT, basis=rev) | rev. Lưu ý: không đặt từ khoá chứa dấu phẩy (0,5% bị cắt thành "0").

- 5.82.1: citKw so khớp sau normalize(NFC) cả từ khoá và diễn giải (dữ liệu Excel có thể là NFD). Diễn giải thực tế của người dùng: "Tạm nộp thuế TNDN tháng …".

- 5.83.0: taxpay.monthly so need = phát sinh Có tháng N (không so số dư) với nộp N+1; st thêm okBal (nộp = số dư cuối), bỏ neg; hint nộp trùng (2 khoản nộp cùng số tiền / gấp đôi); accSum: carryIn = dư đầu − nộp tháng đầu − Nợ khác tháng đầu, carryOut = dư cuối − phát sinh tháng cuối. UI tab m: mặc định lọc Không khớp, lsF key tqPick2.

- 5.84.0: tab c / d giống tab m: mặc định chỉ dòng không khớp (TQF.st / TQF.dst = bad, reset khi đổi tab), cột chính trước, hint từng dòng (cit rows.hint; byDoc docs.hint / pays.hint), cit.sumry (ob, prov, real, adj, pay, close), byDoc accs thêm ob, crIn, payIn, openPrior, openIn. cit trả accs:[] khi chưa có TK TNDN (trước đó lỗi CI.accs undefined).

- 5.85.0: byDoc viết lại theo NHÓM: units gộp dòng theo TK|số CT (khoá ổn định); bước: thủ công (settings taxpay_match {acr,pay} khoá unit) → cùng số CT → diễn giải → (theo ngày nộp) 1-1 đúng tiền / subset 1 nộp = nhiều CT (≤10, 180 ngày, 150k bước) → 1 CT = nhiều nộp → gộp tháng. setMatch kiểm tra lệch < MAXLE=1. Kết quả: groups, docs/pays = chưa clear, accs (bal = openPrior+openIn−over+gDiff). Lưu ý thứ tự: 1-1 và subset phải cùng 1 vòng theo ngày nộp (nếu chạy 1-1 trước sẽ ghép nhầm). TNDN: settings taxpay_citpat {saved, acr:[mẫu]} – mẫu = diễn giải bỏ số; trích dồn T12 (rows.acrY, years.provY/acrY/paid). PITRX loại TK TNCN khỏi citAuto.

- 5.86.0: engine/dcmatch.js (dcMatch / dcSave, trang dcm, vDC, DCF lsF dcPick, window.dcOpen(acc,bp)). Bên A = phát sinh (Có nếu TK không đầu 1/2/6/8, ngược lại Nợ; số âm đổi bên), B = tất toán. Đơn vị = A|B + TK + đối tượng (nếu byBp) + số CT. settings dcm_<acc> = {man:[{a,b}], hold:[keys]} – nhả = đưa vào hold (máy không tự gắn), gắn thủ công gỡ khỏi hold. Bước: thủ công → cùng số CT → diễn giải → cùng kỳ (period() đọc Mar 2026 / 03/2026 / T3/2026) → (theo ngày B) 1-1 / subset → 1 A = nhiều B → cùng kỳ lệch. Danh sách chưa gắn phải dùng fM (gồm hold), không fA.

- 5.87.0: engine/bankdocs.js (bảng bank_docs khoá doc – upsert giữ ign/note; bank_docs_imp lịch sử nạp), main bd:import (SheetJS cellDates), bdReport/bdSetIgn/bdClear; trang bdoc vBD (BDF lsF bdPick, bdMsg tạo nội dung nhắc). Đã hạch toán = Post Status Posted + Document Status Completed; so với entries theo document_no hoặc Document Record (TK 112, max(Nợ, Có)); S3 chỉ khi ngày ≤ max ngày sổ. Không lưu dữ liệu khách hàng vào repo.

- 5.88.0: engine/expreports.js (bảng exp_reports khoá Document No, exp_reports_imp; kind adv/pay theo Document Type), main er:import (nhiều file, raw:false; dateParser tự nhận ngày/tháng theo cột), erReport/erSetIgn/erClear; trang erep vER (ERF lsF erPick). Duyệt = Document Status Completed + Reimbursement; so entries.document_no = Reimbursement (hoặc Record Reference); tổng Approved các bảng cùng Reimb. vs sum(amount) hoặc sum − dòng 333. staffKeys gom Accountant Email sai chính tả (tên trước dấu chấm, tiền tố, Levenshtein ≤ 2).

- 5.88.1: worker finalize replace: open = mọi tháng nạp lại > max(ym) các tháng khác ⇒ carryOver(…, open) bỏ gstate (res.before null) ⇒ bỏ bước cross (affectedMonths + analyze toàn lịch sử). keep.open → main hiện ghi chú. Trước đó nút thắt: gstate ~60s + cross ~70s trên 1,1 triệu dòng.

- 5.88.2: bankdocs trùng: dk = amt|bank|nt(descr) giữ số; pk bỏ số ⇒ SIM (giống mẫu, numDiff). D chỉ cùng trạng thái fail; khác fail ⇒ RT (chuyển lại). Trả dupTxt, dupRe, rel, descrs, reimb. app: bdCmp drawer tô từ khác, link data-bdcmp.

- 5.88.3: expreports trùng: dk = kind|amt|nt(descr) giữ số, pk bỏ số (SIM); rej = !Completed hoặc VO denied/not approved ⇒ D cùng rej, RT khác rej (lập lại). cat R4 thay OK/WAIT khi có D; trả dup, rel, descrs. Completed + VO not approved + chưa Reimb ⇒ D2. app: ERGRP.DUP, erCmp, cột/Excel Nghi trùng.

- 5.89.0: engine/statements.js (bảng stmts khoá k = Document No, trùng số ⇒ doc#n; stmts_imp; settings stmt_cfg {acc,full,min}, stmt_adj {k:{ex,add}} theo document_no). Dò: toks bỏ STOP, idf trên bút toán chi phí ≥ ngày tờ trình sớm nhất; direct = số tờ trình (alnum, bỏ tiền tố vtl) / số bản cứng có số; mã chữ+số phải khớp; gán tham lam theo điểm (trùng số tiền +0.3), không vượt 105% tổng (trừ direct). Trang stmt: vTT, TTF lsF ttPick, id tt* (tránh trùng trang staff dùng STF/stPick/vST).

- 5.89.1: bankdocs / expreports / statements importAoa(aoa, file, batch): sau upsert DELETE dòng last_seen <> batch (ER theo kind của file); main er:import / st:import dùng chung batch cho nhiều file; trả del. Chỉ xoá khi file có ≥ 1 dòng.

- 5.89.2: xoá khi nạp lại giới hạn theo tháng có trong file: M = các yyyy-mm của dòng trong file; DELETE … AND substr(ngày,1,7) IN M (bank: coalesce(acc_date, tx_date); ER: exp_date + kind; tờ trình: req_date).

- 5.89.3: tờ trình: Finished=Yes ⇒ F trước mọi trạng thái; pastM (tháng lập < tháng hiện tại) ⇒ todo X1/X2/X3 "chuyển Finished". app: bdRow/erRow/ttRow tách ra dùng chung, xlsView(prefix, sel nút lọc, F, map) + nút #ttXv/#erXv/#bdXv.

- 5.89.4: acr335: bảng a35_tc(k, tc) khoản mục điều chỉnh theo k = doc|line|TK|bên|số tiền (load áp dụng, trả t0/adj); bước 2b huỷ có khoản mục → trích NOT cùng đối tượng (VIA.nt); gợi ý sug (huỷ thừa ↔ trích mở khác khoản mục). a35SetTc (WRITE/WOPS). app: a3TcCell select + A3T nháp, #a3SgAll, #a3TcSv; dropdown đối tượng lọc |TB|>0 khi only.

- 5.90.0: acr335 tab x: chọn A3RV (Map k→dòng; chọn 1 dòng = cả doc+đối tượng), A3RVO {date,prefix,keepDoc} (ls a35RvO) → api.a35RevErp(items[{id,rev=open}], o) → main report:a35RevErp → qa a35RevLines (READ) → R.reversalErpBook(byDoc, keepDoc: row[1]=dept gốc, row[3]=doc gốc, sheet "Adjust"; adj giữ tiền tố "XXX: " rồi chèn prefix) → biff8 .xls.

- 5.90.1: acr335 tab x: A3RV cắt theo A0/A1 của bộ lọc hiện tại mỗi lần vẽ; xoá A3RV sau khi xuất thành công.

- 5.90.2: a35RevLines: thêm dòng TK 333 cùng document_no (tax:true, rev = amount, huỷ toàn bộ); thuế Nợ 335 cùng doc ⇒ cộng lại vào rev dòng trích cùng doc + TK (ưu tiên cùng đối tượng), trần = số gốc. main trả tax/taxAmt.

- 5.90.3: bỏ kèm dòng TK 333 ở a35RevLines; thay bằng a3RvExtra() phía app: dòng trích (a>0, open>0) cùng doc trong A3R.all (không lọc) chưa chọn ⇒ thêm vào items khi xuất.

- 5.91.0: giữ trang – go(p,{keep:true}) từ #nav / hub tab / hub button: bỏ qua VIEWS[p]() nếu KEEP[p]===api.qEpoch() (main q:epoch = qEpoch, tăng ở mọi truy vấn ghi / invalidateQueries), gpApply trả false, section có nội dung, và p khác trang hiện tại (bấm lại = tải lại). Liên kết data-go/data-gg không keep.

- 5.92.0: trang kstk (vKS, KSF/KSP, id ks*): engine/kitstock.js (KHÔNG nhầm engine/unearned.js = UE thu cước trả trước) – bảng ur_snap(ym, as_of, kit json, pkg json), settings ur_price {kit: giá} (học từ sheet "Kit" chỉ thêm loại mới), ur_cfg {defPrice 1, std 30, stdMax 35}. main ks:import (mọi sheet tên có kit|stock, raw) → ksImport; ks:export → xlsx Kit + TON KENH GOI có công thức (fs.writeFileSync + X.write, vendor xlsx không có writeFile). tbRecon acc KSF.acc (3387) sign -1.

- 5.92.1: handler IPC luôn có tham số đầu _e (event) – ks:import/ks:export thiếu ⇒ DataCloneError.

- 5.92.2: kstk – ô số ngày tuỳ ý #ksMdN (KSF.md), nhãn lọc rõ; export dùng minDays = KSF.md.

- 5.93.0: kitstock thẻ cào – ur_snap.card json {den, rows[{y,c[],d}], file}; nhận sheet có dòng "Năm kích hoạt" (cột số = mệnh giá trước "Tổng thẻ", "Chiết khấu %"); ngày từ tiêu đề dd/mm/yyyy − 1. Chiết khấu sửa: settings ur_disc {năm: tỷ lệ} > file. ks:import đọc mọi sheet. Export sheet "The cao". UI tab card, KSD nháp, ksSetDisc (WOPS/WRITE).

- 5.94.0: trang tkgoc (vTK, TKF/TKD, id tk*): engine/tkgoc.js – ROWS = dòng mẫu (khoá = số dòng mẫu, mã cột C), IN = ô xanh, calc(inp, prev) theo đúng công thức mẫu (đã khớp 117 ô của file mẫu), CARRY đầu kỳ ← cuối kỳ tháng trước liền kề; bảng tkg_m(ym, inp json). Nạp: dòng tiêu đề Target/How to calculate, cột tháng = ngày dòng tiêu đề, ô nhập theo mã cột C. Tỷ lệ nhập % lưu dạng tỷ lệ. tbRecon 338702 sign -1.

- 5.95.0: tkgoc gộp vào kstk thẻ goc (div #tkBody trong body kstk, vKS gọi vTK; tkBind re: TKD rỗng ⇒ vKS). ksReport (queries) cộng r.goc = tkgoc v[101] cùng ym vào total. Bỏ nav/section/VIEWS tkgoc.

- 5.96.0: erep email nhắc: erPend (D1/D2/D3, không ign), erWhy (docst/vo/reason), erMailGroups (by staff=reqEmail | dept=ERDM ls erDeptMail; CC accEmail chuẩn hoá theo tần suất trong cùng staff), erMailHtml, erMailOpen drawer; main mail:sendRaw → mailer.sendAll; row thêm reason/action.

- 5.97.0: trang tfee (engine/taxfee.js, bảng tf_month, settings tf_layout / tf_dm). Bố cục REVENUE đọc từ công thức file mẫu (parseLayout trong main tf:import, cellFormula). Query tfReport/tfRows (READ), tfImport/tfSetManual/tfSetRates/tfRemove (WRITE). Đã kiểm khớp từng ô tổng A–D với file mẫu của người dùng.

- 5.97.1: tkgoc IN = đúng ô xanh mẫu (+3 carry, 28 OPT có công thức dự phòng), PAR = [44,56]; tkReport nhận draft (xem trước). UI sửa ô cập nhật tại chỗ qua data-tkc / data-tkj (không vẽ lại bảng vì các enhancer bảng chạy bất đồng bộ làm mất cuộn); Enter/↑↓ di chuyển dọc cột.
