// js/data-roles.js — Avatar người chơi, danh mục vai trò Ma Sói và các bộ bài (v5.0)
window.GameData = window.GameData || {};

(() => {
  'use strict';

  const PLAYER_AVATARS = [
    { id: 'friend_1', img: 'assets/avatars/friend_1.webp', emoji: '🦇', label: 'Thành viên 1', bg: 'linear-gradient(135deg,#ec4899,#8b5cf6)' },
    { id: 'friend_2', img: 'assets/avatars/friend_2.webp', emoji: '🍊', label: 'Thành viên 2', bg: 'linear-gradient(135deg,#f97316,#facc15)' },
    { id: 'friend_3', img: 'assets/avatars/friend_3.webp', emoji: '👻', label: 'Thành viên 3', bg: 'linear-gradient(135deg,#6366f1,#0ea5e9)' },
    { id: 'friend_4', img: 'assets/avatars/friend_4.webp', emoji: '🐱', label: 'Thành viên 4', bg: 'linear-gradient(135deg,#f472b6,#fb7185)' },
    { id: 'friend_5', img: 'assets/avatars/friend_5.webp', emoji: '🕶️', label: 'Thành viên 5', bg: 'linear-gradient(135deg,#334155,#3b82f6)' },
    { id: 'friend_6', img: 'assets/avatars/friend_6.webp', emoji: '⛰️', label: 'Thành viên 6', bg: 'linear-gradient(135deg,#10b981,#06b6d4)' },
    { id: 'friend_7', img: 'assets/avatars/friend_7.webp', emoji: '👓', label: 'Thành viên 7', bg: 'linear-gradient(135deg,#38bdf8,#2563eb)' },
    { id: 'friend_8', img: 'assets/avatars/friend_8.webp', emoji: '🖤', label: 'Thành viên 8', bg: 'linear-gradient(135deg,#475569,#7c3aed)' },
    { id: 'boy_smile', emoji: '👦', label: 'Nam vui vẻ', bg: 'linear-gradient(135deg,#38bdf8,#6366f1)' },
    { id: 'girl_smile', emoji: '👧', label: 'Nữ đáng yêu', bg: 'linear-gradient(135deg,#f472b6,#e11d48)' },
    { id: 'man_cool', emoji: '👨', label: 'Anh trai', bg: 'linear-gradient(135deg,#3b82f6,#1d4ed8)' },
    { id: 'woman_chic', emoji: '👩', label: 'Chị đẹp', bg: 'linear-gradient(135deg,#ec4899,#a855f7)' },
    { id: 'man_beard', emoji: '🧔', label: 'Râu ngầu', bg: 'linear-gradient(135deg,#f59e0b,#b45309)' },
    { id: 'blond_boy', emoji: '👱‍♂️', label: 'Tóc vàng', bg: 'linear-gradient(135deg,#fbbf24,#f97316)' },
    { id: 'blond_girl', emoji: '👱‍♀️', label: 'Cô gái vàng', bg: 'linear-gradient(135deg,#fcd34d,#ec4899)' },
    { id: 'curly_hair', emoji: '🧑‍🦱', label: 'Tóc xoăn', bg: 'linear-gradient(135deg,#8b5cf6,#6366f1)' },
    { id: 'red_hair', emoji: '🧑‍🦰', label: 'Tóc đỏ', bg: 'linear-gradient(135deg,#ef4444,#f97316)' },
    { id: 'white_hair', emoji: '🧑‍🦳', label: 'Bạch kim', bg: 'linear-gradient(135deg,#94a3b8,#475569)' },
    { id: 'grandpa', emoji: '👴', label: 'Bô lão', bg: 'linear-gradient(135deg,#10b981,#0f766e)' },
    { id: 'grandma', emoji: '👵', label: 'Bà ngoại', bg: 'linear-gradient(135deg,#14b8a6,#0369a1)' },
    { id: 'glasses_nerd', emoji: '🤓', label: 'Mọt sách', bg: 'linear-gradient(135deg,#0ea5e9,#2563eb)' },
    { id: 'sunglasses', emoji: '😎', label: 'Kính râm', bg: 'linear-gradient(135deg,#6366f1,#0f172a)' },
    { id: 'monocle', emoji: '🧐', label: 'Thám tử', bg: 'linear-gradient(135deg,#d97706,#78350f)' },
    { id: 'smirk', emoji: '😏', label: 'Bí ẩn', bg: 'linear-gradient(135deg,#9333ea,#4c1d95)' },
    { id: 'star_eyes', emoji: '🤩', label: 'Hào hứng', bg: 'linear-gradient(135deg,#f43f5e,#f59e0b)' },
    { id: 'party_face', emoji: '🥳', label: 'Tiệc tùng', bg: 'linear-gradient(135deg,#22c55e,#06b6d4)' },
    { id: 'cowboy', emoji: '🤠', label: 'Cao bồi', bg: 'linear-gradient(135deg,#ea580c,#9a3412)' },
    { id: 'clown', emoji: '🤡', label: 'Hề hước', bg: 'linear-gradient(135deg,#ef4444,#ec4899)' },
    { id: 'prince', emoji: '🤴', label: 'Hoàng tử', bg: 'linear-gradient(135deg,#eab308,#7c3aed)' },
    { id: 'princess', emoji: '👸', label: 'Công chúa', bg: 'linear-gradient(135deg,#f472b6,#c026d3)' },
    { id: 'detective', emoji: '🕵️', label: 'Đặc vụ', bg: 'linear-gradient(135deg,#334155,#0f172a)' },
    { id: 'ninja', emoji: '🥷', label: 'Ẩn thân', bg: 'linear-gradient(135deg,#1e293b,#7c2d12)' }
  ];

  function getAvatarById(id) {
    return PLAYER_AVATARS.find((a) => a.id === id) || PLAYER_AVATARS[0];
  }

  function getRandomAvatarId(seedIndex) {
    if (typeof seedIndex === 'number' && seedIndex >= 0) {
      return PLAYER_AVATARS[seedIndex % PLAYER_AVATARS.length].id;
    }
    return PLAYER_AVATARS[Math.floor(Math.random() * PLAYER_AVATARS.length)].id;
  }

  // Mọi mô tả dưới đây phải khớp js/ww-rules.js. Ký hiệu vai (code) dùng chung với docs/LUAT-MA-SOI.md.
  const WIN_WOLF = 'Thắng cùng bầy Sói khi số Sói còn sống bằng hoặc nhiều hơn tất cả người còn lại, và không còn Sát Nhân.';
  const WIN_VILLAGE = 'Thắng cùng Phe Dân khi không còn Ma Sói và Sát Nhân nào sống sót.';

  const WEREWOLF_ROLES = {
    werewolf: {
      id: 'werewolf',
      code: 'S',
      name: 'Ma Sói',
      icon: '🐺',
      team: 'werewolf',
      teamName: 'Phe Ma Sói',
      bgImage: 'assets/roles/werewolf.webp',
      themeColor: '#ef4444',
      desc: 'Mỗi đêm cùng bầy Sói chọn 1 người để cắn. Ban ngày giả làm dân lương thiện.',
      nightWake: 'Dậy MỖI ĐÊM cùng cả bầy (Ma Sói, Sói Đầu Đàn và mọi người đã hóa Sói).',
      howToPlay: 'Cả bầy chạm cùng một người để chốt con mồi. Ban ngày nói tự nhiên, bênh vực vừa phải và lái nghi ngờ sang người khác.',
      winRule: WIN_WOLF,
      tip: 'Ai yêu Sói thì cũng hóa Sói. Nếu Thần Tình Yêu ghép bạn với một người dân, người đó vào bầy ngay Đêm 1. Nhưng hai người chết chung: mất một là mất cả hai.',
      speechGuide: 'Vai Ma Sói, thuộc phe Ma Sói. Mỗi đêm bạn thức dậy cùng bầy Sói và chọn chung một người để cắn. Ban ngày bạn giả làm dân làng để không bị treo cổ. Bầy Sói thắng khi số Sói bằng hoặc nhiều hơn số người còn lại.',
      weight: 1.0
    },
    alpha_wolf: {
      id: 'alpha_wolf',
      code: 'SD',
      name: 'Sói Đầu Đàn',
      icon: '🩸',
      team: 'werewolf',
      teamName: 'Phe Ma Sói',
      bgImage: 'assets/roles/alpha_wolf.webp',
      themeColor: '#dc2626',
      desc: 'Đi săn cùng bầy Sói. Một lần trong ván, được Nguyền: con mồi hóa thành Sói thay vì chết.',
      nightWake: 'Dậy MỖI ĐÊM cùng bầy Sói. Quyền Nguyền bật ngay trong lượt này, không có lượt riêng.',
      howToPlay: 'Trong lượt bầy Sói, bấm nút "Nguyền con mồi đêm nay" trước khi cả bầy chốt. Con mồi sẽ hóa Sói thay vì chết, sáng ra được báo riêng trên thẻ bài.',
      winRule: WIN_WOLF,
      tip: 'Nguyền chỉ thành khi vết cắn đáng lẽ giết được người đó. Gặp người được Bảo Vệ che, Già Làng còn giáp, Sát Nhân, hoặc người chết vì lý do khác trong đêm thì không thành và bạn VẪN GIỮ quyền. Gặp Bán Sói thì họ tự hóa Sói, bạn cũng không mất quyền.',
      speechGuide: 'Vai Sói Đầu Đàn, thuộc phe Ma Sói. Bạn đi săn cùng bầy Sói mỗi đêm. Một lần duy nhất trong ván, bạn được dùng quyền Nguyền để con mồi hóa thành Ma Sói thay vì chết. Người bị nguyền bỏ vai cũ, sáng hôm sau được báo riêng trên thẻ bài. Nếu lời nguyền không thành thì bạn vẫn còn quyền dùng lại.',
      weight: 1.0
    },
    guard: {
      id: 'guard',
      code: 'BV',
      name: 'Bảo Vệ',
      icon: '🛡️',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/guard.webp',
      themeColor: '#06b6d4',
      desc: 'Mỗi đêm che chở 1 người (kể cả chính mình) khỏi vết cắn của Sói và nhát dao của Sát Nhân.',
      nightWake: 'Dậy MỖI ĐÊM, trước khi Sói và Sát Nhân ra tay.',
      howToPlay: 'Chọn 1 người để che chở. Không được chọn cùng một người hai đêm liên tiếp.',
      winRule: WIN_VILLAGE,
      tip: 'Khiên chặn được Sói cắn, Sói Đầu Đàn nguyền và Sát Nhân đâm. Khiên KHÔNG chặn được Bình Độc của Phù Thủy.',
      speechGuide: 'Vai Bảo Vệ, thuộc phe Dân Làng. Mỗi đêm bạn chọn một người, kể cả chính mình, để che chở khỏi Ma Sói và Sát Nhân. Bạn không được che chở cùng một người hai đêm liên tiếp. Khiên của bạn không chặn được bình độc của Phù Thủy.',
      weight: 1.0
    },
    seer: {
      id: 'seer',
      code: 'TT',
      name: 'Tiên Tri',
      icon: '🔮',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/seer.webp',
      themeColor: '#a855f7',
      desc: 'Mỗi đêm soi 1 người để biết người đó LÀ SÓI hay KHÔNG PHẢI SÓI.',
      nightWake: 'Dậy MỖI ĐÊM, sau Phù Thủy.',
      howToPlay: 'Chọn 1 người để soi. Mọi kết quả được ghi vào Sổ tay trong thẻ bài của bạn, giữ thẻ là xem lại được. Hãy cân nhắc lúc nào nên nói ra.',
      winRule: WIN_VILLAGE,
      tip: '"Không phải Sói" chưa chắc là người tốt: Sát Nhân và Thằng Ngố cũng hiện như vậy. Bán Sói chỉ hiện LÀ SÓI sau khi đã hóa Sói, nên bạn được soi lại người cũ.',
      speechGuide: 'Vai Tiên Tri, thuộc phe Dân Làng. Mỗi đêm bạn soi một người để biết người đó là Sói hay không phải Sói. Sát Nhân và Thằng Ngố cũng hiện là không phải Sói. Có người về sau mới hóa Sói, nên bạn được phép soi lại người cũ.',
      weight: 1.0
    },
    witch: {
      id: 'witch',
      code: 'PT',
      name: 'Phù Thủy',
      icon: '🧪',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/witch.webp',
      themeColor: '#10b981',
      desc: 'Có 1 Bình Cứu và 1 Bình Độc, mỗi bình dùng 1 lần cả ván. Còn Bình Cứu thì được báo ai thật sự sắp chết.',
      nightWake: 'Được gọi MỖI ĐÊM, sau khi Sói và Sát Nhân ra tay. Hết thuốc vẫn được gọi để không ai đoán ra.',
      howToPlay: 'Bình Cứu: cứu 1 người trong danh sách sắp chết (kể cả chính bạn). Bình Độc: giết 1 người bất kỳ. Được dùng cả hai bình trong cùng một đêm.',
      winRule: WIN_VILLAGE,
      tip: 'Người đã được Bảo Vệ che, hoặc đang hóa Sói, sẽ KHÔNG hiện trong danh sách sắp chết, nên bạn không bao giờ phí Bình Cứu.',
      speechGuide: 'Vai Phù Thủy, thuộc phe Dân Làng. Bạn có một bình cứu và một bình độc, mỗi bình dùng một lần cả ván. Mỗi đêm bạn được báo ai thật sự sắp chết, dù là do Sói hay Sát Nhân, để quyết định có cứu hay không. Bạn cũng có thể đầu độc một người bất kỳ.',
      weight: 1.0
    },
    hunter: {
      id: 'hunter',
      code: 'TS',
      name: 'Thợ Săn',
      icon: '🏹',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/hunter.webp',
      themeColor: '#f59e0b',
      desc: 'Hễ chết là được bắn 1 người chết theo, dù chết vì lý do gì.',
      nightWake: 'Ngủ suốt đêm. Chỉ ra tay khi vừa chết.',
      howToPlay: 'Bị cắn, bị đâm, trúng độc, bị treo cổ hay chết theo người yêu thì bạn đều được bắn. Điện thoại hiện bảng chọn người, hãy hô bắn rồi bấm tên người đó, hoặc bỏ qua.',
      winRule: WIN_VILLAGE,
      tip: 'Nếu đã hóa Sói thì bạn không còn là Thợ Săn nữa, chết sẽ không được bắn.',
      speechGuide: 'Vai Thợ Săn, thuộc phe Dân Làng. Ban đêm bạn ngủ bình thường. Hễ bạn chết, dù vì bất cứ lý do gì, bạn được bắn một người chết theo. Bạn cũng có thể chọn không bắn ai.',
      weight: 1.0
    },
    cupid: {
      id: 'cupid',
      code: 'TY',
      name: 'Thần Tình Yêu',
      icon: '💘',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/cupid.webp',
      themeColor: '#ec4899',
      desc: 'Đêm 1 ghép đôi 2 người. Một người chết, người kia chết theo. Ai yêu phải Ma Sói thì hóa Ma Sói!',
      nightWake: 'CHỈ dậy ĐÊM 1, trước tất cả các vai khác.',
      howToPlay: 'Chọn 2 người bất kỳ, kể cả chính mình. Sau đó cả làng cùng mở mắt xem thẻ bài: hai người yêu biết tên nhau, ai hóa Sói cũng biết ngay. Từ Đêm 2 bạn ngủ như dân thường.',
      winRule: WIN_VILLAGE,
      tip: 'Bạn biết ai là cặp đôi nhưng KHÔNG biết họ là dân hay đã thành Sói. Hô hào giết cặp đôi có thể diệt được 2 Sói, mà cũng có thể mất oan 2 dân.',
      speechGuide: 'Vai Thần Tình Yêu, thuộc phe Dân Làng. Đêm đầu tiên bạn ghép đôi hai người. Từ đó một người chết thì người kia chết theo. Nếu một trong hai là Ma Sói thì người kia cũng hóa Ma Sói và vào bầy ngay đêm đó. Nếu cả hai không phải Sói thì họ giữ nguyên vai và phe của mình. Không có phe cặp đôi riêng.',
      weight: 1.0
    },
    elder: {
      id: 'elder',
      code: 'GL',
      name: 'Già Làng',
      icon: '🧓',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/elder.webp',
      themeColor: '#d97706',
      desc: 'Có 1 lớp giáp chống Sói: lần đầu bị Sói cắn chỉ vỡ giáp, lần thứ hai mới chết.',
      nightWake: 'Ngủ suốt đêm. Giáp tự đỡ khi bị Sói cắn lần đầu.',
      howToPlay: 'Chơi như dân làng. Đêm nào giáp vỡ, sáng hôm sau thẻ bài báo riêng cho bạn biết.',
      winRule: WIN_VILLAGE,
      tip: 'Giáp chỉ chống Sói. Sát Nhân đâm, trúng độc, bị bắn, bị treo cổ hoặc chết theo người yêu thì bạn chết ngay.',
      speechGuide: 'Vai Già Làng, thuộc phe Dân Làng. Lần đầu bị Sói cắn bạn chỉ vỡ giáp và vẫn sống, lần thứ hai mới chết. Sáng hôm sau thẻ bài sẽ báo riêng cho bạn biết giáp đã vỡ. Giáp không chống được Sát Nhân, bình độc, súng Thợ Săn hay treo cổ.',
      weight: 1.0
    },
    jester: {
      id: 'jester',
      code: 'NG',
      name: 'Thằng Ngố',
      icon: '🃏',
      team: 'neutral',
      teamName: 'Chơi một mình',
      bgImage: 'assets/roles/jester.webp',
      themeColor: '#f43f5e',
      desc: 'Chơi một mình. Chỉ có một cách thắng: để cả làng TREO CỔ bạn.',
      nightWake: 'Ngủ suốt đêm.',
      howToPlay: 'Diễn sao cho vừa đủ đáng nghi để cả làng bỏ phiếu treo cổ bạn. Lộ liễu quá thì không ai treo nữa.',
      winRule: 'Thắng ngay lập tức, một mình, khi bị cả làng treo cổ. Chết kiểu khác là thua.',
      tip: 'Tiên Tri soi bạn thấy "Không phải Sói". Nếu bạn yêu phải Sói thì bạn hóa Sói và thắng thua theo bầy Sói, không còn là Thằng Ngố.',
      speechGuide: 'Vai Thằng Ngố, chơi một mình. Bạn chỉ thắng khi bị cả làng bỏ phiếu treo cổ, lúc đó ván kết thúc ngay và chỉ mình bạn thắng. Chết kiểu khác là bạn thua.',
      weight: 1.0
    },
    serial_killer: {
      id: 'serial_killer',
      code: 'SN',
      name: 'Sát Nhân',
      icon: '🗡️',
      team: 'neutral',
      teamName: 'Chơi một mình',
      bgImage: 'assets/roles/serial_killer.webp',
      themeColor: '#e11d48',
      desc: 'Chơi một mình. Mỗi đêm đâm 1 người. Sói cắn không chết. Thắng khi chỉ còn bạn với nhiều nhất 1 người nữa.',
      nightWake: 'Dậy MỖI ĐÊM một mình, ngay sau bầy Sói.',
      howToPlay: 'Mỗi đêm chọn 1 nạn nhân. Nhát dao bị Bảo Vệ chặn và Phù Thủy cứu được. Ban ngày giữ mình đừng để bị treo cổ, vì đó là mối nguy lớn nhất của bạn.',
      winRule: 'Thắng một mình khi còn sống mà chỉ còn nhiều nhất 1 người khác, dù người đó là ai.',
      tip: 'Còn Sát Nhân thì cả Dân lẫn Sói đều chưa thể thắng, nên cả hai phe đều muốn tìm ra bạn. Sói cắn trúng bạn thì không ai chết.',
      speechGuide: 'Vai Sát Nhân, chơi một mình. Mỗi đêm bạn đâm một người. Ma Sói cắn bạn không chết, nhưng bạn vẫn có thể bị đầu độc, bị bắn hoặc bị treo cổ. Bạn thắng khi còn sống mà chỉ còn nhiều nhất một người khác.',
      weight: 1.0
    },
    villager: {
      id: 'villager',
      code: 'DL',
      name: 'Dân Làng',
      icon: '🧑‍🌾',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/villager.webp',
      themeColor: '#eab308',
      desc: 'Không có chức năng ban đêm. Vũ khí của bạn là lời nói và lá phiếu ban ngày.',
      nightWake: 'Ngủ suốt đêm.',
      howToPlay: 'Để ý ai bênh ai, ai đổi phiếu phút cuối, ai im lặng. Hỏi thẳng và bỏ phiếu theo lập luận của mình.',
      winRule: WIN_VILLAGE,
      tip: 'Bạn có thể giả vờ có chức năng để dụ Sói cắn mình, giữ mạng cho Tiên Tri và Phù Thủy thật.',
      speechGuide: 'Vai Dân Làng, thuộc phe Dân Làng. Bạn ngủ suốt đêm và không có chức năng đặc biệt. Sức mạnh của bạn nằm ở ban ngày: lắng nghe, đặt câu hỏi và bỏ phiếu treo cổ đúng Ma Sói.',
      weight: 1.0
    },
    spellcaster: {
      id: 'spellcaster',
      code: 'PC',
      name: 'Pháp Sư Câm',
      icon: '🤐',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/spellcaster.webp',
      themeColor: '#6366f1',
      weight: 1.0,
      isNewV4: true,
      desc: 'Mỗi đêm khóa miệng 1 người: suốt ngày hôm sau người đó không được nói hay ra dấu.',
      nightWake: 'Dậy MỖI ĐÊM, sau cùng.',
      howToPlay: 'Chọn 1 người để khóa miệng ngày mai, hoặc bỏ qua. Không được khóa cùng một người hai đêm liên tiếp. Người bị khóa vẫn được bỏ phiếu bình thường.',
      winRule: WIN_VILLAGE,
      tip: 'Cẩn thận kẻo khóa trúng Tiên Tri. Nếu người bạn chọn chết ngay trong đêm thì hôm sau không ai bị khóa.',
      speechGuide: 'Vai Pháp Sư Câm, thuộc phe Dân Làng. Mỗi đêm bạn chọn một người để khóa miệng. Suốt ngày hôm sau người đó không được nói hay ra dấu, nhưng vẫn được bỏ phiếu. Bạn không được khóa cùng một người hai đêm liên tiếp.'
    },
    detective: {
      id: 'detective',
      code: 'TD',
      name: 'Thám Tử',
      icon: '🕵️‍♂️',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/detective.webp',
      themeColor: '#0ea5e9',
      weight: 1.0,
      isNewV4: true,
      desc: 'Mỗi đêm chọn 2 người khác để biết họ CÙNG PHE hay KHÁC PHE.',
      nightWake: 'Dậy MỖI ĐÊM, sau Tiên Tri.',
      howToPlay: 'Chọn 2 người (trừ chính bạn). Kết quả được ghi vào Sổ tay trong thẻ bài. Ghép kết quả nhiều đêm để khoanh vùng.',
      winRule: WIN_VILLAGE,
      tip: 'Có 4 phe: Dân, Sói, Sát Nhân và Thằng Ngố. "Khác phe" không có nghĩa là chắc chắn có Sói.',
      speechGuide: 'Vai Thám Tử, thuộc phe Dân Làng. Mỗi đêm bạn chọn hai người khác để biết họ cùng phe hay khác phe. Sát Nhân và Thằng Ngố mỗi người là một phe riêng, nên khác phe chưa chắc là có Sói.'
    },
    cursed_villager: {
      id: 'cursed_villager',
      code: 'BS',
      name: 'Bán Sói',
      icon: '🌘',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/cursed_villager.webp',
      themeColor: '#f97316',
      weight: 1.0,
      isNewV4: true,
      desc: 'Đang là dân. Nhưng nếu bị Sói cắn, bạn không chết mà hóa thành Ma Sói!',
      nightWake: 'Ngủ suốt đêm khi còn là dân. Đã hóa Sói thì đêm sau dậy cùng bầy.',
      howToPlay: 'Chơi hết mình cho Phe Dân. Nếu đêm nào Sói cắn trúng bạn, sáng ra thẻ bài báo riêng rằng bạn đã hóa Sói. Từ lúc đó bạn đổi phe.',
      winRule: 'Chưa hóa Sói: thắng cùng Phe Dân. Đã hóa Sói: thắng cùng bầy Sói.',
      tip: 'Bạn chỉ hóa Sói khi bị Sói cắn hoặc khi yêu phải Sói. Sát Nhân đâm, trúng độc, bị bắn hay bị treo cổ thì bạn chết như người thường.',
      speechGuide: 'Vai Bán Sói. Ban đầu bạn thuộc phe Dân Làng. Nếu bị Ma Sói cắn, bạn không chết mà hóa thành Ma Sói. Sáng hôm sau thẻ bài sẽ báo riêng cho bạn, và từ đêm kế tiếp bạn thức dậy cùng bầy Sói.'
    },
    avenger: {
      id: 'avenger',
      code: 'KB',
      name: 'Kẻ Báo Thù',
      icon: '⚔️',
      team: 'villager',
      teamName: 'Phe Dân Làng',
      bgImage: 'assets/roles/avenger.webp',
      themeColor: '#b91c1c',
      weight: 1.0,
      isNewV4: true,
      desc: 'Nếu bị cả làng TREO CỔ, bạn kéo theo 1 người chết chung.',
      nightWake: 'Ngủ suốt đêm.',
      howToPlay: 'Bị treo cổ thì điện thoại hiện bảng để bạn chọn 1 người kéo theo, hoặc bỏ qua. Chết kiểu khác thì không kéo theo được ai.',
      winRule: WIN_VILLAGE,
      tip: 'Khác Thợ Săn ở chỗ: Thợ Săn chết kiểu gì cũng được bắn, còn bạn CHỈ trả thù khi bị treo cổ.',
      speechGuide: 'Vai Kẻ Báo Thù, thuộc phe Dân Làng. Nếu bạn bị cả làng bỏ phiếu treo cổ, bạn được kéo theo một người chết chung. Chết kiểu khác thì bạn không kéo theo được ai.'
    }
  };

  const ROLE_FAQ_TOPICS = [
    {
      id: 'lovers_wolf',
      icon: '💘',
      title: 'Được se duyên thì chuyện gì xảy ra?',
      answer: 'Chỉ có 2 luật. (1) Một người chết, người kia chết theo. (2) Ai yêu phải Ma Sói thì hóa Ma Sói: bỏ vai cũ, vào bầy ngay đêm đó, thắng thua theo Sói. Nếu cả hai không phải Sói thì ai giữ vai nấy, phe nấy. KHÔNG có phe Cặp Đôi riêng.',
      speechText: 'Luật Tình Nhân chỉ có hai điều. Một, một người chết thì người kia chết theo. Hai, ai yêu phải Ma Sói thì hóa Ma Sói, vào bầy ngay đêm đó và thắng thua theo Sói. Nếu cả hai không phải Sói thì ai giữ vai nấy. Không có phe cặp đôi riêng.'
    },
    {
      id: 'become_wolf',
      icon: '🌘',
      title: 'Có mấy cách hóa Sói? Làm sao biết mình đã hóa Sói?',
      answer: 'Ba cách: yêu phải Sói, bị Sói Đầu Đàn nguyền, hoặc là Bán Sói bị Sói cắn. Bot sẽ mời CẢ LÀNG cùng giữ thẻ bài để kiểm tra (Đêm 1 sau khi se duyên, và mỗi sáng nếu ván có vai gây biến đổi). Ai hóa Sói thì thẻ báo rõ lý do và tên đồng bọn. Vì ai cũng phải xem nên không ai bị lộ.',
      speechText: 'Có ba cách hóa Sói. Yêu phải Ma Sói, bị Sói Đầu Đàn nguyền, hoặc là Bán Sói bị Sói cắn. Khi có thể có người hóa Sói, Bot mời cả làng cùng giữ thẻ bài để kiểm tra. Thẻ sẽ báo rõ bạn có hóa Sói không và đồng bọn là ai. Vì ai cũng phải xem nên không ai bị lộ.'
    },
    {
      id: 'night_block',
      icon: '🛡️',
      title: 'Đêm có người bị cắn mà sáng ra không ai chết?',
      answer: 'Có thể do: Bảo Vệ che trúng, Phù Thủy cứu, Già Làng vỡ giáp, Bán Sói hóa Sói, Sói Đầu Đàn nguyền, hoặc Sói cắn nhầm Sát Nhân. Bot không nói lý do, đó là manh mối để cả làng suy luận.',
      speechText: 'Đêm có người bị cắn mà sáng ra không ai chết thì có nhiều lý do. Bảo Vệ che trúng, Phù Thủy cứu, Già Làng vỡ giáp, Bán Sói hóa Sói, Sói Đầu Đàn nguyền, hoặc Sói cắn nhầm Sát Nhân. Bot sẽ không nói lý do để cả làng tự suy luận.'
    },
    {
      id: 'avenger_hunter',
      icon: '⚔️',
      title: 'Kẻ Báo Thù khác gì Thợ Săn?',
      answer: 'Thợ Săn chết kiểu gì cũng được bắn 1 người. Kẻ Báo Thù CHỈ kéo theo được 1 người khi bị cả làng treo cổ.',
      speechText: 'Thợ Săn chết kiểu gì cũng được bắn một người. Còn Kẻ Báo Thù chỉ kéo theo được một người khi bị cả làng treo cổ.'
    },
    {
      id: 'spellcaster_mute',
      icon: '🤐',
      title: 'Bị Pháp Sư Câm khóa miệng có được bỏ phiếu không?',
      answer: 'CÓ. Người bị khóa miệng chỉ không được nói và ra dấu suốt ngày hôm đó, vẫn bỏ phiếu trên điện thoại như bình thường. Lỡ chết trong ngày thì hết bị khóa: được hô bắn, được nói lời trăng trối.',
      speechText: 'Có. Người bị khóa miệng chỉ không được nói và ra dấu suốt ngày hôm đó, vẫn bỏ phiếu trên điện thoại như bình thường. Nếu chết trong ngày thì hết bị khóa miệng, được hô bắn và được nói lời trăng trối.'
    },
    {
      id: 'solo_roles',
      icon: '🎭',
      title: 'Sát Nhân và Thằng Ngố thắng thế nào?',
      answer: 'Mỗi người là một phe riêng. Thằng Ngố thắng ngay khi bị treo cổ. Sát Nhân thắng khi còn sống mà chỉ còn nhiều nhất 1 người khác. Còn Sát Nhân thì Dân và Sói đều chưa thắng được.',
      speechText: 'Sát Nhân và Thằng Ngố mỗi người là một phe riêng. Thằng Ngố thắng ngay khi bị treo cổ. Sát Nhân thắng khi còn sống mà chỉ còn nhiều nhất một người khác. Khi Sát Nhân còn sống thì Dân và Sói đều chưa thắng được.'
    },
    {
      id: 'sheriff_lastwords',
      icon: '👑',
      title: 'Trưởng Làng & Lời Trăng Trối hoạt động ra sao?',
      answer: 'Đây là tùy chọn trong Cài đặt ván. Trưởng Làng được bầu ở Ngày 1, phiếu treo cổ tính 1,5 và khi chết được trao lại huy hiệu. Lời Trăng Trối cho người vừa chết vài chục giây nói lời cuối.',
      speechText: 'Đây là tùy chọn trong cài đặt ván. Trưởng Làng được bầu ở ngày đầu tiên, phiếu treo cổ tính một phẩy năm và khi chết được trao lại huy hiệu. Lời trăng trối cho người vừa chết vài chục giây để nói lời cuối.'
    }
  ];

  const CLASSIC_ROLE_ORDER = [
    'werewolf',
    'alpha_wolf',
    'seer',
    'guard',
    'witch',
    'hunter',
    'cupid',
    'elder',
    'jester',
    'serial_killer',
    'villager'
  ];

  const ROLE_ORDER = [
    'werewolf',
    'alpha_wolf',
    'seer',
    'guard',
    'witch',
    'hunter',
    'cupid',
    'elder',
    'spellcaster',
    'detective',
    'cursed_villager',
    'avenger',
    'jester',
    'serial_killer',
    'villager'
  ];

  // ---------- Bộ bài theo số người, viết bằng ký hiệu vai ----------
  // Đã đo bằng scripts/ww-balance.js với nhiều kiểu người chơi: không bộ nào để một phe luôn áp đảo.
  // Ván 5–6 người chỉ có 1 Sói nên treo trúng ngay ngày đầu là xong, đó là đặc điểm của ván nhỏ.
  const CODE_TO_ROLE = {};
  Object.values(WEREWOLF_ROLES).forEach((r) => {
    CODE_TO_ROLE[r.code] = r.id;
  });

  const ROLE_SETS = {
    auto: {
      5: 'S TT BV 2DL',
      6: 'S TT BV BS 2DL',
      7: '2S TT BV PT TS DL',
      8: '2S TT BV PT TS TY DL',
      9: '2S TT BV PT TS TY GL DL',
      10: 'S SD TT BV PT TS TY GL NG DL',
      11: 'S SD TT BV PT TS TY GL SN 2DL',
      12: 'S SD TT BV PT TS TY GL PC SN 2DL',
      13: 'S SD BS TT BV PT TS TY GL SN 3DL',
      14: '2S SD TT TD BV PT TS TY GL PC SN 2DL',
      15: '2S SD TT TD BV PT TS TY GL PC SN 3DL',
      16: '2S SD TT TD BV PT TS TY GL PC SN 4DL'
    },
    classic: {
      5: 'S TT BV 2DL',
      6: 'S TT BV BS 2DL',
      7: '2S TT BV PT 2DL',
      8: '2S TT BV PT TS 2DL',
      9: '2S TT BV PT TS 3DL',
      10: '3S TT BV PT TS GL 2DL',
      11: '3S TT BV PT TS GL 3DL',
      12: '3S TT BV PT TS GL 4DL',
      13: '3S TT BV PT TS GL 5DL',
      14: '3S TT BV PT TS GL 6DL',
      15: '4S TT BV PT TS GL 6DL',
      16: '4S TT BV PT TS GL 7DL'
    },
    love_drama: {
      7: 'S TT BV TY BS NG DL',
      8: '2S TT BV PT TY NG DL',
      9: '2S TT BV PT TY KB NG DL',
      10: 'S SD TT BV PT TS TY KB NG DL',
      11: 'S SD TT BV PT TS TY BS KB NG DL',
      12: 'S SD TT BV PT TS TY BS KB NG 2DL',
      13: 'S SD TT BV PT TS TY BS KB PC NG 2DL',
      14: '2S SD TT BV PT TS TY GL BS KB NG 2DL',
      15: '2S SD TT BV PT TS TY GL BS KB PC NG 2DL',
      16: '2S SD TT BV PT TS TY GL BS KB PC NG 3DL'
    },
    blitz: {
      5: 'S TT KB 2DL',
      6: 'S TT BS KB 2DL',
      7: '2S TT PT TS KB DL',
      8: '2S TT PT TS KB PC DL',
      9: '2S TT PT TS KB PC 2DL',
      10: '2S TT BV PT TS KB PC SN DL',
      11: '2S BS TT BV PT TS KB PC SN DL',
      12: 'S SD TT BV PT TS KB PC SN 3DL',
      13: 'S SD BS TT BV PT TS KB PC SN 3DL',
      14: '2S SD TT BV PT TS KB PC TD SN 3DL',
      15: '2S SD TT BV PT TS KB PC TD SN 4DL',
      16: '2S SD TT BV PT TS KB PC TD GL SN 4DL'
    },
    mind_games: {
      8: '2S TT TD PC PT KB DL',
      9: '2S TT TD PC PT BV KB DL',
      10: '2S TT TD PC PT BV KB SN DL',
      11: 'S SD TT TD PC PT BV KB SN 2DL',
      12: 'S SD TT TD PC PT BV TS KB SN 2DL',
      13: 'S SD TT TD PC PT BV BS KB TS GL SN DL',
      14: 'S SD TT TD PC PT BV BS KB TS TY GL SN DL',
      15: '2S SD TT TD PC PT BV BS KB TS TY GL SN DL',
      16: '2S SD TT TD PC PT BV BS KB TS TY GL SN 2DL'
    }
  };

  const ROLE_PRESETS = [
    {
      id: 'classic',
      name: 'Cơ bản',
      icon: '🌙',
      badge: 'Dễ chơi',
      minPlayers: 5,
      desc: 'Chỉ có Sói và Dân, toàn vai dễ hiểu. Hợp cho người mới.'
    },
    {
      id: 'love_drama',
      name: 'Drama Tình Ái',
      icon: '💘',
      badge: 'Lật kèo',
      minPlayers: 7,
      desc: 'Se duyên trúng Sói là hóa Sói. Thêm Thằng Ngố và Kẻ Báo Thù phá bĩnh.'
    },
    {
      id: 'blitz',
      name: 'Tốc chiến',
      icon: '⚡',
      badge: 'Nhanh gọn',
      minPlayers: 5,
      desc: 'Nhiều vai chết kéo theo người khác: Thợ Săn, Kẻ Báo Thù, Sát Nhân.'
    },
    {
      id: 'mind_games',
      name: 'Hack não',
      icon: '🧠',
      badge: 'Cao thủ',
      minPlayers: 8,
      desc: 'Nhiều vai điều tra: Tiên Tri, Thám Tử, Pháp Sư Câm. Có thêm Sát Nhân.'
    }
  ];

  function emptyRoleCounts() {
    const out = {};
    ROLE_ORDER.forEach((id) => {
      out[id] = 0;
    });
    return out;
  }

  // 'S TT BV 2DL' → { werewolf: 1, seer: 1, guard: 1, villager: 2, ... }
  function parseRoleSet(text) {
    const out = emptyRoleCounts();
    String(text || '')
      .trim()
      .split(/\s+/)
      .forEach((token) => {
        const m = token.match(/^(\d*)([A-Z]+)$/);
        if (m && CODE_TO_ROLE[m[2]]) out[CODE_TO_ROLE[m[2]]] += Number(m[1] || 1);
      });
    return out;
  }

  function rolesFromSet(setId, count) {
    const n = Math.max(5, Math.floor(Number(count) || 5));
    const table = ROLE_SETS[setId] || ROLE_SETS.auto;
    if (table[n]) return parseRoleSet(table[n]);
    const biggest = Math.max(...Object.keys(table).map(Number));
    if (n < biggest) return parseRoleSet(ROLE_SETS.auto[n]); // đông tối thiểu của bộ này chưa đủ
    // Đông hơn bảng: cứ thêm 4 người thì thêm 1 Sói, còn lại là Dân Làng
    const base = parseRoleSet(table[biggest]);
    const extra = n - biggest;
    const extraWolves = Math.floor(extra / 4);
    base.werewolf += extraWolves;
    base.villager += extra - extraWolves;
    return base;
  }

  function getRecommendedWerewolfRoles(count) {
    return rolesFromSet('auto', count);
  }

  function getPresetWerewolfRoles(presetId, count) {
    return rolesFromSet(ROLE_PRESETS.some((p) => p.id === presetId) ? presetId : 'classic', count);
  }

  // Gắn trực tiếp vào GameData
  Object.assign(window.GameData, {
    PLAYER_AVATARS,
    getAvatarById,
    getRandomAvatarId,
    WEREWOLF_ROLES,
    ROLE_FAQ_TOPICS,
    ROLE_ORDER,
    CLASSIC_ROLE_ORDER,
    ROLE_PRESETS,
    ROLE_SETS,
    parseRoleSet,
    getRecommendedWerewolfRoles,
    getPresetWerewolfRoles
  });
})();
