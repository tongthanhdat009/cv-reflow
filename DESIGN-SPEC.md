# CV Reflow · Đặc tả thiết kế frontend

> Bản thiết kế ban đầu. Các hình trong `boards/` ghi lại ý tưởng giao diện trước khi tích hợp phân tích trên máy chủ và trình soạn thảo văn bản.

Người dùng có một CV dạng PDF và muốn sửa vài chi tiết trước khi ứng tuyển. Trên màn đầu, họ có thể chọn tệp ngay. Khi một trường bị đọc thiếu, họ thấy đúng dòng nguồn bên cạnh ô cần sửa. Trước khi tải xuống, họ thấy nội dung đã thay đổi và cách CV ngắt trang.

Gộp trang giới thiệu với Upload. Dùng bốn bước **Upload → Review → Edit → Export**. Chọn tiếng Anh cho nhãn giao diện và giữ ngôn ngữ gốc của CV, kể cả dấu tiếng Việt. Bản thiết kế dành cho React và TypeScript, dùng một mẫu PDF một cột.

[Upload](#1-upload) · [Review](#2-review) · [Edit](#3-edit) · [Export](#4-export) · [Mobile](#5-mobile) · [Hệ thiết kế](#6-design-system) · [Trạng thái](#7-states) · [Nghiệm thu](#8-qa) · [Nguồn](#9-references)

## 1. Upload

![Màn hình Upload ở 1440 px. Bên trái là vùng nhận PDF. Bên phải là ví dụ chuyển ngày trên CV thành trường nhập.](boards/upload-1440.png)

[Ảnh Upload 360 px](boards/upload-360.png)

### Nội dung trong màn đầu

- Header có logo CV Reflow, bốn bước và **Help**. Tiêu đề **Edit your CV from a PDF.** xuống dòng trước “from”. Đoạn mô tả chỉ nói đến kiểm tra, chỉnh sửa và tải một cột.
- Nút chính **Choose PDF** mở bộ chọn tệp thật. Vùng nét đứt nhận một tệp qua kéo thả. Luôn đặt **Selectable text · PDF up to 5 MB** bên nút. Ở 360 × 640, nút và điều kiện tệp cùng nằm trong màn đầu.
- **Try a sample CV** mở Review với hồ sơ hư cấu của Trần Hà Lan. Nếu đã có bản nháp, hỏi trước khi thay. **Cancel** trả focus về nút đã mở hộp thoại.
- Mẫu bên phải diễn giải một thao tác. **PDF** cho thấy ngày “May 2024” trên giấy. **Field** nối ngày đó với ô **End date**. Ô minh họa nằm trong hình, có mô tả văn bản tương đương, bỏ khỏi thứ tự Tab. Hai nút chuyển chế độ có trạng thái `aria-pressed`.
- Mẫu minh họa chỉ dùng dữ liệu giả. Đặt nội dung thật lên giao diện sau khi người dùng chọn tệp. Trên mobile, xếp hình sau nút mở mẫu.

### Nhận tệp

Quy ước 5 MB là 5.000.000 byte, dùng cùng giá trị để kiểm tra và hiển thị giới hạn. Nhận đuôi `.pdf` bất kể hoa thường, xác minh định dạng bằng bộ đọc PDF. Nếu chọn nhiều tệp, yêu cầu chọn lại một tệp. Khi kéo tệp vào vùng nhận, đổi viền liền và hiện **Drop your PDF here**. Rời vùng hoặc nhấn Escape sẽ khôi phục trạng thái ban đầu.

Giữ tiêu đề, mô tả và mép trên của vùng nhận tệp tại chỗ. Thay nội dung trong vùng nét đứt bằng tên tệp, dung lượng, tiến trình và **Cancel**. Khung mở rộng xuống dưới khi cần. Dành cùng chiều cao tối thiểu cho trạng thái đang đọc và lỗi.

Chuyển focus sang **Cancel** khi bắt đầu đọc. Hiện **Reading your PDF…** với thanh tiến trình vô định đến khi biết tổng số trang. Sau đó báo tiến trình thực như **Reading page 2 of 3**, rồi **Finding sections…**. Dùng `role="status"` để đọc thay đổi theo trang hoặc giai đoạn. Khi hủy, bỏ kết quả trả muộn và trả focus về **Choose PDF**. Khi lỗi, đưa focus tới **Choose another PDF** và gắn lý do bằng `aria-describedby`.

Tên tệp dài giữ phần đuôi mở rộng, rút gọn phần giữa. Tên đầy đủ có trong nhãn truy cập và hộp chi tiết tệp. Ghi bản mới sau khi đã phân tích thành công và người dùng xác nhận thay bản cũ. Nếu đọc lỗi, nút **Resume draft** vẫn mở bản cũ.

### Trợ giúp và người quay lại

Dưới vùng nhập có ba câu hỏi dạng `details`. **Help** mở cùng nội dung trong hộp thoại tại bước hiện tại.

| Câu hỏi | Ý trả lời cần thể hiện |
| --- | --- |
| Which PDFs work best? | Thử bôi chọn tên trong PDF. Nếu chỉ có ảnh, dùng nhận dạng chữ hoặc xuất lại từ tài liệu gốc. |
| What happens to my file? | Phương án xử lý tại máy lưu một bản nháp trong trình duyệt này. **Clear draft** xóa bản gốc và nội dung đã sửa sau xác nhận. Khi tích hợp dịch vụ bên ngoài, cập nhật thông tin nơi xử lý và thời gian lưu trước khi nhận tệp. |
| Will the layout change? | Bản tải về dùng A4 một cột. Kiểm tra thứ tự, ngày và ngắt trang ở Export. |

Nếu có bản nháp, thay cụm tải lên bằng tên tệp, lần lưu gần nhất, **Resume draft**, **Choose another PDF** và **Clear draft**. Giữ thao tác tiếp tục ở vị trí nổi bật nhất. Resume mở đúng mục và công việc lần cuối.

## 2. Review

![Review ở 1440 px với sáu mục, trường ngày còn thiếu và đoạn văn bản gốc có đánh dấu.](boards/review-1440.png)

[Ảnh Review 360 px](boards/review-360.png)

**Mục đích.** Xác định phần nào cần người dùng kiểm tra trước khi họ bắt đầu sửa. Tệp mẫu `Lan-Tran.pdf` có sáu mục. Dòng gốc ghi “Apr 2021 to May 2024”, còn kết quả nhập thiếu ngày kết thúc tại Đường Mây. Đây là tình huống minh họa có chủ ý.

| Dấu hiệu | Cách hiển thị | Khi kích hoạt |
| --- | --- | --- |
| Có nội dung | Tên mục và một dòng tóm tắt, mũi tên sang phải | Mở đúng mục trong Edit |
| Thiếu một mục | **Not found** và **Add** | Mở biểu mẫu trống của mục đó |
| Có ngày trong nguồn nhưng ngày nhập trống | Dải hổ phách, **Check date** và lý do ngắn | Mở đúng công việc, đưa focus đến **End date** |
| Dữ liệu sai quy tắc | **Fix email** hoặc **Fix date**, biểu tượng lỗi và chữ | Mở trường lỗi đầu tiên |
| Đã sửa | Tóm tắt bản nháp hiện tại | Có thể mở lại bản gốc để đối chiếu |

Đếm các mục có dữ liệu sau khi bỏ khoảng trắng và các mục con trống. Báo riêng số mục tìm được và số vấn đề cần xử lý. Mỗi hàng có một hành động chính.

Trên cả hai khổ, hàng Experience ghi rõ công ty Đường Mây và lý do **Imported end date is blank.** ngay cạnh **Check date**. Gắn lý do và trích đoạn với nút bằng `aria-describedby`. Desktop tô ngày trên trang gốc bên phải. Điện thoại đặt trích đoạn trong hàng. Mở trang đầy đủ bằng **Full screen** trên desktop hoặc **Original** trên điện thoại. Nếu thiếu tọa độ, hiện đoạn trích theo trang. Nếu thiếu cả số trang, mở đầu tệp, cho tìm văn bản và ghi **Check the original PDF**.

Khi chỉ còn ngày cần xác minh, **Check date** là nút chính duy nhất, mở đúng ô **End date**. Nếu có nhiều vấn đề, ưu tiên lỗi nhập trước, rồi lần lượt đến từng phần cần xác minh. Mỗi hàng dẫn đến đúng vấn đề trong mục đó. Khi đã xử lý hết, đặt **Continue to edit** cạnh phần tóm tắt để mở mục gần nhất hoặc Contact. Các mục tùy chọn trống vẫn cho đi tiếp.

**Replace** áp dụng quy trình chọn, kiểm tra và xác nhận của Upload. Khi quay lại Review, hiển thị dữ liệu mới. Ngày hợp lệ hoặc **I currently work here** gỡ cảnh báo ngày thiếu. Để chủ ý bỏ trống, chọn **Leave blank** dưới trường.

### Khi có nội dung chưa đưa vào CV

Mỗi trang chỉ có ảnh trong tệp hỗn hợp và mỗi đoạn chữ chưa ghép được vào sáu mục cần một quyết định. Với `Portfolio.pdf` trong [bảng trạng thái](#7-states), Review hiện **5 sections found. Check 1 page and 1 line.** Thẻ trước danh sách mở trang 2, bên dưới có đường dẫn đến dòng còn lại ở trang 1. Một mục tùy chọn trống, chẳng hạn Projects, chỉ hiện **Not found**.

1. **View page 2** mở bản gốc tại trang 2. Với đoạn chữ, hiện nguyên văn và **Copy text**. Sau khi đóng trình đọc, trả focus về nút vừa mở.
2. **Add manually** cho chọn mục, mở Edit với nguồn cạnh ô nhập hoặc ngay phía trên trên điện thoại. Sau khi nhập hoặc chọn trường đã có nội dung, dùng **Mark as added** để xác nhận. Liên kết phần nguồn với trường đích. Xóa hết nội dung trường đó sẽ đưa phần nguồn trở lại danh sách cần kiểm tra.
3. **Skip page** hoặc **Skip text** yêu cầu xác nhận bỏ phần đó khỏi PDF xuất. Ghi lại từng quyết định trong nháp. **Reopen** cho phép đổi ý ở cả ba bước Review, Edit và Export.

Hiện số phần còn chờ dưới tiêu đề Review, trên form Edit và trước **Changes since import** ở Export. Đọc số mới qua `aria-live="polite"`. Khi xử lý bằng nút xác nhận, chuyển focus đến hành động tiếp theo. Khi sửa trực tiếp trong trường, giữ con trỏ trong trường.

## 3. Edit

![Màn Edit ở 1440 px. Điều hướng bên trái, form ở giữa, bản gốc bên phải. Ô ngày kết thúc có viền focus.](boards/edit-1440.png)

[Ảnh Edit 360 px](boards/edit-360.png)

### Sáu mục trong một bản nháp

| Mục | Trường | Hành vi |
| --- | --- | --- |
| Contact | Full name, Email, Phone, Location, Website | Mỗi trường một dòng trên điện thoại. Giữ dấu cộng và ngoặc của số như `(+84) 901 234 567`. |
| Summary | Summary | Ô nhiều dòng tự tăng chiều cao, giữ ngắt đoạn khi xuất. |
| Experience | Job title, Company, Start date, End date, I currently work here, Description | Thêm, xóa, thu gọn và di chuyển từng công việc. Tiêu đề thẻ cho biết công ty. |
| Education | School, Degree, Year or period | Thêm hoặc xóa từng trường học. Cho phép chỉ có năm tốt nghiệp. |
| Skills | Skill | Mỗi dòng một kỹ năng. Enter thêm dòng mới, Delete trong ô chỉ sửa chữ. Bỏ dòng trắng khi xuất. |
| Projects | Project name, Link, Description | Mỗi dự án có liên kết riêng. Giữ từng dự án độc lập dù cùng cỡ chữ và khoảng cách. |

**Đối chiếu khi sửa.** Dùng thanh tiêu đề gọn, giữ điều hướng sáu mục cạnh form trên desktop. **Check date** mở đúng thẻ, cuộn bản **Original** đến đoạn nguồn và đặt focus vào **End date**. Trên điện thoại, giữ trích đoạn và nút **View** ngay trên hai ô ngày, kể cả khi nhập sai. Chỉ tô dòng nguồn khi có bằng chứng.

**Edited** cập nhật sau 300 ms ngừng nhập. Giữ bản người dùng đang xem trong khi gõ. Mỗi lần chỉnh tạo một phiên bản mới. Chỉ hiển thị kết quả dựng của phiên bản hiện hành.

**Ngày.** Nhận `Apr 2021`, `04/2021`, `2021-04` hoặc năm bốn chữ số. Tab vào trường chọn toàn bộ giá trị đang hiện. Nút lịch mở lưới tháng, phím mũi tên đổi tháng, Page Up và Page Down đổi năm, Enter chọn, Esc đóng và trả focus về nút lịch. So sánh theo tháng khi đủ dữ liệu, theo năm khi chỉ có năm. Giữ độ chính xác của dữ liệu người dùng nhập.

Giữ cả chuỗi đang gõ và ngày hợp lệ gần nhất trong nháp. Khi rời ô có tháng sai như `13/2024` hoặc chuỗi dở như `2024-`, giữ nguyên chuỗi, hiện **Enter a month and year like 04/2024, or a year like 2024.** Ngày kết thúc sớm hơn ngày bắt đầu hiện **End date must be April 2021 or later.** dưới trường. Trong lúc có lỗi, đánh dấu bản xem trước **Waiting for valid dates** và chặn chuyển sang Export. Sau khi tải lại, khôi phục chuỗi và lỗi.

**Công việc hiện tại.** Bật **I currently work here** để vô hiệu hóa End date và xuất **Present**. Giữ chuỗi cũ trong nháp, ẩn lỗi và loại trường này khỏi kiểm tra ngày kết thúc. Khi bỏ chọn, khôi phục chuỗi và kiểm tra lại ngay, kể cả giá trị dở như `2024-`. Khi công việc đã kết thúc và cả hai mốc đều trống, bỏ dòng ngày. Nếu chỉ biết ngày bắt đầu, hiện ngày đó và yêu cầu xác nhận khi nguồn còn mơ hồ.

### Thêm, xóa và đổi thứ tự

Đặt nút thêm cạnh tên mục. Chạm, Enter hoặc Space đều mở mục con mới ở cuối danh sách. **Add role**, **Add school**, **Add skill** và **Add project** đặt focus lần lượt tại Job title, School, Skill và Project name. Với mục trống, đặt nút trong khung trống, ví dụ **Add your first project**. Tiêu đề thẻ là nút thu gọn có `aria-expanded`. Khi thu thẻ đang sửa, giữ focus trên tiêu đề và hiện số lỗi còn lại.

Giữ dấu mở hoặc thu gọn bên trái tên công ty. Bên phải, ghi rõ **Move up** và **Move down** cạnh mũi tên. Ở thẻ giữa danh sách trên màn hẹp, xếp cả hai nút thành hàng riêng ngay sau tiêu đề. Di chuyển theo mã công việc, giữ focus ở tiêu đề thẻ và đọc **Moved Đường Mây to position 2 of 2** qua `aria-live="polite"`. Ẩn nút vượt biên. Khi hai công việc cùng công ty, thêm chức danh hoặc thời gian vào tiêu đề và tên truy cập của từng nút. Dùng số thứ tự cho thẻ mới chưa có tên.

Tách **Remove** khỏi cặp nút di chuyển. Cho các nút xuống hàng nếu tên quá dài. Mỗi thẻ và dòng kỹ năng có nút xóa kèm tên đối tượng trong nhãn truy cập. Sau khi xóa, đặt focus lên **Undo** ngay tại vị trí cũ. Hoàn tác khôi phục mã, dữ liệu, liên kết nguồn và thứ tự, rồi trả focus về tiêu đề thẻ hoặc ô kỹ năng. Đóng thông báo đưa focus đến mục con kế tiếp, mục trước nếu vừa xóa dòng cuối, hoặc nút thêm khi danh sách rỗng. Giữ lần xóa mới nhất của mỗi mục đến khi đóng thông báo hoặc rời bước.

**Kiểm tra trường.** Email có nội dung phải hợp lệ. Với `mai@example,com.vn`, hiện **Enter an email like name@example.com.** Kiểm tra khi rời ô lần đầu, sau đó kiểm tra trong lúc sửa. Nối lỗi với ô bằng `aria-describedby` và `aria-invalid`. Khi lưu thành công mà còn lỗi, ghi **Draft saved**.

Nút chính ghi **Fix date**, **Fix email** hoặc **Fix 2 errors** tùy loại và số lỗi đang có. Kích hoạt nút sẽ mở mục và thẻ chứa lỗi đầu tiên theo thứ tự sáu mục, rồi đặt focus vào ô lỗi. Khi hợp lệ, trả nhãn về **Preview PDF**. Kiểm tra cả trường đang nhập trước khi chuyển bước. Với CV hoàn toàn trống, đưa focus về Full name và hiện **Add at least one detail to export your CV.**

## 4. Export

![Màn Export ở 1440 px với trang A4 và hai thay đổi so với dữ liệu nhập.](boards/export-1440.png)

[Ảnh Export 360 px](boards/export-360.png)

Mở Export ở **Edited**. Khung tóm tắt ghi tên tệp và số trang bản đã chỉnh. **Back to edit** trả về đúng mục, thẻ và trường gần nhất. **Original** là tệp người dùng đã chọn. **Edited** là PDF dựng từ nháp hiện hành.

### Kiểm tra trước khi tải

Trên desktop, đặt danh sách thay đổi cạnh trang PDF. Nút **2 changes** mở hoặc thu danh sách và cập nhật `aria-expanded`.

Trên điện thoại, **2 changes** cạnh tên tệp chuyển vùng xem từ PDF sang danh sách thay đổi. Đổi nhãn nút thành **Show PDF**, giữ hàng tên tệp ở đầu vùng cuộn và thông báo số thay đổi qua vùng trạng thái. Giữ nút chuyển chế độ trong thứ tự Tab ở cùng vị trí. Ẩn phần xem trước khỏi thứ tự Tab trong lúc đọc thay đổi. **Show PDF** đưa người dùng trở về đúng phiên bản, trang, mức thu phóng và vị trí đọc. **Read text** mở trình đọc từ cả hai chế độ và trả về chế độ vừa dùng khi đóng.

**Changes since import** so sánh từng mục con với dữ liệu đã tách ban đầu theo mã ổn định. Đếm riêng thay đổi thứ tự và thay đổi nội dung. Nếu dữ liệu giống nhau, ghi **No edits since import.**

Trong mẫu Đường Mây, bản gốc đã có May 2024 nhưng bước nhập bỏ sót ngày. Dòng End date ghi **Before** là **Missing on import**, **After** là **May 2024**. Dòng Description hiển thị “Reworked the journey search.” và “Cut route search from five steps to three.” trên hai hàng có nhãn **Before** và **After**. Giữ cả hai câu dễ đọc. Nút bút chì mở Edit, chọn đúng công việc theo mã và đưa focus đến ô tương ứng. Tên truy cập gồm trường và công ty, ví dụ **Edit description at Đường Mây**.

| Trạng thái | Nút chính | Hành vi |
| --- | --- | --- |
| Còn phần cần xác nhận | **Review missing line**, **Review page** hoặc **Check date** | Đưa focus đến cảnh báo trên cùng khi vào bước. Nút mở đúng nguồn hoặc ô cần sửa. |
| Đang tạo PDF | **Preparing PDF…** | Khóa tải và đọc tiến trình. |
| Lỗi tải font hoặc dựng PDF | **Retry** | Giữ dữ liệu và hiện **Couldn’t prepare your PDF. Try again.** |
| PDF đã sẵn sàng | **Download PDF** khi xem Edited hoặc **Download edited PDF** khi xem Original | Tải đúng dữ liệu nhị phân đã dùng để xem trước bản Edited và báo **Download started**. |

Ưu tiên phần cần xác nhận trước trạng thái dựng PDF. Khi còn phần cần xử lý, đặt cảnh báo cạnh nút chính và đưa khung cảnh báo lên trước trang giấy trên mobile. Mục **Skipped** liệt kê từng phần đã bỏ qua cùng nút **Reopen**. Mở lại sẽ khôi phục yêu cầu xác nhận và thay nút tải bằng hành động xử lý.

### Đọc và kiểm tra bố cục

Trên desktop, mở ở **Fit width** để kiểm tra ngày, dấu và ngắt dòng. Cho chọn **Fit page** để xem toàn bộ trang. Giữ nút thu nhỏ, phóng to, **Full screen** và **Read text** ở thanh công cụ trên giấy. Khi trang dài hơn khung, hiện thanh cuộn dọc bên phải giấy và giữ thanh công cụ trong vùng nhìn. Khi danh sách thay đổi dài, cho cuộn danh sách và giữ nút tải ở cuối khung tóm tắt.

Điện thoại mở ở **Fit page**. Đặt **Read text** cạnh tiêu đề. Ngay trên giấy, đặt **Original / Edited** bên trái và ba nút thu nhỏ, phóng to, mở rộng bên phải. **Full screen** mở cùng trang ở chế độ vừa chiều rộng và hiện bộ chọn mức thu phóng. Esc hoặc nút đóng trả focus về nút đã mở. Khi phóng to, dùng phím mũi tên để dịch trang trong khung có focus.

**Text** hiện chữ 16 px, xuống dòng theo khung. Ghi rõ phiên bản và trang, ví dụ **Edited · Page 1 of 1**. Với trang ảnh, báo **No text on this page**. **PDF** trở về bố cục in của cùng trang. Khi đổi giữa Original và Edited, ưu tiên cùng mục nếu biết vị trí, sau đó mới chọn số trang gần nhất hợp lệ.

Đếm trang theo bản đang xem. Với tài liệu một trang, desktop hiện số trang trên thanh công cụ, điện thoại ghi số trang trong phần thông tin tệp. Khi tài liệu có nhiều trang, thêm hàng **Previous page**, **Page 2 of 2**, **Next page** ngay dưới thanh công cụ hẹp. Ở biên, giữ focus, dùng `aria-disabled`, giảm độ đậm biểu tượng và chặn thao tác vượt biên.

### Quy cách tệp

Giấy A4 210 × 297 mm, một cột, lề 18 mm. Tên dùng Spectral Semibold 24 pt. Nội dung dùng Inter 11 pt, giãn dòng 1,4. Tên mục dùng Inter Bold 10 pt, cách chữ 0,08 em. Nhúng font hỗ trợ tiếng Việt và giữ lớp văn bản có thể chọn.

Giữ thứ tự sáu mục như bảng Edit và thứ tự công việc người dùng đã chọn. Bỏ tiêu đề mục rỗng. Giữ tiêu đề với ít nhất một dòng nội dung. Chuyển ngày xuống dòng nếu chạm chức danh. Cho URL dài ngắt dòng, giữ nguyên chuỗi khi sao chép. Dấu tô đoạn nguồn, viền focus và chỉ báo thay đổi chỉ xuất hiện trong giao diện.

## 5. Mobile

Ảnh Upload thể hiện cả trang. Ba ảnh còn lại thể hiện vùng nhìn 360 × 800 px. Ở Edit và Export, thanh hành động nằm dưới vùng cuộn. [Hàng cuối của bảng trạng thái](#7-states) cho thấy cách sửa ngày, cuộn giữa công việc và đọc thay đổi trên màn hình 360 × 640 px.

| Upload | Review |
| --- | --- |
| ![Chọn tệp nằm trước hình minh họa](boards/upload-360.png) | ![Trích đoạn ngày nằm trong mục Experience](boards/review-360.png) |

| Edit | Export |
| --- | --- |
| ![Bộ chọn mục nằm trên form, trích dẫn ngay trước hai trường ngày](boards/edit-360.png) | ![Tên tệp và nút xem hai thay đổi nằm phía trên bản PDF vừa khung](boards/export-360.png) |

### Cách thu gọn

| Khung nhìn | Lưới | Quyết định |
| --- | --- | --- |
| 1.200 px trở lên | Upload rộng tối đa 1.248 px. Ba bước sau tối đa 1.312 px, lề tối thiểu 48 px | Upload chia 46% và 54%. Review dành 44% cho danh sách, khe 32 px. Edit có cột mục 174 px, hai khe 24 px, tài liệu 42%, phần còn lại dành cho form. Từ 1.200 đến 1.250 px giảm cột mục còn 168 px và khe còn 20 px. Export dành 34% cho tóm tắt, khe 32 px. |
| 960 đến 1.199 px | Lề 32 px, khe 24 px | Review và Export giữ hai cột. Edit giữ danh sách 188 px cạnh form. **Original** và **Edited** mở khung đọc riêng có thể đóng. |
| 760 đến 959 px | Lề 24 px, khe 20 px | Edit giữ danh sách 176 px cạnh form. Các bước khác xếp dọc. Header chuyển tiến trình xuống hàng thứ hai khi thiếu chỗ. |
| 360 đến 759 px | Lề 16 px mỗi bên, rộng hữu dụng 328 px ở mốc 360 | Tiến trình nằm dưới logo. Danh sách sáu mục thu thành bộ chọn phía trên form. Hai trường ngày chia đều 286 px sau khi trừ khe 12 px trong khung 298 px. |

Ở 1.440 × 900 px, vùng làm việc Edit và Export bắt đầu tại y = 163 px. Khi chiều cao còn 820 px trở xuống, giảm chiều cao header và hàng tiêu đề để bắt đầu tại y = 135 px. Giữ bộ chọn mục và thanh công cụ PDF trong tầm nhìn khi cuộn trên desktop.

Trên mobile, bộ chọn **Section** ghi tên mục hiện hành, ví dụ **Experience**. Mở bộ chọn để xem sáu mục theo chiều dọc ngay trước form. Khi chọn mục, thu danh sách, cập nhật tên mục, đọc tên và đặt focus vào trường đầu. **Original** mở bản gốc từ đầu Edit. **View** tại trích đoạn mở đúng trang. **Preview PDF** dẫn tới bản đã chỉnh.

Thanh thao tác Edit và Export cao tối thiểu 76 px cộng khoảng an toàn của máy. Dùng hai hàng `minmax(0, 1fr) auto` trong chiều cao khả dụng. Khi bàn phím ảo làm vùng nhìn thấp hơn 480 px, đưa thanh về cuối nội dung cuộn.

Khi mở từ **Check date** hoặc **Fix date**, cuộn cụm trích đoạn, nhãn, ô ngày và lỗi vào giữa vùng nhìn khả dụng. Tính lại vị trí khi bàn phím mở. Nếu thiếu chỗ, ưu tiên ô và lỗi, giữ dòng ngày gốc ngay phía trên. Giữ vị trí trong lúc gõ.

Tránh cuộn ngang trang. Khi tên tệp, tên công ty hoặc nhãn dài, đưa nút xuống hàng hoặc cho chữ xuống dòng. Ở 360 px, mỗi ô ngày rộng 143 px. Dành 44 px cuối cho nút lịch, 10 px đầu cho lề. Nếu giá trị chuẩn như “May 2024” vượt phần còn lại khi tăng cỡ chữ, xếp mỗi trường một dòng. Tiến trình có thể chuyển thành hai hàng, mỗi hàng hai bước. Khung PDF được cuộn nội bộ khi người dùng chủ động phóng to.

## 6. Design system

### Nhận diện

Biểu trưng gồm ba dòng xanh đậm ngắn dần, nghiêng 12 độ, cạnh chữ CV Reflow. Nền ngà giữ độ tương phản với trang giấy trắng. Tấm lưới xanh chỉ xuất hiện trong ví dụ Upload. Các bước sau dùng mặt bàn xám xanh phẳng để màu vàng luôn chỉ đúng đoạn cần đối chiếu.

| Vai trò | Mã chữ hoặc nét | Nền | Độ tương phản |
| --- | --- | --- | ---: |
| Tiêu đề, chữ chính | `#162D27` | `#F7F8F4` | 13,68:1 |
| Nội dung phụ | `#52625D` | `#F7F8F4` | 6,03:1 |
| Nút chính | `#FFFFFF` | `#095943` | 8,33:1 |
| Mục được chọn | `#095943` | `#E6F2EA` | 7,24:1 |
| Cần kiểm tra | `#814408` | `#FFFAE9` | 7,27:1 |
| Lỗi nhập | `#992F1C` | `#FFF4EE` | 6,99:1 |
| Nội dung trước khi sửa | `#8E392B` | `#FFF0E8` | 6,82:1 |
| Nội dung sau khi sửa | `#165139` | `#DCF2DC` | 7,83:1 |
| Viền focus | `#1D765E` | `#FFFFFF` | 5,52:1 |
| Viền ô nhập | `#70837A` | `#FFFFFF` | 4,03:1 |

Tỷ lệ trên tính từ độ chói tương đối sRGB theo WCAG cho các cặp màu phẳng. Mọi chữ giao diện cần đạt 4,5:1. Nét và biểu tượng mang nghĩa cần đạt 3:1. Dùng `#FFE493` dưới chữ gốc. Dấu chấm cam `#DB4E25` trong tiêu đề Upload là chi tiết trang trí. Các trạng thái luôn đi cùng chữ, biểu tượng hoặc kiểu nét.

### Kiểu chữ, khoảng cách và điều khiển

| Thành phần | Desktop | Mobile |
| --- | --- | --- |
| Tiêu đề Upload | Inter 600, 88/90 px, cách chữ −0,066 em | 51/52 px, thu theo bề ngang |
| Tiêu đề trang làm việc | Inter 600, 32/36 px | 27/31 px, Export 25/29 px |
| Tên mục | Inter 600, 23/28 px | 15/20 px trong bộ chọn, 16/21 px trên thẻ |
| Nội dung, trường nhập | Inter 400, 16/24 px | 16/24 px |
| Nhãn, trợ giúp | Inter 500, 14/20 px | 14/20 px, phụ chú 13/19 px |
| Ví dụ CV | Spectral 600 cho tên, Inter cho nội dung | Dùng chế độ Text để đọc ở cỡ 16/24 px |

Dùng font tự lưu trữ có đủ bộ chữ Việt, fallback Arial cho Inter và Georgia cho Spectral. Nhịp khoảng cách chính 4, 8, 12, 16, 24, 32, 48 và 64 px. Góc ô nhập 7 px, nút 8 px, khung nhóm 12 px. Khung có nền trắng và đường chia `#D6DDD7`. Chỉ dùng bóng dưới giấy và bảng nổi. Biểu tượng Lucide cỡ 18 đến 21 px, nét 1,8 px.

- **Nút chính** cao 48 px. Nút chọn PDF cao 54 px trên desktop, 50 px trên mobile. Nút trong hàng Review cao 44 px. Vùng chạm cho nút chữ, nút biểu tượng, lịch, checkbox và điều hướng ít nhất 44 × 44 px. Ô nhập cao tối thiểu 46 px. Nút biểu tượng có tên kèm đối tượng, ví dụ **Move Đường Mây down**.
- **Focus** có viền 3 px, cách cạnh 2 px, dùng viền sáng khi đặt trên nền tối. Hover chỉ bổ sung phản hồi. Phím Enter, Space và thao tác chạm thực hiện cùng hành động. Thanh bước đánh dấu `aria-current="step"`. Bước đã qua có dấu tích và cho quay lại, bước tương lai chỉ hiện nhãn.
- **Chuyển động** dùng 140 ms đổi màu nút, 180 ms mở đoạn trích, 220 ms di chuyển thẻ. Khi bật `prefers-reduced-motion`, chuyển thẳng sang trạng thái đích. Không tự cuộn trong lúc gõ.
- **Thứ tự** theo vị trí đọc từ trên xuống. Ở 360 px, sau Help là Choose PDF trên Upload. Tại Review, đặt thao tác chính cạnh nội dung cần quyết định. Đổi bước đặt focus lên tiêu đề, trừ khi có trường hoặc cảnh báo cần xử lý. Hộp thoại giữ focus bên trong. Esc và Close trả về nút mở, hoặc mục liền sau nếu nút đã bị xóa.
- **Bộ chọn** PDF/Field, Original/Edited và PDF/Text dùng `aria-pressed`. Trong trình đọc và khung tài liệu, lựa chọn hiện tại có nền xanh đậm, chữ trắng, tương phản 8,33:1. Viền focus nằm ngoài nút. Bộ chọn mục dùng `aria-expanded` và `aria-controls`. Tab đi qua các mục. Esc thu danh sách và trả focus về nút mở.

## 7. States

![Mười hai khung trên điện thoại. Hàng đầu gồm đọc tệp, lỗi scan, lỗi ngày và đọc văn bản. Hàng giữa gồm xóa dự án cuối, PDF hỗn hợp, cảnh báo trước khi tải và lỗi lưu. Hàng cuối thể hiện Review đã kiểm tra xong, ngày sai, cuối thẻ công việc và danh sách thay đổi.](boards/states.png)

Hai hàng đầu dùng vùng nhìn 360 × 800 px. Ở hàng thứ hai, hai khung giữa theo cùng tệp Portfolio.pdf. Người dùng đã bỏ qua trang ảnh thứ hai và còn một dòng ở trang đầu cần xử lý. Hàng cuối dùng 360 × 640 px. Khi cuộn đến cuối công việc, nút **Remove role at Đường Mây** ghi rõ công ty ngay cả khi tiêu đề thẻ đã cuộn khuất. Khung cuối cho thấy cả hai cặp giá trị trong chế độ xem thay đổi.

### Khôi phục sau lỗi

| Trường hợp | Nội dung hiện tại chỗ | Hành động |
| --- | --- | --- |
| Sai định dạng | **Choose a PDF file.** | Chọn lại tệp. Giữ tên tệp bị từ chối để nhận biết. |
| Hơn 5 MB | **This file exceeds 5 MB.** | Hiện dung lượng thực, gợi ý nén hoặc xuất lại. |
| PDF chỉ có ảnh | **No selectable text.** | Hướng dẫn nhận dạng chữ và **Choose another PDF**. |
| Có cả trang ảnh và trang chữ | **Page 2 has no selectable text.** | Tiếp tục với phần đọc được, đánh dấu trang cần nhập thủ công. |
| PDF khóa hoặc hỏng | **Unlock your PDF first.** hoặc **We couldn’t read this PDF.** | Hướng dẫn mở khóa hoặc lưu lại tệp, rồi chọn lại. |
| Có chữ nhưng chưa xác định được mục | **We couldn’t place this text.** | Cho xem phần chưa phân loại và sao chép sang trường phù hợp. |
| Thiếu mục, thiếu dòng con | **Not found** hoặc **Add your first project** | Thêm dữ liệu, cho phép bỏ qua mục trống. |
| Hết dung lượng lưu | **Not saved. Keep this tab open.** | **Retry** hoặc xuất từ phiên đang mở. |
| Tab khác đã lưu mới hơn | **Newer draft in another tab.** | Dừng tự lưu. Cho tải bản hiện tại hoặc **Load latest** sau xác nhận. |
| Bản nháp hỏng | **This draft couldn’t be opened.** | Xác nhận trước khi thay. Kiểm tra lại bản lưu trong giao dịch thay thế. |
| Mất bản xem trước | **Preview unavailable.** | **Retry** ở khung tài liệu, duy trì toàn bộ form. |

### Hợp đồng giữa giao diện và dữ liệu

- **Bản gốc** lưu bản sao byte của tệp, tên, dung lượng và số trang. Mỗi trường nhập có thể gắn trang, đoạn chữ và tọa độ chuẩn hóa theo trang. Với trường thiếu bằng chứng, để liên kết nguồn trống.
- **Bản nhập** giữ kết quả tách ban đầu. Kiểm tra schema trước khi mở Review. Mỗi mục con có mã ổn định. Mã phiên bản lưu thay đổi khi ghi thành công.
- **Bản sửa** lưu sáu mục cùng các mã đó, thứ tự, bước, mục và thẻ đang chọn, chuỗi ngày đang nhập dở và quyết định với từng phần nguồn. Đổi trường cập nhật ngay giao diện và chuyển sang **Saving…**. Dùng IndexedDB, xếp hàng ghi theo thứ tự chỉnh sửa. Kiểm tra phiên bản và ghi bản mới trong cùng giao dịch. **Saved** hoặc **Draft saved** chỉ hiện khi lần ghi mới nhất thành công. Lỗi lưu giữ nguyên bản trong bộ nhớ. Khi còn lỗi trường, dùng **Draft saved**.
- **Bản xuất** gắn với phiên bản nội dung. Khi quay lại Edit và thay đổi dữ liệu, vô hiệu hóa kết quả xuất trước đó. Khi tải lại hoặc dùng Back, khôi phục đúng bước hợp lệ. Nếu mở Export với lỗi trường, chuyển đến Edit, cập nhật URL và focus vào lỗi đầu tiên.

## 8. QA

Các ảnh là mockup tĩnh dựng bằng Chromium. Đã đo độ rộng nội dung và kích thước nút HTML của Review, Edit, Export ở 360 × 640, 360 × 800, 390 × 844, 768 × 1.024, 960 × 768, 1.024 × 768, 1.200 × 800, 1.280 × 800, 1.440 × 768 và 1.440 × 900 px. Các khung thử vừa chiều rộng trang. Nút HTML hiện trong khung đạt tối thiểu 44 × 44 px.

| Quan sát | Kết quả trên bản dựng |
| --- | --- |
| Upload | Vùng nhận tệp, tiến trình và lỗi cùng bắt đầu tại y = 327 px ở chiều rộng 360 px và y = 509 px ở 1.440 px. |
| Review | Nút Check date và lý do cùng hiện trong màn đầu. Nút kết thúc tại y = 472 px ở 360 × 640 và y = 442 px ở 1.440 × 768. |
| Edit | Ở 1.440 × 768, ô Description nằm trọn trong khoảng y = 545–619 px. Ở 360 × 640 sau khi đưa lỗi vào vùng nhìn, dòng gốc, ô ngày và lỗi nằm trong khoảng y = 257–413 px. Thanh cuối bắt đầu tại y = 564 px. |
| Export | Ở 1.440 × 900, tờ giấy rộng 760 px khi xem vừa chiều rộng. Ở 360 × 800, trang A4 hiện trọn ở 284 × 402 px. Nút 2 changes nằm phía trên giấy. |

Hai hình Export dùng ảnh kết xuất từ cùng một PDF mẫu. Chromium in một trang A4 với lề 18 mm. Đã kiểm tra khổ giấy bằng `pdfinfo`, font nhúng bằng `pdffonts` và đọc lại đúng “Trần Hà Lan”, “Đường Mây”, “Đà Nẵng” bằng `pdftotext`.

### Tiêu chí nghiệm thu khi triển khai

| Mã | Tình huống kiểm thử | Điều kiện đạt |
| --- | --- | --- |
| U1 | Chọn tệp và thả tệp cùng nội dung, thử đúng giới hạn và lớn hơn một byte | Cùng kết quả. Tệp vượt giới hạn bị chặn trước khi đọc. |
| U2 | Thử DOCX đổi đuôi, scan, tệp khóa, tệp hỏng. Hủy A rồi nhận B | Đúng hướng dẫn cho từng lỗi. Chỉ B được mở. |
| U3 | So sánh lúc chọn tệp, đọc, hủy và báo lỗi ở 360 × 640 | Mép trên vùng nhận tệp giữ nguyên. Focus theo Cancel, Choose PDF hoặc Choose another PDF. |
| R1 | Nhập CV sáu mục với một ngày thiếu, rồi thử CV chỉ thiếu Projects | Cảnh báo nêu công ty và lý do ngay cạnh Check date. Khi hết cảnh báo, Continue to edit nằm cạnh tóm tắt. |
| R2 | Dùng số `(+84)`, nhãn “Điện thoại”, hai công việc cùng cỡ chữ, hai dự án có URL | Kiểm tra từng mục với bản gốc. Phần chưa ghép được vẫn truy cập được. |
| R3 | Nhập PDF gồm một trang ảnh và một dòng chưa phân loại. Bỏ qua trang, tải lại, mở Export rồi nhập dòng còn thiếu | Từng phần dẫn về đúng nguồn. Khóa tải đến khi xử lý xong. Mục đã bỏ qua vẫn hiện và có thể mở lại. Xóa trường đích khôi phục cảnh báo. |
| E1 | Nhập email sai, `13/2024`, `2024-` và ngày kết thúc sớm. Rời ô, đổi mục, tải lại rồi chọn nút sửa lỗi | Giữ chuỗi, nguồn và lời giải thích. Mở đúng lỗi đầu. Chuyển bước khi hợp lệ. |
| E2 | Thêm và xóa việc, trường học, kỹ năng, dự án bằng chạm và bàn phím. Thử Undo, đóng khi danh sách trống, chuyển việc thứ ba lên giữa | Focus theo thẻ, ô hoặc nút thêm. Nghe vị trí mới. Sau Saved và tải lại, dữ liệu và thứ tự khớp, kể cả danh sách rỗng. |
| E3 | Nhập `13/2024` ở End date, bật I currently work here rồi bỏ chọn | Khi bật, xuất Present và bỏ qua lỗi này. Khi tắt, hiện lại chuỗi và lỗi. |
| S1 | Mở hai tab, mô phỏng lỗi lưu, bản nháp sai schema và thay tệp nguồn trên máy | Có đường khôi phục. Tránh ghi đè âm thầm. Mở lại được PDF gốc đã lưu. |
| X1 | Xuất CV tiếng Việt có 20 công việc, URL dài và một mục rỗng | Đọc lại chữ đúng dấu và thứ tự. Trang vừa A4, tiêu đề đi cùng nội dung, bỏ mục rỗng. |
| X2 | Chuyển Original, tải bản sửa, quay lại sửa trong lúc đang tạo tệp | Tệp tải khớp bản Edited mới nhất. Kết quả cũ bị bỏ. |
| X3 | Xem Export ở 360 × 640 và 360 × 800, thử CV một trang và nhiều trang | Thấy số thay đổi trước giấy. Chuyển sang danh sách rồi dùng Show PDF để trở về đúng trang và mức phóng. Mở Read text đúng trang. Chỉ có nút chuyển trang khi cần. |
| X4 | Có hai công việc cùng tên công ty. Chọn bút chì cạnh dòng thay đổi của công việc thứ hai | Mở đúng thẻ và trường theo mã. Khi quay lại Export, so sánh với dữ liệu nhập ban đầu và cập nhật số thay đổi. |
| A1 | Dùng Tab và Shift+Tab qua bốn bước tại 360 × 640, 390 × 844, 768 × 1.024, 1.024 × 768 và 1.440 × 900 | Không tràn ngang. Thấy focus, trường và lỗi khi mở bàn phím. Vùng chạm đạt 44 px. |
| A2 | Kiểm tra 200% chữ, giảm chuyển động, chế độ Text và trình đọc màn hình | Nhãn rõ, thứ tự đúng, thay đổi trạng thái được đọc một lần. Kiểm tra tương phản cả khi hover, focus và lỗi. |
| A3 | Mở Review, Edit và Export ở 1.440 × 768 và 1.440 × 900 | Lý do cảnh báo đi cùng hàng cần sửa. Thanh công cụ PDF và thao tác chính vẫn truy cập được khi cuộn. |
| A4 | Trên điện thoại, mở Check date với bàn phím ảo, nhập ngày sai, sửa lại rồi quay về Review | Thấy ô, ngày nguồn và lỗi. Nút Fix date trở về Preview PDF khi hợp lệ. Review gỡ cảnh báo. |

**Thứ tự dựng trong ngân sách 10 đến 15 giờ của cả bài.** Ưu tiên luồng bốn bước, sáu mục, sửa và lưu, một mẫu PDF cùng thao tác bàn phím. Dùng đoạn trích văn bản nếu bộ đọc chỉ trả trang và chữ. Sau khi luồng chính ổn định mới thêm tô theo tọa độ, xem trực tiếp khi gõ và chuyển động. Ưu tiên dành thời gian cho kiểm thử parser trên 2 đến 3 CV đã ẩn danh.

## 9. References

Ngày khảo sát 25/12/2026, giờ Việt Nam. Ba nhóm dùng Chromium để khảo sát lần lượt thao tác nhận tệp, không gian chỉnh sửa và cách đối chiếu tài liệu. Hình trong đặc tả là bản thiết kế riêng của CV Reflow.

### Điểm phù hợp của tám giao diện tham khảo

Ba thành viên Council chấm độc lập trên thang 10 cho phần giao diện đã quan sát. Điểm trung bình là tổng ba điểm chia ba, làm tròn hai chữ số. **FlowCV Experience đạt 9,10**, là mẫu duy nhất vượt 9. Chọn bố cục form theo công việc của FlowCV cho Edit. Bổ sung trích dẫn PDF sát trường ngày để người dùng kiểm tra kết quả phân tích.

| Giao diện | Thị giác | Trải nghiệm | Phù hợp với đề | Trung bình |
| --- | ---: | ---: | ---: | ---: |
| OpenResume · Import | 8,6 | 8,5 | 8,6 | 8,57 |
| Enhancv · Resume Checker | 8,8 | 8,0 | 8,1 | 8,30 |
| Rezi · Resume Checker | 4,8 | 4,5 | 4,2 | 4,50 |
| **FlowCV · Professional Experience** | 9,2 | 9,0 | 9,1 | **9,10** |
| OpenResume · Builder | 7,2 | 7,5 | 8,0 | 7,57 |
| Reactive Resume · Write | 7,8 | 7,0 | 7,2 | 7,33 |
| Diffchecker · Documents | 8,4 | 8,7 | 8,8 | 8,63 |
| Mozilla · PDF.js | 7,5 | 6,5 | 7,5 | 7,17 |

### Quan sát và quyết định

| Giao diện công khai | Quan sát | Quyết định cho CV Reflow |
| --- | --- | --- |
| [OpenResume · Import](https://www.open-resume.com/resume-import) | Vùng thả tệp và Browse file cùng một khung. Nút xuất hiện trong màn đầu 360 px. | Đặt Choose PDF tại trang đầu. Tăng vùng chạm lên 50 px. |
| [Enhancv · Resume Checker](https://enhancv.com/resources/resume-checker/) | Trang giới thiệu đặt giới hạn tệp cạnh nút nhập và minh họa một CV có chú thích. | Cho xem quan hệ giữa dòng PDF và trường ngày ngay tại Upload. |
| [Rezi · Resume Checker](https://www.rezi.ai/tools/resume-checker) | Có thêm phần mô tả việc làm. Ở 360 px phải cuộn để tới thao tác chính. | Đưa điều kiện tệp và nút chọn lên trên ví dụ. |
| [FlowCV · Professional Experience](https://app.flowcv.com/resumes) | Khi nhập vào mẫu Classic Clear, nội dung đổi trong preview trước khi bấm Done. Mobile đặt hai ô ngày cùng hàng. | Form nhóm theo công việc, hai ngày sát nhau, thanh hành động riêng. |
| [OpenResume · Builder](https://www.open-resume.com/resume-builder) | Thử Move up bằng Enter. Thứ tự đổi cả trong biểu mẫu và preview, giữ sau reload. Ở 360 px, khung xem trước bị cắt. | Di chuyển bằng nút có tên. Thu trang theo khung thật, cho đọc dạng chữ. |
| [Reactive Resume · Write](https://rxresu.me/#write) | Demo thể hiện Saved cạnh tài liệu. Nút trong minh họa không tương tác được. | Đặt Saved ở vị trí cố định. Chỉ hứa lưu khi giao dịch hoàn tất. |
| [Diffchecker · Documents](https://www.diffchecker.com/word-pdf-compare/) | Try example hiển thị hai phiên bản và danh sách thay đổi trên desktop. Mobile chọn Original hoặc Modified. | Chuyển bản trong cùng khung. So sánh theo trường để loại nhiễu do đổi dàn trang. |
| [Mozilla · PDF.js](https://mozilla.github.io/pdf.js/web/viewer.html) | Thử chuyển trang bằng Enter. Trên màn nhỏ, trang vừa khung nhưng chữ nhỏ và thanh công cụ dày. | Giữ bộ chuyển trang, thêm Read text và giới hạn số nút luôn hiện. |

**Hai phương án Upload đã thử.** Bản căn giữa dành toàn bộ sự chú ý cho chọn tệp, nhưng chưa giải thích dữ liệu sẽ được tách thế nào. Bản được chọn đặt ví dụ cạnh nút, xuống dưới trên điện thoại. Cả hai đều đưa nút vào màn đầu ở 360 × 640. Lý do chọn bản có ví dụ là người dùng thấy trước chính thao tác kiểm tra ngày ở Review.
