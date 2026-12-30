// js/ww-rules.js — BỘ LUẬT MA SÓI v5.0 (thuần logic: không giao diện, không âm thanh, không mạng)
// Đây là nơi DUY NHẤT quyết định ai chết, ai hóa Sói, phe nào thắng. Bản dễ đọc: docs/LUAT-MA-SOI.md
//
// Ký hiệu vai:  S  Ma Sói        SD Sói Đầu Đàn   DL Dân Làng     TT Tiên Tri    TD Thám Tử
//               BV Bảo Vệ        PT Phù Thủy      TS Thợ Săn      TY Thần Tình Yêu
//               GL Già Làng      PC Pháp Sư Câm   BS Bán Sói      KB Kẻ Báo Thù
//               NG Thằng Ngố     SN Sát Nhân
// Ký hiệu phe:  [S] bầy Sói   [D] dân làng   [SN] một mình Sát Nhân   [NG] một mình Thằng Ngố
// Phép biến đổi: X→S nghĩa là X bỏ hẳn vai cũ, thành Ma Sói thường, thuộc phe [S].
(typeof window !== 'undefined' ? window : globalThis).WWRules = (() => {
  'use strict';

  const CODE = {
    werewolf: 'S',
    alpha_wolf: 'SD',
    villager: 'DL',
    seer: 'TT',
    detective: 'TD',
    guard: 'BV',
    witch: 'PT',
    hunter: 'TS',
    cupid: 'TY',
    elder: 'GL',
    spellcaster: 'PC',
    cursed_villager: 'BS',
    avenger: 'KB',
    jester: 'NG',
    serial_killer: 'SN'
  };

  const ELDER_LIVES = 2;

  function isWolfRole(roleId) {
    return roleId === 'werewolf' || roleId === 'alpha_wolf';
  }

  // L1. Mỗi vai thuộc đúng một phe. SN và NG chơi một mình, không chung "phe thứ 3".
  function sideOf(roleId) {
    if (isWolfRole(roleId)) return 'werewolf';
    if (roleId === 'serial_killer') return 'serial_killer';
    if (roleId === 'jester') return 'jester';
    return 'villager';
  }

  // L2. Thứ tự đêm: kết duyên → cả làng xem thẻ → che chở → tấn công → cứu/độc → điều tra → khóa miệng.
  // Phù Thủy đứng SAU mọi đòn tấn công thì mới biết ai thật sự sắp chết.
  function nightOrder(rolesConfig, nightNumber) {
    const cfg = rolesConfig || {};
    const has = (id) => (Number(cfg[id]) || 0) > 0;
    const n = Number(nightNumber) || 1;
    const order = [];
    if (n === 1 && has('cupid')) order.push('cupid', 'card_check');
    if (has('guard')) order.push('guard');
    order.push('werewolf');
    if (has('serial_killer')) order.push('serial_killer');
    if (has('witch')) order.push('witch');
    if (has('seer')) order.push('seer');
    if (has('detective')) order.push('detective');
    if (has('spellcaster')) order.push('spellcaster');
    return order;
  }

  // Ván có vai nào làm thân phận đổi ngầm qua đêm không (SD nguyền, BS hóa Sói, GL vỡ giáp)?
  // Có thì sáng nào CẢ LÀNG cũng xem thẻ, nên không ai lộ vì cúi xuống điện thoại.
  function needsDawnCheck(rolesConfig) {
    const cfg = rolesConfig || {};
    return ['alpha_wolf', 'cursed_villager', 'elder'].some((id) => (Number(cfg[id]) || 0) > 0);
  }

  function indexPlayers(players) {
    const map = new Map();
    (players || []).forEach((p) => {
      if (p && p.id) map.set(p.id, p);
    });
    return map;
  }

  function partnerOf(lovers, id) {
    if (!Array.isArray(lovers) || lovers.length !== 2 || !lovers.includes(id)) return null;
    return lovers[0] === id ? lovers[1] : lovers[0];
  }

  // L3. Tình Nhân: một người là Sói thì người kia →S (áp dụng cả lúc se duyên lẫn khi bị hóa Sói về sau).
  function loveConversions(players, lovers) {
    if (!Array.isArray(lovers) || lovers.length !== 2) return [];
    const map = indexPlayers(players);
    const a = map.get(lovers[0]);
    const b = map.get(lovers[1]);
    if (!a || !b || !a.alive || !b.alive) return [];
    const wolfA = isWolfRole(a.roleId);
    const wolfB = isWolfRole(b.roleId);
    if (wolfA === wolfB) return [];
    const turned = wolfA ? b : a;
    return [{ id: turned.id, reason: 'love', by: wolfA ? a.id : b.id }];
  }

  // L4 + L5. Hậu quả của vết cắn và nhát dao TRƯỚC khi Phù Thủy can thiệp.
  // dying   = những người thật sự sắp chết (đây là danh sách Phù Thủy nhìn thấy)
  // convert = những người sẽ hóa Sói nếu qua được đêm
  function previewAttacks(ctx) {
    const { players, elderLives = {}, curseAvailable = false, actions = {} } = ctx || {};
    const map = indexPlayers(players);
    const dying = [];
    const convert = [];
    const armorBroken = [];
    const blocked = [];
    const addDying = (id, cause) => {
      if (!dying.some((d) => d.id === id)) dying.push({ id, cause });
    };

    const bitten = actions.wolfTarget ? map.get(actions.wolfTarget) : null;
    if (bitten && bitten.alive && !isWolfRole(bitten.roleId)) {
      if (bitten.id === actions.guardTarget) {
        blocked.push({ id: bitten.id, attack: 'wolf', by: 'guard' });
      } else if (bitten.roleId === 'serial_killer') {
        blocked.push({ id: bitten.id, attack: 'wolf', by: 'serial_killer' });
      } else if (bitten.roleId === 'elder' && (Number(elderLives[bitten.id]) || 0) > 1) {
        armorBroken.push(bitten.id);
      } else if (bitten.roleId === 'cursed_villager') {
        convert.push({ id: bitten.id, reason: 'cursed' });
      } else if (actions.curse && curseAvailable) {
        convert.push({ id: bitten.id, reason: 'alpha' });
      } else {
        addDying(bitten.id, 'wolf');
      }
    }

    const stabbed = actions.killerTarget ? map.get(actions.killerTarget) : null;
    if (stabbed && stabbed.alive) {
      if (stabbed.id === actions.guardTarget) {
        blocked.push({ id: stabbed.id, attack: 'serial_killer', by: 'guard' });
      } else {
        addDying(stabbed.id, 'serial_killer');
      }
    }

    return { dying, convert, armorBroken, blocked };
  }

  // L6. Một người yêu chết thì người kia chết theo.
  function chainDeaths(players, lovers, deadIds) {
    const dead = new Set(deadIds || []);
    if (!Array.isArray(lovers) || lovers.length !== 2) return [];
    const map = indexPlayers(players);
    const out = [];
    lovers.forEach((id) => {
      const partnerId = partnerOf(lovers, id);
      const partner = map.get(partnerId);
      if (dead.has(id) && partner && partner.alive && !dead.has(partnerId)) {
        out.push({ id: partnerId, cause: 'lover', diedFor: id });
        dead.add(partnerId);
      }
    });
    return out;
  }

  // L7. Bình minh: cứu → chết → chết theo → hóa Sói (chỉ người còn sống) → người yêu hóa theo.
  function resolveNight(ctx) {
    const { players, lovers = [], actions = {} } = ctx || {};
    const map = indexPlayers(players);
    const preview = previewAttacks(ctx);

    const savedId =
      actions.witchSaveTarget && preview.dying.some((d) => d.id === actions.witchSaveTarget)
        ? actions.witchSaveTarget
        : null;
    const deaths = preview.dying.filter((d) => d.id !== savedId).map((d) => ({ ...d }));

    const poisoned = actions.witchPoisonTarget ? map.get(actions.witchPoisonTarget) : null;
    if (poisoned && poisoned.alive && !deaths.some((d) => d.id === poisoned.id)) {
      deaths.push({ id: poisoned.id, cause: 'poison' });
    }

    chainDeaths(players, lovers, deaths.map((d) => d.id)).forEach((d) => deaths.push(d));

    const deadIds = new Set(deaths.map((d) => d.id));
    const conversions = preview.convert.filter((c) => !deadIds.has(c.id));
    const curseSpent = conversions.some((c) => c.reason === 'alpha');

    // Mô phỏng thân phận sau đêm để xét luật Tình Nhân
    const turnedIds = new Set(conversions.map((c) => c.id));
    const after = (players || []).map((p) => ({
      id: p.id,
      alive: p.alive && !deadIds.has(p.id),
      roleId: turnedIds.has(p.id) ? 'werewolf' : p.roleId
    }));
    loveConversions(after, lovers).forEach((c) => conversions.push(c));

    return {
      deaths,
      conversions,
      savedId,
      curseSpent,
      armorBroken: preview.armorBroken.filter((id) => !deadIds.has(id)),
      blocked: preview.blocked
    };
  }

  // L8. Điều kiện thắng — xét theo đúng thứ tự này, lúc nào cũng chỉ có một kết quả.
  // (Thằng Ngố thắng ngay tại giàn treo cổ, xét riêng trong isJesterWin.)
  function checkWin(players) {
    const alive = (players || []).filter((p) => p && p.alive);
    if (alive.length === 0) return 'draw';
    const wolves = alive.filter((p) => isWolfRole(p.roleId)).length;
    const killers = alive.filter((p) => p.roleId === 'serial_killer').length;
    const others = alive.length - killers;
    if (killers > 0) return others <= 1 ? 'serial_killer' : null;
    if (wolves === 0) return 'villager';
    if (wolves >= alive.length - wolves) return 'werewolf';
    return null;
  }

  function isJesterWin(target) {
    return Boolean(target && target.roleId === 'jester');
  }

  // Thắng thua tính theo phe LÚC KẾT THÚC: ai đã hóa Sói thì thắng cùng Sói.
  function didWin(winner, roleId) {
    return Boolean(winner) && winner !== 'draw' && sideOf(roleId) === winner;
  }

  // Kiểm tra bộ bài trước khi chia: trả về '' nếu chơi được, ngược lại là lý do.
  function validateSetup(rolesConfig, playerCount) {
    const cfg = rolesConfig || {};
    const num = (id) => Number(cfg[id]) || 0;
    const total = Object.keys(cfg).reduce((sum, id) => sum + num(id), 0);
    const wolves = num('werewolf') + num('alpha_wolf');
    const villagers = Object.keys(cfg).reduce((sum, id) => (sideOf(id) === 'villager' ? sum + num(id) : sum), 0);
    if (playerCount < 5) return 'Cần tối thiểu 5 người chơi.';
    if (total !== playerCount) return `Tổng vai trò (${total}) chưa khớp số người chơi (${playerCount}).`;
    if (wolves < 1) return 'Cần ít nhất 1 Ma Sói.';
    if (villagers <= wolves) return 'Phe Dân phải đông hơn phe Sói.';
    return '';
  }

  // Cảnh báo mềm: trường hợp xấu nhất (se trúng Sói + Đêm 1 có người chết) thì Sói thắng ngay sáng đầu tiên.
  function setupWarning(rolesConfig) {
    const cfg = rolesConfig || {};
    const num = (id) => Number(cfg[id]) || 0;
    if (num('serial_killer') > 0) return '';
    const total = Object.keys(cfg).reduce((sum, id) => sum + num(id), 0);
    const wolves = num('werewolf') + num('alpha_wolf') + (num('cupid') > 0 ? 1 : 0);
    const others = total - wolves - 1;
    return total > 0 && wolves >= others ? 'Bộ này nhiều Sói, có thể kết thúc ngay sáng đầu tiên. Nên bớt Sói hoặc thêm Dân.' : '';
  }

  return {
    CODE,
    ELDER_LIVES,
    isWolfRole,
    sideOf,
    nightOrder,
    needsDawnCheck,
    partnerOf,
    loveConversions,
    previewAttacks,
    chainDeaths,
    resolveNight,
    checkWin,
    isJesterWin,
    didWin,
    validateSetup,
    setupWarning
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = (typeof window !== 'undefined' ? window : globalThis).WWRules;
}
