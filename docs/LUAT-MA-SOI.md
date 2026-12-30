# Luật Ma Sói — Hội Quán v5

Đây là bản luật gốc. Mã nguồn chỉ có một nơi thực thi luật là [js/ww-rules.js](../js/ww-rules.js), và bảng kiểm [scripts/test-rules.js](../scripts/test-rules.js) được ghi tay theo tài liệu này. Muốn đổi luật thì sửa cả ba.

## 1. Ký hiệu

| Phe | Vai |
| :-- | :-- |
| **[S]** Bầy Sói | `S` Ma Sói, `SD` Sói Đầu Đàn |
| **[D]** Dân Làng | `DL` Dân Làng, `TT` Tiên Tri, `TD` Thám Tử, `BV` Bảo Vệ, `PT` Phù Thủy, `TS` Thợ Săn, `TY` Thần Tình Yêu, `GL` Già Làng, `PC` Pháp Sư Câm, `BS` Bán Sói, `KB` Kẻ Báo Thù |
| **[SN]** một mình | `SN` Sát Nhân |
| **[NG]** một mình | `NG` Thằng Ngố |

`X→S` nghĩa là X bỏ hẳn vai cũ, thành Ma Sói thường, thuộc phe [S], thắng thua cùng bầy Sói.

Bộ bài viết gọn như `2S TT BV PT TS TY DL` là 8 người: 2 Ma Sói, 1 Tiên Tri, 1 Bảo Vệ, 1 Phù Thủy, 1 Thợ Săn, 1 Thần Tình Yêu, 1 Dân Làng.

## 2. Phe nào thắng (xét từ trên xuống)

| Tình huống | Kết quả |
| :-- | :-- |
| `NG` bị cả làng treo cổ | **[NG]** thắng ngay, ván dừng |
| Không còn ai sống | **Hòa** |
| Còn `SN`, và chỉ còn nhiều nhất 1 người khác | **[SN]** thắng |
| Còn `SN`, và còn từ 2 người khác trở lên | Chơi tiếp, Dân và Sói đều chưa thắng được |
| Không còn Sói (và không còn `SN`) | **[D]** thắng |
| Số Sói ≥ số người còn lại | **[S]** thắng |

Người đã chết vẫn thắng nếu phe của mình thắng. Phe tính theo vai **lúc kết thúc**.

## 3. Hóa Sói: chỉ có 3 cách

| Cách | Khi nào | Báo lúc nào |
| :-- | :-- | :-- |
| Yêu phải Sói | Một trong hai Tình Nhân là Sói, dù là từ đầu hay hóa Sói về sau | Ngay Đêm 1, hoặc sáng hôm sau |
| Bị nguyền | `SD` bật Nguyền và con mồi đáng lẽ chết | Sáng hôm sau |
| Bán Sói bị cắn | `BS` bị Sói cắn mà không được che | Sáng hôm sau |

**Làm sao người chơi biết mình đã hóa Sói?** Bot mời **cả làng** cùng giữ thẻ bài để kiểm tra. Ai cũng phải xem và bấm "Đã xem xong", kể cả người không có gì mới, nên không ai lộ. Việc này diễn ra:

- Đêm 1, ngay sau lượt Thần Tình Yêu (nếu ván có `TY`).
- Mỗi sáng, trước khi thảo luận (nếu ván có `SD`, `BS` hoặc `GL`).

Thẻ của người hóa Sói ghi rõ lý do và tên đồng bọn. Thẻ của bầy Sói ghi tên người mới vào bầy.

## 4. Tình Nhân: chỉ có 2 luật

1. Một người chết, người kia chết theo.
2. Ai yêu phải Sói thì `X→S`.

**Không có phe Cặp Đôi.** Nếu cả hai không phải Sói thì ai giữ vai nấy, phe nấy. Người yêu chỉ biết **tên** nhau, không biết vai.

| Cặp | Kết quả |
| :-- | :-- |
| `S` + `DL` | `DL→S`, vào bầy ngay Đêm 1 |
| `S` + `SN` / `S` + `NG` | `SN→S` / `NG→S` |
| `S` + `S` | Giữ nguyên |
| `DL` + `TT`, `DL` + `SN`, `DL` + `NG`… | Giữ nguyên, chỉ chết cùng nhau |

Vì sao Thần Tình Yêu không còn phá ván: `TY` biết ai là cặp đôi nhưng không biết họ là dân hay đã thành Sói. Hô giết cặp đôi có thể diệt được 2 Sói, cũng có thể mất oan 2 dân.

## 5. Ban đêm

Thứ tự gọi: `TY` (Đêm 1) → **cả làng xem thẻ** (Đêm 1) → `BV` → bầy Sói (`SD` bật Nguyền ngay tại đây) → `SN` → `PT` → `TT` → `TD` → `PC`.

Lý do xếp như vậy: che chở trước, tấn công sau, Phù Thủy đứng sau mọi đòn tấn công thì mới biết ai thật sự sắp chết.

**Vai đã chết vẫn được gọi**, Bot chờ một khoảng ngẫu nhiên rồi mới đi tiếp, nên không ai đoán được vai nào đã mất. Ngoại lệ: ván bật "Lật vai khi chết" thì vai nào cả làng đã thấy chết sẽ không được gọi nữa.

### Đòn nào chặn được đòn nào

| Bị tấn công | Sói cắn | Sói Đầu Đàn nguyền | Sát Nhân đâm | Bình Độc |
| :-- | :-- | :-- | :-- | :-- |
| Người thường | chết | **→S** | chết | chết |
| Được `BV` che | sống | không thành, giữ quyền | sống | chết |
| `GL` còn giáp | vỡ giáp | vỡ giáp, giữ quyền | chết | chết |
| `BS` | **→S** | **→S**, giữ quyền | chết | chết |
| `SN` | sống | không thành, giữ quyền | (không tự đâm) | chết |

- Quyền Nguyền chỉ mất khi thành công.
- `PT` chỉ được báo người **thật sự sắp chết**, dù do Sói hay Sát Nhân. Bình Cứu cứu được 1 người trong số đó, kể cả chính mình. Hết Bình Cứu thì không được báo nữa.
- Vừa bị nguyền (hoặc là `BS` bị cắn) vừa chết vì lý do khác trong cùng đêm: **chết**, không hóa Sói.
- `BV` không che cùng một người hai đêm liền. `PC` không khóa cùng một người hai đêm liền.
- `TT` thấy "LÀ SÓI" hoặc "KHÔNG PHẢI SÓI". `SN` và `NG` hiện là không phải Sói. Được soi lại người cũ. Kết quả tính theo lúc soi: người hóa Sói đêm nay thì sáng ra mới là Sói.
- `TD` thấy "cùng phe" hoặc "khác phe" theo 4 phe ở mục 1.
- `SN` không đâm được người yêu của mình.

## 6. Ban ngày

1. Bot báo ai chết. Tên chỉ hiện sau khi Bot đọc xong câu dẫn.
2. `TS` vừa chết thì được bắn, dù chết vì lý do gì.
3. Xét thắng thua.
4. Cả làng xem thẻ (nếu ván cần).
5. Bầu hoặc trao huy hiệu Trưởng Làng, Lời Trăng Trối (nếu bật).
6. Thảo luận và bỏ phiếu. Ai cũng bỏ phiếu xong thì Bot đếm 8 giây rồi chốt.
7. Hòa phiếu: bỏ phiếu lại 1 lần **giữa những người đang hòa**. Hòa nữa thì không ai bị treo cổ. Một người hòa với phiếu trắng thì bỏ phiếu lại: treo người đó, hay phiếu trắng.
8. Người bị khóa miệng vẫn bỏ phiếu bình thường. Lỡ chết trong ngày thì hết bị khóa: được hô bắn, được nói lời trăng trối.
9. Người bị treo cổ là `KB` thì được kéo theo 1 người. Là `TS`, hoặc người yêu là `TS`, thì `TS` được bắn.

Bầu Trưởng Làng mà hòa thì Bot bốc thăm.

## 7. Ai không thao tác thì sao

- Tới lượt mà im: Bot nhắc sau 35 giây và 90 giây, quá 150 giây thì coi như bỏ lượt.
- Điện thoại đang mất kết nối: chỉ chờ khoảng 50 giây.
- Bỏ phiếu: mọi người có mặt đã bỏ phiếu mà còn người mất kết nối thì chờ thêm 45 giây rồi chốt.
- Tạm dừng ván, hoặc laptop phải mở lại: thời gian đứng yên không bị tính vào lượt của ai.

## 8. Bộ bài theo số người

Nằm trong `ROLE_SETS` ở [js/data-roles.js](../js/data-roles.js), viết bằng ký hiệu ở mục 1. Muốn đổi bộ bài thì chạy `node scripts/ww-balance.js` để đo lại tỉ lệ thắng.
