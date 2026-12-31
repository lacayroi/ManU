# United VN

[Chạy ứng dụng](https://lacayroi.github.io/ManU/) dành cho người hâm mộ Manchester United. Giao diện tiếng Việt, các trận hiển thị theo giờ Việt Nam (UTC+7). Ứng dụng độc lập với câu lạc bộ.

## Dùng trên iPhone

- Mở trang bằng Safari, chạm Chia sẻ → Thêm vào Màn hình chính → Thêm.
- Chọn **Nhắc tôi** để lưu riêng một trận hoặc dùng biểu tượng chuông để đăng ký cả lịch MU. Chọn báo trước 15, 30 hoặc 60 phút. Bật thông báo cho ứng dụng Lịch và kiểm tra cảnh báo trên sự kiện đã thêm. Không đăng ký nhiều lịch nếu không muốn nhận nhắc trùng.
- Nếu trình duyệt tải tệp thay vì mở Lịch, mở tệp .ics đã tải. Có thể đăng ký trực tiếp bằng các liên kết [15 phút](https://lacayroi.github.io/ManU/mu-15.ics), [30 phút](https://lacayroi.github.io/ManU/mu-30.ics), [60 phút](https://lacayroi.github.io/ManU/mu-60.ics) trong ứng dụng Lịch. iOS quyết định thời điểm đồng bộ lịch đăng ký. Sự kiện nhập riêng không tự đổi giờ.
- Trong **Hình nền**, chọn trận và mẫu nền hoặc ảnh cá nhân. Lưu ảnh rồi đặt làm hình nền trong Cài đặt của iPhone. Ảnh 1125 × 2436 được tạo ngay trên thiết bị và giữ nguyên giờ thi đấu tại thời điểm lưu.
- Các trang đã tải có thể dùng lại khi mất mạng. Cần mạng để tải tệp lịch, ảnh báo và lấy dữ liệu mới.

## Điểm mới

- Chạm vào tên sân hoặc dòng trận đấu để xem phong độ và đối đầu. Kết quả có thêm thống kê, cầu thủ ghi bàn và đội hình xuất phát khi ESPN cung cấp.
- Mở **BXH → Đội hình MU** để xem số lần ra sân, bàn thắng và kiến tạo ở Premier League.
- **Tin tức → Toàn bài** mở bài gốc trong khung đọc ngay tại United VN khi trang báo cho phép, cùng các bản tin trước và sau trận của ứng dụng. Bấm **Tóm tắt** để xem nhanh nội dung chính và dữ liệu liên quan. Đóng khung để quay lại danh sách.
- **Tin ngắn** tập hợp tin từ các trang hạn chế hiển thị trong ứng dụng. Chọn **Sao chép liên kết nguồn** để lấy địa chỉ bài gốc.
- **Đã lưu** giữ tối đa 60 tin trên thiết bị. Cần mạng để đọc nguyên bài từ trang báo. Khi ngoại tuyến, bạn vẫn đọc được bản tóm tắt đã lưu và bài do United VN tạo.
- Khung hiển thị bài báo chỉ tải khi bạn chọn bài và được gỡ khi đóng. Trang báo không được chạy mã trong khung, mở cửa sổ mới hoặc thay thế ứng dụng. Một số hình ảnh, video và tính năng tương tác của báo có thể không hiển thị.
- Dữ liệu đã lưu hiển thị trước. App kiểm tra bản mới sau mỗi 5 phút khi đang mở, khi trở lại sau hơn một phút và khi có mạng trở lại. Nếu máy chủ không phản hồi, app thử lại sau một phút.
- Trong 4 giờ kể từ lúc bóng lăn hoặc cho đến khi có kết quả, app hỏi bảng tỷ số ESPN mỗi phút trong lúc hiển thị. Nếu trình duyệt hoặc nguồn chặn yêu cầu, app dùng lần cập nhật gần nhất từ GitHub Pages. Mục thống kê chi tiết tải riêng khi người dùng cần.

## Dữ liệu và triển khai

GitHub Actions chạy khi đẩy mã lên main, khi kích hoạt thủ công và theo lịch mỗi 30 phút. Tác vụ có thể bị trì hoãn. Xem trạng thái ở [Actions](https://github.com/lacayroi/ManU/actions). Nếu nguồn lỗi, chương trình giữ lại mục tương ứng từ lần triển khai trước hoặc bản dữ liệu trong kho. Ngày cập nhật từng mục hiển thị trong phần cài đặt. Thời điểm cập nhật từng phần có thể khác nhau. Mở Cài đặt trong app để kiểm tra.

- Lịch, kết quả, bảng xếp hạng Premier League và huy hiệu từ [ESPN](https://www.espn.com/soccer/team/fixtures/_/id/360/manchester-united).
- Tiêu đề, mô tả ngắn và ảnh xem trước từ các chuyên mục MU của [24h](https://www.24h.com.vn/manchester-united-c48e1521.html) và [Bóng Đá 24h](https://bongda24h.vn/clubs/manchester-united-1.html). Ảnh được tải từ máy chủ báo. Mỗi nguồn có tối đa 12 tin, sắp xếp theo giờ đăng gốc. Bộ lọc loại liên kết trùng, tiêu đề gần giống và các trang chỉ có lịch hoặc video. Nếu một nguồn lỗi, ứng dụng giữ lại tin và thời điểm cập nhật gần nhất của riêng nguồn đó.
- Phông Inter và Barlow Condensed theo giấy phép trong assets. Huy hiệu và ảnh báo thuộc chủ sở hữu tương ứng. Ảnh khán đài minh họa được tạo bằng AI.

## Chạy tại máy

Dùng Python 3.11 trở lên trong môi trường ảo. Chạy các lệnh sau từ thư mục gốc.

```sh
python3 -m pip install Pillow
python3 scripts/refresh.py
python3 -m http.server 8174 --bind 127.0.0.1
```

Mở http://127.0.0.1:8174/. Các tệp cho từng trận trong events được tạo bởi refresh.py. Khi đưa lên một kho khác, đổi BASE trong scripts/refresh.py, bật Pages với nguồn GitHub Actions và sửa liên kết trong tài liệu.
