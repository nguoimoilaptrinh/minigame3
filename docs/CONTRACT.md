# 📜 HỢP ĐỒNG GIAO TIẾP VÀ QUY ƯỚC DỮ LIỆU HỘI QUÁN (v5.4)
*(Tài liệu chuẩn hóa giao diện lập trình `API` và cấu trúc dữ liệu giữa các mô-đun)*

---

## 1. TỔNG QUAN HỆ THỐNG BIẾN TOÀN CỤC (`GLOBAL NAMESPACES`)

Toàn bộ ứng dụng sử dụng các đối tượng dùng chung gắn trên `window` của trình duyệt nhằm đảm bảo tính độc lập, dễ kiểm thử và cho phép chia nhỏ mã nguồn:

| Tên đối tượng | Tệp phụ trách | Trách nhiệm chính |
| :--- | :--- | :--- |
| `window.GameData` | `js/data-roles.js`, `js/data-spy.js`, `js/data-stories.js` | Dữ liệu tĩnh: Danh mục vai trò, danh sách ảnh đại diện, bộ đề Gián Điệp, kho lời dẫn cốt truyện. |
| `window.WWRules` | `js/ww-rules.js` | Luật Ma Sói thuần logic: ai chết, ai hóa Sói, thứ tự đêm, phe nào thắng. Bản dễ đọc: [LUAT-MA-SOI.md](LUAT-MA-SOI.md). |
| `window.WWEngine` | `js/ww-engine.js` | Điều phối ván Ma Sói: trạng thái (`state`), nhịp đêm/ngày, lời dẫn, phiếu bầu, mạng, khôi phục sau F5. Không chứa luật. |
| `window.WWHostUI` | `js/ww-host-ui.js` | Giao diện Quản Trò trên `Laptop`: Màn hình phòng chờ, bảng điều khiển ván, dòng thời gian, hiển thị chữ siêu lớn nhìn từ xa. |
| `window.WWPlayerUI` | `js/ww-player-ui.js` | Giao diện Người chơi trên Điện thoại: Lật thẻ bài 3D bí mật, khu vực bấm kỹ năng ban đêm, giao diện bỏ phiếu ban ngày, rung phản hồi xúc giác. |
| `window.WWViews` | `js/ww-views.js` | Các thành phần giao diện thuần túy (`Pure View Components`): Bảng bỏ phiếu bầy Sói, thanh xác nhận hành động, danh sách người chơi. |
| `window.WerewolfGame` | `js/werewolf.js` | Đầu mối hợp nhất (`Facade`): Kết nối `WWEngine`, `WWHostUI`, `WWPlayerUI` thành một khối thống nhất cung cấp các hàm `startHost`, `joinAsPlayer`, `cleanup`. |
| `window.SpyGame` | `js/spy.js` | Trò chơi Gián Điệp: Ai Là Gián Điệp (`Undercover`), Điệp Viên Hỏi Xoáy, Đoán Địa Điểm (`Spyfall`). |
| `window.AppAudio` / `window.VoicePack` | `js/audio.js`, `js/audio-voicepack.js` | Bộ phát âm thanh & giọng đọc: Quản lý tệp giọng đọc thu sẵn (`[V1]`), giọng mạng trực tuyến, hiệu ứng âm thanh và cơ chế Tạm dừng ván. |
| `window.Network` | `js/network.js` | Lớp mạng: Kết nối mạng ngang hàng `PeerJS` kết hợp máy chủ truyền tin trung gian `MQTT`, tự động nhận diện phòng qua mã nhóm riêng (`clubKey`). Ba đường tìm phòng: `MQTT_ROUTES[0]` → `MQTT_ROUTES[1]` → gọi thẳng máy Quản Trò bằng `PeerJS`. |
| `window.StatsAwards` | `js/stats-awards.js` | Thống kê & Vinh danh: Tích lũy điểm số qua các ván trong buổi tối, tính toán danh hiệu vui và xuất ảnh kỷ niệm tổng kết buổi chơi bằng `Canvas`. |
| `window.AppUI` | `js/app.js` | Điều hướng giao diện chung: Chuyển đổi giữa các màn hình, quản lý thông tin đại diện người chơi, quét mã QR, nút Tạm dừng. |

---

## 2. QUY ƯỚC DỮ LIỆU TĨNH (`window.GameData`)

### 2.1. Danh mục vai trò Ma Sói (`GameData.WEREWOLF_ROLES`)
Mỗi vai trò là một đối tượng có cấu trúc chuẩn:
```javascript
{
  id: 'werewolf',              // Mã định danh duy nhất (chữ thường, gạch dưới)
  name: 'Ma Sói',             // Tên hiển thị tiếng Việt
  icon: '🐺',                 // Biểu tượng cảm xúc đại diện
  team: 'werewolf',           // Phe: 'werewolf' | 'villager' | 'neutral'
  teamName: 'Phe Ma Sói',     // Tên phe hiển thị
  bgImage: 'assets/roles/werewolf.webp', // Đường dẫn ảnh bài
  themeColor: '#ef4444',      // Màu chủ đạo dạng Hex
  desc: 'Ban đêm thức dậy cùng đồng bọn chọn 1 dân làng để cắn...', // Mô tả quyền năng
  weight: 1.0                 // Trọng số phiếu mặc định (Trưởng làng sẽ có 1.5)
}
```

### 2.2. Danh sách 15 vai trò
Xem bảng ký hiệu trong [LUAT-MA-SOI.md](LUAT-MA-SOI.md). Mỗi vai có thêm trường `code` (ví dụ `'TT'`), dùng để viết bộ bài trong `ROLE_SETS`.

---

## 3. TRẠNG THÁI VÁN MA SÓI

`createInitialHostState()` trong `js/ww-engine.js` là danh sách đầy đủ. Những điểm cần nhớ:

- `phase`: `LOBBY` → `ROLE_REVEAL` → `NIGHT` → `DAY` (xen kẽ `HUNTER_REVENGE`, `CARD_CHECK`, `SHERIFF_ELECTION`, `SHERIFF_TRANSFER`, `LAST_WORDS`) → `GAME_OVER`.
- `flow.key`: bước nhỏ bên trong pha. Chỉ khi `phase === 'DAY'` và `flow.key === 'day'` thì mới nhận phiếu. Tải lại trang thì `resumeHostFlow()` dựa vào `flow` để dẫn tiếp.
- `cardCheck` / `cardAcks`: đang mời cả làng xem thẻ, và ai đã xem xong.
- `privateNews`: tin riêng hiện trong thẻ bài của từng người.
- `unrevealed`: người vừa chết nhưng Bot chưa đọc tên. Mọi màn hình vẫn coi là còn sống.
- `seerLog`, `detectiveLog`, `lastGuardedId`, `lastSilencedId`: bí mật, chỉ gửi trong `WW_SECRET` của đúng người. `getPublicState()` không được chứa các trường này.
- Bản lưu trong `localStorage` có số phiên bản `SNAPSHOT_VERSION`. Đổi luật hay cấu trúc thì tăng số này để ván dở của bản cũ không bị dẫn tiếp sai luật.

---

## 4. BẢN TIN MẠNG TRAO ĐỔI (`NETWORK PROTOCOL`)

Mọi thông điệp gửi qua `window.Network` đều có định dạng chuẩn:
```javascript
{
  type: 'WW_ACTION',            // Loại thông điệp
  senderId: 'p_12345',          // ID máy gửi
  senderName: 'Lan',            // Tên máy gửi
  gameId: 'ww_1700000000000',   // ID ván đấu
  payload: {}                   // Dữ liệu chi tiết đính kèm
}
```

### 4.1. Laptop gửi đi
- `WW_STATE`: trạng thái công khai, gửi cả phòng. Phải gửi TRƯỚC khi báo số hiệu mới qua beacon. Ảnh tự chụp chỉ ghi mã `ref:…`.
- `WW_AVATARS` `{ ref, data }`: ảnh tự chụp ứng với một mã, phát một lần khi có máy xin.
- `WW_KICKED`: báo riêng cho người vừa bị mời ra khỏi phòng chờ.
- `WW_SECRET`: vai, đồng bọn, người yêu, sổ tay, tin riêng. Gửi riêng từng người.
- `WW_WOLF_SYNC`: phiếu của bầy Sói, trạng thái Nguyền. Chỉ gửi cho Sói.
- `WW_WITCH_INFO`, `WW_SEER_RESULT`, `WW_DETECTIVE_RESULT`: gửi riêng đúng vai, đúng lượt.
- `WW_PAUSE_STATE`, `LOG_DELTA`: tạm dừng, dòng nhật ký công khai mới.

### 4.2. Điện thoại gửi lên
- `WW_JOIN` `{ name, avatarId, asked }`, `WW_READY`, `WW_RENAME`, `WW_LEAVE`: phòng chờ và vào lại. `asked: true` khi chính người chơi bấm vào phòng, không phải máy tự nối lại.
- `WW_AVATAR_GET` `{ refs }`: xin các ảnh tự chụp còn thiếu.
- `WW_CARD_ACK` `{ checkId }`: đã xem thẻ xong.
- `WW_ACTION` `{ step, role, … }`: hành động ban đêm và trả thù. Bầy Sói gửi `targetId` hoặc `curse`; Phù Thủy gửi `saveTargetId`, `poisonTargetId`.
- `WW_DAY_VOTE`, `WW_SHERIFF_VOTE`, `WW_SHERIFF_TRANSFER` `{ targetId }`.

---

## 5. GIAO DIỆN ÂM THANH & GIỌNG ĐỌC (`AUDIO CONTRACT`)

Đối tượng `window.AppAudio` và `window.VoicePack` cung cấp các hàm sau:

```javascript
// Phát giọng dẫn chuyện (Tự động ưu tiên tệp giọng thu sẵn [V1], nếu không có mới gọi giọng mạng)
window.AppAudio.speak(text, {
  voiceKey: 'female_ngochuyen', // 'male_thientamduc' | 'female_ngochuyen' | 'v33_online'
  audioFile: 'assets/voices/female_ngochuyen/call_werewolf.mp3', // Đường dẫn tệp thu sẵn nếu có
  onStart: () => {},            // Sự kiện bắt đầu đọc
  onEnd: () => {}               // Sự kiện đọc xong
});

// Phát hiệu ứng âm thanh phụ trợ
window.AppAudio.playSfx(sfxName); // 'wolf_howl', 'bell', 'vote_tick', 'heartbeat', 'death_chime'

// Quản lý trạng thái Tạm dừng [B3]
window.AppAudio.pauseAll();     // Tạm dừng mọi âm thanh & giọng đang phát
window.AppAudio.resumeAll();    // Tiếp tục phát từ điểm dừng
```

---

## 6. NGUYÊN TẮC BẢO TOÀN DỮ LIỆU & ĐỘC LẬP TỆP TIN
1. **Không truy cập biến nội bộ của tệp khác:** Mọi trao đổi giữa `WWEngine`, `WWHostUI` và `WWPlayerUI` đều phải thông qua các hàm được công khai trên giao diện của từng đối tượng hoặc thông qua việc đọc `state`.
2. **Kiểm tra đầu vào phòng vệ (`Defensive Checking`):** Mọi hàm nhận tham số phải kiểm tra an toàn với giá trị `null` hoặc `undefined` trước khi xử lý.
3. **Một nơi cho mỗi loại quyết định:** luật ở `ww-rules.js`, lời dẫn ở `data-stories.js`, bộ bài ở `data-roles.js`. Không chép lại ở nơi khác.
