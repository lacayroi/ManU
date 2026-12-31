# United VN

[Chạy ứng dụng](https://lacayroi.github.io/ManU/) dành cho người hâm mộ Manchester United. Giao diện tiếng Việt, các trận hiển thị theo giờ Việt Nam (UTC+7). Ứng dụng độc lập với câu lạc bộ.

## Dùng trên iPhone

- Mở trang bằng Safari, chạm Chia sẻ → Thêm vào Màn hình chính → Thêm.
- Chọn **Nhắc tôi** để lưu riêng một trận hoặc dùng biểu tượng chuông để đăng ký cả lịch MU. Chọn báo trước 15, 30 hoặc 60 phút. Bật thông báo cho ứng dụng Lịch và kiểm tra cảnh báo trên sự kiện đã thêm. Không đăng ký nhiều lịch nếu không muốn nhận nhắc trùng.
- Nếu trình duyệt tải tệp thay vì mở Lịch, mở tệp .ics đã tải. Có thể đăng ký trực tiếp bằng các liên kết [15 phút](https://lacayroi.github.io/ManU/mu-15.ics), [30 phút](https://lacayroi.github.io/ManU/mu-30.ics), [60 phút](https://lacayroi.github.io/ManU/mu-60.ics) trong ứng dụng Lịch. iOS quyết định thời điểm đồng bộ lịch đăng ký. Sự kiện nhập riêng không tự đổi giờ.
- Trong **Hình nền**, chọn trận và mẫu nền hoặc ảnh cá nhân. Lưu ảnh rồi đặt làm hình nền trong Cài đặt của iPhone. Ảnh 1125 × 2436 được tạo ngay trên thiết bị và giữ nguyên giờ thi đấu tại thời điểm lưu.
- Các trang đã tải có thể dùng lại khi mất mạng. Cần mạng để đọc bài viết gốc, tải tệp lịch và lấy dữ liệu mới.

## Dữ liệu và triển khai

GitHub Actions chạy khi đẩy mã lên main, khi kích hoạt thủ công và theo lịch mỗi giờ. Tác vụ có thể bị trì hoãn. Xem trạng thái ở [Actions](https://github.com/lacayroi/ManU/actions). Nếu nguồn lỗi, chương trình giữ lại mục tương ứng từ lần triển khai trước hoặc bản dữ liệu trong kho. Ngày cập nhật từng mục hiển thị trong phần cài đặt. Tỷ số không được cập nhật theo từng phút.

- Lịch, kết quả, bảng xếp hạng Premier League và huy hiệu từ [ESPN](https://www.espn.com/soccer/team/fixtures/_/id/360/manchester-united).
- Liên kết bài và ảnh xem trước từ [chuyên mục Manchester United của VnExpress](https://vnexpress.net/chu-de/manchester-united-116). Ảnh tin được tải từ máy chủ báo.
- Phông Inter và Barlow Condensed theo giấy phép trong assets. Huy hiệu và ảnh báo thuộc chủ sở hữu tương ứng. Ảnh khán đài minh họa được tạo bằng AI.

## Chạy tại máy

Dùng Python 3.11 trở lên trong môi trường ảo. Chạy các lệnh sau từ thư mục gốc.

```sh
python3 -m pip install Pillow
python3 scripts/refresh.py
python3 -m http.server 8174 --bind 127.0.0.1
```

Mở http://127.0.0.1:8174/. Các tệp cho từng trận trong events được tạo bởi refresh.py. Khi đưa lên một kho khác, đổi BASE trong scripts/refresh.py, bật Pages với nguồn GitHub Actions và sửa liên kết trong tài liệu.
