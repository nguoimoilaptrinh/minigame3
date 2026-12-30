# 🌙 Ma Sói — Hội Quán Party Game (v5.4)

Ứng dụng web chơi nhóm **5–16 người** tại nhà: **tất cả đều là người chơi**, Bot làm Quản Trò, **miễn phí 100%** khi đăng lên **GitHub Pages**. Gồm 2 game: **Ma Sói** và **Gián Điệp**.

Đặt laptop giữa bàn mở loa, mỗi người cầm điện thoại. Cả hội dùng chung **một phòng cố định**, không cần mã. Rớt mạng, tắt trình duyệt hay laptop lỡ F5 đều vào lại đúng ván đang chơi.

---

## 📡 Có gì mới ở v5.4: mạng chặn vẫn vào được phòng

- Điện thoại tìm phòng bằng ba đường: máy chủ chính, máy chủ dự phòng của hãng khác, rồi gọi thẳng laptop qua cổng 443. Mạng chặn đường này thì app tự sang đường kia, không cần bấm gì.
- Máy chủ chính hỏng giữa ván: điện thoại tự nối lại sau khoảng 5–10 giây, ván chơi tiếp.
- Mạng chặn hết cả ba đường thì app nói rõ và gợi ý dùng 4G.
- Lúc bình thường điện thoại vẫn chỉ dùng một đường, không tốn thêm pin.

## ⚡ Có gì mới ở v5.3: nhẹ và nhanh hơn

- Lần đầu mở app chỉ tải khoảng một nửa so với trước (hết cảnh tải mỗi tệp hai lần, icon nhẹ hơn 3–4 lần).
- Máy chủ phông chữ Google có nghẽn thì app vẫn hiện ngay, không trắng màn hình.
- Trong ván, laptop và điện thoại làm việc ít hơn hẳn lúc đứng yên nên mát máy và đỡ hao pin.
- Bấm Bắt đầu xong, màn hình laptop tự kéo lên đầu để cả bàn thấy lời Bot.

## 🌙 Có gì mới ở v5.2: Quản Trò bấm thì đêm mới xuống

- Chia vai xong, Bot chờ. Ai cũng đọc kỹ vai của mình rồi Quản Trò bấm **Bắt đầu Đêm 1**.
- Xem thẻ sau khi se duyên: Quản Trò bấm **Cho cả làng nhắm mắt lại**.
- Hết ngày (treo cổ xong hoặc không treo ai): Quản Trò bấm **Bắt đầu Đêm 2, 3...**
- Các bước khác Bot vẫn tự dẫn như cũ.

## 🔧 Có gì mới ở v5.1: sửa lỗi sau đợt rà soát độc lập

Luật chơi giữ nguyên như v5.0. Mỗi lỗi dưới đây đều đã tái hiện được, sửa tận gốc và có bài kiểm riêng.

- **Người đã chết** không còn thấy màn hình ban ngày bị nhân lên nhiều lần.
- **Trùng tên không chiếm được chỗ.** Khóa màn hình vài chục giây không còn bị người trùng tên lấy mất vai. Đổi điện thoại giữa ván thì dùng đúng tên cũ và chờ khoảng 1 phút.
- **Nhẹ mạng hơn nhiều.** Một lần bấm nút không còn khiến mọi điện thoại tải lại cả phòng. Ảnh tự chụp chỉ gửi một lần.
- **Tạm dừng là đứng yên hẳn**, kể cả khi Bot đang nói dở, đang tải giọng hoặc đã tắt giọng.
- **Mời ai ra khỏi phòng** thì họ ở ngoài thật, muốn vào lại phải tự bấm. **Vào giữa ván** thì xem ké, về phòng chờ là tự có tên.
- **Chốt treo cổ** luôn đúng người đang hiện trong hộp xác nhận. Có người vừa đổi phiếu thì Bot hỏi lại.
- **Một Sói mất mạng** không còn làm cả bầy mất lượt cắn.
- **Cập nhật phiên bản** không còn bị lẫn tệp cũ với tệp mới khi mạng yếu.
- Bảng Phong Thần cộng đúng điểm cho người bỏ phiếu trúng Sói ở ngày cuối.

## 🐺 Có gì mới ở v5.0: viết lại luật Ma Sói

Bản này gom toàn bộ luật về một chỗ, bỏ hết mâu thuẫn giữa chữ hướng dẫn và cách máy chạy. Luật đầy đủ kèm bảng "đòn nào chặn được đòn nào": [docs/LUAT-MA-SOI.md](docs/LUAT-MA-SOI.md).

- **💘 Tình Nhân chỉ còn 2 luật.** Một người chết thì người kia chết theo. Ai yêu phải Sói thì **hóa Sói**. Bỏ hẳn "phe Cặp Đôi".
- **👁️ Ai hóa Sói cũng biết ngay mà không bị lộ.** Bot mời **cả làng** cùng giữ thẻ bài để kiểm tra. Thẻ của người hóa Sói ghi rõ lý do và tên đồng bọn, thẻ của người khác ghi "không có gì thay đổi".
- **🩸 Sói Đầu Đàn nguyền ngay trong lượt săn**, không còn lượt riêng, đêm ngắn hơn. Nguyền không thành thì vẫn còn quyền.
- **🧪 Phù Thủy chỉ được báo người thật sự sắp chết**, dù do Sói hay Sát Nhân, nên không bao giờ phí Bình Cứu.
- **🗡️ Sát Nhân** bị Bảo Vệ chặn được, nhưng Sói cắn không chết. Thắng khi chỉ còn mình với nhiều nhất 1 người.
- **📒 Sổ tay điều tra.** Tiên Tri và Thám Tử xem lại được mọi kết quả cũ trong thẻ bài. Tiên Tri được soi lại người cũ.
- **🎭 Hé lộ kịch tính.** Bot đọc "Người thiệt mạng là…" rồi tên mới hiện, cả bàn biết cùng một lúc.
- **🔁 Hòa phiếu** thì bỏ phiếu lại giữa những người đang hòa.
- **⚖️ Bộ bài cân bằng sẵn** cho từng số người từ 5 đến 16, đã đo bằng hàng chục nghìn ván mô phỏng.
- **🃏 Tùy chọn "Lật vai khi chết"** trong Cài đặt ván (mặc định tắt).
- **🤫 Ban đêm điện thoại không rung, không kêu.** Loa laptop cũng không phát tiếng lộ việc Phù Thủy vừa cứu hay vừa giết.
- **⏭️ Không còn kẹt ván.** Ai hết pin thì Bot nhắc 2 lần rồi bỏ lượt sau 2 phút rưỡi.

## Cách chơi nhanh

1. Laptop bấm **Mở phòng Ma Sói**. Điện thoại mở app, bấm **Vào phòng** rồi **Sẵn sàng**.
2. Nhấn và **GIỮ** thẻ bài để xem vai, thả tay là thẻ úp lại.
3. Đêm nhắm mắt nghe Bot gọi. Ngày thảo luận rồi bỏ phiếu trên điện thoại.

Mở nút **📖 Luật chơi** hoặc **🎭 Vai trò** trong app để đọc luật và nghe hướng dẫn từng vai.

### 📲 Lưu app ra màn hình chính iPhone
Mở link bằng **Safari** → nút **Chia sẻ** → **Thêm vào Màn hình chính**.

### 🧪 Thử nhiều người chơi trên một máy
Mở thêm tab với `?p=1`, `?p=2`… (ví dụ `http://localhost:4173/?p=1`), mỗi tab là một người chơi riêng.

---

## 🛠️ Dành cho người sửa mã

| Tệp | Việc |
| :-- | :-- |
| `js/ww-rules.js` | Luật chơi thuần logic: ai chết, ai hóa Sói, ai thắng. Muốn đổi luật thì sửa ở đây |
| `js/ww-engine.js` | Nhịp ván, lời dẫn, mạng, khôi phục sau F5 |
| `js/ww-host-ui.js`, `js/ww-player-ui.js`, `js/ww-views.js` | Màn hình laptop, màn hình điện thoại, các khối giao diện dùng chung |
| `js/data-roles.js` | Mô tả 15 vai và bộ bài theo số người |
| `js/data-stories.js`, `scripts/generate_voices.py` | Lời dẫn và script tạo tệp giọng. Hai nơi phải khớp chữ |

Kiểm thử, chạy từ thư mục dự án:

```sh
node scripts/verify.js            # kiểm tra tổng thể
node scripts/test-rules.js        # bảng kiểm luật, ghi tay theo docs/LUAT-MA-SOI.md
node scripts/test-engine.js       # mỗi lỗi từng gặp ở phần điều phối ván có một bài kiểm riêng
node scripts/ww-arena.js 40       # chơi tự động trọn ván: 1 laptop + 5–16 điện thoại ảo
node scripts/ww-arena.js 30 7 --chaos   # như trên, thêm rớt mạng, F5, tắt máy, tạm dừng
node scripts/ww-balance.js        # đo tỉ lệ thắng của từng bộ bài
```

---

## 🚀 Hướng dẫn đưa lên GitHub Pages (Miễn phí 100%)

### Cách 1: Kéo-thả trực tiếp trên trình duyệt (Nhanh nhất, không cần gõ lệnh)
1. Đăng nhập [GitHub.com](https://github.com) → bấm dấu **`+`** góc trên bên phải → chọn **New repository**.
2. Đặt tên repository (ví dụ: `party-game`), chọn **Public** → bấm **Create repository**.
3. Ở trang vừa tạo, bấm dòng **uploading an existing file**.
4. Mở thư mục dự án trên máy tính, chọn toàn bộ: `index.html`, `manifest.webmanifest`, `sw.js`, `README.md`, thư mục `css`, thư mục `js`, thư mục `assets` rồi **kéo thả** vào trình duyệt (chú ý giữ nguyên cấu trúc thư mục `assets/roles/...`). GitHub chỉ nhận **tối đa 100 tệp mỗi lần**, nên hãy tải làm nhiều đợt: đợt 1 là các tệp lẻ cùng `css`, `js`; đợt 2 là `assets` trừ thư mục `voices`; sau đó lần lượt từng thư mục giọng trong `assets/voices`.
5. Đợi upload xong → bấm **Commit changes**.
6. Vào tab **Settings** (bánh răng) của repository → mục **Pages** ở cột trái:
   - Tại **Build and deployment → Source**: chọn **Deploy from a branch**.
   - Tại **Branch**: chọn **`main`** và **`/ (root)`** → bấm **Save**.
7. Đợi khoảng **1 phút** rồi F5 lại trang **Pages**, GitHub sẽ hiện đường dẫn chính thức dạng:
   `https://<ten-github-cua-ban>.github.io/party-game/`
8. Mở link đó trên Laptop bấm **Mở phòng**; bạn bè mở cùng link trên điện thoại (hoặc quét QR), lưu ra màn hình chính rồi bấm **Vào phòng**.

### Cách 2: Đẩy bằng Git CLI (đã khởi tạo sẵn nhánh `main`)
Sau khi tạo repo trống trên GitHub (không tích README):
```sh
git remote add origin https://github.com/<ten-github-cua-ban>/<ten-repo>.git
git push -u origin main
```
Sau đó bật **Settings → Pages → Branch: `main` / `(root)`** như bước 6 ở trên.

---

## 💻 Chạy thử ngay trên máy tính (không cần GitHub)
```sh
python -m http.server 4173
```
Mở trình duyệt vào `http://localhost:4173`.
