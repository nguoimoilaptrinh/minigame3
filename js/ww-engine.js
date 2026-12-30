// js/ww-engine.js — Bộ máy điều phối ván Ma Sói v5.4 (nhịp ván, lời dẫn, mạng, khôi phục).
// Luật chơi (ai chết, ai hóa Sói, ai thắng) nằm trong js/ww-rules.js — KHÔNG viết luật ở đây.
(typeof window !== 'undefined' ? window : globalThis).WWEngine = (() => {
  'use strict';

  const _win = typeof window !== 'undefined' ? window : globalThis;

  function gd() {
    return (_win && _win.GameData) || {};
  }

  function rules() {
    return _win.WWRules;
  }

  function rolesMap() {
    return gd().WEREWOLF_ROLES || {};
  }

  function getRecommendedRoles(count) {
    const fn = gd().getRecommendedWerewolfRoles;
    if (typeof fn === 'function') return fn(count);
    const n = Math.max(5, Math.floor(Number(count) || 5));
    return { werewolf: 1, seer: 1, guard: 1, villager: Math.max(2, n - 3) };
  }

  function getRandomAvatar(seedIndex) {
    const fn = gd().getRandomAvatarId;
    if (typeof fn === 'function') return fn(seedIndex);
    return 'boy_smile';
  }

  function netMod() {
    return (_win && (_win.RoomNetwork || _win.Network)) || null;
  }

  function roomId() {
    const rn = netMod();
    return (rn && rn.ROOM_ID) || 'hoiquan';
  }

  const SNAPSHOT_KEY = 'hq_ww_host_snapshot';
  const LAST_GAME_KEY = 'hq_ww_last_game';
  const SETTINGS_KEY = 'hq_ww_settings';
  const SNAPSHOT_VERSION = 5;
  const LOG_CAP = 500;
  const RESUME_PREFIX = 'Bot Quản Trò đã kết nối lại. ';
  const JOIN_THROTTLE_MS = 1500;
  const BEACON_GRACE_MS = 1200;
  const SEAT_HANDOVER_MS = 40000; // máy cũ vắng mặt chừng này thì người cùng tên mới được nhận lại chỗ

  // Mốc thời gian cho các bước chờ
  const DAY_MS = 120000;
  const WOLF_LOCK_MS = 3000;
  const WOLF_LOCK_CURSE_MS = 5000; // bầy có Sói Đầu Đàn còn quyền Nguyền: chờ lâu hơn để kịp bấm
  const WOLF_NUDGE_MS = 40000;
  const WOLF_MAJORITY_MS = 75000;
  const SEER_SAFETY_MS = 12000;
  const DETECTIVE_SAFETY_MS = 12000;
  const REMIND_AT_MS = [35000, 90000];
  const STEP_GIVEUP_MS = 150000; // nhắc 2 lần vẫn im (hết pin, rớt mạng): coi như bỏ lượt, không để cả làng nhắm mắt chờ mãi
  const VOTE_OFFLINE_MS = 45000; // mọi người có mặt đã bỏ phiếu, người mất kết nối được chờ thêm chừng này
  const STEP_OFFLINE_MS = 50000; // máy của người đó đang mất kết nối thì chờ ngắn hơn
  const SHERIFF_WAIT_MS = 90000;
  const VOTE_LOCK_MS = 8000;
  const DAY_WARN_MS = 30000;
  const DAY_RESUME_GRACE_MS = 20000;
  // Cả làng xem thẻ bài: chờ tối đa bao lâu sau khi Bot nói xong rồi tự đi tiếp
  // Chỉ lượt xem thẻ buổi sáng mới tự đi tiếp. Hai lượt kia xem xong là phải nhắm mắt nên chờ Quản Trò bấm.
  const DAWN_CARD_WAIT_MS = 35000;
  const CARD_REMIND_MS = { role: 60000, lovers: 35000, dawn: 22000 };
  const REVEAL_HOLD_MS = 3800; // giữ tên người chết trên màn hình cho cả bàn kịp đọc

  const DEFAULT_SETTINGS = {
    voteTimeLimit: 0,
    tieRule: 'revote',
    autoVoteLock: true,
    nightPace: 'normal',
    sheriffEnabled: false,
    lastWordsEnabled: false,
    lastWordsSeconds: 25,
    revealOnDeath: false,
    storyTheme: 'classic',
    dynamicEvents: false,
    campaignMode: false
  };

  const VOTE_TIME_OPTIONS = [0, 60, 90, 120, 180, 300];
  const TIE_RULES = ['revote', 'none'];
  const STORY_THEMES = ['classic', 'foggy_village', 'drinking_banter', 'mansion_mystery'];

  const NIGHT_PACE_CONFIG = {
    fast: { mul: 0.6, floorMs: 4500, label: 'Nhanh' },
    normal: { mul: 1, floorMs: 7500, label: 'Vừa' },
    slow: { mul: 1.5, floorMs: 11000, label: 'Chậm' }
  };

  const FAKE_ACT_RANGE = {
    cupid: [5500, 10000],
    guard: [5000, 10500],
    werewolf: [8000, 15000],
    seer: [5500, 11000],
    detective: [6000, 11500],
    witch: [7000, 13500],
    spellcaster: [5000, 9500],
    serial_killer: [5500, 10500]
  };

  const NIGHT_STEP_META = {
    cupid: { key: 'cupid', name: 'Thần Tình Yêu', icon: '💘', label: '💘 Thần Tình Yêu ghép đôi 2 người' },
    card_check: { key: 'card_check', name: 'Cả làng', icon: '👁️', label: '👁️ CẢ LÀNG mở mắt xem thẻ bài của mình' },
    guard: { key: 'guard', name: 'Bảo Vệ', icon: '🛡️', label: '🛡️ Bảo Vệ che chở 1 người' },
    werewolf: { key: 'werewolf', name: 'Bầy Sói', icon: '🐺', label: '🐺 Bầy Sói chọn con mồi' },
    serial_killer: { key: 'serial_killer', name: 'Sát Nhân', icon: '🗡️', label: '🗡️ Sát Nhân chọn mục tiêu' },
    witch: { key: 'witch', name: 'Phù Thủy', icon: '🧪', label: '🧪 Phù Thủy dùng bình thuốc' },
    seer: { key: 'seer', name: 'Tiên Tri', icon: '🔮', label: '🔮 Tiên Tri soi 1 người' },
    detective: { key: 'detective', name: 'Thám Tử', icon: '🕵️‍♂️', label: '🕵️‍♂️ Thám Tử đối chiếu 2 người' },
    spellcaster: { key: 'spellcaster', name: 'Pháp Sư Câm', icon: '🤐', label: '🤐 Pháp Sư Câm khóa miệng 1 người' }
  };

  const STEP_CALL_NAME = {
    cupid: 'Thần Tình Yêu',
    guard: 'Bảo Vệ',
    werewolf: 'Bầy Sói',
    seer: 'Tiên Tri',
    detective: 'Thám Tử',
    witch: 'Phù Thủy',
    spellcaster: 'Pháp Sư Câm',
    serial_killer: 'Sát Nhân',
    hunter: 'Thợ Săn',
    avenger: 'Kẻ Báo Thù'
  };

  const WIN_TITLE = {
    villager: '🏆 PHE DÂN LÀNG CHIẾN THẮNG!',
    werewolf: '🐺 PHE MA SÓI CHIẾN THẮNG!',
    jester: '🃏 THẰNG NGỐ CHIẾN THẮNG!',
    serial_killer: '🗡️ SÁT NHÂN CHIẾN THẮNG!',
    draw: '🤝 VÁN HÒA — KHÔNG AI THẮNG!',
    lovers: '💘 CẶP ĐÔI CHIẾN THẮNG!' // chỉ còn dùng khi xem lại ván cũ trước v5.0
  };

  const WIN_SUB = {
    villager: 'Không còn Ma Sói và Sát Nhân nào sống sót.',
    werewolf: 'Số Sói đã bằng hoặc nhiều hơn số người còn lại.',
    jester: 'Cả làng đã bị lừa treo cổ Thằng Ngố.',
    serial_killer: 'Chỉ còn Sát Nhân với nhiều nhất một người nữa.',
    draw: 'Không còn một ai sống sót.'
  };

  const CONVERT_NOTE = {
    love: 'yêu phải Ma Sói',
    alpha: 'bị Sói Đầu Đàn nguyền',
    cursed: 'là Bán Sói bị Sói cắn'
  };

  const CAUSE_NOTE = {
    wolf: 'bị Sói cắn',
    poison: 'bị đầu độc',
    serial_killer: 'bị Sát Nhân ám sát',
    lynch: 'bị treo cổ',
    hunter: 'bị Thợ Săn bắn',
    avenger: 'bị Kẻ Báo Thù kéo theo',
    lover: 'chết theo người yêu'
  };

  const CAUSE_TEXT = {
    wolf: 'bị Sói cắn',
    poison: 'bị Phù Thủy đầu độc',
    serial_killer: 'bị Sát Nhân ám sát'
  };

  // ==================== MODULE STATE & HOOKS ====================
  let hooks = {
    renderHost: null,
    renderPlayer: null,
    renderHostShareBox: null,
    bindHostEvents: null,
    bindPlayerEvents: null,
    syncHostCountdown: null
  };

  function emptyWolfSync() {
    return { wolfVotes: {}, wolfCount: 1, lock: null, curse: false, canCurse: false };
  }

  function setRenderHooks(newHooks) {
    if (!newHooks || typeof newHooks !== 'object') return;
    Object.keys(newHooks).forEach((k) => {
      if (typeof newHooks[k] === 'function' || newHooks[k] === null) {
        hooks[k] = newHooks[k];
      }
    });
  }

  let session = null;
  let isHost = false;
  let myName = '';
  let myAvatarId = '';
  let state = null;
  let clientView = 'lobby';
  const offlineSince = new Map(); // (laptop) người chơi -> vắng mặt từ lúc nào
  const avatarBook = new Map(); // (điện thoại) mã ảnh -> ảnh tự chụp
  const avatarSentAt = new Map(); // (laptop) mã ảnh -> lần gửi gần nhất
  let avatarTimer = null;
  let clientSecret = null; // { roleId, teammates: [], loverInfo: null, converted, startRoleId }
  let witchInfo = null;
  let seerResult = null;
  let detectiveResult = null;
  let wolfSync = emptyWolfSync();
  let peekedCheckId = null; // lần "cả làng xem thẻ" gần nhất mà máy này đã giữ thẻ đủ lâu
  let wolfLockEndLocal = 0;
  let cardRevealed = false;
  let cardHasNews = false;
  let peekTimer = null;
  let clientVoteLockEnd = 0;
  let clientDayDeadlineEnd = 0;
  let clientLastWordsEnd = 0;
  let lastReceivedSeq = -1;
  let lastJoinSentAt = 0;
  let secretRetryTimer = null;
  let latestBeacon = null;
  let kickedOut = false; // (điện thoại) Quản Trò vừa mời mình ra khỏi phòng
  let askedToJoin = false; // (điện thoại) chính người chơi bấm xin vào, khác với máy tự nối lại mạng
  let retryPhase = null;
  let resyncTimer = null;
  let joinRetryTimer = null;
  let joinRetries = 0;

  // Host-only timers & guards
  let speechGuardTimer = null;
  let pausedSpeechGuard = null;
  let speechPrefix = '';
  let stepResolved = false;
  let autoRolesMode = true;
  let demoCounter = 1;
  let voteAllAnnounced = false;
  let skipStepFloorOnce = false;
  let absentWaited = false; // đã chờ đủ người mất kết nối trong lần chốt phiếu này

  // Bảng quản lý timer có endsAt/remainingMs/fn để hỗ trợ Pause/Resume [B3]
  const activeTimers = {}; // name -> { id, endsAt, remainingMs, fn, paused }

  // ==================== SETTINGS HELPERS ====================
  function normalizeSettings(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const limit = Number(s.voteTimeLimit);
    const lwSec = Number(s.lastWordsSeconds);
    return {
      voteTimeLimit: VOTE_TIME_OPTIONS.includes(limit) ? limit : DEFAULT_SETTINGS.voteTimeLimit,
      tieRule: TIE_RULES.includes(s.tieRule) ? s.tieRule : DEFAULT_SETTINGS.tieRule,
      autoVoteLock: s.autoVoteLock === false ? false : true,
      nightPace: NIGHT_PACE_CONFIG[s.nightPace] ? s.nightPace : DEFAULT_SETTINGS.nightPace,
      sheriffEnabled: Boolean(s.sheriffEnabled),
      lastWordsEnabled: Boolean(s.lastWordsEnabled),
      lastWordsSeconds: Number.isFinite(lwSec) && lwSec >= 10 && lwSec <= 120 ? Math.round(lwSec) : DEFAULT_SETTINGS.lastWordsSeconds,
      revealOnDeath: Boolean(s.revealOnDeath),
      storyTheme: STORY_THEMES.includes(s.storyTheme) ? s.storyTheme : DEFAULT_SETTINGS.storyTheme,
      dynamicEvents: Boolean(s.dynamicEvents),
      campaignMode: Boolean(s.campaignMode)
    };
  }

  function loadSettings() {
    try {
      return normalizeSettings(JSON.parse(lsGet(SETTINGS_KEY) || 'null'));
    } catch (_) {
      return normalizeSettings(null);
    }
  }

  function saveSettings() {
    if (state && state.settings) lsSet(SETTINGS_KEY, JSON.stringify(state.settings));
  }

  function settingsOfState(s) {
    return normalizeSettings(s && s.settings);
  }

  function settingsOf() {
    return (state && state.settings) ? state.settings : DEFAULT_SETTINGS;
  }

  function paceCfg() {
    return NIGHT_PACE_CONFIG[settingsOf().nightPace] || NIGHT_PACE_CONFIG.normal;
  }

  function fakeActDelay(step) {
    const [lo, hi] = FAKE_ACT_RANGE[step] || [5000, 10000];
    const r = (Math.random() + Math.random()) / 2;
    return Math.round((lo + (hi - lo) * r) * paceCfg().mul);
  }

  // ==================== STORAGE & GENERAL HELPERS ====================
  function storeKey(base) {
    const rn = netMod();
    return rn && typeof rn.storageKey === 'function' ? rn.storageKey(base) : base;
  }

  function lsGet(base) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        return localStorage.getItem(storeKey(base));
      }
    } catch (_) {}
    return null;
  }

  function lsSet(base, value) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(storeKey(base), value);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function lsRemove(base) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.removeItem(storeKey(base));
      }
    } catch (_) {}
  }

  function newEpoch() {
    return `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  }

  function byId(id) {
    return state && Array.isArray(state.players) ? state.players.find((p) => p.id === id) : undefined;
  }

  function isWolfRole(roleId) {
    return rules().isWolfRole(roleId);
  }

  function getPlayerSide(roleId) {
    return rules().sideOf(roleId);
  }

  function roleNameOf(p) {
    const map = rolesMap();
    return (p && map[p.roleId] && map[p.roleId].name) || (p && p.roleId) || '?';
  }

  function describe(p) {
    return p ? `${p.name} (${roleNameOf(p)})` : '?';
  }

  function vibrate(pattern) {
    try {
      if (typeof navigator !== 'undefined' && navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
  }

  function formatClock(totalSeconds) {
    const s = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateNetBadge(id, text, online) {
    try {
      if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = text;
      el.className = `net-badge ${online ? '' : 'offline'}`;
    } catch (_) {}
  }

  function getRoleCountTotal(cfg) {
    const src = cfg || (state && state.rolesConfig) || {};
    return Object.values(src).reduce((sum, v) => sum + (Number(v) || 0), 0);
  }

  function getDefaultRoles(count) {
    return getRecommendedRoles(count);
  }

  // ==================== TIMER & PAUSE/RESUME [B3] ====================
  function clearNamedTimer(name) {
    const entry = activeTimers[name];
    if (!entry) return;
    if (entry.id != null) {
      clearTimeout(entry.id);
    }
    delete activeTimers[name];
  }

  function clearTimers() {
    Object.keys(activeTimers).forEach((k) => clearNamedTimer(k));
  }

  function armTimer(name, ms, fn) {
    clearNamedTimer(name);
    if (typeof fn !== 'function') return;
    const delay = Math.max(0, Math.round(Number(ms) || 0));
    const endsAt = Date.now() + delay;
    if (state && state.isPaused) {
      activeTimers[name] = { id: null, endsAt, remainingMs: delay, fn, paused: true };
      return;
    }
    const id = setTimeout(() => {
      delete activeTimers[name];
      if (!state || !isHost) return;
      fn();
    }, delay);
    activeTimers[name] = { id, endsAt, remainingMs: delay, fn, paused: false };
  }

  function armStepTimer(fn, ms) {
    armTimer('hostStep', ms, fn);
  }

  function clearSpeechGuard() {
    if (speechGuardTimer) {
      clearTimeout(speechGuardTimer.id);
      speechGuardTimer = null;
    }
    pausedSpeechGuard = null;
  }

  function clearHostTimers() {
    clearSpeechGuard();
    clearTimers();
  }

  function broadcastPacket(type, payload) {
    if (!session) return;
    if (typeof session.broadcast === 'function') {
      session.broadcast(type, payload);
    } else if (typeof session.send === 'function') {
      session.send(type, payload);
    }
  }

  function deadlineHolders() {
    return [state.dayDeadline, state.voteLock, state.lastWords, state.nightActions && state.nightActions.wolfLock].filter(
      (h) => h && h.endsAt
    );
  }

  // Dời mọi mốc thời gian đã lưu đi một đoạn, dùng khi hết tạm dừng hoặc laptop vừa tải lại trang.
  // Không dời thì người đang tới lượt sẽ bị tính cả thời gian ván đứng yên và mất lượt oan.
  function shiftClocks(ms) {
    const delta = Math.max(0, Number(ms) || 0);
    deadlineHolders().forEach((h) => {
      h.endsAt += delta;
      delete h.pausedRemainingMs;
    });
    if (state.stepWatch && state.stepWatch.startedAt) state.stepWatch.startedAt += delta;
    const na = state.nightActions;
    if (na) {
      ['wolfStartedAt', 'wolfFirstPickAt', 'seerResultAt', 'detectiveResultAt'].forEach((k) => {
        if (na[k]) na[k] += delta;
      });
    }
  }

  function pauseGame() {
    if (!isHost || !state || state.phase === 'LOBBY' || state.phase === 'GAME_OVER' || state.isPaused) {
      return false;
    }
    const now = Date.now();
    let maxRemaining = 0;

    Object.keys(activeTimers).forEach((name) => {
      const entry = activeTimers[name];
      if (!entry) return;
      if (entry.id != null) {
        clearTimeout(entry.id);
        entry.id = null;
      }
      entry.remainingMs = Math.max(0, (entry.endsAt || now) - now);
      entry.paused = true;
      if (entry.remainingMs > maxRemaining) maxRemaining = entry.remainingMs;
    });

    if (speechGuardTimer) {
      clearTimeout(speechGuardTimer.id);
      const rem = Math.max(0, speechGuardTimer.endsAt - now);
      pausedSpeechGuard = { remainingMs: rem, fn: speechGuardTimer.fn };
      speechGuardTimer = null;
    }

    // Màn hình đọc pausedRemainingMs để hiện đồng hồ đứng yên
    deadlineHolders().forEach((h) => {
      h.pausedRemainingMs = Math.max(0, h.endsAt - now);
      maxRemaining = Math.max(maxRemaining, h.pausedRemainingMs);
    });

    state.pausedAt = now;
    state.isPaused = true;
    state.pausedRemainingMs = maxRemaining;

    try {
      _win.AudioEngine?.pauseAll?.();
    } catch (_) {}

    broadcastPacket('WW_PAUSE_STATE', { paused: true, pausedRemainingMs: state.pausedRemainingMs });
    syncStateToClients();
    hooks.renderHost?.();
    hooks.syncHostCountdown?.();
    return true;
  }

  function resumeGame() {
    if (!isHost || !state || !state.isPaused) {
      return false;
    }
    const now = Date.now();
    state.isPaused = false;
    state.pausedRemainingMs = 0;

    shiftClocks(now - (state.pausedAt || now));
    state.pausedAt = null;

    if (pausedSpeechGuard) {
      const sg = pausedSpeechGuard;
      pausedSpeechGuard = null;
      const sgId = setTimeout(sg.fn, Math.max(50, sg.remainingMs));
      speechGuardTimer = { id: sgId, endsAt: now + Math.max(50, sg.remainingMs), fn: sg.fn };
    }

    const toRearm = [];
    Object.keys(activeTimers).forEach((name) => {
      const entry = activeTimers[name];
      if (entry && entry.paused) {
        toRearm.push([name, entry.remainingMs, entry.fn]);
      }
    });
    toRearm.forEach(([name, rem, fn]) => {
      armTimer(name, rem, fn);
    });
    // Hai đồng hồ này tự đối chiếu mốc hết giờ nên phải đặt lại theo mốc mới
    armDayDeadline();
    armVoteLockTimer();

    try {
      _win.AudioEngine?.resumeAll?.();
    } catch (_) {}

    broadcastPacket('WW_PAUSE_STATE', { paused: false, pausedRemainingMs: 0 });
    syncStateToClients();
    hooks.renderHost?.();
    hooks.syncHostCountdown?.();
    return true;
  }

  function togglePause() {
    if (!state) return false;
    return state.isPaused ? resumeGame() : pauseGame();
  }

  // ==================== STORY NARRATION [C1, C2, C3] ====================
  function narrate(key, vars = {}, fallback = '') {
    try {
      const fn = gd().getNarration;
      if (typeof fn === 'function') {
        const st = settingsOf();
        const storySettings = {
          storyTheme: st.storyTheme || 'classic',
          dynamicEvents: Boolean(st.dynamicEvents),
          campaignMode: Boolean(st.campaignMode)
        };
        const ctx = {
          round: (state && state.nightNumber) || 1,
          theme: storySettings.storyTheme,
          dynamicEvents: storySettings.dynamicEvents,
          campaignMode: storySettings.campaignMode,
          ...(vars || {})
        };
        const txt = fn(key, ctx, storySettings);
        if (txt) return txt;
      }
    } catch (_) {}
    return fallback || '';
  }

  // ==================== STATE SCHEMA & PUBLIC PROJECTION ====================
  function createNightActions() {
    return {
      cupidTargets: [],
      guardTarget: null,
      wolfVotes: {},
      wolfLock: null, // { targetId, endsAt }
      wolfStartedAt: null,
      wolfFirstPickAt: null,
      wolfNudged: false,
      seerResultAt: null,
      wolfTarget: null,
      curse: false,
      seerTarget: null,
      seerInspected: false,
      detectiveTargets: [],
      detectiveChecked: false,
      detectiveResultAt: null,
      witchSaveTarget: null,
      witchPoisonTarget: null,
      spellcasterTarget: null,
      serialKillerTarget: null
    };
  }

  function createNightVictims() {
    return {
      wolfTargetId: null,
      witchSaveTargetId: null,
      witchPoisonTargetId: null,
      serialKillerTargetId: null,
      convertedWolfId: null
    };
  }

  function createInitialHostState() {
    return {
      gameId: `ww_${Date.now()}`,
      stateSeq: 0,
      roomCode: roomId(),
      epoch: newEpoch(),
      phase: 'LOBBY', // LOBBY | ROLE_REVEAL | NIGHT | CARD_CHECK | HUNTER_REVENGE | SHERIFF_ELECTION | SHERIFF_TRANSFER | LAST_WORDS | DAY | GAME_OVER
      round: 0,
      nightNumber: 0,
      nightStep: null,
      players: [],
      rolesConfig: getRecommendedRoles(5),
      lastGuardedId: null,
      seerLog: [], // [{ night, targetId, isWolf }] — chỉ gửi riêng cho Tiên Tri
      detectiveLog: [], // [{ night, aId, bId, same }] — chỉ gửi riêng cho Thám Tử
      cardCheck: null, // { id, kind: 'role' | 'lovers' | 'dawn', spoken }
      kickedIds: [], // người Quản Trò đã mời ra, chỉ vào lại khi chính họ bấm xin vào
      cardAcks: {}, // { playerId: true } ai đã xem thẻ xong
      cardSeq: 0,
      secretSeq: 0, // tăng mỗi lần gửi lại tin riêng cho cả làng, để máy nào lỡ gói tin thì tự biết
      privateNews: {}, // { playerId: { tone, title, lines } } tin riêng hiện trong thẻ bài
      unrevealed: [], // người vừa chết nhưng Bot chưa đọc tên
      revoteCandidates: null,
      lovers: [],
      alphaWolfConvertUsed: false,
      witchPotions: { save: true, poison: true },
      witchState: { saveUsed: false, poisonUsed: false },
      elderLivesMap: {},
      nightActions: createNightActions(),
      nightVictims: createNightVictims(),
      silencedId: null,
      lastSilencedId: null,
      detectiveCheck: null,
      sheriffId: null,
      sheriffDone: false,
      sheriffVotes: {},
      pendingSheriffNext: null,
      lastWords: null,
      dayVotes: {},
      lastDayVotes: {}, // phiếu của ngày gần nhất, Bảng Phong Thần dùng để thưởng ai bỏ phiếu trúng
      gameNo: 0,
      voteLock: null,
      voteLockPaused: false,
      revoteUsed: false,
      settings: loadSettings(),
      dayDeadline: null,
      stepWatch: null,
      queuedHunterShot: null,
      pendingHunterId: null,
      pendingRevengeRole: null,
      pendingHunterNext: null,
      hunterQueue: [],
      isPaused: false,
      pausedRemainingMs: 0,
      peacefulStreak: 0,
      botText: 'Chờ tất cả người chơi vào phòng và ấn Sẵn sàng...',
      lastDawnSummary: '',
      winner: null,
      logs: [],
      logSeq: 0,
      deaths: {},
      flow: { key: 'lobby', data: {} }
    };
  }

  function syncPlayerFlags() {
    if (!state || !Array.isArray(state.players)) return;
    const guardTarget = state.nightActions ? state.nightActions.guardTarget : null;
    state.players.forEach((p) => {
      p.sheriff = Boolean(state.sheriffId && p.id === state.sheriffId);
      p.silenced = Boolean(state.silencedId && p.id === state.silencedId);
      p.shielded = Boolean(guardTarget && p.id === guardTarget);
    });
    if (state.witchPotions) {
      state.witchState = {
        saveUsed: !state.witchPotions.save,
        poisonUsed: !state.witchPotions.poison
      };
    }
  }

  // Ảnh tự chụp nặng 5–15 KB mỗi người. Nhét vào mọi gói trạng thái thì ván 12 người tốn hàng chục MB,
  // nên trạng thái chỉ mang mã ảnh; điện thoại nào chưa có thì xin, laptop phát một lần cho cả phòng.
  function avatarRef(p) {
    const a = String((p && p.avatarId) || 'boy_smile');
    if (a.length <= 200) return a;
    let h = 0;
    for (let i = 0; i < a.length; i++) h = (Math.imul(h, 31) + a.charCodeAt(i)) | 0;
    return `ref:${p.id}:${(h >>> 0).toString(36)}`;
  }

  function isAvatarRef(a) {
    return typeof a === 'string' && a.startsWith('ref:');
  }

  // Điện thoại: thay mã ảnh bằng ảnh thật nếu đã có, chưa có thì tạm dùng hình mặc định
  function fillAvatars(list) {
    let missing = false;
    (list || []).forEach((p) => {
      if (!p) return;
      const ref = isAvatarRef(p.avatarId) ? p.avatarId : p.avatarRef;
      if (!ref) return;
      p.avatarRef = ref;
      p.avatarId = avatarBook.get(ref) || 'boy_smile';
      if (!avatarBook.has(ref)) missing = true;
    });
    return missing;
  }

  function refreshAvatars() {
    if (isHost || !state) return;
    const missing = [
      fillAvatars(state.players),
      fillAvatars(clientSecret && clientSecret.teammates),
      fillAvatars(clientSecret && clientSecret.loverInfo ? [clientSecret.loverInfo] : [])
    ].some(Boolean);
    if (!missing || avatarTimer) return;
    avatarTimer = setTimeout(() => {
      avatarTimer = null;
      if (!state || !session) return;
      const refs = [...new Set((state.players || []).map((p) => p.avatarRef).filter((r) => r && !avatarBook.has(r)))];
      if (!refs.length) return;
      session.send('WW_AVATAR_GET', { refs });
      refreshAvatars();
    }, 600 + Math.random() * 900);
  }

  function sendAvatars(refs) {
    (Array.isArray(refs) ? refs.slice(0, 20) : []).forEach((ref) => {
      const owner = state.players.find((p) => isAvatarRef(ref) && avatarRef(p) === ref);
      if (!owner || Date.now() - (avatarSentAt.get(ref) || 0) < 2500) return;
      avatarSentAt.set(ref, Date.now());
      session.send('WW_AVATARS', { ref, data: owner.avatarId });
    });
  }

  function getPublicState(s) {
    const revealAll = s.phase === 'GAME_OVER';
    const paused = Boolean(s.isPaused);
    const hidden = new Set(revealAll ? [] : s.unrevealed || []);
    const deaths = {};
    Object.entries(s.deaths || {}).forEach(([id, d]) => {
      if (hidden.has(id)) return;
      deaths[id] = revealAll ? { round: d.round, phase: d.phase, cause: d.cause } : { round: d.round, phase: d.phase };
    });

    const dayRem = (dd) => {
      if (!dd) return 0;
      if (paused && typeof dd.pausedRemainingMs === 'number') return dd.pausedRemainingMs;
      return Math.max(0, (dd.endsAt || 0) - Date.now());
    };

    const st = settingsOfState(s);

    return {
      gameId: s.gameId || null,
      stateSeq: s.stateSeq,
      roomCode: s.roomCode,
      epoch: s.epoch,
      phase: s.phase,
      round: s.nightNumber || 0,
      nightNumber: s.nightNumber,
      nightStep: s.nightStep,
      rolesConfig: s.rolesConfig,
      cardCheck: s.cardCheck ? { id: s.cardCheck.id, kind: s.cardCheck.kind } : null,
      cardAcks: s.cardCheck ? Object.keys(s.cardAcks || {}) : [],
      secretSeq: s.secretSeq || 0,
      voteOpen: s.phase === 'DAY' && Boolean(s.flow && s.flow.key === 'day'),
      revoteCandidates: Array.isArray(s.revoteCandidates) ? s.revoteCandidates : null,
      dayVotes: s.dayVotes,
      lastDayVotes: revealAll ? s.lastDayVotes || {} : {},
      gameNo: s.gameNo || 0,
      revoteUsed: Boolean(s.revoteUsed),
      sheriffId: s.sheriffId || null,
      sheriffDone: Boolean(s.sheriffDone),
      sheriffVotes: s.phase === 'SHERIFF_ELECTION' ? (s.sheriffVotes || {}) : {},
      silencedId: s.silencedId || null,
      isPaused: paused,
      pausedRemainingMs: paused ? Number(s.pausedRemainingMs) || 0 : 0,
      lastWords:
        s.lastWords && s.phase === 'LAST_WORDS'
          ? {
              names: s.lastWords.names || [],
              durationMs: s.lastWords.durationMs || 0,
              remainingMs: dayRem(s.lastWords)
            }
          : null,
      settings: st,
      dayDeadline:
        s.dayDeadline && s.phase === 'DAY' && s.flow && s.flow.key === 'day'
          ? { remainingMs: dayRem(s.dayDeadline) }
          : null,
      voteLock:
        s.voteLock && s.phase === 'DAY'
          ? {
              remainingMs: dayRem(s.voteLock),
              kind: s.voteLock.kind,
              targetId: s.voteLock.targetId || null
            }
          : null,
      pendingHunterId: s.phase === 'HUNTER_REVENGE' ? s.pendingHunterId : null,
      pendingRevengeRole: s.phase === 'HUNTER_REVENGE' ? s.pendingRevengeRole || null : null,
      botText: s.botText,
      lastDawnSummary: s.lastDawnSummary,
      winner: s.winner,
      lovers: revealAll ? s.lovers || [] : [],
      alphaWolfConvertUsed: revealAll ? Boolean(s.alphaWolfConvertUsed) : false,
      logs: revealAll ? s.logs : (s.logs || []).filter((e) => !e.secret),
      deaths,
      players: (s.players || []).map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: avatarRef(p),
        ready: p.ready,
        alive: p.alive || hidden.has(p.id),
        isDemo: p.isDemo,
        sheriff: Boolean(s.sheriffId && p.id === s.sheriffId),
        silenced: Boolean(s.silencedId && p.id === s.silencedId),
        shielded: revealAll ? Boolean(p.shielded) : false,
        online: p.isDemo ? true : Boolean(session && session.isClientOnline && session.isClientOnline(p.id)),
        roleId: revealAll || (st.revealOnDeath && !p.alive && !hidden.has(p.id)) ? p.roleId : null,
        startRoleId: revealAll ? p.startRoleId || p.roleId : null,
        convertedReason: revealAll ? p.convertedReason || '' : ''
      }))
    };
  }

  // ==================== SNAPSHOT / FLOW ====================
  function persistHost() {
    if (!isHost || !state) return;
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(
          storeKey(SNAPSHOT_KEY),
          JSON.stringify({
            v: SNAPSHOT_VERSION,
            savedAt: Date.now(),
            state,
            autoRolesMode,
            demoCounter,
            stepResolved,
            voteAllAnnounced
          })
        );
      }
    } catch (_) {}
  }

  function readHostSnapshot() {
    const raw = lsGet(SNAPSHOT_KEY);
    if (!raw) return null;
    try {
      const snap = JSON.parse(raw);
      if (snap && snap.state && Array.isArray(snap.state.players) && typeof snap.state.phase === 'string') {
        // Ván dở của bản cũ chạy theo luật khác, không dẫn tiếp được
        if (snap.v !== SNAPSHOT_VERSION && snap.state.phase !== 'LOBBY') return null;
        return snap;
      }
    } catch (_) {}
    return null;
  }

  function getHostSnapshotInfo() {
    const snap = readHostSnapshot();
    if (!snap) return null;
    return { phase: snap.state.phase, playerCount: snap.state.players.length, savedAt: snap.savedAt || 0 };
  }

  function discardHostSnapshot() {
    lsRemove(SNAPSHOT_KEY);
  }

  function setFlow(key, data = {}) {
    if (!state) return;
    state.flow = { key, data };
    persistHost();
  }

  function saveLastGame() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(
          storeKey(LAST_GAME_KEY),
          JSON.stringify({
            finishedAt: Date.now(),
            winner: state.winner,
            players: state.players.map((p) => ({
              id: p.id,
              name: p.name,
              avatarId: p.avatarId,
              alive: p.alive,
              roleId: p.roleId,
              startRoleId: p.startRoleId || p.roleId,
              convertedReason: p.convertedReason || ''
            })),
            lovers: state.lovers || [],
            deaths: state.deaths || {},
            logs: state.logs
          })
        );
      }
    } catch (_) {}
  }

  function readLastGame() {
    try {
      return JSON.parse(lsGet(LAST_GAME_KEY) || 'null');
    } catch (_) {
      return null;
    }
  }

  function syncStateToClients() {
    if (!isHost || !session || !state) return;
    syncPlayerFlags();
    state.round = state.nightNumber || 0;
    state.stateSeq += 1;
    persistHost();
    // Thứ tự quan trọng: báo số hiệu mới trước khi gửi trạng thái thì mọi điện thoại đều tưởng mình bị tụt
    // lại và cùng xin vào lại phòng, một lần bấm nút thành hàng chục gói tin lớn.
    session.send('WW_STATE', getPublicState(state));
    if (typeof session.setBeaconInfo === 'function') {
      session.setBeaconInfo({ phase: state.phase, stateSeq: state.stateSeq, epoch: state.epoch });
    }
  }

  // ==================== SECRETS & PROMPT DATA ====================
  function sendSecretToPlayer(player, extra) {
    if (!isHost || !session || !player || !player.roleId || player.isDemo) return;
    const teammates = isWolfRole(player.roleId)
      ? state.players
          .filter((p) => isWolfRole(p.roleId) && p.id !== player.id)
          .map((p) => ({ id: p.id, name: p.name, avatarId: avatarRef(p), alive: p.alive }))
      : [];
    // Người yêu chỉ biết TÊN nhau, không biết vai. Yêu Sói thì đã hóa Sói nên thấy nhau trong bầy.
    let loverInfo = null;
    const partner = byId(rules().partnerOf(state.lovers, player.id));
    if (partner) {
      loverInfo = {
        id: partner.id,
        name: partner.name,
        avatarId: avatarRef(partner),
        alive: partner.alive || (state.unrevealed || []).includes(partner.id),
        bothWolves: isWolfRole(partner.roleId) && isWolfRole(player.roleId)
      };
    }
    session.send(
      'WW_SECRET',
      {
        roleId: player.roleId,
        startRoleId: player.startRoleId || player.roleId,
        converted: Boolean(player.convertedReason),
        convertedReason: player.convertedReason || '',
        teammates,
        loverInfo,
        seq: state.secretSeq || 0,
        notes: privateNotesOf(player),
        news: (state.privateNews || {})[player.id] || null,
        ...(extra || {})
      },
      player.id
    );
  }

  function sendAllSecrets() {
    if (!isHost || !state) return;
    state.secretSeq = (state.secretSeq || 0) + 1;
    state.players.forEach((p) => sendSecretToPlayer(p));
  }

  // Sổ tay riêng của từng vai: xem lại được bất cứ lúc nào khi giữ thẻ bài
  function privateNotesOf(player) {
    const nameOf = (id) => (byId(id) || {}).name || '?';
    switch (player.roleId) {
      case 'seer':
        return { seer: (state.seerLog || []).map((e) => ({ ...e, name: nameOf(e.targetId) })) };
      case 'detective':
        return {
          detective: (state.detectiveLog || []).map((e) => ({ ...e, a: nameOf(e.aId), b: nameOf(e.bId) }))
        };
      case 'guard':
        return { lastTargetId: state.lastGuardedId || null };
      case 'spellcaster':
        return { lastTargetId: state.lastSilencedId || null };
      case 'witch':
        return { potions: { save: Boolean(state.witchPotions.save), poison: Boolean(state.witchPotions.poison) } };
      case 'elder':
        return { armor: (Number(state.elderLivesMap[player.id]) || 0) > 1 };
      case 'alpha_wolf':
        return { curseLeft: !state.alphaWolfConvertUsed };
      default:
        return {};
    }
  }

  // Dữ kiện của đêm nay, đưa nguyên cho bộ luật
  function nightRuleContext() {
    const na = state.nightActions;
    return {
      players: state.players,
      lovers: state.lovers,
      elderLives: state.elderLivesMap,
      curseAvailable: !state.alphaWolfConvertUsed,
      actions: {
        guardTarget: na.guardTarget,
        wolfTarget: na.wolfTarget,
        curse: na.curse,
        killerTarget: na.serialKillerTarget,
        witchSaveTarget: na.witchSaveTarget,
        witchPoisonTarget: na.witchPoisonTarget
      }
    };
  }

  // Mạng không bảo đảm thứ tự gói tin: tin của lượt nào phải ghi rõ lượt đó
  function stepTag() {
    return { tag: `${state.gameNo || 0}:${state.nightNumber}:${state.nightStep}` };
  }

  function sendWitchInfoTo(witchPlayer) {
    if (!session || !witchPlayer || witchPlayer.isDemo) return;
    // Chỉ báo người THẬT SỰ sắp chết: đã được che, còn giáp hoặc đang hóa Sói thì không tính.
    const victims = state.witchPotions.save
      ? rules()
          .previewAttacks(nightRuleContext())
          .dying.map((d) => ({ id: d.id, name: (byId(d.id) || {}).name || '?' }))
      : [];
    session.send(
      'WW_WITCH_INFO',
      { ...stepTag(), victims, canSave: state.witchPotions.save, canPoison: state.witchPotions.poison },
      witchPlayer.id
    );
  }

  function sendSeerResultTo(seerPlayer) {
    if (!session || !seerPlayer || seerPlayer.isDemo) return;
    const na = state.nightActions;
    const target = na.seerInspected && na.seerTarget ? byId(na.seerTarget) : null;
    if (!target) return;
    session.send(
      'WW_SEER_RESULT',
      { ...stepTag(), targetId: target.id, targetName: target.name, isWolf: isWolfRole(target.roleId) },
      seerPlayer.id
    );
  }

  function sendDetectiveResultTo(detectivePlayer) {
    if (!session || !detectivePlayer || detectivePlayer.isDemo) return;
    const na = state.nightActions;
    if (!na.detectiveChecked || !state.detectiveCheck) return;
    session.send('WW_DETECTIVE_RESULT', { ...stepTag(), ...state.detectiveCheck }, detectivePlayer.id);
  }

  function aliveWolves() {
    return state.players.filter((p) => p.alive && isWolfRole(p.roleId));
  }

  function isValidPrey(id) {
    return Boolean(id) && state.players.some((p) => p.id === id && p.alive && !isWolfRole(p.roleId));
  }

  function sendWolfSync(wolfPlayer) {
    if (!session || !wolfPlayer || wolfPlayer.isDemo) return;
    const na = state.nightActions;
    const wolves = aliveWolves();
    const ids = new Set(wolves.map((w) => w.id));
    const votes = {};
    Object.entries(na.wolfVotes || {}).forEach(([wId, tId]) => {
      if (ids.has(wId)) votes[wId] = tId;
    });
    const lockRem = na.wolfLock
      ? state.isPaused && typeof na.wolfLock.pausedRemainingMs === 'number'
        ? na.wolfLock.pausedRemainingMs
        : Math.max(0, na.wolfLock.endsAt - Date.now())
      : 0;
    session.send(
      'WW_WOLF_SYNC',
      {
        ...stepTag(),
        wolfVotes: votes,
        wolfCount: Math.max(1, wolves.length),
        curse: Boolean(na.curse),
        canCurse: wolfPlayer.roleId === 'alpha_wolf' && !state.alphaWolfConvertUsed,
        lock: na.wolfLock ? { targetId: na.wolfLock.targetId, remainingMs: lockRem } : null
      },
      wolfPlayer.id
    );
  }

  function sendWolfSyncAll() {
    if (!session) return;
    aliveWolves()
      .filter((w) => !w.isDemo)
      .forEach((w) => sendWolfSync(w));
  }

  function sendPendingPromptData(player) {
    if (!player || player.isDemo || !player.alive) return;
    if (state.phase !== 'NIGHT' || stepResolved) return;
    const step = state.nightStep;
    if (step === 'witch' && player.roleId === 'witch') sendWitchInfoTo(player);
    else if (step === 'seer' && player.roleId === 'seer') sendSeerResultTo(player);
    else if (step === 'detective' && player.roleId === 'detective') sendDetectiveResultTo(player);
    else if (step === 'werewolf' && isWolfRole(player.roleId)) sendWolfSync(player);
  }

  function resyncPlayer(player, broadcast) {
    if (broadcast) syncStateToClients();
    else session.send('WW_STATE', getPublicState(state), player.id);
    if (state.phase !== 'LOBBY') {
      sendSecretToPlayer(player);
      sendPendingPromptData(player);
    }
  }

  // ==================== LOG [H4 LOG_DELTA] ====================
  function derivePhase() {
    if (!state) return 'setup';
    if (state.phase === 'NIGHT') return 'night';
    if (
      state.phase === 'DAY' ||
      state.phase === 'CARD_CHECK' ||
      state.phase === 'HUNTER_REVENGE' ||
      state.phase === 'SHERIFF_ELECTION' ||
      state.phase === 'SHERIFF_TRANSFER' ||
      state.phase === 'LAST_WORDS'
    ) {
      return 'day';
    }
    if (state.phase === 'GAME_OVER') return 'end';
    return 'setup';
  }

  function joinNames(list) {
    const arr = (list || []).filter(Boolean);
    if (arr.length <= 1) return arr.join('');
    return `${arr.slice(0, -1).join(', ')} và ${arr[arr.length - 1]}`;
  }

  function addLog(text, { icon = '•', secret = false, phase } = {}) {
    if (!state) return;
    state.logSeq = (state.logSeq || 0) + 1;
    const entry = {
      seq: state.logSeq,
      round: state.nightNumber || 0,
      phase: phase || derivePhase(),
      icon,
      text,
      secret: Boolean(secret)
    };
    state.logs.push(entry);
    if (state.logs.length > LOG_CAP) state.logs.splice(0, state.logs.length - LOG_CAP);
    if (!entry.secret && isHost && session && typeof session.sendLogDelta === 'function') {
      session.sendLogDelta([entry]);
    }
  }

  function getVoteWeight(voter) {
    if (!voter || !voter.alive) return 0;
    const st = settingsOf();
    if (st.sheriffEnabled && state && state.sheriffId && voter.id === state.sheriffId) return 1.5;
    return 1.0;
  }

  function roundVote(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function describeDayVotes() {
    const parts = [];
    Object.entries((state && state.dayVotes) || {}).forEach(([vId, tId]) => {
      const voter = byId(vId);
      if (!voter) return;
      const target = tId === '__skip__' ? null : byId(tId);
      const w = getVoteWeight(voter);
      const wTag = w > 1 ? ` (${w} phiếu)` : '';
      parts.push(`${voter.name}${wTag} → ${tId === '__skip__' ? 'bỏ trắng' : target ? target.name : '?'}`);
    });
    return parts.join('; ');
  }

  // ==================== BOT SPEECH ====================
  function setBotSpeech(text, onDoneOrOpts, maybeOpts) {
    clearSpeechGuard();
    const onDone = typeof onDoneOrOpts === 'function' ? onDoneOrOpts : null;
    const speechOpts =
      typeof onDoneOrOpts === 'object' && onDoneOrOpts !== null
        ? onDoneOrOpts
        : maybeOpts && typeof maybeOpts === 'object'
        ? maybeOpts
        : {};

    if (speechPrefix) {
      text = speechPrefix + text;
      speechPrefix = '';
    }

    let finished = false;
    const finish = () => {
      if (finished) return;
      if (state && state.isPaused) {
        // Tắt giọng đọc, hoặc tệp giọng đang tải dở: âm thanh không tự dừng được nên phải chặn ở đây
        clearSpeechGuard();
        pausedSpeechGuard = { remainingMs: 50, fn: finish };
        return;
      }
      finished = true;
      clearSpeechGuard();
      if (!state || !isHost) return;
      if (typeof onDone === 'function') onDone();
    };

    // display: chữ hiện lên màn hình trong lúc đọc (giấu tên người chết tới khi đọc xong)
    state.botText = speechOpts.display || text;
    state.botPromptKey = speechOpts.promptKey || null;
    state.botFollowUpKeys = Array.isArray(speechOpts.followUpKeys) ? speechOpts.followUpKeys : [];
    state.botDramaticReveal = Boolean(speechOpts.dramaticReveal);
    hooks.renderHost?.();
    syncStateToClients();

    const holdMs = Math.min(38000, Math.max(8000, String(text || '').length * 125));
    if (state.isPaused) {
      pausedSpeechGuard = { remainingMs: holdMs, fn: finish };
    } else {
      const sgId = setTimeout(finish, holdMs);
      speechGuardTimer = { id: sgId, endsAt: Date.now() + holdMs, fn: finish };
    }

    try {
      if (_win.AudioEngine && typeof _win.AudioEngine.speak === 'function') {
        _win.AudioEngine.speak(text, {
          promptKey: state.botPromptKey,
          followUpKeys: state.botFollowUpKeys,
          dramaticReveal: state.botDramaticReveal,
          onEnd: finish
        });
      } else {
        setTimeout(finish, 30);
      }
    } catch (_) {
      setTimeout(finish, 30);
    }
  }

  // Đọc trước, hé lộ sau: Bot đọc xong tên mới hiện, cả bàn biết cùng một lúc.
  // data = { teaser, text, summary, logs, promptKey, followUpKeys }
  function speakWithReveal(data, onDone) {
    if (data.revealed) {
      // Laptop tải lại trang sau khi tên đã hiện: không đọc và không ghi nhật ký lần hai
      state.botText = data.text;
      syncStateToClients();
      hooks.renderHost?.();
      armTimer('reveal', REVEAL_HOLD_MS, onDone);
      return;
    }
    setBotSpeech(
      data.text,
      () => {
        state.unrevealed = [];
        state.botText = data.text;
        data.revealed = true; // data nằm trong state.flow nên được lưu cùng ván
        if (data.summary) state.lastDawnSummary = data.summary;
        (data.logs || []).forEach((l) => addLog(l.text, { icon: l.icon, phase: 'day' }));
        try {
          _win.SceneFX?.flash?.('rgba(244, 63, 94, 0.2)');
          _win.AudioEngine?.playDeath?.();
        } catch (_) {}
        sendAllSecrets();
        syncStateToClients();
        hooks.renderHost?.();
        armTimer('reveal', REVEAL_HOLD_MS, onDone);
      },
      { display: data.teaser, promptKey: data.promptKey, followUpKeys: data.followUpKeys }
    );
  }

  function requestReplayBot() {
    if (!state || !state.botText) return;
    try {
      _win.AudioEngine?.unlock?.();
      _win.AudioEngine?.speak?.(state.botText, {
        promptKey: state.botPromptKey || undefined,
        followUpKeys: Array.isArray(state.botFollowUpKeys) ? state.botFollowUpKeys : undefined,
        dramaticReveal: Boolean(state.botDramaticReveal),
        forceSpeak: true
      });
    } catch (_) {}
  }

  // ==================== ENTRY POINTS ====================
  function startHost({ resume = false } = {}) {
    cleanup();
    isHost = true;

    const snap = resume ? readHostSnapshot() : null;
    if (snap) {
      state = { ...createInitialHostState(), ...snap.state };
      if (!state.epoch) state.epoch = newEpoch();
      state.nightActions = { ...createNightActions(), ...(state.nightActions || {}) };
      state.nightVictims = { ...createNightVictims(), ...(state.nightVictims || {}) };
      state.settings = normalizeSettings(state.settings || loadSettings());
      state.roomCode = roomId();
      shiftClocks(Date.now() - ((state.isPaused && state.pausedAt) || snap.savedAt || Date.now()));
      state.pausedAt = null;
      state.isPaused = false;
      state.pausedRemainingMs = 0;
      autoRolesMode = snap.autoRolesMode !== false;
      demoCounter = snap.demoCounter || 1;
      stepResolved = Boolean(snap.stepResolved);
      voteAllAnnounced = Boolean(snap.voteAllAnnounced);
      syncPlayerFlags();
    } else {
      autoRolesMode = true;
      demoCounter = 1;
      stepResolved = false;
      voteAllAnnounced = false;
      state = createInitialHostState();
    }

    const rn = netMod();
    if (rn && typeof rn.createSession === 'function') {
      session = rn.createSession({
        gameType: 'werewolf',
        isHost: true,
        onMessage: handleHostMessage,
        onStatus: (txt, ok) => updateNetBadge('ww-host-net-status', txt, ok),
        onPresence: () => {
          if (!state || !isHost) return;
          trackPresence();
          if (state.phase === 'DAY' && !state.voteLock) evaluateDayVotes();
          syncStateToClients();
          hooks.renderHost?.();
        },
        onSuperseded: () => {
          try {
            _win.AppUI?.showToast?.('Máy khác đã tiếp quản vai trò Quản Trò.');
            _win.AppUI?.clearSession?.();
          } catch (_) {}
          cleanup();
          try {
            _win.AppUI?.goHome?.();
          } catch (_) {}
        }
      });
    }

    if (session && typeof session.setBeaconInfo === 'function') {
      session.setBeaconInfo({ phase: state.phase, stateSeq: state.stateSeq, epoch: state.epoch });
    }
    try {
      _win.AppUI?.markSession?.('host', 'werewolf');
    } catch (_) {}

    hooks.bindHostEvents?.();
    hooks.renderHostShareBox?.();
    hooks.renderHost?.();
    try {
      _win.AppUI?.showView?.('view-werewolf-host');
    } catch (_) {}

    if (snap) {
      syncStateToClients();
      resumeHostFlow();
    } else {
      persistHost();
    }
  }

  function mergeClientLogDelta(payload) {
    if (!state || isHost || !payload) return;
    const incoming = Array.isArray(payload.entries)
      ? payload.entries
      : payload.entry
      ? [payload.entry]
      : [];
    if (!incoming.length) return;
    if (!Array.isArray(state.logs)) state.logs = [];
    const seenSeq = new Set(state.logs.map((e) => e && e.seq).filter((x) => typeof x === 'number'));
    let added = false;
    incoming.forEach((entry) => {
      if (!entry || entry.secret) return;
      if (typeof entry.seq === 'number') {
        if (seenSeq.has(entry.seq)) return;
        seenSeq.add(entry.seq);
      }
      state.logs.push(entry);
      added = true;
    });
    if (added) {
      state.logs.sort((a, b) => (a.seq || 0) - (b.seq || 0));
      if (state.logs.length > LOG_CAP) state.logs.splice(0, state.logs.length - LOG_CAP);
      hooks.renderPlayer?.();
    }
  }

  function joinAsPlayer(playerName, playerAvatarId) {
    cleanup();
    isHost = false;
    myName = playerName;
    try {
      myAvatarId = playerAvatarId || _win.AppUI?.getSavedAvatarId?.() || 'boy_smile';
    } catch (_) {
      myAvatarId = playerAvatarId || 'boy_smile';
    }
    resetClientLocalState();
    lastReceivedSeq = -1;
    lastJoinSentAt = 0;
    kickedOut = false;
    askedToJoin = true;

    state = createInitialHostState();
    state.epoch = null;

    const rn = netMod();
    if (rn && typeof rn.createSession === 'function') {
      session = rn.createSession({
        gameType: 'werewolf',
        isHost: false,
        onMessage: handleClientMessage,
        onLogDelta: mergeClientLogDelta,
        onStatus: (txt, ok) => updateNetBadge('ww-pl-net-status', txt, ok),
        onConnected: () => announceJoin(true),
        onBeacon: (b) => {
          if (!state || !b || b.game !== 'werewolf') return;
          latestBeacon = b;
          if (isBehindBeacon() && !resyncTimer) {
            resyncTimer = setTimeout(() => {
              resyncTimer = null;
              if (!state || !isBehindBeacon()) return;
              if (latestBeacon.epoch !== state.epoch) kickedOut = false; // phòng khác rồi
              announceJoin(false);
            }, BEACON_GRACE_MS);
          }
        }
      });
    }
    try {
      _win.AppUI?.markSession?.('player', 'werewolf');
    } catch (_) {}

    hooks.bindPlayerEvents?.();
    try {
      _win.AppUI?.showView?.('view-werewolf-player');
    } catch (_) {}
    hooks.renderPlayer?.();
    announceJoin(true);
  }

  function isBehindBeacon() {
    return Boolean(latestBeacon) && (latestBeacon.epoch !== state.epoch || latestBeacon.stateSeq > lastReceivedSeq);
  }

  function announceJoin(force) {
    if (!session || isHost || kickedOut) return;
    const now = Date.now();
    if (!force && now - lastJoinSentAt < JOIN_THROTTLE_MS) return;
    lastJoinSentAt = now;
    session.send('WW_JOIN', { name: myName, avatarId: myAvatarId, asked: askedToJoin });
  }

  // Người chơi tự bấm xin vào (lại) phòng
  function askToJoin() {
    if (!session || isHost) return;
    kickedOut = false;
    askedToJoin = true;
    try {
      _win.AppUI?.markSession?.('player', 'werewolf');
    } catch (_) {}
    announceJoin(true);
    hooks.renderPlayer?.();
  }

  function resetClientLocalState() {
    clientSecret = null;
    witchInfo = null;
    seerResult = null;
    detectiveResult = null;
    wolfSync = emptyWolfSync();
    peekedCheckId = null;
    wolfLockEndLocal = 0;
    cardRevealed = false;
    cardHasNews = false;
    if (peekTimer) {
      clearTimeout(peekTimer);
      peekTimer = null;
    }
    clientVoteLockEnd = 0;
    clientDayDeadlineEnd = 0;
    clientLastWordsEnd = 0;
    clientView = 'lobby';
  }

  function cleanup() {
    clearHostTimers();
    clearTimeout(secretRetryTimer);
    clearTimeout(joinRetryTimer);
    clearTimeout(resyncTimer);
    clearTimeout(avatarTimer);
    avatarTimer = null;
    resyncTimer = null;
    latestBeacon = null;
    offlineSince.clear();
    secretRetryTimer = null;
    joinRetryTimer = null;
    joinRetries = 0;
    if (peekTimer) {
      clearTimeout(peekTimer);
      peekTimer = null;
    }
    speechPrefix = '';
    try {
      _win.AudioEngine?.stopSpeech?.();
      _win.AudioEngine?.stopNightAmbience?.();
    } catch (_) {}
    if (session) {
      try {
        session.destroy();
      } catch (_) {}
      session = null;
    }
    state = null;
    isHost = false;
  }

  // ==================== HOST LOBBY & SETTINGS ACTIONS ====================
  function addDemoPlayer() {
    if (!isHost || !state || state.phase !== 'LOBBY') return null;
    const demoNames = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Khánh', 'Linh', 'Minh', 'Ngọc', 'Phúc'];
    const name = `${demoNames[(demoCounter - 1) % demoNames.length]} (Test ${demoCounter})`;
    const avatarId = getRandomAvatar(state.players.length);
    demoCounter += 1;
    const demo = {
      id: `demo_${Date.now()}_${demoCounter}`,
      name,
      avatarId,
      ready: true,
      alive: true,
      isDemo: true,
      sheriff: false,
      silenced: false,
      shielded: false,
      roleId: null
    };
    state.players.push(demo);
    if (autoRolesMode && state.players.length >= 5) {
      state.rolesConfig = getRecommendedRoles(state.players.length);
    }
    persistHost();
    syncStateToClients();
    hooks.renderHost?.();
    return demo;
  }

  function kickPlayer(playerId) {
    if (!isHost || !state || state.phase !== 'LOBBY' || !playerId) return;
    const target = byId(playerId);
    if (target && !target.isDemo) {
      // Máy họ vẫn nối mạng và sẽ tự xin vào lại, nên phải nhớ và báo cho họ biết
      state.kickedIds = [...new Set([...(state.kickedIds || []), playerId])];
      if (session) session.send('WW_KICKED', {}, playerId);
    }
    state.players = state.players.filter((x) => x.id !== playerId);
    if (autoRolesMode && state.players.length >= 5) {
      state.rolesConfig = getRecommendedRoles(state.players.length);
    }
    persistHost();
    syncStateToClients();
    hooks.renderHost?.();
  }

  function updateRoleCount(roleId, delta, isAbsolute = false) {
    if (!isHost || !state || state.phase !== 'LOBBY' || !roleId) return;
    const roles = rolesMap();
    if (Object.keys(roles).length > 0 && !roles[roleId]) return;
    autoRolesMode = false;
    const max = roleId === 'werewolf' || roleId === 'villager' ? 10 : 1;
    const cur = Number(state.rolesConfig[roleId]) || 0;
    const next = isAbsolute ? Number(delta) || 0 : cur + (Number(delta) || 0);
    state.rolesConfig[roleId] = Math.max(0, Math.min(max, Math.floor(next)));
    persistHost();
    syncStateToClients();
    hooks.renderHost?.();
  }

  function autoFillRoles() {
    if (!isHost || !state || state.phase !== 'LOBBY') return;
    autoRolesMode = true;
    state.rolesConfig = getRecommendedRoles(Math.max(5, state.players.length));
    persistHost();
    syncStateToClients();
    hooks.renderHost?.();
  }

  function applyRolePreset(presetId) {
    if (!isHost || !state || state.phase !== 'LOBBY') return null;
    const fn = gd().getPresetWerewolfRoles;
    const count = Math.max(5, state.players.length);
    autoRolesMode = false;
    state.rolesConfig = typeof fn === 'function' ? fn(presetId, count) : getRecommendedRoles(count);
    persistHost();
    syncStateToClients();
    hooks.renderHost?.();
    return state.rolesConfig;
  }

  function changeSetting(patch) {
    if (!state || !isHost || state.phase !== 'LOBBY') return;
    state.settings = normalizeSettings({ ...settingsOf(), ...(patch || {}) });
    saveSettings();
    persistHost();
    syncStateToClients();
    hooks.renderHost?.();
  }

  function resetSettings() {
    changeSetting({ ...DEFAULT_SETTINGS });
  }

  // ==================== HOST MESSAGE HANDLER ====================
  function remapPlayerId(oldId, newId) {
    if (!state || oldId === newId) return;
    const swap = (id) => (id === oldId ? newId : id);
    const swapKeys = (obj) => {
      const out = {};
      Object.entries(obj || {}).forEach(([k, v]) => {
        out[swap(k)] = v;
      });
      return out;
    };
    const p = byId(oldId);
    if (p) p.id = newId;
    state.lovers = (state.lovers || []).map(swap);
    state.lastGuardedId = swap(state.lastGuardedId);
    state.seerLog = (state.seerLog || []).map((e) => ({ ...e, targetId: swap(e.targetId) }));
    state.detectiveLog = (state.detectiveLog || []).map((e) => ({ ...e, aId: swap(e.aId), bId: swap(e.bId) }));
    state.cardAcks = swapKeys(state.cardAcks);
    state.privateNews = swapKeys(state.privateNews);
    state.unrevealed = (state.unrevealed || []).map(swap);
    if (Array.isArray(state.revoteCandidates)) state.revoteCandidates = state.revoteCandidates.map(swap);
    state.elderLivesMap = swapKeys(state.elderLivesMap);
    state.pendingHunterId = swap(state.pendingHunterId);
    state.silencedId = swap(state.silencedId);
    state.lastSilencedId = swap(state.lastSilencedId);
    state.sheriffId = swap(state.sheriffId);
    state.hunterQueue = (state.hunterQueue || []).map((item) =>
      typeof item === 'string' ? swap(item) : { ...item, id: swap(item.id) }
    );
    state.deaths = swapKeys(state.deaths);

    const votes = {};
    Object.entries(state.dayVotes || {}).forEach(([k, v]) => {
      votes[swap(k)] = swap(v);
    });
    state.dayVotes = votes;
    state.lastDayVotes = Object.fromEntries(
      Object.entries(state.lastDayVotes || {}).map(([k, v]) => [swap(k), swap(v)])
    );

    const sVotes = {};
    Object.entries(state.sheriffVotes || {}).forEach(([k, v]) => {
      sVotes[swap(k)] = swap(v);
    });
    state.sheriffVotes = sVotes;

    if (state.voteLock) state.voteLock.targetId = swap(state.voteLock.targetId);
    if (state.queuedHunterShot) {
      state.queuedHunterShot.hunterId = swap(state.queuedHunterShot.hunterId);
      state.queuedHunterShot.targetId = swap(state.queuedHunterShot.targetId);
    }
    if (state.detectiveCheck) {
      state.detectiveCheck.target1Id = swap(state.detectiveCheck.target1Id);
      state.detectiveCheck.target2Id = swap(state.detectiveCheck.target2Id);
    }
    if (state.nightVictims) {
      state.nightVictims.wolfTargetId = swap(state.nightVictims.wolfTargetId);
      state.nightVictims.witchSaveTargetId = swap(state.nightVictims.witchSaveTargetId);
      state.nightVictims.witchPoisonTargetId = swap(state.nightVictims.witchPoisonTargetId);
      state.nightVictims.serialKillerTargetId = swap(state.nightVictims.serialKillerTargetId);
      state.nightVictims.convertedWolfId = swap(state.nightVictims.convertedWolfId);
    }
    const na = state.nightActions;
    if (na) {
      na.cupidTargets = (na.cupidTargets || []).map(swap);
      na.guardTarget = swap(na.guardTarget);
      const wv = {};
      Object.entries(na.wolfVotes || {}).forEach(([k, v]) => {
        wv[swap(k)] = swap(v);
      });
      na.wolfVotes = wv;
      if (na.wolfLock) na.wolfLock.targetId = swap(na.wolfLock.targetId);
      na.wolfTarget = swap(na.wolfTarget);
      na.seerTarget = swap(na.seerTarget);
      na.detectiveTargets = (na.detectiveTargets || []).map(swap);
      na.witchSaveTarget = swap(na.witchSaveTarget);
      na.witchPoisonTarget = swap(na.witchPoisonTarget);
      na.spellcasterTarget = swap(na.spellcasterTarget);
      na.serialKillerTarget = swap(na.serialKillerTarget);
    }
    (state.logs || []).forEach((e) => {
      if (Array.isArray(e.refs)) e.refs = e.refs.map(swap);
    });
    syncPlayerFlags();
  }

  // Ghi lại mỗi người vắng mặt từ lúc nào
  function trackPresence() {
    state.players.forEach((p) => {
      if (isOnline(p)) offlineSince.delete(p.id);
      else if (!offlineSince.has(p.id)) offlineSince.set(p.id, Date.now());
    });
  }

  // Đổi điện thoại giữa ván thì vào lại bằng đúng tên cũ. Khóa màn hình vài chục giây chưa tính là đã đi:
  // nếu không, ai trùng tên mở app lên là chiếm luôn chỗ và xem được vai bí mật.
  function findSeatToReclaim(name) {
    trackPresence();
    const wanted = name.toLowerCase();
    const free = state.players.filter(
      (p) => !p.isDemo && offlineSince.has(p.id) && Date.now() - offlineSince.get(p.id) >= SEAT_HANDOVER_MS
    );
    const exact = free.find((p) => p.name.toLowerCase() === wanted);
    if (exact || / \d+$/.test(wanted)) return exact || null;
    // Người thứ hai tên "Nam" đã được đổi thành "Nam 2" nhưng máy mới của họ vẫn xưng là "Nam"
    const numbered = free.filter((p) => p.name.toLowerCase().replace(/ \d+$/, '') === wanted);
    return numbered.length === 1 ? numbered[0] : null;
  }

  // Hai người cùng tên thì Bot và bảng phiếu không phân biệt được: người vào sau thêm số
  function uniqueName(name, ownId) {
    const taken = new Set(state.players.filter((p) => p.id !== ownId).map((p) => p.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    const base = name.replace(/ \d+$/, '').slice(0, 17);
    for (let i = 2; ; i++) {
      const next = `${base} ${i}`;
      if (!taken.has(next.toLowerCase())) return next;
    }
  }

  function handleHostMessage(msg) {
    if (!state || !isHost || !msg) return;
    const { senderId, type } = msg;
    const payload = msg.payload || {};

    if (type === 'WW_AVATAR_GET') {
      if (session) sendAvatars(payload.refs);
      return;
    }

    if (type === 'WW_JOIN') {
      const cleanName = String(payload.name || 'Người chơi').trim().slice(0, 20) || 'Người chơi';
      const avatarId = payload.avatarId || getRandomAvatar(state.players.length);
      let player = byId(senderId);
      let changed = false;

      if ((state.kickedIds || []).includes(senderId)) {
        if (!payload.asked) {
          if (session) session.send('WW_KICKED', {}, senderId);
          return;
        }
        state.kickedIds = state.kickedIds.filter((id) => id !== senderId);
      }

      if (!player) {
        if (state.phase !== 'LOBBY') {
          const byName = findSeatToReclaim(cleanName);
          if (byName) {
            remapPlayerId(byName.id, senderId);
            if (payload.avatarId) byName.avatarId = payload.avatarId;
            // Mã của người này đổi thì sổ tay, đồng bọn, danh sách nạn nhân trên máy KHÁC cũng phải đổi theo
            sendAllSecrets();
            resyncPlayer(byName, true);
            state.players.forEach((p) => p.id !== byName.id && sendPendingPromptData(p));
            hooks.renderHost?.();
            return;
          }
          if (session) session.send('WW_STATE', getPublicState(state), senderId);
          return;
        }
        player = {
          id: senderId,
          name: uniqueName(cleanName, senderId),
          avatarId,
          ready: false,
          alive: true,
          isDemo: false,
          sheriff: false,
          silenced: false,
          shielded: false,
          roleId: null
        };
        state.players.push(player);
        if (autoRolesMode && state.players.length >= 5) {
          state.rolesConfig = getRecommendedRoles(state.players.length);
        }
        changed = true;
      } else if (state.phase === 'LOBBY') {
        const nextName = uniqueName(cleanName, senderId);
        if (player.name !== nextName || (payload.avatarId && player.avatarId !== payload.avatarId)) changed = true;
        player.name = nextName;
        if (payload.avatarId) player.avatarId = payload.avatarId;
      }

      resyncPlayer(player, changed);
      hooks.renderHost?.();
      return;
    }

    if (type === 'WW_RENAME') {
      const p = byId(senderId);
      if (p && state.phase === 'LOBBY') {
        p.name = uniqueName(String(payload.name || p.name).trim().slice(0, 20) || p.name, senderId);
        if (payload.avatarId) p.avatarId = payload.avatarId;
        syncStateToClients();
        hooks.renderHost?.();
      }
      return;
    }

    if (type === 'WW_READY') {
      const p = byId(senderId);
      if (p && state.phase === 'LOBBY') {
        p.ready = Boolean(payload.ready);
        syncStateToClients();
        hooks.renderHost?.();
      }
      return;
    }

    if (type === 'WW_LEAVE') {
      if (state.phase === 'LOBBY') {
        state.players = state.players.filter((x) => x.id !== senderId);
        if (autoRolesMode && state.players.length >= 5) {
          state.rolesConfig = getRecommendedRoles(state.players.length);
        }
        syncStateToClients();
        hooks.renderHost?.();
      }
      return;
    }

    // [B3] Khi đang tạm dừng: từ chối mọi thao tác chơi từ điện thoại
    if (state.isPaused) {
      return;
    }

    if (type === 'WW_CARD_ACK') {
      const p = state.cardCheck && payload.checkId === state.cardCheck.id ? byId(senderId) : null;
      if (!p || !p.alive || state.cardAcks[p.id]) return;
      state.cardAcks[p.id] = true;
      syncStateToClients();
      hooks.renderHost?.();
      maybeFinishCardCheck();
      return;
    }

    if ((type === 'WW_DAY_VOTE' || type === 'WW_VOTE') && state.phase === 'DAY') {
      // Chỉ nhận phiếu khi Bot đã mở bỏ phiếu, tránh phiếu bấm sớm bị xóa mất
      if (!state.flow || state.flow.key !== 'day') return;
      const voter = state.players.find((x) => x.id === senderId && x.alive);
      if (!voter) return;
      const tId = payload.targetId;
      const allowed = !Array.isArray(state.revoteCandidates) || state.revoteCandidates.includes(tId);
      if (
        tId === '__skip__' ||
        (allowed && state.players.some((x) => x.id === tId && x.alive && x.id !== senderId))
      ) {
        if (state.dayVotes[senderId] === tId) return;
        state.dayVotes[senderId] = tId;
        state.voteLockPaused = false;
        evaluateDayVotes();
        syncStateToClients();
        hooks.renderHost?.();
      }
      return;
    }

    if (type === 'WW_SHERIFF_VOTE' && state.phase === 'SHERIFF_ELECTION') {
      castSheriffVote(senderId, payload.targetId);
      return;
    }

    if (type === 'WW_SHERIFF_TRANSFER' && state.phase === 'SHERIFF_TRANSFER') {
      const heir = payload.targetId || null;
      if (senderId === state.sheriffId && (!heir || state.players.some((p) => p.id === heir && p.alive))) {
        resolveSheriffTransfer(heir);
      }
      return;
    }

    if (type === 'WW_WOLF_PICK') {
      handleHostNightOrHunterAction(senderId, { ...payload, step: 'werewolf' });
      return;
    }

    if (type === 'WW_HUNTER_PICK') {
      handleHostNightOrHunterAction(senderId, { ...payload, step: payload.step || 'hunter' });
      return;
    }

    if (type === 'WW_ACTION') {
      handleHostNightOrHunterAction(senderId, payload);
    }
  }

  // ==================== DAY VOTING ====================
  function _clearVoteLock() {
    if (state) state.voteLock = null;
    clearNamedTimer('voteLock');
  }

  function cancelVoteLock() {
    if (!state) return;
    _clearVoteLock();
    if (isHost && state.phase === 'DAY') {
      state.voteLockPaused = true;
      addLog('Đã tạm dừng đếm ngược chốt phiếu.', { icon: '⏸' });
      syncStateToClients();
      hooks.renderHost?.();
      hooks.syncHostCountdown?.();
    }
  }

  function resetDayVoteState() {
    _clearVoteLock();
    if (!state) return;
    state.voteLockPaused = false;
    state.revoteUsed = false;
    state.revoteCandidates = null;
    if (Object.keys(state.dayVotes || {}).length) state.lastDayVotes = state.dayVotes;
    state.dayVotes = {};
    state.dayDeadline = null;
    clearNamedTimer('dayDeadline');
    clearNamedTimer('dayWarn');
    clearNamedTimer('voteOffline');
  }

  function armDayDeadline({ resumed = false } = {}) {
    if (!state || !isHost || state.phase !== 'DAY' || !state.flow || state.flow.key !== 'day') return;
    const limit = Number(settingsOf().voteTimeLimit) || 0;
    if (!limit) {
      state.dayDeadline = null;
      return;
    }
    if (!state.dayDeadline) state.dayDeadline = { endsAt: Date.now() + limit * 1000, warned: false };
    if (resumed && state.dayDeadline.endsAt < Date.now() + DAY_RESUME_GRACE_MS) {
      state.dayDeadline.endsAt = Date.now() + DAY_RESUME_GRACE_MS;
    }
    const endsAt = state.dayDeadline.endsAt;
    const remMs = state.isPaused && typeof state.dayDeadline.pausedRemainingMs === 'number'
      ? state.dayDeadline.pausedRemainingMs
      : endsAt - Date.now();
    persistHost();
    armTimer('dayDeadline', remMs, () => {
      const cur = state.dayDeadline;
      if (!cur || cur.endsAt !== endsAt || state.phase !== 'DAY' || !state.flow || state.flow.key !== 'day') return;
      onDayDeadline();
    });
    if (limit >= 90 && !state.dayDeadline.warned) {
      armTimer('dayWarn', remMs - DAY_WARN_MS, () => {
        const cur = state.dayDeadline;
        if (!cur || cur.endsAt !== endsAt || state.phase !== 'DAY' || !state.flow || state.flow.key !== 'day') return;
        cur.warned = true;
        persistHost();
        setBotSpeech('Chỉ còn 30 giây nữa là hết giờ bỏ phiếu! Ai chưa bỏ phiếu thì nhanh tay lên!', { promptKey: 'vote_30s' });
      });
    }
  }

  function onDayDeadline() {
    if (!state || !isHost || state.phase !== 'DAY' || !state.flow || state.flow.key !== 'day') return;
    state.dayDeadline = null;
    _clearVoteLock();
    const tally = getDayVoteTally();
    addLog('⏰ Hết giờ bỏ phiếu — chốt theo phiếu hiện có.', { icon: '⏰' });

    settleVotes(tally);
  }

  function settleVotes(tally) {
    if (tally.leaderId && tally.isTie && settingsOf().tieRule === 'revote' && !state.revoteUsed) {
      startRevote(tally);
      return;
    }
    const target = tally.leaderId && !tally.isTie ? byId(tally.leaderId) : null;
    if (target && target.alive) lynchPlayer(target.id);
    else skipLynchToNight();
  }

  function startRevote(tally) {
    _clearVoteLock();
    state.revoteUsed = true;
    // Vòng 2 chỉ chọn giữa những người đang hòa (hoặc bỏ phiếu trắng)
    state.revoteCandidates = tiedIds(tally).filter((id) => id !== '__skip__');
    const names = tiedNames(tally);
    state.dayVotes = {};
    state.voteLockPaused = false;
    state.dayDeadline = null;
    addLog(`Hòa phiếu giữa ${joinNames(names)} — cả làng bỏ phiếu lại.`, { icon: '🤝' });
    try {
      _win.AudioEngine?.playVoteGavel?.();
    } catch (_) {}
    const only = state.revoteCandidates.length === 1 ? byId(state.revoteCandidates[0]) : null;
    if (only) {
      setBotSpeech(`${only.name} đang hòa với phiếu trắng! Cả làng bỏ phiếu lại: treo cổ ${only.name}, hay bỏ phiếu trắng?`, {
        promptKey: 'vote_tie_revote'
      });
      armDayDeadline();
      return;
    }
    setBotSpeech(
      narrate(
        'vote_tie_revote',
        { names: joinNames(names) },
        `Hòa phiếu giữa ${joinNames(names)}! Cả làng bỏ phiếu lại giữa những người đang hòa. Hòa nữa thì không ai bị treo cổ.`
      ),
      { promptKey: 'vote_tie_revote' }
    );
    armDayDeadline();
  }

  function armVoteLockTimer() {
    const lock = state && state.voteLock;
    if (!lock || state.phase !== 'DAY' || !state.flow || state.flow.key !== 'day') return;
    const endsAt = lock.endsAt;
    const remMs = state.isPaused && typeof lock.pausedRemainingMs === 'number'
      ? lock.pausedRemainingMs
      : Math.max(300, endsAt - Date.now());
    armTimer('voteLock', remMs, () => {
      const cur = state.voteLock;
      if (!cur || cur.endsAt !== endsAt || state.phase !== 'DAY' || !state.flow || state.flow.key !== 'day') return;
      if (cur.kind === 'lynch' && cur.targetId && byId(cur.targetId) && byId(cur.targetId).alive) {
        lynchPlayer(cur.targetId);
      } else {
        skipLynchToNight();
      }
    });
  }

  function tiedIds(tally) {
    return tally.entries.map(([tId]) => tId).filter((tId) => (tally.weights[tId] || 0) === tally.topVotes);
  }

  function tiedNames(tally) {
    return tiedIds(tally).map((tId) => (tId === '__skip__' ? 'phiếu trắng' : (byId(tId) || {}).name || '?'));
  }

  function isOnline(p) {
    return Boolean(p && (p.isDemo || !session || !session.isClientOnline || session.isClientOnline(p.id)));
  }

  function evaluateDayVotes() {
    if (!state || !isHost || state.phase !== 'DAY' || !state.flow || state.flow.key !== 'day') return;
    const realAlive = state.players.filter((p) => p.alive && !p.isDemo);
    if (realAlive.length === 0) return;
    const missing = realAlive.filter((p) => !state.dayVotes[p.id]);
    const allGone = missing.length > 0 && missing.length < realAlive.length && missing.every((p) => !isOnline(p));
    if (!allGone) clearNamedTimer('voteOffline');
    if (missing.length > 0 && !(allGone && absentWaited)) {
      if (state.voteLock) _clearVoteLock();
      if (allGone && !activeTimers.voteOffline) {
        armTimer('voteOffline', VOTE_OFFLINE_MS, () => {
          absentWaited = true;
          evaluateDayVotes();
          absentWaited = false;
          syncStateToClients();
          hooks.renderHost?.();
        });
      }
      return;
    }
    if (settingsOf().autoVoteLock === false) {
      if (state.voteLock) _clearVoteLock();
      return;
    }
    if (state.voteLockPaused) return;

    const tally = getDayVoteTally();
    if (!tally.leaderId) return;
    const prev = state.voteLock;
    let kind;
    let targetId = null;
    let text;

    let lockPromptKey = 'vote_all_done';
    if (tally.isTie && !state.revoteUsed && settingsOf().tieRule === 'revote') {
      startRevote(tally);
      return;
    }
    if (tally.isTie) {
      kind = 'skip';
      lockPromptKey = 'vote_tie_none';
      text = `Hòa phiếu${state.revoteUsed ? ' lần nữa' : ''}! Hôm nay không ai bị treo cổ. Bot sẽ chuyển sang đêm sau 8 giây — ai muốn đổi phiếu thì đổi ngay!`;
    } else if (tally.leaderId === '__skip__') {
      kind = 'skip';
      lockPromptKey = 'vote_all_skip';
      text = 'Phiếu trắng nhiều nhất! Hôm nay không ai bị treo cổ. Bot sẽ chuyển sang đêm sau 8 giây — ai muốn đổi phiếu thì đổi ngay!';
    } else {
      kind = 'lynch';
      targetId = tally.leaderId;
      lockPromptKey = 'vote_all_done';
      const leader = byId(targetId);
      text = `Tất cả đã bỏ phiếu! ${leader ? leader.name : ''} đang dẫn đầu với ${tally.topVotes} phiếu. Bot sẽ chốt sau 8 giây — ai muốn đổi phiếu thì đổi ngay!`;
    }

    state.voteLock = { endsAt: Date.now() + VOTE_LOCK_MS, kind, targetId };
    armVoteLockTimer();
    persistHost();
    if (!prev || prev.kind !== kind || prev.targetId !== targetId) {
      try {
        _win.AudioEngine?.playVoteGavel?.();
      } catch (_) {}
      setBotSpeech(text, { promptKey: lockPromptKey });
    }
  }

  // Quản Trò bấm chốt: theo đúng luật hòa phiếu trong Cài đặt, giống hệt khi Bot tự chốt
  // shown = kết quả đang hiện trong hộp xác nhận. Có người đổi phiếu trong lúc đó thì không chốt, phải hỏi lại.
  function finalizeVoteNow(shown) {
    if (!isHost || !state || state.phase !== 'DAY' || state.isPaused || !state.flow || state.flow.key !== 'day') return;
    const tally = getDayVoteTally();
    if (shown && voteOutcome(shown) !== voteOutcome(tally)) return 'changed';
    settleVotes(tally);
  }

  function voteOutcome(tally) {
    return tally.isTie ? `hòa:${tiedIds(tally).sort().join()}` : String(tally.leaderId || '');
  }

  // ==================== HOST GAME LOGIC ====================
  function startNewGame() {
    if (!isHost || !state || state.phase !== 'LOBBY') return;
    try {
      _win.AudioEngine?.unlock?.();
    } catch (_) {}
    clearHostTimers();

    const pool = [];
    for (const [roleId, count] of Object.entries(state.rolesConfig || {})) {
      for (let i = 0; i < (Number(count) || 0); i++) pool.push(roleId);
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    state.gameId = `ww_${Date.now()}`;
    state.elderLivesMap = {};
    state.players.forEach((p, idx) => {
      p.roleId = pool[idx] || 'villager';
      p.startRoleId = p.roleId;
      p.alive = true;
      p.sheriff = false;
      p.silenced = false;
      p.shielded = false;
      p.convertedReason = '';
      if (p.roleId === 'elder') state.elderLivesMap[p.id] = rules().ELDER_LIVES;
    });

    state.phase = 'ROLE_REVEAL';
    state.round = 0;
    state.nightNumber = 0;
    state.nightStep = null;
    state.lastGuardedId = null;
    state.seerLog = [];
    state.detectiveLog = [];
    state.cardCheck = null;
    state.cardAcks = {};
    state.privateNews = {};
    state.unrevealed = [];
    state.lovers = [];
    state.alphaWolfConvertUsed = false;
    state.witchPotions = { save: true, poison: true };
    state.witchState = { saveUsed: false, poisonUsed: false };
    state.nightActions = createNightActions();
    state.nightVictims = createNightVictims();
    state.silencedId = null;
    state.lastSilencedId = null;
    state.detectiveCheck = null;
    state.sheriffId = null;
    state.sheriffDone = false;
    state.sheriffVotes = {};
    state.pendingSheriffNext = null;
    state.lastWords = null;
    state.isPaused = false;
    state.pausedRemainingMs = 0;
    state.peacefulStreak = 0;
    resetDayVoteState();
    state.lastDayVotes = {};
    state.gameNo = (state.gameNo || 0) + 1;
    state.stepWatch = null;
    state.queuedHunterShot = null;
    state.pendingHunterId = null;
    state.pendingRevengeRole = null;
    state.pendingHunterNext = null;
    state.hunterQueue = [];
    state.winner = null;
    state.logs = [];
    state.logSeq = 0;
    state.deaths = {};
    state.lastDawnSummary = '';
    state._nightLastWordsDone = false;
    state._lynchLastWordsDone = false;
    state._nightDeadNames = [];
    state._lynchDeadNames = [];
    voteAllAnnounced = false;
    stepResolved = false;

    addLog('Ván chơi Ma Sói mới bắt đầu!', { icon: '🎬', phase: 'setup' });
    addLog(`Chia vai: ${state.players.map((p) => `${p.name} = ${roleNameOf(p)}`).join('; ')}`, {
      icon: '🃏',
      secret: true,
      phase: 'setup'
    });

    const st = settingsOf();
    if (JSON.stringify(st) !== JSON.stringify(DEFAULT_SETTINGS)) {
      const parts = [];
      if (st.voteTimeLimit) parts.push(`giới hạn bỏ phiếu ${st.voteTimeLimit} giây`);
      if (st.tieRule === 'none') parts.push('hòa phiếu thì không ai bị treo cổ');
      if (!st.autoVoteLock) parts.push('Quản Trò tự bấm chốt phiếu');
      if (st.nightPace !== 'normal') parts.push(`nhịp đêm ${NIGHT_PACE_CONFIG[st.nightPace].label.toLowerCase()}`);
      if (st.sheriffEnabled) parts.push('bật Trưởng Làng (1,5 phiếu)');
      if (st.lastWordsEnabled) parts.push(`Lời trăng trối ${st.lastWordsSeconds} giây`);
      if (st.revealOnDeath) parts.push('lật vai khi chết');
      if (st.storyTheme !== 'classic') parts.push(`cốt truyện: ${st.storyTheme}`);
      if (st.dynamicEvents) parts.push('lời dẫn biến thiên');
      if (st.campaignMode) parts.push('Đêm Liên Hoàn');
      if (parts.length) addLog(`Cài đặt ván: ${parts.join('; ')}.`, { icon: '⚙️', phase: 'setup' });
    }

    openCardCheck('role');
    setFlow('role_reveal');
    syncStateToClients();
    sendAllSecrets();
    hooks.renderHost?.();
    runCardCheckSpeech();
  }

  // ==================== CẢ LÀNG CÙNG XEM THẺ BÀI ====================
  // Ai cũng phải giữ thẻ và bấm "Đã xem", kể cả người không có gì mới. Nhờ vậy người vừa được
  // se duyên hay vừa hóa Sói biết ngay tin của mình mà không ai nhìn vào đoán ra được.
  function openCardCheck(kind) {
    state.cardSeq = (state.cardSeq || 0) + 1;
    state.cardCheck = { id: `${state.gameNo || 0}.${state.cardSeq}`, kind, spoken: false };
    state.cardAcks = {};
  }

  function cardWaitingPlayers() {
    if (!state || !state.cardCheck) return [];
    return state.players.filter((p) => p.alive && !p.isDemo && !state.cardAcks[p.id]);
  }

  function runCardCheckSpeech() {
    const kind = state.cardCheck.kind;
    const key = kind === 'role' ? 'game_start' : kind === 'lovers' ? 'lovers_check' : 'dawn_check';
    setBotSpeech(
      narrate(key),
      () => {
        if (!state.cardCheck || state.cardCheck.kind !== kind) return;
        state.cardCheck.spoken = true;
        persistHost();
        if (kind === 'dawn') armTimer('cardWait', DAWN_CARD_WAIT_MS, () => finishCardCheck());
        armTimer('cardRemind', CARD_REMIND_MS[kind], () => {
          if (cardWaitingPlayers().length) setBotSpeech(narrate('card_wait'), { promptKey: 'card_wait' });
        });
        maybeFinishCardCheck();
      },
      { promptKey: key }
    );
  }

  function maybeFinishCardCheck() {
    if (!state || !state.cardCheck || !state.cardCheck.spoken || cardWaitingPlayers().length > 0) return;
    if (state.cardCheck.kind !== 'dawn') return; // cả làng sắp phải nhắm mắt: Quản Trò bấm mới đi tiếp
    armTimer('cardWait', 900, () => finishCardCheck());
  }

  function finishCardCheck() {
    if (!state || !state.cardCheck) return;
    const kind = state.cardCheck.kind;
    clearHostTimers();
    state.cardCheck = null;
    state.cardAcks = {};
    if (kind === 'role') {
      beginNextNight();
    } else if (kind === 'lovers') {
      if (stepResolved || state.phase !== 'NIGHT' || state.nightStep !== 'card_check') return;
      stepResolved = true;
      closeNightStep('sleep_all');
    } else {
      proceedAfterDawnPhase();
    }
  }

  function skipCardCheck() {
    if (!isHost || !state || !state.cardCheck || state.isPaused) return;
    finishCardCheck();
  }

  // X → S: bỏ hẳn vai cũ, thành Ma Sói thường (L1 trong docs/LUAT-MA-SOI.md)
  function convertToWolf(conversion) {
    const p = byId(conversion && conversion.id);
    if (!p || isWolfRole(p.roleId)) return;
    const before = roleNameOf(p);
    p.roleId = 'werewolf';
    p.convertedReason = conversion.reason;
    addLog(`${p.name} (${before}) HÓA SÓI vì ${CONVERT_NOTE[conversion.reason] || 'lời nguyền'}.`, {
      icon: '🌘',
      secret: true
    });
  }

  const OLD_ROLE_LOST = 'Vai cũ mất tác dụng, từ giờ bạn thắng thua cùng bầy Sói.';

  // joinTonight: hóa Sói ngay Đêm 1 vì se duyên thì đi săn luôn đêm đó
  function newsOfTurned(conversion, joinTonight) {
    const why =
      conversion.reason === 'love'
        ? `Người yêu của bạn là ${(byId(conversion.by) || {}).name || '?'}, một Ma Sói, nên bạn cũng hóa Sói. Một người chết, người kia chết theo.`
        : conversion.reason === 'cursed'
        ? 'Đêm qua Sói cắn bạn và dòng máu Bán Sói đã thức tỉnh.'
        : 'Đêm qua Sói Đầu Đàn đã nguyền bạn.';
    return {
      tone: 'wolf',
      aboutLover: conversion.reason === 'love',
      title: '🐺 BẠN ĐÃ HÓA MA SÓI!',
      lines: [
        why,
        OLD_ROLE_LOST,
        joinTonight
          ? 'Lát nữa Bot gọi "Bầy Sói" thì mở mắt cùng đồng bọn.'
          : 'Từ đêm nay Bot gọi "Bầy Sói" thì mở mắt cùng đồng bọn.'
      ]
    };
  }

  function newsForPack(joinedNames) {
    return {
      tone: 'pack',
      title: `🐺 Bầy Sói có thêm: ${joinNames(joinedNames)}`,
      lines: ['Đồng bọn mới cũng đã được báo tên cả bầy.']
    };
  }

  // Tin riêng sau khi se duyên (Đêm 1)
  function buildLoversNews(conversions) {
    const news = {};
    const turned = new Map((conversions || []).map((c) => [c.id, c]));
    const joined = (conversions || []).map((c) => (byId(c.id) || {}).name || '?');
    state.players.forEach((p) => {
      const partner = byId(rules().partnerOf(state.lovers, p.id));
      if (turned.has(p.id)) {
        news[p.id] = newsOfTurned(turned.get(p.id), true);
      } else if (partner && isWolfRole(p.roleId)) {
        news[p.id] = {
          tone: 'love',
          aboutLover: true,
          title: `💘 Bạn được se duyên với ${partner.name}`,
          lines: [
            turned.has(partner.id)
              ? `Vì yêu bạn, ${partner.name} đã hóa Ma Sói và vào bầy.`
              : `${partner.name} cũng là Sói trong bầy.`,
            'Một người chết, người kia chết theo.'
          ]
        };
      } else if (partner) {
        news[p.id] = {
          tone: 'love',
          aboutLover: true,
          title: `💘 Bạn được se duyên với ${partner.name}`,
          lines: [
            'Một người chết, người kia chết theo.',
            `${partner.name} KHÔNG phải Ma Sói (yêu Sói thì bạn đã hóa Sói rồi).`,
            'Hai bạn giữ nguyên vai và phe của mình.'
          ]
        };
      } else if (joined.length && isWolfRole(p.roleId)) {
        news[p.id] = newsForPack(joined);
      } else {
        news[p.id] = {
          tone: 'none',
          title: '✅ Bạn không được se duyên',
          lines: [`Bạn vẫn là ${roleNameOf(p)}. Không có gì thay đổi.`]
        };
      }
    });
    return news;
  }

  // Tin riêng mỗi sáng
  function buildDawnNews(result, curseFailed) {
    const news = {};
    const turned = new Map(result.conversions.map((c) => [c.id, c]));
    const joined = result.conversions.map((c) => (byId(c.id) || {}).name || '?');
    state.players.forEach((p) => {
      if (!p.alive) return;
      if (turned.has(p.id)) {
        news[p.id] = newsOfTurned(turned.get(p.id), false);
        return;
      }
      if (isWolfRole(p.roleId) && joined.length) {
        news[p.id] = newsForPack(joined);
        return;
      }
      if (result.armorBroken.includes(p.id)) {
        news[p.id] = {
          tone: 'armor',
          title: '🛡️ Đêm qua Sói đã cắn bạn, giáp đã vỡ!',
          lines: ['Bạn vẫn sống. Lần sau bị Sói cắn là chết thật.']
        };
        return;
      }
      if (curseFailed && p.roleId === 'alpha_wolf') {
        news[p.id] = {
          tone: 'pack',
          title: '🩸 Lời nguyền đêm qua không thành',
          lines: ['Con mồi không hóa Sói vì lời nguyền. Bạn vẫn còn quyền Nguyền để dùng lại.']
        };
        return;
      }
      news[p.id] = {
        tone: 'none',
        title: '✅ Không có gì thay đổi',
        lines: [`Bạn vẫn là ${roleNameOf(p)}.`]
      };
    });
    return news;
  }

  // Hết ngày: dừng ở đây cho cả bàn bàn tán, Quản Trò bấm thì đêm mới xuống
  function openNightGate() {
    state.phase = 'DAY';
    setFlow('to_night');
    syncStateToClients();
    hooks.renderHost?.();
  }

  function startNight() {
    if (!isHost || !state || state.isPaused || !state.flow || state.flow.key !== 'to_night') return;
    beginNextNight();
  }

  function beginNextNight() {
    clearHostTimers();
    state.phase = 'NIGHT';
    state.nightNumber += 1;
    state.round = state.nightNumber;
    state.nightStep = null;
    state.silencedId = null;
    state.detectiveCheck = null;
    state.lastWords = null;
    state.cardCheck = null;
    state.cardAcks = {};
    state.privateNews = {};
    state.unrevealed = [];
    state.nightVictims = createNightVictims();
    state._dawnCheckDone = false;
    state._silencedAnnounced = false;
    state._nightLastWordsDone = false;
    state._lynchLastWordsDone = false;
    state._nightDeadNames = [];
    state._lynchDeadNames = [];
    resetDayVoteState();
    state.stepWatch = null;
    state.nightActions = createNightActions();
    syncPlayerFlags();
    voteAllAnnounced = false;
    stepResolved = false;
    addLog(`Đêm thứ ${state.nightNumber} bắt đầu.`, { icon: '🌙' });
    setFlow('night_intro');
    sendAllSecrets();
    runNightIntro();
  }

  function runNightIntro() {
    hooks.renderHost?.();
    const st = settingsOf();
    let introText = `Đêm thứ ${state.nightNumber}. ${narrate('night_start', { round: state.nightNumber })}`;

    if (state.nightNumber === 1 && st.campaignMode) {
      try {
        const campOpen = gd().getCampaignOpening?.({
          storyTheme: st.storyTheme,
          dynamicEvents: st.dynamicEvents,
          campaignMode: st.campaignMode
        });
        if (campOpen) introText = `${campOpen} ${introText}`;
      } catch (_) {}
    }

    setBotSpeech(
      introText,
      () => {
        armStepTimer(() => advanceNightStep(), 1000);
      },
      { promptKey: 'night_start' }
    );
  }

  function getActiveNightOrder(cfg, nightNum) {
    const night = nightNum !== undefined && nightNum !== null ? Number(nightNum) : (state && state.nightNumber) || 1;
    const order = rules().nightOrder(cfg || (state && state.rolesConfig) || {}, night);
    return cfg ? order : order.filter((step) => !isPubliclyGone(step));
  }

  // Ván "Lật vai khi chết": vai nào cả làng đã thấy chết thì khỏi gọi nữa, đêm ngắn hơn.
  // Vai biến mất vì hóa Sói thì vẫn phải gọi như thường, nếu không là lộ.
  function isPubliclyGone(step) {
    if (!state || !settingsOf().revealOnDeath) return false;
    if (['cupid', 'card_check', 'werewolf'].includes(step)) return false;
    return !aliveWithRole(step) && state.players.some((p) => !p.alive && p.roleId === step);
  }

  function advanceNightStep() {
    clearHostTimers();
    skipStepFloorOnce = false;
    if (!state || state.phase !== 'NIGHT') return;

    const order = getActiveNightOrder();
    const currentIndex = state.nightStep ? order.indexOf(state.nightStep) : -1;
    const nextStep = order[currentIndex + 1];

    if (!nextStep) {
      resolveNightAndStartDay();
      return;
    }

    state.nightStep = nextStep;
    stepResolved = false;
    setFlow('night_step');
    syncStateToClients();
    hooks.renderHost?.();
    runNightStepPrompt(nextStep);
  }

  // ----- Nhắc người chơi chưa thao tác -----
  function ensureWatch(key) {
    if (!state.stepWatch || state.stepWatch.key !== key) {
      state.stepWatch = { key, startedAt: Date.now(), level: 0 };
      persistHost();
    }
  }

  function stepWaitingPlayer() {
    if (!state) return null;
    if (state.phase === 'NIGHT' && state.flow && state.flow.key === 'night_step' && !stepResolved) {
      const step = state.nightStep;
      const na = state.nightActions;
      if (step === 'werewolf') {
        if (na.wolfFirstPickAt || na.wolfLock) return null;
        const real = aliveWolves().filter((w) => !w.isDemo);
        return real.find(isOnline) || real[0] || null;
      }
      if (step === 'seer' && na.seerInspected) return null;
      if (step === 'detective' && na.detectiveChecked) return null;
      if (step === 'card_check') return null;
      const p = state.players.find((x) => x.alive && x.roleId === step);
      return p && !p.isDemo ? p : null;
    }
    if (state.phase === 'HUNTER_REVENGE' && state.flow && state.flow.key === 'hunter_wait') {
      const h = byId(state.pendingHunterId);
      return h && !h.isDemo ? h : null;
    }
    return null;
  }

  function armReminders() {
    const watch = state && state.stepWatch;
    if (!watch) return;
    const key = watch.key;
    const isGone = (p) => Boolean(p) && !isOnline(p);
    const gone = watch.level > 0 && isGone(stepWaitingPlayer());
    if (gone || watch.level >= REMIND_AT_MS.length) {
      armTimer('remind', Math.max(3000, watch.startedAt + (gone ? STEP_OFFLINE_MS : STEP_GIVEUP_MS) - Date.now()), () => {
        const cur = state.stepWatch;
        const waiting = cur && cur.key === key ? stepWaitingPlayer() : null;
        if (!waiting) return;
        if (gone && !isGone(waiting)) {
          armReminders(); // vừa kết nối lại: cho thao tác như thường
          return;
        }
        addLog(`${waiting.name} không thao tác quá lâu nên Bot bỏ lượt.`, { icon: '⏭️', secret: state.phase === 'NIGHT' });
        if (state.phase === 'NIGHT') skipNightStep();
        else skipRevenge();
      });
      return;
    }
    armTimer('remind', Math.max(3000, watch.startedAt + REMIND_AT_MS[watch.level] - Date.now()), () => {
      const cur = state.stepWatch;
      if (!cur || cur.key !== key) return;
      const waiting = stepWaitingPlayer();
      if (waiting) {
        const step =
          state.phase === 'HUNTER_REVENGE'
            ? state.pendingRevengeRole === 'avenger'
              ? 'avenger'
              : 'hunter'
            : state.nightStep;
        const remindKey =
          step === 'hunter'
            ? 'hunter_trigger'
            : step === 'avenger'
            ? 'avenger_trigger'
            : step
            ? `call_${step}`
            : undefined;
        setBotSpeech(
          `${STEP_CALL_NAME[step] || 'Bạn'} ơi, hãy thao tác trên điện thoại của mình nhé!`,
          { promptKey: remindKey }
        );
      }
      cur.level += 1;
      persistHost();
      armReminders();
    });
  }

  // ----- Bầy Sói -----
  function wolfTally() {
    const alive = new Set(aliveWolves().map((w) => w.id));
    const tally = {};
    Object.entries(state.nightActions.wolfVotes || {}).forEach(([wId, tId]) => {
      if (alive.has(wId) && isValidPrey(tId)) tally[tId] = (tally[tId] || 0) + 1;
    });
    const max = Math.max(0, ...Object.values(tally));
    return { tally, max, topIds: Object.keys(tally).filter((id) => tally[id] === max && max > 0) };
  }

  function evaluateWolfVotes() {
    if (!state || state.phase !== 'NIGHT' || state.nightStep !== 'werewolf' || stepResolved) return;
    const na = state.nightActions;
    const wolves = aliveWolves();
    const real = wolves.filter((w) => !w.isDemo);
    if (real.length === 0) return;
    const leader = real.find((w) => isValidPrey(na.wolfVotes[w.id]));
    wolves
      .filter((w) => w.isDemo)
      .forEach((d) => {
        if (leader) na.wolfVotes[d.id] = na.wolfVotes[leader.id];
        else delete na.wolfVotes[d.id];
      });
    if (leader && !na.wolfFirstPickAt) na.wolfFirstPickAt = Date.now();
    const picks = wolves.map((w) => na.wolfVotes[w.id]);
    const agreed = picks.length > 0 && picks.every((t) => isValidPrey(t) && t === picks[0]) ? picks[0] : null;
    if (agreed) {
      if (!na.wolfLock || na.wolfLock.targetId !== agreed) {
        const canCurse =
          !state.alphaWolfConvertUsed && !na.curse && real.some((w) => w.roleId === 'alpha_wolf');
        na.wolfLock = { targetId: agreed, endsAt: Date.now() + (canCurse ? WOLF_LOCK_CURSE_MS : WOLF_LOCK_MS) };
      }
    } else {
      na.wolfLock = null;
    }
    persistHost();
    armWolfTimers();
    sendWolfSyncAll();
  }

  // Sói Đầu Đàn bật/tắt Nguyền ngay trong lượt săn, cả bầy đều thấy
  function setWolfCurse(player, on) {
    const na = state.nightActions;
    if (player.roleId !== 'alpha_wolf' || state.alphaWolfConvertUsed || na.curse === on) {
      sendWolfSync(player);
      return;
    }
    na.curse = on;
    if (na.wolfLock) na.wolfLock = { targetId: na.wolfLock.targetId, endsAt: Date.now() + WOLF_LOCK_MS };
    persistHost();
    armWolfTimers();
    sendWolfSyncAll();
  }

  function armWolfTimers() {
    if (!state || state.nightStep !== 'werewolf' || !state.flow || state.flow.key !== 'night_step' || stepResolved) return;
    const na = state.nightActions;
    const now = Date.now();
    if (na.wolfLock) {
      const lock = na.wolfLock;
      const lockRem = state.isPaused && typeof lock.pausedRemainingMs === 'number'
        ? lock.pausedRemainingMs
        : Math.max(400, lock.endsAt - now);
      armTimer('wolfLock', lockRem, () => {
        const cur = state.nightActions.wolfLock;
        if (!cur || cur.endsAt !== lock.endsAt) return;
        finishWerewolfStep(cur.targetId);
      });
    } else {
      clearNamedTimer('wolfLock');
    }
    if (na.wolfFirstPickAt) {
      if (!na.wolfNudged) {
        armTimer('wolfNudge', Math.max(400, na.wolfFirstPickAt + WOLF_NUDGE_MS - now), () => {
          const cur = state.nightActions;
          if (stepResolved || state.nightStep !== 'werewolf' || cur.wolfNudged || cur.wolfLock) return;
          cur.wolfNudged = true;
          persistHost();
          setBotSpeech('Bầy Sói ơi, hãy thống nhất chọn một con mồi nào!', { promptKey: 'wolf_nudge' });
        });
      }
      armTimer('wolfMajority', Math.max(400, na.wolfFirstPickAt + WOLF_MAJORITY_MS - now), () => {
        const cur = state.nightActions;
        if (stepResolved || state.nightStep !== 'werewolf' || state.flow.key !== 'night_step') return;
        if (cur.wolfLock) {
          finishWerewolfStep(cur.wolfLock.targetId);
          return;
        }
        const { topIds } = wolfTally();
        if (topIds.length === 0) return;
        const tied = topIds.length > 1;
        finishWerewolfStep(
          topIds[Math.floor(Math.random() * topIds.length)],
          tied
            ? 'Bầy Sói không thống nhất sau 75 giây, hòa phiếu nên Bot chọn ngẫu nhiên trong số bị chọn.'
            : 'Bầy Sói không thống nhất sau 75 giây, Bot chốt theo đa số.'
        );
      });
    }
  }

  function armSeerSafety() {
    if (!state || state.nightStep !== 'seer' || !state.flow || state.flow.key !== 'night_step' || stepResolved) return;
    const na = state.nightActions;
    if (!na.seerInspected || !na.seerResultAt) return;
    armTimer('seerSafety', Math.max(400, na.seerResultAt + SEER_SAFETY_MS - Date.now()), () => {
      if (stepResolved || state.nightStep !== 'seer' || state.flow.key !== 'night_step') return;
      addLog('Tiên Tri chưa bấm "xong" sau 12 giây — Bot tự đóng lượt.', { icon: '🔮', secret: true });
      finishSeerStep();
    });
  }

  function armDetectiveSafety() {
    if (!state || state.nightStep !== 'detective' || !state.flow || state.flow.key !== 'night_step' || stepResolved) return;
    const na = state.nightActions;
    if (!na.detectiveChecked || !na.detectiveResultAt) return;
    armTimer('detectiveSafety', Math.max(400, na.detectiveResultAt + DETECTIVE_SAFETY_MS - Date.now()), () => {
      if (stepResolved || state.nightStep !== 'detective' || state.flow.key !== 'night_step') return;
      addLog('Thám Tử chưa bấm "xong" sau 12 giây — Bot tự đóng lượt.', { icon: '🕵️‍♂️', secret: true });
      finishDetectiveStep();
    });
  }

  function runNightStepPrompt(step) {
    if (step === 'card_check') {
      runLoversCheckStep();
      return;
    }
    ensureWatch(`night${state.nightNumber}:${step}`);
    armReminders();
    if (step === 'cupid') runCupidStep();
    else if (step === 'guard') runGuardStep();
    else if (step === 'werewolf') runWerewolfStep();
    else if (step === 'serial_killer') runSerialKillerStep();
    else if (step === 'witch') runWitchStep();
    else if (step === 'seer') runSeerStep();
    else if (step === 'detective') runDetectiveStep();
    else if (step === 'spellcaster') runSpellcasterStep();
  }

  function shuffled(list) {
    const pool = [...list];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool;
  }

  function aliveWithRole(roleId) {
    return state.players.find((p) => p.alive && p.roleId === roleId) || null;
  }

  // Gọi một vai dậy. Vai đã chết, đã hóa Sói hoặc là bot thử nghiệm thì Bot vẫn gọi và chờ
  // một khoảng ngẫu nhiên rồi tự đóng lượt, để không ai đoán được vai đó còn hay mất.
  function callRole(step, actor, autoFinish) {
    setBotSpeech(
      narrate(`call_${step}`),
      () => {
        if (!actor || actor.isDemo) armStepTimer(autoFinish, fakeActDelay(step));
      },
      { promptKey: `call_${step}` }
    );
  }

  // Đóng lượt: tối thiểu phải đủ một nhịp để bấm nhanh hay chậm nghe đều như nhau
  function closeNightStep(key) {
    setFlow('night_step_done', { key });
    const startedAt = (state.stepWatch && state.stepWatch.startedAt) || 0;
    const wait = skipStepFloorOnce ? 0 : Math.max(0, startedAt + paceCfg().floorMs - Date.now());
    skipStepFloorOnce = false;
    const speakClose = () => {
      if (!state || state.phase !== 'NIGHT' || !state.flow || state.flow.key !== 'night_step_done') return;
      setBotSpeech(
        narrate(key),
        () => {
          armStepTimer(() => advanceNightStep(), 900 + Math.round(Math.random() * 700));
        },
        { promptKey: key }
      );
    };
    if (wait > 0) armStepTimer(speakClose, wait);
    else speakClose();
  }

  function claimStep(step) {
    if (stepResolved || !state || state.phase !== 'NIGHT' || state.nightStep !== step) return false;
    stepResolved = true;
    clearHostTimers();
    return true;
  }

  function runCupidStep() {
    const cupid = aliveWithRole('cupid');
    callRole('cupid', cupid, () =>
      finishCupidStep(
        cupid
          ? shuffled(state.players.filter((p) => p.alive))
              .slice(0, 2)
              .map((p) => p.id)
          : []
      )
    );
  }

  function finishCupidStep(targetIds) {
    if (!claimStep('cupid')) return;
    const valid = Array.isArray(targetIds)
      ? [...new Set(targetIds)].filter((id) => state.players.some((p) => p.id === id && p.alive)).slice(0, 2)
      : [];
    let conversions = [];
    if (valid.length === 2) {
      state.lovers = valid;
      state.nightActions.cupidTargets = valid;
      const [a, b] = valid.map(byId);
      addLog(`Thần Tình Yêu se duyên ${describe(a)} và ${describe(b)}.`, { icon: '💘', secret: true });
      conversions = rules().loveConversions(state.players, state.lovers);
      conversions.forEach(convertToWolf);
    } else {
      addLog('Thần Tình Yêu không se duyên cho ai.', { icon: '💘', secret: true });
    }
    state.privateNews = buildLoversNews(conversions);
    closeNightStep('sleep_cupid');
  }

  // Đêm 1, ngay sau Thần Tình Yêu: cả làng mở mắt xem thẻ. Ai hóa Sói vì yêu biết trước lượt bầy Sói.
  function runLoversCheckStep() {
    if (!state.cardCheck || state.cardCheck.kind !== 'lovers') openCardCheck('lovers');
    sendAllSecrets();
    syncStateToClients();
    hooks.renderHost?.();
    runCardCheckSpeech();
  }

  function runGuardStep() {
    const guard = aliveWithRole('guard');
    callRole('guard', guard, () => {
      const pick = guard ? shuffled(state.players.filter((p) => p.alive && p.id !== state.lastGuardedId))[0] : null;
      finishGuardStep(pick ? pick.id : null);
    });
  }

  function finishGuardStep(targetId) {
    if (!claimStep('guard')) return;
    state.nightActions.guardTarget = targetId || null;
    state.lastGuardedId = targetId || null;
    syncPlayerFlags();
    const t = targetId ? byId(targetId) : null;
    addLog(t ? `Bảo Vệ che chở ${describe(t)}.` : 'Bảo Vệ không che chở ai.', { icon: '🛡️', secret: true });
    closeNightStep('sleep_guard');
  }

  function runWerewolfStep() {
    const wolves = aliveWolves();
    const na = state.nightActions;
    const real = wolves.filter((w) => !w.isDemo);
    if (!na.wolfStartedAt) na.wolfStartedAt = Date.now();
    if (real.length) evaluateWolfVotes();
    callRole('werewolf', real[0] || null, () => {
      const prey = wolves.length ? shuffled(state.players.filter((p) => isValidPrey(p.id)))[0] : null;
      finishWerewolfStep(prey ? prey.id : null);
    });
  }

  function finishWerewolfStep(targetId, note) {
    if (!claimStep('werewolf')) return;
    const na = state.nightActions;
    na.wolfTarget = targetId || null;
    na.wolfLock = null;
    const t = targetId ? byId(targetId) : null;
    if (!t) na.curse = false;
    const votesText = Object.entries(na.wolfVotes || {})
      .filter(([wId]) => !(byId(wId) || {}).isDemo)
      .map(([wId, tId]) => `${(byId(wId) || {}).name || '?'} → ${(byId(tId) || {}).name || '?'}`)
      .join('; ');
    addLog(
      t
        ? `Bầy Sói chốt ${na.curse ? 'NGUYỀN' : 'cắn'} ${describe(t)}.${votesText ? ` Phiếu Sói: ${votesText}.` : ''}${note ? ` ${note}` : ''}`
        : 'Bầy Sói không cắn ai.',
      { icon: na.curse ? '🩸' : '🐺', secret: true }
    );
    closeNightStep('sleep_werewolf');
  }

  function killerTargets(killer) {
    const loverId = rules().partnerOf(state.lovers, killer.id); // đâm người yêu là tự sát nên không cho chọn
    return state.players.filter((p) => p.alive && p.id !== killer.id && p.id !== loverId);
  }

  function runSerialKillerStep() {
    const killer = aliveWithRole('serial_killer');
    callRole('serial_killer', killer, () => {
      const pick = killer ? shuffled(killerTargets(killer))[0] : null;
      finishSerialKillerStep(pick ? pick.id : null);
    });
  }

  function finishSerialKillerStep(targetId) {
    if (!claimStep('serial_killer')) return;
    state.nightActions.serialKillerTarget = targetId || null;
    const t = targetId ? byId(targetId) : null;
    addLog(t ? `Sát Nhân đâm ${describe(t)}.` : 'Sát Nhân không đâm ai.', { icon: '🗡️', secret: true });
    closeNightStep('sleep_serial_killer');
  }

  function runWitchStep() {
    const witch = aliveWithRole('witch');
    if (witch) sendWitchInfoTo(witch);
    callRole('witch', witch, () => finishWitchStep(null, null));
  }

  function finishWitchStep(saveTargetId, poisonTargetId) {
    if (!claimStep('witch')) return;
    const na = state.nightActions;
    const saved =
      saveTargetId &&
      state.witchPotions.save &&
      rules()
        .previewAttacks(nightRuleContext())
        .dying.some((d) => d.id === saveTargetId);
    if (saved) {
      na.witchSaveTarget = saveTargetId;
      state.witchPotions.save = false;
      addLog(`Phù Thủy dùng Bình Cứu cứu ${describe(byId(saveTargetId))}.`, { icon: '💚', secret: true });
    }
    const poisoned = poisonTargetId && state.witchPotions.poison ? byId(poisonTargetId) : null;
    if (poisoned) {
      na.witchPoisonTarget = poisoned.id;
      state.witchPotions.poison = false;
      addLog(`Phù Thủy dùng Bình Độc lên ${describe(poisoned)}.`, { icon: '☠️', secret: true });
    }
    syncPlayerFlags();
    if (!saved && !poisoned) addLog('Phù Thủy không dùng bình nào.', { icon: '🧪', secret: true });
    // Cố ý không phát tiếng bình thuốc ở loa chung: cả làng nghe được là lộ Phù Thủy vừa cứu hay vừa giết.
    closeNightStep('sleep_witch');
  }

  function runSeerStep() {
    const seer = aliveWithRole('seer');
    if (seer) sendSeerResultTo(seer);
    armSeerSafety();
    callRole('seer', seer, () => finishSeerStep());
  }

  function finishSeerStep() {
    if (!claimStep('seer')) return;
    closeNightStep('sleep_seer');
  }

  function runDetectiveStep() {
    const detective = aliveWithRole('detective');
    if (detective) sendDetectiveResultTo(detective);
    armDetectiveSafety();
    callRole('detective', detective, () => finishDetectiveStep());
  }

  function finishDetectiveStep() {
    if (!claimStep('detective')) return;
    closeNightStep('sleep_detective');
  }

  function runSpellcasterStep() {
    const caster = aliveWithRole('spellcaster');
    callRole('spellcaster', caster, () => {
      const pick = caster ? shuffled(state.players.filter((p) => p.alive && p.id !== state.lastSilencedId))[0] : null;
      finishSpellcasterStep(pick ? pick.id : null);
    });
  }

  function finishSpellcasterStep(targetId) {
    if (!claimStep('spellcaster')) return;
    state.nightActions.spellcasterTarget = targetId || null;
    const t = targetId ? byId(targetId) : null;
    addLog(t ? `Pháp Sư Câm khóa miệng ${describe(t)}.` : 'Pháp Sư Câm không khóa miệng ai.', {
      icon: '🤐',
      secret: true
    });
    closeNightStep('sleep_spellcaster');
  }

  // Quản Trò bấm bỏ qua: vai đó xem như không hành động
  function skipNightStep() {
    if (!isHost || !state || state.phase !== 'NIGHT' || !state.flow || state.flow.key !== 'night_step') return;
    if (state.isPaused) return;
    skipStepFloorOnce = true;
    if (state.nightStep === 'cupid') finishCupidStep([]);
    else if (state.nightStep === 'card_check') finishCardCheck();
    else if (state.nightStep === 'guard') finishGuardStep(null);
    else if (state.nightStep === 'werewolf') {
      // Sói đã chọn dở thì lấy theo đa số, chưa ai chọn thì đêm nay không cắn ai
      finishWerewolfStep(shuffled(wolfTally().topIds)[0] || null);
    } else if (state.nightStep === 'serial_killer') finishSerialKillerStep(null);
    else if (state.nightStep === 'witch') finishWitchStep(null, null);
    else if (state.nightStep === 'seer') finishSeerStep();
    else if (state.nightStep === 'detective') finishDetectiveStep();
    else if (state.nightStep === 'spellcaster') finishSpellcasterStep(null);
  }

  function handleHostNightOrHunterAction(senderId, payload) {
    const player = byId(senderId);
    if (!player || !payload || state.isPaused) return;
    const actionStep = payload.step || payload.role;

    if (state.phase === 'NIGHT') {
      if (!state.flow || state.flow.key !== 'night_step') return;
      if (payload.tag && payload.tag !== stepTag().tag) return; // gói tin của lượt cũ tới muộn

      if (state.nightStep === 'cupid' && actionStep === 'cupid' && player.alive && player.roleId === 'cupid') {
        const list = Array.isArray(payload.targetIds) ? payload.targetIds : [];
        if (list.length !== 2 || list[0] === list[1]) return;
        if (!list.every((id) => state.players.some((p) => p.id === id && p.alive))) return;
        finishCupidStep(list);
        return;
      }

      if (state.nightStep === 'guard' && actionStep === 'guard' && player.alive && player.roleId === 'guard') {
        const tId = payload.targetId || null;
        if (tId) {
          const guardTarget = state.players.find((p) => p.id === tId && p.alive);
          if (!guardTarget || tId === state.lastGuardedId) return;
        }
        finishGuardStep(tId);
        return;
      }

      if (state.nightStep === 'werewolf' && actionStep === 'werewolf' && player.alive && isWolfRole(player.roleId)) {
        if (typeof payload.curse === 'boolean' && !payload.targetId) {
          setWolfCurse(player, payload.curse);
          return;
        }
        const prey = isValidPrey(payload.targetId) ? byId(payload.targetId) : null;
        if (!prey) {
          sendWolfSync(player);
          return;
        }
        if (state.nightActions.wolfVotes[senderId] === prey.id) {
          sendWolfSync(player);
          return;
        }
        state.nightActions.wolfVotes[senderId] = prey.id;
        evaluateWolfVotes();
        return;
      }

      if (state.nightStep === 'seer' && actionStep === 'seer' && player.alive && player.roleId === 'seer') {
        if ((payload.action === 'inspect' || (!payload.done && payload.targetId)) && payload.targetId) {
          if (state.nightActions.seerInspected) {
            sendSeerResultTo(player); // bấm lại vì chưa thấy kết quả
            return;
          }
          const target = state.players.find((p) => p.id === payload.targetId && p.alive && p.id !== senderId);
          if (target) {
            state.nightActions.seerInspected = true;
            state.nightActions.seerResultAt = Date.now();
            state.nightActions.seerTarget = target.id;
            const isWolf = isWolfRole(target.roleId);
            state.seerLog.push({ night: state.nightNumber, targetId: target.id, isWolf });
            addLog(`Tiên Tri ${player.name} soi ${describe(target)}: ${isWolf ? 'LÀ SÓI' : 'không phải Sói'}.`, {
              icon: '🔮',
              secret: true
            });
            persistHost();
            sendSecretToPlayer(player);
            sendSeerResultTo(player);
            armSeerSafety();
          }
        } else if (payload.action === 'done' || payload.done === true) {
          finishSeerStep();
        }
        return;
      }

      if (
        state.nightStep === 'detective' &&
        actionStep === 'detective' &&
        player.alive &&
        player.roleId === 'detective'
      ) {
        if (payload.action === 'done' || payload.done === true) {
          finishDetectiveStep();
          return;
        }
        if (state.nightActions.detectiveChecked) {
          sendDetectiveResultTo(player);
          return;
        }
        const t1 = payload.target1Id || (Array.isArray(payload.targetIds) ? payload.targetIds[0] : null);
        const t2 = payload.target2Id || (Array.isArray(payload.targetIds) ? payload.targetIds[1] : null);
        if (!t1 || !t2 || t1 === t2 || t1 === senderId || t2 === senderId) return;
        const p1 = state.players.find((p) => p.id === t1 && p.alive);
        const p2 = state.players.find((p) => p.id === t2 && p.alive);
        if (!p1 || !p2) return;

        const sameTeam = getPlayerSide(p1.roleId) === getPlayerSide(p2.roleId);
        state.nightActions.detectiveChecked = true;
        state.nightActions.detectiveResultAt = Date.now();
        state.nightActions.detectiveTargets = [p1.id, p2.id];
        state.detectiveCheck = {
          target1Id: p1.id,
          target1Name: p1.name,
          target2Id: p2.id,
          target2Name: p2.name,
          target1: p1.name,
          target2: p2.name,
          sameTeam
        };
        state.detectiveLog.push({ night: state.nightNumber, aId: p1.id, bId: p2.id, same: sameTeam });
        addLog(
          `Thám Tử ${player.name} đối chiếu ${describe(p1)} và ${describe(p2)}: ${sameTeam ? 'CÙNG PHE' : 'KHÁC PHE'}.`,
          { icon: '🕵️‍♂️', secret: true }
        );
        persistHost();
        sendSecretToPlayer(player);
        sendDetectiveResultTo(player);
        armDetectiveSafety();
        return;
      }

      if (state.nightStep === 'witch' && actionStep === 'witch' && player.alive && player.roleId === 'witch') {
        const na = state.nightActions;
        const saveId = payload.saveTargetId || null;
        const poisonId = payload.poisonTargetId || null;
        const dying = rules().previewAttacks(nightRuleContext()).dying;
        if (saveId && !(state.witchPotions.save && dying.some((d) => d.id === saveId))) return;
        if (poisonId) {
          const okPoison = state.players.some((p) => p.id === poisonId && p.alive && p.id !== senderId);
          if (!state.witchPotions.poison || !okPoison || poisonId === saveId) return;
        }
        if (na.witchSaveTarget || na.witchPoisonTarget) return;
        finishWitchStep(saveId, poisonId);
        return;
      }

      if (
        state.nightStep === 'spellcaster' &&
        actionStep === 'spellcaster' &&
        player.alive &&
        player.roleId === 'spellcaster'
      ) {
        const tId = payload.targetId || null;
        if (tId) {
          const target = state.players.find((p) => p.id === tId && p.alive);
          if (!target) return;
          if (tId === state.lastSilencedId) {
            const hasOther = state.players.some((p) => p.alive && p.id !== state.lastSilencedId);
            if (hasOther) return;
          }
          finishSpellcasterStep(target.id);
        } else {
          finishSpellcasterStep(null);
        }
        return;
      }

      if (
        state.nightStep === 'serial_killer' &&
        actionStep === 'serial_killer' &&
        player.alive &&
        player.roleId === 'serial_killer'
      ) {
        const wanted = payload.targetId || null;
        if (wanted && !killerTargets(player).some((p) => p.id === wanted)) return;
        finishSerialKillerStep(wanted);
        return;
      }
    }

    if (
      state.phase === 'HUNTER_REVENGE' &&
      (actionStep === 'hunter' || actionStep === 'avenger') &&
      senderId === state.pendingHunterId
    ) {
      let targetId = payload.targetId || null;
      if (targetId) {
        const validShot = state.players.find((p) => p.id === targetId && p.alive && p.id !== senderId);
        if (!validShot) return;
      }
      if (!state.flow || state.flow.key !== 'hunter_wait') {
        state.queuedHunterShot = { hunterId: senderId, targetId };
        persistHost();
        return;
      }
      resolveHunterShot(targetId);
    }
  }

  // ==================== DEATHS, REVENGE, DAWN & LYNCH ====================
  function killPlayers(list, ctx = {}) {
    const phase = ctx.phase || 'night';
    const dead = [];
    const chain = [];
    const kill = (p, cause) => {
      p.alive = false;
      state.deaths[p.id] = { round: state.nightNumber, phase, cause };
      dead.push(p);
    };
    (list || []).forEach(({ id, cause }) => {
      const p = byId(id);
      if (p && p.alive) kill(p, cause);
    });
    if (!ctx.noChain) {
      rules()
        .chainDeaths(state.players, state.lovers, dead.map((p) => p.id))
        .forEach((c) => {
          const pair = { partner: byId(c.id), diedFor: byId(c.diedFor) };
          kill(pair.partner, 'lover');
          chain.push(pair);
          if (!ctx.quiet) {
            addLog(`${pair.partner.name} chết theo người yêu ${pair.diedFor.name}.`, { icon: '💔', phase: 'day' });
          }
        });
    }
    return { dead, chain };
  }

  function chainText(chain) {
    return chain.length > 0
      ? ` ${chain.map((d) => `${deadLabel(d.partner)} chết theo người yêu ${d.diedFor.name}!`).join(' ')}`
      : '';
  }

  function normalizeRevengeEntry(entry) {
    if (!entry) return null;
    if (typeof entry === 'string') return { id: entry, role: 'hunter' };
    return { id: entry.id, role: entry.role === 'avenger' ? 'avenger' : 'hunter' };
  }

  // Xếp hàng chờ trả thù. Pha chỉ đổi sang HUNTER_REVENGE khi Bot gọi tới tên, xem triggerHunterPrompt.
  function setupRevengeQueue(entries, nextAfter) {
    const normalized = (entries || []).map(normalizeRevengeEntry).filter(Boolean);
    if (!normalized.length) return;
    state.hunterQueue = normalized.slice(1);
    state.pendingHunterId = normalized[0].id;
    state.pendingRevengeRole = normalized[0].role;
    state.pendingHunterNext = nextAfter;
  }

  // Tên kèm vai nếu ván bật "Lật vai khi chết"
  function deadLabel(p) {
    return settingsOf().revealOnDeath ? `${p.name} (${roleNameOf(p)})` : p.name;
  }

  function resolveNightAndStartDay() {
    clearHostTimers();
    const na = state.nightActions;
    const result = rules().resolveNight(nightRuleContext());

    // ----- Ghi lại những gì đã xảy ra (chỉ hiện khi ván kết thúc) -----
    result.blocked.forEach((b) => {
      const who = describe(byId(b.id));
      const what = b.attack === 'wolf' ? 'bị Sói cắn' : 'bị Sát Nhân đâm';
      const why = b.by === 'guard' ? 'được Bảo Vệ che chở' : 'Sát Nhân không chết vì Sói cắn';
      addLog(`${who} ${what} nhưng sống sót: ${why}.`, { icon: '🛡️', secret: true });
    });
    if (result.savedId) {
      addLog(`${describe(byId(result.savedId))} đáng lẽ chết nhưng được Phù Thủy cứu sống.`, { icon: '💚', secret: true });
    }
    result.armorBroken.forEach((id) => {
      state.elderLivesMap[id] = 1;
      addLog(`Già Làng ${(byId(id) || {}).name} bị Sói cắn, vỡ giáp nhưng vẫn sống.`, { icon: '🧓', secret: true });
    });
    const curseFailed = Boolean(na.curse && na.wolfTarget && !result.curseSpent);
    if (curseFailed) {
      addLog('Lời nguyền của Sói Đầu Đàn không thành nên quyền Nguyền vẫn còn.', { icon: '🩸', secret: true });
    }

    // ----- Người chết, rồi mới tới người hóa Sói -----
    const { dead: deadPlayers, chain: loverDeaths } = killPlayers(
      result.deaths.filter((d) => d.cause !== 'lover'),
      { phase: 'night', quiet: true }
    );
    deadPlayers.forEach((p) => {
      const cause = state.deaths[p.id].cause;
      if (CAUSE_TEXT[cause]) addLog(`${describe(p)} ${CAUSE_TEXT[cause]} và chết trong đêm.`, { icon: '💀', secret: true });
    });
    // Thợ Săn xét theo vai lúc chết, trước khi có ai hóa Sói
    const hunters = deadPlayers.filter((p) => p.roleId === 'hunter');
    result.conversions.forEach(convertToWolf);
    if (result.curseSpent) state.alphaWolfConvertUsed = true;
    state.privateNews = buildDawnNews(result, curseFailed);

    state.nightVictims = {
      wolfTargetId: na.wolfTarget || null,
      witchSaveTargetId: result.savedId,
      witchPoisonTargetId: na.witchPoisonTarget || null,
      serialKillerTargetId: na.serialKillerTarget || null,
      convertedWolfId: result.conversions[0] ? result.conversions[0].id : null
    };
    state.peacefulStreak = deadPlayers.length === 0 ? (state.peacefulStreak || 0) + 1 : 0;

    // ----- Khóa miệng: tính theo người được chọn đêm nay, kể cả khi người đó đã chết -----
    const silenced = na.spellcasterTarget ? byId(na.spellcasterTarget) : null;
    state.lastSilencedId = na.spellcasterTarget || null;
    state.silencedId = silenced && silenced.alive ? silenced.id : null;
    if (state.silencedId) {
      addLog(`${silenced.name} bị Pháp Sư Câm khóa miệng hôm nay.`, { icon: '🤐', phase: 'day' });
    }
    syncPlayerFlags();

    try {
      _win.AudioEngine?.playRoosterDawn?.();
    } catch (_) {}

    // ----- Lời báo sáng -----
    const aliveCount = state.players.filter((p) => p.alive).length;
    const data = { promptKey: 'morning_peaceful' };
    if (deadPlayers.length === 0) {
      data.text = narrate('morning_peaceful', {
        aliveCount,
        peacefulStreak: state.peacefulStreak,
        round: state.nightNumber
      });
      state.lastDawnSummary = '☀️ Đêm qua bình yên, không ai chết.';
      addLog('Đêm qua bình yên, không ai chết.', { icon: '☀️', phase: 'day' });
    } else {
      const names = deadPlayers.map(deadLabel).join(', ');
      const chainMsg = chainText(loverDeaths);
      const st = settingsOf();
      const coupleOnly = loverDeaths.length > 0 && deadPlayers.length === 2;
      state.unrevealed = deadPlayers.map((p) => p.id);
      state.lastDawnSummary = '';
      data.promptKey = 'morning_deaths_intro';
      data.teaser = 'Trời đã sáng, đêm qua ngôi làng đã xảy ra biến cố đau thương. Người thiệt mạng là...';
      data.text = `${narrate('morning_deaths', {
        deadNames: deadPlayers.map(deadLabel),
        names,
        deadCount: deadPlayers.length,
        aliveCount,
        round: state.nightNumber,
        // Câu riêng cho cặp đôi chỉ nêu tên 2 người, có thêm người khác chết thì dùng câu liệt kê đủ
        loverSuicide: coupleOnly,
        loverNames: loverDeaths.length ? joinNames([loverDeaths[0].partner.name, loverDeaths[0].diedFor.name]) : ''
      })}${st.dynamicEvents && coupleOnly ? '' : chainMsg}`;
      data.summary = `💀 Đêm qua ${deadPlayers.length} người chết: ${names}.${chainMsg}`;
      data.logs = [{ icon: '💀', text: `Đêm qua ${deadPlayers.length} người chết: ${names}.${chainMsg}` }];
    }

    resetDayVoteState();
    state.stepWatch = null;
    state._nightDeadNames = deadPlayers.map((p) => p.name);
    state._nightLastWordsDone = false;
    voteAllAnnounced = false;
    state.phase = 'DAY';
    setupRevengeQueue(hunters.map((p) => ({ id: p.id, role: 'hunter' })), 'DAY');
    setFlow('dawn', data);
    hooks.renderHost?.();
    speakDawn(data);
  }

  function speakDawn(data) {
    if (data.teaser) speakWithReveal(data, afterDawnAnnouncement);
    else {
      sendAllSecrets();
      setBotSpeech(data.text, afterDawnAnnouncement, { promptKey: data.promptKey });
    }
  }

  function afterDawnAnnouncement() {
    if (!state) return;
    if (state.pendingHunterId) {
      triggerHunterPrompt();
      return;
    }
    proceedAfterDawnPhase();
  }

  // Sau bình minh: Thợ Săn xong → xét thắng → cả làng xem thẻ → trao/bầu Trưởng Làng → trăng trối → mở bỏ phiếu
  function proceedAfterDawnPhase() {
    if (!state || !isHost) return;
    if (checkWinCondition()) return;

    if (!state._dawnCheckDone && rules().needsDawnCheck(state.rolesConfig)) {
      state._dawnCheckDone = true;
      openCardCheck('dawn');
      state.phase = 'CARD_CHECK';
      setFlow('card_check');
      sendAllSecrets();
      syncStateToClients();
      hooks.renderHost?.();
      runCardCheckSpeech();
      return;
    }

    const st = settingsOf();
    const sheriffPlayer = state.sheriffId ? byId(state.sheriffId) : null;
    if (st.sheriffEnabled && state.sheriffId && sheriffPlayer && !sheriffPlayer.alive) {
      triggerSheriffTransfer('DAY');
      return;
    }

    if (state.nightNumber === 1 && st.sheriffEnabled && !state.sheriffDone) {
      startSheriffElection();
      return;
    }

    if (
      Array.isArray(state._nightDeadNames) &&
      state._nightDeadNames.length > 0 &&
      st.lastWordsEnabled &&
      !state._nightLastWordsDone
    ) {
      state._nightLastWordsDone = true;
      startLastWords(state._nightDeadNames, 'DAY');
      return;
    }

    state.phase = 'DAY';
    resetDayVoteState();
    voteAllAnnounced = false;
    setFlow('day');
    armDayDeadline();
    // Chủ đề kể chuyện có câu mở ngày riêng, chế độ cổ điển dùng câu chuẩn
    const themed = st.storyTheme !== 'classic' || st.dynamicEvents;
    const opening = themed
      ? narrate('vote_start', { aliveCount: state.players.filter((p) => p.alive).length })
      : narrate('day_start');
    const silenced = state.silencedId ? byId(state.silencedId) : null;
    if (silenced && silenced.alive && !state._silencedAnnounced) {
      state._silencedAnnounced = true;
      setBotSpeech(`${narrate('night_silenced', { silencedName: silenced.name })} ${opening}`, {
        promptKey: 'night_silenced',
        followUpKeys: ['day_start']
      });
    } else {
      setBotSpeech(opening, { promptKey: 'day_start' });
    }
  }

  // [G1 + G2] Luồng sau treo cổ: Xong Thợ Săn/Kẻ Báo Thù -> checkWinCondition -> SHERIFF_TRANSFER -> LAST_WORDS -> beginNextNight
  function proceedAfterLynchPhase() {
    if (!state || !isHost) return;
    if (checkWinCondition()) return;

    const st = settingsOf();
    const sheriffPlayer = state.sheriffId ? byId(state.sheriffId) : null;
    if (st.sheriffEnabled && state.sheriffId && sheriffPlayer && !sheriffPlayer.alive) {
      triggerSheriffTransfer('NEXT_NIGHT');
      return;
    }

    if (
      Array.isArray(state._lynchDeadNames) &&
      state._lynchDeadNames.length > 0 &&
      st.lastWordsEnabled &&
      !state._lynchLastWordsDone
    ) {
      state._lynchLastWordsDone = true;
      startLastWords(state._lynchDeadNames, 'NEXT_NIGHT');
      return;
    }

    openNightGate();
  }

  function triggerHunterPrompt() {
    const actor = byId(state.pendingHunterId);
    if (!actor) {
      afterHunterResolved(state.pendingHunterNext);
      return;
    }
    const role = state.pendingRevengeRole === 'avenger' ? 'avenger' : 'hunter';
    state.pendingRevengeRole = role;
    state.phase = 'HUNTER_REVENGE';

    setFlow('hunter_wait');
    const queued = state.queuedHunterShot;
    state.queuedHunterShot = null;
    if (queued && queued.hunterId === actor.id) {
      const ok = !queued.targetId || state.players.some((p) => p.id === queued.targetId && p.alive && p.id !== actor.id);
      if (ok) {
        resolveHunterShot(queued.targetId || null);
        return;
      }
    }
    ensureWatch(`revenge${Object.keys(state.deaths || {}).length}`);
    armReminders();
    hooks.renderHost?.();

    const speech =
      role === 'avenger'
        ? narrate(
            'avenger_trigger',
            { name: actor.name },
            `Khoan đã! ${actor.name} là Kẻ Báo Thù! Xin mời ${actor.name} chọn 1 người để kéo theo chết chung trên điện thoại!`
          )
        : narrate(
            'hunter_trigger',
            { name: actor.name },
            `Khoan đã! ${actor.name} là Thợ Săn. Xin mời ${actor.name} hô bắn rồi bấm tên người bị bắn trên điện thoại của mình!`
          );

    setBotSpeech(
      speech,
      () => {
        if (actor.isDemo) {
          armStepTimer(() => resolveHunterShot(null), 1800);
        }
      },
      { promptKey: role === 'avenger' ? 'avenger_trigger' : 'hunter_trigger' }
    );
  }

  function resolveHunterShot(targetId) {
    clearHostTimers();
    if (!state || state.phase !== 'HUNTER_REVENGE' || !state.flow || state.flow.key !== 'hunter_wait') return;
    const actor = byId(state.pendingHunterId);
    const nextAfter = state.pendingHunterNext;
    const actorName = actor ? actor.name : '';
    const revengeRole = state.pendingRevengeRole === 'avenger' ? 'avenger' : 'hunter';
    state.pendingHunterId = null;
    state.pendingRevengeRole = null;

    let text;
    let promptKey;
    const target = targetId ? state.players.find((p) => p.id === targetId && p.alive) : null;
    if (target) {
      try {
        _win.AudioEngine?.playHunterShot?.();
      } catch (_) {}
      const cause = revengeRole === 'avenger' ? 'avenger' : 'hunter';
      if (revengeRole === 'avenger') {
        addLog(`Kẻ Báo Thù ${actorName} kéo theo ${deadLabel(target)} chết chung!`, { icon: '⚔️' });
      } else {
        addLog(`Thợ Săn ${actorName} bắn hạ ${deadLabel(target)}!`, { icon: '🏹' });
      }
      const { dead, chain } = killPlayers([{ id: target.id, cause }], { phase: 'day' });

      const deadTargetList = nextAfter === 'NEXT_NIGHT' ? '_lynchDeadNames' : '_nightDeadNames';
      if (!Array.isArray(state[deadTargetList])) state[deadTargetList] = [];
      dead.forEach((p) => {
        if (!state[deadTargetList].includes(p.name)) state[deadTargetList].push(p.name);
      });

      dead
        .filter((p) => p.roleId === 'hunter')
        .forEach((p) => {
          const exists = (state.hunterQueue || []).some((item) => (typeof item === 'string' ? item === p.id : item.id === p.id));
          if (!exists) state.hunterQueue.push({ id: p.id, role: 'hunter' });
        });

      const cm = chainText(chain);
      if (revengeRole === 'avenger') {
        promptKey = 'avenger_pull';
        text = `${narrate(
          'avenger_pull',
          { name: actorName, targetName: target.name },
          `Kẻ Báo Thù ra tay! ${actorName} đã kéo theo ${deadLabel(target)} chết chung!`
        )}${cm}`;
        state.lastDawnSummary += ` ⚔️ Kẻ Báo Thù kéo theo ${deadLabel(target)}.${cm}`;
      } else {
        promptKey = 'hunter_shot';
        text = `${narrate(
          'hunter_pull',
          { name: actorName, targetName: target.name },
          `Đoàng! Thợ Săn ${actorName} đã bắn hạ ${deadLabel(target)} trước khi ngã xuống!`
        )}${cm}`;
        state.lastDawnSummary += ` 🏹 Thợ Săn bắn hạ ${deadLabel(target)}.${cm}`;
      }
    } else if (revengeRole === 'avenger') {
      promptKey = 'avenger_skip';
      addLog(`Kẻ Báo Thù ${actorName} không kéo theo ai.`, { icon: '⚔️' });
      text = `Kẻ Báo Thù ${actorName} quyết định không kéo theo ai.`;
    } else {
      promptKey = 'hunter_skip';
      addLog(`Thợ Săn ${actorName} quyết định không bắn ai.`, { icon: '🏹' });
      text = `Thợ Săn ${actorName} quyết định không bắn ai.`;
    }

    setFlow('after_hunter', { next: nextAfter, text, promptKey });
    hooks.renderHost?.();
    setBotSpeech(text, () => afterHunterResolved(nextAfter), { promptKey });
  }

  function skipRevenge() {
    if (!isHost || !state || state.phase !== 'HUNTER_REVENGE' || state.isPaused) return;
    resolveHunterShot(null);
  }

  function afterHunterResolved(nextAfter) {
    if (!state) return;
    state.pendingHunterNext = nextAfter;
    if (Array.isArray(state.hunterQueue) && state.hunterQueue.length > 0) {
      const nextEntry = normalizeRevengeEntry(state.hunterQueue.shift());
      if (nextEntry && nextEntry.id) {
        state.pendingHunterId = nextEntry.id;
        state.pendingRevengeRole = nextEntry.role;
        triggerHunterPrompt();
        return;
      }
    }
    state.pendingHunterNext = null;
    state.pendingRevengeRole = null;
    if (nextAfter === 'NEXT_NIGHT') {
      proceedAfterLynchPhase();
    } else {
      proceedAfterDawnPhase();
    }
  }

  // ==================== SHERIFF ELECTION & TRANSFER [G1] ====================
  function startSheriffElection() {
    if (!isHost || !state) return;
    state.phase = 'SHERIFF_ELECTION';
    state.sheriffVotes = {};
    setFlow('sheriff_election');
    syncStateToClients();
    hooks.renderHost?.();
    setBotSpeech(
      narrate(
        'sheriff_election_start',
        {},
        'Đã đến lúc bầu Trưởng Làng! Mọi người hãy chọn ứng cử viên trên điện thoại, Trưởng Làng sẽ nắm giữ 1,5 phiếu quyền lực.'
      ),
      { promptKey: 'sheriff_election' }
    );
    armSheriffWait();
  }

  function getSheriffVoteTally() {
    const counts = {};
    Object.entries((state && state.sheriffVotes) || {}).forEach(([vId, tId]) => {
      const voter = byId(vId);
      if (!voter || !voter.alive) return;
      counts[tId] = (counts[tId] || 0) + 1;
    });
    const candidates = Object.entries(counts)
      .filter(([tId]) => tId !== '__skip__')
      .sort((a, b) => b[1] - a[1]);
    const topVotes = candidates[0] ? candidates[0][1] : 0;
    const leaders = candidates.filter(([, c]) => c === topVotes && topVotes > 0).map(([id]) => id);
    return { counts, candidates, topVotes, leaders, isTie: leaders.length > 1 };
  }

  function evaluateSheriffVotes() {
    if (!isHost || !state || state.phase !== 'SHERIFF_ELECTION') return;
    const realAlive = state.players.filter((p) => p.alive && !p.isDemo);
    if (realAlive.length === 0) return;
    const allDone = realAlive.every((p) => Boolean(state.sheriffVotes[p.id]));
    if (allDone) settleSheriffVotes();
  }

  function settleSheriffVotes() {
    const tally = getSheriffVoteTally();
    if (tally.leaders.length === 1) {
      assignSheriffDirect(tally.leaders[0]);
    } else if (tally.leaders.length === 0) {
      skipSheriffElection();
    } else {
      // Hòa thì Bot bốc thăm, không bắt cả làng chờ người ra bấm laptop
      const tiedStr = joinNames(tally.leaders.map((id) => (byId(id) || {}).name || '?'));
      addLog(`Bầu Trưởng Làng hòa phiếu giữa ${tiedStr}, Bot bốc thăm.`, { icon: '🎲' });
      assignSheriffDirect(shuffled(tally.leaders)[0]);
    }
  }

  function armSheriffWait() {
    armTimer('sheriffWait', SHERIFF_WAIT_MS, () => {
      if (state.phase === 'SHERIFF_ELECTION' && state.flow.key === 'sheriff_election') settleSheriffVotes();
      else if (state.phase === 'SHERIFF_TRANSFER' && state.flow.key === 'sheriff_transfer') resolveSheriffTransfer(null);
    });
  }

  function castSheriffVote(voterId, targetId) {
    if (!isHost || !state || state.phase !== 'SHERIFF_ELECTION' || state.isPaused) return;
    if (!state.flow || state.flow.key !== 'sheriff_election') return;
    const voter = state.players.find((p) => p.id === voterId && p.alive);
    if (!voter) return;
    if (targetId !== '__skip__' && !state.players.some((p) => p.id === targetId && p.alive)) return;
    if (state.sheriffVotes[voterId] === targetId) return;
    state.sheriffVotes[voterId] = targetId;
    evaluateSheriffVotes();
    if (state && state.phase === 'SHERIFF_ELECTION') {
      syncStateToClients();
      hooks.renderHost?.();
    }
  }

  function assignSheriffDirect(targetId) {
    if (!isHost || !state || state.isPaused) return;
    const target = state.players.find((p) => p.id === targetId && p.alive);
    if (!target) return;
    clearHostTimers();
    state.sheriffId = target.id;
    state.sheriffDone = true;
    state.sheriffVotes = {};
    state.phase = 'DAY'; // đóng bảng bầu trên mọi điện thoại ngay, tránh bấm bầu lại
    syncPlayerFlags();
    addLog(`🎖️ ${target.name} được bầu làm Trưởng Làng (1,5 phiếu)!`, { icon: '🎖️' });
    const text = narrate(
      'sheriff_elected',
      { name: target.name },
      `Chúc mừng ${target.name} đã được cả làng tin tưởng bầu làm Trưởng Làng, nắm giữ 1,5 phiếu quyền lực!`
    );
    setFlow('after_sheriff_election', { text, promptKey: 'sheriff_elected' });
    syncStateToClients();
    hooks.renderHost?.();
    setBotSpeech(text, () => proceedAfterDawnPhase(), { promptKey: 'sheriff_elected' });
  }

  function skipSheriffElection() {
    if (!isHost || !state || state.isPaused) return;
    clearHostTimers();
    state.sheriffId = null;
    state.sheriffDone = true;
    state.sheriffVotes = {};
    state.phase = 'DAY';
    syncPlayerFlags();
    addLog('🎖️ Không bầu Trưởng Làng trong ván này.', { icon: '🎖️' });
    const text = narrate('sheriff_skipped', {}, 'Cả làng quyết định không bầu Trưởng Làng.');
    setFlow('after_sheriff_election', { text, promptKey: 'sheriff_skipped' });
    syncStateToClients();
    hooks.renderHost?.();
    setBotSpeech(text, () => proceedAfterDawnPhase(), { promptKey: 'sheriff_skipped' });
  }

  function triggerSheriffTransfer(nextAction) {
    if (!isHost || !state) return;
    const sheriff = state.sheriffId ? byId(state.sheriffId) : null;
    state.phase = 'SHERIFF_TRANSFER';
    state.pendingSheriffNext = nextAction || 'DAY';
    setFlow('sheriff_transfer', { nextAction: state.pendingSheriffNext });
    syncStateToClients();
    hooks.renderHost?.();

    const sheriffName = sheriff ? sheriff.name : 'Trưởng Làng';
    setBotSpeech(
      narrate(
        'sheriff_transfer_prompt',
        { name: sheriffName },
        `Trưởng Làng ${sheriffName} đã ngã xuống! Hãy trao lại huy hiệu Trưởng Làng cho một người còn sống.`
      ),
      () => {
        if (!sheriff || sheriff.isDemo) {
          const alive = state.players.filter((p) => p.alive);
          const pick = alive[Math.floor(Math.random() * alive.length)];
          armStepTimer(() => resolveSheriffTransfer(pick ? pick.id : null), 1500);
        }
      },
      { promptKey: 'sheriff_transfer_prompt' }
    );
    armSheriffWait();
  }

  function resolveSheriffTransfer(targetId) {
    if (!isHost || !state || state.phase !== 'SHERIFF_TRANSFER' || state.isPaused) return;
    clearHostTimers();
    const nextAction = state.pendingSheriffNext || 'DAY';
    state.pendingSheriffNext = null;
    state.phase = 'DAY'; // người vừa nhận huy hiệu không được thấy bảng "trao lại huy hiệu"
    const target = targetId ? state.players.find((p) => p.id === targetId && p.alive) : null;
    let text;
    let promptKey;
    if (target) {
      state.sheriffId = target.id;
      promptKey = 'sheriff_transfer';
      addLog(`🎖️ Huy hiệu Trưởng Làng được trao lại cho ${target.name}!`, { icon: '🎖️' });
      text = narrate(
        'sheriff_transfer',
        { name: target.name },
        `Trưởng Làng trước khi ngã xuống đã trao lại huy hiệu quyền lực cho ${target.name}!`
      );
    } else {
      state.sheriffId = null;
      promptKey = 'sheriff_transfer_none';
      addLog('🎖️ Huy hiệu Trưởng Làng bị hủy bỏ.', { icon: '🎖️' });
      text = narrate('sheriff_transfer_none', {}, 'Huy hiệu Trưởng Làng đã bị hủy bỏ.');
    }
    syncPlayerFlags();
    setFlow('after_sheriff_transfer', { nextAction, text, promptKey });
    syncStateToClients();
    hooks.renderHost?.();
    setBotSpeech(
      text,
      () => {
        if (nextAction === 'NEXT_NIGHT') proceedAfterLynchPhase();
        else proceedAfterDawnPhase();
      },
      { promptKey }
    );
  }

  // ==================== LAST WORDS [G2] ====================
  function startLastWords(names, nextAction) {
    if (!isHost || !state) return;
    const namesArr = (Array.isArray(names) ? names : [names]).filter(Boolean);
    const durationMs = Math.max(5000, (Number(settingsOf().lastWordsSeconds) || 25) * 1000);
    state.phase = 'LAST_WORDS';
    state.lastWords = {
      names: namesArr,
      durationMs,
      endsAt: Date.now() + durationMs,
      nextAction: nextAction || 'DAY'
    };
    setFlow('last_words', { names: namesArr, nextAction: state.lastWords.nextAction });
    syncStateToClients();
    hooks.renderHost?.();

    const namesStr = joinNames(namesArr);
    const speech = narrate(
      'last_words',
      { name: namesStr, names: namesStr },
      `Trước khi rời cuộc chơi, ${namesStr} có ${Math.round(durationMs / 1000)} giây nói lời trăng trối cuối cùng!`
    );
    setBotSpeech(speech, { promptKey: 'last_words' });
    armTimer('lastWords', durationMs, () => skipLastWords());
  }

  function skipLastWords() {
    if (!isHost || !state || state.phase !== 'LAST_WORDS' || state.isPaused) return;
    clearNamedTimer('lastWords');
    const nextAction =
      (state.lastWords && state.lastWords.nextAction) ||
      (state.flow && state.flow.data && state.flow.data.nextAction) ||
      'DAY';
    state.lastWords = null;
    if (nextAction === 'NEXT_NIGHT') {
      proceedAfterLynchPhase();
    } else {
      proceedAfterDawnPhase();
    }
  }

  // ==================== LYNCH & SKIP ====================
  function lynchPlayer(targetId) {
    if (!state || state.phase !== 'DAY' || !state.flow || state.flow.key !== 'day' || state.isPaused) return;
    const target = state.players.find((p) => p.id === targetId && p.alive);
    if (!target) return;
    clearHostTimers();

    try {
      _win.AudioEngine?.playVoteGavel?.();
      _win.SceneFX?.flash?.('rgba(244, 63, 94, 0.18)');
    } catch (_) {}

    const votesText = describeDayVotes();
    resetDayVoteState();
    addLog(`Cả làng biểu quyết treo cổ ${deadLabel(target)}.${votesText ? ` Phiếu bầu: ${votesText}.` : ''}`, {
      icon: '⚖️'
    });
    addLog(`Người bị treo cổ: ${describe(target)}.`, { icon: '⚖️', secret: true });

    if (rules().isJesterWin(target)) {
      killPlayers([{ id: target.id, cause: 'lynch' }], { phase: 'day', noChain: true });
      finishGame('jester', narrate('game_over_jester', { name: target.name }), '🃏');
      return;
    }

    const { dead, chain } = killPlayers([{ id: target.id, cause: 'lynch' }], { phase: 'day', quiet: true });
    const cm = chainText(chain);
    const st = settingsOf();
    const label = deadLabel(target);
    state.unrevealed = dead.map((p) => p.id);
    state._lynchDeadNames = dead.map((p) => p.name);
    state._lynchLastWordsDone = false;

    const revengeEntries = [];
    // Kẻ Báo Thù chỉ trả thù khi chính mình bị treo cổ; Thợ Săn thì chết kiểu gì cũng được bắn
    if (target.roleId === 'avenger') revengeEntries.push({ id: target.id, role: 'avenger' });
    dead.filter((p) => p.roleId === 'hunter').forEach((p) => revengeEntries.push({ id: p.id, role: 'hunter' }));
    if (revengeEntries.length > 0) setupRevengeQueue(revengeEntries, 'NEXT_NIGHT');

    const data = {
      teaser: 'Kết quả biểu quyết, người bị đưa lên giàn treo cổ hôm nay là...',
      text: `${narrate('vote_eliminated', {
        name: label,
        loverSuicide: chain.length > 0,
        loverNames: chain.length ? joinNames([chain[0].partner.name, chain[0].diedFor.name]) : ''
      })}${chain.length && !st.dynamicEvents ? cm : ''}`,
      summary: `⚖️ Cả làng đã treo cổ ${label}.${cm}`,
      logs: chain.length ? [{ icon: '💔', text: cm.trim() }] : [],
      promptKey: 'vote_eliminated_intro'
    };
    setFlow('after_lynch', data);
    hooks.renderHost?.();
    speakWithReveal(data, afterLynchAnnouncement);
  }

  function afterLynchAnnouncement() {
    if (!state) return;
    if (state.pendingHunterId) {
      triggerHunterPrompt();
      return;
    }
    proceedAfterLynchPhase();
  }

  function skipLynchToNight() {
    if (!state || state.phase !== 'DAY' || !state.flow || state.flow.key !== 'day' || state.isPaused) return;
    clearHostTimers();
    try {
      _win.AudioEngine?.playVoteGavel?.();
    } catch (_) {}
    const votesText = describeDayVotes();
    resetDayVoteState();
    addLog(`Không ai bị treo cổ hôm nay.${votesText ? ` Phiếu bầu: ${votesText}.` : ''}`, {
      icon: '🤝'
    });
    openNightGate();
    setBotSpeech(narrate('day_no_lynch'), { promptKey: 'day_no_lynch' });
  }

  // ==================== WIN CONDITION & GAME OVER ====================
  function finishGame(winner, winMsg, icon) {
    clearHostTimers();
    try {
      if (winner !== 'draw') _win.AudioEngine?.playVictory?.();
    } catch (_) {}
    state.phase = 'GAME_OVER';
    state.winner = winner;
    state.pendingHunterId = null;
    state.pendingRevengeRole = null;
    state.hunterQueue = [];
    state.cardCheck = null;
    state.unrevealed = [];
    state.lastWords = null;
    state.isPaused = false;
    state.pausedRemainingMs = 0;
    _clearVoteLock();
    state.dayDeadline = null;
    state.queuedHunterShot = null;
    addLog(winMsg, { icon, phase: 'end' });
    saveLastGame();
    try {
      _win.StatsAwards?.recordWerewolfGame?.(state);
    } catch (_) {}

    if (settingsOf().campaignMode) {
      let firstVictim = '';
      const deathEntries = Object.entries(state.deaths || {});
      if (deathEntries.length > 0) {
        deathEntries.sort((a, b) => (a[1].round || 99) - (b[1].round || 99));
        const fvPlayer = byId(deathEntries[0][0]);
        if (fvPlayer) firstVictim = fvPlayer.name;
      }
      try {
        gd().recordGameOutcome?.({
          winnerTeam: winner,
          winnerLabel: WIN_TITLE[winner] || winner,
          firstVictim
        });
      } catch (_) {}
    }

    const winPromptKey = winner ? `game_over_${winner}` : null;
    setFlow('game_over', { msg: winMsg, promptKey: winPromptKey });
    hooks.renderHost?.();
    setBotSpeech(winMsg, { promptKey: winPromptKey });
  }

  function checkWinCondition() {
    if (!state) return false;
    const winner = rules().checkWin(state.players);
    if (!winner) return false;
    finishGame(winner, narrate(`game_over_${winner}`, { winnerLabel: WIN_TITLE[winner] || winner }), winner === 'draw' ? '🤝' : '🏆');
    return true;
  }

  // ==================== VIEW-MODELS & VOTE TALLY ====================
  function deathNoteOf(st, id, withCause) {
    const d = (st.deaths || {})[id];
    if (!d) return '';
    const when = `${d.phase === 'night' ? 'Đêm' : 'Ngày'} ${d.round}`;
    return withCause && d.cause && CAUSE_NOTE[d.cause] ? `${when} — ${CAUSE_NOTE[d.cause]}` : when;
  }

  function didWin(winner, p, lovers) {
    if (winner === 'lovers') return lovers.includes(p.id); // ván cũ trước v5.0
    return rules().didWin(winner, p.roleId);
  }

  function buildGameOverVm(st, myId) {
    const src = st || state || {};
    const lovers = src.lovers || [];
    return {
      winner: src.winner,
      winnerTitle: WIN_TITLE[src.winner] || '🏆 KẾT THÚC!',
      winnerSub: WIN_SUB[src.winner] || '',
      myId: myId || null,
      players: (src.players || []).map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        alive: p.alive,
        roleId: p.roleId || 'villager',
        startRoleId: p.startRoleId || p.roleId || 'villager',
        convertedReason: p.convertedReason || '',
        isLover: lovers.includes(p.id),
        sheriff: Boolean(src.sheriffId && p.id === src.sheriffId),
        deathNote: p.alive ? '' : deathNoteOf(src, p.id, true) || 'Đã chết',
        won: didWin(src.winner, { id: p.id, roleId: p.roleId || 'villager' }, lovers)
      }))
    };
  }

  function buildHostBoardVm() {
    if (!state) return { phase: 'LOBBY', players: [] };
    const inDay = state.phase === 'DAY' && Boolean(state.flow && state.flow.key === 'day');
    const against = {};
    if (inDay) {
      Object.entries(state.dayVotes || {}).forEach(([vId, tId]) => {
        const v = byId(vId);
        if (v && v.alive) {
          against[tId] = roundVote((against[tId] || 0) + getVoteWeight(v));
        }
      });
    }
    const sheriffOn = Boolean(settingsOf().sheriffEnabled);
    const revealRoles = Boolean(settingsOf().revealOnDeath);
    const hidden = new Set(state.unrevealed || []);
    return {
      phase: state.phase,
      voteOpen: inDay,
      sheriffId: state.sheriffId || null,
      silencedId: state.silencedId || null,
      cardCheck: Boolean(state.cardCheck),
      players: state.players.map((p) => ({ ...p, alive: p.alive || hidden.has(p.id) })).map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        alive: p.alive,
        checkedCard: Boolean(state.cardAcks && state.cardAcks[p.id]),
        roleId: revealRoles && !p.alive ? p.roleId : null,
        online: p.isDemo ? true : Boolean(session && session.isClientOnline && session.isClientOnline(p.id)),
        isDemo: Boolean(p.isDemo),
        ready: Boolean(p.ready),
        sheriff: Boolean(sheriffOn && state.sheriffId && p.id === state.sheriffId),
        silenced: Boolean(state.silencedId && p.id === state.silencedId),
        voted: inDay && Boolean(state.dayVotes && state.dayVotes[p.id]),
        votesAgainst: inDay ? against[p.id] || 0 : 0,
        deathNote: p.alive ? '' : deathNoteOf(state, p.id, false) || 'Đã chết'
      }))
    };
  }

  function getDayVoteTally() {
    const groups = {}; // targetId -> [{ id, name, avatarId, weight, isSheriff }]
    const weights = {}; // targetId -> weighted sum
    Object.entries((state && state.dayVotes) || {}).forEach(([vId, tId]) => {
      const voter = byId(vId);
      if (!voter || !voter.alive) return;
      const w = getVoteWeight(voter);
      if (!groups[tId]) groups[tId] = [];
      groups[tId].push({
        id: voter.id,
        name: voter.name,
        avatarId: voter.avatarId,
        weight: w,
        isSheriff: w > 1
      });
      weights[tId] = roundVote((weights[tId] || 0) + w);
    });

    const entries = Object.entries(groups).sort((a, b) => (weights[b[0]] || 0) - (weights[a[0]] || 0));
    const topVotes = entries[0] ? weights[entries[0][0]] || 0 : 0;
    const isTie = entries.length > 1 && (weights[entries[1][0]] || 0) === topVotes;
    const leaderId = entries[0] ? entries[0][0] : null;
    return { groups, weights, entries, topVotes, isTie, leaderId };
  }

  // ==================== RESUME HOST FLOW ====================
  function resumeHostFlow() {
    if (!state || !isHost) return;
    const flow = state.flow || { key: 'lobby', data: {} };
    const data = flow.data || {};
    clearHostTimers();
    speechPrefix = RESUME_PREFIX;

    switch (flow.key) {
      case 'role_reveal':
      case 'card_check':
        if (!state.cardCheck) openCardCheck(flow.key === 'role_reveal' ? 'role' : 'dawn');
        runCardCheckSpeech();
        break;
      case 'night_intro':
        runNightIntro();
        break;
      case 'night_step':
        stepResolved = false;
        runNightStepPrompt(state.nightStep);
        break;
      case 'night_step_done':
        stepResolved = true;
        skipStepFloorOnce = true;
        if (data.key) closeNightStep(data.key);
        else advanceNightStep();
        break;
      case 'dawn':
        speakDawn(data);
        break;
      case 'hunter_wait':
        triggerHunterPrompt();
        break;
      case 'after_hunter':
        setBotSpeech(data.text || 'Đã hành động xong.', () => afterHunterResolved(data.next), { promptKey: data.promptKey });
        break;
      case 'sheriff_election':
        setBotSpeech(
          narrate(
            'sheriff_election_start',
            {},
            'Đã đến lúc bầu Trưởng Làng! Mọi người hãy chọn ứng cử viên trên điện thoại.'
          ),
          { promptKey: 'sheriff_election' }
        );
        armSheriffWait();
        break;
      case 'after_sheriff_election':
        setBotSpeech(data.text || state.botText, () => proceedAfterDawnPhase(), { promptKey: data.promptKey });
        break;
      case 'sheriff_transfer':
        triggerSheriffTransfer(state.pendingSheriffNext || data.nextAction || 'DAY');
        break;
      case 'after_sheriff_transfer':
        setBotSpeech(
          data.text || state.botText,
          () => {
            if ((data.nextAction || 'DAY') === 'NEXT_NIGHT') proceedAfterLynchPhase();
            else proceedAfterDawnPhase();
          },
          { promptKey: data.promptKey }
        );
        break;
      case 'last_words': {
        const lw = state.lastWords;
        const rem = lw && lw.endsAt ? Math.max(1000, lw.endsAt - Date.now()) : 5000;
        speechPrefix = '';
        setBotSpeech(state.botText || 'Tiếp tục Lời Trăng Trối.', { promptKey: 'last_words' });
        armTimer('lastWords', rem, () => skipLastWords());
        break;
      }
      case 'after_lynch':
        speakWithReveal(data, afterLynchAnnouncement);
        break;
      case 'to_night':
        speechPrefix = '';
        openNightGate();
        break;
      case 'day':
        speechPrefix = '';
        setBotSpeech('Bot Quản Trò đã quay lại, ván đấu tiếp tục! Mời cả làng tiếp tục thảo luận và bỏ phiếu.', {
          promptKey: 'resume_day'
        });
        armVoteLockTimer();
        armDayDeadline({ resumed: true });
        if (!state.voteLock) evaluateDayVotes();
        syncStateToClients();
        break;
      case 'game_over':
      case 'lobby':
      default:
        speechPrefix = '';
        break;
    }
  }

  // ==================== CLIENT MESSAGE HANDLER ====================
  function handleClientMessage(msg) {
    if (!state || !msg) return;
    const { type } = msg;
    const payload = msg.payload || {};

    if (type === 'LOG_DELTA') {
      mergeClientLogDelta(payload);
      return;
    }

    if (type === 'WW_PAUSE_STATE') {
      state.isPaused = Boolean(payload.paused);
      if (typeof payload.pausedRemainingMs === 'number') {
        state.pausedRemainingMs = payload.pausedRemainingMs;
      }
      if (state.isPaused) {
        try {
          _win.AudioEngine?.pauseAll?.();
        } catch (_) {}
      } else {
        try {
          _win.AudioEngine?.resumeAll?.();
        } catch (_) {}
      }
      hooks.renderPlayer?.();
      return;
    }

    if (type === 'WW_STATE') {
      if (payload.epoch && payload.epoch !== state.epoch) {
        const hadEpoch = Boolean(state.epoch);
        lastReceivedSeq = -1;
        if (hadEpoch) kickedOut = false;
        resetClientLocalState();
        state = createInitialHostState();
        state.epoch = null;
        if (hadEpoch && payload.phase !== 'LOBBY') setTimeout(() => announceJoin(true), 0);
      } else if (
        typeof payload.stateSeq === 'number' &&
        payload.phase !== 'LOBBY' &&
        payload.stateSeq < lastReceivedSeq
      ) {
        return;
      }
      if (typeof payload.stateSeq === 'number') {
        lastReceivedSeq = payload.stateSeq;
      }

      const prevStep = state.nightStep;
      const prevPhase = state.phase;
      const prevPendingHunter = state.pendingHunterId;
      state = { ...state, ...payload };

      if (session && myAvatarId) avatarBook.set(avatarRef({ id: session.clientId, avatarId: myAvatarId }), myAvatarId);
      refreshAvatars();
      const meSynced = session && (state.players || []).find((p) => p.id === session.clientId);
      if (meSynced && meSynced.avatarId && (!meSynced.avatarRef || avatarBook.has(meSynced.avatarRef))) {
        myAvatarId = meSynced.avatarId;
      }
      if (meSynced && meSynced.name) myName = meSynced.name; // có thể đã được thêm số vì trùng tên
      retryJoinIfUnknown(Boolean(meSynced));

      if (state.phase === 'LOBBY') {
        clientSecret = null;
        witchInfo = null;
        seerResult = null;
        detectiveResult = null;
        wolfSync = emptyWolfSync();
        peekedCheckId = null;
        cardRevealed = false;
        cardHasNews = false;
        clientView = 'lobby';
      } else if (state.phase === 'GAME_OVER') {
        clientView = 'game_over';
        try {
          _win.StatsAwards?.recordWerewolfGame?.(state);
        } catch (_) {}
      } else {
        clientView = 'game';
      }

      clientVoteLockEnd = state.voteLock ? Date.now() + (Number(state.voteLock.remainingMs) || 0) : 0;
      clientDayDeadlineEnd = state.dayDeadline ? Date.now() + (Number(state.dayDeadline.remainingMs) || 0) : 0;
      clientLastWordsEnd = state.lastWords ? Date.now() + (Number(state.lastWords.remainingMs) || 0) : 0;

      if (state.phase === 'NIGHT' && (prevPhase !== 'NIGHT' || prevStep !== state.nightStep)) {
        const tag = `${state.gameNo || 0}:${state.nightNumber}:${state.nightStep}`;
        const fresh = (info) => (info && info.tag === tag ? info : null);
        seerResult = fresh(seerResult);
        detectiveResult = fresh(detectiveResult);
        witchInfo = fresh(witchInfo);
        wolfSync = fresh(wolfSync) || emptyWolfSync();

        const isMyTurn =
          clientSecret &&
          (state.nightStep === clientSecret.roleId ||
            (state.nightStep === 'werewolf' && isWolfRole(clientSecret.roleId)));
        // Ban đêm chỉ nháy sáng, tuyệt đối không rung không kêu: ai cũng nghe được là lộ vai
        if (isMyTurn && isMeAlive()) flashMyTurn();
      }

      if (state.phase === 'HUNTER_REVENGE' && session && state.pendingHunterId === session.clientId) {
        if (prevPhase !== 'HUNTER_REVENGE' || prevPendingHunter !== session.clientId) {
          vibrate([180, 80, 180]);
          flashMyTurn();
        }
      }

      syncCardNews();
      requestMissingSecrets();
      hooks.renderPlayer?.();
      return;
    }

    if (type === 'WW_SECRET') {
      if (clientSecret && Number(payload.seq) < Number(clientSecret.seq)) return; // gói cũ tới muộn
      clientSecret = payload;
      refreshAvatars();
      syncCardNews();
      hooks.renderPlayer?.();
      return;
    }

    if (type === 'WW_KICKED') {
      if (kickedOut) return;
      kickedOut = true;
      askedToJoin = false;
      try {
        _win.AppUI?.clearSession?.(); // F5 cũng không tự vào lại
        _win.AppUI?.showToast?.('Quản Trò đã mời bạn ra khỏi phòng.');
      } catch (_) {}
      hooks.renderPlayer?.();
      return;
    }

    if (type === 'WW_AVATARS') {
      if (isAvatarRef(payload.ref) && /^data:image\//.test(String(payload.data || ''))) {
        avatarBook.set(payload.ref, payload.data);
        refreshAvatars();
        hooks.renderPlayer?.();
      }
      return;
    }

    if (type === 'WW_WITCH_INFO') {
      witchInfo = payload;
      hooks.renderPlayer?.();
      return;
    }

    if (type === 'WW_SEER_RESULT') {
      seerResult = payload;
      hooks.renderPlayer?.();
      return;
    }

    if (type === 'WW_DETECTIVE_RESULT') {
      detectiveResult = payload;
      hooks.renderPlayer?.();
      return;
    }

    if (type === 'WW_WOLF_SYNC') {
      wolfSync = {
        tag: payload.tag,
        wolfVotes: payload.wolfVotes || {},
        wolfCount: Math.max(1, Number(payload.wolfCount) || 1),
        curse: Boolean(payload.curse),
        canCurse: Boolean(payload.canCurse),
        lock:
          payload.lock && payload.lock.targetId
            ? { targetId: payload.lock.targetId, remainingMs: Number(payload.lock.remainingMs) || 0 }
            : null
      };
      wolfLockEndLocal = wolfSync.lock ? Date.now() + wolfSync.lock.remainingMs : 0;
      hooks.renderPlayer?.();
    }
  }

  // Chưa có tên trong phòng thì tự xin lại. Ở phòng chờ: vừa xem ké xong, hoặc Quản Trò mở phòng mới.
  // Giữa ván: đổi điện thoại, máy cũ còn bị tính là có mặt nên lần xin đầu có thể bị từ chối.
  function retryJoinIfUnknown(known) {
    if (known) askedToJoin = false;
    if (known || kickedOut || state.phase === 'GAME_OVER') {
      joinRetries = 0;
      clearTimeout(joinRetryTimer);
      joinRetryTimer = null;
      return;
    }
    const inLobby = state.phase === 'LOBBY';
    if (retryPhase !== inLobby) {
      retryPhase = inLobby;
      joinRetries = 0;
      clearTimeout(joinRetryTimer);
      joinRetryTimer = null;
    }
    if (joinRetryTimer || joinRetries >= 14) return;
    joinRetryTimer = setTimeout(
      () => {
        joinRetryTimer = null;
        if (!state || !session) return;
        joinRetries += 1;
        announceJoin(true);
        retryJoinIfUnknown(Boolean(state.players.find((p) => p.id === session.clientId)));
      },
      inLobby && joinRetries === 0 ? 400 : 5000
    );
  }

  // Lỡ gói tin riêng (vai mới, danh sách nạn nhân…) thì tự xin lại, không ngồi chờ hết lượt
  function isMissingSecrets() {
    if (!state || state.phase === 'LOBBY' || state.phase === 'GAME_OVER' || !session) return false;
    if (!(state.players || []).some((p) => p.id === session.clientId)) return false;
    if (!clientSecret || Number(clientSecret.seq || 0) < Number(state.secretSeq || 0)) return true;
    return state.phase === 'NIGHT' && state.nightStep === 'witch' && clientSecret.roleId === 'witch' && isMeAlive() && !witchInfo;
  }

  function requestMissingSecrets() {
    if (isHost || secretRetryTimer || !isMissingSecrets()) return;
    secretRetryTimer = setTimeout(() => {
      secretRetryTimer = null;
      if (!isMissingSecrets()) return;
      announceJoin(true);
      requestMissingSecrets();
    }, 1500);
  }

  function flashMyTurn() {
    try {
      _win.SceneFX?.flash?.('rgba(251, 191, 36, 0.28)');
    } catch (_) {}
  }

  // ----- Thẻ bài có tin mới -----
  function secretSig() {
    if (!clientSecret || !clientSecret.roleId) return '';
    const mates = (clientSecret.teammates || [])
      .map((m) => m.id)
      .sort()
      .join(',');
    return [
      clientSecret.roleId,
      (clientSecret.loverInfo && clientSecret.loverInfo.id) || '',
      mates,
      clientSecret.converted ? 1 : 0,
      clientSecret.notes && clientSecret.notes.armor === false ? 'no-armor' : ''
    ].join('|');
  }

  function seenKey() {
    return `${(state && state.epoch) || ''}:${(state && state.gameNo) || 0}`;
  }

  function readSeenCard() {
    try {
      return JSON.parse(lsGet('hq_ww_card_seen') || 'null');
    } catch (_) {
      return null;
    }
  }

  function syncCardNews() {
    const sig = secretSig();
    if (!sig || !state || !state.epoch || state.phase === 'LOBBY' || state.phase === 'GAME_OVER') {
      cardHasNews = false;
      return;
    }
    const seen = readSeenCard();
    const news = !(seen && seen.key === seenKey() && seen.sig === sig);
    cardHasNews = news;
    if (news && cardRevealed && !peekTimer) peekTimer = setTimeout(markCardSeen, 700);
  }

  function markCardSeen() {
    peekTimer = null;
    const sig = secretSig();
    // Chưa nhận được tin mới nhất thì chưa tính là đã xem, kẻo bấm "Đã xem" trên tin cũ
    if (!sig || isMissingSecrets()) return;
    lsSet('hq_ww_card_seen', JSON.stringify({ key: seenKey(), sig }));
    cardHasNews = false;
    if (state && state.cardCheck) peekedCheckId = state.cardCheck.id;
    hooks.renderPlayer?.();
  }

  function isMeAlive() {
    if (!state || !session) return false;
    const me = state.players.find((p) => p.id === session.clientId);
    return me ? me.alive : false;
  }

  // ==================== RETURN TO LOBBY ====================
  function returnToLobby() {
    if (!state) return;
    clearHostTimers();
    speechPrefix = '';
    try {
      _win.AudioEngine?.stopSpeech?.();
      _win.AudioEngine?.stopNightAmbience?.();
    } catch (_) {}
    state.phase = 'LOBBY';
    state.round = 0;
    state.nightNumber = 0;
    state.nightStep = null;
    state.nightActions = createNightActions();
    state.nightVictims = createNightVictims();
    resetDayVoteState();
    state.stepWatch = null;
    state.queuedHunterShot = null;
    state.winner = null;
    state.lovers = [];
    state.lastGuardedId = null;
    state.seerLog = [];
    state.detectiveLog = [];
    state.cardCheck = null;
    state.cardAcks = {};
    state.privateNews = {};
    state.unrevealed = [];
    state.alphaWolfConvertUsed = false;
    state.witchPotions = { save: true, poison: true };
    state.witchState = { saveUsed: false, poisonUsed: false };
    state.elderLivesMap = {};
    state.silencedId = null;
    state.lastSilencedId = null;
    state.detectiveCheck = null;
    state.sheriffId = null;
    state.sheriffDone = false;
    state.sheriffVotes = {};
    state.pendingSheriffNext = null;
    state.lastWords = null;
    state.pendingHunterId = null;
    state.pendingRevengeRole = null;
    state.pendingHunterNext = null;
    state.hunterQueue = [];
    state.isPaused = false;
    state.pausedRemainingMs = 0;
    state.peacefulStreak = 0;
    state.lastDawnSummary = '';
    state.logs = [];
    state.logSeq = 0;
    state.deaths = {};
    state.botText = 'Chờ tất cả người chơi vào phòng và ấn Sẵn sàng...';
    stepResolved = false;
    voteAllAnnounced = false;
    state.players.forEach((p) => {
      p.alive = true;
      p.roleId = null;
      p.startRoleId = null;
      p.convertedReason = '';
      p.ready = Boolean(p.isDemo);
      p.sheriff = false;
      p.silenced = false;
      p.shielded = false;
    });
    setFlow('lobby');
    syncStateToClients();
    hooks.renderHost?.();
  }

  // ==================== CLIENT ACTIONS ====================
  function sendAction(payload) {
    if (!session) return;
    session.send('WW_ACTION', state && state.phase === 'NIGHT' ? { ...payload, ...stepTag() } : payload);
  }

  function sendCardAck() {
    if (session && state && state.cardCheck) session.send('WW_CARD_ACK', { checkId: state.cardCheck.id });
  }

  function sendDayVote(targetId) {
    if (session) session.send('WW_DAY_VOTE', { targetId });
  }

  function sendSheriffVote(targetId) {
    if (session) session.send('WW_SHERIFF_VOTE', { targetId });
  }

  function sendSheriffTransfer(targetId) {
    if (session) session.send('WW_SHERIFF_TRANSFER', { targetId });
  }

  function sendRename(name, avatarId) {
    const clean = String(name || myName || '').trim().slice(0, 20);
    if (clean) myName = clean;
    if (avatarId) myAvatarId = avatarId;
    lsSet('hq_player_name', myName);
    try {
      _win.AppUI?.saveAvatarId?.(myAvatarId);
    } catch (_) {}
    if (session) session.send('WW_RENAME', { name: myName, avatarId: myAvatarId });
    hooks.renderPlayer?.();
  }

  function sendReady(ready) {
    try {
      _win.AudioEngine?.unlock?.();
    } catch (_) {}
    const me =
      state && state.players && session ? state.players.find((p) => p.id === session.clientId) : null;
    if (!me && state && state.epoch) {
      askToJoin();
      return;
    }
    const nextReady = typeof ready === 'boolean' ? ready : me ? !me.ready : true;
    if (session) session.send('WW_READY', { ready: nextReady });
  }

  function sendLeave() {
    if (session) session.send('WW_LEAVE', {});
  }

  // ==================== CONTEXT BRIDGE ====================
  function getContext() {
    return {
      // Constants
      WIN_TITLE,
      DAY_MS,
      VOTE_LOCK_MS,
      DEFAULT_SETTINGS,
      NIGHT_PACE_CONFIG,
      NIGHT_STEP_META,
      VOTE_TIME_OPTIONS,

      // State & Client getters/setters
      getState: () => state,
      getSession: () => session,
      getIsHost: () => isHost,
      getAutoRolesMode: () => autoRolesMode,
      getMyRole: () => (clientSecret && clientSecret.roleId) || null,
      getMySecret: () => clientSecret,
      setMySecret: (v) => {
        clientSecret = v;
      },
      getMyName: () => myName,
      setMyName: (v) => {
        myName = String(v || '');
      },
      getMyAvatarId: () => myAvatarId,
      setMyAvatarId: (v) => {
        myAvatarId = String(v || '');
      },
      getClientView: () => clientView,
      setClientView: (v) => {
        clientView = v;
      },
      getWitchInfo: () => witchInfo,
      getSeerResult: () => seerResult,
      getDetectiveResult: () => detectiveResult,
      getWolfSync: () => wolfSync,
      setWolfSyncLocal: (v) => {
        wolfSync = v;
      },
      getWolfLockEndLocal: () => wolfLockEndLocal,
      setWolfLockEndLocal: (v) => {
        wolfLockEndLocal = Number(v) || 0;
      },
      getClientVoteLockEnd: () => clientVoteLockEnd,
      getClientDayDeadlineEnd: () => clientDayDeadlineEnd,
      getClientLastWordsEnd: () => clientLastWordsEnd,
      getCardRevealed: () => cardRevealed,
      setCardRevealed: (v) => {
        cardRevealed = Boolean(v);
      },
      getCardHasNews: () => cardHasNews,
      getPeekedCheckId: () => peekedCheckId,
      isKickedOut: () => kickedOut,
      cardWaitingPlayers,
      getPeekTimer: () => peekTimer,
      setPeekTimer: (v) => {
        peekTimer = v;
      },
      isHostPaused: () => Boolean(state && state.isPaused),

      // Helpers
      byId,
      isWolfRole,
      getPlayerSide,
      isMeAlive,
      formatClock,
      escapeHtml,
      vibrate,
      lsGet,
      lsSet,
      getActiveNightOrder,
      getDayVoteTally,
      buildGameOverVm,
      buildHostBoardVm,
      readLastGame,
      markCardSeen,
      syncCardNews,
      updateNetBadge,
      getRoleCountTotal,
      getDefaultRoles,
      normalizeSettings,
      applyRolePreset,
      narrate
    };
  }

  return {
    // Lifecycle
    setRenderHooks,
    getContext,
    startHost,
    joinAsPlayer,
    cleanup,
    getHostSnapshotInfo,
    discardHostSnapshot,
    getState: () => state,

    // Lobby & Host actions
    startNewGame,
    returnToLobby,
    addDemoPlayer,
    kickPlayer,
    updateRoleCount,
    autoFillRoles,
    applyRolePreset,
    changeSetting,
    resetSettings,
    skipNightStep,
    skipCardCheck,
    startNight,
    skipRevenge,
    lynchPlayer,
    skipLynchToNight,
    finalizeVoteNow,
    cancelVoteLock,
    togglePause,
    pauseGame,
    resumeGame,
    skipLastWords,
    castSheriffVote,
    assignSheriffDirect,
    skipSheriffElection,
    resolveSheriffTransfer,
    requestReplayBot,

    // Client actions
    sendAction,
    sendCardAck,
    sendDayVote,
    sendSheriffVote,
    sendSheriffTransfer,
    sendRename,
    sendReady,
    sendLeave,
    announceJoin,

    // Pure / Test helpers
    getActiveNightOrder,
    getDayVoteTally,
    buildGameOverVm,
    buildHostBoardVm,
    getPlayerSide,
    isWolfRole,
    narrate
  };
})();

if (typeof window !== 'undefined') {
  window.WWEngine = window.WWEngine || globalThis.WWEngine;
}
