# Lịch sử phiên bản

## 5.97.1
- Tồn kênh TK gốc – rà soát nhập liệu:
  - Ô nhập đúng các ô xanh dương của file mẫu: thêm (28) nạp thẻ cào (để trống = (29)−(30)−(31)−(33)); bỏ ô nhập ở (35), (38) pincode.
  - (44), (56) tỷ lệ chiết khấu topup / nạp trực tiếp và thuế suất là tham số (ô xám); (1) đầu kỳ là ô vàng (mặc định = cuối kỳ tháng trước).
  - Sửa ô không vẽ lại bảng nữa: giữ vị trí cuộn và con trỏ, số công thức tính lại ngay (xem trước, chưa lưu).
  - Enter / ↓ xuống ô dưới, Shift+Enter / ↑ lên ô trên, vào ô tự chọn sẵn số cũ để gõ đè.

## 5.97.0
- Trang mới **Kê khai thuế & phí hàng tháng** (nhóm Thuế, cạnh Tờ khai thuế tháng) theo mẫu Tax_Fee_Monthly:
  - Nạp file mẫu (.xlsm/.xlsx) lần đầu: học **danh mục DM** (showroom → mã huyện, dịch vụ + mã hàng → nhóm doanh thu / Sales Region / Key2, chi nhánh → khoá, dịch vụ trả sau → Sales Region) và **bố cục REVENUE** đọc từ công thức (dòng, mã, nguồn BCCS / PAY / nhập tay, thuế suất, mẫu bút toán) – không gắn cứng trong phần mềm.
  - Các tháng sau chỉ cần nạp báo cáo doanh thu BCCS (sheet DT), REPORT DETAIL PAYMENT BY INVOICE (sheet PAY), ERP_O – chọn nhiều file một lần; kỳ lấy theo "From date … to date".
  - Tờ khai A/ thuế dịch vụ, B/ phí viễn thông, C/ thuế lợi tức, D/ phí quản lý + WHT; cột ERP_O và chênh lệch từng dòng; cột sổ AccSoft theo Sales Region nếu có.
  - Thẻ Kiểm tra: BCCS Total, PAY, ERP_O TOTAL REVENUE, danh sách mã hàng / dịch vụ chưa có trong DM.
  - Thẻ Nhập tay (MANUAL) nháp → Lưu; đánh dấu khoản loại khỏi phí quản lý / cộng thẻ cào thuế dịch vụ.
  - Sửa thuế suất (nháp → Lưu); thẻ Bút toán trích + đối chiếu Trial balance TK thuế; xem chi tiết DT / PAY đã gắn danh mục; xuất Excel (REVENUE, JE, MANUAL, CHECK).

## 5.96.0
- **Kiểm soát Expense Report – gửi email nhắc bảng chưa duyệt / bị từ chối**: nút "Email nhắc chưa duyệt / bị từ chối" mở danh sách người nhận.
  - Gửi **theo từng nhân viên** (Requester Email) hoặc **theo từng đơn vị** (email đơn vị nhập một lần, lưu trên máy); tuỳ chọn CC kế toán phụ trách (email gõ sai chính tả được gộp về email dùng nhiều nhất) và CC email đơn vị.
  - Nội dung thư: từng bảng với ngày chi, số tiền, nội dung, **vì sao chưa được duyệt** (chưa ký VOffice / VOffice đã duyệt nhưng chưa Complete / bị từ chối kèm lý do / số tiền 0), **số ngày chưa duyệt** và **quá hạn bao nhiêu ngày** so với mốc "Nhắc chưa duyệt quá … ngày".
  - Sửa lời mở đầu, ký tên, email người nhận; xem trước từng thư, gửi thử tới một địa chỉ, gửi hàng loạt (xác nhận trước khi gửi) qua cấu hình SMTP sẵn có.

## 5.95.0
- **Gộp tồn kênh về một trang "Tồn kênh – kit, gói, thẻ cào, TK gốc"**: các thẻ Tổng hợp · Tồn kênh kit · Tồn kênh gói · Tồn kênh thẻ cào · **Tồn kênh TK gốc** (bảng tính tồn kênh tài khoản gốc của 5.94.0 chuyển vào đây, bỏ mục menu riêng).
  - Thẻ số liệu thêm **Tồn kênh TK gốc (dư cuối 3387.02)** cùng tháng; **Tổng doanh thu chưa thực hiện** = tồn kit + tồn gói + tồn thẻ cào + tồn TK gốc, đối chiếu Trial balance TK 3387.
  - Lưu ô nhập ở thẻ TK gốc thì số tổng của trang cập nhật ngay.

## 5.94.0
- **Trang mới "Tồn kênh tài khoản gốc"** (nhóm Công nợ phải thu): tính nghĩa vụ cam kết cung cấp cho khách hàng theo tháng (TK 3387.02) đúng bố cục và công thức mẫu – đầu kỳ, tồn TK gốc / khuyến mại, nạp trong kỳ (thẻ cào, pincode, topup/anypay, ví điện tử, cộng trực tiếp), hệ số quy đổi, tiêu dùng trước / sau quy đổi, cuối kỳ và **bút toán hạch toán** (Nợ 3387.01 / Có 3387.02, Nợ 3387.02 / Có 3387.03, Có 511).
  - **Ô xanh = nhập tay theo tháng** ngay trên bảng (nháp → Lưu); các dòng còn lại tự tính. Đầu kỳ (1), tỷ lệ chiết khấu đầu kỳ (5), tồn TK gốc (9), khuyến mại đầu kỳ (13–16) chưa nhập thì tự lấy cuối kỳ tháng trước.
  - Thuế suất VAT / tiêu thụ đặc biệt theo tháng (mặc định 0 như mẫu).
  - **Nạp file mẫu** (sheet có cột Target / How to calculate, mỗi cột một tháng) để lấy số các tháng đã làm; thêm tháng mới, xoá tháng, ẩn dòng chi tiết bằng 0, xuất Excel.
  - Đối chiếu Trial balance: dư cuối kỳ 3387.02 tháng cuối đang xem với TK 338702 (đổi được).

## 5.93.0
- **Doanh thu chưa thực hiện – thêm tồn thẻ cào active**: nạp file tồn thẻ cào (bảng Năm kích hoạt × mệnh giá, cột Chiết khấu %) bằng cùng nút "Nạp file…"; kỳ lấy theo ngày báo cáo (NGÀY 01/01/2027 ⇒ số dư 31/12/2026) và cộng vào kỳ đó cùng tồn kit, tồn gói.
  - Thẻ mới **"Tồn thẻ cào"**: số thẻ theo năm × mệnh giá, tổng thẻ, tỷ trọng, giá trị = Σ số thẻ × mệnh giá, **sau chiết khấu = giá trị × (1 − chiết khấu %)**; dòng tổng, giá trị và tỷ trọng theo mệnh giá.
  - **Sửa chiết khấu % theo từng năm kích hoạt** trên trang (nháp → Lưu chiết khấu), giữ cho các kỳ sau; xoá trống = lấy lại tỷ lệ trong file.
  - Tổng doanh thu chưa thực hiện và đối chiếu Trial balance cộng thêm tồn thẻ cào sau chiết khấu; file Excel xuất thêm sheet **"The cao"** theo bố cục mẫu, có công thức.

## 5.92.2
- **Doanh thu chưa thực hiện – kit & gói**: ô chọn tồn gói ghi rõ **"Chỉ gói trên 15 ngày (loại gói dưới 16 ngày)"** / "Chỉ gói từ 8 ngày", thêm ô nhập số ngày tuỳ ý ("hoặc từ … ngày"). Nút xuất Excel ghi rõ đang lọc gói từ bao nhiêu ngày; file TON KENH GOI chỉ gồm các gói đó.

## 5.92.1
- Sửa lỗi **"Error invoking remote method 'ks:import': DataCloneError"** khi nạp file / xuất Excel ở trang Doanh thu chưa thực hiện – kit & gói.

## 5.92.0
- **Trang mới "Doanh thu chưa thực hiện – kit & gói"** (nhóm Công nợ phải thu): nạp file có sheet **"12. KIT STOCK"** (kit đã bán chưa kích hoạt) và **"Total stock for YYYYMM"** (tồn gói cước còn dùng sang kỳ sau). Kỳ lấy theo tên sheet (Total stock for 202701 ⇒ số dư 31/12/2026), hoặc chọn ngày số dư khi nạp; nạp lại cùng kỳ thay dữ liệu kỳ đó.
  - **Tồn kit (báo cáo Kit)**: cộng số lượng theo loại kit × đơn giá. Đơn giá học từ sheet "Kit" (nếu có trong file), sửa được trên trang (nháp → Lưu), kit chưa có đơn giá tính mặc định 1 USD và được đánh dấu.
  - **Tồn gói (báo cáo TON KENH GOI)**: đúng công thức mẫu – G số ngày sử dụng (hết hạn − đăng ký; 31–35 ngày tính 30), H số ngày sử dụng kỳ sau, I = H × (giá ÷ G) × số lượng (chưa thực hiện), K = số lượng × giá, J = K − I. Lựa chọn **Tất cả gói / Loại gói dưới 8 ngày / Loại gói dưới 16 ngày**.
  - Tổng hợp theo số ngày sử dụng và theo gói cước; **đối chiếu Trial balance** TK doanh thu chưa thực hiện (mặc định 3387, đổi được).
  - **Xuất Excel** 2 sheet "Kit" và "TON KENH GOI" theo bố cục mẫu, có công thức (E = C×D; I, J, K, dòng tổng).

## 5.91.0
- **Giữ trang đã mở khi chuyển qua lại**: chuyển trang bằng menu bên trái hoặc thanh tab của nhóm trang (vd Kiểm soát chuyển tiền / Tờ trình / Expense Report), trang đã mở hiện lại **ngay lập tức** với nguyên bộ lọc, thẻ, cuộn bảng đang xem – không tải và vẽ lại từ đầu.
  - Tự tải lại khi dữ liệu đã đổi (import, lưu điều chỉnh, ghi bất kỳ ở trang khác) hoặc kỳ làm việc chung đổi.
  - Muốn tải lại thủ công: bấm lại mục menu / tab của chính trang đang mở.
  - Các liên kết nhảy trang kèm bộ lọc (vd bấm nhóm lỗi ở Tổng quan) vẫn tải lại như cũ.

## 5.90.3
- Sửa cách kèm bút toán thuế khi **xuất huỷ trích 335** (thay cho 5.90.2): không lấy theo TK 333 nữa. Khi chọn bút toán trích của một đối tượng, file tự kèm **mọi dòng trích 335 còn mở cùng số chứng từ thuộc đối tượng / khoản mục khác** (vd dòng Nợ 642 / Có 3358 đối tượng Tax của cùng chứng từ), dù đang lọc theo đối tượng khác – huỷ trọn chứng từ. Nút xuất ghi rõ "kèm n dòng cùng chứng từ của đối tượng khác", di chuột để xem chi tiết.

## 5.90.2
- **Trích trước 335 – xuất huỷ trích kèm bút toán thuế cùng số chứng từ** (thuế nhà thầu, thường ở đối tượng Tax): huỷ là huỷ cả chứng từ, nên file Adjust tự thêm mọi dòng có TK 333 của các số chứng từ đã chọn, số tiền âm toàn bộ, nằm cùng phiếu với bút toán gốc.
  - Thuế ghi Nợ 335 / Có 333x (trừ thẳng vào số trích): dòng trích được huỷ đủ số gốc (cộng lại phần thuế đã trừ) để cả chứng từ về 0; thuế ghi Nợ 6xx / Có 333x: huỷ thêm dòng thuế.
  - Thông báo sau khi xuất ghi số dòng thuế và số tiền thuế đi kèm.

## 5.90.1
- Sửa: **Trích trước 335 – xuất huỷ trích** giữ lại lựa chọn của lần trước (chọn đối tượng A xuất, đổi sang B xuất lại ra cả A và B). Nay chỉ xuất bút toán đã chọn **thuộc bộ lọc đối tượng / khoản mục đang xem**, và xoá lựa chọn sau khi xuất xong.

## 5.90.0
- **Trích trước 335 → tạo bản huỷ trích (sheet Adjust) để import lại ERP**: ở thẻ "Cần xử lý", tích chọn bút toán trích chưa huỷ / huỷ một phần (chọn 1 dòng = cả số chứng từ, có ô chọn tất cả), chọn ngày hạch toán → **Xuất file huỷ trích (.xls)**.
  - File Excel 97-2003, sheet **Adjust**, đúng 126 cột mẫu GL Journal; mỗi số chứng từ trích gốc = 1 phiếu: phần chung (cột A–J) ở dòng đầu, các dòng chi tiết bên dưới.
  - Giữ Department, DocumentNo của chứng từ gốc (bỏ chọn "Giữ số chứng từ gốc" nếu muốn để trống); ngày / kỳ / hạn = ngày huỷ; mọi trường chi tiết (TK, đối tượng, khoản mục, phòng ban con, nhóm chi phí…) giữ như bút toán gốc, mã và tên nối bằng "-".
  - Số tiền = **âm số còn lại chưa huỷ** của từng dòng; diễn giải thêm chữ **Adjust** (giữ tiền tố bộ phận, vd "FIN: Adjust …"; đổi được chữ thêm vào).

## 5.89.4
- **Trích trước 335**:
  - Danh sách đối tượng chỉ liệt kê **đối tượng còn số dư trên Trial balance** (hiện "TB còn …", sắp theo số dư); ô tích đổi tên "Chỉ đối tượng còn số dư TB".
  - Khớp thêm bước: huỷ trích **có khoản mục** nhưng không còn bút toán trích cùng khoản mục → khớp với bút toán trích **không ghi khoản mục** cùng đối tượng (thường gặp khi chuyển trích sang phải trả mà bút toán gốc / bút toán chuyển không chọn khoản mục) – hết cảnh "TB = 0 nhưng vẫn còn trích".
  - **Điều chỉnh khoản mục** từng bút toán ở thẻ Bút toán trích & huỷ: chọn lại khoản mục (không sửa dữ liệu gốc, giữ khi nạp lại, hiện khoản mục gốc), có **gợi ý khoản mục gốc** (khoản mục của bút toán trích / huỷ còn mở cùng đối tượng, ưu tiên đúng số tiền) và nút "Áp dụng gợi ý khoản mục" cho cả danh sách đang lọc → Lưu khoản mục (xác nhận).

## 5.89.3
- **Kiểm soát tờ trình**: tờ trình đã qua tháng lập không xoá được trên hệ thống ⇒ việc cần làm đổi thành **chuyển Finished** để đánh dấu không còn sử dụng (chưa Completed, bị từ chối, chưa phê duyệt). Tờ trình **Finished = Yes** được coi là đã đóng – không còn cảnh báo dù chưa Completed / chưa phê duyệt.
- Nút **Excel mục đang xem** ở danh sách của Kiểm soát tờ trình, Kiểm soát Expense Report, Kiểm soát chứng từ chuyển tiền: xuất đúng danh sách theo nút lọc đang chọn (vd. "Đã chi đủ – chưa Finished", "Chưa có Reimbursement", "Gấp"), tên file / sheet theo mục.

## 5.89.2
- **Nạp lại chỉ thay các tháng có trong file** (chứng từ chuyển tiền, Expense Report, tờ trình): ví dụ nạp file tháng 10 thì chỉ xoá số của tháng 10 không còn trong file và cập nhật lại tháng 10; các tháng khác giữ nguyên. Tháng xác định theo Account Date (chuyển tiền, không có thì Transaction Date), Expense Date (Expense Report, theo từng loại), Request Date (tờ trình).

## 5.89.1
- **Nạp lại = thay toàn bộ** cho Kiểm soát chứng từ chuyển tiền, Kiểm soát Expense Report, Kiểm soát tờ trình: chứng từ / bảng / tờ trình không còn trong file mới (đã xoá trên hệ thống) bị xoá khỏi dữ liệu, không còn sót số đã xoá. Expense Report thay theo từng loại (nạp file Expense Report không xoá ER Payment và ngược lại); chọn nhiều file một lần được tính là một lần nạp. Đánh dấu Bỏ qua / ghi chú của số còn tồn tại được giữ. Thông báo sau khi nạp ghi số đã xoá.

## 5.89.0
- Trang mới **Kiểm soát tờ trình** (Sổ sách & phân tích): nạp file danh mục tờ trình (Statement); nạp lại thì cập nhật theo số tờ trình (số trùng nhưng nội dung khác được giữ riêng).
  - Cảnh báo xoá: tờ trình **chưa Completed** (chưa PO), **VOffice Denied**; tờ trình **VOffice chưa phê duyệt** (Not Signed / Processing, quá N ngày tô đỏ).
  - Tờ trình **đã Approved, chưa Finished**: dò bút toán **chi phí sau ngày tờ trình** (TK Nợ cấu hình được, mặc định 6, 8, 211, 213, 241, 242, 1531, 1534; bỏ khấu hao / phân bổ / kết chuyển) theo **số tờ trình ghi trong diễn giải** hoặc **từ khoá hiếm** của nội dung (mã xe / mã trạm phải khớp; cùng phòng ban cộng điểm). Mỗi chứng từ hạch toán chỉ gán 1 tờ trình, ưu tiên điểm cao, không vượt số tiền tờ trình.
  - Kết quả: **Đã chi đủ – chưa Finished** (≥ 90 %, cấu hình được) ⇒ cảnh báo chuyển Finished; **Đã chi một phần**; **Đã duyệt – chưa thanh toán** (danh sách, đánh dấu quá hạn clear).
  - Bấm số đã chi: xem các chứng từ đã gán (tô vàng từ khớp), **Loại** chứng từ gán sai, **Gắn** chứng từ gợi ý hoặc nhập số chứng từ – điều chỉnh khoá theo số chứng từ, giữ khi nạp lại.
  - Tổng hợp theo phòng ban, nút **Nhắc** (nội dung nhắc từng phòng), Excel (cần xử lý, chưa thanh toán, theo phòng ban, chứng từ đã gán, tất cả).

## 5.88.3
- **Kiểm soát Expense Report – phát hiện bảng nghi trùng** (cùng cách với chứng từ chuyển tiền): cùng loại, cùng số tiền và diễn giải **giống hệt kể cả phần số** (ngày, kỳ, số hợp đồng, số tờ trình) ⇒ nghi trùng; bảng đã duyệt bình thường chuyển sang mục mới "Đã duyệt – nghi trùng bảng khác", các mục khác ghi thêm "trùng nội dung với …" (kèm cùng / khác Reimbursement).
  - Chỉ khác phần số (kỳ 21/11 – 05/12 và 06/12 – 20/12, mã trạm…) ⇒ khoản khác nhau, ghi chú "giống mẫu – khác …".
  - Một bảng bị từ chối / chưa duyệt và một bảng đã duyệt cùng nội dung ⇒ "lập lại", không báo trùng. Bảng Completed nhưng VOffice Not Approved / Denied chưa có Reimbursement ⇒ xếp "Bị từ chối".
  - Nút lọc **Nghi trùng**, cột Nghi trùng trong bảng tổng hợp, nội dung Nhắc có mục nghi trùng, link **So sánh nội dung** (tô vàng chỗ khác), Excel thêm cột Liên quan.

## 5.88.2
- **Kiểm soát chứng từ chuyển tiền – nghi trùng so sánh nội dung chặt hơn**: chỉ coi là trùng khi cùng số tiền, ngân hàng và diễn giải **giống hệt kể cả phần số** (ngày, kỳ, số hợp đồng, số hoá đơn). Diễn giải chỉ khác phần số (vd. kỳ 01/08 – 31/08 và 01/09 – 30/09) ⇒ khoản khác nhau, chỉ ghi chú "giống mẫu – khác …".
  - Bản chuyển lỗi và bản chuyển lại cùng nội dung ⇒ ghi "đã chuyển lại bằng …" / "là bản chuyển lại của …", không báo trùng.
  - Trùng nội dung nhưng **khác số Reimbursement** ⇒ ghi rõ "nghi lập 2 bảng cho cùng khoản chi".
  - Link **So sánh nội dung**: hiện diễn giải các chứng từ liên quan cạnh nhau, tô vàng chữ / số khác nhau. Excel thêm cột Liên quan.

## 5.88.1
- **Nạp lại tháng đang làm nhanh hơn nhiều**: khi tháng nạp lại là tháng cuối cùng của sổ (chưa chốt), không chụp / tính lại quy tắc toàn cục cho toàn bộ các tháng trước – chỉ ghép bút toán cũ – mới, giữ điều chỉnh và phân tích bổ sung các dòng thêm / sửa của tháng đó (thử trên sổ 1,1 triệu dòng: 154 giây → 9 giây). Khi chốt tháng, chạy Phân tích lại toàn bộ để cập nhật cảnh báo liên tháng. Nạp lại tháng cũ vẫn tính lại đầy đủ như trước.

## 5.88.0
- Trang mới **Kiểm soát Expense Report** (Sổ sách & phân tích): nạp file Expense Report (thanh toán nội bộ / hoàn ứng) và Expense Report Payment (thanh toán đối tác, chuyển theo danh sách) – chọn nhiều file một lần, nạp lại thì cập nhật theo số bảng.
  - Phân loại: **chưa duyệt** (tuổi theo Expense Date, cảnh báo quá N ngày), bị từ chối / số tiền 0, **đã duyệt nhưng chưa có số Reimbursement**, **đã duyệt nhưng Reimbursement chưa có trong sổ** (so với Document No dữ liệu hạch toán, chỉ báo khi sổ đã nạp tới ngày đó), **lệch số tiền** (tổng Approved Amount các bảng cùng Reimbursement so với tổng bút toán của chứng từ, có xét phần thuế), đã ghi sổ.
  - Tổng hợp theo **kế toán duyệt** (gom các cách ghi sai email Accountant Email về một người) hoặc **phòng ban nhập bảng**; nút **Nhắc** tạo nội dung nhắc nhở liệt kê từng bảng; Bỏ qua bảng đã biết; Excel (cần xử lý, theo kế toán, theo phòng ban, mỗi kế toán một sheet, tất cả).

## 5.87.0
- Trang mới **Kiểm soát chứng từ chuyển tiền** (Sổ sách & phân tích): nạp file chứng từ chuyển tiền xuất từ hệ thống (.xls / .xlsx: Document No, Transfer Status, Post Status, Document Status, VOffice Status, Created By…) – độc lập với dữ liệu hạch toán, nạp lại thì cập nhật theo số chứng từ.
  - Phân loại từng chứng từ: **đã chuyển tiền – chưa hạch toán**; **đã hạch toán – chuyển tiền thất bại**; đã hạch toán nhưng **nghi trùng** / **không có trong sổ** / **lệch số tiền** với sổ đã nạp (đối chiếu số chứng từ hoặc Document Record với bút toán TK 112); **rác cần huỷ** (chuyển thất bại chưa hạch toán, VOffice từ chối, số tiền 0, trùng); **treo** chưa chuyển chưa hạch toán (tuổi theo ngày, cảnh báo quá N ngày); đang chuyển.
  - Bảng **theo nhân viên tạo chứng từ** (cần xử lý, gấp, rác, treo, cũ nhất) – nút **Nhắc** tạo nội dung nhắc nhở liệt kê từng chứng từ và việc cần làm, sao chép để gửi email / WhatsApp.
  - Danh sách lọc theo nhóm / nhân viên / phòng ban / tìm kiếm, cột Việc cần làm; **Bỏ qua** chứng từ đã biết (giữ khi nạp lại). Excel: cần xử lý, theo nhân viên, mỗi nhân viên một sheet, tất cả.

## 5.86.0
- Trang mới **Gắn Nợ – Có theo chứng từ** (Sổ sách & phân tích; nút tắt "Gắn Nợ – Có" ở Sổ chi tiết TK × đối tượng × khoản mục và Trích trước 335): cho một tài khoản bất kỳ (33888, 3351, 3388, 1388…), gắn bút toán **phát sinh** (Có với TK nợ phải trả, Nợ với TK đầu 1/2/6/8) với bút toán **tất toán** (trả tiền, huỷ trích…).
  - Gộp các dòng cùng số chứng từ (và cùng đối tượng nếu bật "Gắn trong cùng đối tượng") thành một.
  - Tự gắn: cùng số chứng từ → diễn giải ghi số chứng từ → **cùng kỳ trong diễn giải** (vd "Estimate Mar 2026" ↔ "Reverse Mar 2026") → đúng số tiền → 1 bút toán tất toán cho nhiều chứng từ → nhiều bút toán tất toán cho 1 chứng từ → cùng kỳ nhưng lệch số tiền (huỷ trích thiếu / thừa).
  - **Bấm vào nhóm** để xem từng dòng hai bên (diễn giải, đối tượng, khoản mục, TK đối ứng); gắn sai thì **Nhả** – bút toán về danh sách chưa gắn, máy không tự gắn lại; **gắn thủ công** bằng cách tích hai bên (hiện tổng và chênh). Thao tác được lưu, giữ nguyên khi nạp lại dữ liệu.
  - Danh sách nhóm lệch số tiền / gắn thủ công / tất cả; tìm theo số chứng từ, diễn giải, đối tượng; số dư = chưa gắn (trước kỳ + trong kỳ) − tất toán chưa gắn + chênh các nhóm; đối chiếu Trial balance; Excel 3 sheet (nhóm, chưa gắn, chi tiết dòng).

## 5.85.0
- Kiểm tra nộp thuế – **Sales tax / import tax** làm lại theo cách ghép chứng từ nộp tiền ↔ chứng từ hạch toán:
  - Ghép theo **số chứng từ** (mọi dòng cùng số chứng từ gộp thành một), mỗi nhóm clear có tổng nộp = tổng hạch toán, chỉ cho lệch số lẻ.
  - Tự ghép: cùng số chứng từ → diễn giải dòng nộp ghi số chứng từ → 1 nộp = 1 chứng từ đúng số tiền → **1 lần nộp = tổng nhiều chứng từ** → **nhiều lần nộp = 1 chứng từ** → nộp gộp cả tháng.
  - **Ghép thủ công**: hai bảng chứng từ hạch toán / chứng từ nộp tiền chưa clear có ô chọn, hiện tổng và chênh khi chọn; nút Ghép chỉ bật khi lệch < 1. Nhóm ghép thủ công được lưu (giữ nguyên khi nạp lại dữ liệu), bỏ ghép được.
  - Danh sách các nhóm clear (lọc Lệch số tiền / Ghép thủ công / Tất cả); số dư = hạch toán chưa clear − nộp chưa clear + chênh các nhóm. Excel: sheet Nhom clear, Chua clear.
- **Thuế TNDN**: bảng **Phân loại bút toán Có TK thuế TNDN** gom theo mẫu diễn giải (bỏ số, ngày tháng) – tích mẫu nào là **bút toán trích**; bút toán trích được **dồn về tháng 12** và so tổng thuế cả năm với tổng đã nộp cho năm (tạm nộp + quyết toán đến tháng 3 năm sau). Mẫu không tích là tạm tính – tháng N+1 phải nộp đúng số này. Lưu phân loại / về mặc định theo từ khoá.
- Sửa: TK thuế TNCN (Personal income tax) không còn bị tự nhận là TK thuế TNDN.

## 5.84.0
- Kiểm tra nộp thuế – tab **Thuế TNDN** và **Sales tax / import tax** trình bày giống tab Thuế nộp tháng sau:
  - Mở tab là danh sách **chỉ các kỳ / chứng từ không khớp** (cột chính lên trước: phải nộp, đã nộp, chênh, tình trạng, chứng từ nộp, gợi ý); hết lệch thì báo ✓. Nút lọc Nộp thiếu / Chưa nộp / Nộp thừa / Khớp / Tất cả.
  - **Gợi ý** từng dòng: nộp trùng (cùng số tiền), nộp gấp đôi, nộp thiếu / thừa so với chứng từ cùng số, khoản nộp chưa gắn chứng từ có thể là của chứng từ còn nợ, Nợ TK thuế đối ứng không phải tiền, phần nộp tính là quyết toán TNDN.
  - **Số dư** giải thích: TNDN – dư đầu + tạm tính + thuế thực − Nợ khác − tiền nộp = dư cuối (tách tạm tính tháng cuối và phần thuế thực chưa quyết toán); Sales / import tax – dư đầu, phát sinh, nộp trong kỳ, dư cuối = chứng từ trước kỳ chưa nộp + chứng từ trong kỳ chưa nộp − nộp thừa chưa gắn chứng từ.
- Sửa lỗi tab Thuế TNDN không hiển thị khi chưa có TK thuế TNDN.

## 5.83.0
- Kiểm tra nộp thuế – tab Thuế nộp tháng sau: đổi cách so sánh thành **phát sinh Có tháng N = số tiền nộp tháng N+1** (trước đây so với số dư cuối tháng, nên một khoản chênh lệch cũ từ trước kỳ làm mọi tháng đều báo nộp thiếu). Kỳ nào phát sinh = số nộp → khớp.
  - Mở tab là danh sách **Các kỳ không khớp** (gọn: thuế tháng, phát sinh phải nộp, tháng nộp, đã nộp, chênh, tình trạng, chứng từ nộp, gợi ý); hết lệch thì báo ✓ tất cả các kỳ khớp. Nút lọc Nộp thiếu / Chưa nộp / Nộp thừa / Khớp / Tất cả.
  - Gợi ý **nộp trùng**: kỳ nộp thừa có 2 khoản nộp cùng số tiền, hoặc nộp gấp đôi số phát sinh.
  - Tình trạng mới **Nộp cả nợ cũ**: số nộp bằng số dư cuối tháng (gồm phần còn nợ / thừa từ trước).
  - Bảng **Số dư theo tài khoản** giải thích số dư TK thuế: tồn từ trước kỳ (dư đầu kỳ − nộp tháng đầu), tổng chênh các kỳ, chênh tồn cuối kỳ (dư cuối − phát sinh tháng cuối). Excel thêm sheet So du theo TK.

## 5.82.1
- Thuế TNDN: nhận bút toán tạm tính không phụ thuộc kiểu mã hoá tiếng Việt (dựng sẵn / tổ hợp) của diễn giải khi xuất từ phần mềm kế toán – vd "Tạm nộp thuế TNDN tháng …" luôn khớp từ khoá "tạm nộp".

## 5.82.0
- Kiểm tra nộp thuế – Thuế TNDN: số phải tạm nộp tháng N lấy theo **bút toán hạch toán tạm tính** của tháng N (mặc định), không còn tính theo % doanh thu.
  - Bút toán Có TK thuế TNDN được phân thành **tạm tính** và **thuế thực** (trích, điều chỉnh cuối năm) dựa vào diễn giải / số chứng từ có chứa từ khoá: tạm tính, tạm nộp, provisional, instalment, advance, prepaid, 0.5%… Sửa từ khoá ở ⚙ Tài khoản thuế cho đúng cách nhân viên ghi diễn giải.
  - Bảng tạm nộp có thêm cột Bút toán tạm tính, Bút toán thuế thực, % doanh thu (tham khảo, dấu ≠ khi bút toán tạm tính khác % doanh thu).
  - Tháng không có bút toán tạm tính → tạm dùng % doanh thu (ghi "% DT") và có cảnh báo. Vẫn chọn được cách tính cũ (% doanh thu) ở ⚙.

## 5.81.0
- Kiểm tra nộp thuế – thêm 2 tab:
  - **Tổng quan theo kỳ** (mở mặc định): mọi loại thuế × tháng trên một bảng – ✓ nộp đúng, số chênh (âm thiếu / dương thừa), "n CT" chứng từ chưa nộp đúng (sales / import tax), … chưa đến hạn; dòng quyết toán TNDN từng năm. Bấm tên loại thuế để xem chi tiết.
  - **Thuế TNDN**: tạm nộp tháng N+1 so với **% doanh thu chịu thuế tháng N** (mặc định 0,5% doanh thu TK 511), không so với số dư vì phần trích lớn hơn. Quyết toán năm: thuế cả năm (trích + điều chỉnh cuối năm) − đã tạm nộp = phải nộp nốt, so với số nộp trong tháng 1–3 năm sau (phần vượt mức tạm nộp tính là quyết toán).
  - ⚙ Tài khoản thuế: TK thuế TNDN (tự nhận theo tên Corporate income tax / CIT / TNDN), TK doanh thu chịu thuế, % tạm nộp, tháng hạn quyết toán. TK TNDN không còn bị kiểm tra theo nguyên tắc số dư = nộp tháng sau.
  - Đối chiếu Trial balance cho cả 2 tab; Excel thêm sheet TNDN tạm nộp, TNDN quyết toán.

## 5.80.0
- Trang mới **Kiểm tra nộp thuế** (cạnh Tờ khai thuế tháng):
  - **Thuế nộp tháng sau (N → N+1)** – mọi TK thuế 333 trừ sales tax / import tax: nguyên tắc số dư Có cuối tháng N = số tiền nộp (Nợ TK thuế / Có tiền 111–113) tháng N+1. Bảng tháng × TK thuế (✓ hoặc số chênh), chi tiết từng tháng: đầu tháng, phát sinh Có, số dư cuối, tháng nộp, đã nộp, Nợ khác (bù trừ), chênh lệch, tình trạng **Nộp đúng / Nộp thiếu / Nộp thừa / Chưa nộp / Dư Nợ / Chờ đến hạn**, chứng từ nộp.
  - **Nghi nộp nhầm loại thuế**: cùng tháng nộp, TK này nộp thừa ≈ TK khác nộp thiếu → chỉ rõ TK lẽ ra phải nộp và TK đã nộp vào.
  - **Sales tax / import tax theo chứng từ**: mỗi chứng từ hạch toán khớp với dòng nộp theo ① cùng số chứng từ ② diễn giải dòng nộp ghi số chứng từ ③ đúng số tiền; tình trạng Nộp đúng chứng từ / Nộp thiếu / Chưa nộp / Đủ tiền nhưng không đúng chứng từ; danh sách khoản nộp không khớp chứng từ nào (nộp sai thuế, sai số tiền).
  - TK theo chứng từ tự nhận theo tên TK (Sales tax, Import, Custom…), sửa được ở ⚙ Tài khoản thuế; loại trừ TK không cần kiểm tra.
  - Đối chiếu với Trial balance; Xuất Excel 4 sheet.

## 5.79.1
- Doanh thu & Chi phí: thẻ **Đối chiếu với Trial balance** – phát sinh trong kỳ đang chọn theo TK cấp 3 (doanh thu 511 / 512 / 515 / 711: Có − Nợ; chi phí đầu 6 / 8: Nợ − Có), cùng phạm vi với báo cáo (bỏ bút toán kết chuyển 911 và số dư đầu kỳ, chỉ các tháng đang phân tích). Lệch → bảng chi tiết theo tài khoản; gợi ý bấm Phân tích dữ liệu nếu lệch do vừa nạp / sửa dữ liệu.

## 5.79.0
- **Đối chiếu với Trial balance** trên các trang phân tích chưa có: thẻ ngay dưới thanh lọc, cho biết ✓ Khớp TB hoặc Lệch (số tiền, số dòng), bảng chi tiết báo cáo ↔ TB ↔ lệch (tự mở khi có lệch, có "Chỉ dòng lệch"). Cùng công thức trang Trial balance.
  - Chi phí trả trước 242: theo từng tài khoản chi tiết.
  - Quỹ khen thưởng – phúc lợi 353: tổng số dư quỹ (Có − Nợ).
  - Công nợ phải thu 1388 / 131: theo đối tượng.
  - Dự phòng phải thu IFRS 9 & VAS: theo tài khoản × đối tượng (gồm cả số trả trước dư Có).
  - Phân tích sổ chi tiết (ledger): số dư cuối của TK × đối tượng đang phân tích.
  - Sổ chi tiết TK × đối tượng × khoản mục: theo TK × đối tượng (khi lọc khoản mục: ghi rõ không đối chiếu được vì TB không có khoản mục).
  - Khi báo cáo đang lọc (tìm kiếm / chỉ đối tượng còn nợ…), chỉ so các dòng đang hiện và ghi chú rõ.
- Các trang đã có đối chiếu từ trước giữ nguyên: Trích trước 335, Công nợ & tuổi nợ, Tuổi hàng tồn kho, Công nợ 331, Tạm ứng 141, Hoá đơn 138812, Hàng hoá 15611 / vật tư 14121, Hợp đồng thuê trạm, Sao kê ngân hàng, Tờ khai thuế, Thuế TNDN, BCTC IFRS.

## 5.78.2
- Rà soát lỗi cùng loại với lỗi Phân tích sổ chi tiết (dòng số tiền 0): chạy toàn bộ 54 trang, các phân tích (sổ chi tiết, trích trước 335, sổ TK × đối tượng × khoản mục, sổ cái, công nợ 331, phải thu 138812 / 1388, tạm ứng 141, chi phí trả trước 242, TB) và phân tích dữ liệu nền trên dữ liệu có dòng số tiền 0 / gần 0, thiếu số chứng từ, diễn giải, đối tượng, khoản mục – không còn lỗi.
- Thêm kiểm tra tự động `npm run check:edge` (dữ liệu giả lập, không dùng dữ liệu thật) để phát hiện lại lỗi loại này trước mỗi lần phát hành.

## 5.78.1
- Sửa lỗi Phân tích sổ chi tiết (ledger): báo "Cannot read properties of undefined (reading 'status')" khi tài khoản × đối tượng có dòng hạch toán số tiền 0. Dòng số tiền 0 nay được đánh dấu khớp ("Dòng số tiền 0 – không ảnh hưởng số dư"); dòng nào không xác định được kết quả thì để "cần phân tích" thay vì dừng cả phân tích.

## 5.78.0
- Trích trước 335: bảng **Cân đối phát sinh** ngay trên phần chi tiết (mọi tab) – số dư đầu kỳ, phát sinh Nợ, phát sinh Có, số dư cuối kỳ (Có − Nợ, cùng công thức Trial balance). Chọn một đối tượng → cân đối của đối tượng đó theo từng tài khoản; chọn tất cả → theo từng tài khoản, mỗi tài khoản liệt kê các đối tượng, có dòng cộng tài khoản và tổng cộng (nhấn đúp đối tượng để xem chi tiết). Thêm ô **Từ ngày** (mặc định đầu năm của "Đến ngày").

## 5.77.1
- Trích trước 335: tab mới **Cần xử lý (chưa huỷ / huỷ 1 phần / huỷ thừa)** hiển thị trên màn hình cùng nội dung báo cáo Excel – thẻ số liệu (chưa huỷ, huỷ một phần, huỷ thừa, còn lại thuần), nút lọc từng nhóm, bảng tổng hợp đối tượng × khoản mục và bảng chi tiết từng nhóm (huỷ bởi / khớp với chứng từ nào, tuổi, theo dõi, ghi chú); nhấn đúp dòng để mở chi tiết đối tượng. Theo bộ lọc đối tượng / khoản mục / tìm kiếm ở trên.

## 5.77.0
- Trích trước 335: nút **Excel BT chưa huỷ / huỷ 1 phần / huỷ thừa** – báo cáo các bút toán cần xử lý theo bộ lọc đang chọn (đến ngày, TK, đối tượng, khoản mục):
  - **Thong tin**: điều kiện lọc, số bút toán và số tiền từng nhóm, cách khớp.
  - **Tong hop DT x KM**: mỗi đối tượng × khoản mục – số BT và còn lại của trích chưa huỷ, huỷ một phần, số huỷ thừa, còn lại thuần, bút toán cũ nhất; dòng tổng cộng.
  - **Chua huy** / **Huy mot phan**: từng bút toán trích – kỳ, diễn giải, đã trích, đã huỷ, còn lại, huỷ bởi chứng từ nào, tuổi và nhóm tuổi, theo dõi, ghi chú.
  - **Huy thua**: bút toán huỷ vượt số trích – số huỷ, đã khớp, phần thừa, khớp với bút toán trích nào, lưu ý kỳ không có bút toán trích.

## 5.76.0
- Sao kê ngân hàng: nút **✉ Gửi sao kê** – gửi file Excel sao kê (kỳ "Xuất từ – đến" và tài khoản đang tích chọn) cho nhân viên.
  - Danh sách người nhận: thêm từ danh mục nhân viên (lấy email, số điện thoại) hoặc nhập tay; cột **Tài khoản riêng** để một người chỉ nhận một số tài khoản; **Lưu danh sách** để dùng lại lần sau.
  - **Email**: mỗi người một thư qua máy chủ SMTP, đính kèm file Excel, nội dung có bảng đầu kỳ / thu / chi / cuối kỳ từng tài khoản; tiêu đề, nội dung, CC tuỳ chỉnh với biến {name} {from} {to} {n}; cột Kết quả cho biết gửi được hay lỗi.
  - **WhatsApp**: tạo file (lưu ở Tài liệu\AccSoft\SaoKe), chép file vào clipboard, mở WhatsApp (hoặc WhatsApp Web) đúng số với lời nhắn soạn sẵn – bấm Ctrl+V trong khung chat để dán file rồi Gửi.
  - Chọn bản **Tiếng Việt** (kèm đối chiếu hạch toán) hoặc **English** (chỉ sao kê).

## 5.75.3
- Sổ chi tiết TK × đối tượng × khoản mục – bảng trên màn hình: thêm cột **Đối tượng** và **Khoản mục** trên từng dòng (từng dòng hạch toán, gom phiếu, tháng, năm), lọc / sắp xếp được bằng ▾ ở tiêu đề cột.

## 5.75.2
- Sổ chi tiết TK × đối tượng × khoản mục – PDF (Xem / Lưu): thêm cột **Đối tượng** và **Khoản mục** trên từng dòng (từng dòng hạch toán, gom phiếu, tháng, năm).

## 5.75.1
- Sổ chi tiết TK × đối tượng × khoản mục – Xuất Excel: sheet "So chi tiet" thêm cột **Tài khoản**, **Đối tượng**, **Khoản mục** trên từng dòng (từng dòng hạch toán, gom phiếu, tháng, năm) để lọc / sắp xếp trực tiếp mà vẫn giữ các dòng nhóm và dòng cộng.

## 5.75.0
- Trang mới **Sổ chi tiết TK × đối tượng × khoản mục** (nhóm Sổ sách): chọn tài khoản (tiền tố / nhiều TK) → toàn bộ, nhóm TK → đối tượng → khoản mục chi phí; chọn thêm **đối tượng** → chỉ đối tượng đó; chọn thêm **khoản mục** → chỉ khoản mục đó (ô chọn có tìm kiếm, danh sách theo TK / đối tượng và kỳ). Mỗi nhóm có số dư đầu kỳ, phát sinh Nợ / Có, số dư luỹ kế và dòng cộng khoản mục / đối tượng / tài khoản.
- Hiển thị: **từng dòng hạch toán**, **gom theo phiếu** (số chứng từ + ngày), **tổng theo tháng**, **tổng theo năm**; ô tìm theo chứng từ / diễn giải / hợp đồng / TK đối ứng.
- **Xem PDF** (mở ngay bằng trình xem PDF), **Lưu PDF** (khổ ngang A4) và **Xuất Excel** (sheet sổ chi tiết theo nhóm + sheet dữ liệu phẳng để lọc / pivot).

## 5.74.1
- Trích trước 335 – thẻ Bút toán trích & huỷ: dòng cuối **đối chiếu TB theo đối tượng** (đối tượng đang chọn hoặc các đối tượng đang lọc): số dư theo phân tích (trích còn mở − huỷ vượt, mọi khoản mục) so với số dư TB (Có − Nợ) – khớp hiện ✓, lệch ghi rõ số lệch. Thêm ô chọn **Khoản mục** (kèm số còn lại từng khoản mục, có ô tìm) để xem riêng một khoản mục bao nhiêu tiền; TB chỉ đối chiếu theo đối tượng, không theo khoản mục. Xuất Excel theo khoản mục đang chọn.

## 5.74.0
- Trích trước 335 – khớp huỷ trích với bút toán trích **theo kỳ trước, FIFO sau**: đọc kỳ dịch vụ trên diễn giải huỷ trích ("In April 2026", "tháng 10/2026", "T10/2026"…) và khớp với bút toán trích cùng kỳ (kỳ trên diễn giải trích, không có thì tháng hạch toán), cùng đối tượng × khoản mục, ưu tiên đúng số tiền; phần còn lại mới khớp FIFO. Mỗi phần khớp ghi rõ cách khớp (Theo kỳ / FIFO khoản mục / FIFO theo đối tượng); huỷ ghi kỳ nhưng kỳ đó không có trích thì báo "không có trích kỳ này".
- Thẻ **Bút toán trích & huỷ**: liệt kê mọi bút toán trích và huỷ, cột Kỳ, Khớp với, **Tình trạng** (Chưa huỷ / Huỷ một phần / Đã huỷ hết; huỷ: Đã khớp / Chưa khớp – vượt), lọc nhanh theo tình trạng; cột **Theo dõi** (Cần huỷ trích, Chờ hoá đơn, Đang xử lý, Đã xử lý, Giữ lại) và **Ghi chú** nhập trực tiếp, bấm Lưu ghi chú (có xác nhận) – giữ khi nạp lại dữ liệu. Xuất Excel kèm các cột này.
- Thêm ô chọn **Đối tượng** (có ô tìm) ở hàng lọc trên cùng – lọc mọi thẻ và file Excel.

## 5.73.0
- Giao diện tiếng Anh: dịch thêm khoảng 3.800 câu còn sót tiếng Việt (ghi chú, gợi ý, tiêu đề thẻ, phụ đề trang, quy tắc rà soát lỗi, chỉ tiêu BCTC / lưu chuyển tiền, tờ khai thuế, ECL, IFRS 16, doanh thu chưa thực hiện, dự báo…). Câu có số được dịch cả câu (thay cho cách thay từng cụm từ gây lẫn Việt – Anh). File xuất Excel / Word dùng chung từ điển mới. Dữ liệu người dùng nhập (tên tài khoản, đối tượng, diễn giải, danh mục từ ERP) vẫn giữ nguyên.

## 5.72.0
- Kế hoạch năm: nút **Tải file mẫu nhập KH** – file Excel đơn giản, mỗi năm một sheet ("Nhap KH <năm sau>", "Nhap KH <năm báo cáo>"): cột Mã, Chỉ tiêu, Loại (Nhập / Tự tính), T1–T12, Cả năm (công thức), Ghi chú; dòng cần nhập tô vàng, dòng tổng tô xám (tự tính); điền sẵn số KH đang lưu. Điền số rồi bấm **Nạp KH từ file mẫu** – khớp dòng theo khoá ẩn / mã / tên chỉ tiêu; file là năm khác năm đang xem thì báo cách chọn kỳ. Vẫn nhận file "Xuất Excel (PL01 + PL06)" như trước.

## 5.71.4
- Kế hoạch năm – Nạp KH từ file mẫu: năm nào trong file để trống thì **giữ nguyên** số KH đang lưu của năm đó (trước đây bị ghi đè thành trống – vd nạp file chỉ có KH năm sau làm mất KH năm nay). Hộp xác nhận ghi rõ năm nào ghi đè / giữ nguyên; file không đọc được số nào thì báo cách dùng mẫu.

## 5.71.3
- Công nợ & tuổi nợ: thêm ô chọn **Đối tượng** ở hàng lọc trên cùng (danh sách theo nhóm + tài khoản đang chọn, kèm số dư, có ô tìm). Chọn một đối tượng thì thẻ số liệu, tổng hợp theo tài khoản, theo đối tượng, dư ngược chiều, bảng chi tiết và **Xuất Excel** chỉ còn đối tượng đó. Bấm "Xem nhanh" sẽ bỏ chọn đối tượng.

## 5.71.2
- Trial balance – **Chi tiết theo đối tượng** (sổ chi tiết công nợ): ô Đối tượng đổi thành danh sách chọn các đối tượng của tài khoản / nhóm đối tượng đang xem, kèm số dư cuối kỳ và số TK, có ô tìm; chọn là lọc **đúng** đối tượng (trước gõ tay, lọc theo chuỗi con) và tự mở các nhóm TK. "Xuất sổ chi tiết theo đối tượng" xuất theo đối tượng đã chọn. Giá trị gõ tay cũ giữ dạng "chứa: …".

## 5.71.1
- Sổ cái (Ledger): ô **Đối tượng** đổi thành danh sách chọn các đối tượng (khách hàng / nhà cung cấp…) có trên TK đang xem đến ngày "Đến" – kèm số dòng trong kỳ và số dư cuối kỳ, có ô tìm; chọn là xem sổ ngay, lọc **đúng** đối tượng (trước chỉ gõ tay, lọc theo chuỗi con nên dễ lẫn các đối tượng có mã giống nhau). Danh sách tự cập nhật khi đổi tài khoản / kỳ. Xuất Excel theo đối tượng đã chọn.

## 5.71.0
- Báo cáo kiểm toán – **Tổng hợp theo kỳ**: thêm cột Số HĐ và **Số hóa đơn**; bấm dòng kỳ để xem đủ danh sách hóa đơn (số HĐ, account, khách hàng, ngày, gói, số tiền, doanh thu ghi nhận trong kỳ). Excel: sheet Tổng hợp theo kỳ có cột "Các số hóa đơn", thêm sheet **Chi tiết theo kỳ** (mỗi kỳ × hóa đơn).
- Tab mới **⚠ Nghi trùng**: nhóm hóa đơn cùng account + cùng ngày + cùng số tiền, và cùng số HĐ nhiều dòng; thẻ số nhóm, số account, số tiền có thể trùng; bấm số HĐ để xem lịch / sửa / loại khỏi tính toán. Excel thêm sheet **Nghi trung**.

## 5.70.1
- Báo cáo kiểm toán **Theo account**: cột Hóa đơn liệt kê từng **số hóa đơn** · ngày HĐ · gói · số tiền (mỗi HĐ 1 dòng), kèm "↪ nối tiếp sau HĐ …" và cảnh báo nghi trùng. Excel sheet Account x kỳ có cột tương ứng.
- **Theo hóa đơn**: thêm cột Từ → Đến (thời gian dịch vụ của từng HĐ, cho thấy HĐ nối tiếp).

## 5.70.0
- Doanh thu chưa thực hiện: **account (thuê bao) có nhiều hóa đơn** – mặc định **nối tiếp (gia hạn)**: hóa đơn sau bắt đầu ngay khi hóa đơn trước hết thời hạn, không chạy song song (trước đây mỗi hóa đơn tính từ ngày của nó → 1 thuê bao ghi nhận 2 lần doanh thu / tháng và hết sớm). Chọn được "Song song" ở ô "Account nhiều HĐ". Sửa tay ngày bắt đầu vẫn được ưu tiên.
- Cờ **nghi trùng** (cùng account, cùng ngày, cùng số tiền) và **HĐ nhiều dòng**; lọc nhanh "Account có nhiều HĐ", "Nghi trùng". Bảng tính / lịch từng tháng ghi "nối tiếp sau HĐ …". Sheet Chi tiết thêm 2 cột tương ứng.

## 5.69.1
- Sửa lỗi: cửa sổ chi tiết đổi phòng ban / vị trí / biển số không tích được "chọn tất cả", số dòng chọn không cập nhật, nếu trước đó đã mở tab "Ánh xạ phòng ban dữ liệu gốc" ở Danh mục báo cáo (trùng ID phần tử). Lỗi này còn có thể làm nút "Đổi phòng ban" đọc nhầm giá trị chọn ở trang Danh mục – nay đã tách riêng.
- Sửa trùng ID tab ở trang Danh mục nhân viên với trang Lỗi nhập liệu.

## 5.69.0
- Báo cáo kiểm toán doanh thu chưa thực hiện: **Theo hóa đơn** (mới, mặc định) – Account, Khách hàng, Số HĐ, **Ngày hóa đơn** (Pay date), Gói, **Số tiền HĐ**, **Đã thực hiện** đến mốc, Chưa thực hiện, rồi các kỳ chưa thực hiện; **Theo account** cùng thứ tự cột (cộng các hóa đơn); **Tổng hợp theo kỳ** (đã / một phần / chưa thực hiện).
- Chọn xem theo **Tháng / Quý / Năm**; kỳ chứa mốc ghi "(còn lại)". Nút **Xuất Excel kiểm toán** xuất theo kỳ đang chọn: HD x kỳ, Account x kỳ, Tổng hợp theo kỳ.
- Sheet Chi tiết: thứ tự cột Account → Khách hàng → Số HĐ → Ngày HĐ → Gói → Số tiền HĐ → Đã thực hiện → Chưa thực hiện → …

## 5.68.0
- Doanh thu chưa thực hiện: cách phân bổ mới (mặc định) **từ ngày hóa đơn, 1 tháng = 30 ngày** (quy ước 30/360): số ngày dịch vụ = số tháng × 30 bắt đầu từ ngày hóa đơn; doanh thu tháng = tổng tiền × số ngày dịch vụ trong tháng ÷ tổng số ngày; tháng đủ tính 30 ngày, ngày 31 không tính thêm. Vẫn chọn được cách cũ "Theo tháng".
- Bảng tính từng hóa đơn và lịch từng tháng hiện ngày bắt đầu / kết thúc, số ngày trong tháng, lũy kế ngày, đã / chưa thực hiện theo ngày. Sửa tay được ngày bắt đầu.
- **Báo cáo cho kiểm toán**: Theo account (đã / chưa thực hiện, ghi nhận tiếp từ tháng → đến tháng, số tháng còn), Account × tháng còn lại (ma trận), Tổng hợp theo tháng (đã / chưa thực hiện, số account, số hóa đơn).
- Excel thêm sheet: Tổng hợp theo tháng, Theo account, Account x tháng, Ma trận HĐ x tháng (mọi hóa đơn × mọi tháng, đánh dấu cột đã / chưa thực hiện, dòng cộng); sheet Chi tiết có số ngày, doanh thu / ngày, diễn giải cách tính.

## 5.67.0
- Doanh thu chưa thực hiện: mã gói lấy từ cột **Service** của file thu cước (đã lưu khi nạp); cột gói cước khác (nếu có) chỉ dùng khi giá trị nằm trong bảng giá, không thì vẫn xét Service.
- **Payment staff** (đã lưu khi nạp): thêm bảng **Theo nhân viên thu** (số GD, tổng thu, chưa thực hiện – bấm để lọc), cột và bộ lọc Payment staff trong bảng tính từng hóa đơn, hiện trong lịch từng tháng; Excel thêm sheet Theo NV thu và cột Payment staff / Collection code ở Chi tiết.
- Bảng Gói cước trong dữ liệu: ghi rõ mã gói lấy từ cột Service; thêm được cả giá trị Service vào bảng giá.

## 5.66.0
- Doanh thu chưa thực hiện chỉ tính theo **gói cước có trong dữ liệu thu cước**: dòng có mã gói nằm trong bảng giá mới tính; gói ngoài bảng giá (trả sau, khuyến mại…) không tính. Bỏ đoán gói theo phí tháng / số tiền (còn tuỳ chọn "Đoán gói theo số tiền" cho dòng không có mã gói, mặc định tắt). Số tháng vẫn = số tiền ÷ đơn giá gói.
- Nạp file thu cước lưu mã gói: nhận cột Product code / Package / Gói cước…; tiêu đề khác thì tự dò cột có giá trị trùng mã gói trong bảng giá. Thông báo nạp ghi rõ cột gói cước đã dùng. Nạp lại file (chọn "Chỉ nạp dòng mới") bổ sung mã gói cho dòng đã nạp.
- Bảng mới **Gói cước trong dữ liệu thu cước**: từng gói, số giao dịch, tổng tiền, có / không trong bảng giá (tính / không tính), nút thêm gói vào bảng giá; cảnh báo khi dữ liệu chưa có cột gói cước.

## 5.65.0
- Doanh thu chưa thực hiện: **Bảng tính từng hóa đơn** tại mốc báo cáo – tổng tiền, số tháng × phân bổ / tháng, từ → đến, đã thực hiện (tiền + số tháng), chưa thực hiện (tiền + số tháng), dòng cộng; lọc Còn số dư / Đã thực hiện hết / Tất cả hóa đơn trả trước; ghi rõ công thức.
- Bấm một hóa đơn: lịch từng tháng (doanh thu tháng, lũy kế đã thực hiện, còn chưa thực hiện, trạng thái), đánh dấu tháng mốc báo cáo, diễn giải phép tính.
- Phân bổ / tháng làm tròn 2 số, tháng cuối nhận phần lẻ: đã thực hiện + chưa thực hiện = tổng tiền; lịch phân bổ khớp số dư.
- Excel sheet Chi tiết: mọi hóa đơn trả trước, thêm Phân bổ / tháng, Đã thực hiện (tiền), Trạng thái, Cách tính.

## 5.64.0
- Bảng giá gói cước (Doanh thu chưa thực hiện): sửa trực tiếp mã / đơn giá / tên, **+ Thêm gói**, **✕ Xoá** (khôi phục ↺ trước khi lưu), tìm gói; dòng mới / đã sửa / sẽ xoá có màu riêng.
- Kiểm tra trùng mã, thiếu mã, đơn giá ≤ 0 – nút Lưu khoá tới khi hợp lệ; Lưu / Hoàn tác luôn ở đầu cửa sổ; hỏi xác nhận liệt kê thêm / sửa / xoá, cảnh báo khi xoá gói đang có giao dịch hoặc đổi đơn giá.
- Cột "Đang dùng": số giao dịch thu cước đang nhận diện theo gói. Đổi mã gói → các giao dịch đã chọn gói tay chuyển theo mã mới.

## 5.63.0
- Đối chiếu hóa đơn 138812 → tab mới **Doanh thu chưa thực hiện** (thu cước trả trước):
  - Bảng giá gói cước (nạp CSV / Excel có PRODUCT_CODE, PRICE hoặc nhập tay; gói mới được thêm, gói cũ cập nhật giá).
  - Nhận diện gói của từng dòng thu cước: cột mã gói (Product code / Package nếu file có) → cột Service → phí tháng trong danh mục khách hàng → suy từ số tiền (chỉ khi khớp duy nhất 1 gói).
  - Số tháng = số tiền ÷ đơn giá; tháng bắt đầu (tháng nộp tiền hoặc kỳ cước) ghi 1 tháng doanh thu, phần còn lại phân bổ đều.
  - Chọn mốc cuối tháng bất kỳ: số dư chưa thực hiện (gồm thuế / chưa thuế), tách ≤ 12 tháng và > 12 tháng, theo gói, lịch ghi nhận các tháng tới, số dư 12 tháng gần nhất, so với số dư TK 3387 trên sổ.
  - Cảnh báo giao dịch lệch giá gói và giao dịch khớp nhiều gói (bấm chọn gói / loại trừ); nhấn đúp để sửa gói, số tháng, tháng bắt đầu – giữ khi nạp lại.
  - Xuất Excel: Tổng hợp, Theo gói, Chi tiết, Lịch phân bổ, Xu hướng, Chưa xác định gói.
- Nạp file thu cước: đọc thêm cột mã gói (Product code / Package / Gói cước) nếu có.

## 5.62.0
- Đối chiếu hóa đơn 138812 → **Map khách hàng ↔ ERP** làm lại:
  - Mặc định chỉ hiện khách hàng **chưa map**; nút chuyển nhanh có đếm: Chưa map / Gợi ý chắc chắn / Chưa map không có gợi ý / Cùng tên map khác nhau / Đã map / Tất cả (nhớ lựa chọn).
  - Gộp các account cùng tên khách hàng thành 1 dòng – chọn mã một lần áp cho mọi account.
  - Gợi ý có độ tin cậy (Chắc chắn / Khá chắc / Cần xem) và lý do: mã ERP trong tên, account cùng tên đã map, **khớp số tiền hóa đơn ↔ Nợ 138812 theo tháng**, trùng tên.
  - Ô mã ERP gõ để tìm (mã hoặc tên); bỏ ô "Tìm mục…" thừa ở từng dòng.
  - Sửa là nháp, thanh Lưu / Hoàn tác cố định cuối trang, lưu một lần; cảnh báo khi rời trang còn thay đổi chưa lưu.
  - Nhấn đúp dòng: so số tiền theo tháng giữa hóa đơn và từng ứng viên ERP, bấm Chọn.
  - Tìm kiếm gõ là lọc; sắp xếp theo số tiền (mặc định) / gần nhất / tên.

## 5.61.0
- Đối chiếu hóa đơn – 138812: tab mới **Dữ liệu đã nạp** – bảng loại (BCCS / phát hành / thu cước) × tháng kèm số bút toán ERP 138812 theo tháng (báo "chưa có" nếu tháng chưa nạp sổ); nhật ký từng lần nạp (file, sheet, mới / thay / bỏ qua trùng, còn đang dùng); xem chi tiết và xoá theo lần nạp hoặc theo loại × tháng (giữ danh mục khách hàng, map ERP).
- Nạp file trùng: thay vì chỉ dừng, cho chọn **Chỉ nạp dòng mới** hoặc **Thay dòng trùng bằng số liệu file mới** (giữ điều chỉnh âm BCCS đã đánh dấu), không phải chọn lại file.
- Dữ liệu nạp trước bản này được gom theo sheet nguồn để xem / xoá.

## 5.60.0
- Rà soát dòng tiền theo nhóm: cột Xử lý không còn bị tràn ở màn 1366px (bảng cố định độ rộng, nút xuống dòng).
- Chuyển trang tự đóng cửa sổ chi tiết của trang cũ (hỏi lại nếu đang có thay đổi chưa lưu) – trước đây cửa sổ chi tiết che trang mới, bấm không được.
- Cấu hình chung → "Mở →": không còn tự bấm nút của trang đích khi người dùng đã chuyển sang trang khác.
- Thanh trên: ẩn chữ trên các nút phụ sớm hơn để tiêu đề trang không bị cắt.
- ECL → Phân công & cảnh báo: không lỗi khi chưa có kế hoạch gửi; Sao chép thuyết minh có phương án dự phòng.
- Báo cáo nhân viên: thiếu email → chỉ rõ nhân viên và đánh dấu ô cần nhập; Lưu ngưỡng không đổi → không đánh dấu phân tích lại.
- Drawer Cấu hình gợi ý dòng tiền không hiện nút Xuất Excel thừa.

## 5.59.0
- **Nạp lại nhanh hơn: chỉ tính lại quy tắc toàn cục cho tháng thật sự bị ảnh hưởng**, thay vì mọi tháng có cùng cặp TK. Phần mềm so trạng thái trước / sau khi nạp của từng quy tắc:
  - nghi trùng lặp: tháng có bút toán cùng TK và số tiền;
  - chứng từ trải nhiều kỳ: tháng có cùng số chứng từ;
  - số tiền bất thường: chỉ khi trung vị khoản mục thay đổi;
  - khoản mục ↔ TK ít dùng: khi TK chủ đạo / tập TK ít dùng thay đổi, hoặc dòng ghi TK ít dùng;
  - cặp TK hiếm: khi số lần của cặp TK quanh ngưỡng thay đổi;
  - xuất kho vượt tồn (mặt hàng liên quan, từ ngày thay đổi trở đi);
  - tồn quỹ tiền mặt âm (khi thay đổi chạm TK 111);
  - trích trước 335 (đối tượng liên quan);
  - thiếu số TK ngân hàng (khi tỷ lệ ghi vượt / dưới ngưỡng).
  - Đã đối chiếu: kết quả trùng hoàn toàn với phân tích lại toàn bộ. Sửa một dòng không làm thay đổi quy tắc toàn cục → không tính lại tháng nào khác.
- Thông điệp lỗi "nghi trùng lặp" và "chứng từ trải nhiều kỳ" liệt kê chứng từ / tháng theo thứ tự cố định, không đổi giữa các lần phân tích.
- **Tự phân tích tháng mới nạp** (tuỳ chọn ở trang Nạp dữ liệu, mặc định tắt): sau khi nạp, tự chạy phân tích cho các tháng vừa nạp còn chưa phân tích hoặc phân tích bằng bộ quy tắc cũ, theo từng dải tháng liên tiếp.

## 5.58.0
- **Gắn lại điều chỉnh của bút toán bị đổi số chứng từ / line**:
  - Thẻ "Điều chỉnh chưa gắn được" có nút **Gắn vào…**: gợi ý tối đa 5 bút toán cùng tháng, chấm điểm (chứng từ, số tiền, TK, đối tượng, ngày); chọn một để gắn.
    - Cùng toàn bộ nội dung chỉ khác số chứng từ → cộng điểm.
    - Bút toán đã có điều chỉnh cùng loại → trừ điểm.
  - **Tự gắn mục rõ ràng**: gắn khi có đúng một ứng viên điểm cao, cách biệt với ứng viên thứ hai. Bước này cũng tự chạy sau mỗi lần nạp lại.
- **Quy tắc toàn cục được cập nhật cho cả tháng khác**: khi nạp lại tháng có bút toán thêm / sửa / bỏ, các tháng đã phân tích có cùng cặp TK được tính lại quy tắc toàn cục (nghi trùng lặp, bất thường, cặp TK hiếm…), không quét lại từng bút toán.
  - Ví dụ: bút toán mới ở tháng 9 trùng với bút toán tháng 3 → tháng 3 có ngay lỗi "nghi trùng lặp", kết quả giống phân tích lại toàn bộ.
  - Thông báo sau khi nạp liệt kê các tháng được tính lại.

## 5.57.0
- **Bút toán bị sửa trên ERP vẫn giữ được điều chỉnh khi nạp lại**:
  - Đổi số tiền, TK hoặc đối tượng mà không ghép được theo nội dung → ghép theo **số chứng từ + line** (khi cặp này duy nhất ở cả dữ liệu cũ và mới).
  - Điều chỉnh khoá theo bút toán, điều chỉnh dòng tiền và loại / gán lại giao dịch bên liên quan được chuyển sang chữ ký mới.
- **Không phải phân tích lại cả tháng có thay đổi**: tháng đã phân tích trước đó chỉ phân tích các bút toán mới / sửa, rồi tính lại quy tắc toàn cục (trùng lặp, bất thường…) của tháng.
  - Kết quả giống hệt phân tích lại toàn tháng.
  - Tháng đó giữ trạng thái "Đã phân tích".
  - Tháng chưa từng phân tích (hoặc phân tích bằng bộ quy tắc cũ) vẫn cần phân tích đầy đủ.
- **Thẻ "Điều chỉnh chưa gắn được vào dữ liệu"** (trang Nạp dữ liệu): liệt kê điều chỉnh / đánh dấu mà bút toán gốc không còn (đã xoá, hoặc sửa số chứng từ / ngày).
  - Có loại, chứng từ, ngày, TK, số tiền, nội dung điều chỉnh.
  - Các mục được giữ và tự gắn lại nếu sau này nạp lại đúng bút toán; xoá được các mục không còn dùng.

## 5.56.0
- **Nạp lại dữ liệu (thay thế tháng) giữ nguyên mọi chỉnh sửa và kết quả rà soát**:
  - **Ghép bút toán cũ → mới**:
    - trước theo toàn bộ nội dung gốc;
    - còn lại theo chữ ký (chứng từ, ngày, TK Nợ / Có, số tiền, đối tượng);
    - các dòng trùng nội dung được ghép lần lượt theo số line, không còn dồn vào một dòng.
  - **Điều chỉnh / đánh dấu được gắn sang bút toán mới**: điều chỉnh dữ liệu (hợp đồng, vị trí, biển số, tài sản, phòng ban, dòng tiền), xác nhận dòng tiền, đối chiếu sổ chi tiết, đánh dấu chi phí vị trí, kỳ thuế, phải thu 1388 (sai đối tượng / miễn theo dõi), **tạm ứng dự phòng** (trước đây bị mất), lỗi ghi nhận thủ công.
  - **Dữ liệu đã bổ sung được giữ** khi file nạp lại không có: mã hàng, ĐVT, kho, vị trí, dự án, biển số, tài sản, Sales Region, tài khoản ngân hàng, Source Amount, Code Booking.
  - **Không phải phân tích lại tháng không đổi**: tháng nạp lại có nội dung y hệt giữ nguyên kết quả rà soát (và trạng thái xử lý). Tháng có thay đổi giữ kết quả của các bút toán không đổi và được đánh dấu cần phân tích lại.
  - Thông báo sau khi nạp cho biết số điều chỉnh, số kết quả rà soát được giữ, tháng không đổi, và tháng có thay đổi (số dòng mới / sửa / bỏ).

## 5.55.0
- **Cấu hình gợi ý dòng tiền**: nút "Cấu hình gợi ý" ở B03 và trong Rà soát theo nhóm.
  - **Người nhập phụ trách mua sắm TSCĐ / XDCB (capex)**: chọn từ danh sách người có bút toán thu / chi tiền, kèm số bút toán liên quan TSCĐ của từng người. So khớp theo mã người dùng hoặc phần trước dấu "_".
    - Chỉ những người này mới được gợi ý mã 21 khi trả tiền nhà cung cấp TSCĐ qua 331.
    - Người khác trả cho nhà cung cấp đó → đánh dấu "xem lại".
    - Người khác tự chọn mã 21 cho khoản không ghi thẳng TK tài sản → gợi ý theo TK đối ứng và nêu lý do.
    - Bút toán ghi thẳng Nợ 211 / 213 / 241 vẫn là mã 21 với mọi người.
    - Không chọn ai = không giới hạn.
  - **Ngưỡng truy nguồn công nợ** (%): nhà cung cấp TSCĐ, nhà cung cấp hỗn hợp, khách hàng thanh lý TSCĐ, khách hàng hỗn hợp, tỷ lệ ghi Có 711.
  - **Từ khoá diễn giải**: bật / tắt toàn bộ hoặc từng dòng; sửa TK đối ứng, từ khoá, mã, nhãn; thêm, xoá, đổi thứ tự ưu tiên.
  - Khôi phục mặc định.
- Cấu hình gợi ý (settings cf_cfg) và bảng quy tắc dòng tiền có trong file sao lưu cấu hình.

## 5.54.0
- **Lỗi người nhập đồng bộ với quy tắc dòng tiền**:
  - Dòng khớp quy tắc mà nhân viên chọn đúng mã (kể cả nhóm đã bấm "Giữ NV chọn") **không còn bị báo CF_WRONG**.
  - Dòng chọn khác quy tắc → lỗi mới **CF_RULE** "Chọn sai loại dòng tiền (theo quy tắc kế toán)", ghi rõ mã đúng.
  - Dòng chưa chọn dòng tiền vẫn giữ lỗi CF_MISSING.
  - Lưu / sửa / bật / tắt / xoá quy tắc tự đánh dấu các tháng bị ảnh hưởng là cần phân tích lại; thông báo số tháng.
  - Bộ quy tắc rà soát tăng phiên bản: dữ liệu cũ được kiểm tra lại một lần.
- **Gợi ý thu thanh lý TSCĐ (mã 22)**: thu tiền 131 từ khách hàng có ≥ 80% công nợ phát sinh trên chứng từ thanh lý (Có 211 / 213 / 217 hoặc Nợ 811).
  - Khách hàng hỗn hợp, hoặc công nợ chủ yếu ghi Có 711, được đánh dấu để xem từng khoản.
- **Gợi ý theo diễn giải cho TK 138 / 338 / 335**:
  - cho vay (23), thu hồi cho vay (24), thu lãi (27);
  - đi vay (33), trả nợ gốc vay (34), trả lãi vay (04), trả cổ tức / lợi nhuận (36).
  - Nhóm tách theo từ khoá, và quy tắc tạo từ nhóm có điều kiện "diễn giải chứa…" tương ứng.

## 5.53.0
- **Rà soát dòng tiền theo nhóm** (B03 → nút "Rà soát theo nhóm"): thay vì sửa từng dòng.
  - Các bút toán nhân viên chưa chọn dòng tiền hoặc chọn khác gợi ý được gộp theo Thu/Chi · TK đối ứng · mã NV chọn · gợi ý.
  - Mỗi nhóm có số dòng, số tiền, đối tượng chính, người nhập; xem từng dòng ngay trong nhóm.
  - Một cú bấm **Tạo quy tắc** (hoặc **Giữ NV chọn**) xử lý cả nhóm.
- **Quy tắc dòng tiền dùng lại cho mọi kỳ**, kể cả dữ liệu nạp sau, nên không phải sửa lại mỗi tháng.
  - Điều kiện: Thu/Chi, TK đối ứng, đối tượng, khoản mục, từ khoá diễn giải, mã nhân viên chọn.
  - Đếm trước số dòng khớp trước khi lưu.
  - Quy tắc cụ thể hơn được ưu tiên; điều chỉnh từng dòng vẫn ưu tiên hơn quy tắc.
  - Bật / tắt / sửa / xoá; xem số dòng và số tiền áp dụng trong kỳ.
- **Gợi ý thông minh hơn**: chi trả 331 cho nhà cung cấp có ≥ 80% công nợ từ mua TSCĐ / XDCB (211, 213, 241) → gợi ý mã 21 thay vì 02.
  - Nhà cung cấp hỗn hợp (20–80%) được đánh dấu để xem từng khoản.
  - Hai loại nhóm này tách theo từng nhà cung cấp, để quy tắc không áp nhầm cho nhà cung cấp khác.
- **Thống kê nhân viên chọn sai / chưa chọn dòng tiền** (số dòng, số tiền, tỷ lệ lỗi), xuất được Excel, dùng để nhắc nhở / đào tạo.
- Danh sách từng dòng có thêm cột đánh dấu dòng theo quy tắc, bộ lọc "Theo quy tắc", và lý do của gợi ý khi rê chuột.

## 5.52.0
- **Bên liên quan là cá nhân** (VAS 26 / IAS 24): khai báo ở thẻ mới trên trang Giao dịch nội bộ → Thuyết minh bên liên quan.
  - Chọn đối tượng trong dữ liệu: gõ mã hoặc tên để tìm, nhân viên được ưu tiên.
  - Ghi mối quan hệ: Thành viên HĐTV / HĐQT, Tổng Giám đốc, Kế toán trưởng, Ban kiểm soát, người thân…
  - Lưu danh sách qua bước xác nhận.
- Giao dịch và số dư của cá nhân hiện ở **Nhóm 3** trên trang bên liên quan, ở B09 VII.1 (a–c), trong dòng "trong đó bên liên quan" của các mục công nợ, và ở Notes IFRS mục 27 / 28.
  - **Không tính** lương, thù lao (TK 334) và thuế; các khoản này trình bày ở thu nhập quản lý chủ chốt.
  - Tạm ứng, cho vay, chi hộ: chỉ tính phát sinh tăng, ở cột mới **"Khác: tạm ứng, cho vay, chi hộ"**. Quyết toán và hoàn ứng không tính là giao dịch.
- Dòng hạch toán nhầm của cá nhân hiện trong lưới "Danh sách giao dịch với bên liên quan" và loại được như công ty trong tập đoàn.
- Nhấn đúp dòng cá nhân để xem chi tiết bút toán.

## 5.51.0
- **B09 – V.6 Nợ xấu** (mới), lấy từ trang Dự phòng phải thu:
  - Khoản quá hạn từ 6 tháng trở lên hoặc đã đánh giá cần dự phòng, theo từng đối tượng nợ: số ngày quá hạn; **giá gốc** và **giá trị có thể thu hồi** (giá gốc − dự phòng theo mức trích VAS); cuối kỳ và đầu kỳ.
  - **Đối chiếu dự phòng**: dự phòng đã trích trên sổ (TK 2293) so với dự phòng theo tính toán. Có cảnh báo khi trên sổ thấp / cao hơn, để trích bổ sung hoặc hoàn nhập trước khi phát hành.
  - Phải thu theo thời gian quá hạn (6 nhóm, có tỷ trọng).
- **B09 – V.12 Phải trả người bán**:
  - Thêm **số nợ quá hạn chưa thanh toán** theo đối tượng (cuối kỳ, trong đó > 90 ngày, đầu kỳ). Hạn thanh toán = ngày đến hạn trên chứng từ; trống thì lấy ngày hạch toán + 30 ngày.
  - Tách **ngắn hạn / dài hạn**, khớp B01 (phần dài hạn phân loại ở trang BCTC IFRS).
- **B09 – V.3 / V.4 / V.13**: ghi rõ toàn bộ là ngắn hạn (khớp B01).
- **Notes IFRS – mục 27 Related party transactions (IAS 24)**:
  - danh sách bên liên quan và quan hệ, giao dịch, số dư (sau khi loại giao dịch hạch toán sai);
  - thu nhập quản lý chủ chốt, dùng chung số đã nhập ở B09.
- **Notes IFRS – mục 28 Credit risk (IFRS 7)**:
  - tuổi nợ theo ma trận ECL (số dư, tỷ lệ tổn thất, dự phòng) và theo giai đoạn 1 / 2 / 3;
  - tập trung tín dụng (5 khách hàng lớn nhất, phần phải thu bên liên quan);
  - đối chiếu dự phòng trên sổ với ECL, có cảnh báo khi cần điều chỉnh.
  - Cả hai mục có trong file Excel IFRS.
- Bảng trong trang thuyết minh B09 không còn hiện thanh công cụ lọc / Excel, giữ gọn như báo cáo in.

## 5.50.0
- **Thuyết minh B09 – công nợ theo đối tượng (V.3 Phải thu khách hàng, V.4 Trả trước người bán, V.12 Phải trả người bán, V.13 Người mua trả trước)**:
  - Trước đây liệt kê "10 khoản lớn nhất", có cả đối tượng chỉ chiếm 5–6%, và chỉ có số cuối kỳ.
  - Nay chi tiết **từng đối tượng chiếm từ 10% trở lên** trên tổng số (cuối kỳ hoặc đầu kỳ) theo mẫu B09. Ngưỡng chỉnh được ở đầu trang thuyết minh.
  - Có cột **Cuối kỳ / Tỷ trọng / Đầu kỳ / Tỷ trọng**, dòng "Các đối tượng khác (n)", dòng Cộng khớp B01.
  - Có bảng **"Trong đó: các bên liên quan"** liệt kê mọi bên liên quan, kể cả khoản dưới ngưỡng.
- **B09 mục VII.1 – Thông tin về các bên liên quan** (VAS 26 / IAS 24), lập tự động từ trang Thuyết minh bên liên quan:
  - a) danh sách bên liên quan và mối quan hệ (lấy từ ghi chú trong Danh mục đối tượng);
  - b) giao dịch trọng yếu (bán hàng, mua dịch vụ, mua hàng hoá / tài sản) năm nay và năm trước;
  - c) số dư phải thu / phải trả 31/12 hai năm, trình bày theo bản chất: trả trước / nhận trước không còn hiện số âm;
  - d) **thu nhập của thành viên quản lý chủ chốt** theo 5 nhóm (nhập tay);
  - e) điều khoản, bảo đảm, dự phòng (văn bản).
  - VII.2: khung các thông tin khác (sự kiện sau ngày kết thúc kỳ, nợ tiềm tàng, thông tin so sánh, hoạt động liên tục).
- **Loại giao dịch hạch toán sai khỏi thuyết minh bên liên quan**: trang Thuyết minh bên liên quan có lưới **toàn bộ giao dịch với bên liên quan trong năm** (trước đây chỉ có doanh thu của đơn vị thu hộ).
  - Tìm, lọc theo công ty / nghiệp vụ / tài khoản / số tiền; lọc sẵn dòng nghi ngờ.
  - Tích chọn rồi bấm **Loại khỏi nội bộ** (hoặc Loại cả chứng từ / Gán lại sang đúng công ty).
  - Thuyết minh (giao dịch, số dư) và B09 mục VII.1 tự tính lại.
  - Có liên kết xem / bỏ loại. B09 VII.1 hiện số dòng đã loại và liên kết sang danh sách.
- Ô "chọn tất cả" trong lưới giao dịch nội bộ giữ trạng thái đã chọn sau khi bấm.
- File Excel B09 xuất theo cấu trúc mới (tỷ trọng, bên liên quan, VII.1 a–e).

## 5.49.0
- **Thông báo xuất file gọn hơn**: hơn 40 nút xuất Excel / Word trước đây sau khi lưu bật hộp "Đã xuất: đường dẫn…", phải bấm Đồng ý mới làm tiếp được.
  - Nay hiện thông báo nhỏ ở góc phải, tự tắt sau 8 giây (rê chuột vào thì giữ lại).
  - Có nút **Mở file** và **Mở thư mục**.
  - Lỗi và hộp xác nhận vẫn dùng hộp thoại như cũ.
- Nút Excel của bảng / cửa sổ chi tiết dùng thông báo mới, có nút mở file.
- Rà soát tự động toàn bộ 53 trang (mọi nút bấm, mọi loại dòng nhấn đúp, tràn ngang ở màn hình 1366px): không còn nút bấm không phản hồi, không còn dòng nhấn đúp không phản hồi, không trang nào tràn ngang.

## 5.48.1
- **Sắp xếp bảng có dòng nhóm** (vd Ngân sách xem "chi tiết theo phòng ban", các bảng có dòng tổng phụ): trước đây bị chặn, nay sắp xếp trong từng nhóm; dòng nhóm và dòng tổng giữ nguyên chỗ.
- **Bỏ sắp xếp trả lại thứ tự ban đầu** của bảng (trước đây giữ thứ tự đã sắp).
- Trang Ngân sách: lọc cột, dòng cộng đang lọc, sắp xếp đã kiểm thử ở cả chế độ toàn công ty và theo phòng ban.

## 5.48.0
- **Xuất Excel ở mọi cửa sổ chi tiết**: nút **⤓ Xuất Excel** cạnh nút Đóng.
  - Xuất mọi bảng trong cửa sổ, mỗi bảng 1 sheet, đúng các dòng đang hiện (theo chế độ Còn dư / Tất cả, bộ lọc, ô tìm).
  - Kèm sheet Thông tin: tên đối tượng, kỳ, số dư TB, thời điểm xuất.
- **Nút ⤓ Excel luôn có** trên thanh lọc của mọi bảng; trước đây chỉ hiện khi đang lọc.
  - File gồm cả dòng cộng; số giữ dạng số.
  - Tiêu đề 2 tầng ghép "Nhóm – Cột"; ô nhiều dòng ghép bằng "; ".
- **Sửa nhấn đúp không ăn**: ở các bảng mà bấm 1 lần làm bảng vẽ lại hoặc trang cuộn (vd Tuổi nợ – bảng tổng theo tài khoản), lần bấm thứ hai rơi vào phần tử khác nên không mở chi tiết. Nay hai lần bấm nhanh cùng chỗ luôn được tính là nhấn đúp vào đúng dòng ban đầu.
- **Đối chiếu thuế**: dòng tài khoản còn chênh có gợi ý nhấn đúp nhưng trước đây không làm gì; nay nhấn đúp mở chi tiết tài khoản đó.
- **Bảng chọn lọc cột** không còn tràn khỏi màn hình (trước đây trong cửa sổ chi tiết có lúc không bấm được Áp dụng).
- Dòng cộng đang lọc không cộng cột lũy kế (số dư chạy).
- Trích trước 335: ô đã huỷ hết (✓) xuất Excel là 0.

## 5.47.0
- **Giữ bộ lọc khi tải lại trang**:
  - Lọc cột, ô tìm và sắp xếp của từng bảng được lưu theo trang; mở lại trang hoặc khởi động lại ứng dụng vẫn còn.
  - Thanh lọc ghi "↺ giữ bộ lọc lần trước" để không nhầm là thiếu dữ liệu.
  - "Bỏ lọc tất cả" xoá bộ lọc đã lưu.
  - Bảng trong cửa sổ chi tiết không lưu, vì mỗi lần mở là một đối tượng khác.
- **Dòng "Cộng n dòng đang lọc"**: cộng các cột số theo đúng những dòng đang hiện. Không cộng các cột ngày, tuổi, mã, tỷ lệ, đơn giá, tỷ giá.
- **Chọn ô như Excel**:
  - Ctrl (⌘) + bấm để chọn từng ô, Shift + bấm để chọn vùng.
  - Thanh dưới màn hình hiện Tổng / TB / Min / Max.
  - Ctrl+C sao chép vùng đã chọn; Esc bỏ chọn.
- **⧉ Sao chép**: chép các dòng đang hiện (kèm tiêu đề) để dán thẳng vào Excel, có thông báo đã chép.
- **Phím /**: nhảy vào ô tìm của trang hoặc cửa sổ chi tiết đang mở.
- **💡 Mẹo** trên thanh lọc: rê chuột để xem các thao tác. Gợi ý "▾ ở tiêu đề cột" tự ẩn sau lần lọc đầu tiên.

## 5.46.0
- **Bảng thông minh – áp dụng cho mọi bảng** (trang và cửa sổ chi tiết), không cần sửa từng trang:
  - **Lọc theo cột**: nút ▾ ở tiêu đề cột (rê chuột để thấy):
    - chọn giá trị (có ô tìm giá trị, số dòng mỗi giá trị);
    - lọc chứa chữ (cột chữ) hoặc khoảng số từ – đến (cột số);
    - sắp xếp A → Z / Z → A, nhỏ → lớn / lớn → nhỏ.
    - Hỗ trợ tiêu đề 2 tầng (vd Trial balance).
  - **Thanh lọc trên bảng**:
    - ô tìm trong bảng;
    - các điều kiện đang áp dụng dạng thẻ, bấm ✕ để bỏ từng điều kiện; "Bỏ lọc tất cả";
    - số dòng đang hiện / tổng;
    - **⤓ Excel dòng đang lọc**: xuất đúng các dòng đang thấy, số giữ dạng số.
  - Khi lọc theo cột, dòng nhóm / dòng tổng tạm ẩn (vì số tổng không còn đúng); khi sắp xếp, dòng tổng giữ ở cuối.
  - **Gợi ý thao tác**: bảng có dòng / ô nhấn đúp được hiện "🖱 Nhấn đúp vào dòng / ô để xem chi tiết"; dòng / ô đó có con trỏ tay, sáng lên khi rê chuột, và có chú thích.
- Trích trước 335: cửa sổ chi tiết có ô tìm và lọc cột cho danh sách bút toán.

## 5.45.1
- **Trích trước 335 – nhấn đúp theo ô**:
  - Ô **Còn lại chưa huỷ / Huỷ vượt / BT chưa huỷ / Cũ nhất** → chỉ hiện bút toán còn dư. Nhấn ở dòng khoản mục thì lọc luôn theo khoản mục đó.
  - Ô **Đối tượng / Đã trích / Đã huỷ / Số dư TB** → toàn bộ bút toán như trước.
  - Tab Bút toán chưa huỷ → chỉ hiện bút toán còn dư.
- Cửa sổ chi tiết: nút **Chỉ còn dư / Tất cả bút toán**, bấm khoản mục ở bảng trên để lọc / bỏ lọc, cột Đã huỷ, dòng tổng còn lại.

## 5.45.0
- **Trang mới "Trích trước 335"** (menu Công nợ phải trả). Tab cũ "Huỷ trích 335" trong Phân tích chuyên sâu chỉ dò chi phí ghi 2 lần theo kỳ dịch vụ, không cho số dư theo đối tượng × khoản mục và không đối chiếu TB → đưa ra trang riêng:
  - **Theo đối tượng × khoản mục**: đã trích, đã huỷ, huỷ theo đối tượng, **còn lại chưa huỷ**, huỷ vượt, số bút toán chưa huỷ, tuổi bút toán cũ nhất, số dư TB, lệch.
  - **Bút toán chưa huỷ**: từng bút toán trích còn mở (trích 10 huỷ 9 → "Huỷ một phần", còn 1), tuổi theo ngày.
  - **Đối chiếu TB**: số dư Có − Nợ 335 theo đối tượng (tính độc lập như trang Trial balance) so với số theo phân tích → Khớp / Lệch / Khớp nhưng huỷ vượt.
  - Quy ước: trích = Có 335 dương (kể cả số dư đầu kỳ); huỷ = Có 335 ghi âm, Nợ 335 / Có 6xx, hoặc chuyển thẳng Nợ 335 / Có 331. Huỷ phân bổ FIFO cho bút toán trích sớm nhất cùng đối tượng × khoản mục; huỷ không ghi khoản mục phân bổ theo đối tượng.
  - Nhấn đúp đối tượng: mọi bút toán 335 kèm phân bổ (bút toán huỷ nào đã huỷ bút toán trích nào). Lưu ý: thiếu khoản mục / đối tượng, huỷ vượt. Xuất Excel 3 sheet.
  - Ngày theo kỳ làm việc chung; có trong Bộ báo cáo tháng; thêm bước "Rà soát trích trước 335 chưa huỷ" trong Việc tháng này; nút tắt từ tab Huỷ trích 335 cũ.

## 5.44.0
- **Xuất bộ báo cáo tháng** (nút trên trang Việc tháng này; cũng có trong trang Cấu hình):
  - Chọn trong 17 báo cáo (Trial balance, BCTC, tờ khai thuế tháng, bộ kê khai thuế, lỗi nhập liệu, tuổi nợ, 1388/131, tạm ứng, 242, dự phòng, quỹ 353, chi phí theo vị trí / xe, kết quả hoạt động, KH – TH phòng ban, quy trình thu – chi, giám sát tài chính). Lựa chọn được nhớ.
  - Chọn 1 thư mục → ứng dụng tạo thư mục `BoBaoCao_<kỳ>`, xuất lần lượt theo kỳ làm việc chung, file đánh số 01_, 02_…, không hỏi lưu từng file.
  - Bảng tiến độ ✅ / ⚠ từng báo cáo kèm lý do nếu không xuất được (vd chưa có dữ liệu); xong tự mở thư mục.
  - Dùng đúng bộ xuất Excel sẵn có của từng trang nên nội dung file giống như xuất tay.

## 5.43.0
- **Trang mới "Cấu hình"** (nhóm Danh mục & dữ liệu): 19 nơi cấu hình của ứng dụng ở một chỗ, chia 4 nhóm: Chung, Rà soát & dữ liệu, Thuế & báo cáo, Quản trị chi phí. Nút **Mở →** đưa thẳng tới đúng trang, tab, ô cấu hình.
- **Sao lưu cấu hình** ra file JSON và **nạp lại** trên máy khác:
  - Gồm các thiết lập, quy tắc, danh mục phòng ban / khoản mục / tài khoản ngân hàng; không kèm dữ liệu hạch toán, sao kê, nhân viên.
  - Khi nạp: xem từng mục Mới / Khác hiện tại / Giống, tự chọn sẵn các mục khác, bỏ chọn tuỳ ý.
  - Trước khi ghi, ứng dụng tự sao lưu toàn bộ CSDL; có xác nhận.

## 5.42.0
- **Gọn menu**: 21 trang liên quan gộp thành 6 mục; menu từ 51 còn 35 mục:
  - **Sổ sách**: Trial balance, Sổ cái, Phân tích sổ chi tiết, Phân tích TK theo kỳ.
  - **Báo cáo tài chính**: BCTC VAS, BCTC IFRS, IFRS qua các năm.
  - **Kết quả kinh doanh**: KQKD, Doanh thu & chi phí, Kết quả hoạt động, KQKD quản trị theo đơn vị.
  - **Kế hoạch & dự báo**: Kế hoạch năm, KH – TH phòng ban, Ước báo cáo năm, Dự báo.
  - **Báo cáo cấp trên**: Giám sát tài chính, Đầu tư ra nước ngoài, Chỉ tiêu tài chính dự án.
  - **Thuê trạm**: Hợp đồng thuê trạm, Chủ nhà trạm, Chi phí trả trước 242.
  - Mở mục gộp → vào trang con dùng gần nhất; thanh tab đầu trang để chuyển trang con. Chức năng từng trang giữ nguyên.
- **⚙ Tuỳ chỉnh menu** (cuối menu trái): tắt / bật gộp; ẩn trang không dùng (vẫn mở được bằng Ctrl+P). Lưu theo máy.

## 5.41.0
- **Trang mới "Việc tháng này"** (đầu menu): checklist khoá sổ tháng gồm 16 bước: nạp dữ liệu, sao kê, lỗi nhập liệu, đối chiếu 131 / 1388 / 138812 / 141 / 331, trích chi phí, 242, Trial balance, thuế tháng, xác nhận WHT, quỹ 353, chi phí theo vị trí, BCTC, báo cáo cấp trên.
  - Mỗi bước có **số liệu tự kiểm tra** từ dữ liệu: số dòng đã nạp, lỗi chưa xử lý, sao kê đã nạp chưa, phát sinh Nợ / Có, ⚠ dòng thiếu đối tượng, thuế phát sinh, dòng WHT, thuê trạm / điện trạm thiếu mã vị trí.
  - Tự đánh giá Đã xong / Không áp dụng khi rõ ràng (đã nạp dữ liệu, hết lỗi, không phát sinh); còn lại người dùng đánh dấu Đang làm / Đã xong / Không áp dụng + ghi chú – nháp → Lưu (xác nhận).
  - Nút **Mở →** tới đúng trang (xác nhận WHT mở thẳng tab). Thanh tiến độ, chuyển tháng, ô các tháng gần đây; "Tuỳ chỉnh bước" để ẩn bước không làm.
  - Số bước còn lại của kỳ làm việc hiện trên menu. Tháng mặc định theo kỳ làm việc chung.

## 5.40.0
- **Kỳ làm việc chung** (nút 📅 trên thanh đầu trang): chọn Tháng / Quý / Năm / Luỹ kế từ đầu năm / Khoảng tháng, nút ◀ ▶ chuyển kỳ.
  - 30 trang có chọn kỳ tự chuyển sang kỳ chung khi mở (sổ cái, TB, công nợ, thuế tháng, BCTC, KH – TH, chi phí theo vị trí / xe, dự phòng, tạm ứng, tài sản, giám sát tài chính…). Trang theo ngày dùng ngày đầu / cuối tháng; trang "đến ngày" dùng cuối kỳ; trang theo năm dùng năm của tháng cuối.
  - Vẫn đổi kỳ riêng trong trang được; khi đó hiện nhãn **≠ kỳ chung**, bấm để về kỳ chung.
  - Ngày đã chọn không còn bị tự đưa về mặc định khi ô ngày nằm ở tab khác.
  - Kỳ rà soát lỗi (menu trái) vẫn chọn riêng.

## 5.39.0
- **Chi phí theo vị trí / theo xe – cấu hình "Khoản mục hiển thị"** (nút ⚙ trên thanh lọc, thay cho "Khoản mục theo dõi"):
  - 2 chế độ: **Chỉ hiển thị khoản mục đã chọn** (khoản mục mới phát sinh không tự hiện) hoặc **Hiển thị tất cả, trừ khoản mục bỏ chọn**.
  - Mỗi khoản mục có số phát sinh và số bút toán trong kỳ đang xem, nhãn nhóm chuẩn; tìm, lọc "chỉ có phát sinh", sắp xếp theo số tiền.
  - Nút "Chỉ khoản mục chuẩn" (thuê trạm / VP / nhà nghỉ, điện, xăng dầu máy phát…), chọn / bỏ hết theo danh sách đang lọc.
  - Sửa ở dạng nháp → Lưu (xác nhận) / Huỷ; đóng khi chưa lưu sẽ hỏi lại. Lưu trong dữ liệu, không mất khi nạp lại.

## 5.38.2
- Quỹ khen thưởng – phúc lợi: **năm quỹ tự động = năm chứng từ** – quỹ năm nào chi trong năm đó (chứng từ chi năm 2026 không còn tự tính vào quỹ 2025 chỉ vì diễn giải ghi "2025"). Năm khác nhắc trong diễn giải chỉ hiện gợi ý "Diễn giải nhắc 2025" để kiểm tra; muốn tính cho quỹ khác thì sửa tay cột Năm quỹ.
- Huy hiệu cảnh báo: số chứng từ có năm quỹ ≠ năm chứng từ (thường do sửa tay) và số chứng từ diễn giải nhắc năm khác – bấm để mở danh sách; lọc "Nguồn" thêm 2 lựa chọn tương ứng.
- Tuỳ chọn "Năm quỹ theo năm trong diễn giải" (mặc định tắt) để dùng lại cách gán cũ nếu cần. Năm quỹ đã sửa tay giữ nguyên.

## 5.38.1
- Quỹ khen thưởng – phúc lợi, tab Chi tiêu theo tháng: thêm nút **Theo năm chi / Theo năm quỹ**.
  - Theo năm chi: như trước – chi phát sinh T1–T12 của năm (ngày chứng từ), bất kể gán cho quỹ năm nào.
  - Theo năm quỹ: quỹ năm X được trích bao nhiêu, đã chi bao nhiêu (trong năm X / chi sang năm sau / chi trước), còn lại bao nhiêu và tỷ lệ đã dùng; trục tháng kéo dài sang các tháng năm sau nếu có chi cho quỹ X (vd T1/27), có dòng "Còn lại quỹ (lũy kế)" từng tháng; so với quỹ năm trước cùng vị trí tháng; bảng "Quỹ X được chi trong năm nào". Bấm số / cột mở chứng từ lọc theo năm quỹ + tháng.

## 5.38.0
- Kê khai thuế – tab mới **Xác nhận khấu trừ (đối tác)**: xuất giấy xác nhận đã khấu trừ thuế nhà thầu (WITHHOLDING TAX NOTICE – Attachment I) theo mẫu RENT (2.3 thuê nhà), CON (2.4 xây dựng), OVER (2.8 nước ngoài); các loại WHT khác dùng cùng khuôn.
- Chọn giai đoạn tuỳ ý (từ tháng – đến tháng, nút nhanh: tháng, quý, 6 tháng, lũy kế năm, cả năm trước); gộp theo đối tác + loại, hoặc tách từng tháng. Lọc loại, tìm đối tác, chọn từng giấy để xuất.
- Số liệu lấy từ bảng kê WHT đã chỉnh (tab Bộ kê khai) nên khớp số đã kê khai; Partner = đối tác gốc.
- Tên / TIN / địa chỉ đối tác in trên form: lấy từ danh mục thông tin đối tác, sửa trực tiếp trên bảng → Lưu (theo đối tác, dùng cho các lần sau). Ô Date sửa được từng giấy. Bên khấu trừ lấy tên / TIN / địa chỉ công ty ở Cấu hình (thêm ô Địa chỉ).
- Xem trước giấy xác nhận ngay trên màn hình; xuất mỗi đối tác 1 file (nhiều sheet theo loại) hoặc gộp 1 file. Bố cục, phông Times New Roman, khung, độ cao dòng giữ như mẫu; sửa các chỗ mẫu chép sai (CON / OVER ghi "rent of land and buildings", "Povider", OVER ghi "Tenant's Signature").

## 5.37.0
- Quỹ khen thưởng – phúc lợi: tab mới **Chi tiêu theo tháng** – tính theo ngày chứng từ chi thực tế (Nợ TK 353), không theo năm quỹ được gán. Chọn năm chi, lọc Tất cả / Khen thưởng / Phúc lợi.
- Thẻ số liệu: tổng chi năm (so cùng kỳ năm trước đến cùng tháng), KT, PL, bình quân tháng & tháng cao nhất, trích lập / tăng quỹ trong năm, chi từ quỹ năm trước.
- Biểu đồ cột chồng theo tháng (KT / PL / chưa phân loại) + đường cùng kỳ năm trước, rê chuột xem chi tiết, bấm cột mở chứng từ của tháng.
- Bảng tháng (T1–T12, lũy kế, cùng kỳ, chênh lệch, tăng quỹ); theo nội dung chi (thưởng, quà lễ tết, du lịch / team building, sức khoẻ / bảo hiểm, hiếu hỷ, sinh nhật, tiệc, thể thao, từ thiện – nhận theo diễn giải); chi năm lấy từ quỹ năm nào; theo phòng ban; 10 khoản chi lớn nhất. Bấm số bất kỳ để mở danh sách chứng từ tương ứng (lọc thêm theo tháng / nội dung).
- Xuất Excel thêm sheet "Chi theo thang" và "Chi theo noi dung".

## 5.36.0
- Kê khai thuế – tab **Bộ kê khai (bản mềm)** thiết kế lại: danh sách file bên trái (FORM, PITR, PITNR, LIST_WHT…, SERVICE_TAX, CIT – số dòng, số thuế, lỗi / cảnh báo, số chỉnh tay); bên phải xem trước đúng như file Excel sẽ xuất (cột A–H, số dòng, tiêu đề, Total, dòng ký) và tờ khai FORM dạng trang giấy.
- Sửa trực tiếp trên ô: TIN, ngày khấu trừ, Taxable / Amount / Exemption, Partner, tiêu đề; thêm dòng tay, loại dòng khỏi file (vẫn giữ trên sổ), khôi phục số tự động từng dòng / cả file. Enter / Tab sang ô kế. Tờ khai: TIN, tên người nộp thuế, tổng lương (Ln 5), "Name & Address of other party" từng loại WHT. Bản nháp tính lại tổng và kiểm tra ngay; Lưu → giữ theo kỳ khi nạp lại dữ liệu.
- Kiểm tra trước khi xuất: thiếu Partner / Partner là cơ quan thuế / nhiều đối tác, thiếu TIN, Exemption ≠ Taxable − thuế, thuế ≠ Taxable × thuế suất, tổng bảng kê khác số theo sổ; bấm cảnh báo để tới dòng. Ô nguồn hiển thị chứng từ, diễn giải, cách tìm đối tác.
- Xuất cả bộ hoặc riêng file đang xem; file xuất dùng số đã chỉnh, FORM lấy tổng từ các bảng kê. Excel trình bày lại: font Arial, nền tiêu đề cột, cố định dòng tiêu đề, Total viền đôi, in vừa trang, chân trang tên file / số trang (giữ bố cục cột như mẫu).

## 5.35.1
- Kê khai thuế: TK 333522 / 333521 luôn là thuế nhà thầu nội địa (mục 2), 33381 luôn là nhà thầu nước ngoài (2.8) – không còn đưa vào thuế TNCN theo từ khoá (salary / HOEMP…). Bỏ loại "Wages" khỏi bảng từ khoá (cấu hình cũ có từ khoá wage tự bị bỏ qua).
- Dòng 333522/333521 không khớp từ khoá và không suy được thuế suất → loại mặc định cấu hình được (mặc định 2.3 thuê nhà 10%), cách xác định "mặc định nội địa". Tax Type chỉnh tay trước đó giữ nguyên.

## 5.35.0
- Tờ khai thuế tháng: **Xuất bộ kê khai (bản mềm)** – chọn thư mục, ghi các file theo mẫu nộp hằng tháng: `YYYY_MM_FORM` (tờ khai tổng hợp: Ln 5/10 lương, Ln 45–130 withholding, Ln 15–40 services, Ln 10/20 installment, payment advice), `PITR`, `PITNR`, `LIST_WHTD` (thuê nhà 10%), `LIST_WHTC` (xây dựng 2%), `LIST_WHTO` (nước ngoài 10%), các loại WHT khác nếu phát sinh (WHTCS tư vấn xây dựng…), `SERVICE_TAX`, `CIT`.
  - WHT: mỗi dòng thuế 1 dòng; Taxable Income = thuế ÷ thuế suất, Exemption = Taxable − thuế, Withholdings Date = ngày 15 tháng sau (cấu hình được).
  - **Đối tác gốc cho thuế nhà thầu**: dòng thuế ghi đối tượng là cơ quan thuế → lấy đối tác ở dòng công nợ 331 của chứng từ gốc (cùng số chứng từ hoặc số chứng từ nhắc trong diễn giải); nhiều đối tác → chọn dòng có nền × thuế suất khớp số thuế; sửa tay được (giữ khi nạp lại dữ liệu). Ô đỏ = chưa tìm thấy / nhiều đối tác.
  - PIT: gộp theo mã nhân viên HOEMP… trong diễn giải; cư trú: lương = thuế ÷ 10% + 500, không cư trú: lương = thuế ÷ 10%; tự nhận không cư trú theo TK đối ứng 33412 / từ khoá (expert, foreign…), chỉnh tay từng dòng. Nhập Tổng lương chi trả (Ln 5) → phần lương không phát sinh thuế thành 1 dòng thuế 0 trên PITR.
  - Tab mới **Bảng kê đính kèm (bản mềm)** xem trước các file; cột **Đối tác kê khai (WHT)** ở tab Chi tiết; Cấu hình thêm TIN, tên người nộp thuế, nhận diện cơ quan thuế, quy tắc PIT.

## 5.34.0
- Ước báo cáo năm: nút **Nạp KQKD ước** – nạp file kết quả kinh doanh ước theo mẫu quản trị (cột "Tháng N", dòng Doanh thu bán hàng / khuyến mại – giảm trừ / DT tài chính / Tổng chi phí / Chi phí khấu hao / Opex / Dự phòng / Thuế TNDN / EBT…).
  - Quy đổi sang B02: chi phí hoạt động (Tổng chi phí − CP tài chính) phân bổ vào giá vốn / CP bán hàng / CP quản lý theo tỷ trọng thực tế luỹ kế năm (chưa có → năm trước); kiểm tra LNTT quy đổi = EBT trong file.
  - Xem trước → Lưu → xác nhận; chỉ ghi các tháng ước (sau tháng số thực). Số B02 ghi thành số chỉnh tay (giữ khi nạp lại dữ liệu); "Bỏ số đã nạp" để về ước tự động.
  - B01: khấu hao trong file → hao mòn luỹ kế (229b), trích lập dự phòng → dự phòng phải thu (138) dùng trực tiếp; phải thu / phải trả / tồn kho theo driver B02 mới.
- B03: ghi rõ công thức dòng tổng (20, 30, 40 = 31 + 33 + 36) để tránh hiểu nhầm 36 và 40 là 2 lần.

## 5.33.1
- Ước báo cáo năm: sửa lỗi tab B01 "Cannot read properties of null (reading '131')" khi chọn "Số thực đến tháng" lớn hơn tháng có dữ liệu (vd T12 khi số liệu mới đến T11).
  - Tháng chưa có số hạch toán không chọn làm "số thực" được nữa (khoá trong danh sách, số cũ đã lưu tự về tháng cuối có dữ liệu) → tháng đó là tháng ước và nhập tay được ở tab "B02 theo tháng".
  - Tháng trống giữa năm giữ số dư tháng trước.

## 5.33.0
- Ước B01: thêm phương pháp **Theo driver B02** (vòng quay) cho phải thu KH (131 ← doanh thu), người mua trả trước (312 ← doanh thu), thuế phải nộp (313 ← doanh thu + thuế TNDN), trả trước người bán / tồn kho (132, 141 ← giá vốn), phải trả người bán / chi phí phải trả (311, 315 ← giá vốn + CP bán hàng + CP quản lý), phải trả người lao động (314 ← CP bán hàng + quản lý).
  - Số dư tháng t = w0·driver(t) + w1·driver(t−1) + w2·driver(t−2), hệ số học bằng bình phương tối thiểu trên 12 tháng thực tế gần nhất (hệ số âm / thiếu dữ liệu → hệ số vòng quay đơn). Hiện số ngày vòng quay ước tính.
  - Driver tháng ước lấy từ B02 (gồm số chỉnh tay / kịch bản). Khi chỉ tiêu B02 có ô nhập tay, số dư liên quan tự chuyển sang driver (Tự động – có số B02 nhập tay).

## 5.32.0
- Ước báo cáo năm: thêm tab **Cân đối kế toán (B01)** và **Lưu chuyển tiền tệ (B03)**.
  - B01: số dư thực tế đến tháng cắt, các tháng sau = tháng trước + biến động ước từng chỉ tiêu chi tiết (giữ nguyên / mùa vụ cùng tháng các năm lịch sử / bình quân 3 tháng / bình quân trong năm; tự động chọn theo sai số kiểm định số dư T12). 421b cộng LNST ước B02; 110 Tiền là khoản cân đối nên B01 luôn cân.
  - Sửa tay số dư cuối tháng từng chỉ tiêu (nháp → Lưu → xác nhận), giữ khi nạp lại dữ liệu.
  - B03 gián tiếp cả năm từ biến động B01 + LNTT ước; xuất Excel thêm 2 sheet B01 / B03.

## 5.31.0
- Trang mới **Ước báo cáo năm** (nhóm cạnh Dự báo tài chính): ước thực hiện kết quả kinh doanh (B02) cả năm, linh động:
  - Chọn năm và **"Số thực đến tháng"** bất kỳ (T1…T12) – các tháng sau được ước; chọn **1–5 năm lịch sử** (năm đủ 12 tháng).
  - 7 phương pháp ước theo từng chỉ tiêu: mùa vụ (tỷ trọng tháng / luỹ kế các năm lịch sử), cùng kỳ × tăng trưởng 3 tháng gần nhất, bình quân 3 tháng, bình quân năm, tháng gần nhất, xu hướng, bằng 0. **Tự động** chọn phương pháp có sai số nhỏ nhất khi kiểm định lại trên các năm lịch sử (cùng tháng cắt); hiện sai số từng phương pháp.
  - Tháng sau tháng cắt nhưng đã có số hạch toán → cột **ước / thực tế** để kiểm tra độ chính xác.
  - Kịch bản ±% doanh thu / chi phí cho các tháng ước; bảng theo tháng chỉnh tay từng ô (nháp → Lưu, giữ khi nạp lại dữ liệu); so cùng kỳ và cả năm trước; xuất Excel.

## 5.30.1
- Quản lý sao kê ngân hàng: **chọn tài khoản ngân hàng để xuất Excel** – cột tích chọn ở bảng "Tổng hợp theo tài khoản" (ô đầu cột chọn / bỏ tất cả), nhãn "Xuất n / m TK đã chọn" (không chọn = xuất mọi TK đang hiện); thêm **kỳ xuất từ tháng – đến tháng**. Áp dụng cho cả "Xuất sao kê (English)" và "Xuất kèm đối chiếu" (đối chiếu chỉ các nhóm TK kế toán có TK đã chọn). Lựa chọn được nhớ.

## 5.30.0
- Trang mới **Sổ cái (Ledger)** (nhóm Sổ sách & phân tích): chọn tài khoản (tiền tố / nhiều TK / đúng mã), kỳ từ – đến, lọc đối tượng, tìm kiếm.
  - Cột mặc định: Ngày chứng từ, Số chứng từ, Diễn giải, TK đối ứng, Số tiền Nợ, Số tiền Có; dòng số dư đầu kỳ, cộng phát sinh, số dư cuối kỳ.
  - Tích chọn thêm cột: Hợp đồng, Mã vị trí (dùng giá trị đã điều chỉnh), Đề nghị tạm ứng, Đối tượng (vế của TK sổ cái), Số dư luỹ kế.
  - 2 chế độ: **Không gộp** (từng dòng hạch toán) / **Gộp theo số chứng từ** (mỗi chứng từ + ngày một dòng, Nợ / Có cộng riêng, TK đối ứng và các trường nối giá trị khác nhau, cột Số dòng).
  - Xuất Excel đủ dòng theo các cột đã chọn, tổng và số dư bằng công thức.

## 5.29.3
- Tờ khai thuế tháng – Chi tiết & Tax Type: thêm cột **Ghi chú / lý do không tính** cho từng dòng (nháp → Lưu cùng Tax Type, giữ khi nạp lại dữ liệu). Dòng chọn "Không tính" chưa có lý do được tô đỏ và nhắc khi lưu; tìm kiếm theo ghi chú. Excel: ghi chú ra cột "Note / lý do không tính" của sheet chi tiết.

## 5.29.2
- Tờ khai thuế tháng: thêm trạng thái **Không tính (loại khỏi tờ khai)** cho từng dòng (vd bút toán tạm tính / ước tính thuế) – chọn ở cột Tax Type (từng dòng hoặc gán hàng loạt), lưu và giữ khi nạp lại dữ liệu; dòng bị gạch, không cộng vào tờ khai, không tính là chưa phân loại; bộ lọc "Không tính", ghi chú tổng số dòng / số tiền bị loại. Excel: giá trị này có trong danh sách chọn (DM), dòng gạch ngang, ghi chú dưới TAX_FORM.

## 5.29.1
- Tờ khai thuế tháng: thêm cột **Số TB (PS Có)** và **Chênh lệch TB** ở Payment advice như file mẫu (Số TB = phát sinh Có trong tháng của TK thuế, cộng theo mục tờ khai); thêm bảng TB các TK thuế (đầu kỳ, phát sinh, cuối kỳ).
- Excel: thêm sheet **TB** cùng bố cục file mẫu (Arising Credit ở cột G, mục tờ khai ở cột M); cột Số TB dùng công thức SUMIF(TB!M, mục, TB!G).

## 5.29.0
- Trang mới **Tờ khai thuế tháng (Timor-Leste)** – CONSOLIDATED MONTHLY TAXES FORM dựng từ hạch toán theo mẫu FORM_CHECK_TAX_MONTHLY:
  - 1 Wage income tax (333524), 2 Withholding 2.1–2.8 (333522 / 333521 trong nước, 33381 nước ngoài → 2.8; Gross = thuế ÷ thuế suất), 3 Services tax (33385, doanh thu = thuế ÷ 5%), 4 Installment (33342, doanh thu = thuế ÷ 0,5%), 5 Payment advice.
  - Mỗi dòng phát sinh TK thuế tự gắn **Tax Type**: theo TK → từ khoá (diễn giải, khoản mục, hợp đồng…) → suy thuế suất từ chứng từ (2% xây dựng, 4% tư vấn…). Sửa tay từng dòng / hàng loạt (nháp → Lưu), giữ khi nạp lại dữ liệu.
  - Đối chiếu số sổ (phát sinh TK thuế) và số đã nộp tháng sau (Nợ 333 / Có 11x).
  - Xuất Excel: TAX_FORM dùng công thức SUMIFS theo Tax Type / tháng / năm như file mẫu, sheet chi tiết từng TK thuế (cột Tax Type có danh sách chọn), sheet DM.
  - Cấu hình TK, thuế suất, TK nộp ngân hàng, từ khoá phân loại.

## 5.28.3
- 7.7 Thuế phí: **TK 333521** vào dòng "Thuế withholding khấu trừ từ cá nhân, tổ chức trong nước" (cùng 333522); tự bổ sung vào bảng quy tắc đã lưu.

## 5.28.2
- Giám sát tài chính – **7.7 Thuế phí**:
  - Kỳ báo cáo: luỹ kế **từ tháng 1 đến "Đến tháng"** của năm báo cáo (trước đây lấy hết các tháng đã có dữ liệu trong năm, VD chọn đến T9 vẫn cộng T10, T11). Tiêu đề, cột và file Excel ghi rõ "T1 – T9/2026", chi tiết tháng chỉ đến tháng chọn.
  - **Thuế TNCN chỉ lấy TK 333524**; **333522 = Thuế withholding khấu trừ từ cá nhân, tổ chức trong nước** (trước đây quy tắc "3335 → TNCN" đứng trước nên 333522 bị tính vào TNCN). Bỏ quy tắc 3335 → TNCN (kể cả trong quy tắc đã lưu); TK 3335x khác vào "Thuế khác".
  - Quy tắc phân loại (7.1, 7.2, 7.3, 7.7): TK có **tiền tố dài nhất** được ưu tiên, không phụ thuộc thứ tự dòng.

## 5.28.1
- Sửa lỗi Excel báo **"We found a problem with some content… Do you want us to try to recover…"** khi mở file xuất (sao kê ngân hàng và mọi file Excel có định dạng chuẩn từ 5.12.2): phần thiết lập in (lề, khổ giấy, co 1 trang) bị chèn SAU thẻ bỏ qua cảnh báo "số lưu dạng chữ" (ignoredErrors) – sai thứ tự phần tử theo chuẩn OOXML. Giờ chèn đúng vị trí (trước headerFooter / ignoredErrors / drawing…). Đã kiểm tra thứ tự toàn bộ phần tử sheet trên các loại file xuất (bảng, biểu mẫu, sổ, sao kê).

## 5.28.0
- **Danh mục tự nhận diện** sau mỗi lần nạp dữ liệu (bật / tắt ở Nạp dữ liệu → Danh mục tự nhận diện; có nút "Quét & cập nhật ngay"):
  - **Khoản mục chi phí** (Type of cost) chưa có → tự thêm vào danh mục (mã + tên).
  - **Phòng ban** (Department Sub / Department) chưa ánh xạ → ánh xạ theo tên / mã / mô tả trùng; chưa có → thêm phòng ban mới (mã = tên trên dữ liệu, sửa mã sau được – ánh xạ đi theo).
  - **Đối tượng nhân viên** (mã có EMP: VTL_HOEMP000375_…, VTL_EMP_143_…) → Danh mục đối tượng nhóm NV; ghép nhân viên trùng họ tên; chưa có trong Danh mục nhân viên → tạo **nhân viên tạm** (mã TMP_…, họ tên, phòng ban dùng nhiều nhất) và ghép ngay để tạm ứng, công nợ, báo cáo không bị "chưa ghép". Khi nạp danh sách nhân viên có người trùng họ tên → tự chuyển ghép sang mã thật, xoá bản tạm.
  - **Đối tượng ngân hàng** (Bank, Banco, BNCTL, BNU, Mandiri…) → nhóm NH.
  - Đối tượng khác → danh sách **chờ phân loại** (chọn nhóm từng dòng, Lưu có xác nhận); danh sách nhân viên tạm.
  - Kết quả hiện ngay trong thông báo nạp dữ liệu.

## 5.27.1
- Ghép đối tượng công nợ với nhân viên:
  - Nhận diện mã nhân viên dạng **VTL_EMP_143_…** (có gạch giữa EMP và số) – trước đây chỉ nhận HOEMP000375_… nên mã mới không hiện ở Danh mục nhân viên → Ghép đối tượng, không có gợi ý, không tự ghép theo họ tên.
  - Công nợ tạm ứng 141: dòng "chưa ghép nhân viên" có nút **🔗 Ghép nhân viên** – tìm nhân viên theo tên / mã / email / phòng ban (điền sẵn tên trên đối tượng, không thấy thì tìm theo từng từ), bấm để ghép (xác nhận); số liệu gộp ngay vào nhân viên.

## 5.27.0
- Dự phòng phải thu – **đánh giá chi tiết từng khoản phải thu** (TK × đối tượng, nút "✎ Đánh giá"):
  - Phân tích tự động: số dư, quá hạn tối đa, giai đoạn, lần thu gần nhất (số tiền, số ngày), phát sinh / thu 12 tháng, tỷ lệ thu hồi, DSO, số dư 3 tháng trước, ECL / VAS; **mức rủi ro gợi ý** (Thấp / Trung bình / Cao / Rất cao) kèm dấu hiệu (quá hạn > 30 / 90 / 180 / 365 ngày, lâu không thu tiền, thu hồi < 50%, số dư tăng nhanh) và gợi ý xử lý; tuổi nợ từng khoản.
  - Đánh giá & phân công: mức rủi ro (ghi đè), trạng thái xử lý (theo dõi / đã nhắc nợ / đàm phán / pháp lý / đề xuất xoá nợ / đã thu hồi), bộ phận phụ trách, email người phụ trách, biện pháp, hạn xử lý, nhận xét, tỷ lệ dự phòng riêng IFRS / VAS + căn cứ; nhật ký thay đổi và gửi cảnh báo. Lưu có xác nhận, giữ khi nạp lại dữ liệu.
  - Bảng theo đối tượng thêm cột Rủi ro, Phụ trách / xử lý; lọc rủi ro cao / rất cao, đã đánh giá.
- Thẻ mới **Phân công & cảnh báo**:
  - Phân công theo **tài khoản phải thu** (tiền tố, dài khớp trước) → bộ phận, email nhận, CC.
  - Gửi cảnh báo: lọc theo mức rủi ro / số ngày quá hạn / số dư → nhóm theo người nhận (phân công TK + người phụ trách riêng) → xem trước thư, chọn nhóm, gửi; mỗi thư có bảng khoản phải thu (số dư, quá hạn, mức rủi ro, lần thu cuối, dự phòng VAS / ECL, đề nghị xử lý, hạn) và file Excel đính kèm; ghi nhật ký vào từng khoản. Báo khoản chưa có người nhận.
- Ô chọn email nhân viên: tự đóng khi rời ô / khi bảng vẽ lại.

## 5.26.0
- Trang mới **Dự phòng phải thu – IFRS 9 & VAS** (nhóm Công nợ phải thu), theo từng TK × đối tượng tại ngày đánh giá:
  - Tuổi nợ FIFO (tiền thu trừ nợ cũ trước); hạn = Due Date hoặc ngày phát sinh + số ngày tín dụng mặc định.
  - **IFRS 9** – cách tiếp cận đơn giản (đoạn 5.5.15), ECL cả đời theo **ma trận dự phòng**: tỷ lệ tổn thất từ **tỷ lệ chuyển nhóm lịch sử (roll-rate)** ảnh chụp cuối tháng N tháng trước (nhóm 30 ngày, > 360 ngày = vỡ nợ) × LGD × (1 + điều chỉnh thông tin tương lai); nhóm thiếu lịch sử dùng ma trận nhập tay. Giai đoạn 1 / 2 (> 30 ngày) / 3 (> 90 ngày) để thuyết minh.
  - **VAS** – Thông tư 48/2019/TT-BTC: quá hạn 6 tháng – < 1 năm 30%, 1 – < 2 năm 50%, 2 – < 3 năm 70%, ≥ 3 năm 100% (sửa được).
  - **Đánh giá riêng** từng đối tượng (tỷ lệ IFRS / VAS, căn cứ) – ghi đè ma trận, giữ khi nạp lại dữ liệu; tuỳ chọn không trích cho nội bộ tập đoàn / chi nhánh.
  - Đối chiếu với **số dư TK dự phòng (2293)**: trích thêm / hoàn nhập theo VAS, chênh lệch IFRS 9 − VAS; gợi ý bút toán (Nợ 6426 / Có 2293 hoặc ngược lại) và điều chỉnh khi lập BCTC IFRS; đoạn **thuyết minh** chính sách + bảng ma trận (sao chép).
  - Thẻ: Tổng hợp & đối chiếu · Theo đối tượng (nhóm tuổi nợ, quá hạn tối đa, giai đoạn, ECL, VAS; nhấn đúp → tuổi nợ từng khoản) · Ma trận tổn thất (roll-rate) & cấu hình · Bút toán & thuyết minh. Cảnh báo số dư đầu kỳ chưa rõ tuổi nợ; khách hàng dư Có (trả trước) tách riêng, không trích.
  - Xuất Excel: Tổng hợp, Theo đối tượng, Roll rate, Cấu hình.

## 5.25.1
- Huỷ trích từ chứng từ: sửa lỗi **tích chọn một chứng từ thì danh sách hiện lại toàn bộ** (ô "Tìm trong bảng" bị xoá, cuộn về đầu) – tích chọn giờ chỉ cập nhật dòng tổng và nút "Tạo … phiếu", giữ nguyên kết quả tìm. Ô chọn tất cả chỉ chọn các dòng đang hiện theo kết quả tìm.

## 5.25.0
- Huỷ trích từ chứng từ: **lọc chứng từ chưa huỷ trích**.
  - Mỗi dòng trích (Có 335x, số dương) được đối chiếu với sổ: tìm bút toán huỷ cùng TK 335 chi tiết, cùng đối tượng, đúng số tiền, ngày ≥ ngày trích – huỷ kiểu đơn vị (cùng Nợ / Có, số âm "Adjust"), đảo vế (Nợ 335 / Có chi phí) hoặc tất toán (Nợ 335 / Có 331, 111, 112…); mỗi bút toán huỷ chỉ dùng cho một dòng trích (ưu tiên cùng diễn giải, cùng hợp đồng). Không khớp số tiền nhưng số dư TK 335 × đối tượng đã = 0 → coi như đã tất toán.
  - Ô **Trạng thái**: *Chưa huỷ trích (còn treo)* (mặc định) · *Đã huỷ trích / tất toán* · *Tất cả*. Cột **Còn treo**, trạng thái (Chưa huỷ / Huỷ một phần / Đã huỷ trích / Đã tất toán / Số dư 335 = 0), chứng từ đã huỷ, phiếu AccSoft đã tạo (chưa thấy trên sổ).
  - Tạo phiếu chỉ lấy **các dòng còn treo** (chứng từ huỷ một phần → phiếu chỉ gồm phần còn lại).
- Sửa lỗi "Không có phiếu để xuất" khi xuất gộp 1 phiếu có 1 dòng (từ 5.24.1).

## 5.24.1
- Huỷ trích từ chứng từ – chỉnh theo mẫu ERP mới (2026.11_HUY_TRICH_METROLINK_MOI):
  - File xuất **1 dòng tiêu đề** (tên trường ERP, 126 cột) – bỏ dòng nhãn thêm ở 5.24.0.
  - **ApprovedStatus = Approved, CheckStatus = Approved**.
  - **Số chứng từ tự đánh** theo kỳ huỷ trích: VTLMN + năm + tháng + số thứ tự 4 chữ số, tiếp theo số lớn nhất đã có trên sổ và trong các phiếu AccSoft (vd kỳ 11/2026 → VTLMN26110086); nhiều phiếu tăng dần. Sửa được ô "Số CT bắt đầu", xoá trống nếu ERP tự cấp.
  - Phiếu nhập tay: thêm trường Approved Status; các trường dòng mới (hợp đồng, In Norm, Budget Center, Period Budget, Funding Type, Expense Group) sửa được ở chế độ "hiện thêm cột".

## 5.24.0
- Phiếu trích / huỷ trích chi phí:
  - Nút **"Huỷ trích từ chứng từ (Có 335)"**: chọn kỳ trích (từ – đến tháng), tìm theo số CT / diễn giải / đối tượng / hợp đồng / khoản mục → tích các chứng từ → chọn **kỳ huỷ trích** → mỗi chứng từ một phiếu huỷ trích (đã lưu, sửa được) và xuất ngay **một file nhập ERP gộp**.
    - Chỉ lấy các dòng ghi **Có 335x** của chứng từ (bỏ dòng TK khác).
    - Giữ TK Nợ / Có, đối tượng Nợ / Có, khoản mục, bộ phận, Group cost, Services, hợp đồng, vị trí; số tiền **âm**; diễn giải thêm "Adjust " (sửa được); ngày hạch toán = cuối kỳ huỷ, hạn = cuối tháng sau; Period Budget = kỳ của chứng từ trích; Budget Center theo ánh xạ phòng ban; Funding Type / Expense Group lấy theo khoản mục từ các phiếu đã có.
    - Đánh dấu chứng từ đã có phiếu huỷ trích trong AccSoft, cảnh báo khi tạo trùng.
  - Danh sách phiếu: tích chọn nhiều phiếu → **Xuất gộp** một file.
  - File xuất theo **mẫu GL Journal hiện hành 126 cột** (thêm In Norm, Budget Center, Period Budget, Funding Type, Expense Group) có dòng nhãn + dòng tên trường như file ERP; nạp file ERP 2 dòng tiêu đề được; phiếu có diễn giải "Adjust" / số tiền âm nhận là huỷ trích.

## 5.23.0
- Kế hoạch – thực hiện, thẻ **Còn lại – tờ trình**:
  - Ô **Phạm vi**: *Theo phòng ban* (như trước) hoặc **Toàn công ty** – khoản mục cả công ty: KH năm, đã sử dụng (mọi phòng ban, kể cả bút toán chưa ánh xạ phòng ban), còn lại; bảng **theo phòng ban** của các khoản mục đã chọn (KH, đã dùng, còn lại, % dùng). Xuất bảng / tờ trình Word theo phạm vi đang chọn.
  - Ở phạm vi phòng ban: dòng **"Cùng khoản mục – toàn công ty"** (KH, đã dùng, còn lại, phần phòng ban khác / chưa ánh xạ đã dùng) để đối chiếu.
  - "Đã sử dụng" ghi rõ luỹ kế T1 – T(tháng chọn); **cảnh báo khi dữ liệu hạch toán của năm chưa có đủ đến tháng chọn** (VD chọn T11 nhưng dữ liệu mới đến T10).
  - Nhấn đúp một khoản mục → danh sách bút toán đã sử dụng T1 – T(tháng chọn) (chuyển phòng ban được nếu ghi sai).

## 5.22.0
- Trial balance – **xuất Excel sổ cái**:
  - Nút **"Xuất sổ cái"** (thẻ tổng hợp) / **"Xuất sổ chi tiết theo đối tượng"** (thẻ đối tượng): mọi TK chi tiết đang hiện, mỗi TK một sheet + sheet **Tổng hợp** (đầu kỳ, phát sinh Nợ / Có, cuối kỳ, liên kết tới sheet). Tối đa 300 TK; theo bộ lọc tài khoản, nhóm đối tượng, tìm đối tượng đang chọn.
  - Sổ cái: số dư đầu kỳ, từng bút toán (ngày, chứng từ, diễn giải, TK Nợ / Có, TK đối ứng, đối tượng, phát sinh Nợ / Có, số dư luỹ kế, khoản mục, hợp đồng, phòng ban, người nhập, nguồn), cộng phát sinh, số dư cuối kỳ.
  - Sổ chi tiết theo đối tượng: từng đối tượng có số dư đầu kỳ, bút toán, cộng phát sinh / số dư cuối kỳ; tổng cộng tài khoản.
  - Số dư luỹ kế, cộng phát sinh, cuối kỳ, sheet tổng hợp là **công thức Excel**; dư Nợ dương, dư Có âm; lọc tự động, cố định dòng tiêu đề.
  - Ngăn sổ cái / chi tiết bút toán mở từ Trial balance có nút **"Xuất Excel sổ cái / sổ chi tiết"**: xuất toàn bộ bút toán của kỳ (không giới hạn số dòng hiển thị).

## 5.21.1
- Trial balance: lọc **Nhóm đối tượng** theo Danh mục đối tượng (nhân viên, đối tác Timor, quốc tế, roaming, nội bộ tập đoàn, trung tâm / chi nhánh, ngân hàng, khác; nhóm gộp "Nội bộ tập đoàn + trung tâm / chi nhánh", "Quốc tế"; "Chưa phân loại"; "Không có đối tượng"), kèm số đối tượng mỗi nhóm.
  - Áp dụng cả hai thẻ: tổng hợp theo tài khoản chỉ cộng các đối tượng thuộc nhóm; chi tiết theo đối tượng hiện nhãn nhóm từng đối tượng.
  - Bấm số liệu TK khi đang lọc nhóm → sổ cái chỉ gồm bút toán của đối tượng thuộc nhóm (khớp số trên bảng).
  - Excel: thêm cột Nhóm đối tượng, tên file ghi nhóm đang lọc.

## 5.21.0
- Trang mới **Trial balance** (nhóm Sổ sách & phân tích): bảng cân đối số phát sinh theo **ngày** (từ – đến).
  - **Tổng hợp theo tài khoản**: TK cấp 3 → TK chi tiết (bấm ▸ mở / thu): số dư đầu kỳ Nợ / Có, phát sinh Nợ / Có, số dư cuối kỳ Nợ / Có; tổng cộng và kiểm tra bảng cân.
  - **Chi tiết theo đối tượng**: TK → TK chi tiết → từng đối tượng (dư Nợ / dư Có tách theo đối tượng của vế tài khoản; dòng trống đối tượng gộp "(không có đối tượng)"); tìm đối tượng.
  - Chọn tài khoản: nhập một hay nhiều TK (tiền tố, cách dấu phẩy) có gợi ý, nút nhanh 111 / 112 / 131 / 1388 / 141 / 331 / 333 / 334 / 335 / 338 / 511 / 6; ẩn / hiện dòng bằng 0.
  - **Bấm số liệu dòng tài khoản → sổ cái** TK đó (số dư đầu kỳ, phát sinh, luỹ kế từng dòng, lọc TK đối ứng / tháng / số tiền). **Nhấn đúp số liệu dòng đối tượng → chi tiết bút toán** TK × đối tượng.
  - Xuất Excel: sheet TB tài khoản (+ sheet TB đối tượng ở chế độ theo đối tượng).
- Ngăn sổ cái hiện **số dư cuối kỳ** (gồm đầu kỳ) và số dư đầu kỳ khi mở từ Trial balance.

## 5.20.1
- Lỗi nhập liệu – thẻ Chi phí / Doanh thu, khung "lấy khoản mục làm gốc":
  - Ô **"Hiển thị tất cả khoản mục"**: xem cả khoản mục chỉ ghi 1 tài khoản (trước chỉ hiện khoản mục cần chú ý) để tự soát TK có đúng bản chất; ô tìm khoản mục; TK kèm tên.
  - Bấm tên khoản mục hoặc một TK → **toàn bộ dòng hạch toán** (không chỉ dòng có cảnh báo): ngày, chứng từ, Nợ / Có, số tiền, đối tượng, diễn giải, mã vị trí, biển số, phòng ban, người nhập, số cảnh báo; xuất Excel (tối đa 20.000 dòng); nút "Lọc cảnh báo" của khoản mục + TK.
  - Chế độ mới **"Thiếu trường theo khoản mục"**: mỗi khoản mục bao nhiêu dòng đã có / còn thiếu **mã vị trí** (BTS Site / Location), biển số xe, hợp đồng, đối tượng, mã tài sản, phòng ban, diễn giải (doanh thu: đối tượng, hoá đơn, Sales Region…) – % thiếu, giá trị thiếu, số mã; tính cả giá trị đã bổ sung ở Điều chỉnh dữ liệu; bấm số dòng thiếu / đã có để xem chi tiết.

## 5.20.0
- **Lỗi nhập liệu chia thẻ theo lĩnh vực** (ghi nhớ thẻ đang chọn): **Chung** (toàn bộ như trước) · **Chi phí** · **Doanh thu** · **Hàng hoá – vật tư** · **Tiền** · **Công nợ & tài sản** · **Khác**. Mỗi thẻ có số cảnh báo; trạng thái, bộ lọc, gộp theo chứng từ, danh sách quy tắc, ngoại lệ, xuất Excel đều theo thẻ đang chọn. Cảnh báo chung (trùng lặp, sai kỳ, số âm, bút toán tay lớn, đơn giá × số lượng…) xếp vào thẻ theo tài khoản của dòng (VD trùng lặp chi phí → thẻ Chi phí).
- Thẻ **Chi phí** / **Doanh thu**: bảng **Khoản mục × tài khoản** (lấy khoản mục / loại doanh thu làm gốc): TK chủ đạo, các TK ghi nhận kèm số dòng và tỷ trọng, TK ít dùng tô đỏ, khoản mục dùng nhiều TK không có TK chủ đạo, số dòng thiếu khoản mục; bấm một TK để lọc cảnh báo.
- Quy tắc mới:
  - **Khoản mục chi phí ghi sai tài khoản** / **Loại doanh thu ghi sai tài khoản**: khoản mục ≥ 10 dòng có TK chủ đạo ≥ 80% → dòng ghi vào TK ≤ 5%.
  - **Tồn quỹ tiền mặt âm**: luỹ kế 111 chi tiết theo ngày từ số dư đầu kỳ (chỉ khi có số dư đầu kỳ).
  - **Bút toán ngân hàng thiếu số tài khoản**: 112 không ghi Bank Account / Bank Account Credit khi trường đang được dùng (≥ 50% dòng).
  - **Hàng hoá – vật tư đối ứng bất thường**: nhập kho đối ứng doanh thu / chi phí, xuất kho đối ứng thẳng tiền / phải thu / doanh thu.
  - **Nhập / xuất kho thiếu số lượng** (trừ chi phí mua hàng phân bổ).
- Ứng dụng tự phân tích lại dữ liệu một lần sau khi cập nhật (phiên bản quy tắc 17).

## 5.19.0
- Trang mới **Quy trình thu – chi** (nhóm Dòng tiền), dựng từ bút toán tiền 111 / 112 / 113 theo mẫu "Tổng hợp quy trình thu chi":
  - **Biểu 01 – Luồng thu – chi**: chuyên thu (thu bán hàng, thu hộ, thu khác) và hình thức chi (Ủy nhiệm chi, Internet banking, Chi tích hợp ngân hàng, Chi Ví Mosan, Chi tiền mặt) × nghiệp vụ (chi lương, phí bán hàng, thanh toán đối tác, nộp ngân sách, chi hộ / COD, khác): số giao dịch, giá trị, % chi; cột đầu mối, hệ thống, đánh giá rủi ro, đề xuất. Biểu đồ cơ cấu chi theo hình thức × nghiệp vụ. Nhấn đúp dòng → danh sách giao dịch (gộp theo chứng từ, lớn trước).
  - **Biểu 02 – Thống kê chi theo nhóm**: nhóm chi tiết (tách Khác – tạm ứng / chia lợi nhuận, cổ tức / phí ngân hàng) × cá nhân / tổ chức: số GD, tổng, bình quân / GD, bình quân ngày và tuần, thấp nhất, lớn nhất (theo giá trị từng giao dịch sau khi gộp dòng), P90 / P95, ngưỡng tính toán (P95 làm tròn lên 1 / 2 / 5 × 10ⁿ) và số GD vượt ngưỡng; tổng đối chiếu với Biểu 01.
  - **Chi tiết GD chi**: từng dòng với hình thức, nghiệp vụ, nhóm, cá nhân / tổ chức, đối tượng, giá trị, mã GD (nguồn|số chứng từ), TK Nợ / Có, diễn giải; lọc, tìm, phân trang; bấm nhãn Cá nhân / Tổ chức để đổi cho đối tượng.
  - **Quy tắc phân loại** sửa được (thứ tự ưu tiên, nháp → Lưu thay đổi có xác nhận): hình thức chi theo TK tiền / từ khoá / số TK ngân hàng; nghiệp vụ & nhóm theo TK Nợ / từ khoá / đối tượng; nghiệp vụ thu theo TK Có; từ khoá nhận diện tổ chức và chỉnh tay cá nhân / tổ chức theo đối tượng; danh sách khoản chi chưa có nhóm theo TK Nợ.
  - **Nạp mô tả từ file mẫu**: đọc sheet Bieu 01 / Bieu 02 của file đã lập để lấy đầu mối, hệ thống, rủi ro, đề xuất, đối tượng, ngưỡng; sửa từng dòng bằng nút ✎. Số liệu luôn tính lại từ hạch toán.
  - **Xuất Excel theo mẫu**: 3 sheet Bieu 01 (công thức Cộng / Tổng chi), Bieu 02 (công thức bình quân, tổng, chênh lệch với Biểu 01), Chi tiet GD chi (lọc tự động).
  - Mặc định loại gửi / rút tiền gửi có kỳ hạn (128) như ghi chú mẫu; tích ô để gồm. Bỏ số dư đầu kỳ (OPENING_BALANCE).

## 5.18.0
- Dòng tiền thanh toán chia **3 thẻ**:
  - **Dòng tiền thu**: mọi bút toán Nợ tiền 111 / 112 / 113, Có TK khác (bỏ chuyển tiền giữa quỹ, ngân hàng). Nhóm: thu từ đối tác quốc tế · nội bộ · khách hàng / đối tác nội địa · hoàn tạm ứng · thu khác; theo đối tượng Có trong Danh mục đối tượng, khoản không theo đối tượng xếp theo TK Có (131 / 511 thu khách hàng, 515 lãi tiền gửi, 141 hoàn ứng, 128 rút tiền gửi). Đủ chức năng như thẻ chi: theo nhóm / mã lưu chuyển tiền, số giao dịch, chứng từ, phân loại đối tượng, Excel.
  - **Dòng tiền chi**: như trước.
  - **Tổng hợp thu – chi**: theo tháng / quý / năm – tiền đầu kỳ, (+) tổng thu theo nhóm, (−) tổng chi theo nhóm, dòng tiền thuần, tiền cuối kỳ (= đầu kỳ + thu − chi, khớp số dư tiền trên sổ); thẻ số liệu, biểu đồ thu / chi / tiền cuối kỳ, số giao dịch; bấm một nhóm để mở thẻ thu / chi. Excel 2 sheet (số tiền, số giao dịch).
- Ô "Gồm gửi / rút tiền có kỳ hạn (128)" áp dụng cho cả thu (Có 128) và chi (Nợ 128); ở thẻ tổng hợp phần 128 bị loại hiện thành dòng riêng để tiền cuối kỳ vẫn khớp sổ.

## 5.17.2
- Dòng tiền thanh toán: ô tích **"Gồm gửi tiền có kỳ hạn (Nợ 128)"** (mặc định có tích, ghi nhớ lựa chọn). Bỏ tích → loại các khoản chi gửi tiền có kỳ hạn khỏi bảng, số giao dịch, thẻ số liệu, ngăn chứng từ và file Excel (tên file thêm "_khongGomTGCKH"); tiêu đề ghi rõ "không gồm gửi tiền có kỳ hạn".

## 5.17.1
- Dòng tiền thanh toán: thêm **số giao dịch** theo từng tháng / quý / năm cho mọi cấp (tổng, nhóm, nhóm con, đối tượng). Số giao dịch = số chứng từ chi tiền khác nhau (một phiếu chi nhiều dòng = 1 giao dịch).
  - Ô "Hiển thị": Số tiền + số giao dịch (mặc định, số GD in nhỏ dưới số tiền) · Chỉ số tiền · Chỉ số giao dịch.
  - Cột mới "Số GD" (tổng giao dịch) cạnh "Số dòng"; thẻ số liệu hiện số giao dịch; ngăn chứng từ hiện số giao dịch / số dòng.
  - Excel: thêm sheet "So giao dich" (số giao dịch theo kỳ của từng nhóm / đối tượng).

## 5.17.0
- Báo cáo Đầu tư ra nước ngoài – Mẫu 02: thêm **Chi tiết theo tài khoản**: mỗi chỉ tiêu B01 → các TK chi tiết cấu thành với số đầu năm, số tại thời điểm báo cáo, tăng / (giảm), %, tỷ trọng đóng góp vào biến động của chỉ tiêu, phát sinh Nợ / Có trong kỳ (USD). Tổng các TK = đúng số trên dòng B01 (đầu năm và cuối kỳ).
  - Bấm một dòng Mẫu 02 (vd "+ Phải thu khác", "+ Nợ phải trả") → lọc đúng các chỉ tiêu B01 / TK tạo nên dòng đó; mặc định chỉ hiện TK có thay đổi, sắp xếp biến động lớn trước (TK đóng góp nhiều nhất được tô nền).
  - TK lưỡng tính (1311, 3311, 138812): một dòng tổng các đối tượng dư Nợ / dư Có (chi tiết đối tượng ở Mẫu 03 / 05); TK khác: số dư ròng từng TK chi tiết, có nhãn dư Nợ / dư Có; phần dài hạn chuyển từ trang BCTC IFRS hiện thành dòng riêng.
  - Excel: sheet mới **02-CT** ngay sau Mẫu 02 (công thức tăng / giảm, %, đóng góp).
- B01 (trang BCTC): hàm dựng có chế độ truy nguồn (`balanceSheet(from, to, { trace: true })`) – dùng chung cho các báo cáo cần đối chiếu nguồn số.

## 5.16.3
- Áp dụng đúng nguyên tắc công nợ của đơn vị ở B01, báo cáo Đầu tư ra nước ngoài (Mẫu 02, 03, 05), Giám sát tài chính và BCTC IFRS: **chỉ TK 1311, 3311, 138812** tách dư Nợ / dư Có theo đối tượng; mọi TK khác lấy **số dư ròng theo TK chi tiết**, không theo đối tượng.
  - Trước: B01 / Mẫu 03 / 05 tách theo đối tượng cả 33121 (thuộc 3312) và chỉ nhận 13111 / 33111 (thiếu các TK khác trong nhóm 1311 / 3311); BCTC IFRS tách theo đối tượng toàn bộ nhóm 131, 331, 138 và 338 → phồng phải thu / phải trả hai bên.
  - BCTC IFRS: TK có phần dài hạn (33888 nợ thuê…) vẫn liệt kê theo đối tượng để tách dài hạn nhưng xếp chiều theo số dư ròng của TK. Cấu hình cũ đã lưu "131, 331, 138" tự chuyển sang nguyên tắc mới.

## 5.16.2
- Rà soát báo cáo Đầu tư ra nước ngoài so với BCTC đơn vị (B01 quý 3/2026) – sửa cách dựng B01 (dùng chung cho trang BCTC và Mẫu 02):
  - **1412 tạm ứng vật tư** (toàn bộ nhóm, không chỉ 14121) là hàng tồn kho ở B01, B03, thuyết minh, Mẫu 05 – thống nhất với Mẫu 04 (trước: Mẫu 04 tính 1412 là tồn kho, B01 / Mẫu 05 lại tính là phải thu khác → lệch HTK / phải thu đầu năm).
  - **Dự phòng 229 tách theo TK chi tiết**: 2293 → dự phòng phải thu (mã 138), 2294 → dự phòng giảm giá HTK (mã 149, HTK trình bày thuần), 2291 / 2292 → đầu tư (trước: toàn bộ 229 là dự phòng phải thu; Mẫu 02 dồn vào "TS ngắn hạn khác" thành số âm).
  - **Thuế 333 dư Nợ / dư Có theo TK chi tiết** (trước: lấy số dư ròng cả nhóm → mất thuế phải thu Nhà nước ở tài sản và nợ phải trả).
  - **Chi phí trả trước 242 tách ngắn hạn / dài hạn** theo tên TK chi tiết (Short-term / ngắn hạn → TS ngắn hạn khác mã 150; còn lại → TS dài hạn khác).
  - **Nợ dài hạn** (mã 330): thuế TNDN hoãn lại phải trả 347; phần dài hạn của phải trả người bán / nợ thuê / vay lấy theo phân loại dài hạn ở trang BCTC IFRS (trước: Mẫu 02 nợ dài hạn luôn = 0, 347 nằm ở nợ ngắn hạn).
- Mẫu 02: mỗi dòng = đúng mã B01 (Tiền 110, HTK thuần 140, TS ngắn hạn khác 150, TS dài hạn khác 260, nợ dài hạn 330) + dòng bổ sung "Dự phòng phải thu khó đòi"; ghi chú nguồn ở cột Ghi chú.
- Mẫu 03: 138812 dư Có chuyển từ "Người mua trả tiền trước" sang "Phải trả khác" (mã 312 chỉ gồm TK 131).
- Mẫu 05: so sánh nợ khó đòi với dự phòng phải thu (2293) – không lẫn dự phòng giảm giá HTK.

## 5.16.1
- KQKD quản trị theo đơn vị: chế độ xem theo cấu trúc file – **Tổng hợp** (dòng 6–89), **Chi tiết** (dòng 96–533), **Cả hai phần** (có dòng tiêu đề phân phần). Phần tổng hợp tính từ phần chi tiết theo công thức mẫu.
- Bấm 1 dòng → thêm bảng **Cấu thành**: các dòng tạo nên dòng đó theo công thức mẫu (dấu +/−, thuộc phần tổng hợp / chi tiết, số VTL | TFU | Cộng ngang theo năm chọn, dòng kiểm tra "= tổng"); bấm dòng cấu thành để đi tiếp xuống chi tiết. Dòng gốc chi tiết hiện "được dùng trong" các dòng tổng hợp nào.

## 5.16.0
- Trang mới **KQKD quản trị theo đơn vị** (nhóm Báo cáo): nạp file theo dõi KQKD theo năm (sheet DLG_CT: khối VTL | TFU | Cộng ngang × 2013 → 2030, dòng đúng mẫu Báo cáo KQKD).
  - Các năm đã có: giữ số của file. VTL năm hiện tại: từ Báo cáo KQKD tính trên hạch toán (cùng ánh xạ khoản mục, chọn "Hạch toán đến" tháng).
  - Đơn vị khác (TFU): **Mẫu nhập** (Excel có sẵn số hiện tại, cột Dòng / Loại Nhập – Tự tính) → **Nhập số**: năm có cột trong file thay toàn bộ năm đó; dòng tổng tự tính theo mẫu.
  - Cộng ngang các năm có số mới = tổng dòng lá các đơn vị, tính lại đủ dòng theo mẫu (tham số thuế suất… theo VTL).
  - Xem: từng đơn vị / Cộng ngang theo năm; **So sánh theo năm** (VTL | TFU | Cộng ngang | tỷ trọng); Tóm tắt 84 dòng / Đầy đủ 522 dòng; bấm dòng → biểu đồ cột chồng các đơn vị + đường Cộng ngang, bảng tỷ trọng. Xuất Excel mỗi khối 1 sheet.
- Đọc file .xlsb có tên vùng (defined name) dùng hằng mảng lạ: bỏ qua tên vùng lỗi thay vì báo lỗi cả file (vá vendor/xlsx.full.min.js).

## 5.15.2
- Biểu đồ so sánh chỉ tiêu (BCTC IFRS qua các năm): nút **Xuất PDF** – A4 ngang, logo, tiêu đề + khoảng năm, biểu đồ vẽ lại nền trắng độ phân giải cao (đúng kiểu đường / cột, 2 trục, quy về 100 đang chọn), bảng số liệu kèm CAGR, ghi chú nguồn số liệu và thời điểm lập; tối đa 4 chỉ tiêu vừa 1 trang.

## 5.15.1
- BCTC IFRS qua các năm – **biểu đồ so sánh nhiều chỉ tiêu**: đánh dấu ô đầu dòng (chọn được ở nhiều bảng, tối đa 8) → nút "📈 So sánh"; hoặc thêm từ ngăn chi tiết 1 chỉ tiêu.
  - Chỉ tiêu tiền (USD) trục trái, chỉ số (%, lần, vòng, ngày) trục phải; kiểu đường / cột; chọn khoảng năm.
  - "Quy về 100": mỗi chỉ tiêu chia cho năm đầu khoảng → so tốc độ tăng trưởng của các chỉ tiêu khác quy mô.
  - Nhóm gợi ý nhanh: Doanh thu & lợi nhuận, Tài sản & nguồn vốn, Dòng tiền, Khả năng sinh lời, Thanh khoản & đòn bẩy.
  - Bảng số kèm theo có CAGR (tăng trưởng bình quân năm, không tính năm hiện tại chưa đủ năm). Lựa chọn được ghi nhớ.

## 5.15.0
- Trang mới **BCTC IFRS qua các năm** (nhóm Báo cáo – sau BCTC IFRS): nạp file theo dõi "Financial statement" của đơn vị (.xlsb / .xlsx) – các sheet đang hiện: SOPL, SOFP, SOCF, Ratio, Aset (sheet ẩn là sheet tính toán, bỏ qua).
  - Các năm đã có (2013–2025): giữ nguyên số của file; lưu trong DB của máy.
  - Năm hiện tại (2026): dòng chi tiết lấy từ trang BCTC IFRS tính trên hạch toán (cùng quy tắc phân TK, bút toán điều chỉnh IFRS); dòng cộng, tổng tài sản, lưu chuyển tiền thuần, toàn bộ chỉ số tài chính và bảng TSCĐ tính bằng công thức của chính file (kéo công thức cột 2025 sang); sửa / nhập tay từng ô có Lưu – xác nhận.
  - Tra cứu: ô tìm chỉ tiêu trên mọi bảng; bấm 1 dòng → biểu đồ qua các năm + bảng thay đổi, % thay đổi; đổi thứ tự năm mới → cũ / cũ → mới; xuất Excel toàn bộ các bảng.
- Bộ tính công thức Excel: thêm SUBTOTAL (bỏ qua SUBTOTAL lồng như Excel); đọc đúng tham chiếu tương đối của file .xlsb.

## 5.14.0
- Trang mới **Chỉ tiêu tài chính dự án** (nhóm Báo cáo – sau Theo dõi đầu tư): nạp file "Tổng hợp các chỉ tiêu tài chính" của đơn vị (sheet Kết quả kinh doanh và đầu tư, Nộp thuế, KQKD).
  - Các năm trước (2013–2025) và cột kế hoạch: giữ nguyên số của file. Số liệu lưu trong DB của máy, không nằm trong mã nguồn.
  - Năm hiện tại (cột có tiêu đề ngày, vd 30/09/2026): sheet KQKD lấy từ mẫu Báo cáo KQKD tính trên hạch toán; Nộp ngân sách = số thực nộp Nợ 333x / Có 11x theo tài khoản ghi ở từng dòng thuế; các chỉ tiêu ngoài sổ (cổ tức thu hồi, phí quản lý, đầu tư tăng thêm, thuê bao, vị trí…) nhập tay – có Lưu / Huỷ và xác nhận.
  - Công thức Excel của file được tính lại cho mọi ô phụ thuộc (doanh thu, LNST, EBITDA, khấu hao, hoàn vốn lũy kế, tỷ lệ hoàn vốn, tổng cộng…); ô không đổi giữ đúng số của file. Ô năm hiện tại còn trống mà cột năm trước có công thức → tự kéo công thức sang (như Excel).
  - Chọn "Hạch toán đến" tháng bất kỳ của năm (mặc định theo ngày trên tiêu đề file).
  - Xuất Excel = chính file gốc đã cập nhật số: giữ nguyên định dạng, công thức, liên kết; Excel tự tính lại khi mở.

## 5.13.2
- Giao diện dễ đọc hơn: phông giao diện đổi sang phông không chân (Segoe UI trên Windows) – Times New Roman có chân, nét mảnh, khó đọc trên màn hình ở cỡ nhỏ. Văn bản xuất ra (PDF, Word, Excel, email) vẫn giữ Times New Roman.
- Nâng các cỡ chữ quá nhỏ (9–11px lên 10–12px), chữ trong bảng 13 → 13,5px.
- Thêm ô chọn cỡ chữ "Aa 100%" trên thanh trên cùng: 90% / 100% / 110% / 120% / 130% (phóng cả giao diện, ghi nhớ). Phím tắt Ctrl + / Ctrl − / Ctrl 0.
- Thanh trên cùng tự ẩn chữ trên các nút phụ (giữ biểu tượng) khi cửa sổ hẹp hoặc cỡ chữ lớn, để tiêu đề trang không bị xuống dòng.

## 5.13.1
- Chúc mừng khi xử lý xong: trang Tổng quan hiện thẻ xanh "Đã xử lý hết lỗi của kỳ rà soát" khi kỳ có cảnh báo nhưng không còn lỗi chưa xử lý; trang Lỗi nhập liệu ở tab "Chưa xử lý" trống hiện hình hoàn thành 🎉.
- Bảng lỗi trống (theo dòng / theo chứng từ) nay có hình minh hoạ: đã xong hoặc "Không có cảnh báo phù hợp bộ lọc".
- Khung tiêu đề trang Tổng quan có hình trang trí nhẹ (sổ sách, biểu đồ tăng, dấu kiểm); tự ẩn khi cửa sổ hẹp.

## 5.13.0
- Hình minh hoạ đơn giản (SVG màu Telemor, có sẵn trong app) cho trạng thái trống: khung chào khi chưa nạp dữ liệu, bảng chưa có dòng nào, tìm / lọc không có kết quả, đã xử lý hết.

## 5.12.7
- Giao diện ứng dụng dùng phông Times New Roman (menu, nút, ô nhập, bảng, biểu đồ) – thống nhất với văn bản, Excel và email.

## 5.12.6
- Email gửi đi (thông báo lỗi nhân viên, thông báo chi phí, đối chiếu 331 / 15611 / tạm ứng…) dùng phông Times New Roman: thay phông khai báo sẵn trong thư và bọc khung phông cho toàn bộ nội dung.

## 5.12.5
- File Excel xuất ra (báo cáo, biểu mẫu, đối chiếu 331 / 15611, IFRS, đính kèm email…) dùng phông Times New Roman, đồng bộ với văn bản Word / PDF. File nạp lại vào app / ERP (mẫu số dư đầu kỳ, danh mục, gán mã tài sản, GL Journal .xls) giữ nguyên.

## 5.12.4
- Thống nhất phông Times New Roman cho mọi văn bản: PDF (báo cáo rủi ro, biên bản đối chiếu 331 / 15611 / tạm ứng, thông báo chi phí…, kể cả chân trang) và Word (tờ trình, xác nhận số dư 331, báo cáo ĐTRNN – thay cả phông mặc định, phông giao diện và phông TCVN3 .VnTime còn sót trong mẫu); file đính kèm email cũng áp dụng. Phông ký hiệu (gạch đầu dòng, ô ☐) giữ nguyên.

## 5.12.3
- Rà soát file Word / PDF: biên bản đối chiếu tạm ứng ghi đúng tên công ty "VIETTEL TIMOR UNIPESSOAL, LDA (Telemor)" (trước bị cắt "UNI, LDA"); tờ trình Word: cột Ghi chú cùng phông Times New Roman với bảng; biên bản hàng hoá 15611 (tiếng Anh) chân trang "Page x / y" theo ngôn ngữ văn bản.

## 5.12.2
- Chuẩn hoá mọi file Excel xuất ra:
  - Biểu mẫu (biên bản đối chiếu tạm ứng, mẫu có dòng tên ở đầu) giữ đúng bố cục: tên biểu mẫu in đậm, nhãn / chữ ký in đậm, số tiền #,##0.00, độ rộng cột hợp lý (trước đây bị coi là bảng: dòng tên thành tiêu đề cột, chèn thêm 3 dòng tiêu đề).
  - Dữ liệu dạng bảng mảng không còn ra tiêu đề cột "0, 1, 2…".
  - File đối chiếu đi kèm file huỷ trích / trích trước và file Excel đính kèm email nay cũng được định dạng.
  - Chuẩn in: co vừa 1 trang theo chiều ngang, khổ ngang khi nhiều cột, lề hẹp.
  - Cột năm / kỳ / tháng không bị định dạng như số tiền (2024 thay vì 2,024.00); kỳ báo cáo đọc đúng từ tên file (01/2026 – 10/2026, Năm 2025); tên báo cáo cụ thể cho từng loại file.
  - File nhập ERP (GL Journal) và mẫu để nạp lại (số dư đầu kỳ, danh mục, gán mã tài sản) vẫn giữ nguyên dạng thô.

## 5.12.1
- Xuất file huỷ trích 335 (Phân tích chuyên sâu → Trích – huỷ trích 335 → chọn khoản "Chưa huỷ trích" → Xuất file huỷ trích): mỗi số chứng từ trích gốc = 1 phiếu (phần chung 1 dòng, diễn giải "VTL: Adjust" + diễn giải CT gốc; các dòng chi tiết bên dưới). Dòng giữ nguyên TK Nợ / Có, đối tượng Nợ / Có (trước đây ghi cùng 1 đối tượng cho cả Nợ và Có), khoản mục, Group cost, Services, Location; số tiền âm; diễn giải thêm "Adjust".
- Phiếu trích / huỷ trích: tạo phiếu huỷ trích theo cùng quy tắc (giữ Nợ / Có, số tiền âm, "Adjust") thay cho đảo Nợ ↔ Có.

## 5.12.0
- Trang mới "Phiếu trích / huỷ trích chi phí" (Sổ sách & phân tích): tạo phiếu trích hoặc huỷ trích theo nội dung & số tiền, xuất file nhập bút toán ERP (GL Journal, .xls 121 cột – phần chung chỉ ở dòng đầu, các dòng sau chỉ có cột chi tiết).
  - Tab 1 Chung: số CT, ngày hạch toán (kỳ tự tính), diễn giải, trạng thái + giá trị mặc định cho dòng (TK Nợ/Có, đối tượng, khoản mục, bộ phận, vị trí, hạn…).
  - Tab 2 Chi tiết: thêm / nhân bản / xoá dòng, dán nhiều dòng từ Excel (Diễn giải ⇥ Số tiền …, tự ghép phần đầu diễn giải phiếu), cột phụ ẩn/hiện, tổng tiền.
  - Nạp file ERP cũ thành phiếu; sao chép sang tháng sau (đổi ngày, kỳ, tháng trong diễn giải); tạo phiếu huỷ trích (đảo TK Nợ ↔ Có, đối tượng Nợ ↔ Có).
  - Lưu phiếu có xác nhận, cảnh báo thiếu thông tin trước khi xuất.

## 5.11.5
- Tạm ứng: "Biên bản đối chiếu" và "Gửi đối chiếu qua email" gom vào nút "⋯ Thao tác khác ▾"; giữ ngoài Xuất báo cáo Excel, Đã xác nhận, Có chênh lệch.

## 5.11.4
- Hàng hoá 15611 và Phải trả 331: hàng nút gọn còn các thao tác chính (Đã khớp, Chưa khớp, Excel / Xuất Word + Excel); các thao tác khác (Xem PDF, PDF, Gửi email đối chiếu, Giao việc, Người ký, Danh mục đối tác, Word / Excel đối chiếu) gom vào nút "⋯ Thao tác khác ▾".
- Menu: nhóm "Gần đây" còn 3 trang.

## 5.11.3
- Giao diện thống nhất trên mọi trang: tab chọn màn hình dạng "viên" (Danh mục, Nhân viên, Điều chỉnh dữ liệu, Đối chiếu hoá đơn, IFRS, Phân tích chuyên sâu…) dùng chung kiểu nền nhạt + gạch cam, không còn giống nút hành động.
- Số trong thẻ số liệu tự thu nhỏ theo bề rộng thẻ, không bị cắt (vd Thuế hoãn lại).
- Trang Dữ liệu: thẻ tháng gọn hơn (7 tháng/hàng); nút "Xoá tháng" chỉ hiện khi rê chuột vào thẻ tháng.
- Danh mục phòng ban: cột Mô tả không còn bị bóp 1 chữ/dòng.

## 5.11.2
- Trang Lỗi nhập liệu chỉ còn 1 ô tìm: tìm cả số chứng từ, diễn giải, đối tượng, nội dung lỗi, ghi chú, tên loại lỗi, người nhập, phòng ban; bỏ các ô "Tìm mục" phụ gắn vào danh sách Loại lỗi / Người nhập / Phòng ban.

## 5.11.1
- Tổng quan nhấn vào lỗi chưa xử lý: số chính = lỗi chưa xử lý (kèm "trên N cảnh báo · đã xử lý x%"), lỗi mức cao chưa xử lý; thẻ Sai sót nhân viên / dễ bị kiểm toán hiện số chưa xử lý; biểu đồ "Lỗi chưa xử lý theo loại" chỉ gồm loại còn lỗi. Bấm thẻ / cột → trang Lỗi nhập liệu, tab Chưa xử lý đúng nhóm / loại.

## 5.11.0
- Giao diện: tab chuyển màn hình (Kế hoạch, Phân tích TK, IFRS, trạng thái…) có kiểu riêng (nền nhạt, gạch dưới cam), không còn giống nút hành động; tên tab trang Kế hoạch gọn trên 1 hàng.
- Tiêu đề trang hiện đủ (tối đa 2 dòng); dòng giải thích hiện 2 dòng kèm "bấm để xem đủ"; tên thẻ số liệu không bị cắt.
- Số tiền luôn 2 chữ số lẻ, cột số thẳng hàng.
- Trang Lỗi nhập liệu gọn hơn (bảng lên cao ~135 px): bỏ banner "tháng chưa phân tích" lặp (đã có số trên nút Phân tích dữ liệu, giữ ở Tổng quan), mô tả nhóm lỗi 2 dòng, hàng thao tác hàng loạt ngắn gọn; ô tìm trong danh sách chọn ghi rõ "Tìm mục…".
- "Ngoài KH" (có thực hiện, không có kế hoạch) màu xám; màu đỏ chỉ dành cho Vượt KH.

## 5.10.7
- Menu: nhóm "Gần đây" không lặp lại trang đang mở (trước đây có 2 mục cùng sáng).

## 5.10.6
- Phải trả 331 (1,9 s → 0,11 s) và Tạm ứng (1,7 s → 0,05 s): lưu sẵn kết quả, tự tính trước ở chế độ nền theo kỳ mặc định; tính lại khi dữ liệu hoặc điều chỉnh thay đổi.

## 5.10.5
- Thuế hoãn lại (2,0 s → 0,07 s) và IFRS (2,4 s → 0,1 s): lưu sẵn kết quả, tự tính trước ở chế độ nền cho năm đang chọn; tính lại khi dữ liệu hoặc điều chỉnh thay đổi.

## 5.10.4
- Tuổi nợ (2,8 s → 0,34 s) và Chi phí trả trước 242 (2,2 s → 0,32 s): lưu sẵn kết quả, tự tính trước ở chế độ nền sau khi mở app; tính lại khi dữ liệu hoặc bất kỳ điều chỉnh nào thay đổi.

## 5.10.3
- Tồn kho (4 s → 0,45 s) và Dự báo dòng tiền (4,8 s → 0,13 s), trang Dữ liệu (3,9 s → 0,4 s): kết quả tính được lưu sẵn trong DB (giữ qua lần mở app sau), chỉ tính lại khi dữ liệu thay đổi; tự tính trước ở chế độ nền sau khi mở app. Nút tính lại ở trang Dự báo vẫn tính mới.

## 5.10.2
- Bảng nhập Kế hoạch ngân sách (tab Kế hoạch) và Kế hoạch đầu tư: sửa ô chỉ ghi nháp (tô vàng), thanh "… đã sửa – chưa lưu" với Lưu (xác nhận 1 lần cho cả đợt) / Huỷ; không còn hỏi / ghi từng ô.

## 5.10.1
- Menu: ghim trang hay dùng (rê chuột vào mục menu → ☆), nhóm "★ Đã ghim" và "Gần đây" (5 trang mở gần nhất) ở đầu menu.

## 5.10.0
- Bộ lọc mọi trang: giá trị lọc đã lưu không còn trong danh sách lựa chọn (ô chọn hiện "Tất cả" nhưng vẫn lọc) được tự bỏ khi mở trang; nút "↺ Bỏ lọc" chung trên thanh tiêu đề, chỉ hiện khi trang đang lọc khác mặc định (giữ nguyên kỳ / ngày).

## 5.9.9
- Tăng tốc nhiều trang (chỉ mục phủ TK nợ / TK có / ngày / số tiền + thống kê chỉ mục, tạo tự động 1 lần khi mở app): Đầu tư 3,1 → 0,3 s; Nhận hàng 3,3 → 0,9 s; Dòng tiền theo đối tượng 1,2 → 0,6 s; Thuế hoãn lại 3,0 → 2,0 s; 331, tạm ứng, IFRS, phân tích TK theo kỳ nhanh hơn 20–40%.

## 5.9.8
- Trang Báo cáo # Lịch sử phiên bản thông báo mở nhanh hơn (≈27 s → 5 s với 1,3 triệu bút toán): danh sách lỗi cần khắc phục chọn trước trên bảng lỗi rồi mới nối bút toán. Thuế hoãn lại, IFRS: lấy danh sách năm từ bảng tháng thay vì quét toàn bộ bút toán.

## 5.9.7
- Sao kê ngân hàng nhanh hơn: tab Ghép ngân hàng ERP 15 s → 0,1 s (truy vấn dùng chỉ mục TK thay vì quét toàn bộ bút toán); tab Đối chiếu 112 khoảng 7 s → 0,7 s (kết quả gửi về giao diện từ 14,7 MB còn 0,2 MB – mỗi giao dịch không còn mang kèm cả sao kê của tài khoản). Kết quả đối chiếu không đổi.

## 5.9.6
- Thông báo chi phí (PDF / email): làm tròn USD ở từng khoản mục trước khi cộng nhóm và tổng cộng; chênh lệch, còn lại, KPI, nhận xét tính từ số đã làm tròn → cộng tay khớp từng đồng (trước đây lệch 1 do làm tròn).

## 5.9.5
- Quỹ khen thưởng – phúc lợi: bấm vào bất kỳ ô số / năm nào ở tab Tổng hợp (theo năm quỹ, chi năm nào từ quỹ năm nào, theo năm chứng từ, số dư đầu kỳ) → mở tab Chứng từ lọc sẵn đúng các chứng từ tạo nên số đó, có nhãn "Từ tổng hợp: …".

## 5.9.4
- Quỹ khen thưởng – phúc lợi: sửa lỗi tab Chứng từ không hiện gì dù bộ lọc ghi "Tất cả" (bộ lọc còn giữ năm không còn trong danh sách); thêm nút "Bỏ lọc".

## 5.9.3
- Toàn bộ app: mọi thao tác ghi dữ liệu (lưu, xoá, đổi trạng thái, ghép, nhập…) đều phải xác nhận trước khi ghi; thao tác đã có hộp xác nhận riêng thì không hỏi lại; Huỷ → không ghi, trang vẽ lại về số cũ.

## 5.9.2
- Quỹ khen thưởng – phúc lợi: sửa loại / năm quỹ / số KT (từng dòng hoặc hàng loạt) chỉ ghi nháp, dòng tô vàng; bấm "Lưu thay đổi" → xác nhận danh sách thay đổi rồi mới ghi. Dòng vừa lưu vẫn hiện (nền xanh) dù không còn khớp bộ lọc, không tự nhảy. Về tự động, đổi TK quỹ, lưu số dư đầu kỳ đều hỏi xác nhận.

## 5.9.1
- Quỹ khen thưởng – phúc lợi: thêm cột Số dư đầu kỳ / Số dư cuối kỳ từng năm quỹ. Số dư đầu kỳ TK 353 = bút toán đối ứng TK OB (tách KT/PL như trích chung) + số nhập tay (KT, PL, chưa tách); bút toán OB không còn tính là tăng quỹ.

## 5.9.0
- Trang mới "Quỹ khen thưởng – phúc lợi (353)": gom bút toán TK 353 theo số chứng từ; tự phân loại Khen thưởng / Phúc lợi theo diễn giải, gán năm quỹ (năm ghi trong diễn giải, không có thì năm chứng từ); chứng từ trích lập chung nhập số khen thưởng để tách; sửa từng dòng hoặc hàng loạt, giữ khi nạp lại dữ liệu. Tổng hợp theo năm quỹ (tăng / chi / còn, luỹ kế), bảng chi năm nào lấy từ quỹ năm nào, theo năm chứng từ; xuất Excel.

## 5.8.9
- Gửi email: tự gửi lại tối đa 3 lần (kết nối mới) khi máy chủ mail ngắt kết nối (ECONNRESET, timeout); thông báo lỗi kèm gợi ý kiểm tra cấu hình SMTP.

## 5.8.8
- Sửa lỗi email gửi đi không có tiêu đề và nội dung (lỗi từ 4.97.2, ảnh hưởng mọi chức năng gửi mail): chú thích trong mailer.js nuốt mất subject/html.

## 5.8.7
- Thông báo chi phí bản English: dòng nhóm cũng lấy tên English từ Danh mục khoản mục chi phí (mã nhóm = E17.1. + STT trong cây, vd 4.6 → E17.1.4.6).

## 5.8.6
- Thông báo chi phí bản English: tên khoản mục lấy cột English của Danh mục khoản mục chi phí (cost_cat.name), thiếu mới dùng tên trong kế hoạch / cây ngân sách.

## 5.8.5
- Thông báo chi phí: chọn ngôn ngữ Tiếng Việt / English cho cả PDF và email; email trình bày chuyên nghiệp (số liệu chính, cảnh báo, khoản mục vượt lớn nhất, đề nghị, chữ ký); CC chung và CC riêng từng bộ phận chọn nhiều người từ Danh mục nhân viên.

## 5.8.4
- PDF thông báo chi phí trình bày theo văn bản hành chính: tiêu ngữ, số văn bản, mục I–V (Tổng quan, Đánh giá, Khoản mục vượt, Chi tiết theo nhóm, Đề nghị), chữ ký; bảng lặp tiêu đề cột khi sang trang, có hàng chỉ số cột, khổ dọc A4.

## 5.8.3
- Nhập kế hoạch ngân sách tự nạp cây khoản mục nếu file có sheet DM_CP_PB; tab Thông báo có cảnh báo + nút nạp cây; chưa có cây thì PDF không gom hết vào "Khác".

## 5.8.2
- Thông báo chi phí (PDF/email): làm tròn số nguyên; bảng khoản mục vượt kế hoạch cũng nhóm theo cây chi phí.

## 5.8.1
- Mẫu tờ trình song ngữ (Word) theo biểu mẫu chuẩn: điền sẵn bảng ngân sách từ khoản mục đã chọn; mẫu trống gửi các đơn vị.

## 5.8.0
- **Cây ngân sách** theo sheet DM_CP_PB (STT phân cấp · Funding Type · Group Cost · Erp Code · tên EN/VN · phòng ban): nút "Nạp cây ngân sách (DM_CP_PB)".
- Thông báo trưởng bộ phận (PDF): bảng chi tiết theo **nhóm quản trị** (cây ngân sách) có cộng từng nhóm, **bỏ các khoản mục / nhóm bằng 0**; khoản mục ngoài cây vào nhóm "Khác".
- Tab mới **Ngân sách còn lại – tờ trình** (mẫu MAU1): chọn phòng ban → chỉ hiện khoản mục của phòng ban đó (nhóm theo cây, bỏ dòng 0) với KH năm, đã sử dụng (luỹ kế T1 → tháng chọn), còn lại; tích 1 hoặc nhiều khoản mục + nhập số đề xuất → bảng tờ trình: 1 Ngân sách đầu năm (1.1, 1.2… từng khoản mục khi chọn nhiều), 2 Đã sử dụng, 3 Đề xuất tờ trình này, 4 Còn lại sau đề xuất (đỏ khi vượt); thẻ còn lại trước / sau đề xuất; tiếng Việt / English; sao chép dán vào Word / Excel, xuất Excel.

## 5.7.1
- Sửa lỗi mất điều chỉnh khi chuyển sang bản mới: CSDL dùng chế độ WAL nên các thay đổi gần nhất nằm ở file phụ `accsoft.db-wal` – nếu chỉ sao chép `accsoft.db` sang thư mục bản mới thì mất các thay đổi đó. Nay ứng dụng ghi hẳn vào `accsoft.db` (checkpoint) ngay sau mỗi lần sửa (~1,5 giây) và khi thoát.

## 5.7.0
- Kế hoạch – thực hiện & chi phí phòng ban: tab **Thông báo trưởng bộ phận**.
  - Ghép trưởng bộ phận cho từng phòng ban danh mục bằng mã nhân viên (gõ mã / tên, lấy email từ Danh mục nhân viên); CC riêng từng bộ phận + CC chung.
  - Bảng theo kỳ đang chọn: KH kỳ, TH kỳ, % TH/KH, vượt / trong KH, còn lại năm cho các tháng còn lại (KH năm − TH), lần gửi gần nhất.
  - **Xem PDF** trước khi gửi: thông báo gồm KH – TH kỳ, vượt hay không, **cảnh báo** (vượt kỳ, vượt năm, tốc độ chi nhanh hơn tiến độ thời gian, khoản mục ngoài KH), bảng khoản mục vượt, chi tiết theo khoản mục, số còn được sử dụng (bình quân / tháng).
  - Gửi email hàng loạt cho các bộ phận đã chọn (tiêu đề, lời mở đầu sửa được; {period}, {dept}), kèm PDF; nội dung email tóm tắt KH – TH, cảnh báo, khoản mục vượt. Không gồm thuế TNDN.

## 5.6.6 – rà soát toàn bộ
- Kiểm thử tự động mở 38 trang và các tab: không có lỗi hiển thị; kiểm tra khớp toàn bộ lệnh giao diện ↔ xử lý (READ/WRITE, preload, kênh IPC); chạy các báo cáo chính trên ~1,3 triệu dòng – không lỗi, báo cáo IFRS chậm nhất ~4 giây.
- Trang Dữ liệu: danh sách sao lưu không làm lỗi trang nếu không đọc được thư mục sao lưu.

## 5.6.5
- **Giữ nguyên mọi điều chỉnh của người dùng khi nạp lại dữ liệu**: bổ sung chữ ký nội dung bút toán + tự gắn lại sau mỗi lần nạp cho các bảng còn khoá theo id: đối chiếu sổ (lg_line), bút toán ghi sai / miễn quá hạn 1388, lỗi thêm tay, đánh dấu rà soát vị trí – xe – phòng ban, xác nhận dòng tiền, kỳ thuế, kết quả phân tích tự động. Trigger tự điền chữ ký ngay khi ghi nên nạp lại trong cùng phiên cũng không mất.
- Đã có sẵn (theo chữ ký nội dung, không phụ thuộc id): điều chỉnh phòng ban / vị trí / xe / hợp đồng… (field_adj), điều chỉnh dòng tiền (cf_adj), điều chỉnh nội bộ (ig_adj), trạng thái lỗi, đánh dấu sao kê; kế hoạch, danh mục, quy tắc khoản mục, cài đặt lưu riêng.

## 5.6.4
- Sửa lỗi "Provided value cannot be bound to SQLite parameter 6" khi **Chuyển phòng ban** bút toán từ cửa sổ thực hiện (KH – TH): gửi đủ thông tin bút toán (số chứng từ, ngày, số tiền, phòng ban gốc) để ghi điều chỉnh và gắn lại được sau khi nạp lại dữ liệu; ghi điều chỉnh không còn lỗi khi thiếu số chứng từ / ngày.

## 5.6.3
- Cửa sổ bút toán thực hiện (KH – TH): đổi nhãn "Gán phòng ban" thành **"Chuyển sang phòng ban" / nút "Chuyển phòng ban"** cho rõ nghĩa; câu hỏi xác nhận ghi cả mã và tên phòng ban đích.

## 5.6.2
- Kế hoạch – thực hiện (tab So sánh và Dashboard): **bấm số KH** → mở các dòng kế hoạch của khoản mục × phòng ban, đổi phòng ban từng dòng (lưu ngay); **bấm số TH** → mở bút toán thực hiện, tích chọn và **Gán phòng ban** đúng (ghi điều chỉnh, hoàn tác ở Điều chỉnh dữ liệu). Đóng cửa sổ là bảng tự tính lại.
- **Thuế TNDN** (khoản mục E17.1.11.4.3 / TK 821) không giao cho phòng ban: loại khỏi so sánh kế hoạch – thực hiện và Dashboard (cả kế hoạch lẫn thực hiện); xem ở Kết quả hoạt động (LNTT → thuế TNDN → LNST).

## 5.6.1
- Kế hoạch – thực hiện & chi phí phòng ban: **đồng bộ kỳ** giữa các tab – năm / từ tháng / đến tháng chọn ở Dashboard, So sánh, Kế hoạch dùng luôn cho tab Chi phí theo phòng ban và ngược lại (kỳ chọn ở tab phòng ban vượt sang năm khác thì cắt về tháng 12 của năm bắt đầu).

## 5.6.0
- Gộp **Chi phí theo phòng ban** vào trang **Kế hoạch – thực hiện & chi phí phòng ban** (menu chỉ còn 1 mục): các tab Dashboard · So sánh kế hoạch – thực hiện · **Chi phí theo phòng ban (thực hiện)** · Kế hoạch. Tab chi phí phòng ban giữ đủ chức năng (lọc, nhấn đúp xem / điều chỉnh bút toán, Gán lại sai phòng ban, chuyển theo quy tắc khoản mục, báo cáo theo mẫu, xuất Excel). Tìm nhanh (Ctrl+P) "chi phí theo phòng ban" mở thẳng tab này.

## 5.5.2
- Kế hoạch – thực hiện › tab So sánh (xem *chi tiết theo phòng ban* hoặc *một phòng ban*): nút **⇄ PB** ở dòng có kế hoạch – chọn phòng ban đích để chuyển kế hoạch của khoản mục đó sang phòng ban khác ngay trên bảng (hỏi lại kèm KH năm).

## 5.5.1
- Kế hoạch chi phí › tab Kế hoạch: **đổi phòng ban hàng loạt** – lọc theo phòng ban (hoặc "⚠ Chưa khớp danh mục"), tích chọn dòng (ô đầu bảng chọn mọi dòng đang lọc), chọn phòng ban đích → **Đổi phòng ban** (hỏi lại kèm tổng KH). Vẫn sửa được phòng ban từng dòng ở cột Phòng ban.

## 5.5.0
- Kế hoạch – thực hiện chi phí: tab **Dashboard** (tab đầu) theo giai đoạn chọn (tháng, Q1–Q4, luỹ kế đến nay, cả năm):
  - Thẻ: KH kỳ, TH kỳ (% KH), chênh lệch, KH năm (% đã thực hiện), số phòng ban / khoản mục vượt KH.
  - Biểu đồ KH – TH từng tháng kèm đường luỹ kế; biểu đồ KH – TH theo phòng ban (đỏ = vượt).
  - Bảng **đánh giá từng phòng ban**: KH, TH, chênh lệch, thanh % TH/KH, % năm, xếp loại (Vượt KH > 100% · Sát KH 90–100% · Trong KH 50–90% · Thực hiện thấp < 50%), số khoản mục vượt.
  - Top 15 khoản mục vượt KH và Top 15 khoản mục chưa thực hiện / thấp; nhấn đúp mở bảng so sánh chi tiết của phòng ban.

## 5.4.3
- Kế hoạch – thực hiện chi phí: ô **Chi tiết** chọn *Chỉ tổng kỳ / Theo tháng / Theo quý* (cột KH – TH từng tháng hoặc từng quý trong kỳ); nút nhanh **Luỹ kế đến nay** (tháng 1 → tháng có dữ liệu mới nhất), **Q1–Q4**, **Cả năm**. Xuất Excel theo đúng cột đang xem.

## 5.4.2
- Chi phí theo phòng ban: chỉ hiển thị **phòng ban danh mục** (phòng ban quản trị) – các tên phòng ban gốc (Department Sub) đã ánh xạ được gộp vào phòng ban danh mục, bỏ cột "Phòng ban danh mục" gây nhầm; phòng ban gốc chưa ánh xạ hiện riêng "(chưa ánh xạ)". Nhấn đúp vẫn ra đủ bút toán của mọi phòng ban gốc gộp vào.
- Dòng có khoản mục đã gán **phòng ban cố định** (quy tắc khoản mục) nhưng hạch toán sai phòng ban: nhãn đỏ "⚠ N bút toán sai PB" (rê chuột xem khoản mục → phòng ban đúng) và nút **Gán lại** – chuyển ngay về phòng ban đúng (ghi điều chỉnh, hoàn tác được ở Điều chỉnh dữ liệu).

## 5.4.1
- Kết quả hoạt động: phần **tổng hợp trên cùng** – Tổng doanh thu, Tổng chi phí (không gồm thuế TNDN), LNTT, Thuế TNDN, LNST (theo từng kỳ, tổng, so sánh, xuất Excel). Thuế TNDN = TK 821 hoặc khoản mục E17.1.11.4.3, tách khỏi chi phí thành phần riêng.
- Tích **Hiện TK**: hiện mã tài khoản hạch toán (chỉ mã) dưới mỗi khoản mục kèm số tiền từng kỳ; xuất Excel kèm các dòng TK.

## 5.4.0
- Trang mới **Kết quả hoạt động (doanh thu – chi phí)** theo mẫu Operation_Result: doanh thu theo **Sales Region** (thiếu thì Type of revenue), chi phí theo **Type of cost**, nhóm Level 1 → Level 2 → khoản mục theo danh mục (nạp từ sheet **DM** của file mẫu: TYPE, CATEGORY, CATEGORY_VN, Level 1, Level 2).
  - Xem theo **tháng / quý / năm** trong khoảng chọn; **so sánh 2 kỳ** bất kỳ (A − B, %); dòng Tổng doanh thu, Tổng chi phí, Lợi nhuận trước thuế; tên tiếng Việt / English; gom / mở nhóm.
  - Mã chưa có trong danh mục gom riêng cuối mỗi phần để bổ sung; nhấn đúp khoản mục mở bút toán; xuất Excel đúng bố cục đang xem.
- Ô chọn tháng / quý / năm không còn thêm ô "Gõ để tìm…" (đỡ rối bộ lọc mọi trang).

## 5.3.0
- Nạp dữ liệu: thêm 2 trường **Bank Account** (ngân hàng phía Nợ) và **Bank Account Credit** (ngân hàng phía Có) – có ở nạp mới và **nạp bổ sung trường** cho dữ liệu đã nạp (không cần nạp lại).
- Sao kê ngân hàng: tab **Ghép ngân hàng ERP** – danh mục ngân hàng trên ERP (số dòng / số tiền thu – chi, gần nhất), chọn tài khoản sao kê tương ứng. Sau khi ghép, đối chiếu 112 chỉ khớp sao kê với bút toán đúng ngân hàng (thu: Nợ 112 + Bank Account; chi: Có 112 + Bank Account Credit) và có bảng số dư sổ ↔ sao kê **theo từng tài khoản**.
- Phân tích doanh thu (Doanh thu – chi phí theo khoản mục, biến động) dùng **Sales Region** làm khoản mục doanh thu (thiếu thì dùng Type of revenue). Bảng tổng hợp được dựng lại một lần khi mở bản mới, và sau khi nạp bổ sung Sales Region.

## 5.2.0
- **Thuyết minh bên liên quan (IAS 24)** – Phân tích chuyên sâu › Giao dịch nội bộ › tab đầu tiên (tìm nhanh Ctrl+P "thuyết minh bên liên quan"):
  - Giao dịch trong năm so với năm trước theo từng bên liên quan (nhóm mẹ – con / cùng tập đoàn): bán hàng – doanh thu, mua dịch vụ – chi phí, mua hàng hoá – tài sản.
  - Số dư phải thu / phải trả 31/12 năm nay và năm trước.
  - **Thu hộ – chi hộ** của công ty thu hộ (mặc định TFU – Telemor Fintech, TK 1388, 3388) tách riêng, không trình bày là công nợ bên liên quan.
  - Danh sách doanh thu ghi cho đơn vị thu hộ, tự đánh dấu dòng nghi là doanh thu khách hàng do Fintech thu hộ (từ khoá diễn giải); chọn → **Loại khỏi nội bộ** để bỏ khỏi thuyết minh (cả giao dịch và số dư).
  - Cài đặt công ty / TK thu hộ, từ khoá; xuất Excel 5 sheet (Giao dịch, Số dư, Thu hộ chi hộ, Doanh thu đơn vị thu hộ, Đã loại trừ).

## 5.1.6 – UI/UX (tiếp)
- Thông báo "N tháng chưa phân tích" gọn còn 1 dòng (rê chuột xem đủ danh sách tháng) với nút Phân tích ngay.
- Tổng quan: bỏ thẻ "Dòng có cảnh báo" trùng số liệu với khung tổng.
- Lỗi nhập liệu: chỉ để sẵn 5 bộ lọc hay dùng (tháng, mức độ, loại lỗi, người nhập, tìm); bộ phận, tài khoản, khoản mục, số tiền vào **＋ Thêm bộ lọc** (có số bộ lọc phụ đang dùng, tự mở khi có).
- Phân tích TK theo kỳ: thẻ số liệu thu gọn 1 hàng, bảng chính lên cao hơn.
- Mỗi khu vực chỉ 1 nút chính (cam đặc): các nút phụ (Xuất dữ liệu đang xem, Xuất sao kê English, Chuyển kỳ ≈ 0…) đổi kiểu viền; hàng có từ 3 nút chính trở lên tự giữ nút đầu là nút chính.

## 5.1.5 – rà soát UI/UX
- Tiêu đề / mô tả trang luôn 1 dòng (cắt "…", rê chuột xem đủ) – không còn đè lên nội dung; tên menu dài cắt gọn.
- Phân tích TK theo kỳ: tách **cài đặt** (nộp trễ, TK theo kỳ hạch toán, số tháng trễ, các TK thuộc nhóm) khỏi bộ lọc vào nút **⚙ Cài đặt nhóm** – thanh lọc gọn, nút hành động không bị đẩy xuống dòng; nhãn cài đặt ghi rõ ý nghĩa.

## 5.1.4
- Sửa Phân tích TK theo kỳ › Chi tiết: ô "Tìm trong bảng" chung chỉ ẩn dòng trên màn hình nên tổng Nợ / Có / ± vẫn tính trên mọi dòng (vd tìm ra 2 dòng nhưng tổng là 4,200 dòng). Thay bằng ô tìm riêng của bảng: lọc thật danh sách – tổng tiền, dòng tổng cộng, chọn tất cả và xuất dữ liệu đang xem đều theo kết quả tìm; tìm được cả theo số tiền.

## 5.1.3
- Phân tích TK theo kỳ › Chi tiết: cột **Diễn giải sai kỳ** – báo khi tháng ghi trong diễn giải khác kỳ đang gán ("Diễn giải ghi kỳ 2026_08 – kỳ đúng 2026_10"). Lọc **Chỉ diễn giải sai kỳ**; cả "Xuất dữ liệu đang xem" và "Xuất Excel (toàn bộ)" có thêm cột Diễn giải sai kỳ và Kỳ trong diễn giải để gửi điều chỉnh.

## 5.1.2
- Phân tích TK theo kỳ (Thuế): thêm **333522** (Withholding Tax Domestic) và **33342** (thuế lợi tức) vào "TK theo kỳ hạch toán" – kỳ = tháng hạch toán, nộp tiền = tháng nộp − số tháng trễ (mặc định 1). Tự thêm một lần vào cài đặt hiện có.

## 5.1.1
- Phân tích TK theo kỳ (Thuế): **333524 – thuế TNCN** chuyển sang **theo kỳ hạch toán** (như thuế nhà thầu 33381): bút toán khấu trừ hạch toán tháng 10 ghi "… in August 2026" nay vào kỳ 2026_10, không còn kéo về 2026_08; dòng nộp tiền = tháng nộp − 1. Tự thêm 333524 vào ô "TK theo kỳ hạch toán" (một lần); kỳ đã đổi tay giữ nguyên.

## 5.1.0
- **Phân tích TK theo kỳ** (trước là Phân tích tài khoản thuế) áp dụng cho mọi nhóm tài khoản: chọn **nhóm phân tích** ở đầu trang – có sẵn Thuế (333), Chi phí trích trước (335), Phải trả khác (3388), Phải thu khác (1388); "＋ Nhóm tài khoản mới…" để tạo nhóm bất kỳ (tên + đầu số TK), đổi tên / xoá nhóm.
- Mỗi nhóm có cài đặt riêng (TK, số tháng trễ, TK theo kỳ hạch toán) và dùng toàn bộ phương pháp của phân tích thuế: kỳ từ diễn giải / ngày, khớp Có − Nợ = 0 theo kỳ, gom theo kỳ, chọn cả kỳ, lọc nhiều trạng thái, đổi kỳ theo lô (Lưu), phân tích tự động khi bấm, cảnh báo khớp sai, kiểm tra số dư cuối kỳ, lọc / chuyển kỳ chênh ≈ 0, tổng tiền dòng chọn, xuất dữ liệu đang xem. Nhãn đổi sang Phát sinh Nợ / Có, Kỳ… với nhóm không phải thuế.

## 5.0.9
- Phân tích tài khoản thuế › Chi tiết (Gom theo kỳ): ô tích ở **dòng kỳ** chọn cả kỳ (mọi dòng, kể cả khi chưa xổ) – dùng ngay với ✔ Chính xác / ? Nghi ngờ / Đổi kỳ kê khai, thanh tổng tiền cộng theo. Ô "chọn tất cả" ở đầu bảng chọn mọi dòng của mọi kỳ đang hiển thị.

## 5.0.8
- Phân tích tài khoản thuế › Tổng hợp theo năm: lọc **Chỉ năm chênh ≈ 0** (dùng chung ngưỡng) và nút chuyển sang Chính xác. Nút chuyển các kỳ trong các năm đó có |chênh| ≤ ngưỡng; kỳ còn chênh riêng (bù trừ trong năm) không chuyển và được báo số lượng để xem lại.

## 5.0.7
- Phân tích tài khoản thuế › Chi tiết: thêm lọc **Chỉ kỳ chênh ≈ 0** (ngưỡng, mặc định 0.49, tính trên chênh lệch cả kỳ) và nút **✔ Chuyển các kỳ chênh ≈ 0 sang Chính xác** cho các kỳ đang hiển thị – giống tab Tổng hợp theo kỳ; dùng chung ngưỡng giữa hai tab.

## 5.0.6
- Phân tích tài khoản thuế › Tổng hợp theo kỳ kê khai: lọc **Chỉ kỳ chênh ≈ 0** với ngưỡng nhập được (mặc định 0.49 – làm tròn bằng 0). Nút **✔ Chuyển các kỳ chênh ≈ 0 sang Chính xác**: mọi dòng của các kỳ đang hiển thị trong ngưỡng đặt trạng thái Chính xác và xác nhận kỳ (hỏi lại, báo tổng chênh lệch bỏ qua).

## 5.0.5
- Phân tích tài khoản thuế › Chi tiết: **Gom theo kỳ** (mặc định bật) – mỗi TK × kỳ kê khai là 1 dòng gồm số dòng, đếm theo trạng thái, Nợ, Có, ±, khớp / chênh lệch cả kỳ; bấm dòng kỳ để xổ / gom chi tiết, nút Mở tất cả / Gom tất cả, giữ vị trí cuộn. Bỏ tích để xem danh sách phẳng như cũ.
- Sửa: dòng chưa chạy phân tích tự động hiện nhầm nhãn "Chính xác (tự động)" ở ô trạng thái – nay hiện "Chưa phân tích".

## 5.0.4
- Phân tích tài khoản thuế: ô **TK theo kỳ hạch toán** (mặc định 33381 – thuế nhà thầu / WHT nước ngoài) và số tháng **trễ** riêng (mặc định 1). Với các TK này kỳ kê khai = tháng hạch toán, bỏ qua tháng ghi trong diễn giải; dòng nộp tiền = tháng nộp − số tháng trễ. Kỳ đã đổi tay giữ nguyên.

## 5.0.3
- Sửa lỗi Phân tích tài khoản thuế › Chi tiết: lọc trạng thái (vd chỉ "Chính xác") vẫn hiện các dòng vừa đổi kỳ ("Đã đổi kỳ – chờ xác nhận"). Dòng vừa đổi kỳ nay chỉ được giữ khi kỳ mới nằm ngoài bộ lọc TK / kỳ; bộ lọc trạng thái, lý do và ô tìm luôn áp dụng.

## 5.0.2
- Phân tích tài khoản thuế › Chi tiết: sửa kỳ ở từng dòng **không tự lưu nữa** – ô kỳ đã sửa tô vàng, thanh "✎ N dòng đã sửa kỳ – chưa lưu" (ghim trên bảng) với nút **Lưu** / **Huỷ thay đổi**; bảng chỉ cập nhật khi bấm Lưu. Sau khi lưu (và khi đổi trạng thái) giữ nguyên vị trí cuộn để không phải tìm lại chỗ đang làm.

## 5.0.1
- Phân tích tài khoản thuế › Chi tiết: tích chọn dòng → thanh trên hiện ngay tổng Nợ, Có và **Tổng (±)** của các dòng đã chọn (báo ✓ = 0 khi làm tròn bằng 0).

## 5.0.0
- Phân tích tài khoản thuế › Chi tiết: nút **Xuất dữ liệu đang xem** – chỉ xuất các dòng đang hiển thị theo bộ lọc hiện tại (trạng thái, TK thuế, kỳ, ô tìm…), gồm dòng cộng từng kỳ, tổng cộng, và sheet ghi lại bộ lọc đã dùng. Nút cũ đổi tên "Xuất Excel (toàn bộ)".

## 4.99.99
- Phân tích tài khoản thuế › Chi tiết: dòng **vừa đổi kỳ không còn "biến mất"**. Trước đây dòng chuyển sang kỳ mới nên bị bộ lọc kỳ / trạng thái ẩn đi và nhảy chỗ do sắp xếp theo kỳ. Nay dòng vừa đổi được giữ lại trên bảng (nền xanh), có thông báo kỳ mới kèm liên kết "sang kỳ …" để mở kỳ đó, báo cả dòng có kỳ mới nằm ngoài khoảng ngày lọc; nút "Ẩn các dòng này" để bỏ.

## 4.99.98
- Phân tích tài khoản thuế: cảnh báo **kỳ đã chọn khớp nhưng còn chênh lệch** – kỳ đã xác nhận khớp, hoặc mọi dòng đã đánh dấu Chính xác, mà Có − Nợ (kê khai − nộp) làm tròn số nguyên ≠ 0. Bảng cảnh báo ở đầu trang (bấm để mở chi tiết kỳ) và nhãn "⚠ Khớp sai" ở Tổng hợp theo kỳ kê khai.

## 4.99.97
- Phân tích tài khoản thuế: **phân tích tự động chỉ chạy khi bấm "Chạy phân tích tự động"**; kết quả được lưu và dùng lại, không tự chạy lại khi mở trang, đổi kỳ, đổi trạng thái hay nạp lại dữ liệu (gắn lại theo chữ ký bút toán). Dòng chưa từng phân tích hiện "Chưa phân tích"; thanh lọc báo thời điểm phân tích lần cuối và số dòng chưa phân tích.
- Kiểm tra số dư cuối kỳ: so với **phần còn phải nộp** của kỳ cuối (kê khai − đã nộp của kỳ đó); bảng thêm cột Kê khai kỳ cuối.

## 4.99.96
- Phân tích tài khoản thuế: dòng **đã đổi kỳ tay** không còn bị phân tích tự động chuyển sang "Chính xác". Trạng thái mới **Đã đổi kỳ – chờ xác nhận** (có trong bộ lọc trạng thái, nằm trong "Trừ Chính xác"); chỉ thành Chính xác khi bấm ✔ Chính xác hoặc xác nhận kỳ mới.

## 4.99.95
- Phân tích tài khoản thuế: bảng **Kiểm tra số dư cuối kỳ** – số dư cuối TK thuế (Có − Nợ, mọi phát sinh đến ngày cuối kỳ lọc) phải bằng số phải nộp (kê khai Có) của kỳ cuối cùng; khác ⇒ Sai, kèm danh sách kỳ trước còn chênh lệch (bấm để mở chi tiết kỳ đó).

## 4.99.94
- Sao kê ngân hàng: nút **Xuất sao kê (English)** – chỉ xuất sao kê, tiếng Anh, không kèm đối chiếu: Summary, All Transactions, mỗi tài khoản 1 sheet (tiêu đề tài khoản, kỳ, Opening / Closing Balance). Nút cũ đổi tên "Xuất kèm đối chiếu".

## 4.99.93
- Phân tích tài khoản thuế › Chi tiết: lọc **nhiều trạng thái** cùng lúc (tích Chưa phân tích / Chính xác / Nghi ngờ / Kỳ lệch); nút **Trừ "Chính xác"** chọn nhanh mọi trạng thái còn lại.
- Hiện **Tổng số tiền (±)** (Nợ − Có) của các dòng đang lọc ở thanh trên và dòng tổng cuối bảng (ghim đáy).

## 4.99.92
- Sao kê ngân hàng: tab **Đối chiếu hạch toán 112**. Khớp tự động thu ↔ Nợ 112, chi ↔ Có 112 theo số tiền (Source Amount), ngày lệch ≤ ngưỡng (mặc định 5 ngày); nếu không có dòng lẻ thì khớp tổng các dòng cùng số CT.
- Số dư đầu kỳ từ phần mềm tài chính: số dư cuối tháng trước của TK kế toán (fin_close) so với số dư đầu sao kê; so phát sinh thu/chi và số dư cuối.
- Danh sách sao kê chưa khớp (đánh dấu tay kèm số CT / ghi chú, giữ khi nạp lại), hạch toán 112 chưa có trên sao kê, dòng sau ngày dữ liệu hạch toán.
- Excel sao kê điền sẵn Số CT, ngày HT, TK đối ứng, tình trạng đối chiếu; thêm sheet Doi chieu so du, SK chua khop, HT chua co tren SK.
- Sửa: bảng ở tab "Bút toán trích / huỷ" (335) không hiển thị.

## 4.99.91
- Mới: **Quản lý sao kê ngân hàng** (Danh mục & dữ liệu). Nạp nhiều file sao kê thô cùng lúc, tự nhận mẫu: BNCTL (CSV), BNU (CMOV CSV), Mandiri (Rekening Koran XLS), Mosan (Balance Report XLSX). Tài khoản tự tạo theo số TK trong file.
- Nạp hàng ngày không trùng: dòng cũ của tài khoản trong khoảng ngày của file mới được thay thế.
- Xem theo tháng, chọn ngân hàng; tổng hợp số dư đầu / thu / chi / cuối từng tài khoản, kiểm tra số dư chạy từng dòng và thiếu dữ liệu giữa các lần nạp; đặt tên gọi, TK kế toán.
- Xuất Excel tháng: Tổng hợp, Chi tiết gộp, mỗi tài khoản 1 sheet; có cột trống Số CT hạch toán / TK đối ứng / Đã đối chiếu / Ghi chú cho nhân viên đối chiếu.

## 4.99.90
- Phân tích 335: thêm tab "Bút toán trích / huỷ" — tổng hợp theo khoản mục, khoản mục × đối tượng; danh sách bút toán trích chưa huỷ / đã huỷ / huỷ một phần (huỷ phân bổ FIFO trong cùng đối tượng × khoản mục × kỳ DV); danh sách bút toán huỷ trích. Lọc theo khoản mục, đối tượng.
- Excel 335 thêm 4 sheet: KM x doi tuong, BT da huy, BT chua huy, BT huy trich.

## 4.99.89
- Phân tích tài khoản thuế: kỳ kê khai mặc định ưu tiên tháng ghi trong diễn giải ("Payable In September 2026", "tax in February 2026", "for month Dec-2017", "tháng 9/2026", "T03/2026"…); chỉ khi diễn giải không ghi tháng mới dùng ngày chứng từ / quy tắc nộp trễ. Sửa trường hợp tiền nộp tháng 10 cho kỳ tháng 9 bị xếp sai kỳ khi đặt "Nộp trễ" khác 1.

## 4.99.88
- Phân tích tài khoản thuế – tab Chi tiết: thêm cột "Số tiền (±)" (Nợ dương, Có âm); dòng xếp theo TK thuế → kỳ kê khai → ngày; cuối mỗi kỳ có dòng "Cộng kỳ" = tổng ± các dòng đang hiện, kèm chênh lệch cả kỳ khi đang lọc; kỳ khớp nền xanh "✓ khớp", kỳ lệch nền đỏ "⚠ chênh lệch". Xuất Excel có cột ±.

## 4.99.87
- Sửa ô nhập ngày / tháng trên toàn ứng dụng: trước đây mới gõ 1 chữ số của năm (vd "2" khi định gõ 2015) đã chạy tìm kiếm với năm 0002. Nay chỉ tìm khi năm đủ 4 chữ số và đã ngừng gõ ~0,8 giây; nhấn Enter hoặc rời ô thì tìm ngay. Áp dụng cho mọi ô Từ ngày / Đến ngày / Từ tháng / Đến tháng ở tất cả các trang.

## 4.99.86
- Phân tích tài khoản thuế – phân tích tự động: phần mềm tự lập hồ sơ từng TK thuế từ dữ liệu (TK đối ứng vế kê khai / vế nộp và tỉ trọng, đối tượng nhận tiền nộp, loại thuế trong diễn giải, mức số tiền thường gặp) rồi so từng dòng. Dòng lệch hồ sơ ⇒ "Nghi ngờ (tự động)" kèm lý do: diễn giải nói loại thuế khác (vd WHT nhưng hạch toán TK thuế TNCN), TK đối ứng hiếm gặp, ghi giảm thuế vào chi phí, nộp tiền cho đối tượng khác cơ quan thuế, số tiền vượt xa mức thường, số tiền âm. Dòng khớp ⇒ "Chính xác (tự động)"; kỳ kê khai ≠ nộp ⇒ "Kỳ lệch" (xem ở tổng hợp theo kỳ). Tab mới "Phân tích theo TK" (hồ sơ từng TK, số dòng nghi ngờ, nút xem ngay), cột "Lý do", lọc theo lý do; trạng thái chọn tay luôn được ưu tiên.

## 4.99.85
- Phân tích tài khoản thuế:
  - Tự động đánh dấu "Nghi ngờ (tự động)" cho mọi dòng thuộc kỳ (TK × kỳ kê khai) còn chênh lệch, nếu dòng chưa có trạng thái tay.
  - Lọc theo từng tài khoản thuế (mọi tab, xuất Excel theo lọc).
  - Xác nhận kỳ chính xác (từng kỳ hoặc "Xác nhận các kỳ đã khớp"): kỳ đã xác nhận – các dòng là Chính xác, không còn tính chênh lệch, ẩn được; nếu số liệu kỳ đổi sau khi xác nhận (nạp thêm / đổi kỳ) ⇒ "⚠ Đổi sau xác nhận" để xem lại; bỏ xác nhận được.

## 4.99.84
- Trang mới "Phân tích tài khoản thuế" (Sổ sách & phân tích): chi tiết mọi dòng có vế TK thuế 333x (cấu hình được) – số chứng từ, ngày, diễn giải, TK Nợ / Có, số tiền Nợ / Có, đối tượng, người nhập.
  - Kỳ kê khai: mặc định năm_tháng ngày chứng từ; dòng nộp tiền (Nợ thuế / Có 111–113) mặc định thuộc kỳ tháng trước (nộp trễ 1 tháng, chỉnh được); đổi kỳ từng dòng hoặc hàng loạt, về kỳ mặc định. Lọc theo kỳ kê khai (kỳ 12 gồm cả tiền nộp tháng 1 năm sau).
  - Trạng thái phân tích từng dòng: Chính xác / Nghi ngờ (kèm ghi chú), lọc theo trạng thái.
  - Tổng hợp theo TK thuế × kỳ kê khai và theo năm: kê khai (Có), nộp tiền, khấu trừ / khác, chênh lệch (tô đỏ kỳ ≠ 0), số dòng chính xác / nghi ngờ; nhấn đúp xem chi tiết; xuất Excel 3 sheet. Kỳ / trạng thái tự gắn lại khi nạp lại dữ liệu.

## 4.99.83
- Ô "Tìm chức năng" đầu thanh menu (phím tắt Ctrl+P): gõ có dấu hoặc không dấu, tìm theo tên trang, mô tả, từ khoá (số tài khoản, nghiệp vụ…) và cả chức năng nằm trong trang (tab, nút – vd "ngắn hạn dài hạn", "IFRS 16", "chuyển phòng ban"); menu bên trái lọc theo; ↑ ↓ chọn, Enter mở thẳng chức năng, Esc xoá.

## 4.99.82
- Chi phí theo xe / theo vị trí: nút "⚙ Khoản mục theo dõi" – bỏ tích khoản mục không muốn theo dõi (vd khấu hao phương tiện, công tác phí), khoản mục bị loại không hiện trong bảng, danh sách lọc, tổng; lưu riêng cho từng trang, bật lại bất cứ lúc nào.

## 4.99.81
- Chi phí theo vị trí: như chi phí theo xe – bỏ các nhóm tiếng Việt tự đặt (thuê trạm, điện trạm, xăng máy phát…), mỗi khoản mục gốc ERP (mã + tên Type of cost) là một nhóm: các mã thực tế có gắn mã vị trí trong dữ liệu + các mã thuê / điện / xăng máy phát thường dùng.

## 4.99.80
- Chi phí theo xe: bỏ các nhóm tiếng Việt tự đặt (vd "Xăng dầu xe" từng gộp cả E17.1.10.4.4.5 – công tác phí xăng, cầu đường). Nay mỗi khoản mục gốc trên ERP (Type of cost, mã + tên tiếng Anh) là một nhóm: các mã thực tế có gắn biển số trong dữ liệu + các mã chi phí xe thường dùng. Định mức / xe / tháng đặt lại theo từng khoản mục gốc.

## 4.99.79
- Sửa biển số xe: file ERP có 2 cột – "Lisence plate" (chọn từ danh mục xe công ty) và "License plate" (gõ tay, nhiều cách viết: "15-847 T", "14386", "17223"…). Trước đây lấy cột gõ tay nên chi phí theo xe tách ra nhiều biển gần giống nhau. Nay ưu tiên cột danh mục, chỉ dùng cột gõ tay khi cột danh mục trống. Dữ liệu đã nạp: chạy "Bổ sung thông tin" từ các file ERP gốc để cập nhật lại biển số (không cần nạp lại).

## 4.99.78
- BCTC IFRS → Điều chỉnh IFRS: nút "Tạo / cập nhật bút toán" IFRS 16 từ lịch hợp đồng thuê trạm (luỹ kế đến 31/12): Nợ TS quyền sử dụng (2138) = GTCL; Có nợ thuê ngắn hạn / dài hạn theo lịch; loại trả trước tiền thuê treo trên ERP (24211); năm hiện tại Nợ khấu hao (627) + lãi (635), Có chi phí thuê ERP (627); chênh lệch luỹ kế năm trước vào 4211. Mặc định chỉ lấy hợp đồng có chủ nhà chưa có số dư nợ thuê trên sổ (tránh trùng); xem trước bút toán + chi tiết từng hợp đồng; tạo lại thay bút toán [IFRS16] cũ; TK cấu hình được.

## 4.99.77
- BCTC IFRS → Ngắn hạn / dài hạn: nợ thuê (TK 33888, cấu hình được) tự lấy phần dài hạn theo lịch nợ thuê IFRS 16 của các hợp đồng thuê trạm cùng chủ nhà (nợ thuê 31/12 − gốc đến hạn trong 12 tháng tới); số nhập tay được ưu tiên, nút "Theo lịch" / "Dùng lịch IFRS 16 cho mọi dòng nợ thuê" để quay lại lịch. Hiện nợ thuê theo lịch cạnh số dư sổ (tô đỏ khi lệch) và cảnh báo chủ nhà có nợ thuê theo lịch nhưng chưa có số dư trên sổ (nợ thuê IFRS 16 chưa ghi nhận).

## 4.99.76
- Báo cáo tài chính IFRS → tab "Ngắn hạn / dài hạn": liệt kê đối tượng còn dư Có ở TK 3311, 33888 (cấu hình được) cuối năm; nhập phần dài hạn (hoặc nút Tất cả DH / Tất cả NH), chọn loại Phải trả / Nợ thuê IFRS 16 / Vay ⇒ TB, SOFP, Notes tự tách vào chỉ tiêu ngắn hạn và dài hạn tương ứng; xem số dài hạn năm trước, chép phân loại từ năm trước. Phần dài hạn không vượt số dư Có. TB xuất Excel tách số vào hai cột chỉ tiêu.

## 4.99.75
- Trang mới "Báo cáo tài chính IFRS" (Kết quả & báo cáo) theo mẫu Financial Statement 2025, lập cho mọi năm có dữ liệu (cột năm trước lập lại theo cùng quy tắc):
  - TB – bảng cân đối thử chi tiết từ dữ liệu hạch toán: TK chi tiết, TK công nợ 131 / 331 / 138 tách theo từng đối tượng (dư Nợ → phải thu, dư Có → phải trả), đầu kỳ / phát sinh / cuối kỳ, điều chỉnh IFRS, sau điều chỉnh, chỉ tiêu IFRS. TB là nguồn duy nhất: SOFP = tổng TB theo chỉ tiêu.
  - SOFP, SOPL, SOCF (gián tiếp, dòng "chưa phân loại" để rà soát), SOCE, Notes (doanh thu, thuế TNDN, tiền, tiền gửi, phải thu, HTK, tài sản khác, biến động TSCĐ hữu hình / vô hình, phải trả, thuế, thuế hoãn lại lấy từ trang Thuế TNDN).
  - Quy tắc phân loại TK → chỉ tiêu (mặc định theo sheet TB của file mẫu, sửa được), bút toán điều chỉnh IFRS theo năm (như sheet JE), điều chỉnh dòng tiền, thông tin người ký; nhấn đúp chỉ tiêu SOFP để xem TB của chỉ tiêu.
  - Xuất Excel bộ báo cáo: SOPL, SOFP, SOCF, SOCE, Notes, TB (mỗi chỉ tiêu một cột như mẫu), JE – số dạng (1,234), dòng tổng in đậm.

## 4.99.74
- Trang mới "Thuế TNDN & thuế hoãn lại" (Kết quả & báo cáo), mô hình theo file Income Tax Viettel Timor, luật thuế Timor-Leste: hàng hoá / vật tư được trừ khi mua, TSCĐ được trừ toàn bộ khi ghi tăng; giá vốn, xuất dùng, dự phòng HTK, khấu hao, giá trị còn lại TS thanh lý không được trừ. Tự lấy số từ dữ liệu hạch toán từng năm:
  - Tờ khai ITR (dòng 5, 10, 15, 20, 110, 140–220), đối chiếu lợi nhuận kế toán → thu nhập chịu thuế, thuế 10%, đã tạm nộp, còn phải nộp; lỗ chuyển kỳ tự tính theo chuỗi các năm (nhập tay đè được).
  - Thuế hoãn lại theo bảng cân đối 31/12 năm nay so với năm trước: HTK, TSCĐ hữu hình, vô hình (cơ sở thuế = 0), XDCB dở dang (cơ sở thuế = phần không phải vật tư, ước tính / nhập tay), dự phòng phải thu (DTA), khoản mục nhập tay; DTA/(DTL) thuần, biến động, so với số dư sổ 243/347.
  - Chi phí thuế hiện hành + hoãn lại, thuế suất thực tế, bút toán đề xuất (8211/3334, 8212/347); tổng hợp các năm; cấu hình tài khoản & thuế suất; xuất Excel 5 sheet.

## 4.99.73
- Xác nhận dòng tiền "chính xác" nay giữ được khi nạp lại dữ liệu tháng: lưu kèm chữ ký nội dung bút toán (chứng từ, ngày, TK, số tiền, đối tượng) và tự gắn lại vào bút toán mới sau khi nạp. Xác nhận cũ được bổ sung chữ ký tự động khi mở phần mềm.

## 4.99.72
- Doanh thu theo khoản mục: nạp thêm cột **Sales Region** của file ERP (mã A0xx_… = mã khoản mục doanh thu). Báo cáo theo mẫu và Chuyển theo quy tắc khoản mục dùng mã này cho doanh thu (thiếu thì dùng Type of revenue). Dữ liệu đã nạp: chạy "Bổ sung thông tin" từ file gốc để điền Sales Region, không cần nạp lại.
- Dòng tiền thanh toán: nhóm "Khác" tách rõ Thuế NSNN / Lương / Tiền gửi kỳ hạn / Nhân viên / Ngân hàng / Chưa phân loại / Không đối tượng; nút "⚠ Phân loại đối tượng chưa phân loại" gán nhóm ngay trên báo cáo (từng dòng hoặc hàng loạt), lưu vào Danh mục đối tượng.
- Khớp phòng ban thống nhất giữa Chi phí theo phòng ban, Kế hoạch – thực hiện, Báo cáo theo mẫu: không phân biệt hoa / thường, nhận cả giá trị là mã danh mục (dòng đã chuyển phòng ban bằng mã không còn bị "chưa ánh xạ").
- Nạp lại dữ liệu một tháng: tự gắn lại các điều chỉnh (hợp đồng, vị trí, biển số, phòng ban…) và đánh dấu rà soát (Chính xác / Đang xử lý / Sai) vào bút toán mới theo nội dung bút toán — trước đây hàm gắn lại có sẵn nhưng không được gọi.

## 4.99.71
- Sửa công thức: Kế hoạch – thực hiện chi phí, Báo cáo theo mẫu và Chuyển theo quy tắc khoản mục tính sai khi có bút toán kết chuyển 911 (Nợ 911 / Có 6xx bị trừ vào chi phí, Nợ 5xx / Có 911 bị trừ vào doanh thu). Nay loại hẳn bút toán có một vế 911 — khớp với Chi phí theo phòng ban.
- Tốc độ: quét "Chuyển theo quy tắc khoản mục" nhanh hơn ~10 lần (gộp ở SQL, bút toán chỉ lấy khi bấm chuyển, ghi điều chỉnh ở phía máy chủ); danh mục phòng ban đếm số dòng bằng 1 lần quét thay cho truy vấn lồng.
- Kế hoạch – thực hiện: xem "Một phòng ban" mà chưa chọn thì tự lấy phòng ban đầu tiên (trước đây hiện số toàn công ty).

## 4.99.70
- Trang mới "Kế hoạch – thực hiện chi phí": nạp kế hoạch năm theo mẫu (Code ERP · tên Anh · tên Việt · KH năm · T1…T12 · Phòng Ban), tự khớp phòng ban với danh mục. So sánh KH – TH theo mã khoản mục + tên khoản mục, chọn năm, từ tháng – đến tháng: toàn công ty, toàn công ty chi tiết theo phòng ban, một phòng ban; chi tiết KH/TH từng tháng; % thực hiện kỳ và năm; tô đỏ vượt KH; nhãn "Ngoài KH" cho chi phí phát sinh không có trong kế hoạch; nhấn đúp xem bút toán; xuất Excel.
- Tab Kế hoạch: sửa trực tiếp từng ô (tự lưu), thêm / xoá dòng, nạp thêm dòng bổ sung, tạo kế hoạch năm mới (vd 2027) từ năm trước × hệ số, xuất biểu mẫu Excel cùng định dạng.

## 4.99.69
- Dòng tiền thanh toán: thêm "Xem theo → Chức năng dòng tiền (B03, sau điều chỉnh)": nhóm I. Kinh doanh / II. Đầu tư / III. Tài chính → chỉ tiêu B03 (02, 03, 07, 21, 25, 34…) → đối tượng có nhãn Quốc tế / Nội bộ / Nội địa / Tạm ứng / Khác; mỗi chỉ tiêu hiện cơ cấu theo nhóm đối tượng; lọc theo nhóm đối tượng (vd chỉ Nội bộ); nhấn đúp xem chứng từ; Excel kèm nhãn. Dùng mã dòng tiền đã điều chỉnh ở Điều chỉnh dữ liệu.

## 4.99.68
- Chi phí theo phòng ban → "📄 Báo cáo theo mẫu": chọn phòng ban (hoặc toàn công ty) + từ tháng – đến tháng → báo cáo doanh thu – chi phí theo đúng cây mẫu khoản mục đã nạp (A/B → 1 → 1.1 → 1.1.01), số từng tháng + tổng, dòng tổng tự cộng dồn; cột phòng ban phụ trách (đỏ khi khoản mục thuộc phòng ban khác), "Chưa phân"; phần "Phát sinh ngoài mẫu" cho mã chưa có trong mẫu; xuất Excel. Dùng phòng ban hiệu lực sau điều chỉnh.

## 4.99.67
- Chi phí theo phòng ban → nút "⇄ Chuyển theo quy tắc khoản mục": nạp file Excel quy tắc (cột CODE ERP + Phòng Ban; trống / "Chưa phân" = nhiều phòng ban), tự khớp tên phòng ban với danh mục. Đối chiếu doanh thu (5xx/7xx) và chi phí (6xx/8xx, bỏ 911): bút toán có khoản mục chỉ thuộc 1 phòng ban mà ghi phòng ban khác → liệt kê theo nhóm (khoản mục × phòng ban đang ghi), chọn nhóm và chuyển hàng loạt về phòng ban đúng (điều chỉnh field_adj, không sửa dữ liệu gốc, trả lại được). Khoản mục "Chưa phân" giữ nguyên để phân thủ công. Sửa quy tắc từng khoản mục ngay trên bảng.

## 4.99.66
- Chi phí theo phòng ban: sửa lỗi thỉnh thoảng nhấn đúp ra chi tiết trống dù bảng ngoài có số — Type of cost chứa xuống dòng / khoảng trắng lạ bị trình duyệt chuẩn hoá khi đi qua HTML nên không khớp. Nay lấy Type of cost theo chỉ số dòng gốc và so khớp đã chuẩn hoá khoảng trắng ở SQL.

## 4.99.65
- Chi phí theo phòng ban: sửa nhấn đúp không mở chi tiết khi đang lọc Type of cost; lọc Type of cost chuyển xuống truy vấn (trước đây bị cắt ở 30.000 dòng nên chi tiết thiếu, không khớp tổng); giới hạn chi tiết nâng lên 100.000 dòng.
- Chi tiết bút toán (phòng ban / vị trí / xe): thêm Tình trạng rà soát từng dòng — Chính xác, Đang xử lý, Sai (kèm ghi chú, thời điểm), lưu bền trong bảng dim_mark; lọc theo tình trạng và đếm số dòng mỗi tình trạng.

## 4.99.64
- Điều chỉnh trường → Phòng ban: danh sách giá trị chỉ lấy từ Danh mục phòng ban (mã — tên), không còn lấy phòng ban đang ghi nhận trong dữ liệu; bỏ nhập thủ công cho trường này.

## 4.99.63
- Chi phí theo phòng ban: lọc liên hoàn Nhóm ↔ Khoản mục ↔ Type of cost, chọn theo thứ tự tuỳ ý; mỗi danh sách chỉ hiện giá trị còn hợp lệ theo các lựa chọn kia.

## 4.99.62
- Chi phí theo phòng ban / vị trí / xe: bỏ mọi bút toán kết chuyển xác định kết quả kinh doanh (Nợ hoặc Có 911) – trước đây kết chuyển Nợ 911 / Có 6xx bị tính thành chi phí âm (VD -31,6 triệu ở dòng "không có Department Sub").

## 4.99.61
- Điều chỉnh dữ liệu: tìm tối đa **60.000** bút toán (trước 5.000) – lọc trong kết quả, đếm, chọn hết, áp dụng, xuất Excel trên toàn bộ kết quả; bảng vẫn hiển thị 2.000 dòng đầu cho nhanh (ghi rõ số dòng còn lại); ô chọn tất cả chọn toàn bộ dòng đang lọc.

## 4.99.60
- Điều chỉnh dữ liệu: "Chỉ bút toán thu/chi tiền" loại bỏ chuyển tiền nội bộ giữa các TK tiền (Nợ 111/112/113 – Có 111/112/113) – không tính vào lưu chuyển tiền tệ nên không cần rà soát dòng tiền (B03 và quy tắc lỗi dòng tiền vốn đã loại các bút toán này).

## 4.99.59
- Điều chỉnh dữ liệu: cột Tình trạng phân biệt ✎ Đã điều chỉnh / ✔ Đã xác nhận đúng (thời điểm) / ✔ Khớp tự động / Chưa xử lý – dòng đã xác nhận hoặc khớp không còn hiện "Chưa điều chỉnh" và tô xanh; lọc "Tình trạng xử lý": Chưa xử lý, Đã xử lý (điều chỉnh / xác nhận / khớp), từng loại – kèm số dòng; Excel theo tình trạng mới.

## 4.99.58
- Điều chỉnh dữ liệu: lọc trong kết quả theo **Nhân viên** (người nhập, chọn nhiều, có ô tìm, kèm số dòng); hiện tên nhân viên dưới số chứng từ; Excel thêm cột Nhân viên nhập.

## 4.99.57
- Điều chỉnh dữ liệu – Lọc trong kết quả: **chọn nhiều** TK Nợ / TK Có / Đối tượng – bấm ô để mở danh sách có ô tìm, tick nhiều giá trị (kèm số dòng), Chọn hết (theo kết quả tìm) / Bỏ hết / Áp dụng; nút hiện số đã chọn.

## 4.99.56
- Sửa: điều chỉnh dòng tiền **trùng mã đang ghi nhận** (VD 0102_Cash paid to suppliers → 02) không còn tạo điều chỉnh / không ghi lỗi nhân viên – chuyển thành "Xác nhận đúng"; các điều chỉnh trùng mã đã lưu trước đây tự dọn một lần.

## 4.99.55
- Điều chỉnh dòng tiền – **giảm số dòng phải rà soát**: mỗi bút toán thu/chi có tình trạng: ✔ Khớp tự động (TK đối ứng xác định rõ mã, hoặc khớp mẫu đã xác nhận), ✔ Đã xác nhận đúng, ✎ Đã điều chỉnh, ⚠ Nghi chọn sai, Để trống, ? Chưa xác nhận. Lọc "Dòng tiền: 🔎 Cần rà soát" (để trống + nghi sai + chưa xác nhận) kèm số dòng.
- Nút **✔ Xác nhận đúng / Bỏ xác nhận**: đánh dấu dòng tiền đang ghi nhận là đúng; app **học mẫu** (chiều thu/chi + TK đối ứng → mã) từ xác nhận và điều chỉnh, để tự nhận diện bút toán tương tự là khớp và gợi ý mã cho dòng để trống.

## 4.99.54
- Điều chỉnh dữ liệu: tìm "Chỉ bút toán thu/chi tiền" → trường điều chỉnh mặc định **Loại dòng tiền** (tick ô này cũng đổi "Lọc theo" sang dòng tiền); nhớ trường đã chọn riêng cho chế độ thu/chi và chế độ thường; nhớ mã dòng tiền vừa áp dụng để chọn sẵn lần sau.
- Ghi nguyên tắc trải nghiệm người dùng vào tài liệu phát triển (mặc định theo ngữ cảnh, nhớ lựa chọn, danh sách hợp lệ, thao tác hàng loạt).

## 4.99.53
- Điều chỉnh dòng tiền: danh sách mã theo chiều bút toán đã chọn – Nợ TK tiền (thu) chỉ hiện mã THU (01, 06, 22, 24, 26, 27, 31, 33), Có TK tiền (chi) chỉ hiện mã CHI (02, 03, 04, 05, 07, 21, 23, 25, 32, 34, 35, 36); chọn lẫn thu và chi thì tách 2 nhóm; khi Áp dụng tự loại các dòng ngược chiều với mã đã chọn (có hỏi xác nhận).

## 4.99.52
- Điều chỉnh dữ liệu: nút **📋 Báo cáo lỗi dòng tiền NV** (song ngữ Việt / Anh) cho kỳ đang tìm – sheet Tổng hợp theo nhân viên (để trống, chọn sai, tổng lỗi, số chứng từ, đã điều chỉnh), sheet Chi tiết và mỗi nhân viên 1 sheet: loại lỗi, ngày, số chứng từ, Nợ/Có, số tiền, đối tượng, diễn giải, dòng tiền đang ghi nhận, **dòng tiền đúng** (mã đã điều chỉnh hoặc gợi ý theo TK đối ứng), tình trạng.

## 4.99.51
- Điều chỉnh dữ liệu: cột **Tình trạng** mỗi bút toán – "✔ Đã điều chỉnh" (trường đã chỉnh: HĐ / Vị trí / Biển số / Mã TS / Phòng ban / Dòng tiền, thời điểm) hoặc "Chưa điều chỉnh"; dòng đã điều chỉnh tô xanh nhạt; lọc trong kết quả theo Đã / Chưa điều chỉnh (kèm số dòng); Excel thêm cột Tình trạng.

## 4.99.50
- Giao diện: **mọi thẻ có tiêu đề** trên tất cả các trang có nút ▾ / ▸ ở tiêu đề để thu gọn (chỉ giữ dòng tiêu đề) / mở; ghi nhớ theo trang + tên thẻ. Nút **⇕ Thu gọn thẻ** trên thanh tiêu đề thu gọn / mở tất cả thẻ của trang đang xem. Giữ các nút ẩn thẻ số liệu, banner, mô tả sẵn có.

## 4.99.49
- Điều chỉnh dữ liệu: nút **Ẩn / Hiện tìm kiếm** (nhớ trạng thái); **Lọc trong kết quả** theo TK Nợ, TK Có, Đối tượng – danh sách chỉ gồm giá trị có trong kết quả tìm (VD chỉ bút toán thu/chi tiền) và lọc liên hoàn, kèm số dòng; danh sách giá trị mới (Hợp đồng, vị trí, biển số, mã TS) chỉ gồm giá trị có trong kết quả (giá trị khác: Nhập thủ công).

## 4.99.48
- Lỗi nhập liệu: lỗi dòng tiền hiện cột **Dòng tiền đang ghi nhận**; Excel thêm cột dòng tiền.
- Điều chỉnh dữ liệu (rà soát thủ công dòng tiền): cột dòng tiền hiện mã đang ghi nhận, ⚠ dòng nghi chọn sai và **gợi ý mã đúng** theo TK đối ứng; lọc "Chỉ dòng nghi chọn sai dòng tiền"; nút **Sửa theo gợi ý** (mỗi dòng theo gợi ý riêng); tick **Ghi nhận lỗi nhân viên** → tạo lỗi "Chọn sai loại dòng tiền (rà soát thủ công)" cho người nhập (trạng thái Đã khắc phục, ghi mã cũ → mã đúng), tính vào báo cáo / đánh giá nhân viên và giữ lại sau mỗi lần phân tích.

## 4.99.47
- Báo cáo & thông báo: nhấn một loại lỗi (hoặc người nhập) → mở danh sách bút toán của loại lỗi đó theo tháng đang chọn (tab Chưa xử lý).
- Quy tắc mới: **Chọn sai loại dòng tiền** (mã THU cho bút toán chi tiền và ngược lại; mã 04xx chuyển nội bộ cho thu/chi bên ngoài; TK đối ứng xác định rõ loại dòng tiền – 334 → 0103, 3334 → 0105, 211/213/241 → 0201, 128 → 0203/0204, 22x → 0205/0206, 515 → 0207, 411/341/421 → 03xx, 131/511 → 0101 – mà chọn mã khác) và **Thu / chi tiền thiếu loại dòng tiền**; bút toán đã điều chỉnh loại dòng tiền (Điều chỉnh dữ liệu) không báo lỗi và lỗi cũ tự chuyển Đã khắc phục. Tự rà soát lại (quy tắc v16).

## 4.99.46
- Báo cáo & thông báo: chọn **Tháng** (hoặc cả kỳ) – số liệu theo loại lỗi / người nhập, danh sách nhân viên cần khắc phục, email, Excel đều theo tháng chọn; lỗi đã đánh "Không phải lỗi" / "Đã khắc phục" không còn tính vào "Còn phải khắc phục".
- Bảng **Chi tiết còn phải khắc phục theo nhân viên**: chứng từ (bấm mở chi tiết), ngày, lỗi, Nợ/Có, số tiền, khoản mục, diễn giải, hướng khắc phục, trạng thái; ô lọc; xuất Excel mỗi nhân viên 1 sheet + sheet tổng hợp (số lỗi, mức cao, số chứng từ, loại lỗi nhiều nhất) để thông báo và đánh giá.

## 4.99.45
- Lỗi nhập liệu: **lọc liên hoàn** – danh sách Khoản mục (kèm số cảnh báo), Người nhập, Tháng, Bộ phận, Loại lỗi chỉ gồm giá trị còn cảnh báo theo các bộ lọc khác đang chọn (VD chọn "Chi phí xe thiếu biển số" → chỉ hiện các khoản mục có lỗi này).

## 4.99.44
- Lỗi nhập liệu: cột **Khoản mục (Type of cost)** trong bảng cảnh báo (TK chi phí 6xx/8xx để trống hiện "(trống)" màu đỏ); ô lọc theo khoản mục (gợi ý danh sách, chọn "(trống)" để lọc dòng thiếu); Excel xuất thêm cột khoản mục.

## 4.99.43
- Lỗi nhập liệu: danh sách "Loại lỗi" đếm theo đúng trạng thái (Chưa xử lý / Đang xử lý / …), tháng, người nhập, bộ phận, mức đang lọc; loại đã xử lý hết không còn hiện trong tab Chưa xử lý. Nhãn "Đổi trạng thái N dòng đã tick" tự đặt lại khi tải lại bảng.

## 4.99.42
- Lỗi nhập liệu: **tick chọn từng dòng** (hoặc cả trang) để đổi trạng thái hàng loạt; ô **lý do / ghi chú** ghi vào mọi cảnh báo được đổi (nhắc khi đánh "Không phải lỗi" mà chưa có lý do).
- **Quy tắc ngoại lệ**: lưu bộ lọc hiện tại (loại lỗi, TK, từ khoá, người nhập, bộ phận, khoảng tiền) + lý do → cảnh báo khớp chuyển "Không phải lỗi" ngay và tự áp dụng sau mỗi lần nạp / rà soát; bảng quản lý ngoại lệ (số cảnh báo đang áp dụng, áp dụng lại, xoá).

## 4.99.41
- Sửa: trạng thái xử lý lỗi bị mất sau khi đổi cơ sở số tiền sang Source Amount (khoá lỗi chứa số tiền) – khi rà soát lại, trạng thái đã lưu theo khoá cũ (Accounted) được chuyển sang khoá mới; tự rà soát lại một lần (quy tắc v15).
- Sửa: điều chỉnh Hợp đồng / Mã vị trí / Biển số / Mã tài sản ở Điều chỉnh dữ liệu không làm lỗi "thiếu trường" thay đổi – nay lỗi tương ứng tự chuyển "Đã khắc phục" (ghi chú giá trị đã điều chỉnh) và khi rà soát lại, quy tắc dùng giá trị đã điều chỉnh.

## 4.99.40
- Lỗi nhập liệu – thêm quy tắc thiếu trường bắt buộc: **3311 thiếu Contract**; **chi phí / trả trước thuê vị trí thiếu BTS Site / Location**; **211/213/241 thiếu mã tài sản** (chỉ kiểm khi file có cột Asset hoặc đã nạp file bổ sung); **chi phí xe (xăng dầu, sửa chữa…) thiếu biển số** (chỉ kiểm khi có cột biển số); **công nợ thiếu đối tượng** mở rộng 131, 136, 1388, 141, 244, 331, 336, 3388, 344 và kiểm đúng vế Nợ / Có. Tự rà soát lại dữ liệu cũ (bộ quy tắc v14).

## 4.99.39
- Theo dõi đầu tư: **gắn mã tài sản** (cột Asset) vào hạng mục – số thực hiện tự động từ sổ: lên TS (Nợ 211/213), giá trị thực hiện (Nợ 241), thanh toán (Nợ 331/Có 11x nếu có mã); tab Gắn mã tài sản: danh sách mã có phát sinh, gợi ý theo từ khoá, gắn / bỏ gắn; hỗ trợ tiền tố "TS-VT-*".
- **Gói thầu / HĐ nhà thầu**: nhà thầu, giá trị HĐ, tạm ứng, QĐ phê duyệt; cảnh báo thanh toán vượt giá trị HĐ, HĐ vượt ngân sách, còn tạm ứng khi đã lên TS hết; cột tiết kiệm đấu thầu.
- **Phiên bản kế hoạch**: chốt KH được duyệt / điều chỉnh, so sánh ngân sách hiện tại với phiên bản.
- **XDCB 241 tồn đọng** theo mã tài sản (không phát sinh ≥ 3/6/9/12 tháng).
- **Hạn mức ủy quyền**: gói vượt hạn mức chưa có QĐ phê duyệt → cảnh báo.
- **Báo cáo theo bộ phận chủ trì** + xuất Excel từng bộ phận để gửi cập nhật.
- **Chỉ số kiểm soát**: tỷ lệ giải ngân, tỷ lệ lên TS, đầu tư thực hiện / doanh thu thuần (KPI ≤ 20%, đặt được), tiết kiệm đấu thầu.

## 4.99.38
- Hợp đồng thuê trạm: tab **Ghép mã ERP** – HĐ chưa ghép / có thể thiếu mã (gia hạn, đổi chủ, HĐ cũ), gợi ý mã ERP có phát sinh 242 kèm điểm & lý do (trùng mã HĐ, phần đầu mã, mã trạm trong mã / diễn giải, cùng đối tượng); chọn gợi ý mạnh ≥ 5 điểm, áp dụng hàng loạt (chỉ thêm, không xoá); danh sách mã ERP 242 chưa thuộc HĐ nào kèm HĐ gợi ý, ghép 1 chạm.
- Ghi nhận nguyên tắc: mọi tính toán dùng Source Amount.

## 4.99.37
- Sửa lệch 1 ngày khi nạp Excel ở máy giờ Timor (UTC+9) cho danh sách nhân viên, hóa đơn 1388 và chủ nhà trạm (ngày hết hạn HĐ trước đây có thể bị ghi thành chuỗi "Thu Oct 31 …").
- Theo dõi đầu tư: khi tách chi tiết lần đầu, xoá số cũ của hạng mục tổng (đã chuyển xuống "Chưa phân bổ chi tiết") – tránh số cũ hiện lại khi xoá hết chi tiết.

## 4.99.36
- Module mới **Theo dõi đầu tư** (nhóm Kết quả & báo cáo): nạp file mẫu DAUTU; 3 nhóm đầu tư thông thường / tổng trạm / tần số; cây hạng mục tổng → chi tiết nhiều cấp (thêm chi tiết lần đầu tự tách phần "Chưa phân bổ chi tiết"); ngân sách 3 năm, đã thực hiện; kế hoạch & THỰC HIỆN theo tháng cho mua sắm, thanh toán, lên tài sản – sửa trực tiếp trên bảng; chưa lên TS, trạng thái gợi ý; cảnh báo vượt ngân sách, thanh toán / lên TS trước mua sắm, chậm tiến độ, trạng thái mâu thuẫn; dòng tổng như mẫu (gồm / chưa gồm tần số, tổng trạm, thông thường, tần số); biểu đồ luỹ kế KH vs TH kèm sổ cái tăng TSCĐ; chuyển phần chưa lên TS sang năm sau; xuất Excel đúng bố cục.

## 4.99.35
- Cuối năm IFRS 16: bộ bút toán đầy đủ để 24211 của HĐ về 0 – (1) số dư đầu năm ROU / Nợ thuê / 24211 / chênh lệch 421, (2) HĐ mới: PV + kỳ trả trước đầu vào ROU, (3) các kỳ thanh toán: Nợ Nợ thuê / Có 24211, (4) ghi âm phân bổ: Nợ 24211 / Có 627…, (5) khấu hao, (6) lãi; cột 24211 còn lại; cảnh báo HĐ có khấu hao IFRS nhưng không thấy phân bổ 24211 (thiếu map → tính chi phí 2 lần). Tăng tốc (1 lần quét số dư 24211).

## 4.99.34
- Đầu tư ra nước ngoài: bỏ chọn file mẫu – nút **Xuất báo cáo Word (Phụ lục 01)** xuất thẳng theo mẫu dựng sẵn (dựng từ báo cáo 6TĐN của đơn vị, bỏ số liệu cũ) cho kỳ đang chọn: tiêu đề / ngày / cột năm tự đổi theo kỳ (Quý I, 6TĐN, 9TĐN, Năm…); điền bảng tình hình tài chính, bảng KQ SXKD, đoạn tổng tài sản, TSCĐ, nợ phải trả, phải thu, tồn kho, VCSH, doanh thu – LNST; phần còn lại bôi vàng "[Đơn vị bổ sung]".

## 4.99.33
- Đầu tư ra nước ngoài: nút **Điền báo cáo Word (Phụ lục 01)** – chọn file Word báo cáo của đơn vị, AccSoft điền bảng tình hình tài chính (cuối kỳ / đầu năm / %), bảng KQ SXKD (TH 2 năm trước, năm trước, năm nay + %), đoạn tổng tài sản và TSCĐ (tăng trong kỳ, nguyên giá, hao mòn, GTCL); giữ nguyên định dạng; bôi vàng nội dung đơn vị bổ sung (thuê bao, kế hoạch, vốn đầu tư / thu hồi, đầu tư mua sắm, nhân sự, thuế NSNN, ví điện tử, lời văn đánh giá).

## 4.99.32
- IFRS 16 tính **đúng theo mẫu IFRS16_Viettel_Timor**: kỳ đầu trả trước (Down payment) cộng vào ROU, các kỳ sau trả ở tháng 1 + k·kỳ TT, nợ thuê = XNPV(lãi năm, khoản trả còn lại, ngày thực/365), lãi = khoản trả − giảm nợ, ROU khấu hao đều; lãi suất mặc định 9.0175%. Đối chiếu AN0011_1: PV 2,845.72, ROU 3,235.72, KH 53.93 – khớp file.
- Lịch từng trạm hiển thị như khối "Contract data / Calculation" của mẫu; Excel 1 trạm theo mẫu; nút **Xuất theo mẫu IFRS16 (từng trạm)**: sheet Interest rate, List contract, 01. Office / 02. Warehouse / 03. Showroom / 04. BTS – mỗi trạm 1 khối cột, cột trái cộng tổng.

## 4.99.31
- IFRS 16: cột **Nợ thuê về 0** (tháng sau lần trả cuối), **ROU về 0** (hết HĐ), **Còn (năm)**; bảng **Lộ trình về 0** – số dư nợ thuê / ROU tại 31/12 từng năm và số HĐ còn số dư; Excel thêm 2 cột về 0.

## 4.99.30
- Cần thanh toán: theo dõi tiến độ trình ký – tick dòng (hoặc chọn hết) → "Đã trình ký" / "Đã chuyển tiền" / "Bỏ đánh dấu"; lưu theo HĐ × kỳ thanh toán; lọc Chưa trình / Đã trình / Đã chuyển kèm số đếm; hiện tổng tiền các dòng đang chọn; Excel thêm cột Tiến độ.

## 4.99.29
- Hợp đồng thuê trạm: sửa lỗi nạp Excel ở máy giờ Timor (UTC+9) làm ngày lùi 1 ngày (01/11/2021 → 31/10/2021); tự sửa một lần dữ liệu đã nạp (ngày bắt đầu là ngày cuối tháng → +1 ngày cả từ / đến).
- Cần thanh toán: kỳ đến hạn ưu tiên theo "đã trả đến" thực tế (+1 tháng) nếu có; không có thì theo lịch HĐ (HĐ bắt đầu sau ngày 15 → tính từ tháng sau).

## 4.99.28
- Cần thanh toán: HĐ vừa hết hạn mà kỳ kế tiếp rơi vào kỳ xem (và trạm chưa có HĐ mới) vẫn hiện, đánh dấu "HĐ đã hết hạn – cần gia hạn", số tiền dự kiến cùng giá / cùng kỳ TT (vd DI0009 hết hạn 31/10/2026 → kỳ 11/2026–10/2027).

## 4.99.27
- Cần thanh toán: cột **Dư 24211 cuối tháng trước** (theo hợp đồng ERP đã map, ≈ số tháng tiền thuê) – còn dư thì cảnh báo "nghi đã trả" (chủ nhà đổi kỳ TT chưa cập nhật HĐ); lọc "Còn dư 24211" / "Thực sự cần trả"; cột kỳ thanh toán (từ – đến); Excel thêm các cột này.

## 4.99.26
- Cần thanh toán: chỉ hiện trạm có kỳ thanh toán **theo lịch HĐ** (tháng bắt đầu + mỗi kỳ TT) rơi đúng kỳ xem và chưa ghi nhận trả cho kỳ đó. Kỳ tồn đọng tháng trước chỉ hiện khi tick "Kèm kỳ tồn đọng"; trạm có kỳ trước chưa ghi nhận được cảnh báo.

## 4.99.25
- Cần thanh toán: bảng tổng hợp **theo ngân hàng** (số trạm, quá hạn, tiền thuê, WHT, tổng, %); nhấn ngân hàng để lọc chi tiết. Excel thêm sheet theo ngân hàng và thông tin chủ nhà (ngân hàng, chi nhánh, số TK, tên TK, SWIFT, tiền tệ, ví, SĐT, người liên hệ, email, địa chỉ, ghi chú).

## 4.99.24
- Hợp đồng thuê trạm: thẻ **Sắp hết hạn** – đã hết hạn (12 tháng gần đây), hết hạn ≤ 3 tháng, 3–6 tháng; lọc nhóm, nhấn đúp sửa, xuất Excel.

## 4.99.23
- Hợp đồng thuê trạm – thẻ **Cần thanh toán**: tại kỳ đang xem (tháng của "Đến ngày", có thể nhìn trước 1–6 tháng) liệt kê các trạm có HĐ còn hiệu lực mà kỳ trả trước đã ghi nhận (Nợ 242, kỳ trên diễn giải) chưa phủ tới: chủ nhà, mã đối tượng, tài khoản ngân hàng / SĐT (Danh mục đối tác, Chủ nhà trạm), đã trả đến tháng nào, kỳ cần trả đề xuất (đúng điều khoản thanh toán, không vượt ngày hết hạn), tiền thuê trước thuế + WHT + tổng, số tháng quá hạn, cảnh báo HĐ sắp hết hạn / chưa map. Tình trạng: quá hạn, đến hạn tháng này, sắp đến hạn, chưa thấy ghi nhận trả trước. Xuất Excel.

## 4.99.22
- IFRS 16 tính trên **tiền thuê không gồm thuế WHT**; lịch chi tiết thêm cột "Thuế WHT (tách riêng)".
- Thẻ mới **Cuối năm: ghi âm & IFRS 16** (Hợp đồng thuê trạm): từng hợp đồng – phân bổ Nợ 627 / 641 / 642… – Có 24211 trong năm (01/01 → ngày xem) tách **tiền thuê** (số ghi âm khi chạy IFRS 16) và **thuế WHT** (giữ lại, nhận diện theo diễn giải "WHT"), theo từng TK chi phí; khấu hao ROU, lãi thuê IFRS 16 cùng kỳ, chênh lệch chi phí, nợ thuê và ROU cuối kỳ. HĐ ngắn hạn ≤ 12 tháng không ghi âm. Xuất Excel kèm sheet **bút toán đề xuất** (ghi âm Nợ 627/641/642 – Có 24211; khấu hao ROU; lãi thuê Nợ 635).

## 4.99.21
- Hợp đồng thuê trạm – giá trong hợp đồng là **giá trước thuế** (số chủ nhà nhận); công ty chịu **thuế khấu trừ tại nguồn (WHT) cho thuê 10%** (sửa được ở ô "Thuế WHT cho thuê (%)"):
  - Đối chiếu: tách mỗi đợt trả trước 242 thành tiền thuê (Có 331) và thuế WHT (Có 333 hoặc diễn giải "WHT"); tiền thuê so với giá × số tháng, WHT so với 10% × giá gồm thuế (= giá × số tháng ÷ 0.9 × 10%) – báo riêng "Thanh toán sai số tiền", "Thiếu thuế WHT 10%", "Thuế WHT sai số tiền". Tiền ước tính tháng chưa thanh toán tính theo giá gồm thuế.
  - IFRS 16: khoản thanh toán thuê = giá ÷ (1 − 10%) (gồm WHT công ty chịu) cho nợ thuê, ROU và so sánh tiền thuê.

## 4.99.20
- **Chi phí trả trước 242 – phát hiện sai sót phân bổ** theo từng đợt trả trước (kỳ ghi trên diễn giải dòng Nợ 242): book sai kỳ (phân bổ tháng ngoài kỳ), chậm / thiếu phân bổ, dồn kỳ (một tháng = k lần mức tháng), số tiền phân bổ sai, diễn giải ghi kỳ khác kỳ phân bổ, phân bổ vượt. Cột "Sai sót phân bổ", lọc "Có sai sót", chi tiết từng loại kèm các tháng.
- **Module Hợp đồng thuê trạm** (Công nợ phải trả → Hợp đồng thuê trạm):
  - Danh mục hợp đồng theo mẫu List contract (mã HĐ, kỳ thanh toán, từ – đến, giá / tháng, khoản mục, mã vị trí); nạp Excel (cập nhật / thêm, giữ mapping), thêm / sửa / xoá, xuất Excel.
  - Map với hạch toán: tự map theo mã hợp đồng ("Mã_Tên" trong cột Contract ERP) hoặc mã trạm; sửa tay – tick gợi ý hoặc thêm giá trị Contract.
  - Đối chiếu thanh toán & 242: tháng chưa thanh toán / chưa ghi nhận trả trước, thanh toán sai số tiền (so giá × số tháng, cho phép gross-up thuế 10%), kỳ thanh toán khác điều khoản / ngoài thời hạn HĐ, sai sót phân bổ 242, chưa map.
  - IFRS 16: nợ thuê (PV các khoản trả trước theo kỳ thanh toán, lãi suất mặc định sửa được, từng HĐ có thể đặt riêng), ROU, khấu hao, lãi; số dư đến ngày, phần ngắn hạn, lãi + khấu hao năm so với tiền thuê; miễn trừ HĐ ≤ 12 tháng; lịch chi tiết từng HĐ và xuất Excel.

## 4.99.19
- Rà soát Source Amount: các điều chỉnh đã lưu (đổi hợp đồng 331, mã tài sản / trường dữ liệu, điều chỉnh mã dòng tiền B03, gán / loại giao dịch nội bộ) nhận diện bút toán theo "chữ ký" gồm số tiền – nay chữ ký luôn dùng Accounted Amount nên không bị mất khi số tiền báo cáo đổi sang Source Amount hoặc nạp lại dữ liệu.
- Đổi "Số tiền dùng cho báo cáo" đánh dấu các tháng cần phân tích lại (quy tắc rà soát lỗi tính theo số tiền mới).

## 4.99.18
- **Báo cáo Chi phí trả trước 242** (Kết quả & báo cáo → Chi phí trả trước 242): còn lại chưa phân bổ của 24211 / 24218 / 24228 (sửa được danh sách TK) đến ngày, theo TK × hợp đồng (không HĐ: đối tượng × khoản mục) – khớp sổ cái từng TK.
  - Kỳ phân bổ lấy từ Distribution From/To hoặc đọc diễn giải ("from 01/08/2026 - 31/07/2027", "Distribution 06 months from …"); tính còn lại theo lịch, số tháng còn lại, lần phân bổ gần nhất.
  - Tình trạng: hết kỳ phân bổ nhưng còn dư, chưa phân bổ lần nào, phân bổ vượt (hoặc thiếu số dư đầu kỳ), chậm / nhanh hơn lịch, không xác định được kỳ.
  - Tổng hợp theo khoản mục, theo trạm (mã trạm DI0148, AL0003… đọc từ hợp đồng / đối tượng / diễn giải), theo tài khoản; nhấn đúp xem chứng từ; xuất Excel 3 sheet.

## 4.99.17
- **Báo cáo Dòng tiền thanh toán** (Kết quả & báo cáo → Dòng tiền thanh toán): mọi bút toán ghi Có tiền 111 / 112 / 113 (bỏ chuyển tiền giữa quỹ, ngân hàng), chia theo tháng / quý / năm:
  1. Thanh toán quốc tế – đối tượng nhóm Đối tác quốc tế, Roaming;
  2. Thanh toán nội bộ – Nội bộ tập đoàn (VTG, TFU…), Trung tâm / chi nhánh;
  3. Thanh toán đối tác nội địa – chủ nhà trạm, đối tác Timor / hợp đồng khác;
  4. Chi tạm ứng nhân viên – Nợ 141;
  5. Chi khác – thuế 333, lương 334, gửi có kỳ hạn 128, đối tượng chưa phân loại.
  Mở từng nhóm đến đối tượng, nhấn đúp dòng / ô kỳ để xem chứng từ, xuất Excel. Nhóm đối tượng lấy từ Danh mục đối tượng.

## 4.99.16
- Biên bản 14121 (PDF và Excel) chuyển sang **khổ ngang** như 15611 – cột tên mặt hàng rộng hơn, ít xuống dòng, nhiều dòng hơn mỗi trang.

## 4.99.15
- Bản cho **MacBook**: file .dmg dạng Universal – chạy được trên cả Mac chip Apple (M1/M2/M3/M4) và Mac Intel.
- Gồm toàn bộ thay đổi từ 4.95 đến 4.99.14: đối chiếu 331 (danh mục đối tác, PDF, email, giao việc), đối chiếu hàng hoá 15611 / vật tư 14121, tài khoản ngân hàng / ví ERP, chủ nhà trạm, tra cứu bút toán theo TK / đối tượng Nợ – Có, Source Amount / Code Booking.

## 4.99.14
- "Bổ sung thông tin cho dữ liệu đã nạp" cập nhật được **Source Amount** và **Code Booking** cho dữ liệu cũ (khớp theo số chứng từ + line + TK Nợ + TK Có + Accounted Amount), đổi số tiền báo cáo theo cài đặt và tự tổng hợp lại sổ – không cần xoá / nạp lại dữ liệu.

## 4.99.13
- Nạp thêm cột **Source Amount**, **Accounted Amount** (giữ cả hai) và **Code Booking** từ file ERP.
- **Mọi báo cáo dùng Source Amount** (mặc định); dòng không có Source Amount dùng Accounted Amount. Đổi được ở Báo cáo → "Số tiền dùng cho báo cáo" (Source / Accounted) → Áp dụng & tổng hợp lại – cập nhật toàn bộ dữ liệu đã nạp và dựng lại sổ tổng hợp. Dữ liệu nạp trước bản này cần nạp lại file ERP để có Source Amount.
- Tra cứu bút toán: thêm ô tìm **Code Booking**; bảng kết quả có cột Code Booking, Source Amount, Accounted Amount – tô đỏ dòng hai số tiền khác nhau.

## 4.99.12
- Sửa lại quy tắc dòng trống đối tượng cho khớp Trial balance ERP: dòng ghi Nợ TK (Account) mà Business Partner trống, hoặc ghi Có TK (Account credit) mà Bpartner credit trống, được gán **VTL - HEAD OFFICE** (đối tượng của tổ chức) – không lấy đối tượng vế kia như bản 4.99.9 (bản đó đưa nhầm nhân viên / nhà cung cấp vào 15611).
- Áp dụng cho cả Đối chiếu 15611 / 14121 và Bảng cân đối phát sinh theo đối tượng: trước đây CĐPS theo đối tượng bỏ qua dòng trống nên tổng không khớp sổ cái (lệch −5,807.87 ở 15611); nay khớp sổ cái và HEAD OFFICE = Trial balance ERP.

## 4.99.11
- Đối chiếu 15611 / 14121 – dòng Kiểm tra sổ cái thêm phân tích dòng trống đối tượng theo đúng cột file ERP: "Account + Business Partner trống" và "Account credit + Bpartner credit trống" (số dòng, số tiền, phần đã lấy theo đối tượng vế kia) và chênh lệch Nợ − Có của các dòng trống – để đối chiếu với kiểm tra trên file ERP.

## 4.99.10
- Tra cứu bút toán ERP: thêm ô **TK Nợ**, **TK Có** (theo đầu số) và **Đối tượng Nợ**, **Đối tượng Có**; gõ chữ "trống" (hoặc dấu =) ở ô đối tượng để tìm bút toán bỏ trống đối tượng ở vế đó – vd TK Nợ 15611 + Đối tượng Nợ "trống".

## 4.99.9
- Đối chiếu 15611 / 14121 khớp Trial balance chi tiết theo đối tượng của ERP: dòng ghi Nợ / Có TK mà để trống đối tượng ở vế đó nay lấy đối tượng ở vế kia của cùng dòng (ERP gán một đối tượng cho mỗi dòng; dòng xuất kho chỉ ghi đối tượng một vế). Trước đây các dòng này thành "(không có đối tượng)" (−5,807.87) và HEAD OFFICE lệch đúng số đó so với Trial balance.

## 4.99.8
- Đối chiếu 15611 / 14121: dòng **Kiểm tra sổ cái** – tổng cuối kỳ theo đối tượng so với số dư sổ cái TK (Nợ − Có) đến ngày; báo lệch và số tiền "không có đối tượng". Nguyên tắc ghi rõ: dòng ghi Nợ TK lấy đối tượng Nợ, dòng ghi Có TK lấy đối tượng Có (chuyển kho giữa hai đối tượng cùng TK được tính cả hai vế).
- Số lượng âm trên bút toán giữ nguyên dấu (trước đây lấy trị tuyệt đối theo dấu tiền).

## 4.99.7
- Đối chiếu 15611 / 14121 – bảng chứng từ hiện bút toán gốc: TK Nợ, TK Có, đối tượng vế kia, người nhập; nhấn đúp một dòng mở **Tra cứu bút toán** theo số chứng từ (xem toàn bộ các dòng của chứng từ). Mặt hàng trùng mã (vd 2 dòng "PK") nay xem chứng từ riêng từng mặt hàng.

## 4.99.6
- Đối chiếu 15611 / 14121: dòng "(không có đối tượng)" (bút toán để trống mã đối tượng) nay xem được chứng từ – trước đây nhấn đúp mặt hàng không ra dòng nào. Cửa sổ chi tiết có nút **📄 Xem tất cả chứng từ** (mọi mặt hàng, kèm cột mặt hàng) để truy bút toán còn tồn tiền.

## 4.99.5
- Excel biên bản 15611 / 14121: in nhiều trang thì dòng tiêu đề bảng lặp lại ở mỗi trang (Print Titles), chân trang có số trang "Page x / y".

## 4.99.4
- Rà soát lỗi tách mã / tên đối tượng:
  - Tên đối tác in trên biên bản 331, 15611 / 14121 (Word, Excel, PDF, email) với mã dạng VTL_VEN_069_… trước đây in nguyên cả mã ("VTL_VEN_069_PEDRO XIMENES") – nay chỉ in tên.
  - Chủ nhà trạm: nạp số tài khoản từ file vẫn nhận mã NCC ghi thiếu tiền tố (HOVEN00556) sau khi cột Mã NCC đổi sang mã đầy đủ.

## 4.99.3
- Chủ nhà trạm: cột Mã NCC hiện đủ mã đối tượng ERP (VTL_HOVEN00556, VTL_VEN_069) – trước đây bị cắt mất tiền tố "VTL_" nên không khớp với mã trong ERP / file Export_C_BPartner.

## 4.99.2
- Đối chiếu 15611 / 14121: danh sách mặc định **thu gọn** – chỉ hiện dòng tổng của từng đối tượng; bấm ▸ để mở / ▾ để đóng mặt hàng của đối tượng đó, nút "Mở tất cả / Thu gọn tất cả"; tick chọn không bị mất khi mở / đóng.
- Biên bản Excel 15611 / 14121: logo đặt góc trên bên trái trong vùng in (trước đây nằm ngoài bảng); bỏ dòng tên người ký ở cuối (PDF và Excel) – chỉ còn chức danh và ô ký.
- PDF: tắt cấu trúc tag ẩn – mở PDF bằng Word không còn hiện mã CSS và vỡ bảng.

## 4.99.1
- Chủ nhà trạm: số tài khoản / ngân hàng / chủ tài khoản tự lấy từ Danh mục đối tác (file ERP Export_C_BPartner đã nạp) khi chưa nhập tay – đánh dấu ERP, +n nếu có nhiều tài khoản; lọc "chưa có số tài khoản" tính cả tài khoản ERP. Cửa sổ chi tiết chủ nhà có thẻ danh sách tài khoản ngân hàng / ví. Số tài khoản nhập tay vẫn được ưu tiên.

## 4.99.0
- Danh mục đối tác → **🏦 Nạp TK ngân hàng / ví (ERP)**: nạp file Export_C_BPartner (Code, Name, Account No, Account Name, IsEmoney, Bank Name, SwiftCode). Mã ERP (VTL_HOVEN01268, VTL_HOEMP000412, VTL_VEN_245…) được ghép với mã đối tượng trong sổ theo tiền tố; chưa có trong sổ thì tạo trong danh mục. Một đối tượng nhiều tài khoản; nạp lại chỉ cập nhật theo số tài khoản, không trùng, không xoá tài khoản nhập tay. Tên ngân hàng "BNCTL-BNCTL" rút gọn "BNCTL".
- Tài khoản ngân hàng có thêm cột **Ví điện tử** (IsEmoney), cột SWIFT / IBAN; xuất / nạp Excel danh mục có cột Ví điện tử.
- Hồ sơ nhân viên (Danh mục nhân viên → mở nhân viên): thẻ **Tài khoản ngân hàng / ví điện tử** lấy theo các mã đối tượng công nợ đã ghép với nhân viên.

## 4.98.0
- **Đối chiếu hàng hoá 15611 / vật tư 14121 theo đối tượng** (Công nợ phải thu → Đối chiếu hàng hoá 15611 / vật tư 14121): số lượng + giá trị theo đối tượng × mặt hàng (trường Product, UoM) – đầu kỳ, nhận (Nợ TK), xuất / trả (Có TK), cuối kỳ theo kỳ Từ – Đến; nhấn đúp xem chi tiết mặt hàng và chứng từ.
- Biên bản theo đúng mẫu Telemor (Times New Roman, kẻ khung đen, logo): 15611 "CONFIRMATION OF GOODS SHEET" (Đầu kỳ / Nhận / Clear / Cuối kỳ – cột BRANCH · VTL · DIF có công thức), 14121 "PRODUCT LIABILITY BY PARTNER REPORT" (Qty + Amount). Xem trước PDF, xuất PDF / Excel.
- Gửi email đối chiếu tới từng đối tượng (PDF + Excel; người nhận theo Danh mục đối tác hoặc email nhân viên đã ghép mã đối tượng), giao việc cho một hoặc nhiều nhân viên (một email kèm PDF + Excel từng đối tượng, hạn hoàn thành), trạng thái Đã gửi / Đã khớp / Chưa khớp theo tháng, lọc theo người phụ trách. Người ký bên VTL cấu hình ở nút ✍ Người ký.

## 4.97.4
- Sửa khoản còn treo (Outstanding) trong chi tiết đối chiếu 331: bút toán số âm (điều chỉnh / huỷ, vd Có 331 −283.86, −1,275) trước đây bị coi là khoản phải trả số âm nên không trừ được khoản gốc → hợp đồng số dư 0 vẫn hiện còn treo. Nay bút toán âm được đảo vế (Có âm = Nợ) để khớp với khoản gốc; hợp đồng hết dư không còn khoản treo.

## 4.97.3
- Tiếng Anh: màn Giao việc, Danh mục đối tác (danh sách + sửa liên hệ / tài khoản), Gửi email đối chiếu 331, các nút Xem PDF / Giao việc / Gửi email / Danh mục đối tác, lọc Phụ trách và thông báo đều dùng chữ song ngữ cố định (không còn lẫn Việt – Anh do dịch từng cụm). Trang Đối chiếu 331: bổ sung bản dịch tiêu đề cột, chỉ tiêu, gợi ý, bộ lọc.
- Giao việc: tiêu đề / nội dung mặc định theo ngôn ngữ đang chọn (trước đây lấy lại mẫu tiếng Việt đã lưu khi chuyển sang EN).

## 4.97.2
- Sửa CC tự động: trước đây mọi email đều tự CC "CC mặc định" trong cấu hình SMTP dù không chọn. Nay chỉ CC khi tick **"Kèm CC mặc định (…)"** ở màn gửi (đối chiếu tạm ứng, gửi đối tác 331, giao việc); mặc định không tick, app nhớ lựa chọn. Dòng "CC mỗi thư" hiện đúng danh sách sẽ CC.

## 4.97.1
- Email giao việc đối chiếu 331 theo ngôn ngữ giao diện: chọn EN thì tiêu đề, nội dung mặc định, bảng đối tác, ghi chú, chân thư đều tiếng Anh (mẫu tiêu đề / nội dung lưu riêng cho từng ngôn ngữ).
- Giao việc cho **nhiều nhân viên** cùng lúc: chọn nhiều người (bỏ từng người bằng ✕), email gửi tới tất cả; lọc Phụ trách theo từng người vẫn đúng; người chưa có email được cảnh báo, vẫn gửi cho những người còn lại.

## 4.97.0
- **Giao việc đối chiếu công nợ 331 cho nhân viên**: tick đối tác → 👤 Giao việc → chọn nhân viên (tìm trong Danh mục nhân viên), hạn hoàn thành, loại file đính kèm (Word / Excel / PDF), CC → nhân viên nhận một email: danh sách đối tác kèm người liên hệ, số dư đầu kỳ / phát sinh / cuối kỳ **theo kỳ Từ ngày – Đến ngày đang chọn**, biên bản từng đối tác đính kèm. Có "Chỉ giao, không gửi email" và "Bỏ giao việc".
- Danh sách 331: cột Đối chiếu hiện 👤 người phụ trách (✉ = đã gửi email giao việc); lọc **Phụ trách** theo nhân viên / Chưa giao. Giao việc lưu theo tháng của ngày Đến.

## 4.96.0
- **Danh mục đối tác** (Đối chiếu công nợ 331 → 👥 Danh mục đối tác): thông tin chung (tên in biên bản, MST, địa chỉ, điện thoại, website), **nhiều người liên hệ** (họ tên, chức vụ, phòng ban, email, điện thoại, vai trò nhận đối chiếu To / CC / không gửi) và **nhiều tài khoản ngân hàng** (ngân hàng, chi nhánh, số TK, tên TK, loại tiền, SWIFT, mặc định). Tìm kiếm, lọc đối tác chưa có email; xuất / nạp Excel 3 sheet. Người liên hệ cũ (1 người / đối tác) được chuyển sang danh mục mới.
- **Biên bản đối chiếu 331 dạng PDF** (A4 ngang, logo, số trang): bảng theo hợp đồng – đầu kỳ, phát sinh, cuối kỳ, cột để đối tác ghi số của họ và lý do chênh lệch; MST, địa chỉ, tài khoản ngân hàng mặc định của đối tác; chữ ký hai bên. Nút 👁 Xem PDF / PDF ở danh sách và trong cửa sổ chi tiết.
- **Gửi email đối chiếu 331**: tick nhiều đối tác → ✉ Gửi email đối chiếu → mỗi đối tác một thư riêng tới người liên hệ To, CC = người CC của đối tác + CC thêm + CC mặc định SMTP; đính kèm PDF + Excel (tuỳ chọn Word); gửi lần lượt có tiến độ, kết quả từng đối tác, gửi lại chỉ đối tác lỗi; đối tác chưa có email có link bổ sung ngay.

## 4.95.1
- "Gửi lại" chỉ gửi những người còn lỗi, không gửi trùng người đã nhận.

## 4.95.0
- Gửi đối chiếu tạm ứng hàng loạt: chọn nhiều nhân viên trong danh sách → "Gửi đối chiếu qua email" → gửi lần lượt từng người (mỗi người một thư riêng, biên bản riêng), thanh tiến độ và bảng kết quả từng người (Đã gửi / lỗi), gửi lại được người lỗi.
- CC mỗi thư = CC nhập khi gửi + CC mặc định trong cấu hình SMTP (bỏ trùng, không CC chính người nhận); hiện rõ danh sách CC trước khi gửi.

## 4.94.5
- Email đối chiếu tạm ứng thiết kế lại: khung 760px, thanh tiêu đề có logo Telemor cỡ cố định (không còn phóng to trong Outlook), bảng số dư và bảng đề nghị tạm ứng có kẻ dòng, tô màu tiêu đề, số căn phải; toàn bộ chữ theo ngôn ngữ giao diện (không còn lẫn Việt – Anh); ngày dạng dd/mm/yyyy; tổng cộng cộng từ số đã làm tròn.

## 4.94.4
- Sửa lỗi gửi đối chiếu tạm ứng: các ô Kế toán ký / CFO ký / CC / Đính kèm PDF / Loại biên bản bị đặt nhầm sang màn "Gửi email nhân viên" → nút "Xem trước PDF" không làm gì và nút Gửi treo "Đang gửi…". Đã đưa về màn đối chiếu tạm ứng; mọi lỗi đều hiện thông báo, nút được trả lại trạng thái.

## 4.94.3
- Ô CC (cấu hình SMTP, gửi đối chiếu tạm ứng): gõ tên / mã / phòng ban / email để tìm trong Danh mục nhân viên, chọn bằng chuột hoặc phím ↑↓ Enter; nhiều email cách nhau ";".
- SMTP: sau khi lưu, ô mật khẩu hiện "đã lưu – để trống = giữ nguyên" (mật khẩu không bị mất, chỉ không hiển thị lại); lỗi kết nối kèm gợi ý (sai tên máy chủ, cổng, mật khẩu).
- Người gửi (From) chỉ nhập tên (vd. Finance Department) → gửi dạng "Finance Department" <tài khoản>.

## 4.94.2
- Tạm ứng: "Xem trước PDF" mở bằng trình đọc PDF mặc định của máy (cửa sổ PDF nội bộ không hiển thị trên một số máy).
- Gửi đối chiếu tạm ứng: kiểm tra cấu hình SMTP trước khi gửi, chưa có thì hỏi và chuyển tới trang cấu hình; SMTP có timeout kết nối 20 giây, không còn treo "Đang gửi…".

## 4.94.1
- PDF (biên bản đối chiếu tạm ứng, báo cáo rủi ro): dòng tiêu đề bảng lặp lại ở mọi trang khi bảng sang trang, không cắt đôi một dòng; thêm số trang "Trang x / y" (EN: "Page x / y") ở chân trang.

## v4.94.0 – 10/11/2026
- **Logo Telemor trên mọi báo cáo xuất ra:**
  - **Excel:** logo đặt ở góc trên bên phải mỗi sheet, ngay sau cột cuối có dữ liệu nên không che số liệu. Áp dụng cho mọi file .xlsx xuất ra và file Excel đính kèm email. File mẫu dùng để nạp lại (số dư đầu kỳ, danh mục, mẫu gán mã tài sản, GL Journal) không chèn logo.
  - **PDF:** logo ở góc trên bên phải trang đầu (biên bản đối chiếu tạm ứng, báo cáo rủi ro).
  - **Email:** logo hiển thị ở đầu thư (ảnh nhúng, không bị chặn như ảnh liên kết).

## v4.93.0 – 10/11/2026
- **Biên bản đối chiếu tạm ứng có 2 loại** (chọn ở chi tiết nhân viên và trong hộp gửi email; áp dụng cho PDF, Excel, xem trước và nội dung email):
  - **Tổng hợp:** bảng theo từng **đề nghị tạm ứng** (số đề nghị, ngày, nội dung, số tạm ứng, đã hoàn / quyết toán, còn phải hoàn). Chỉ gồm đề nghị còn số dư; bỏ đề nghị có công nợ bằng 0.
  - **Chi tiết:** mọi đề nghị tạm ứng, kể cả đề nghị đã hoàn ứng hết (công nợ bằng 0), kèm từng bút toán tạm ứng / hoàn ứng của đề nghị.
  - Tổng "Còn phải hoàn" khớp số dư cuối kỳ của nhân viên.

## v4.92.1 – 10/11/2026
- Công nợ tạm ứng: nút **👁 Xem trước PDF** mở biên bản đối chiếu trong cửa sổ xem PDF của ứng dụng (phóng to / thu nhỏ, in, tải về), không cần lưu file.
  - Có ở màn hình chi tiết nhân viên.
  - Có trong hộp gửi email: xem trước biên bản của người đầu tiên, dùng đúng tên Kế toán / CFO vừa nhập, trước khi gửi hàng loạt.

## v4.92.0 – 10/11/2026
- **File xuất và email theo ngôn ngữ giao diện:** khi chọn **EN**, mọi file xuất ra đều tự dịch sang tiếng Anh.
  - Áp dụng cho Excel (mọi báo cáo, biểu mẫu Giám sát tài chính / Đầu tư ra nước ngoài / Kế hoạch năm, CĐPS, biên bản đối chiếu…), Word (xác nhận công nợ 331), PDF (biên bản đối chiếu tạm ứng, báo cáo rủi ro) và email gửi đi (tiêu đề, nội dung, file đính kèm).
  - Phần được dịch: tiêu đề báo cáo, tên cột, tên sheet, nhãn chỉ tiêu, phần ký.
  - **Dữ liệu (tên đối tượng, diễn giải, nội dung người dùng nhập) giữ nguyên.**
  - Mẫu thư đối chiếu tạm ứng mặc định bằng tiếng Anh khi chọn EN.
  - Từ điển thêm `i18n_en2.js` (~400 mục cho file xuất).

## v4.91.0 – 10/11/2026
- **Giao diện tiếng Anh:** nút **VI / EN** trên thanh trên cùng (cạnh nút sáng / tối) chuyển ngôn ngữ; lựa chọn được nhớ.
  - Dịch tự động toàn bộ văn bản hiển thị theo từ điển `i18n_en.js`: menu, tiêu đề và mô tả trang, tab, nút, nhãn ô lọc, tiêu đề cột, thẻ số liệu, hộp thoại, thông báo.
  - Dữ liệu (tên đối tượng, diễn giải, nội dung người dùng nhập) giữ nguyên.
  - Câu mô tả dài chưa có trong từ điển được dịch theo cụm từ (có thể còn lẫn tiếng Việt) – bổ sung dần vào `i18n_en.js`.

## v4.90.0 – 09/11/2026
- **Công nợ tạm ứng – gửi đối chiếu qua email:** mỗi nhân viên còn nợ nhận một thư riêng, đính kèm **biên bản đối chiếu Excel + PDF**.
  - Biên bản gồm thông tin người tạm ứng, số dư đầu kỳ / tạm ứng / hoàn ứng / cuối kỳ, chi tiết khoản còn treo, ô xác nhận đồng ý / không đồng ý.
  - **3 chữ ký:** Người tạm ứng · Kế toán · Giám đốc tài chính (CFO).
  - Trong hộp gửi email nhập tên Kế toán, CFO và email CC (được nhớ cho lần sau); tick "Đính kèm PDF".
  - Sau khi gửi, trạng thái chuyển "Đã gửi đối chiếu".
- Chi tiết nhân viên có thêm nút **📑 Biên bản PDF** để xuất / in biên bản đối chiếu.

## v4.89.2 – 09/11/2026
- Tài sản & khấu hao:
  - **Sửa lỗi tiêu đề bảng** bị chồng chữ khi cuộn (tiêu đề 2 tầng) → 1 tầng: NG / HM / GTCL đầu kỳ, tăng, giảm, cuối kỳ.
  - Thêm cột **Khoản mục chi phí** cho từng tài sản. Lấy theo khoản mục (Type of cost) có số tiền lớn nhất trên bút toán khấu hao (Có 214); tài sản chưa khấu hao thì lấy theo bút toán ghi tăng 211/213.
  - Chế độ xem mới **Theo khoản mục chi phí**: số tài sản, nguyên giá, hao mòn, GTCL, khấu hao trong kỳ của từng khoản mục. Nhấn đúp một khoản mục để xem danh sách tài sản của khoản mục đó.
  - Ô tìm kiếm tìm được cả theo khoản mục; file Excel có thêm cột khoản mục.

## v4.89.1 – 09/11/2026
- **Gắn mã tài sản đơn giản như mã vị trí / biển số xe:** ở báo cáo Tài sản & khấu hao, nhấn đúp một dòng (vd "chưa gắn tài sản") để mở danh sách bút toán TK 211/213/214.
  - Tìm theo chứng từ, diễn giải, đối tượng; lọc theo tháng.
  - Tick các dòng (không tick = áp dụng cho cả danh sách đang lọc), chọn mã có sẵn hoặc "Nhập mã mới", rồi bấm **Gắn mã tài sản**.
  - Có nút trả về giá trị gốc. Báo cáo tự cập nhật khi đóng.
- Báo cáo tài sản lọc kỳ theo tháng hạch toán (trước đây theo ngày), khớp với danh sách bút toán và sổ cái.

## v4.89.0 – 09/11/2026
- **Nạp mã tài sản từ Excel** (ở trang Điều chỉnh dữ liệu và trang Tài sản & khấu hao):
  - **Mẫu gán mã tài sản:** xuất các dòng TK 211/213/214 (chọn được thêm 241…) chưa có mã tài sản trong kỳ, đủ thông tin số chứng từ, line, ngày, TK, số tiền, đối tượng, diễn giải, kèm cột "Mã tài sản" để trống.
  - **Nạp mã tài sản từ Excel:** đọc file có cột "Số chứng từ" và "Mã tài sản" (bắt buộc), cùng Line / Ngày / TK / Số tiền / Ghi chú (tuỳ chọn) để khớp chính xác. Chọn chỉ điền dòng còn trống hoặc ghi đè.
  - Báo kết quả gồm số bút toán đã gán và danh sách dòng không khớp.
  - Mã được lưu như điều chỉnh (không sửa dữ liệu gốc, có lịch sử, bỏ được).

## v4.88.1 – 09/11/2026
- **Điều chỉnh dữ liệu** thêm trường **Mã tài sản (Asset)**, dùng giống biển số xe / mã vị trí:
  - Tìm bút toán (vd TK 211, 214, 241 + diễn giải / chứng từ), tick các dòng, chọn "Mã tài sản", nhập hoặc chọn mã, bấm Áp dụng.
  - Không sửa dữ liệu gốc; có lịch sử và bỏ điều chỉnh được.
  - Lọc "Chỉ dòng đang trống" để tìm bút toán chưa gắn tài sản.
- Báo cáo **Tài sản & khấu hao** ưu tiên mã tài sản đã điều chỉnh, sau đó mới đến cột Asset của file gốc.

## v4.88.0 – 08/11/2026
- **Trường Asset (tài sản):** trước đây không được đọc khi nạp nên dữ liệu chưa có. Từ bản này:
  - Khi nạp file hạch toán, tự đọc cột **Asset** (chấp nhận các tên Asset / Asset Name / A_Asset_ID / Tài sản…).
  - Dữ liệu đã nạp: dùng **Quản lý dữ liệu → Bổ sung thông tin**, chọn lại file gốc để điền Asset (không cần nạp lại).
- Báo cáo mới **Tài sản & khấu hao** (nhóm Kết quả & báo cáo), lập theo từng tài sản:
  - Số liệu: nguyên giá TK 211/213 (đầu kỳ, tăng, giảm, cuối kỳ), hao mòn luỹ kế 214, giá trị còn lại đầu / cuối kỳ, khấu hao trong kỳ (Có 214 / Nợ chi phí), tỷ lệ khấu hao năm, TK chi phí, ngày ghi tăng.
  - Bộ lọc: có / không khấu hao, đã khấu hao hết, GTCL âm.
  - Dòng "chưa gắn tài sản" và đối chiếu sổ cái.
  - Xuất Excel gồm sổ TSCĐ, khấu hao theo tháng, đối chiếu.

## v4.87.0 – 08/11/2026
- Module mới **Giám sát tài chính** (nhóm Kết quả & báo cáo) theo bộ biểu mẫu giám sát Tổng công ty (chỉ các sheet hiện). Chọn từ tháng – đến tháng, hạn thanh toán. Xuất 1 file Excel gồm 13 sheet.
  - **7.1 Công nợ phải thu:** tổng hợp theo 12 nhóm công nợ (đầu kỳ, cuối kỳ, chưa đến hạn, quá hạn < 6T / 6T–1N / 1–2N / 2–3N / ≥ 3N, khó đòi đầu kỳ / cuối kỳ), PL01.1 chi tiết theo đối tượng, PL01.2 danh sách nợ khó đòi.
  - **PL02 phân tích 1311 / 1388 / 1411:** tổng hợp theo nhóm và 3 sheet chi tiết 131_D, 138_D, 141_D.
  - **7.2 Công nợ phải trả:** tổng hợp theo 11 nội dung (hàng hóa VTTB, kết nối trong nước / quốc tế, vay, thuế, người lao động, khác…) và PL03 chi tiết theo đối tượng.
  - **7.3 Hàng tồn kho:** tổng hợp theo phân loại (vật tư giao thầu, ứng cứu thông tin, CIP, sim kit, thẻ cào, thiết bị đầu cuối…) và PL03.1 chi tiết mặt hàng (số lượng, giá trị đầu kỳ / nhập / xuất / tồn, tuổi tồn ≤ 6T … > 3N). Đối chiếu sổ cái từng TK.
  - **7.4 Đầu tư lên tài sản:** số dư đầu / cuối tháng TK 211, 213, 241, 152, 151. Điều chỉnh tăng / giảm và tỷ giá nhập tay. Tính giá trị đầu tư phát sinh và luỹ kế (bản tệ, USD).
  - **7.7 Thuế phí:** 4 nhóm theo mẫu (cơ quan thuế, khấu trừ tại nguồn, cơ quan quản lý, bảo hiểm). Gồm phải nộp, đã nộp, còn phải nộp: luỹ kế đến hết năm trước, cả năm và từng tháng.
  - Số dư công nợ theo **nguyên tắc B01**; có đối chiếu Trial balance theo TK.
  - Thẻ **⚙ Quy tắc phân loại:** sửa được nhóm công nợ phải thu / phải trả, phân loại hàng tồn kho, ánh xạ TK thuế. Mỗi dòng gồm tiền tố TK | biểu thức đối tượng hoặc mặt hàng | nhóm.

## v4.86.2 – 08/11/2026
- Đầu tư ra nước ngoài – **Mẫu 05 nợ khó đòi** (quá hạn ≥ 6 tháng, TT48) theo nguyên tắc xếp chiều theo thời điểm:
  - Chỉ tính cho đối tượng / TK **đang dư Nợ tại đúng thời điểm đó**. Với TK lấy số dư ròng, chỉ tính khi TK dư Nợ ròng.
  - Thêm cột **nợ khó đòi đầu kỳ** bên cạnh cuối kỳ, có cả trên màn hình và trong Excel. Đầu kỳ này khớp cuối kỳ của kỳ trước.
  - Bảng mới **"Nợ khó đòi so với dự phòng đã trích"** (B01 mã 137, TK 2293), đầu kỳ và cuối kỳ, kèm phần chưa trích dự phòng.

## v4.86.1 – 08/11/2026
- Đầu tư ra nước ngoài – **Mẫu 02 "Trong đó: Nợ quá hạn"** theo cùng nguyên tắc xếp chiều theo thời điểm:
  - Tuổi nợ (FIFO, quá hạn ≥ 6 tháng) chỉ tính cho đối tượng / TK **đang dư Có tại thời điểm đó**. Đối tượng đã chuyển sang dư Nợ thì phần quá hạn = 0.
  - Cột **"Đầu năm"** tính tại 31/12 năm trước, trước đây lấy nhầm đầu kỳ báo cáo. Khớp với cuối kỳ của báo cáo năm trước.
  - Lấy từ Mẫu 03 mục I–III (công nợ phải trả), không gồm quỹ 353.

## v4.86.0 – 08/11/2026
- Đầu tư ra nước ngoài – **Mẫu 03 / 05 lấy số theo đúng nguyên tắc B01, khớp BCTC cả đầu kỳ và cuối kỳ:**
  - **TK lưỡng tính** (13111, 138812, 33111, 33121): mỗi đối tượng được xếp theo chiều số dư **tại từng thời điểm**. Ví dụ đầu quý dư Có, cuối quý dư Nợ: ở mẫu phải trả đầu kỳ có số, cuối kỳ = 0; ở mẫu phải thu đầu kỳ = 0, cuối kỳ có số.
  - **TK công nợ khác** (131 / 331 khác, 136, 336, 138, 141, 244, 338, 344, 353): xếp theo chiều số dư ròng của từng TK chi tiết tại từng thời điểm, liệt kê các đối tượng của TK đó.
  - Mẫu 03 thêm mục III "Phải trả khác" (mọi TK công nợ khác dư Có) và IV "Quỹ 353". Mẫu 05 mục III gồm 138812 dư Nợ và mọi TK công nợ khác dư Nợ (14121 ở Mẫu 04).
  - Bảng **đối chiếu B01 có cả đầu kỳ và cuối kỳ**: mã 311, 312, 316 + 319, tổng nợ phải trả; mã 131, 132, 133 + 136, tổng phải thu. Đầu kỳ = số dư cuối tháng trước kỳ báo cáo.

## v4.85.4 – 08/11/2026
- Đầu tư ra nước ngoài – Mẫu 03 / 05: thêm bảng **TK công nợ còn số dư nhưng không thuộc mẫu nào**. Liệt kê mọi TK chi tiết nhóm 131, 136, 138, 141, 244, 331, 336, 338, 344, 353 còn số dư trên TB nhưng nằm ngoài danh sách của 2 mẫu, kèm ghi chú (vd 1412 → Mẫu 04), để không sót số dư. Có cả trên màn hình và trong file Excel.

## v4.85.3 – 08/11/2026
- Đầu tư ra nước ngoài – Mẫu 03 / 05: bảng đối chiếu Trial balance có thêm dòng **"131 khác (ròng)"** và **"331 khác (ròng)"**, tức các TK 131 / 331 chi tiết ngoài 13111, 33111, 33121. Mỗi dòng ghi số TK, số dư TB, tổng ròng, chênh lệch và phần dư đúng / ngược chiều.

## v4.85.2 – 08/11/2026
- Thuyết minh B09 **V.5 / V.17:** số đầu kỳ và cuối kỳ của từng TK xếp chiều độc lập như B01, nên tổng đầu kỳ khớp B01 (mã 133 + 136; mã 316 + 319). TK đổi chiều số dư trong kỳ được ghi chú ngay trên dòng và để trống cột phát sinh.

## v4.85.1 – 08/11/2026
- **Thuyết minh B09** theo nguyên tắc B01 mới, tổng các mục khớp đúng B01:
  - **V.3, V.4, V.12, V.13** (top 10): 13111, 33111, 33121 liệt kê theo đối tượng (ghi rõ TK). Các TK 131 / 331 chi tiết khác là một dòng "số dư ròng".
  - **V.5** = B01 mã 133 + 136: TK công nợ khác có dư Nợ ròng, cộng 138812 dư Nợ theo đối tượng. 14121 đã chuyển sang mục hàng tồn kho.
  - **V.17** = B01 mã 316 + 319: TK có dư Có ròng, cộng 138812 dư Có theo đối tượng.

## v4.85.0 – 08/11/2026
- **Báo cáo tài chính (B01) – nguyên tắc trình bày công nợ mới:**
  - TK theo dõi **lưỡng tính** 138812, 13111, 33111, 33121: tách dư Nợ / dư Có **theo từng đối tượng của chính TK đó**.
  - Các TK công nợ khác (131x, 331x, 136, 336, 138, 141, 244, 338…): **số dư ròng từng TK chi tiết**. Dư Nợ vào tài sản, dư Có vào nợ phải trả; không tách theo đối tượng.
  - **14121 tạm ứng vật tư** chuyển sang **Hàng tồn kho** (B01 mã 140, B09 mục V.7, B03 gián tiếp mã 10). Không còn tính vào phải thu.
- Đầu tư ra nước ngoài – Mẫu 03 / 05 theo cùng nguyên tắc: dòng theo đối tượng cho 4 TK lưỡng tính, dòng số dư ròng cho các TK 131 / 331 chi tiết khác, nên tổng khớp B01 mã 131, 132, 311, 312.
- **CĐPS và CĐPS theo đối tượng tô màu cho dễ đọc:**
  - Mỗi nhóm cột đầu kỳ / phát sinh / cuối kỳ có nền riêng; số Nợ màu xanh, số Có màu cam.
  - Các dòng cùng một đối tượng được nhóm bằng dải màu xen kẽ; TK lưỡng tính có nhãn "2 chiều".
  - File Excel CĐPS theo đối tượng cũng tô dải màu theo đối tượng.

## v4.84.0 – 08/11/2026
- Đầu tư ra nước ngoài – **Mẫu 04 hàng tồn kho**: chi tiết theo **mã đối tượng** (đối tượng phía Nợ / Có của TK kho) × TK × mặt hàng, không còn theo kho. Ví dụ với 1412 xem được từng người tạm ứng còn tồn hàng nào, giá trị bao nhiêu, tuổi bao lâu.
- **Mẫu 01:** thuế TNDN hoãn lại lấy từ TK 8212, cộng thêm bút toán 821 đối ứng 243/347 (khi đơn vị không tách 8212). Thuế hiện hành = tổng 821 − hoãn lại.
- **Mẫu 03 và 05:** thêm bảng **đối chiếu Trial balance** cho từng TK:
  - Số dư trên CĐPS so với tổng số dư ròng của mọi đối tượng, kèm chênh lệch.
  - Tách phần dư đúng chiều (đưa vào báo cáo) và dư ngược chiều (thuộc mẫu còn lại). Có cả trên màn hình và trong file Excel.

## v4.83.1 – 08/11/2026
- Kế hoạch năm – PL06: thêm dòng **TFU** (Telemor Fintech) là đơn vị con của VTL. Giao dịch với TFU tự vào dòng này; dòng VTL = số của VTL + TFU.

## v4.83.0 – 08/11/2026
- Module mới **Kế hoạch năm** (nhóm Kết quả & báo cáo) theo mẫu kế hoạch Tập đoàn. Chọn từ tháng – đến tháng; xuất Excel đúng bố cục mẫu (sheet PL01 và PL06).
- **PL01 – chỉ tiêu tài chính**
  - Số thực hiện tự lấy theo tháng, cộng lên quý và năm, kèm TH cả năm trước:
    - Doanh thu SP kinh tế, doanh thu tài chính, thu nhập khác.
    - Chi phí NVL/giá vốn, khấu hao, lương, BHXH, dịch vụ mua ngoài, lãi vay, lỗ CLTG, chi phí khác (theo cặp TK). Lợi nhuận khớp B02.
    - Thuế TNDN, phân phối lợi nhuận (Nợ 421), nộp NSNN (Nợ 333 / Có tiền), chi phí nội bộ (đối tác nội bộ Tập đoàn).
    - Tổng tài sản, TSCĐ, nợ phải thu, VCSH, nợ phải trả (B01 cuối tháng); dự phòng 2293/2294.
    - EBITDA, ROE, ROA, nợ/VCSH.
  - KH năm và KH năm sau nhập tay theo tháng; dòng tổng tự tính. Có ghi chú và so sánh TH/TH năm trước, TH/KH.
- **PL06 – giao dịch nội bộ Tập đoàn**
  - Số TH theo kỳ chọn, chia mua (hàng để bán / xây lắp / TSCĐ-CCDC-trả trước / KHCN / dịch vụ), bán (doanh thu, 3387), chia và nhận cổ tức.
  - Mỗi đơn vị trong danh mục đối tượng (loại NB) tự ánh xạ vào dòng mẫu; đơn vị chưa ánh xạ thì chọn dòng bằng tay.
  - KH năm sau nhập theo 4 quý; cả năm tự cộng.
- **Nạp KH từ file mẫu:** đọc số kế hoạch PL01 (KH năm, KH năm sau, ghi chú) và PL06 (4 quý) từ file Excel mẫu.

## v4.82.0 – 08/11/2026
- Báo cáo quản trị mới **Đầu tư ra nước ngoài** (nhóm Kết quả & báo cáo), theo biểu mẫu giám sát của Tổng công ty. Chọn kỳ: tháng / quý / 6 tháng / 9 tháng / năm / tuỳ chọn. Xuất Excel đủ 6 mẫu, có định dạng và công thức.
  - **Mẫu 01** – SXKD & tài chính (Tr USD): TH cùng kỳ 2 năm trước, năm trước và năm nay lấy từ KQKD (thuế TNDN tách hiện hành / hoãn lại 8212). Cột **KH** và số thuê bao nhập tay, lưu theo kỳ. Có tỷ lệ biến động.
  - **Mẫu 02** – chỉ tiêu tài chính cuối kỳ / đầu năm lấy từ B01-DN. Bổ sung dòng trả trước người bán, phải thu khác, XDCB dở dang. Nợ quá hạn lấy từ mẫu 03.
  - **Mẫu 03** – nợ phải trả theo đối tượng: dư Có 331, 131 (người mua trả trước), 138812, 3388, 353. Có đầu kỳ / tăng / giảm / cuối kỳ, quá hạn theo năm (6 tháng–1 năm, 1–2, 2–3, ≥ 3 năm; FIFO, hạn thanh toán mặc định 30 ngày hoặc theo ngày đến hạn). Đối chiếu với B01 mã 311, 312.
  - **Mẫu 04** – hàng tồn kho 152, 153, 156, 151, 1412 theo TK × kho × mặt hàng (1412 theo đối tượng): số lượng và giá trị đầu kỳ / nhập / xuất / cuối kỳ, phân loại thời gian lưu kho (hạn lưu kho chọn được). Đối chiếu sổ cái từng nhóm.
  - **Mẫu 05** – nợ phải thu theo đối tượng: dư Nợ 131 (1311, 1317), dư Nợ 331 (trả trước người bán), số dư ròng 138811, 13888, 1411. Tuổi nợ theo mẫu (trong hạn, < 3 tháng … ≥ 3 năm), nợ khó đòi (quá hạn ≥ 6 tháng). Đối chiếu B01 mã 131, 132.
  - **Mẫu 06** – danh sách quy trình, quy chế: nạp từ file biểu mẫu (sheet có cột "Tên văn bản"), sửa trực tiếp, thêm / xoá dòng, tick **hết hiệu lực**. Văn bản đã qua ngày hết hiệu lực được cảnh báo, đánh dấu nhanh một lần.

## v4.81.0 – 08/11/2026
- Phân tích ledger: dòng **Khớp** hiện ngay **↔ các chứng từ đang khớp cùng** (kèm số tiền) ở cột Cách khớp – kể cả dòng tổng chứng từ; bấm tên chứng từ để lọc nhanh chứng từ đó.
- Ô tìm trên bảng nhận **nhiều chứng từ cách nhau dấu phẩy** (vd `VTLMN23120006, VTL_HOBT23120091, VTL_HOBT23120090`) → hiện cùng lúc để so và khớp lại.
- Khớp lại: tick các chứng từ (kể cả chứng từ đang thuộc nhóm khớp khác) → **✅ Khớp các chứng từ đã chọn**; phần mềm báo sẽ tách khỏi nhóm cũ, phần còn lại của nhóm cũ được phân tích lại tự động.

## v4.80.1 – 08/11/2026
- Phân tích ledger: nút **✅ Khớp các chứng từ đã chọn** trên thanh tổng luôn hiện khi chọn từ 2 dòng (tick dòng tổng chứng từ A và B) – cân thì khớp ngay, chưa cân thì hỏi lại.

## v4.80.0 – 08/11/2026
- Phân tích ledger: **🕵 Rà sai TK / đối tượng** – với các dòng chưa khớp / cần phân tích (theo bộ lọc đang xem), tìm bút toán **ngược chiều cùng số tiền** trong cửa sổ thời gian nhưng **cùng tài khoản – khác đối tượng** (nghi nhân viên chọn sai đối tượng) hoặc **cùng đối tượng – khác tài khoản** (nghi hạch toán sai tài khoản; bỏ qua TK tiền 111–113). Mỗi dòng liệt kê bút toán nghi vấn (chứng từ, ngày, Nợ/Có TK · đối tượng, diễn giải, số tiền); nhấn đúp để mở; **Ghi nhận** → ghi chú vào dòng chưa khớp (“Nghi hạch toán sai đối tượng – đối ứng … ”) và chuyển Cần phân tích để theo dõi / đề nghị điều chỉnh. Hỗ trợ sai số ± theo tham số.

## v4.79.0 – 08/11/2026
Phân tích ledger – tăng tốc thao tác:
- **🔍 Gợi ý chứng từ đối ứng** (nút trên dòng chưa khớp / cần phân tích hoặc phím **G**): liệt kê chứng từ ngược chiều trong cửa sổ thời gian – A ↔ B cùng số tiền, A = B + C, khớp một phần – xếp theo độ giống diễn giải và gần ngày, hiện Nợ − Có sau khi khớp; bấm **Khớp với** là xong.
- **Phím tắt**: ↑/↓ chuyển dòng, Space tick, **K** khớp / **C** cần phân tích / **X** chưa khớp (dòng đang tick hoặc dòng hiện tại), N ghi chú, G gợi ý, Enter mở bút toán / nhóm khớp, Esc bỏ chọn (nút ⌨ xem lại).
- **Mẫu ghi chú nhanh** (Chờ đối tác xác nhận, Hạch toán sai đối tượng, Chuyển kỳ sau…) ở ô ghi chú chung và ô ghi chú từng dòng.
- **⚡ Khớp hàng loạt theo diễn giải**: gom dòng chưa khớp cùng mẫu diễn giải theo tháng (hoặc ≤ 3 tháng) có tổng Nợ − Có = 0 → duyệt và khớp cả loạt.
- **📈 Chưa khớp theo tháng**: số dòng / số tiền treo từng tháng, so với lần phân tích trước; nhấn đúp một tháng để lọc.
- **Shift + click** ô tick để chọn cả dải dòng.
- Tham số **Cửa sổ** khớp (3 / 5 / 6 / 12 tháng) và **Sai số ±** (vd 0.05 USD làm tròn / tỷ giá); đổi tham số → tự phân tích lại phần tự động.
- **⚡ Phân tích tất cả đối tượng** của tài khoản (có nút Dừng); danh sách “Đã phân tích” xếp đối tượng còn treo nhiều nhất lên đầu.

## v4.78.0 – 08/11/2026
- Phân tích ledger: **thanh tổng các dòng đang chọn** nổi ở cuối màn hình khi tick dòng (hoặc tick dòng tổng chứng từ = cả chứng từ): số dòng, số chứng từ, **tổng Nợ, tổng Có, Nợ − Có** (xanh ✅ khi cân, đỏ khi lệch); khi cân có nút **Đánh dấu khớp nhóm này** (các dòng chọn thành một nhóm khớp tay); nút ✕ Bỏ chọn.

## v4.77.3 – 08/11/2026
- Phân tích ledger (gom theo chứng từ): **dòng tổng chứng từ tô màu theo nhóm khớp** (viền trái + nền nhạt cùng màu cho các chứng từ cùng nhóm; rê chuột xem mã nhóm); chứng từ chưa khớp / cần phân tích giữ nền đỏ / vàng.

## v4.77.2 – 08/11/2026
- Phân tích ledger: tick **Gom theo chứng từ** nay luôn gom (kể cả khi sắp xếp Theo nhóm khớp – các chứng từ cùng nhóm khớp xếp liền nhau); bỏ tick để xem từng dòng tô màu theo nhóm.

## v4.77.1 – 08/11/2026
- Phân tích ledger – **chỉ khớp khi tổng cả chứng từ khớp**: chứng từ nào có một phần dòng đã khớp / sửa tay / nằm ngoài phần phân tích thì không được dùng để tự khớp (B0, B1, B2) – không còn trường hợp một phần chứng từ A khớp với một phần hoặc cả chứng từ B. Kết quả tự động cũ được phân tích lại một lần.

## v4.77.0 – 08/11/2026
- Phân tích ledger – **viết lại nguyên tắc tự khớp theo chứng từ** (không còn tách lẻ từng dòng của một chứng từ để ghép với nơi khác, bỏ các bước ghép theo diễn giải / tổ hợp nhiều dòng dễ khớp sai):
  - B0: chứng từ tự cân (Nợ = Có trong cùng chứng từ).
  - **B1**: tổng chứng từ A = tổng chứng từ B ngược chiều, **trong vòng 5 tháng** (ưu tiên cùng diễn giải, gần ngày).
  - **B2**: chứng từ A + chứng từ B + chứng từ C = 0 (vd A Có = B Nợ + C Nợ), **trong vòng 5 tháng**.
  - Còn lại: bù trừ FIFO → Cần phân tích; còn treo → Chưa khớp.
- Kết quả tự động cũ được phân tích lại một lần theo nguyên tắc mới (giữ dòng sửa tay và ghi chú).

## v4.76.2 – 08/11/2026
- Bản build lại có đủ cột **Liên kết chứng từ (khớp với)** trong Excel ledger (bản 4.76.1 thiếu thay đổi này).

## v4.76.1 – 08/11/2026
- Xuất Excel ledger: thêm cột **Liên kết chứng từ (khớp với)** – với mỗi dòng khớp, liệt kê các chứng từ khác cùng nhóm khớp kèm số tiền (vd “↔ VTL_HOBT26100064 (+15,840)”), hoặc “tự cân trong chứng từ”.

## v4.76.0 – 08/11/2026
- Phân tích ledger – cửa sổ nhóm khớp: dòng **Liên kết chứng từ** cho biết chứng từ nào khớp với chứng từ nào (chứng từ ghi Có −số tiền ↔ chứng từ ghi Nợ +số tiền, chứng từ tự cân); mục **➕ Thêm dòng khác vào nhóm**: danh sách dòng chưa khớp / cần phân tích của cùng tài khoản – đối tượng (tìm theo chứng từ / diễn giải / số tiền, nhấn đúp xem bút toán gốc), tick để thấy Nợ − Có của nhóm sau khi thêm, bấm Thêm → cả nhóm được khoá là khớp tay.

## v4.75.0 – 08/11/2026
- Phân tích ledger: **nhấn đúp một dòng Khớp** → cửa sổ liệt kê **tất cả bút toán cùng nhóm khớp** (kể cả ngoài kỳ đang xem) với Nợ − Có của nhóm; điều chỉnh ngay: **bỏ dòng đã chọn khỏi nhóm** (→ Chưa khớp; phần còn lại nếu không cân cũng chuyển Chưa khớp), chuyển dòng sang Cần phân tích, **huỷ cả nhóm**, hoặc **✅ xác nhận nhóm khớp đúng** (khoá lại, không bị phân tích tự động thay đổi). Nhấn đúp dòng trong cửa sổ để xem bút toán gốc. Dòng chưa khớp / cần phân tích nhấn đúp vẫn mở bút toán gốc.

## v4.74.1 – 07/11/2026
- Phân tích ledger: lọc trên kết quả đã phân tích **theo khoảng ngày** (Lọc ngày từ – đến) và **ô tìm** chứng từ / diễn giải / ghi chú / mã nhóm – không phải phân tích lại; kết hợp được với lọc tình trạng, cách khớp, sắp xếp, xuất Excel theo đúng phần đang lọc; nút ✕ Bỏ lọc.

## v4.74.0 – 07/11/2026
- Phân tích ledger – **sửa thứ tự tự khớp** theo đúng nghiệp vụ: (1) cùng chứng từ Nợ = Có → (2) **theo chứng từ**: tổng một chứng từ = chứng từ ngược chiều (ưu tiên cùng nội dung diễn giải, gần ngày) → (3) một khoản = tổng nhiều dòng gần ngày / cùng diễn giải → (4) **sau cùng mới ghép từng dòng theo số tiền** → nhóm tham chiếu / diễn giải → FIFO. Trước đây ghép dòng lẻ theo số tiền chạy trước nên các dòng 50 USD của chứng từ VTLMN… bị ghép lẻ với nơi khác, chứng từ không còn khớp được với chứng từ thanh toán VTL_HOBT….
- Kết quả tự động cũ được **phân tích lại một lần** theo thứ tự mới (giữ nguyên dòng sửa tay và ghi chú).

## v4.73.2 – 07/11/2026
- Phân tích ledger: đổi tình trạng bằng ô xổ xuống nay **báo lỗi rõ** nếu không lưu được (trước đây lỗi bị bỏ qua nên tải lại vẫn thấy tình trạng cũ); dòng chưa có trong bảng kết quả đã lưu được tạo mới khi sửa tay thay vì bị bỏ qua.

## v4.73.1 – 07/11/2026
- Xuất Excel ledger **tô màu theo nhóm khớp**: mỗi nhóm khớp một màu nền (8 màu xoay vòng), dòng chưa khớp nền đỏ nhạt, cần phân tích nền vàng nhạt; tiêu đề cột nền cam, cố định dòng tiêu đề, định dạng số, dòng số dư đầu kỳ và dòng TỔNG CỘNG; dòng đối ứng trước kỳ ghi rõ. Khi đang sắp xếp theo nhóm khớp, file cũng xếp các dòng cùng nhóm liền nhau.

## v4.73.0 – 07/11/2026
- Phân tích ledger: Sắp xếp **Theo nhóm khớp** – các dòng khớp với nhau nằm liền nhau dưới một dòng tiêu đề nhóm (mã nhóm, số dòng, cách khớp, Nợ − Có = 0 ✅), mỗi nhóm **một màu** (viền trái + nền nhạt) xen kẽ để dễ phân biệt; nhóm sắp theo ngày phát sinh đầu tiên. Bấm lọc ✅ Khớp tự chuyển sang cách sắp xếp này.

## v4.72.5 – 07/11/2026
- Phân tích ledger (gom theo chứng từ): **bấm** dòng tổng → xổ chi tiết ngay dưới; **nhấn đúp** dòng tổng hoặc dòng chi tiết (số tiền…) → mở bút toán gốc. Khi gom theo chứng từ, bấm tiêu đề cột không sắp xếp lại bảng (trước đây làm dòng chi tiết tách khỏi chứng từ tổng) – dùng ô Sắp xếp.

## v4.72.4 – 07/11/2026
- Xuất Excel ledger: cột xếp đúng thứ tự Số chứng từ · Ngày · Diễn giải · TK Nợ · TK Có · Số tiền Nợ · Số tiền Có · Nợ / Có · **Tình trạng** · **Nhóm khớp** · Cách khớp · Ghi chú (trước đây cột Nợ / Có bị đẩy lên đầu, Tình trạng / Nhóm khớp nằm cuối dễ bị bỏ sót).

## v4.72.3 – 07/11/2026
- Phân tích ledger: giữ **đúng bản chất bút toán** – số tiền âm hiện là số âm ở đúng cột phát sinh gốc (vd Có 33888 −150 hiện ở cột Số tiền Có là −150); cột Nợ / Có = Nợ − Có. Dòng tổng các dòng Khớp: tổng Nợ − tổng Có = 0. Thẻ phát sinh Nợ / Có và dòng gom chứng từ tính theo cùng cách.

## v4.72.2 – 07/11/2026
- Phân tích ledger: sửa cột **Số tiền Nợ / Số tiền Có** với bút toán số tiền âm (vd Nợ 13888 / Có 33888 số tiền −150 thực chất là Nợ 33888 150): nay hiện theo chiều thực tế trên tài khoản nên dòng tổng cộng của các dòng Khớp ra Nợ = Có. Xuất Excel cũng sửa tương tự.

## v4.72.1 – 07/11/2026
- Phân tích ledger: lọc **✅ Khớp** nay hiện kèm các **dòng đối ứng trước kỳ** của các nhóm khớp (chữ xám nghiêng, ghi “dòng trước kỳ – đối ứng của nhóm khớp”) để **tổng Nợ = tổng Có** trên bảng; các bộ lọc khác và thẻ số liệu không tính các dòng này. Tăng giới hạn hiển thị lên 20.000 dòng để dòng tổng cộng đủ.

## v4.72.0 – 07/11/2026
- Phân tích ledger – **“Khớp” phải cân Nợ = Có**: mỗi lần mở báo cáo kiểm tra lại các nhóm khớp tự động đã lưu; nhóm nào không cân (vd mã nhóm trùng của bản cũ, dữ liệu nạp lại) được **phân tích lại** – mỗi dòng chỉ thuộc một nhóm, đã khớp với chứng từ này thì không dùng để khớp chứng từ khác.
- Đánh dấu khớp bằng tay: các dòng chọn cùng lúc thành **một nhóm khớp**; nếu chưa cân thì hỏi lại kèm số lệch. Ô “Đã chọn” hiện **Nợ − Có của các dòng đang tick** (✅ cân khi = 0) để chọn đủ dòng đối ứng trước khi lưu.
- Dòng tiêu đề bảng hiện **“Khớp trong kỳ: Nợ − Có”** và giải thích phần lệch: **đối ứng ngoài kỳ** (dòng khớp nằm trước / sau kỳ đang xem – có nhãn ↔ trên dòng) và **nhóm khớp tay chưa cân** (nhãn ⚠ nhóm lệch).

## v4.71.0 – 07/11/2026
- Phân tích ledger: cột **Tình trạng là ô xổ xuống** ngay trên từng dòng (✅ Khớp / ⚠ Cần phân tích / ❌ Chưa khớp / ↺ Tự động) – chọn là lưu luôn, đổi màu dòng và cập nhật số đếm, không cần tick rồi bấm Lưu. Ở chế độ gom theo chứng từ, ô xổ xuống của dòng tổng đổi tình trạng cho cả chứng từ.

## v4.70.0 – 07/11/2026
- Phân tích ledger: khung **📚 Đã phân tích** – danh sách tài khoản × đối tượng đã phân tích (lần cuối, kỳ, số dòng khớp / cần phân tích / chưa khớp, còn treo, số dư, thanh tiến độ % khớp), bấm để mở lại kết quả đã lưu; trong ô chọn đối tượng, đối tượng đã phân tích có dấu ✓ và ngày phân tích.
- **Gom theo chứng từ**: các dòng cùng số chứng từ gom thành một dòng tổng (số dòng, khoảng ngày, diễn giải của dòng gần nhất, tổng Nợ / Có / Nợ−Có, tình trạng chung, ghi chú), bấm để xổ xuống chi tiết; tick dòng tổng = chọn cả chứng từ.
- **Sắp xếp theo |số tiền|**: khoản âm và dương cùng giá trị nằm cạnh nhau (vd −10,000 và 10,000) để dễ đối chiếu; chứng từ tự cân (Nợ = Có) xếp cuối.

## v4.69.0 – 07/11/2026
- Giao diện: **menu chia 7 nhóm** theo nghiệp vụ (Tổng quan · Công nợ phải thu · Công nợ phải trả · Sổ sách & phân tích · Kết quả & báo cáo · Chi phí quản trị · Danh mục & dữ liệu), bấm tên nhóm để thu gọn / mở (nhớ lựa chọn, nhóm chứa trang đang xem luôn mở); tên menu ngắn gọn một dòng.
- **Thống nhất định dạng số** 1,234,567.89 trên mọi màn hình (trước đây số đếm dùng dấu chấm, số tiền dùng dấu phẩy); ô chọn ngày hiển thị **dd/mm/yyyy**.
- Thẻ số liệu gọn hơn (biểu tượng bên trái, thấp hơn ~40%) để bảng dữ liệu lên cao hơn; dòng hướng dẫn dài thu còn 1 dòng (ⓘ, bấm để xem đủ); cột đối tượng / hợp đồng ở đối chiếu 331 rộng hơn.

## v4.68.0 – 07/11/2026
- Phân tích ledger – thêm luật khớp **một khoản = tổng nhiều dòng ngược chiều gần ngày** (vd chi phí hạch toán 1 dòng ↔ thanh toán nhiều dòng, hoặc ngược lại; khoản có thể là 1 dòng hoặc tổng 1 chứng từ), trong cửa sổ ±120 ngày, thử lần lượt: chuỗi dòng liên tiếp theo ngày → chuỗi các dòng có diễn giải giống → tổ hợp tối đa 20 dòng giống diễn giải / gần ngày nhất.
- Lọc nhanh theo tình trạng bằng nút có số đếm: Tất cả / Chưa xong / Chưa khớp / Cần phân tích / Khớp / **Sửa tay** / **Có ghi chú**; thêm lọc **Cách khớp**.

## v4.67.0 – 07/11/2026
- **Phân tích sổ chi tiết (ledger)** (menu mới): chọn kỳ, tài khoản (vd 33888, 1388, 331 – theo tiền tố) và đối tượng (hoặc tất cả) → bảng: số chứng từ, ngày, diễn giải, TK Nợ, TK Có, số tiền Nợ, số tiền Có, **Nợ / Có** (Nợ dương, Có âm), **tình trạng** (Khớp / Cần phân tích / Chưa khớp), cách khớp + mã nhóm khớp, **ghi chú** (sửa trực tiếp, tự lưu).
- Tự đánh giá tình trạng theo thứ tự: (1) cùng chứng từ Nợ = Có, (2) cặp đúng số tiền (ưu tiên cùng tham chiếu / gần ngày), (3) tổng một chứng từ = chứng từ ngược chiều (vd ghi nhận nhiều dòng ↔ một lần chi), (4) nhóm cùng số tham chiếu / cùng diễn giải có tổng = 0 → **Khớp**; phần còn lại bù trừ FIFO → **Cần phân tích**; còn treo → **Chưa khớp** (kèm số còn treo).
- **Kết quả tự lưu**: lần sau cùng tài khoản + đối tượng chỉ phân tích dòng mới và dòng chưa khớp; dòng sửa tay (tình trạng / ghi chú) không bị ghi đè; có “Phân tích lại từ đầu”. Lọc theo tình trạng, bấm mã nhóm để xem các dòng cùng nhóm, nhấn đúp xem chứng từ, xuất Excel.

## v4.66.0 – 07/11/2026
- Công nợ phải thu (1388 / 131): **🛡 khoản đặc biệt – chắc chắn thu được, không tính quá hạn**. Trong sổ chi tiết đối tượng (thẻ Khoản còn nợ): nhập **lý do** + **ngày dự kiến thu** rồi áp dụng cho **các khoản đã tick** hoặc **cả đối tượng**; bỏ được. Khoản đặc biệt vẫn hiện tuổi nợ nhưng không cộng vào “Quá hạn”, tô xanh; **quá ngày dự kiến thu** mà chưa thu → tự tính quá hạn lại và cảnh báo đỏ. Thẻ Quá hạn hiện số miễn quá hạn và số quá ngày cam kết; danh sách có nhãn 🛡 / ⚠ và bộ lọc “Có khoản đặc biệt”, “Khoản đặc biệt đã quá ngày dự kiến thu”.

## v4.65.0 – 06/11/2026
- Công nợ phải thu (trước là “Công nợ 138811 / 138812”): ô **Tài khoản** thêm **1388 (tất cả TK con)** và **131 – Phải thu khách hàng**; FIFO / tuổi nợ, đánh dấu bút toán ghi sai đối tượng, chuyển sang đối tượng đúng dùng chung cho các TK này.
- Bảng **⚠ Nghi trùng tên khác mã**: nhóm các đối tượng có tên giống nhau hoặc gần giống (bỏ mã, dấu, Lda / Unip / S.A / Corp…, phần trong ngoặc) nhưng khác mã, kèm số dư từng mã và tổng nhóm – nhấn đúp để mở sổ chi tiết, đánh dấu bút toán chọn sai đối tượng và chuyển về mã đúng.

## v4.64.2 – 06/11/2026
- Đối chiếu 331 – ô **Hiện** thêm 2 lựa chọn: **Tổng số dư = 0 nhưng còn dư theo hợp đồng** (nghi nhân viên chọn sai hợp đồng khi thanh toán – cần chuyển hợp đồng) và **Tổng số dư khác 0** (đối tượng thật sự còn nợ / ứng trước).

## v4.64.1 – 06/11/2026
- Đối chiếu 331 – sửa theo diễn giải: thêm ô **Chỉ hiện dòng lệch diễn giải** (chỉ còn các dòng có gợi ý để kiểm tra) và nút **↪ chuyển** ngay trên từng dòng để chuyển riêng dòng đó về hợp đồng ghi trong diễn giải.

## v4.64.0 – 06/11/2026
- Đối chiếu 331 – chi tiết: **sửa hợp đồng theo diễn giải**. Dòng có diễn giải nhắc số hợp đồng (thuộc danh sách hợp đồng của đối tượng) khác với hợp đồng nhân viên đã chọn được đánh dấu “⚠ theo diễn giải: …”. Nút **☑ Tick dòng lệch diễn giải** và **✔ Sửa theo diễn giải (dòng đã tick)** – mỗi dòng chuyển về đúng hợp đồng ghi trong diễn giải của nó (xác nhận trước khi lưu, lưu ở điều chỉnh dữ liệu, có thể trả về hợp đồng gốc).

## v4.63.1 – 06/11/2026
- Sửa lỗi đối chiếu 331: hợp đồng có **khoảng trắng thừa ở cuối mã** (vd “…Promotion Telemor image ”) có số dư nhưng nhấn đúp không ra giao dịch (sheet Detail của Excel cũng trống) – nay chuẩn hóa mã hợp đồng.
- Nhấn đúp theo ô (danh sách và bảng hợp đồng trong chi tiết): **Đầu kỳ** → chỉ giao dịch trước kỳ tạo số dư đầu kỳ; **Phát sinh Có** / **Phát sinh Nợ** → chỉ phát sinh Có / Nợ trong kỳ; **Cuối kỳ** → phát sinh Nợ + Có trong kỳ; **tên hợp đồng / đối tượng** → toàn bộ giao dịch đến ngày cuối kỳ. Tiêu đề bảng ghi rõ đang xem phần nào; nút ↺ Xem tất cả.

## v4.63.0 – 06/11/2026
- Đối chiếu 331 – chi tiết hợp đồng: **làm nổi bật khoản còn treo (chưa thanh toán)**. Mỗi hợp đồng ghép khoản phát sinh với khoản thanh toán theo thứ tự: (1) **khớp đúng số tiền**, (2) **theo diễn giải** (thanh toán nhắc số chứng từ / số hóa đơn / mã tham chiếu của khoản phát sinh), (3) **FIFO** cho phần còn lại. Cột **Còn treo** (tô vàng) và **Khớp với** (cách ghép + chứng từ đối ứng); tùy chọn **Chỉ khoản còn treo** kèm số dòng và tổng tiền. Hợp đồng dư Nợ (ứng trước) thì khoản ứng là khoản treo, khoản nhận hàng / hóa đơn là khoản trừ.

## v4.62.0 – 06/11/2026
- Đối chiếu 331: trạng thái đã khớp / chưa khớp **lưu theo tháng phân tích** (tháng của ô “Đến ngày”) – vd tháng 09 đã khớp thì tháng 10 vẫn là “chưa đối chiếu”, kèm gợi ý trạng thái tháng gần nhất trước đó; cửa sổ chi tiết có lịch sử trạng thái theo tháng. Bộ lọc **Trạng thái tháng**: Tất cả / **Ẩn đã khớp** / Đã khớp / Chưa khớp / Chưa đối chiếu; thẻ Đối tượng đếm theo tháng. Trạng thái đã đánh dấu ở bản trước được chuyển sang đúng tháng.

## v4.61.1 – 06/11/2026
- Sửa lỗi Excel đối chiếu 331 báo “Repaired … XML error” khi mở: phần cài đặt in (khổ ngang) bị chèn sai thứ tự trong sheet – nay đúng chuẩn Excel.

## v4.61.0 – 06/11/2026
- Đối chiếu 331: **trạng thái đối chiếu theo đối tượng** – ✅ Đã khớp / ❌ Chưa khớp / chưa đối chiếu, kèm ghi chú (lý do chưa khớp…) và ngày số dư đã đối chiếu. Đánh dấu hàng loạt (tick đối tượng → nút ✅ Đã khớp / ❌ Chưa khớp) hoặc trong cửa sổ chi tiết; cột **Đối chiếu** trong danh sách, bộ lọc **Đối chiếu** (đã khớp / chưa khớp / chưa đối chiếu) và số đếm ở thẻ Đối tượng.

## v4.60.2 – 06/11/2026
- Excel đối chiếu 331: thiết kế lại theo tông màu ứng dụng (tiêu đề cam, khung viền cam nhạt, dòng tổng nền cam nhạt), **cột của đối tác điền sẵn bằng số của công ty** (đầu kỳ, phát sinh, đã nhận, cuối kỳ = công thức) để đối tác chỉ sửa số khác – cột Chênh lệch tự tính; “Currency: USD” canh đúng mép phải bảng; **chân ký** mới: “Confirmed by …”, ngày, Kế toán / Kế toán trưởng mỗi bên, dòng ký tên; in khổ ngang vừa 1 trang.

## v4.60.1 – 06/11/2026
- Đối chiếu 331: **nhấn đúp một dòng hợp đồng** (ở danh sách hoặc bảng hợp đồng trong cửa sổ chi tiết, kể cả “(không có hợp đồng)”) → chỉ hiện giao dịch của đúng hợp đồng đó; nút **↺ Xem tất cả hợp đồng** để quay lại. Nhấn đúp dòng đối tượng vẫn hiện giao dịch mọi hợp đồng còn số dư. Sau khi lưu sửa hợp đồng vẫn giữ hợp đồng đang lọc.

## v4.60.0 – 06/11/2026
- **Đối chiếu công nợ 331 theo hợp đồng** (menu mới): chọn khoảng ngày → danh sách đối tượng × hợp đồng có số dư đầu kỳ, phát sinh Có (phải trả), phát sinh Nợ (trả / ứng), cuối kỳ; **tách số dư phải trả (dư Có) và ứng trước cho NCC (dư Nợ) theo từng hợp đồng** (TK 3311 vừa phải trả vừa cho ứng trước). Lọc: còn số dư / có ứng trước / vừa phải trả vừa ứng trước / có số dư không có hợp đồng.
- Nhấn đúp đối tượng → cửa sổ chi tiết: hợp đồng **còn số dư** (ẩn hợp đồng hết dư, có nút hiện tất cả) và toàn bộ giao dịch của các hợp đồng đó; tick dòng → chọn / nhập **hợp đồng đúng** → Lưu (lưu ở điều chỉnh dữ liệu, không sửa dữ liệu gốc; có “trả về hợp đồng gốc”). Lưu tên đối tác / liên hệ in trên biên bản.
- **Xuất biên bản**: Word xác nhận số dư theo mẫu (số dư phải trả, ứng trước, số dư từng hợp đồng – đã bỏ phần phải thu) và Excel (sheet Summary theo mẫu đối chiếu chỉ phần phải trả + cột để đối tác điền, sheet Detail giao dịch từng hợp đồng trong kỳ có số dư đầu / cuối). Xuất một đối tượng hoặc nhiều đối tượng đã tick (chọn thư mục).

## v4.59.0 – 06/11/2026
- Chi phí theo phòng ban: lựa chọn **Hiển thị: Tổng hợp / Chi tiết theo type of cost**. Chi tiết: mỗi phòng ban × nhóm chi phí tách thành từng dòng type of cost theo tháng, có dòng cộng của phòng ban; nhấn đúp ô của một dòng type of cost → chỉ các bút toán của type of cost đó để điều chỉnh phòng ban. Ô Tìm cũng tìm theo type of cost.

## v4.58.1 – 06/11/2026
- Chi phí theo phòng ban: thêm cột **Type of cost** – mỗi dòng (phòng ban × nhóm chi phí) hiện các type of cost trong kỳ xem kèm số tiền (3 loại lớn nhất, rê chuột xem đủ) để xác định chi phí thuộc phòng ban nào trước khi điều chỉnh.

## v4.58.0 – 06/11/2026
- Đối chiếu hóa đơn – 138812: **🏦 Thu hộ** – quy tắc “mã gạch nợ (Collection code / Payment staff) chứa … → đối tượng ERP thu hộ”. Mặc định **MOSANMM_VTL** (Mosan); hóa đơn Payment khớp quy tắc được tính cho đối tượng thu hộ (vd **Telemor Fintech**) thay vì khách hàng gốc, cả ở bảng đối chiếu lẫn cửa sổ chi tiết (dòng có nhãn 🏦 thu hộ). Có thể thêm nhiều quy tắc.

## v4.57.1 – 06/11/2026
- Map khách hàng: **nhấn đúp một dòng** (chỗ không phải ô chọn / nút) → cửa sổ giao dịch gần nhất của account đó: hóa đơn BCCS (ngày lập, tháng HĐ, số HĐ, shop, nhân viên, loại giao dịch, hợp đồng/ISDN, tiền), hóa đơn phát hành và Payment (ngày nộp, kỳ cước, số HĐ, hợp đồng, dịch vụ, nhân viên thu) – 100 dòng mới nhất mỗi loại, có dòng tổng – để nhận diện khách hàng trước khi map.

## v4.57.0 – 06/11/2026
- **🔎 Tra cứu bút toán ERP** (nút trên thanh đầu trang hoặc **Ctrl+K**): popup tìm bút toán theo ô tìm nhanh mọi trường (gõ nhiều từ = phải chứa tất cả; gõ số = khớp đúng số tiền hoặc chứa số đó) và lọc riêng theo số chứng từ, nội dung, đối tượng công nợ (Nợ/Có), hợp đồng, mã vị trí / trạm, biển số xe, nhân viên nhập, tài khoản, số hóa đơn, đề nghị tạm ứng, khoảng số tiền, khoảng ngày. Kết quả có dòng tổng cộng; nhấn đúp dòng để xem toàn bộ chứng từ (đóng chi tiết quay lại kết quả tìm). Giữ điều kiện tìm lần trước.

## v4.56.2 – 05/11/2026
- Map khách hàng: mỗi dòng có nút **💾 Lưu** – chọn mã ERP xong dòng hiện “● chưa lưu”, bấm Lưu → “✓ đã lưu”. Thêm nút **💾 Lưu tất cả thay đổi (n)** ở hàng Map đồng loạt.

## v4.56.1 – 05/11/2026
- Sửa lỗi **map không lưu**: gõ vào ô “🔍 Gõ để tìm” cạnh danh sách chọn trước đây tự hiện mục đầu tiên như đã chọn nhưng **chưa lưu** (phải nhấn Enter). Nay gõ chỉ lọc danh sách (ô viền vàng = có mục khớp); nhấn **Enter** để chọn mục đầu hoặc mở danh sách và chọn → lưu ngay.
- Nạp lại danh mục khách hàng (DMKH) **không ghi đè** các map đã chọn trong phần mềm.

## v4.56.0 – 05/11/2026
- Đối chiếu hóa đơn – nhấn đúp ô: thêm bảng **🔗 Ghép hóa đơn ↔ bút toán ERP** – ghép từng hóa đơn với từng dòng hạch toán: (1) số hóa đơn nằm trong diễn giải ERP, (2) account trong diễn giải + cùng số tiền, (3) cùng số tiền duy nhất. Trạng thái Khớp / Lệch tiền / Chỉ có hóa đơn / Chỉ có ERP, lọc nhanh bằng nút; dòng lệch xếp lên đầu.
- Mọi bảng trong cửa sổ chi tiết có **dòng TỔNG CỘNG** (tự cộng lại theo dòng đang hiện khi lọc bằng ô tìm).
- Map khách hàng: lọc **Nguồn: BCCS (theo tên khách hàng) / Cước (theo account)**; dòng BCCS có nhãn BCCS; số hóa đơn, tổng tiền, ngày gần nhất của BCCS nay được tính (trước chỉ tính cước).

## v4.55.1 – 05/11/2026
- Sửa dòng tổng cộng cột HĐ BCCS / HĐ Payment.

## v4.55.0 – 05/11/2026
- Đối chiếu hóa đơn – 138812: tách hóa đơn thành 3 cột **HĐ BCCS**, **HĐ Payment (cước)** và **Tổng HĐ** (có ở dòng tổng cộng và file Excel).

## v4.54.1 – 05/11/2026
- Đối chiếu hóa đơn: cột **Nộp tiền** cộng thêm **Có 138811** của đối tượng BC19 (giống phía ghi nhận Nợ 138811 BC19); bảng chi tiết nộp tiền cũng hiện bút toán 138811.

## v4.54.0 – 05/11/2026
- Đối chiếu hóa đơn – 138812: **nộp tiền tách cột riêng** – mỗi ô tháng thêm dòng 💰 nộp tiền (ERP Có 138812) và cột **Nộp tiền** tổng; không tính vào chênh lệch (chênh lệch chỉ so doanh thu hóa đơn ↔ ghi nhận Nợ 138812). Bỏ chế độ so sánh “Thu cước theo ngày nộp ↔ Có 138812”. Nhấn đúp ô: thêm bảng bút toán nộp tiền. Xuất Excel có cột nộp tiền theo tháng.

## v4.53.0 – 05/11/2026
- Đối chiếu hóa đơn: **điều chỉnh hóa đơn BCCS thành số âm** – nhấn đúp ô tháng / tổng → bảng hóa đơn có nút **− Điều chỉnh âm** trên từng dòng BCCS (báo cáo BCCS xuất số dương cho hóa đơn điều chỉnh giảm); bấm **↺ Bỏ âm** để trả lại. Chỉ áp dụng hóa đơn BCCS – hóa đơn cước không điều chỉnh được.

## v4.52.4 – 05/11/2026
- Doanh thu BCCS: **giữ đúng dấu âm** của hóa đơn âm – đọc được số âm dạng `-1,200`, `(1,200)`, `1,200-`, dấu trừ Unicode; giao dịch trả hàng / hủy / hoàn tiền / điều chỉnh giảm (theo Transaction type, Status, Reason) ghi âm nếu file để số dương.
- Nạp lại file BCCS cũ: các hóa đơn âm đã nạp sai thành dương được **tự sửa dấu** (vẫn chặn nhân đôi các hóa đơn còn lại).

## v4.52.3 – 05/11/2026
- Đối chiếu hóa đơn: ô **ngày / tháng** không tải lại khi đang gõ – tab Map: chọn *Thu gần nhất từ – đến* rồi nhấn **Enter** hoặc **🔍 Tìm**; tab Đối chiếu: chọn *Từ tháng – Đến tháng* rồi bấm **Xem** (hoặc Enter).

## v4.52.2 – 05/11/2026
- Map khách hàng: ô tìm **không tải lại khi đang gõ** – gõ xong nhấn **Enter** hoặc bấm **🔍 Tìm**; tải danh mục account nhanh hơn (gộp truy vấn).

## v4.52.1 – 05/11/2026
- Map đồng loạt: khi không tick dòng nào, áp cho các dòng **đang hiện trên bảng** – kể cả khi lọc bằng ô *Tìm trong bảng* (vd gõ “_gftth_” → 424 dòng → map 1 lần). Ô chọn tất cả chỉ tick các dòng đang hiện.

## v4.52.0 – 05/11/2026
- Đối chiếu hóa đơn – tab Map khách hàng: lọc theo **Thu gần nhất từ – đến** (ngày); **Map đồng loạt** – tick dòng (hoặc ô chọn tất cả) rồi chọn mã đối tượng ERP → *Map các dòng*; không tick dòng nào thì áp cho **toàn bộ dòng đang lọc** (vd tìm “polisia” → map 22 account một lần). Có nút *Bỏ map các dòng*.

## v4.51.3 – 05/11/2026
- Đối chiếu hóa đơn – 138812: nhấn đúp ô **Tổng HĐ / Tổng ERP** giờ chỉ hiện hóa đơn và bút toán ERP **trong kỳ đang chọn** (Từ tháng – Đến tháng), không còn lấy toàn bộ lịch sử; nhấn đúp **Tổng ERP** hiện bảng bút toán ERP lên trước.

## v4.51.2 – 05/11/2026
- Đối chiếu hóa đơn – 138812: **chống nạp trùng** – khi nạp bổ sung, nếu file có hóa đơn (số hóa đơn + account; BCCS: số hóa đơn + mã giao dịch) **đã nạp trước đó**, phần mềm **dừng, không nạp dòng nào** và hiện danh sách hóa đơn trùng (sheet, loại, số hóa đơn, khách hàng, tháng, số tiền) để bạn loại khỏi file rồi nạp lại. File chỉ có danh mục khách hàng vẫn nạp / cập nhật bình thường.

## v4.51.1 – 05/11/2026
- Đối chiếu hóa đơn – 138812: tháng so sánh = **tháng / năm trên hóa đơn** (BCCS: cột *Năm_tháng* hoặc *Năm* + *Tháng*; cước phát sinh: *Year_month_Cuoc*), không phụ thuộc ngày lập giao dịch hay ngày nạp file. Nạp lại file BCCS đã nạp trước sẽ tự sửa tháng các dòng cũ. Cách so sánh mặc định: **Doanh thu theo tháng trên hóa đơn ↔ Nợ 138812**.

## v4.51.0 – 05/11/2026
- Đối chiếu hóa đơn – 138812: thêm **doanh thu bán hàng BCCS** (file "Doanh thu theo hóa đơn BCCS": Shop, Staff, Transaction type/code, Date of creation, Before tax, Tax, After tax, Status, Invoice no, Name of customer, ISDN, Contract, Code ERP…).
  - Chỉ lấy giao dịch đã lập hóa đơn (bỏ "Not created invoice"); khách hàng có *Code ERP* hoặc tên dạng "VTL_VEN_043-…" được map sẵn mã ERP, còn lại map ở tab Map (có gợi ý tên).
  - Doanh thu so với ERP = **cước phát sinh** (file thu cước theo hóa đơn, theo kỳ cước) **+ doanh thu BCCS**; chọn nguồn *Cước + BCCS / Chỉ cước / Chỉ BCCS*.
  - Phía ERP = **Nợ 138812 (mọi đối tượng) + Nợ 138811 của đối tượng BC19** (đổi được mã đối tượng 138811 tính thêm).
  - **Nạp bổ sung** bất kỳ lúc nào cho tháng mới / tương lai (cùng nút *Nạp file (bổ sung)*): mọi loại file – danh mục, cước, phát hành, BCCS – nạp chồng, dòng đã có tự bỏ qua (BCCS khoá theo số hóa đơn + mã giao dịch).
  - Chi tiết ô ghi rõ dòng BCCS (shop, nhân viên) và dòng cước.

## v4.50.0 – 05/11/2026
- Đối chiếu hóa đơn – 138812: thêm **báo cáo phát hành hóa đơn** để so với **Nợ 138812** (doanh thu ghi nhận ERP).
  - Nạp cùng nút *Nạp file*: sheet có cột số hóa đơn + account / subscriber + ngày phát hành / kỳ cước (không có "Pay date") được nhận là báo cáo phát hành; tự nhận các cột chưa thuế / thuế / tổng tiền, khách hàng, hợp đồng, dịch vụ. Nạp lại không nhân đôi.
  - Cách so sánh mới (mặc định): **Phát hành hóa đơn theo tháng phát hành ↔ Nợ 138812**, hoặc **theo kỳ cước ↔ Nợ 138812**; tuỳ chọn **Chưa thuế**. Vẫn giữ so sánh thu cước (kỳ cước / ngày nộp).
  - Chi tiết ô: danh sách hóa đơn phát hành (ngày phát hành, kỳ cước, số hóa đơn, thuế, tổng) và bút toán ERP.

## v4.49.0 – 05/11/2026
**Mô-đun mới: Đối chiếu hóa đơn – 138812** (menu Phân tích)
- **Nạp file** Excel nhiều sheet: sheet danh mục khách hàng (cột *Account chuẩn hoá*, *Code ERP*, *Name ERP*, phí tháng…) và sheet báo cáo thu cước theo hóa đơn (*Pay date, Contract no, Subscriber, Customer name, Total amount, Invoice no, Year_month_Cuoc*…); tự nhận theo tên cột, nạp lại không nhân đôi hóa đơn, giữ map đã sửa.
- **Map khách hàng ↔ ERP**: mỗi account gán mã đối tượng ERP của 138812 (một mã ERP có thể nhiều account); chọn trong danh sách đối tượng 138812 trên sổ, **gợi ý theo tên** (bỏ các từ chung như Unip, Lda, Timor…), *Nhận tất cả gợi ý*.
- **Đối chiếu theo tháng × đối tượng**: *Doanh thu* – hóa đơn theo kỳ cước ↔ Nợ 138812; hoặc *Thu tiền* – hóa đơn theo ngày nộp ↔ Có 138812. Mỗi ô hiện hóa đơn / ERP, tô đỏ khi lệch; trạng thái khớp / chênh lệch / có hóa đơn ERP chưa ghi / ERP có không có hóa đơn / account chưa map.
- **Nghi ghi nhầm đối tượng**: liệt kê các cặp cùng tháng – đối tượng A thiếu đúng bằng số đối tượng B thừa – để chuyển bút toán ở mô-đun Công nợ 138811 / 138812.
- Nhấn đúp ô tháng / tổng: danh sách hóa đơn và bút toán ERP tương ứng; xuất Excel (đối chiếu + cặp nghi nhầm).

## v4.48.0 – 05/11/2026
**Mô-đun mới: Công nợ 138811 / 138812 theo đối tượng** (menu Phân tích)
- FIFO theo đối tượng: Nợ 1388x = doanh thu / ghi nợ (thường nhập ngày cuối tháng), Có = nộp / thu tiền (theo ngày thực tế). Số còn nợ = các khoản ghi Nợ gần nhất cộng đủ số dư → tiền nộp trước ngày ghi doanh thu cuối tháng vẫn cân trừ đúng, không bị tính quá hạn sai.
- **Đánh dấu bút toán ghi sai đối tượng** (doanh thu hoặc thu tiền) ngay trong sổ chi tiết, kèm ghi chú: *loại khỏi tuổi nợ* (để trống đối tượng đúng) hoặc *chuyển sang đối tượng đúng* (bút toán được tính cho đối tượng đó). Dữ liệu gốc không bị sửa; danh sách bút toán ghi sai xem / bỏ đánh dấu tập trung.
- Bảng theo đối tượng: đầu kỳ, phát sinh Nợ / Có, cuối kỳ theo sổ, phần ghi sai, số dư tính tuổi nợ, ≤ 30 / 31–60 / 61–90 / > 90 ngày, khoản cũ nhất; lọc còn số dư / quá hạn / số dư âm / có bút toán ghi sai; nhấn đúp số liệu nào mở đúng phần đó; xuất Excel.

## v4.47.2 – 05/11/2026
- Công nợ tạm ứng: **trạng thái đối chiếu lưu theo mã đối tượng** (đã gửi / đã xác nhận / có chênh lệch, ghi chú, số xác nhận). Trạng thái cũ lưu theo nhân viên được tự chuyển sang từng mã đối tượng của người đó. Ở chế độ *Gộp theo nhân viên*, đánh dấu sẽ áp cho mọi mã của người đó và trạng thái hiển thị tổng hợp từ các mã (có chênh lệch → chênh lệch; tất cả xác nhận → đã xác nhận).

## v4.47.1 – 05/11/2026
- Công nợ tạm ứng: mặc định **theo mã đối tượng** – mỗi mã đối tượng công nợ là một dòng, tên giống nhau nhưng mã khác là 2 đối tượng (tuổi nợ, FIFO, backup, đối chiếu tính riêng từng mã). Dòng hiện thêm mã đối tượng dưới tên nhân viên. Muốn xem tổng theo người: ô **Hiển thị → Gộp theo nhân viên (danh mục)**.

## v4.47.0 – 05/11/2026
- **Ô tìm nhanh cho mọi bảng chi tiết, toàn ứng dụng**: mọi bảng trong cửa sổ chi tiết (nhấn đúp) – vd backup money, khoản còn treo, theo đề nghị, sổ chi tiết tạm ứng, sổ công nợ chủ nhà trạm, bút toán vị trí / xe / phòng ban, tài chính… – và các bảng trên trang chưa có ô tìm riêng đều có ô 🔍 phía trên. Gõ nhiều từ (không phân biệt hoa thường / dấu) → chỉ còn dòng chứa đủ các từ, hiện "x / y dòng"; Esc để xoá.

## v4.46.4 – 05/11/2026
- Backup money: danh sách để chọn **loại các khoản thuộc đề nghị tạm ứng đã clear** (hoàn ứng / quyết toán) **từ 60% trở lên** tổng số tiền của đề nghị – ngưỡng % chỉnh được (ô "Ẩn đề nghị đã clear ≥ … %", ghi nhớ). Bảng thêm cột *Đề nghị: tạm ứng*, *Đã clear*, *% clear*. Khoản đã chọn backup luôn hiện.

## v4.46.3 – 05/11/2026
- Backup money: danh sách mặc định **chỉ hiện các khoản đã chọn backup**; ô "Hiện" để chuyển sang *Khoản số tiền chẵn – để chọn thêm* hoặc *Mọi khoản tạm ứng* (nhân viên chưa có backup thì mở sẵn danh sách số tiền chẵn).

## v4.46.2 – 05/11/2026
- Công nợ tạm ứng – đổi đề nghị tạm ứng: ô gợi ý mặc định **chỉ hiện các đề nghị của nhân viên còn số dư** (còn treo hoặc hoàn ứng vượt), kèm số dư từng đề nghị; tích **"Hiện tất cả đề nghị"** để xem cả đề nghị đã hết số dư.

## v4.46.1 – 05/11/2026
- Công nợ tạm ứng: **nhấn đúp vào số liệu nào thì chỉ mở đúng phần đó** thay vì mở tất cả:
  - Đầu kỳ / Tạm ứng / Hoàn ứng → sổ chi tiết (Tạm ứng chỉ hiện dòng tạm ứng, Hoàn ứng chỉ hiện dòng hoàn ứng).
  - Ô ≤ 30 / 31–60 / 61–90 / > 90 ngày → chỉ các khoản còn treo của đúng nhóm tuổi đó.
  - Ô **Backup money** → chỉ phần backup (khoản backup đang treo + danh sách chọn backup).
  - Khoản treo / Cũ nhất → khoản còn treo + theo đề nghị tạm ứng; Đối chiếu → phần đối chiếu; Cuối kỳ → khoản treo, backup, sổ chi tiết.
  - Nhấn đúp tên nhân viên → tất cả. Thanh chọn phía trên để chuyển phần khác mà không cần đóng.

## v4.46.0 – 05/11/2026
- Công nợ tạm ứng: chọn **Phương pháp FIFO**:
  1. **Chỉ theo đối tượng** (như trước) – hoàn ứng trừ vào tạm ứng của cùng nhân viên.
  2. **Theo đối tượng + Đề nghị tạm ứng** – mỗi đề nghị tạm ứng (Advance Request) cân trừ riêng; đề nghị hoàn ứng vượt / hoàn ứng không có đề nghị được trừ vào các đề nghị còn dư cũ nhất → tổng vẫn = số dư; backup money ưu tiên trong từng đề nghị.
- Màn hình chi tiết nhân viên: bảng **Theo đề nghị tạm ứng** (tạm ứng, hoàn ứng, chênh lệch, còn treo, tuổi; đề nghị *hoàn ứng vượt* tô đỏ – dấu hiệu chọn sai đề nghị).
- **Sửa đề nghị tạm ứng** ngay trong sổ chi tiết: tích các dòng chọn sai → nhập / chọn đề nghị đúng → *Đổi đề nghị tạm ứng* (hoặc *Trả về gốc*). Không sửa dữ liệu gốc; lưu ở Điều chỉnh dữ liệu (trường mới "Đề nghị tạm ứng"), tuổi nợ tính lại ngay.
- Biên bản và email đối chiếu dùng phương pháp FIFO đang chọn.

## v4.45.2 – 04/11/2026
- Sửa công nợ tạm ứng có **backup money**: trước đây chọn backup xong tuổi nợ vẫn giữ nguyên số tiền đó (backup + tuổi nợ > số dư). Nay luôn **Tổng nợ = Backup money + các nhóm tuổi nợ**: số dư dành trước cho khoản backup đã đánh dấu, phần còn lại mới phân tuổi cho các khoản tạm ứng thường gần nhất còn treo (backup không còn bị tính quá hạn 30 ngày).

## v4.45.1 – 04/11/2026
- Công nợ tạm ứng: **không còn tính TK 1412 (tạm ứng vật tư)** – khoản này đã theo dõi ở *Tuổi hàng tồn kho* (vật tư hàng hoá). Báo cáo, đối chiếu, biên bản, email chỉ gồm tạm ứng tiền (141 trừ 1412); tổng khớp số dư TK 1411 trên sổ.

## v4.45.0 – 04/11/2026
- Công nợ tạm ứng: **Backup money** (tạm ứng duy trì, mặc định 12 tháng).
  - Nhấn đúp nhân viên → mục **💼 Backup money** liệt kê các khoản tạm ứng **số tiền chẵn** (tích "Hiện mọi khoản tạm ứng" để xem tất cả); tích chọn khoản là backup money rồi **Lưu**.
  - Khoản backup **không tính quá hạn** theo hạn thường (vd 30 ngày); hoàn ứng / quyết toán trừ vào **các khoản tạm ứng thường trước**, chỉ phần dư mới trừ vào backup → tuổi nợ, quá hạn tính tiếp đúng cho các giao dịch khác.
  - Backup chỉ quá hạn khi vượt số tháng backup (ô "Backup money … tháng" trên thanh lọc). Bảng có cột **Backup money** (đỏ nếu quá hạn backup); xuất Excel có thêm cột backup.

## v4.44.0 – 04/11/2026
**Mô-đun mới: Danh mục chủ nhà trạm** (menu Phân tích → Chủ nhà trạm)
- Tự lấy từ sổ: chủ nhà = đối tượng **Có 331** trong bút toán **Nợ 24211**; đã trả = **Nợ 331 / Có 112**; còn phải trả = số dư 331 của đối tượng.
- Tự rút: tên chủ nhà, mã nhà cung cấp, **mã nhà trạm** (vd AN0002 – từ tên đối tượng, hợp đồng, diễn giải), **hợp đồng thuê** (cột Contract), **kỳ thuê gần nhất** và ngày hết hạn, **giá thuê / tháng** (đọc "$40/month", "$60 * 6 months" trong diễn giải), ngày trả gần nhất.
- **Số tài khoản, ngân hàng, chủ tài khoản, SĐT, địa chỉ** (sổ không có): nhập tay (nhấn đúp) hoặc **nạp từ file Excel** (khớp theo mã đối tượng / mã NCC / mã trạm / tên); có thể sửa mã trạm, ngày hết hạn, giá thuê, ghi chú.
- Lọc: chưa có số tài khoản, chưa có mã trạm, còn công nợ, kỳ thuê sắp / đã hết hạn (số ngày tự đặt); sổ công nợ 331 từng chủ nhà; xuất Excel.

## v4.43.0 – 04/11/2026
**Mô-đun mới: Công nợ tạm ứng theo nhân viên & đối chiếu** (menu Phân tích → Công nợ tạm ứng)
- Theo TK 141 (hoặc 1411 / 1412): số dư đầu kỳ, tạm ứng (Nợ), hoàn ứng / quyết toán (Có), số dư cuối kỳ cho từng nhân viên – gộp mọi mã đối tượng của cùng một người theo *Danh mục nhân viên → Ghép đối tượng công nợ*; đối tượng chưa ghép vẫn hiện riêng (tô vàng).
- Khoản tạm ứng **còn treo** tính FIFO (hoàn ứng trừ khoản cũ nhất), tuổi ≤ 30 / 31–60 / 61–90 / > 90 ngày, khoản cũ nhất; lọc còn số dư / quá hạn / chưa xác nhận / chưa ghép, phòng ban, tìm kiếm; tổng khớp số dư TK 141 trên sổ.
- Nhấn đúp nhân viên: sổ chi tiết tạm ứng có số dư luỹ kế, danh sách khoản còn treo (chứng từ, đề nghị tạm ứng, nội dung, số ngày).
- **Đối chiếu**: xuất **biên bản đối chiếu** Excel (biên bản + khoản còn treo + sổ chi tiết; nhiều nhân viên → mỗi người 1 sheet); **gửi email đối chiếu** riêng cho từng nhân viên kèm file biên bản; theo dõi trạng thái *Đã gửi / Đã xác nhận / Có chênh lệch*, số dư nhân viên xác nhận và chênh lệch so với sổ.
- Xuất báo cáo công nợ tạm ứng Excel.

## v4.42.0 – 04/11/2026
- Danh mục nhân viên: tab mới **Ghép đối tượng công nợ** – dò mọi đối tượng công nợ dạng mã nhân viên trong sổ (vd `VTL_HOEMP000305_Luong Van Thai`) và ghép với nhân viên trong danh mục.
  - **Tự ghép theo họ tên** (không phân biệt hoa thường / dấu; trùng tên hoặc trùng đủ các từ, chỉ ghép khi duy nhất một người khớp); gợi ý từng dòng, bấm để nhận.
  - Ghép / đổi / bỏ ghép thủ công từng dòng hoặc nhiều dòng; một nhân viên có thể có **nhiều mã đối tượng** (vd Ngo Van My có HOEMP000213 và HOEMP000353).
  - Lọc chưa ghép / đã ghép, tìm kiếm; thẻ số liệu tỷ lệ đã ghép. Thông tin nhân viên hiện danh sách đối tượng công nợ đã ghép kèm số bút toán.

## v4.41.0 – 04/11/2026
**Mô-đun mới: Danh mục nhân viên** (menu Kiểm soát → Danh mục nhân viên)
- **Nạp file** danh sách CBCNV dạng "LIST NAME ALL STAFF OF COMPANY" (tiêu đề 2 dòng, tự nhận cột theo tên) – *thêm / cập nhật* theo mã nhân viên hoặc *thay toàn bộ*; nạp lại không mất User ERP / ghi chú / trạng thái đã sửa.
- Thông tin lưu: mã, họ tên, chức danh, phòng ban, đơn vị, loại HĐ, cấp bậc, khối, lĩnh vực, trực tiếp / gián tiếp, quốc tịch, giới tính, ngày sinh, ngày vào làm, ngày hết HĐ / về nước, SĐT, email 1 / 2, **User ERP**, trạng thái, ghi chú. Không lưu CMT / hộ chiếu / NISS / hộ khẩu.
- **Thêm / sửa / xoá** (nhấn đúp dòng để sửa; nên đặt trạng thái "Đã nghỉ" thay vì xoá để giữ lịch sử); tìm kiếm, lọc phòng ban, đơn vị, trạng thái, loại HĐ, quốc tịch; thẻ số liệu (chưa có email, HĐ hết hạn trong 60 ngày); xuất Excel.
- **Gửi email** cho một hoặc nhiều nhân viên (qua SMTP đã cấu hình), nội dung tự soạn với biến {name} {code} {position} {dept} {unit}.
- Gửi thư lỗi nhập liệu: người nhập ERP được tra email theo danh mục nhân viên (khớp email, User ERP, mã NV hoặc phần trước @) khi chứng từ không có sẵn email.

## v4.40.0 – 04/11/2026
**Sửa dự báo dòng tiền: có đầu tư, khấu hao, vay**
- Trước đây HĐĐT luôn = 0 và khấu hao không được cộng lại → dòng tiền sai. Nay theo đúng phương pháp gián tiếp:
  - **HĐKD** = LNST + **khấu hao TSCĐ** (chi phí không chi tiền) ± biến động phải thu, tồn kho, TS ngắn hạn khác, nợ phải trả (không gồm vay đầu tư).
  - **HĐĐT** = **chi mua sắm TSCĐ** = đầu tư duy trì + kế hoạch đầu tư, ± đầu tư tài chính / XDCB / TS dài hạn khác.
  - **HĐTC** = tiền vay / trả nợ vay đầu tư − chia lợi nhuận.
- Khấu hao và đầu tư duy trì lấy **từ sổ**: bình quân 3 năm gần nhất của Có 214 và Nợ 211/213/241 (không tính kết chuyển giữa các TK tài sản); có ô **Đầu tư duy trì / năm** để tự nhập.
- TSCĐ trên B01 = đầu kỳ + đầu tư (duy trì + kế hoạch) − khấu hao (hiện có + đầu tư mới).
- Thêm tab **Lưu chuyển tiền tệ (B03)** theo năm; LCTT theo tháng cũng tính lại theo cách mới. Tiền đầu kỳ + lưu chuyển thuần = Tiền cuối kỳ.

## v4.39.1 – 04/11/2026
- Sửa **dự báo giao dịch nội bộ ra số âm** (vd Telemor Fintech −504.238 … −8.533.619): giao dịch nội bộ không bao giờ âm (chặn tại 0) và không giảm quá 50% / năm so với năm trước.
- Khi chỉ có < 4 năm dữ liệu (vd chọn "Dùng dữ liệu từ năm 2026" → chỉ 2025–2026), **không ngoại suy xu hướng** nữa: mọi dòng (KQKD, CĐKT, giao dịch nội bộ) giữ mức năm gần nhất và chỉ thay đổi theo % kịch bản, chi phí cố định, kế hoạch đầu tư; trang hiện cảnh báo. Trước đây hồi quy trên 2 điểm kéo số liệu đi rất xa.

## v4.39.0 – 04/11/2026
- Dự báo tài chính: **Kế hoạch đầu tư** – nhập từng khoản đầu tư (năm, nội dung, vốn, số năm khấu hao, % vay, lãi suất, chi phí vận hành %/năm, doanh thu tăng thêm/năm – để 0 nếu không tăng doanh thu):
  - KQKD: khấu hao đều + chi phí vận hành vào giá vốn, lãi vay vào chi phí tài chính, doanh thu tăng thêm (nếu có); có dòng "↳ trong đó …" để thấy riêng ảnh hưởng.
  - CĐKT: TSCĐ = lũy kế đầu tư − khấu hao; dư nợ vay vào nợ phải trả (trả đều); phần tự có trả bằng tiền.
- Sửa logic làm lợi nhuận / tài sản tăng ảo:
  - **Chi phí không tự giảm khi doanh thu tăng** (mặc định bật): mô hình xu hướng không còn kéo chi phí bán hàng, quản lý, giá vốn giảm dần trong khi doanh thu tăng.
  - TSCĐ hiện có giữ giá trị cuối kỳ (không ngoại suy tăng mãi); tài sản tăng chỉ khi có kế hoạch đầu tư.
  - **Chia lợi nhuận % LNST** (nộp về công ty mẹ) – trước đây toàn bộ LNST tích luỹ vào tiền làm tổng tài sản phình to.
  - Thêm dòng biên lợi nhuận gộp và biên LNST / doanh thu thuần; cảnh báo khi chỉ dùng < 4 năm dữ liệu.

## v4.38.1 – 04/11/2026
- Sửa **dự báo Cân đối kế toán ra số âm** (đầu tư tài chính, XDCB dở dang… bị ngoại suy xu hướng xuống dưới 0). Phương pháp mới (mặc định, theo cách lập kế hoạch):
  - Vốn lưu động – phải thu, tồn kho, TS ngắn hạn khác, nợ phải trả = **tỷ lệ % trên doanh thu thuần** bình quân 3 năm gần nhất × doanh thu dự báo.
  - Đầu tư tài chính ngắn / dài hạn, XDCB dở dang, TS dài hạn khác: **giữ số dư cuối kỳ gần nhất** (quyết định đầu tư, không ngoại suy).
  - TSCĐ: mô hình chuỗi thời gian. Mọi khoản chưa từng âm trong lịch sử **không được dự báo âm**.
  - Cột cuối ghi rõ cách tính từng khoản; Tiền (khoản cân đối) âm được cảnh báo "thiếu tiền – cần vay / góp vốn".
  - Vẫn chọn được cách cũ "Theo mô hình chuỗi thời gian từng khoản" (đã chặn âm).
- KQKD: các dòng chưa từng âm (doanh thu, giá vốn, chi phí tài chính, bán hàng, quản lý…) không còn bị dự báo âm.

## v4.38.0 – 04/11/2026
- Dự báo KQKD: **chi phí cố định định kỳ** (thuê trạm BTS / phòng máy / cột, thuê văn phòng – nhà nghỉ – cửa hàng – kho – đất, điện trạm & điện văn phòng, xăng dầu máy phát, xăng dầu xe, thuê xe, khấu hao phương tiện) được **tách riêng**: dự báo = chi phí của **tháng gốc × 12 × (1 + % tăng thêm)**, không lấy bình quân / xu hướng như các chi phí khác.
  - Tháng gốc: tháng 12 gần nhất (mặc định) / tháng gần nhất có dữ liệu / bình quân 3 tháng gần nhất; % tăng thêm mỗi năm; chọn nhóm chi phí tính là cố định (theo danh mục nhóm của báo cáo chi phí theo vị trí / xe).
  - Tách theo dòng B02 (giá vốn 62x/632, bán hàng 641, quản lý 642); bảng hiện dòng "↳ trong đó cố định định kỳ". Phần chi phí còn lại vẫn dự báo bằng mô hình đã chọn.
  - Dự báo theo tháng: phần cố định chia đều 12 tháng, chỉ phần còn lại theo mùa vụ.
- Sửa: biểu đồ dự báo có lúc trắng – nay vẽ sau khi khung hiển thị xong và tự vẽ lại; nếu lỗi sẽ báo rõ thay vì để trống.

## v4.37.0 – 04/11/2026
- Dự báo tài chính: tab mới **Giao dịch nội bộ** – dự báo giao dịch với từng đơn vị nội bộ cho các năm tới (cùng số năm, mô hình, "dùng dữ liệu từ năm" như trang dự báo).
  - Chỉ tiêu giống báo cáo nội bộ theo năm: mua ghi 627 / 641 / 642 / chi phí khác, mua hàng hoá vật tư, mua tài sản – XDCB – trả trước, tổng mua, bán (doanh thu), giảm trừ, bán thuần; mỗi chỉ tiêu × mỗi công ty dự báo riêng, tổng tính lại.
  - Lọc theo công ty, Nhóm 1 (mẹ & con) / Nhóm 2 (cùng tập đoàn), tách nhóm có dòng cộng; tuỳ chọn bỏ trích trước 335 / 1317, gồm bên liên quan.
  - Kịch bản % điều chỉnh mua / bán nội bộ; biểu đồ mua – bán nội bộ thực tế và dự báo; bảng tổng hợp theo chỉ tiêu; xuất Excel (dự báo từng công ty × chỉ tiêu × năm, chi tiết, tổng hợp).
  - Năm dở dang quy đổi cả năm theo số tháng có dữ liệu.

## v4.36.0 – 04/11/2026
- Dự báo theo tháng: thêm **Cân đối kế toán** và **Lưu chuyển tiền tệ** theo tháng (tab con trong "Theo tháng năm …").
  - B01: đi từ số dư thực tế tháng gần nhất tới số dư dự báo cuối năm, gồm cả các tháng còn lại của năm nay (đánh dấu "ước"); vốn chủ cộng dồn LNST từng tháng; Tiền là khoản cân đối → Tổng tài sản = Tổng nguồn vốn từng tháng.
  - LCTT (gián tiếp): LNST ± biến động phải thu, tồn kho, TS ngắn hạn khác, nợ phải trả (HĐKD); tài sản dài hạn, đầu tư (HĐĐT); vốn chủ ngoài LNST (HĐTC). Tiền đầu tháng + lưu chuyển thuần = Tiền cuối tháng.
  - Xuất Excel theo tháng gồm 3 sheet KQKD / CĐKT / LCTT.
- Dự báo năm: vốn chủ năm đầu nay cộng thêm LNST ước của các tháng còn lại năm dở dang (B01 năm và tháng khớp nhau).

## v4.35.0 – 04/11/2026
- Dự báo tài chính: tab mới **Theo tháng năm …** – dự báo B02 cho 12 tháng của năm dự báo đầu tiên, 3 cách chia:
  - **Dự báo năm × tỷ trọng mùa vụ** (mặc định): tỷ trọng từng tháng lấy bình quân 3 năm đủ 12 tháng gần nhất → tổng 12 tháng khớp đúng dự báo năm.
  - **Holt-Winters** trên chuỗi tháng (xu hướng + mùa vụ 12 tháng, cần ≥ 24 tháng dữ liệu).
  - **Bình quân 2 cách**.
- Dòng tổng (lợi nhuận gộp, HĐKD, trước / sau thuế) tính lại theo công thức B02 từng tháng; biểu đồ 24 tháng thực tế + 12 tháng dự báo; bảng tỷ trọng mùa vụ; xuất Excel theo tháng.

## v4.34.0 – 04/11/2026
**Mô-đun mới: Dự báo tài chính** (menu Phân tích → Dự báo tài chính)
- Lịch sử lấy từ chính B02 / B01 của phần mềm theo từng năm (gồm điều chỉnh); năm dở dang quy đổi cả năm (có thể bỏ).
- 7 mô hình: hồi quy tuyến tính, Holt (san bằng mũ kép), CAGR, tăng trưởng bình quân 3 năm, hồi quy mũ, bình quân trượt 3 năm, naive + drift; **Tự động** = bình quân gia quyền theo độ chính xác kiểm định lại (backtest 3 năm gần nhất, MAPE).
- B02: dự báo từng dòng gốc (doanh thu, giảm trừ, giá vốn, DT/CP tài chính, bán hàng, quản lý, khác), dòng tổng tính lại đúng công thức; thuế TNDN theo thuế suất thực tế bình quân. Tuỳ chọn chi phí theo % doanh thu.
- B01: khoản mục cấp I dự báo theo mô hình; vốn chủ = năm trước + LNST dự báo; Tiền là khoản cân đối (Tổng tài sản = Tổng nguồn vốn).
- Kịch bản Thận trọng / Cơ sở / Lạc quan hoặc tự nhập % điều chỉnh doanh thu, chi phí; 1–10 năm; biểu đồ thực tế + dự báo + các mô hình; bảng so sánh mô hình; xuất Excel 3 sheet.

## v4.33.2 – 04/11/2026
- Sửa: cùng một mã vị trí / biển số / phòng ban hiện thành **2 dòng** (vd "211026_Guest House Suai Cov_Ain Branch") – do dữ liệu gốc có khoảng trắng thừa / ký tự trắng ẩn (dấu cách đầu-cuối, NBSP, tab, xuống dòng, 2 dấu cách). Nay mọi mã được chuẩn hoá khoảng trắng trước khi gộp, nên mã giống nhau gộp về một dòng; danh sách chọn cũng không còn mã trùng.

## v4.33.1 – 04/11/2026
- Sửa: **tiêu đề cột bảng biến mất khi cuộn xuống** (mọi bảng trong ứng dụng – do tính năng kéo rộng / ẩn cột ghi đè kiểu "dính" của tiêu đề). Nay tiêu đề luôn đứng yên ở đầu bảng khi cuộn.
- Chi phí theo vị trí / xe / phòng ban: ô **Khoản mục / nhóm chi phí** có ô 🔍 riêng; ô 🔍 của cả khoản mục và mã vị trí / biển số / phòng ban **tự lọc sau khi ngừng gõ ~0,8 giây** (không cần Enter).

## v4.33.0 – 04/11/2026
- **Chế độ tối**: nút 🌙 / ☀️ trên thanh trên cùng (ghi nhớ).
- **Thu gọn menu**: nút ‹ cạnh logo → menu chỉ còn biểu tượng (rê chuột xem tên), bảng rộng thêm ~190px.
- **Chế độ tập trung** (nút ⛶ hoặc Ctrl+Shift+F): ẩn menu và thanh trên, chỉ còn nội dung; nút "Thoát chế độ tập trung" ở góc dưới phải.
- **Nút ẩn / hiện** cho khối phụ: thẻ số liệu (KPI), banner trang Tổng quan, đoạn mô tả dài – ghi nhớ theo từng trang.
- **Hộp thoại mới** trong ứng dụng thay cho hộp thoại của Windows (xác nhận / thông báo): Enter = Đồng ý, Esc = Huỷ; không còn mất con trỏ gõ sau hộp thoại.

## v4.32.0 – 04/11/2026
**Làm mới giao diện (gọn, dễ đọc, dễ thao tác) – không đổi chức năng**
- Ô nhập / ô chọn thống nhất: bo góc, cao đều, viền rõ khi rê chuột, vòng sáng cam khi đang gõ; ô chọn có mũi tên mảnh; ô 🔍 có biểu tượng kính lúp.
- Bảng: tiêu đề cột in hoa nhỏ, dòng xen kẽ màu nhạt, tô cam nhạt khi rê chuột, số căn đều.
- Thẻ số liệu (KPI) bo tròn, nổi nhẹ khi rê chuột; nút có phản hồi khi bấm.
- Hiệu ứng chuyển trang và mở cửa sổ chi tiết mượt (tự tắt nếu Windows bật "giảm hiệu ứng").
- Thanh cuộn mảnh, menu bên mềm hơn. Toàn bộ dùng CSS / SVG nội bộ – không tải tài nguyên ngoài mạng, chạy offline.

## v4.31.8 – 04/11/2026
- Sửa **Chi phí theo vị trí**: sau khi chuyển chi phí sang mã vị trí mới, dòng mã cũ / dòng "(không có vị trí)" còn hiện với tổng 0 và cả kỳ bị báo **thiếu** (do chỉ còn chi phí của 12 tháng trước kỳ). Nay chỉ báo tháng thiếu cho mã vị trí có thật **và có chi phí trong kỳ đang xem**; dòng không còn chi phí trong kỳ bị ẩn.
- Chi phí theo xe / phòng ban: không có cảnh báo tháng thiếu nên không bị lỗi này (đã kiểm tra).

## v4.31.7 – 04/11/2026
- Sửa: sau hộp thoại xác nhận / thông báo (vd "Đổi mã vị trí của N bút toán?"), không bấm vào ô gõ được – phải chuyển sang ứng dụng khác rồi quay lại mới hiện con trỏ (lỗi Electron trên Windows). Nay cửa sổ tự lấy lại focus bàn phím ngay sau mỗi hộp thoại.

## v4.31.6 – 04/11/2026
**Sửa đơ khi gõ vào ô tìm kiếm**
- Nguyên nhân: mỗi phím gõ vẽ lại ngay toàn bộ bảng (tới 3.000 dòng, ~3 giây / lần) nên phím gõ bị dồn lại.
- Mọi ô tìm (lỗi nhập liệu, tuổi nợ, tồn kho, chi phí theo vị trí / xe / phòng ban, khoản mục, danh mục, ô 🔍 trong danh sách chọn) nay **chờ ngừng gõ ~0,25 giây** rồi mới lọc.
- Cửa sổ chi tiết vị trí / xe / phòng ban hiện 400 dòng đầu, có nút **Hiện thêm**; "chọn tất cả" và "Đổi …" vẫn áp dụng cho toàn bộ dòng đang lọc. Đo trên dữ liệu thử: gõ 3 ký tự từ 8,7 giây xuống dưới 0,1 giây.

## v4.31.5 – 04/11/2026
- Danh mục khoản mục chi phí: bảng **"chưa có trong danh mục"** cũng lọc theo ô 🔍 tìm (mã, tên; không phân biệt hoa thường / dấu), tiêu đề hiện số dòng khớp / tổng.

## v4.31.4 – 04/11/2026
- **Danh mục khoản mục chi phí**: ô 🔍 tìm nhanh – gõ liên tục không bị mất con trỏ (trước đây mỗi lần lọc lại phải bấm lại vào ô); tìm thêm theo **nhóm chi phí** ngoài mã, tên, mô tả, tiếng Việt, KD1.

## v4.31.3 – 04/11/2026
- **Danh mục phòng ban** (tab Phòng ban và tab Ánh xạ): thêm ô 🔍 tìm nhanh dòng – gõ vài ký tự (mã, tên, tên phòng ban trong dữ liệu gốc, phòng ban đã gắn; không phân biệt hoa thường / dấu) → chỉ hiện dòng khớp. Tích "chọn tất cả" ở tab Ánh xạ chỉ chọn các dòng đang hiện. Ô chọn phòng ban danh mục vẫn có ô tìm riêng.

## v4.31.2 – 04/11/2026
- **Điều chỉnh dữ liệu**: ô giá trị mới (hợp đồng, mã vị trí, biển số, phòng ban) đổi thành danh sách chọn có ô 🔍 tìm nhanh, kèm **(Xoá trống)** và tuỳ chọn **Nhập thủ công** cho giá trị chưa có.

## v4.31.1 – 04/11/2026
- Ô **chọn hợp đồng** (sổ chi tiết công nợ / tuổi nợ theo hợp đồng) luôn có ô 🔍 tìm nhanh, kể cả khi danh sách ít mục.
- Sửa: danh sách nạp sau (bất đồng bộ) trước đây không hiện ô tìm – nay tự gắn khi danh sách được điền.

## v4.31.0 – 03/11/2026
- **Tìm nhanh trong danh sách chọn dài** (mã vị trí, biển số, hợp đồng, phòng ban, đối tượng…): mọi danh sách từ 25 mục trở lên có thêm ô 🔍 bên cạnh. Gõ vài ký tự (không phân biệt hoa thường / dấu) → danh sách chỉ còn mục chứa ký tự đó và tự chọn mục đầu tiên; **Enter** để chốt, **Esc** để xoá tìm.

## v4.30.1 – 03/11/2026
- Sửa: cửa sổ chi tiết vị trí / xe / phòng ban – nút **Đổi …** bị mờ khi chưa tích dòng. Nay nếu không tích dòng nào thì áp dụng cho **toàn bộ dòng đang lọc** (có hỏi xác nhận số dòng).

## v4.30.0 – 03/11/2026
**Chi phí theo vị trí / xe / phòng ban: sắp theo khoản mục, lọc, nhấn đúp Tổng**
- Vị trí và xe: bảng sắp theo **Khoản mục chi phí → Mã vị trí / Biển số xe**, có dòng **Cộng <khoản mục>** và **TỔNG CỘNG**.
- Lọc theo khoản mục chi phí và theo mã vị trí / biển số / phòng ban (danh sách chọn).
- Nhấn đúp ô **Tổng** (của dòng, dòng cộng khoản mục hoặc tổng cộng) mở toàn bộ bút toán chi tiết cả kỳ để điều chỉnh mã vị trí / biển số / phòng ban.

## v4.29.2 – 03/11/2026
**Chi phí theo phòng ban dùng cột Department Sub (phòng ban ngân sách)**
- Báo cáo **Chi phí theo phòng ban** đọc cột **Department Sub**, không dùng Department nữa. Trường "Phòng ban" ở Điều chỉnh dữ liệu cũng ghi vào Department Sub.
- Cửa sổ bút toán có thêm cột **Department (hạch toán)** để đối chiếu. Dòng nào Department khác Department Sub được tô đỏ.
- Ánh xạ phòng ban: liệt kê tên ở cả Department Sub và Department. Department Sub có nhiều tên kiểu cũ (VTL_Tech center …, VTL_Business center …, VTL_VAS & Content Dept. …) cần gắn vào phòng ban danh mục.

## v4.29.1 – 03/11/2026
**Mã vị trí / biển số xe cho dữ liệu đã nạp – không cần nạp lại từ đầu**
- Nguyên nhân trống mã vị trí: dữ liệu được nạp trước khi ứng dụng đọc cột **Location**. File ERP vẫn có Location (vd DI0147).
- Biển số xe: nhận đúng cột **"License plate"** (không phân biệt hoa thường) và cả cột viết sai **"Lisence plate"**; lấy cột đầu tiên có dữ liệu.
- Chức năng **Quản lý dữ liệu → Bổ sung thông tin cho dữ liệu đã nạp** nay điền thêm **mã vị trí** và **biển số xe**, ngoài mã hàng, kho, kỳ phân bổ, tỷ giá. Chọn lại các file đã nạp; ứng dụng chỉ điền vào cột đang trống, không xoá hay thay dữ liệu, giữ nguyên các điều chỉnh đã làm.

## v4.29.0 – 03/11/2026
**Mới: Chi phí theo xe (biển số) và Chi phí theo phòng ban, điều chỉnh tại bút toán gốc**
- **Phân tích → Chi phí theo xe:** ma trận **biển số xe (License Plate) × nhóm chi phí × tháng**.
  - Nhóm chi phí: Xăng dầu xe; Sửa chữa xe (phụ tùng, dịch vụ); Thay dầu, nước làm mát xe; Thuê xe; Khấu hao phương tiện.
  - **Định mức / xe / tháng** cho từng nhóm, nhập và lưu trên trang. Ô **đỏ** là tháng vượt định mức, ô **cam** là tháng cao hơn 1,8 lần bình quân của chính xe đó.
  - Cột **"So với đội xe"** = tổng kỳ của xe / trung vị các xe cùng nhóm; từ 1,5 lần trở lên được đánh dấu.
  - Lọc "Chỉ xe vượt định mức / bất thường".
- **Phân tích → Chi phí theo phòng ban:** mọi chi phí TK 6xx/8xx theo **phòng ban hạch toán × nhóm chi phí (Expense Group) × tháng**.
  - Có cột **Phòng ban danh mục** theo ánh xạ; tên chưa ánh xạ được báo đỏ.
  - Cột "So với các phòng"; lọc theo một nhóm chi phí.
- **Nhấn đúp một ô** để xem bút toán gốc, rồi đổi **biển số xe / phòng ban** cho đúng. Chọn từ danh sách giá trị đang dùng (phòng ban kèm tên danh mục) hoặc nhập thủ công; có nút "Trả về giá trị gốc". Dữ liệu gốc không bị sửa; điều chỉnh xem ở Kiểm soát → Điều chỉnh dữ liệu, ở đó cũng có trường **Phòng ban** mới.
- **Chi phí theo vị trí** dùng chung bộ máy mới, chức năng giữ nguyên.
- Xuất Excel cho cả 3 báo cáo.

## v4.28.0 – 03/11/2026
**Mới: Báo cáo quản trị chi phí theo vị trí**
- Thêm trang **Phân tích → Chi phí theo vị trí**: ma trận **mã vị trí (Location) × nhóm chi phí × từng tháng**, chọn được kỳ từ tháng đến tháng.
- 7 nhóm, gom theo mã khoản mục:
  - Thuê trạm BTS / phòng máy / cột.
  - Thuê văn phòng.
  - Thuê nhà nghỉ.
  - Thuê cửa hàng / kho / đất.
  - Điện trạm BTS / phòng máy.
  - Xăng dầu chạy trạm / máy phát.
  - Điện văn phòng / nhà nghỉ / kho / cửa hàng.
- **Phát hiện tháng thiếu chi phí:** ô **đỏ "thiếu"** là tháng bằng 0 trong khi vị trí đã phát sinh chi phí từ trước (xét cả 12 tháng trước kỳ, chỉ với nhóm phát sinh từ 2 tháng trở lên). Ô **cam** là tháng cao bất thường, trên 1,8 lần bình quân (nghi ghi trùng hoặc ghi bù). Có cột "Số tháng thiếu", lọc "Chỉ dòng có tháng thiếu" và tìm mã vị trí.
- Các thẻ tổng hợp: tổng chi phí, số mã vị trí, số dòng có tháng thiếu, chi phí **không có mã vị trí**.
- **Nhấn đúp một ô** để xem bút toán gốc của vị trí × nhóm × tháng; nhấn đúp tên vị trí để xem cả kỳ.
  - Tích chọn bút toán, chọn mã vị trí đúng từ danh sách (hoặc tích "Nhập thủ công"), rồi bấm **Đổi mã vị trí**. Có nút "Trả về mã gốc".
  - Dữ liệu gốc không bị sửa; điều chỉnh xem lại ở Kiểm soát → Điều chỉnh dữ liệu. Ma trận cập nhật ngay.
- Xuất Excel kèm danh sách tháng thiếu.

## v4.27.1 – 03/11/2026
**KQKD theo mẫu: EBT / LNST bằng đúng báo cáo tài chính**
- Cộng theo **khoản mục doanh thu / chi phí**. Tài khoản chỉ dùng để xác định vế doanh thu (loại 5, 7) và vế chi phí (loại 6, 8) của bút toán; không gồm kết chuyển 911.
- Khoản mục **Profit Tax** (và Minimum tax), cùng TK 8211, vào dòng **Thuế TNDN (hiện hành)**. TK 8212 vào dòng **Thuế TNDN (hoãn lại)**. Các khoản này không cộng vào Tổng chi phí.
- Phần chưa ánh xạ được tự đưa vào dòng mặc định, nên tổng luôn khớp sổ:
  - Doanh thu: theo TK + tên loại doanh thu.
  - Chi phí không có khoản mục: 632 → giá vốn hàng hoá khác, 635 → phí tài chính khác, 811 → chi trả khác, còn lại → chi phí bằng tiền khác.
- Thêm dòng kiểm tra **"Khớp báo cáo tài chính (B02-DN)"**: so EBT (100% CLTG) với LN trước thuế B02 mã 50, và LNST với B02 mã 60.
- Dữ liệu test: năm 2025, tháng 10/2026 và cả giai đoạn 2016–2026 đều khớp B02 ✓.

## v4.27.0 – 03/11/2026
**KQKD theo mẫu: đủ phần doanh thu; mọi bảng chỉnh độ rộng / ẩn cột được**
- **KQKD theo mẫu – doanh thu:**
  - Bỏ mặc định "Ẩn dòng bằng 0": phần tóm tắt luôn hiện đủ cấu trúc mẫu, cả các dòng doanh thu. Tuỳ chọn mới "Ẩn dòng chi tiết bằng 0" chỉ ẩn dòng lá của phần chi tiết.
  - Thêm **tự phân loại doanh thu** khi chưa ánh xạ tay, theo TK, tên TK và tên loại doanh thu:
    - TK 515: chênh lệch tỷ giá chưa / đã thực hiện, lãi tiền gửi, cổ tức, lãi trả chậm, lãi vay cổ đông, chiết khấu, tài chính khác.
    - TK 413: chênh lệch tỷ giá đã thực hiện.
    - TK 711: khuyến mại, doanh thu khác.
    - TK 521: điều chỉnh doanh thu.
    - TK 511: thoại, SMS, data, VAS, thẻ cào, sim/kit, máy, trả sau, kết nối, roaming, quốc tế chiều về, IPLC, cố định, lắp đặt, CNTT, TMĐT, thiết bị, công ích, quảng cáo, xổ số; không khớp mẫu nào thì vào "Các loại doanh thu khác".
  - Ánh xạ tay luôn được ưu tiên. Có ô tích bật / tắt tự phân loại. Cột "Ánh xạ" ghi "tự động · n loại DT"; rê chuột vào để xem danh sách.
  - Dữ liệu test năm 2025: doanh thu vào mẫu đủ 370.259,76 ✓.
- **Mọi bảng:**
  - **Kéo mép phải tiêu đề cột** để đổi độ rộng.
  - **Chuột phải tiêu đề**: "Ẩn cột này", "Hiện lại cột …", "Hiện tất cả cột & đặt lại độ rộng".
  - Ứng dụng nhớ cài đặt theo từng loại bảng, tự áp lại khi mở lại. Bảng có cột ẩn hiện nhãn "⋯n ẩn".

## v4.26.0 – 03/11/2026
**Mới: Báo cáo kết quả kinh doanh theo mẫu của đơn vị (MAU_BAO_CAO_KQKD)**
- Thêm tab **Báo cáo tài chính → KQKD theo mẫu**, lập đúng cấu trúc file mẫu:
  - Phần tóm tắt: 84 chỉ tiêu, từ Tổng doanh thu, EBT, thuế TNDN, LNST, lợi nhuận chuyển về nước đến EBITDA, EBITDA Margin.
  - Phần chi tiết: khoảng 430 khoản mục (doanh thu, khấu hao, CLTG, lãi vay, Opex…).
- Mẫu có 359 dòng lá (lấy số từ dữ liệu), 156 dòng tính bằng **chính công thức của mẫu** và 5 tham số. Đã kiểm tra: đưa số tháng 1/2025 của file mẫu vào thì cả 156 dòng tính ra đúng số trong file.
- **Kỳ báo cáo:** tháng, quý, năm, luỹ kế, khoảng tháng. **So sánh cùng kỳ năm trước** (hoặc kỳ liền trước): kỳ này, cùng kỳ, chênh lệch, %. Có tuỳ chọn hiện từng tháng trong kỳ, ẩn dòng bằng 0, xem riêng phần tóm tắt hoặc chi tiết.
- **Cách lấy số lá:**
  - Chi phí = Nợ − Có TK 6xx/8xx theo khoản mục (Type of cost).
  - Doanh thu = Có − Nợ TK 5xx/7xx theo loại doanh thu (Type of revenue).
  - Hoặc theo tiền tố TK (vd 515:cr, 635:dr).
  - Không gồm bút toán kết chuyển 911.
- **Ánh xạ chỉ tiêu:** lần đầu tự ánh xạ theo tên tiếng Anh trùng danh mục khoản mục chi phí (263 dòng). Sửa được từng dòng trong cửa sổ "Ánh xạ chỉ tiêu"; một chỉ tiêu có thể gồm nhiều mã.
- **Đối chiếu với sổ:** so tổng doanh thu / chi phí trên sổ với phần đã vào mẫu. Có danh sách khoản mục / loại doanh thu **chưa vào mẫu**, gán nhanh vào chỉ tiêu ngay trong danh sách.
- **Tham số** (thuế suất TNDN, tỷ lệ miễn, tỷ lệ sở hữu VTG, thuế chuyển LN…) sửa được. Nạp được **mẫu khác** cùng cấu trúc.
- Nhấn đúp dòng lá để xem bút toán (lọc đúng khoản mục / loại doanh thu). Xuất Excel theo mẫu.

## v4.25.0 – 03/11/2026
**Mới: Danh mục phòng ban & khoản mục chi phí**
- Thêm trang **Kiểm soát → Danh mục phòng ban & chi phí**, gồm 3 tab:
  - **Phòng ban:** nạp sẵn 24 phòng ban từ DANH_MUC_PHONG_BAN.xls. Thêm, sửa (cả mã), xoá; nạp file (thêm / cập nhật, hoặc thay toàn bộ); xuất Excel. Mỗi phòng ban hiện các tên phòng ban dữ liệu gốc đã gắn và số dòng hạch toán.
  - **Ánh xạ phòng ban dữ liệu gốc:** liệt kê mọi tên phòng ban trong dữ liệu hạch toán (số dòng, từ ngày – đến ngày) để chọn phòng ban danh mục. **Một phòng ban danh mục gắn được nhiều tên gốc.** Có các cách gắn: từng dòng (lưu ngay), nhiều dòng cùng lúc, hoặc "Tự ánh xạ theo tên trùng". Dòng chưa gắn được tô vàng.
  - **Khoản mục chi phí:** nạp sẵn 358 khoản mục từ DANH_MUC_TYPE_OF_COST.xls, đủ các cột Code, Name, Description, Summary Level, Active, Has Location, Has Product, Expense Group, Tiếng Việt, Khoản mục KD1. Tìm, lọc theo nhóm chi phí, thêm / sửa / xoá, nạp / xuất Excel, xem số dòng đang hạch toán. Có danh sách khoản mục **đang hạch toán nhưng chưa có trong danh mục**, kèm nút "Thêm vào danh mục".
- Khớp khoản mục với dữ liệu theo mã trước dấu "_" (vd "E17.1.1.1.4_Dep…" → E17.1.1.1.4).
- Lần đầu mở, ứng dụng tự ánh xạ phòng ban theo tên trùng: 23/24 tên được gắn. "VTL_NOC Dept." chưa có trong danh mục, cần gắn tay.

## v4.24.3 – 03/11/2026
**Đổi hợp đồng: chọn từ danh sách hợp đồng của đối tượng**
- Trong sổ chi tiết công nợ, ô "Đổi hợp đồng" là **danh sách mọi hợp đồng của đối tượng** đó: lấy trên mọi tài khoản, cả phía Nợ và Có, gồm cả hợp đồng đã điều chỉnh. Mỗi hợp đồng ghi số dòng và ngày phát sinh gần nhất, sắp theo hợp đồng mới nhất. Có mục "(Xoá trống hợp đồng)".
- Tích **"Nhập thủ công"** khi cần nhập hợp đồng mới chưa có trong danh sách.
- Mục đích: tránh gõ sai tên hợp đồng (vd "46/2026/VTL/VMC/…" và "46/2026/VTL-VMC/…" là 2 hợp đồng khác nhau) làm phân tích sai.

## v4.24.2 – 03/11/2026
**Tuổi nợ theo hợp đồng: phần tổng hợp phải bằng đúng số dư đối tượng**
- **Lỗi cũ:** khi "Phân tích theo" là Đối tượng × Hợp đồng / Đề nghị TU / Khoản mục, FIFO được tính riêng cho từng hợp đồng. Các hợp đồng dư theo chiều bị cộng thành "Tổng phải trả", còn các hợp đồng dư ngược tách riêng. Ví dụ VTG TK 33121: tổng 26,1 triệu, dư ngược −25,6 triệu, trong khi số dư thật chỉ 454.084,06.
- **Sửa:** các thẻ KPI, bảng tổng hợp theo TK, biểu đồ và bảng **Tuổi nợ theo từng đối tượng** luôn tính FIFO ở **cấp đối tượng**, bù trừ giữa các hợp đồng, nên bằng đúng số dư trên Trial Balance.
- Bảng **Chi tiết đối tượng × hợp đồng** và **Dư ngược chiều** vẫn hiện theo từng hợp đồng, để thấy hợp đồng nào thanh toán / hoá đơn ghi lệch và đổi hợp đồng cho đúng.
- Cửa sổ đối tượng, tab "Theo hợp đồng": các ô tổng lấy số dư cấp đối tượng; có ghi chú tổng dư theo chiều / dư ngược chiều theo hợp đồng.

## v4.24.1 – 03/11/2026
**Bút toán tự triệt tiêu: xét cả TK chi tiết khác nhau trong cùng nhóm**
- Xem theo **TK tổng hợp**: bút toán Nợ – Có thuộc cùng nhóm TK (vd 33111/33112, 15611/15614, 11212/11221) được coi là tự triệt tiêu nếu cùng đối tượng, và bị loại khỏi FIFO tuổi nợ / tuổi tồn kho. Xem theo **TK chi tiết**: vẫn tính, vì đây là chuyển thật giữa hai TK chi tiết.
- Nhóm TK theo danh mục phân tích; các nhóm 4 số (1412, 1388, 3388) được tách riêng. Vd Nợ 1412 / Có 1411 là chuyển tạm ứng tiền sang tạm ứng vật tư, vẫn được giữ.
- Tồn kho loại theo cách xem: theo mặt hàng → loại mọi bút toán cùng nhóm TK (mỗi dòng chỉ có một mặt hàng); theo kho → loại khi cùng kho; theo đối tượng → loại khi cùng đối tượng.
- Phải thu 138812 và trích trước 335: loại bút toán Nợ – Có trong cùng TK đang phân tích, cùng đối tượng.
- Đã kiểm tra: tổng số dư tồn kho và tuổi nợ ở mọi cách xem vẫn bằng sổ cái.

## v4.24.0 – 03/11/2026
**Loại bút toán Nợ – Có cùng tài khoản, cùng đối tượng khỏi các phân tích**
- Bút toán ghi Nợ và Có cùng một tài khoản cho cùng một đối tượng (vd chuyển giữa các tài khoản ngân hàng cùng mã 112) không làm thay đổi số dư. Nhưng nếu tính vào, chúng làm sai:
  - FIFO tuổi nợ và tuổi tồn kho (tuổi bị "trẻ" lại).
  - Ghép thu tiền – doanh thu của phải thu 138812.
  - Nhận diện trích / huỷ trích 335.
  - Giao dịch nội bộ, chi phí định kỳ, biến động, Benford, nhà cung cấp, tỷ giá.
- Đã loại các bút toán này khỏi những phân tích trên. Với tồn kho, chỉ loại khi cùng TK, cùng đối tượng và cùng kho; chuyển kho thì vẫn giữ.
- **Vẫn giữ** bút toán cùng tài khoản nhưng **khác đối tượng** (vd chuyển tạm ứng 141 từ nhân viên A sang B, chuyển công nợ 331 giữa nhà cung cấp), vì đây là chuyển số dư thật giữa các đối tượng.
- Bảng cân đối số phát sinh, CĐPS theo đối tượng và báo cáo tài chính vẫn ghi đủ phát sinh, để khớp với ERP. Số dư ở mọi báo cáo không đổi.

## v4.23.0 – 03/11/2026
**Tuổi nợ theo hợp đồng của từng đối tượng, khớp CĐPS; đổi hợp đồng ngay trong sổ chi tiết; mọi cửa sổ mở toàn màn hình**
- **Cửa sổ đối tượng (nhấn đúp ở "Tuổi nợ theo từng đối tượng"):**
  - Thêm tab **Theo tài khoản / Theo hợp đồng**. Tab hợp đồng liệt kê toàn bộ hợp đồng của đối tượng, có các nhóm tuổi nợ, dòng cộng và ô tìm.
  - Có dòng **đối chiếu tự động với CĐPS theo đối tượng** (dữ liệu gốc): ✓ khớp, hoặc ⚠ kèm số chênh lệch.
- **Số dư tuổi nợ và tuổi hàng tồn kho** tính trên toàn bộ dữ liệu đến ngày báo cáo, không còn phụ thuộc vào các tháng chọn "đưa vào phân tích", nên luôn bằng số dư sổ cái / CĐPS.
- **Sổ chi tiết bút toán (mọi nơi mở bằng nhấn đúp):**
  - Bộ lọc: tìm kiếm, Nợ/Có, TK đối ứng, tháng, hợp đồng / khoản mục / mặt hàng, chỉ dòng có lỗi, khoảng số tiền.
  - Sắp xếp bằng cách nhấn tiêu đề cột.
  - Riêng sổ công nợ: tích chọn bút toán rồi bấm **Đổi hợp đồng** ngay tại đây. Dữ liệu gốc không bị sửa; điều chỉnh lưu ở Kiểm soát → Điều chỉnh dữ liệu.
- **Mọi cửa sổ chi tiết** mở toàn màn hình, không còn chiếm một góc nhỏ.

## v4.22.1 – 03/11/2026
**Điều chỉnh dữ liệu: mã vị trí lấy từ cột Location**
- Mã vị trí đọc và điều chỉnh theo cột **Location** của ERP, không còn dùng BTS Site.
- Biển số xe lấy từ cột **License Plate**.

## v4.22.0 – 03/11/2026
**Mới: Điều chỉnh dữ liệu quản trị (Hợp đồng, Mã vị trí, Biển số xe, Loại dòng tiền)**
- Thêm trang **Kiểm soát → Điều chỉnh dữ liệu**.
  - Tìm bút toán theo tháng, chứng từ, TK, đối tượng, diễn giải, giá trị của trường. Lọc được dòng đang trống, bút toán thu/chi tiền, dòng đã điều chỉnh.
  - Tích chọn dòng rồi đặt giá trị mới, có gợi ý các giá trị đang dùng và ô ghi chú. Bỏ điều chỉnh được từng trường.
  - Bảng hiện giá trị gốc (gạch ngang) và giá trị mới. Có xuất Excel.
- **Không sửa dữ liệu gốc:** giá trị mới lưu riêng ở bảng `field_adj`. Riêng dòng tiền dùng chung bảng `cf_adj`, nên sửa ở trang này thì B03 sau điều chỉnh cập nhật theo.
- Tab **Lịch sử điều chỉnh**: xem, bỏ và xuất toàn bộ điều chỉnh.
- Tuổi nợ "theo hợp đồng" dùng hợp đồng sau điều chỉnh.
- Nạp dữ liệu đọc thêm cột **biển số xe** (License Plate / TOC_LicensePlate / Vehicle / Biển số xe…). Dữ liệu đã nạp trước đây chưa có cột này; cần nạp lại file (chọn "Thay thế") thì mới hiện biển số gốc.

## v4.21.0 – 03/11/2026
**Bảng cân đối phát sinh theo đối tượng công nợ; số dư nội bộ theo dữ liệu gốc**
- **Mới – Báo cáo tài chính → "CĐPS theo đối tượng":** lấy từ dữ liệu gốc, theo đúng phía (TK ghi Nợ ↔ đối tượng Nợ, TK ghi Có ↔ đối tượng Có).
  - Cột: dư đầu kỳ Nợ/Có, phát sinh Nợ/Có, dư cuối kỳ Nợ/Có. Kỳ báo cáo dùng chung bộ chọn kỳ của báo cáo tài chính.
  - Lọc: tài khoản (TK công nợ, mọi TK có đối tượng, hoặc tự nhập), nhóm đối tượng trong danh mục, công ty nội bộ hoặc nhóm 1/2, tìm đối tượng.
  - Xem theo: đối tượng × TK, đối tượng, hoặc TK.
  - Nhấn đúp để xem bút toán của đúng đối tượng và TK đó. Có xuất Excel.
- **Sửa – Số dư giao dịch nội bộ:** không còn áp dụng các điều chỉnh "loại khỏi nội bộ / gán lại" vào số dư, để số dư khớp sổ gốc. Điều chỉnh chỉ còn áp dụng cho tổng hợp kỳ, chi tiết giao dịch và tổng hợp theo năm.
- Bảng truy nguồn số liệu báo cáo tài chính lọc được theo đối tượng (tham số `bp`).

## v4.20.1 – 03/11/2026
**Sửa lỗi Excel báo "Repaired… XML error" khi mở file xuất**
- Bản 4.19 chèn thẻ định dạng dòng (`sheetFormatPr`) sai vị trí trong sheet, nên Excel từ chối và xoá toàn bộ dữ liệu sheet. Đã bỏ thẻ này. Định dạng số, tiêu đề, màu, cố định dòng tiêu đề vẫn giữ nguyên.

## v4.20.0 – 03/11/2026
**Giao diện: tách rõ thanh chuyên đề và thanh báo cáo**
- Thanh trên **"Chuyên đề phân tích"** có nhãn nhỏ phía trên, kiểu tab gạch chân: tab đang mở có chữ cam, gạch chân cam, nền nhạt.
- Thanh dưới là các **báo cáo của chuyên đề đang mở**, hiển thị dạng nút tròn; nút đang chọn tô cam đặc, chữ trắng. Phía trước có tên chuyên đề (vd "▌Giao dịch nội bộ"). Bộ lọc nằm ở hàng riêng, cách thanh báo cáo bằng đường kẻ.
- Các chuyên đề khác (phải thu 138812, trích – huỷ trích…) dùng cùng kiểu nút cho thanh báo cáo con.
- Biểu đồ "Theo tháng" của giao dịch nội bộ hiển thị ổn định, luôn đủ chiều cao.

## v4.19.0 – 03/11/2026
**Giao dịch nội bộ chia 2 nhóm; file Excel xuất ra định dạng chuyên nghiệp**
- **Hai nhóm nội bộ:**
  - **Nhóm 1 – Công ty mẹ & công ty con** (mặc định TFU, VTC, STL, VTG; sửa được ở ô "Nhóm 1 (mẹ – con)").
  - **Nhóm 2 – Cùng tập đoàn** (các đơn vị còn lại).
  - Ô "Công ty nội bộ" chọn được cả nhóm 1 hoặc nhóm 2. Mỗi công ty có nhãn [N1] hoặc [N2].
  - Tích "Tách theo nhóm" để các bảng theo công ty (tổng hợp kỳ, số dư, theo năm) tách thành 2 phần, mỗi phần có dòng "Cộng nhóm". File Excel có thêm cột "Nhóm nội bộ".
- **Excel (mọi báo cáo):**
  - Phần đầu file: dòng tiêu đề báo cáo, dòng tên sheet và kỳ báo cáo, dòng ghi thời điểm lập.
  - Tiêu đề cột in đậm, nền cam, cố định khi cuộn; có lọc tự động.
  - Định dạng số: số tiền #,##0.00 (số âm màu đỏ, số 0 hiện "-"), số lượng và số dòng #,##0, ngày dd/mm/yyyy, tỷ lệ 0.0%.
  - Độ rộng cột tự động, kẻ viền ô, dòng Tổng/Cộng in đậm, tên sheet có dấu.
  - File mẫu số dư đầu kỳ và file danh mục đối tượng giữ dạng thô để nạp lại được. File GL Journal nhập ERP vẫn giữ đúng mẫu ERP.

## v4.18.1 – 03/11/2026
**Giao dịch nội bộ: loại TK thuế ở mọi báo cáo**
- Bút toán có vế đối tượng nội bộ là TK thuế 133 hoặc 333 (thuế GTGT, thuế nhà thầu, khấu trừ tại nguồn 33381…) bị loại khỏi Tổng hợp kỳ, Chi tiết giao dịch và Tổng hợp theo năm. Trước đây chỉ số dư nội bộ đã loại các TK này.

## v4.18.0 – 03/11/2026
**Số dư nội bộ: chỉ tính TK công nợ, có đầu kỳ – phát sinh – cuối kỳ theo khoảng ngày**
- Chỉ tính TK công nợ: 131, 136, 138, 141 (gồm 1412), 244, 1283, 1288, 331, 335, 336, 337, 338, 341, 344.
- Bỏ hẳn tiền 111/112/113, tài sản 211/213/241/242, thuế 133/333, lương 334, quỹ 353, vốn và lợi nhuận 4xx. Hệ thống chỉ gắn đối tượng cho các TK này theo bút toán gốc, nên chúng không phải số dư nội bộ.
- Chọn **Từ ngày – Đến ngày**. Số dư đầu kỳ là số dư trước "Từ ngày".
  - Bảng nhóm → TK cấp 3 → TK chi tiết: đầu kỳ, phát sinh Nợ/Có, cuối kỳ (dư Nợ, dư Có, ròng), tăng/giảm so với đầu kỳ.
  - Theo công ty: phải thu đầu kỳ/cuối kỳ, phải trả đầu kỳ/cuối kỳ, bù trừ và mức thay đổi.
  - Chọn một công ty để xem riêng các TK của công ty đó.
- Xuất Excel có đủ cột đầu kỳ và phát sinh.

## v4.17.0 – 03/11/2026
**Sắp xếp theo tiêu đề cột; lỗi mới: bút toán tay VTLMN có phát sinh tiền**
- **Sắp xếp:** nhấn tiêu đề cột của bất kỳ bảng nào để sắp xếp.
  - Lần 1 tăng dần ▲, lần 2 giảm dần ▼, lần 3 trả về thứ tự gốc.
  - Tự nhận biết số, ngày (dd/mm/yyyy, mm/yyyy) và chữ tiếng Việt. Ô trống luôn nằm cuối; dòng Tổng cộng / Cộng giữ nguyên ở cuối bảng.
  - Báo cáo có cấu trúc (B01, B02, B03, các bảng có dòng nhóm ở giữa) không bị sắp xếp, để giữ đúng mẫu biểu.
- **Quy tắc mới MANUAL_CASH (mức Cao):** chứng từ **VTLMN** (bút toán tay) ghi Nợ/Có TK tiền 111, 112, 113 thường là nhân viên điều chỉnh sai; thu/chi tiền phải đi qua phiếu thu, phiếu chi hoặc ngân hàng. Có hướng khắc phục và căn cứ kiểm toán (VSA 240). Phiên bản bộ quy tắc tăng lên 13, nên ứng dụng sẽ tự rà soát lại dữ liệu cũ.

## v4.16.0 – 03/11/2026
**Chuột phải để sao chép trên mọi bảng**
- Nhấn chuột phải vào bất kỳ ô nào của bất kỳ bảng nào (bút toán, báo cáo tài chính, công nợ, tồn kho, nội bộ…) để chọn một trong các mục:
  - Sao chép ô.
  - Sao chép dòng, hoặc dòng kèm tiêu đề.
  - Sao chép cả cột.
  - Sao chép toàn bộ bảng, có hoặc không kèm tiêu đề.
  - Sao chép vùng đang bôi đen.
- Dữ liệu ngăn cách bằng Tab nên dán thẳng vào Excel đúng cột. Số được bỏ dấu phân cách hàng nghìn, số trong ngoặc (1,234) chuyển thành −1234. Tiêu đề nhiều tầng được ghép lại, vd "Số dư đầu kỳ Nợ".

## v4.15.0 – 03/11/2026
**Báo cáo tài chính: truy nguồn số liệu, điều chỉnh dòng tiền, B03 trước / sau điều chỉnh**
- **Truy nguồn:** nhấn đúp một tài khoản (CĐSPS) hoặc một chỉ tiêu (B01, B02, B03 gián tiếp) để mở cửa sổ toàn màn hình gồm:
  - Các TK cấu thành, kèm dư đầu kỳ, phát sinh Nợ/Có, dư cuối kỳ.
  - Bút toán gốc trong kỳ, có bộ lọc: tìm kiếm, TK, TK đối ứng, Nợ/Có, tháng, đối tượng, khoản mục, người nhập, khoảng số tiền; kèm tổng Nợ, tổng Có, chênh lệch.
- **Điều chỉnh dòng tiền:** nhấn đúp một chỉ tiêu B03 (hoặc bấm "Rà soát & điều chỉnh dòng tiền") để xem từng bút toán thu/chi tiền.
  - Mỗi dòng có: dòng tiền nhân viên chọn trên ERP, gợi ý theo TK đối ứng, mã sau điều chỉnh.
  - Lọc được: NV chọn khác gợi ý, chưa chọn dòng tiền, đã/chưa điều chỉnh.
  - Tích chọn dòng rồi chuyển sang mã đúng, đặt theo gợi ý TK, hoặc bỏ điều chỉnh; kèm ghi chú.
- **B03 trực tiếp:** có 3 cột Trước điều chỉnh (theo dòng tiền nhân viên chọn; chưa chọn thì phân loại theo TK đối ứng), Sau điều chỉnh và Chênh lệch.
- **B03 gián tiếp sau điều chỉnh:**
  - Mục II, III (vd mã 21 mua sắm TSCĐ) lấy đúng số của báo cáo trực tiếp sau điều chỉnh.
  - Các khoản phải trả, phải thu và mã 07 tự cân đối lại theo bút toán kép, nên mã 20 luôn khớp trực tiếp.
  - Cũng có cột trước / sau điều chỉnh.
- File Excel ghi cả số trước điều chỉnh và sau điều chỉnh của B03.

## v4.14.1 – 03/11/2026
**Số dư nội bộ: bỏ tài khoản thuế**
- Số dư nội bộ tại ngày không còn tính TK thuế 133 (thuế GTGT được khấu trừ) và 333 (thuế và các khoản phải nộp Nhà nước). Thuế không phải công nợ nội bộ; hệ thống chỉ gắn thuế theo đối tượng của bút toán gốc.

## v4.14.0 – 03/11/2026
**B03-DN theo phương pháp gián tiếp: lập chính xác theo bút toán kép**
- Phương pháp gián tiếp được lập lại từ biến động Nợ − Có trong kỳ của từng TK không phải tiền, loại phần thu/chi tiền đã xếp vào hoạt động đầu tư/tài chính.
  - Mã 20 (gián tiếp) tự khớp với mã 20 (trực tiếp).
  - Lợi nhuận trước thuế (mã 01) khớp B02 mã 50.
  - Không còn dòng bù chênh lệch.
- Các mã được tính theo nhóm tài khoản:
  - 02 khấu hao: 214. 03 dự phòng: 229, 352. 04 chênh lệch tỷ giá: 413.
  - 05 lãi/lỗ hoạt động đầu tư: phần thu nhập đã xếp vào mục II.
  - 09 phải thu, 10 hàng tồn kho, 11 phải trả, 12 chi phí trả trước, 13 chứng khoán kinh doanh.
  - 15 thuế TNDN: 821, 3334.
- Mã 07 gồm biến động phi tiền tệ của các TK khác, vd. mua TSCĐ/XDCB qua công nợ. Có bảng chi tiết theo TK ở cả màn hình và file Excel.
- Màn hình ghi rõ hai kết quả kiểm tra: mã 20 gián tiếp so với trực tiếp, và LNTT so với B02.

## v4.13.0 – 03/11/2026
**Đối chiếu số dư phân tích với sổ cái (tuổi hàng tồn, tuổi nợ)**
- Bảng tổng hợp theo tài khoản có thêm 3 cột:
  - **Số dư thuần** = giá trị tồn dương + tồn âm (hoặc số dư + dư ngược chiều).
  - **Số dư sổ cái** = Nợ − Có của toàn bộ bút toán đến ngày báo cáo.
  - **Chênh lệch**: ✓ nếu khớp.
- Thẻ "Giá trị hàng tồn" ghi thêm số dư thuần gồm cả tồn âm.
- Khi đang lọc theo đối tượng, cột đối chiếu được ẩn, vì sổ cái tính cho toàn bộ đối tượng.

## v4.12.0 – 03/11/2026
**Tuổi hàng tồn theo đối tượng; giao diện tràn màn hình**
- Thêm ô chọn **Đối tượng**. Khi chọn, ứng dụng tự chuyển sang "Đối tượng × Mặt hàng", hiện đối tượng đó đang giữ mặt hàng nào, số lượng, giá trị, tồn bao lâu và nhóm tuổi; nhấn đúp để xem sổ bút toán.
- Cách tính mới "Đối tượng × Mặt hàng" có cột Đối tượng và Mặt hàng tách riêng. Xuất Excel theo đối tượng đang chọn.
- Nội dung các trang trải hết chiều rộng màn hình, không còn bị giới hạn 1500px khiến hai bên trống.
- Biểu đồ cơ cấu tuổi hàng tồn hiển thị đúng khi mới mở trang.

## v4.11.0 – 03/11/2026
**Số dư nội bộ theo nhóm và tài khoản**
- Số dư nội bộ tại ngày được chia thành 3 nhóm:
  - Nhóm phải thu: TK loại 1–2 (131, 136, 138, 141…).
  - Nhóm phải trả: TK loại 3 (331, 335, 336, 338…).
  - Nhóm vốn: TK loại 4.
- Mỗi nhóm chia tiếp: tài khoản cấp 3 → tài khoản chi tiết, kèm dư Nợ, dư Có, số dư ròng theo bản chất nhóm và số công ty.
- Bảng theo công ty có các cột phải thu, phải trả, bù trừ (thu − trả), phần ước tính (335/1317).
- Cảnh báo tài khoản dư ngược chiều, vd. 331 dư Nợ (trả trước người bán), 131 dư Có (người mua trả trước).
- Nhấn đúp nhóm tài khoản hoặc tài khoản chi tiết để xem bút toán. File Excel có thêm sheet "Theo nhom tai khoan".

## v4.10.0 – 03/11/2026
**Tuổi nợ theo từng đối tượng; tách TK 1412 (tạm ứng vật tư)**
- TK 1412 – Tạm ứng vật tư có dòng riêng trong tuổi nợ; TK 141 tổng hợp không còn gồm 1412. Thêm nút xem nhanh "1412 tạm ứng vật tư theo đối tượng".
- Tuổi hàng tồn kho có thêm TK 1412 (vật tư đã tạm ứng, chưa nhập kho).
- Bảng mới **Tuổi nợ theo từng đối tượng**: gộp mọi TK công nợ của mỗi đối tượng, gồm phải thu, phải trả, ròng, các nhóm tuổi nợ, tuổi tối đa, dư ngược chiều.
  - Đối tượng lấy theo đúng phía hạch toán: TK Nợ ↔ đối tượng Nợ, TK Có ↔ đối tượng Có.
  - Có ô chọn đối tượng, ô tìm kiếm và 4 cách sắp xếp: số dư, quá hạn > 90 ngày, tuổi lâu nhất, dư ngược.
  - Bấm một đối tượng để lọc bảng chi tiết; nhấn đúp để mở từng tài khoản của đối tượng, nhấn đúp tiếp để xem sổ bút toán.
- File Excel tuổi nợ có thêm sheet "Theo doi tuong".

## v4.9.0 – 03/11/2026
**Giao dịch nội bộ: điều chỉnh đối tượng chọn sai, xem chi tiết toàn màn hình**
- Cửa sổ chi tiết mở toàn màn hình, có nút Thu nhỏ / Toàn màn hình.
- Lọc trong cửa sổ chi tiết: tìm chứng từ, diễn giải, đối tượng, người nhập; lọc theo nghiệp vụ, công ty, tài khoản, khoảng số tiền; chỉ dòng ước tính, nghi ngờ hoặc đã gán lại; sắp xếp.
- Tích chọn dòng để **Loại khỏi nội bộ** (từng dòng hoặc cả chứng từ) hoặc **Gán lại** sang công ty nội bộ đúng; kèm ghi chú lý do.
- Chế độ mới **Điều chỉnh đối tượng**: xem và bỏ các điều chỉnh đã lưu, xuất Excel; tìm chứng từ để đưa giao dịch bị chọn nhầm đối tượng bên ngoài vào nội bộ.
- Mọi điều chỉnh áp dụng cho tất cả báo cáo nội bộ: tổng hợp kỳ, số dư tại ngày, chi tiết, theo năm.
- Cảnh báo "Nghi ngờ sai đối tượng" khi diễn giải nhắc tới mã hoặc tên một công ty nội bộ khác với công ty đang gắn.

## v4.8.0 – 03/11/2026
**Báo cáo giao dịch nội bộ (4 chế độ)**
- Tổng hợp kỳ: chọn từ tháng – đến tháng, lọc theo công ty nội bộ, có ô tích **Không tính TK ước tính (335, 1317)**.
- Số dư nội bộ tại ngày: số dư của các tài khoản thuộc nhóm 1–4 theo từng công ty và tài khoản, kèm dư Nợ / dư Có và ngày phát sinh cuối.
- Chi tiết giao dịch từ ngày đến ngày, xuất được Excel.
- Tổng hợp theo năm (chọn nhiều năm): phần mua tách riêng 627 / 641 / 642 / chi phí khác / hàng hoá – vật tư (15x) / tài sản (211, 213, 241, 242); phần bán gồm doanh thu 511/512/515/711, trừ các khoản giảm trừ.
- Khi cả hai vế đều là đối tượng nội bộ, ứng dụng lấy vế công nợ (13x/14x/33x/34x/35x).

## v4.7.1 – 03/11/2026
**Giao dịch nội bộ / Thanh toán quốc tế: báo rõ lý do khi chưa có số liệu**
- Khi trang không có số liệu, ứng dụng nêu đúng nguyên nhân:
  1. Chưa nạp danh mục đối tượng. Có nút "Nạp file danh mục đối tượng" ngay trên trang, nạp xong số liệu hiện luôn.
  2. Danh mục có nhưng không đối tượng nào trong dữ liệu thuộc nhóm NB / TT / BN_QT / ROAMING.
  3. Có đối tượng nhưng không phát sinh trong kỳ đang chọn.
- Hiện thống kê danh mục: số đối tượng, số khớp với dữ liệu, số đối tượng theo từng nhóm.

## v4.7.0 – 03/11/2026
**Danh mục đối tượng, phân tích giao dịch nội bộ và thanh toán quốc tế**
- **Trang mới "Danh mục đối tượng":**
  - Nạp từ Excel theo mẫu `2026.10_DANH_MUC_KHACH_HANG_TIMOR` (Code_Name, Code, Name, Kind Of Customer, Code_NB, Name_NB). Hai cách nạp: thêm / cập nhật, hoặc thay toàn bộ.
  - Thêm, sửa, xoá từng dòng hoặc xoá nhiều dòng; tìm kiếm, lọc theo nhóm, chia trang; xuất Excel.
  - Các nhóm: NV nhân viên, BN_TM đối tác Timor, BN_QT đối tác quốc tế, ROAMING, NB nội bộ (kèm mã / tên công ty nội bộ), TT trung tâm / chi nhánh, NH ngân hàng, NO khác. Có thể thêm nhóm khác.
  - Khớp với đối tượng trong dữ liệu theo "Mã_Tên", nếu không có thì theo Mã. Có danh sách "đối tượng trong dữ liệu chưa có trong danh mục" để thêm nhanh.
- **Phân tích chuyên sâu → Giao dịch nội bộ:**
  - Giao dịch với các công ty nội bộ (NB, tuỳ chọn gồm cả TT), chia thành doanh thu, giảm trừ doanh thu, chi phí, mua hàng / vật tư / tài sản, bán / xuất hàng, thu tiền, trả tiền, công nợ / bù trừ.
  - Xem theo tháng (biểu đồ), theo công ty nội bộ, theo mã đối tượng. Nhấn đúp một ô để xem bút toán. Xuất Excel.
- **Phân tích chuyên sâu → Thanh toán quốc tế:**
  - Các lần chi tiền (Có 111/112/113) cho đối tác BN_QT và ROAMING.
  - Mỗi tháng: số lần chuyển, số đối tác, tổng tiền, TK ngân hàng.
  - Phí chuyển tiền ước tính theo cài đặt: phí cố định / lần + %, có tối thiểu / tối đa.
  - So sánh với phí ngân hàng đã hạch toán (Nợ 635/642/627, diễn giải có bank charge / fee / SWIFT / remittance).
  - Xem theo đối tác và danh sách từng lần chuyển. Xuất Excel.
- **Tác vụ nền:** thêm chỉ mục theo đối tượng (một lần, chạy nền khi mở ứng dụng) để các phân tích theo đối tượng chạy nhanh.

## v4.6.0 – 31/10/2026
**Lọc theo số dư tại ngày đang chọn – phải thu 138812**
- Ô chọn đối tượng hiện số dư tại "Tại ngày" ngay sau tên, ví dụ "ABC — còn nợ 2,200", "XYZ — dư Có 7,650", "… — hết số dư".
- Thêm bộ lọc "Số dư tại dd/mm/yyyy", mỗi lựa chọn kèm số đối tượng:
  - Còn nợ (dư Nợ).
  - Dư Có.
  - Còn số dư (Nợ hoặc Có).
  - Hết số dư.
- Khi lọc theo số dư, ô chọn đối tượng chỉ còn các đối tượng thoả điều kiện. Các ô tổng hợp, tuổi nợ, cảnh báo, bảng đối tượng tính lại theo bộ lọc.

## v4.5.1 – 31/10/2026
**Sửa lỗi lọc đối tượng ở trang phải thu 138812**
- **Lỗi:** chọn đối tượng A xong thì không chọn lại được đối tượng khác. Ô gõ có gợi ý của trình duyệt chỉ hiện các tên chứa chữ đang có trong ô, nên chỉ còn lại A.
- **Ô chọn thả xuống "Đối tượng":** liệt kê đủ mọi đối tượng theo tên (⚠ = rủi ro cao), dòng đầu "— Tất cả đối tượng —" để bỏ lọc.
- **Ô "Tìm":** gõ một phần tên hoặc mã để lọc nhiều đối tượng; bấm vào ô thì chữ cũ tự được chọn để gõ đè.
- Bấm tên đối tượng trong bảng thì ô chọn tự chuyển sang đối tượng đó.

## v4.5.0 – 31/10/2026
**Lọc theo tài khoản chi tiết 335**
- Ô chọn "TK chi tiết" (Tất cả TK 335 / 3353 – Accrued vas, roaming… / 3358 – Other accrued expenses…), danh sách tự lấy theo dữ liệu. Có ở:
  - "Trích – huỷ trích 335": đối chiếu chi tiết, theo kỳ, theo đối tượng, theo khoản mục, theo nhân viên, tuổi khoản treo, lập trích trước kỳ mới.
  - "Trích trước 335 & Phân bổ 242".
- Áp dụng cho:
  - File huỷ trích và file trích trước để import ERP.
  - Xuất Excel; tên file có số TK.
  - Sổ chi tiết khi nhấn đúp.
- Lựa chọn được nhớ cho lần mở sau.
- **Sửa lỗi:** đổi bộ lọc khi đang ở chế độ "Lập trích trước kỳ mới" có thể báo lỗi giao diện.

## v4.4.0 – 31/10/2026
**Lọc chi tiết từng đối tượng trong phân tích phải thu 138812**
- Thanh lọc mới:
  - **Đối tượng:** gõ tên hoặc mã, có danh sách gợi ý.
  - **Mức rủi ro:** Cao / Trung bình / Thấp.
  - **Loại cảnh báo.**
  - **Chỉ đối tượng có cảnh báo.**
  - Nút "Xoá lọc", nhãn "Đang lọc x / y đối tượng". Bộ lọc được nhớ cho lần mở sau.
- Các ô tổng hợp, biểu đồ tuổi nợ, bảng cảnh báo và bảng đối tượng tính lại theo bộ lọc.
- Khi lọc còn đúng một đối tượng, chi tiết hiện ngay trong trang: cảnh báo, từng khoản doanh thu được trừ bởi chứng từ thu nào, còn nợ, quá hạn; từng lần thu trừ cho khoản nào.
- Bấm vào tên đối tượng trong bảng để lọc nhanh theo đối tượng đó.
- **Sửa lỗi:** thanh "Đang tải dữ liệu…" che hàng tab nên không bấm được tab trong lúc tải.

## v4.3.0 – 31/10/2026
**Phân tích chuyên sâu phải thu 138812 theo đối tượng (nghi chọn sai đối tượng khi giảm trừ công nợ)**
- Trang mới "Phân tích chuyên sâu → Phải thu 138812 theo đối tượng". Nhập được TK khác (ví dụ 138811, 131), chọn ngày tính và số ngày hạn thanh toán.
- **Phân bổ tiền thu cho từng khoản phải thu**, theo trình tự thời gian:
  - Ưu tiên khoản có cùng mã tham chiếu trong diễn giải (mã thuê bao `dil0046_gftth_…`, số điện thoại, số hoá đơn, số hợp đồng).
  - Sau đó khoản đúng số tiền và cùng kỳ dịch vụ, rồi đến khoản cũ nhất.
  - Tiền trả trước được giữ lại và trừ cho doanh thu ghi nhận sau.
- **(1) Tiền thu có thể thuộc đối tượng khác:**
  - Mã tham chiếu trong diễn giải thuộc khoản phải thu của đối tượng khác.
  - Thu tiền khi đối tượng không còn nợ, mà số tiền khớp đúng khoản đang nợ của đối tượng khác.
  - Diễn giải nêu tên đối tượng khác (ít nhất 2 từ đặc trưng).
- **(2) Doanh thu sai đối tượng / ghi thiếu doanh thu:**
  - Khoản nợ còn treo trong khi tiền thu cùng mã lại ghi cho đối tượng khác.
  - Khoản nợ có thể đã được thu nhưng tiền ghi cho đối tượng khác.
  - Thu tiền nhưng đối tượng chưa có doanh thu.
  - Thu tiền kỳ X nhưng không có doanh thu kỳ X.
  - Doanh thu định kỳ thiếu tháng.
  - Thu vượt phải thu, dư Có.
  - Thu tiền ghi vào đối tượng chung (chi nhánh) dù diễn giải có mã khách hàng.
- **(3) Theo đối tượng:**
  - Phải thu, giảm trừ, đã thu, còn nợ, tuổi nợ 7 nhóm, tuổi tối đa, lần thu gần nhất, số cảnh báo.
  - Mức rủi ro Cao / Trung bình / Thấp.
- **Chi tiết đối tượng (nhấn đúp):**
  - Từng khoản doanh thu được trừ bởi chứng từ thu nào, theo cách khớp nào; còn nợ, hạn, số ngày quá hạn.
  - Từng lần thu trừ cho khoản nào, phần chưa phân bổ.
- Xuất Excel gồm các sheet Đối tượng, Cảnh báo, Tổng hợp.
- **Sửa lỗi:** chuyển giữa các tab con của Phân tích chuyên sâu đôi khi làm mất thao tác nhấn đúp.

## v4.2.0 – 31/10/2026
**Gom lỗi theo chứng từ nhanh hơn**
- **Bảng gom sẵn:** lỗi theo chứng từ × tháng × người nhập × bộ phận × trạng thái × nhóm lỗi.
  - Dùng cho chế độ "Theo chứng từ" trên trang Lỗi nhập liệu khi lọc theo người nhập, tháng, bộ phận, trạng thái, nhóm lỗi (hoặc không lọc).
  - Lọc theo loại lỗi hoặc mức độ vẫn gom trực tiếp, đã có chỉ mục.
  - Dựng lại sau mỗi lần phân tích (chỉ các tháng trong kỳ).
  - Khi đổi trạng thái lỗi, các chứng từ liên quan được tính lại ngay.
- **Tốc độ** đo trên 1,3 triệu dòng / 3 triệu cảnh báo: từ 4,2–5,2 giây xuống 0,2–2,1 giây. Chế độ mặc định được tính sẵn, mở ra 0,24 giây.
- **Bộ nhớ đệm:** bỏ qua các ô lọc đang để trống khi so khớp, nên dùng lại được kết quả tính sẵn.
- **Kiểm tra:** kết quả khớp từng dòng với cách gom cũ, kể cả sau khi đổi trạng thái.

## v4.1.0 – 31/10/2026
**Sửa lỗi "Đang tải dữ liệu…" rất lâu với dữ liệu trên 1 triệu dòng, thêm thanh tiến độ**

Nguyên nhân: ở v3.9–4.0 mọi truy vấn xếp hàng trong một luồng. Khi mở ứng dụng, luồng này bận tính sẵn trang Tổng quan, bộ lọc lỗi, Báo cáo (5–7 giây mỗi việc trên dữ liệu lớn), nên trang đang mở phải chờ.

- **Nhiều luồng truy vấn:**
  - 2–3 luồng chạy song song; trang đang mở không phải xếp hàng sau trang khác.
  - Chỉ tính sẵn khi có luồng rảnh, luôn chừa một luồng cho người dùng.
  - Bộ nhớ đệm dùng chung; truy vấn trùng đang chạy thì dùng chung kết quả.
  - Tính sẵn thêm Công nợ, Tồn kho, danh sách cần khắc phục.
- **Bảng đếm tổng hợp:**
  - Lỗi: theo tháng × quy tắc × mức × trạng thái × người nhập × bộ phận.
  - Bút toán: theo tháng × người nhập.
  - Tổng quan, bộ lọc lỗi, Báo cáo, Chấm điểm nhân viên đọc vài nghìn dòng thay vì hàng triệu.
  - Đổi trạng thái lỗi thì bảng được cộng trừ tại chỗ.
- **Thanh tiến độ tải dữ liệu:** hiện phần trăm, số phần đã tải và thời gian còn lại ước tính (học theo thời gian các lần mở trước). Áp dụng cho chuyển trang và chuyển tab trong Phân tích chuyên sâu và Báo cáo tài chính.
- **Lập trích trước kỳ mới:**
  - Trước đây vẽ cùng lúc hàng nghìn dòng có ô nhập, làm treo giao diện 10–18 giây.
  - Nay hiển thị 300 dòng mỗi lần, có ô tìm kiếm và nút "Hiển thị thêm".
- Các bảng phân tích hiển thị tối đa 1.000 dòng (xuất Excel để xem đủ).
- **Phân tích 1 tháng:**
  - Quy tắc "nghi trùng lặp" chỉ so với các dòng cùng TK Nợ / TK Có / số tiền, có chỉ mục riêng.
  - Bảng đếm lỗi chỉ dựng lại các tháng trong kỳ.
  - Tiến độ hiện chi tiết từng quy tắc toàn cục.
- Trang Quản lý dữ liệu đếm số dòng mỗi tháng theo chỉ mục: 82 ms thay vì quét toàn bảng.
- Đo trên 1,3 triệu dòng với 3 triệu cảnh báo:
  - Mở ứng dụng ~1,5 giây.
  - Lần đầu mở mỗi trang 0,1–2,4 giây; lần sau 0,1–0,5 giây.
  - Trước đây nhiều trang 5–18 giây.

## v4.0.0 – 31/10/2026
**Sổ số dư tổng hợp theo tháng: lập báo cáo tài chính tức thì cho dữ liệu nhiều năm**
- **Sổ số dư tổng hợp (khoá sổ theo tháng)** được lưu sẵn trong CSDL:
  - Phát sinh Nợ/Có theo tháng × tài khoản chi tiết.
  - Phát sinh công nợ theo tháng × đối tượng (131, 331, 138, 338, 141, 136, 336).
  - Số dư đầu kỳ, phát sinh, cuối kỳ của **mọi tháng**, cộng dồn từ tháng đầu tiên. Tháng không phát sinh vẫn có số dư.
- **Báo cáo đọc số dư đầu kỳ trực tiếp** từ sổ, không cộng lại hàng triệu bút toán từ năm 2015. Đo trên 647.000 dòng:

| Báo cáo | Trước | Sau |
|---|---|---|
| Bảng cân đối số phát sinh | 1,0 s | 0,02 s |
| B01 | 1,9 s | 0,06 s |
| B09 | 1,9 s | 0,3 s |
| Đổi kỳ báo cáo (năm/quý/tháng) | 1–4 s | 0,1–0,3 s |

- **Tự cập nhật khi nạp/xoá dữ liệu:** chỉ tính lại phát sinh của tháng thay đổi (0,05 s mỗi tháng), rồi cộng dồn lại số dư.
- Nút "Tổng hợp lại toàn bộ" và dòng trạng thái của sổ trên trang Báo cáo tài chính.
- Lần đầu mở bản mới, ứng dụng tự tổng hợp sổ một lần (khoảng 2 giây trên 650.000 dòng).
- Báo cáo tài chính luôn dùng **toàn bộ dữ liệu đã nạp**, không phụ thuộc lựa chọn tháng "đưa vào phân tích", để số dư liên tục qua các năm.

## v3.9.0 – 31/10/2026
**Tối ưu cho dữ liệu 1–2 triệu dòng và hàng triệu cảnh báo**

Đo trên 647.000 dòng với 1,17 triệu cảnh báo:

| Thao tác | Trước | Sau |
|---|---|---|
| Tổng quan (lần đầu) | 7,0 s | ~0 s (tính sẵn) |
| Bộ lọc trang Lỗi | 9,4 s | 0,01 s |
| Danh sách lỗi | 3,1 s | 0,4 s |
| Gom theo chứng từ | 4,9 s | 1,6 s |
| Báo cáo & Thông báo | 4,7 s | ~0 s |
| Phân tích toàn bộ dữ liệu | 102 s | 42 s |
| Phân tích 1 tháng | 16 s | 7,6 s |
| Mở lại trang đã xem | như lần đầu | < 0,1 s |

- **Bảng lỗi ghi sẵn thông tin:** tháng, người nhập, bộ phận, chứng từ và trạng thái xử lý được lưu ngay trong bảng lỗi, kèm chỉ mục bao phủ. Đếm và lọc cảnh báo không còn phải nối với bảng 1,5 triệu dòng hạch toán. Trạng thái tự đồng bộ khi bấm Đã khắc phục / Không phải lỗi.
- **Danh sách lỗi lấy trang trước:** chỉ lấy đúng 200 dòng của trang đang xem rồi mới đọc chi tiết bút toán.
- **Phân tích chạy song song:** quy tắc từng dòng chạy trên nhiều luồng CPU (số luồng = số nhân − 1, tối đa 6).
  - Phân tích kỳ lớn: tạm gỡ chỉ mục khi xoá và ghi hàng loạt, dựng lại một lần ở cuối.
  - Phân tích một tháng: giữ nguyên chỉ mục.
- **Bộ nhớ đệm truy vấn:**
  - Kết quả các trang được giữ lại cho tới khi dữ liệu thay đổi.
  - Khi rảnh, ứng dụng tính sẵn các trang Tổng quan, bộ lọc lỗi, Báo cáo.
- **Lần mở đầu tiên sau khi nâng cấp:** ứng dụng tự bổ sung các cột mới cho bảng lỗi. Bước này mất khoảng 20–40 giây với 1–2 triệu cảnh báo và chỉ chạy một lần.

## v3.8.0 – 31/10/2026
**Thuyết minh báo cáo tài chính (B09-DN, TT99/2025)**
- Phần I–IV và VII là nội dung văn bản: đặc điểm hoạt động, kỳ kế toán và đơn vị tiền tệ, chế độ kế toán áp dụng, chính sách kế toán, thông tin khác.
  - Có sẵn nội dung mẫu, sửa trực tiếp trên màn hình rồi bấm "Lưu nội dung"; nội dung được lưu trong CSDL để dùng lại cho các kỳ sau.
- Phần V–VI lập tự động theo kỳ đang chọn, khớp với B01/B02:
  - **Biến động đầu kỳ – tăng – giảm – cuối kỳ theo TK chi tiết:** tiền, đầu tư tài chính, phải thu khác, hàng tồn kho, chi phí trả trước, TSCĐ và hao mòn, XDCB, thuế, phải trả người lao động, chi phí phải trả, phải trả khác, vay, vốn chủ sở hữu, doanh thu, giá vốn.
  - **10 đối tượng có số dư lớn nhất:** phải thu khách hàng, trả trước người bán, phải trả người bán, người mua trả trước.
  - **Doanh thu, chi phí, thu nhập khác:** doanh thu và chi phí tài chính, chi phí bán hàng và quản lý doanh nghiệp, thu nhập và chi phí khác, chi phí theo 15 khoản mục lớn nhất, thuế TNDN.
- Excel bộ báo cáo tài chính thêm sheet B09-DN.

## v3.7.0 – 31/10/2026
**Báo cáo tài chính theo tháng, quý, năm**
- Trang Báo cáo tài chính thêm ô chọn "Kỳ báo cáo": Tháng, Quý, Năm, Luỹ kế từ đầu năm, Khoảng tháng. Áp dụng cho cả Bảng cân đối số phát sinh, B01, B02, B03 và file Excel.
- Kỳ chưa đủ tháng (ví dụ quý 4 hoặc năm 2026 mới có dữ liệu đến tháng 10) được tính đến tháng cuối có dữ liệu và có nhãn báo rõ.
- So sánh B02 luôn trên cùng số tháng:
  - Cùng kỳ năm trước.
  - Kỳ liền trước: tháng trước, quý trước hoặc năm trước.

## v3.6.0 – 31/10/2026
**Báo cáo lưu chuyển tiền tệ (B03-DN), cập nhật theo Thông tư 99/2025/TT-BTC**
- **Phương pháp trực tiếp:**
  - Mỗi bút toán thu/chi TK 111, 112, 113 được xếp vào chỉ tiêu theo TK đối ứng. Ví dụ: 131/511 vào mã 01; 331, hàng tồn kho, chi phí vào mã 02; 334 vào mã 03; 3334/821 vào mã 05; TSCĐ/XDCB vào mã 21; 128 vào mã 23/24; 411 vào mã 31/32; 341 vào mã 33/34; 421 vào mã 36.
  - Chuyển tiền giữa các TK tiền được loại ra.
- **Phương pháp gián tiếp:**
  - Đi từ lợi nhuận trước thuế, điều chỉnh khấu hao (TK 214), dự phòng, lãi đầu tư.
  - Biến động phải thu, hàng tồn kho, phải trả, chi phí trả trước lấy theo số dư đầu kỳ và cuối kỳ.
  - Mã 07 là phần chênh lệch để mã 20 khớp với dòng tiền thực tế.
- Kiểm tra: tiền đầu kỳ + lưu chuyển thuần + ảnh hưởng tỷ giá = tiền cuối kỳ trên sổ.
- Bảng phân loại dòng tiền theo TK đối ứng để kiểm tra.
- Đổi tên mẫu theo TT99: "Báo cáo tình hình tài chính" (B01-DN), B02-DN, B03-DN.
- Excel bộ báo cáo tài chính gồm 7 sheet: CĐSPS, B01, B02, B03 trực tiếp, B03 gián tiếp, phân loại dòng tiền, thông tin.

## v3.5.0 – 31/10/2026
**Báo cáo tài chính lập tự động từ dữ liệu hạch toán**
- Trang mới "Báo cáo tài chính", chọn kỳ từ tháng đến tháng:
  - **Bảng cân đối số phát sinh:** dư đầu kỳ, phát sinh, dư cuối kỳ (Nợ/Có); xem theo TK cấp 1 hoặc chi tiết; kiểm tra tổng Nợ = tổng Có.
  - **Bảng cân đối kế toán (B01-DN, TT200 rút gọn):**
    - Số cuối kỳ và số đầu kỳ.
    - Công nợ 131/331/138/338/141/136/336 được tách dư Nợ và dư Có theo từng đối tượng.
    - Kết quả chưa kết chuyển được đưa vào chỉ tiêu LNST chưa phân phối.
    - Kiểm tra tổng tài sản = tổng nguồn vốn và cảnh báo TK chưa được đưa vào chỉ tiêu nào.
  - **Kết quả kinh doanh (B02-DN):** so sánh với cùng kỳ năm trước hoặc kỳ liền trước; nhấn đúp một chỉ tiêu để xem bút toán.
- Số dư đầu kỳ = luỹ kế các tháng đã nạp trước kỳ (kể cả số dư đầu kỳ nhập từ file mẫu); không có dữ liệu trước kỳ thì bằng 0.
- Xuất Excel 4 sheet: CĐSPS, B01-DN, B02-DN, Thông tin.
- Bảng cân đối số phát sinh lập trong khoảng 1 giây trên 650.000 dòng.

## v3.4.0 – 31/10/2026
**Lập file trích trước chi phí để import vào ERP**
- Màn hình mới: "Trích – huỷ trích 335 → Lập trích trước kỳ mới".
  - Chọn kỳ dịch vụ mẫu và kỳ trích mới.
  - Các dòng trích kỳ mẫu được sao chép sang kỳ mới, giữ nguyên TK, đối tượng, khoản mục, Group cost, Services, Location.
  - Diễn giải tự đổi tháng, ví dụ "December 2026" thành "January 2027", hoặc "tháng 12/2026" thành "tháng 01/2027".
- Trên màn hình có thể sửa số tiền ước tính và diễn giải từng dòng, bỏ chọn dòng không trích.
- Cảnh báo khi kỳ mới đã có trích của cùng đối tượng × khoản mục, để tránh trích trùng. Các dòng này mặc định bỏ chọn.
- Xuất file .xls đúng mẫu GL Journal (126 cột) kèm file _DoiChieu.xlsx.

## v3.3.0 – 31/10/2026
**Xuất file huỷ trích để import vào ERP**
- Cách dùng:
  - Vào "Trích – huỷ trích 335 → Đối chiếu chi tiết", tích chọn các khoản còn treo (có nút chọn nhanh mọi khoản "Chưa huỷ trích").
  - Bấm "Xuất file huỷ trích (import ERP)".
- File .xls đúng mẫu Export_GL_Journal của ERP (126 cột, theo file mẫu 2026.08_HUY_IT_SLA):
  - Mỗi dòng đảo dòng trích gốc với số tiền âm bằng số còn treo.
  - Giữ nguyên TK Nợ/Có, đối tượng, khoản mục, Department Sub, Group cost, Services, Location.
- Nhập trên màn hình: ngày hạch toán (tự tính kỳ), hạn thanh toán, bộ phận, loại chứng từ, số chứng từ, diễn giải.
- Kèm file _DoiChieu.xlsx liệt kê chứng từ trích gốc, số huỷ và các thông tin còn thiếu để kiểm tra trước khi import.
- Nạp thêm các cột Group cost, Services, Location, Project, Period:
  - Dữ liệu đã nạp trước đây: dùng "Bổ sung thông tin" với file gốc để điền các cột này.

## v3.2.0 – 31/10/2026
**Báo cáo quản lý trích trước – huỷ trích – chi phí thực tế – thanh toán (TK 335)**
- Trang "Phân tích chuyên sâu → Trích – huỷ trích 335", 6 chế độ xem:
  - Đối chiếu chi tiết.
  - Theo kỳ dịch vụ (có biểu đồ).
  - Theo đối tượng.
  - Theo khoản mục.
  - Theo nhân viên.
  - Tuổi khoản trích còn treo.
- KPI: đã trích, đã huỷ / quyết toán, còn treo 335, chi phí thực tế (đã / chưa thanh toán), chi phí nghi ghi 2 lần.
- Thanh toán thực tế:
  - Các khoản Nợ 331 của đối tượng được phân bổ cho hoá đơn cũ trước (FIFO).
  - Hiển thị số đã thanh toán, số chưa thanh toán và ngày thanh toán của từng khoản.
- Thêm tình trạng "Đã huỷ / quyết toán" và "Huỷ trích của kỳ trước dữ liệu".
- Chênh lệch thực tế − trích cho thấy độ chính xác của số ước tính theo đối tượng và khoản mục.
- Xuất Excel 6 sheet: Đối chiếu chi tiết, Theo kỳ dịch vụ, Theo đối tượng, Theo khoản mục, Theo nhân viên, Tuổi khoản treo.

## v3.1.0 – 31/10/2026
**Phát hiện "đã ghi chi phí thực tế nhưng chưa huỷ trích 335"**
- Cách ghép: đối chiếu khoản trích trước (Nợ 6xx/Có 335), khoản huỷ trích (Có 335 số âm hoặc Nợ 335/Có 6xx) và chi phí thực tế (Nợ 6xx/Có 331, 111, 112…) theo đối tượng × khoản mục × kỳ dịch vụ.
- Kỳ dịch vụ đọc từ diễn giải, ví dụ "In April 2026" hoặc "tháng 10/2026".
- Quy tắc lỗi mới "Đã ghi chi phí thực tế nhưng chưa huỷ trích":
  - Mức Cao: khớp đúng kỳ dịch vụ.
  - Mức Trung bình: kỳ suy ra từ tháng hạch toán.
  - Gắn vào bút toán chi phí thực tế của nhân viên, nên vào báo cáo và email nhắc nhở.
- Trang "Phân tích chuyên sâu → Chưa huỷ trích 335":
  - Tổng chi phí nghi ghi 2 lần, tổng hợp theo nhân viên.
  - Bảng đối chiếu: đã trích / đã huỷ / còn treo / thực tế, kèm chứng từ, hoá đơn, mức độ tin cậy.
  - Lọc: chưa huỷ, huỷ vượt, chưa có thực tế, đã huỷ đúng.
- Đây là thay đổi quy tắc: cần "Phân tích dữ liệu" lại.

## v3.0.0 – 31/10/2026
**Phân tích chuyên sâu & vận hành an toàn**
- Trang mới "Phân tích chuyên sâu":
  - Chi phí định kỳ: tháng bị thiếu hoặc ghi trùng.
  - Biến động bất thường so với trung bình 12 tháng, theo khoản mục, đối tượng, tài khoản và bộ phận.
  - TK 335 trích trước (quá hạn, quyết toán vượt trích) và TK 242 phân bổ theo lịch.
  - Chấm điểm nhân viên.
  - Benford và tỷ lệ số tròn.
  - Nhà cung cấp: tập trung, NCC mới, tên gần giống, trả trước khi có hoá đơn.
  - Kiểm tra tỷ giá.
- Số dư đầu kỳ: tải file mẫu và nạp số dư (công nợ, tạm ứng, tồn kho, 335). Số dư đầu kỳ không bị tính là lỗi.
- Cài đặt ngưỡng cảnh báo theo quy chế công ty.
- Nạp file trùng tháng có thêm lựa chọn "Gộp", chỉ thêm bút toán chưa có.
- Sao lưu:
  - Sao lưu ngay, khôi phục.
  - Tự sao lưu trước khi xoá hoặc nạp số dư; giữ 10 bản.
- Báo cáo tổng hợp rủi ro 1 trang dạng PDF.
- Tuổi nợ nhanh hơn khoảng 3,5 lần.

## v2.9.0 – 31/10/2026
**Không còn treo máy khi dữ liệu lớn**
- Mọi truy vấn báo cáo chạy trong worker thường trực – cửa sổ luôn phản hồi (độ trễ < 10 ms khi đang tải báo cáo trên 647.000 dòng); hiển thị "Đang tải dữ liệu…".
- Bảng tổng hợp sẵn (tháng × TK × khoản mục × bộ phận, TK loại 5–8): Kết quả kinh doanh 5,7 → 0,4 giây; Doanh thu & Chi phí 2,3 → 0,4 giây. Tự cập nhật khi nạp/xoá dữ liệu; CSDL cũ được tạo bảng một lần khi mở.
- Thêm chỉ mục tài khoản; ghi nhật ký các truy vấn chậm (> 3 giây).

**Nhấn đúp để xem bút toán chi tiết**
- Áp dụng cho: chi tiết & tổng hợp công nợ, dư ngược chiều, chi tiết & tổng hợp tồn kho, tồn âm, từng ô số liệu của Kết quả kinh doanh (kỳ hiện tại, kỳ so sánh, từng năm), bảng Doanh thu & Chi phí.
- Màn hình chi tiết: phát sinh Nợ/Có của đúng tài khoản – đối tượng – hợp đồng/đề nghị/khoản mục, số dư lũy kế từng dòng; dòng có lỗi nhấn đúp để mở phần xử lý lỗi.

**TK 335 – Chi phí phải trả (trích trước)**
- Thêm vào phân tích công nợ (nhóm phải trả); lựa chọn mới "Đối tượng × Khoản mục chi phí"; nút xem nhanh "335 theo đối tượng & khoản mục"; cảnh báo trích trước quá 90 ngày chưa quyết toán/hoàn nhập.

## v2.8.0 – 31/10/2026
Công nợ & tuổi nợ – **phân tích theo hợp đồng và đề nghị tạm ứng**:
- Lựa chọn "Phân tích theo": Đối tượng · Đối tượng × Hợp đồng (cột Contract) · Đối tượng × Đề nghị tạm ứng (cột Advance Request). Đối tượng vẫn lấy theo phía hạch toán (Nợ ↔ Business Partner, Có ↔ Bpartner credit).
- Nút xem nhanh: **331 theo hợp đồng**, **1411 theo đề nghị tạm ứng**.
- Chi tiết có cột hợp đồng / đề nghị tạm ứng, ngày phát sinh đầu; đánh giá: thiếu hợp đồng / đề nghị, **tạm ứng quá 30 ngày chưa quyết toán**; dư ngược chiều (quyết toán vượt tạm ứng, trả vượt hợp đồng) hiện theo từng hợp đồng / đề nghị.
- Excel tuổi nợ thêm cột hợp đồng / đề nghị tạm ứng, phát sinh đầu tiên và gần nhất.

## v2.7.0 – 31/10/2026
**Chọn kỳ và so sánh** cho Kết quả kinh doanh và Doanh thu & Chi phí:
- Kỳ phân tích: năm, quý, tháng, lũy kế từ đầu năm, khoảng tháng tuỳ chọn.
- So sánh với: kỳ liền trước, cùng kỳ năm trước, hoặc cả hai – chênh lệch tuyệt đối và % (tô màu tốt/xấu theo bản chất chỉ tiêu).
- Kỳ chưa đủ dữ liệu (vd quý/năm hiện tại) tự cắt đến tháng cuối có dữ liệu và so sánh tương đương (cùng số tháng).
- Biểu đồ xu hướng theo khoảng nhìn 12 tháng / 24 tháng / 3 năm / 5 năm / toàn bộ – tự chọn độ chi tiết tháng/quý/năm, cột của kỳ đang xem được tô đậm.
- Kết quả kinh doanh: thẻ KPI có % so sánh, bảng so sánh, **so sánh nhiều năm cùng khoảng tháng**, nhận xét tự động.
- Doanh thu & Chi phí: bảng nhóm (TK / TK chi tiết / khoản mục / bộ phận) theo kỳ đang xem với các cột so sánh; xem chi tiết bút toán của đúng kỳ; Excel kèm cột so sánh.
- Lựa chọn kỳ được ghi nhớ cho lần mở sau.

## v2.6.0 – 31/10/2026
Phân tách kết quả rà soát thành **2 nhóm**:
- **Sai sót nhân viên** (16 quy tắc): lỗi thao tác nhập liệu – thiếu khoản mục/đối tượng/mã hàng, chọn sai TK, diễn giải trống/chung chung, SL×ĐG lệch, hạn thanh toán sai, khấu hao sai khoản mục… → dùng để nhắc nhở, đào tạo.
- **Sai sót dễ bị kiểm toán** (21 quy tắc): dấu hiệu kiểm toán viên thường chọn mẫu / nêu trong thư quản lý – doanh thu/chi phí ghi sai chiều, sai kỳ (cut-off), chi phí nhiều kỳ không qua 242, trùng lặp, bất thường, chia nhỏ khoản chi, chi số tròn, thiếu chứng từ, bút toán ngày nghỉ/cuối tháng/cặp TK hiếm, tồn kho âm… Mỗi quy tắc có giải thích **"Vì sao kiểm toán quan tâm"** (VSA 240, 500, 520, VAS 01).
- Quy tắc mới: **Bút toán thủ công giá trị lớn** (GL Journal ≥ 10.000 vào doanh thu/chi phí/tiền) – kiểm tra bút toán ghi sổ theo VSA 240.
- Tab Lỗi nhập liệu: 3 thẻ chọn nhóm có số đếm; bảng quy tắc chia theo nhóm. Tổng quan: thẻ số lỗi từng nhóm (bấm để xem). Báo cáo & email: lọc theo nhóm; Excel thêm cột Nhóm.

## v2.5.0 – 30/10/2026
**Tách nạp dữ liệu và phân tích**
- Nạp dữ liệu chỉ đọc và lưu, không chạy quy tắc → nhanh hơn (file 575 MB: 104 → 52 giây).
- Nút **Phân tích dữ liệu** (thanh trên cùng) chạy toàn bộ quy tắc cho **kỳ rà soát** đang chọn; quy tắc so sánh (trùng lặp, bất thường, chia nhỏ khoản chi, tồn kho…) vẫn đối chiếu với toàn bộ dữ liệu đã nạp nhưng chỉ gắn lỗi trong kỳ. Phân tích 1 tháng trên kho 647.000 dòng: khoảng 7 giây.
- Ứng dụng ghi nhận tháng nào đã phân tích theo bộ quy tắc nào; nhắc "chưa phân tích / cần phân tích lại" ở Tổng quan, Lỗi nhập liệu, Báo cáo và trên từng thẻ tháng. Không còn tự phân tích lại toàn bộ khi khởi động.

**Kỳ rà soát lỗi** (tháng / quý / năm / khoảng tháng / toàn bộ)
- Lỗi nhập liệu, số đếm trên menu, Báo cáo & Thông báo, email và số lỗi ở Tổng quan chỉ tính trong kỳ rà soát. Dữ liệu cũ vẫn dùng đầy đủ cho công nợ, tồn kho, doanh thu – chi phí, kết quả kinh doanh.

**Bổ sung thông tin hàng tồn kho cho dữ liệu đã nạp** (tab Quản lý dữ liệu)
- Xuất từ ERP chỉ các dòng TK 151–158; ứng dụng khớp theo số chứng từ + line + TK Nợ/Có + số tiền và điền thêm mã hàng, ĐVT, kho – không cần nạp lại toàn bộ. Báo cáo số dòng khớp / không tìm thấy, ghi nhật ký.

## v2.4.0 – 30/10/2026
Tab mới **Tuổi hàng tồn kho** (TK 151, 152, 153, 155, 156, 157, 158 – trừ 154):
- Tính tuổi theo mặt hàng (Product), mặt hàng × kho, kho hoặc đối tượng; theo TK tổng hợp hoặc chi tiết.
- Đối tượng theo phía hạch toán: dòng ghi Nợ TK kho lấy kho Locator / Business Partner, dòng ghi Có lấy Locator Credit / Bpartner credit.
- FIFO theo ngày nhập: 0–30, 31–90, 91–180, 181–365 ngày, 1–2 năm, > 2 năm; số lượng nhập/xuất/tồn, ngày nhập và xuất gần nhất.
- Cảnh báo: tồn trên 1 – 2 năm (xem xét dự phòng giảm giá), chậm luân chuyển (> 180 ngày không xuất), tồn âm, thiếu mã hàng; xuất Excel 3 sheet.
- Quy tắc rà soát mới: **Hàng tồn kho thiếu mã hàng**, **Xuất kho vượt tồn** (chỉ xét mặt hàng có phiếu nhập đầu tiên trong dữ liệu, tránh báo nhầm hàng tồn trước kỳ).
- CSDL lưu thêm mặt hàng, ĐVT, kho Nợ/Có. Dữ liệu nạp bằng bản cũ cần **nạp lại** để có thông tin này (ứng dụng nhắc trong tab).

## v2.3.0 – 30/10/2026
**Rà soát dữ liệu mở rộng: 34 quy tắc** (thêm 14):
- Ngày hạch toán ở tương lai · Diễn giải chung chung · Bù trừ công nợ giữa hai đối tượng · Ghi giảm TSCĐ vào chi phí
- Chi phí lớn thiếu hợp đồng/hoá đơn/đề nghị · Bút toán bị người khác sửa · Chi phí số tròn lớn · Bút toán lớn sát cuối tháng (cut-off)
- Hạn thanh toán quá dài · Khấu hao sai khoản mục · Doanh thu không gắn hoá đơn
- Toàn bộ dữ liệu: Chứng từ trải nhiều kỳ · Nghi chia nhỏ khoản chi (≥ 3 chứng từ chi cho một đối tượng trong ngày) · Cặp tài khoản đối ứng bất thường
- Bút toán tự động (khấu hao, phân bổ, kết chuyển XDCB) không còn bị báo "số tiền bất thường".
- Khi bộ quy tắc thay đổi, ứng dụng tự rà soát lại dữ liệu đã nạp (giữ trạng thái/ghi chú).

**Tab mới "Doanh thu & Chi phí"** (thay "Cơ cấu chi phí"):
- Phân tích chi phí hoặc doanh thu theo tài khoản tổng hợp, tài khoản chi tiết, khoản mục (Type of cost / revenue) hoặc bộ phận; theo tháng, quý, năm.
- Bảng nhóm × kỳ có tổng, tỷ trọng, biến động kỳ cuối so với kỳ trước (tô màu tăng/giảm mạnh); biểu đồ diễn biến và cơ cấu.
- Bấm một nhóm để xem các bút toán chi tiết (500 dòng lớn nhất), bút toán có lỗi mở thẳng sang màn hình xử lý lỗi; xuất Excel.

## v2.2.1 – 30/10/2026
- **Sửa lỗi** nạp file Excel trên bản Windows: `Cannot find module 'call-bind-apply-helpers'` (bản đóng gói thiếu thư viện phụ của exceljs). Mã nguồn và thư viện giờ được gộp sẵn (esbuild), bản đóng gói không còn phụ thuộc node_modules.
- **Nhật ký lỗi** tại `AccSoft_Data\logs\accsoft-YYYY-MM-DD.log` (giữ 60 ngày): ghi khởi động, từng lần nạp file (thành công/thất bại kèm stack đầy đủ), lỗi xử lý, lỗi giao diện.
- Thông báo kết quả nạp gọn: ✓/✗ từng file và một dòng lỗi; chi tiết xem trong nhật ký (menu Tệp → Mở nhật ký lỗi, hoặc nút trong tab Quản lý dữ liệu).

## v2.2.0 – 30/10/2026
- Cơ sở dữ liệu lưu tại **thư mục ứng dụng**: `<thư mục chứa AccSoft>\AccSoft_Data\accsoft.db` (bản Portable: cạnh file .exe; bản cài: thư mục cài đặt).
- Lần chạy đầu tự chuyển dữ liệu cũ từ `%APPDATA%\AccSoft` sang (bản cũ được giữ làm dự phòng).
- Nếu thư mục ứng dụng không có quyền ghi (vd cài vào Program Files) thì tự dùng `%APPDATA%\AccSoft` và báo trong tab Quản lý dữ liệu.
- Gỡ cài đặt / cập nhật phiên bản mới **không xoá** thư mục AccSoft_Data.

## v2.1.0 – 30/10/2026
Phân tích **tuổi nợ phải thu – phải trả** làm lại:
- Đối tượng công nợ lấy đúng theo phía hạch toán: TK ghi Nợ ↔ Đối tượng Nợ (Business Partner), TK ghi Có ↔ Đối tượng Có (Bpartner credit); không lấy thay đối tượng phía kia (thiếu thì ghi "không có đối tượng" và cảnh báo).
- Mở rộng tài khoản: phải thu 131, 136, 1388, 141; phải trả 331, 336, 334, 3388.
- Xem theo tài khoản tổng hợp hoặc tài khoản chi tiết; lọc nhóm phải thu / phải trả; bảng tổng hợp tuổi nợ theo tài khoản có dòng cộng từng nhóm.
- Biểu đồ cơ cấu tuổi nợ xếp chồng theo tài khoản; chi tiết đối tượng kèm phát sinh Nợ/Có, đánh giá (đôn đốc thu, xem xét dự phòng, ưu tiên thanh toán).
- Xuất Excel 3 sheet: tổng hợp theo TK, chi tiết đối tượng, dư ngược chiều.

## v2.0.0 – 30/10/2026
**Xử lý dữ liệu lớn (hàng trăm MB, hàng triệu dòng)** và **giao diện mới theo TLM Design System**.
- Nạp file dạng luồng (streaming) xlsx và CSV trong tiến trình nền, có thanh tiến độ; RAM ổn định bất kể kích thước file.
- SQLite ghi trực tiếp trên đĩa (WAL) thay cho sql.js trong RAM; cảnh báo lỗi được tính khi nạp và lưu thành bảng có chỉ mục.
- Tổng quan, kết quả kinh doanh, chi phí, tuổi nợ, báo cáo tính bằng SQL; bảng lỗi phân trang 200 dòng, lọc/sắp xếp bằng SQL.
- Xuất Excel và soạn email chạy ở tiến trình chính, lấy dữ liệu thẳng từ CSDL.
- Giao diện mới: thanh điều hướng bên trái với logo Telemor, màu cam thương hiệu (#FA4700) làm chủ đạo, thẻ KPI, nhãn mức độ/trạng thái theo bảng màu TLM, kéo-thả file vào cửa sổ.
- Tự nâng cấp CSDL từ bản 1.x (giữ dữ liệu, trạng thái và ghi chú; tính lại bảng lỗi một lần).
- Bản web (mở index.html bằng trình duyệt) ngừng hỗ trợ – dùng bản desktop.

## v1.2.0 – 30/10/2026
Tab mới **Báo cáo & Thông báo**:
- Báo cáo kết quả kiểm tra: tổng hợp theo loại lỗi và theo người nhập (đã khắc phục / không phải lỗi / còn tồn, % hoàn thành); in hoặc lưu PDF, xuất Excel.
- Báo cáo lỗi cần khắc phục theo từng nhân viên, chọn mức độ tối thiểu và hạn khắc phục.
- Gửi email thông báo qua SMTP (Office 365, Gmail, máy chủ nội bộ): nội dung HTML liệt kê lỗi + hướng dẫn chỉnh sửa, đính kèm file Excel riêng của từng người; email lấy tự động từ cột Created By, sửa được.
- Gửi thử, xem trước email, lịch sử gửi; tuỳ chọn tự chuyển lỗi sang "Đang xử lý" sau khi gửi.
- Mật khẩu SMTP được mã hoá bằng kho khoá của hệ điều hành.

## v1.1.0 – 30/10/2026
Làm lại màn hình **Lỗi nhập liệu**:
- Highlight theo mức độ: dòng lỗi Cao nền đỏ, viền màu theo mức; lỗi đã xử lý được làm mờ.
- Bấm một dòng → mở bảng chi tiết: toàn bộ bút toán cùng chứng từ (dòng lỗi được tô màu, dòng đang chọn được viền), đầy đủ các trường dữ liệu, chuyển lỗi trước/sau bằng phím mũi tên.
- Hướng dẫn **"Cần chỉnh sửa"** cho từng loại lỗi (cũng có trong bảng quy tắc và file Excel xuất ra).
- Theo dõi xử lý: trạng thái Chưa xử lý / Đang xử lý / Đã khắc phục / Không phải lỗi + ghi chú, lưu trong SQLite; áp dụng cho cả chứng từ hoặc hàng loạt cho các dòng đang lọc.
- Tự nhận biết lỗi đã được sửa trong ERP khi nạp lại dữ liệu tháng (mục "Đã sửa trong ERP").
- Bộ lọc mới: trạng thái, tháng, bộ phận, tài khoản, khoảng số tiền, tìm theo ghi chú; gộp theo chứng từ; sắp xếp theo cột.

## v1.0.0 – 30/10/2026
Phiên bản đầu tiên.
- Nạp file xuất ERP `Export_Accounts_DuLieuHachToan` (xlsx/csv), nhiều file cùng lúc.
- Kiểm tra lỗi nhập liệu: 20 quy tắc (sai chiều doanh thu/chi phí, thiếu khoản mục/đối tượng, diễn giải trống hoặc tính sai, SL×ĐG ≠ thành tiền, chi phí nhiều kỳ không qua 242, sai kỳ, nghi trùng, số tiền bất thường…), thống kê theo người nhập, xuất Excel.
- Công nợ & tuổi nợ (131, 1388, 141, 331, 3388) theo FIFO, phát hiện dư ngược chiều, xuất Excel.
- Báo cáo kết quả kinh doanh theo năm/tháng, cơ cấu chi phí.
- Lưu dữ liệu SQLite; quản lý dữ liệu theo tháng: thêm, thay thế, xoá, bỏ khỏi phân tích.
- Bản desktop Windows chạy offline.
