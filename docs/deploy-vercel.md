# Demo Vercel với API trên máy cá nhân

Giao diện chạy trên Vercel. JSON Server, dịch vụ VNPay và cổng trung gian chạy trên máy cá nhân; ngrok chuyển yêu cầu từ Internet về cổng `3004`.

Đây là cấu hình cho đồ án dùng API giả lập, chưa có xác thực phía server như một website bán hàng thực tế. Chỉ dùng dữ liệu demo và mật khẩu demo trong `db.json`. Không đưa mật khẩu cá nhân, Authtoken ngrok hay khóa VNPay vào Git.

## 1. Kiểm tra trên máy

Mở từng terminal tại thư mục dự án và chạy:

```sh
npm run server
npm run payment
npm run gateway
```

Mở `http://127.0.0.1:3004/api/health`. Cả `data` và `payment` phải là `true`.

Chạy giao diện local bằng `npm run dev` như trước. Vite chuyển `/api/data` đến JSON Server và `/api/payments` đến dịch vụ thanh toán; không cần ngrok khi chỉ dùng local.

## 2. Mở tunnel khi cần demo online

Cài ngrok và lưu Authtoken bằng lệnh riêng trên máy. Sau đó chạy:

```sh
npm run tunnel
```

Domain đã cấu hình: `enigmatic-litmus-surfacing.ngrok-free.dev`. Nếu tài khoản được cấp domain khác, sửa domain tại script `tunnel` trong `package.json` và các đích chuyển tiếp trong `vercel.json`.

Các lệnh gọi API của giao diện tự thêm header `ngrok-skip-browser-warning` để nhận JSON thay vì trang cảnh báo ngrok Free.

## 3. Tạo project Vercel

Đưa nhánh triển khai lên GitHub khi đã kiểm tra xong, rồi import repo vào Vercel. Chọn Vite, thư mục gốc dự án, build `npm run build`, output `dist`. Chọn đúng nhánh chứa cấu hình triển khai; dùng `main` sau khi merge thay đổi.

Thêm hai biến môi trường trên Vercel bằng giá trị trong `.env.local` hiện có:

- `VITE_CLOUDINARY_CLOUD_NAME`
- `VITE_CLOUDINARY_UPLOAD_PRESET`

Không thêm khóa bí mật VNPay hay Authtoken ngrok vào biến `VITE_…`. Các giá trị đó ở lại trên máy chạy API.

`vercel.json` chuyển tiếp API đến ngrok và trả `index.html` cho các trang React khi truy cập trực tiếp hoặc F5. Chưa cần mua tên miền.

## 4. Kết nối URL Vercel với VNPay

Sau khi có URL Production, cập nhật hai dòng sau trong `server/.env` trên máy, thay tên website bằng URL thực tế:

```dotenv
FRONTEND_URL=https://ten-du-an.vercel.app
VNPAY_RETURN_URL=https://ten-du-an.vercel.app/thanh-toan/vnpay/ket-qua
```

Giữ nguyên các khóa VNPay Sandbox hiện có và địa chỉ JSON Server local. Khởi động lại `npm run payment` và `npm run gateway` sau khi sửa cấu hình. Nguồn gửi yêu cầu phải khớp chính xác với `FRONTEND_URL`; URL Preview khác URL Production cần cấu hình riêng để thử thanh toán.

Địa chỉ IPN công khai:

```text
https://enigmatic-litmus-surfacing.ngrok-free.dev/api/payments/vnpay/ipn
```

Khai báo IPN với VNPay theo tài khoản Sandbox đang dùng. Không bật xác thực tương tác của ngrok trước đường IPN vì VNPay cần gọi trực tiếp bằng máy chủ.

## 5. Kiểm tra trước buổi demo

- Mở website từ thiết bị khác, xem sản phẩm và tìm kiếm.
- Đăng nhập tài khoản demo, thêm/sửa/xóa giỏ hàng và thử voucher.
- Đặt COD, kiểm tra trang thành công và lịch sử đơn.
- Thử VNPay Sandbox, kiểm tra trạng thái đã thanh toán và lịch sử đơn.
- F5 ở trang sản phẩm, tài khoản và kết quả thanh toán.

Giữ máy có mạng, không sleep và giữ bốn dịch vụ chạy: JSON Server, VNPay, gateway và ngrok. Ngrok Free có hạn mức; hết hạn mức hoặc dừng máy sẽ làm API tạm thời không dùng được dù giao diện Vercel vẫn mở.
