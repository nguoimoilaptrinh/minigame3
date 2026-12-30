// js/ww-host-ui.js — Giao diện Quản Trò (Laptop) Ma Sói v5.4
(typeof window !== 'undefined' ? window : globalThis).WWHostUI = (() => {
  'use strict';

  const _win = typeof window !== 'undefined' ? window : globalThis;

  const FALLBACK_ROLE_ORDER = [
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

  const STORY_THEME_OPTIONS = [
    { value: 'classic', label: '📜 Cổ điển' },
    { value: 'foggy_village', label: '🌫️ Làng Sương Mù' },
    { value: 'drinking_banter', label: '🍻 Bàn Nhậu Cà Khịa' },
    { value: 'mansion_mystery', label: '🕯️ Dinh Thự Bí Ẩn' }
  ];

  const LAST_WORDS_SECONDS_OPTIONS = [
    { value: 15, label: '15s' },
    { value: 25, label: '25s' },
    { value: 40, label: '40s' }
  ];

  let hostTickTimer = null;
  let lastHostSceneKey = '';
  let lastDaySceneKey = '';
  let activePresetId = null;
  let activeHostGuideMode = 'role';
  let selectedGuideRoleId = 'werewolf';
  let activeHostSpeechKey = '';

  // ==================== SAFE GLOBAL ACCESSORS ====================
  function E() {
    return _win.WWEngine || null;
  }

  function ctx() {
    const e = E();
    return e && typeof e.getContext === 'function' ? e.getContext() : {};
  }

  function getState() {
    const c = ctx();
    if (typeof c.getState === 'function') return c.getState();
    const e = E();
    return e && typeof e.getState === 'function' ? e.getState() : null;
  }

  function getSession() {
    const c = ctx();
    return typeof c.getSession === 'function' ? c.getSession() : null;
  }

  function getIsHost() {
    const c = ctx();
    return typeof c.getIsHost === 'function' ? Boolean(c.getIsHost()) : true;
  }

  function GD() {
    return _win.GameData || {};
  }

  function AppUI() {
    return _win.AppUI || null;
  }

  function WWViews() {
    return _win.WWViews || null;
  }

  function Audio() {
    return _win.AudioEngine || null;
  }

  function SceneFX() {
    return _win.SceneFX || null;
  }

  function RoomNet() {
    return _win.RoomNetwork || _win.Network || null;
  }

  function elById(id) {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return null;
    return document.getElementById(id);
  }

  function qs(selector, root) {
    const base = root || (typeof document !== 'undefined' ? document : null);
    if (!base || typeof base.querySelector !== 'function') return null;
    return base.querySelector(selector);
  }

  function escapeHtml(str) {
    const c = ctx();
    if (typeof c.escapeHtml === 'function') return c.escapeHtml(str);
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtClock(totalSeconds) {
    const c = ctx();
    if (typeof c.formatClock === 'function') return c.formatClock(totalSeconds);
    const s = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function findPlayer(state, id) {
    const c = ctx();
    if (typeof c.byId === 'function') return c.byId(id);
    if (!state || !Array.isArray(state.players)) return undefined;
    return state.players.find((p) => p.id === id);
  }

  function getTally() {
    const e = E();
    const c = ctx();
    if (e && typeof e.getDayVoteTally === 'function') return e.getDayVoteTally();
    if (typeof c.getDayVoteTally === 'function') return c.getDayVoteTally();
    return { groups: {}, weights: {}, entries: [], topVotes: 0, isTie: false, leaderId: null };
  }

  function formatVoteCount(val) {
    const n = Math.round((Number(val) || 0) * 10) / 10;
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  function updateSetting(key, val) {
    const e = E();
    if (!e || typeof e.changeSetting !== 'function') return;
    const patch = typeof key === 'object' && key !== null ? key : { [key]: val };
    e.changeSetting(patch);
  }

  function clearHostTickTimer() {
    if (hostTickTimer) {
      clearTimeout(hostTickTimer);
      hostTickTimer = null;
    }
  }

  function buildPlayerLabelEl(player, sizeClass = 'avatar-md', suffix = '') {
    const wrap = document.createElement('span');
    wrap.className = 'player-name-with-avatar';
    const ui = AppUI();
    if (ui && typeof ui.createAvatarEl === 'function') {
      wrap.appendChild(ui.createAvatarEl(player?.avatarId, sizeClass));
    }
    const txt = document.createElement('strong');
    txt.textContent = `${player?.name || '?'}${suffix}`;
    wrap.appendChild(txt);
    return wrap;
  }

  async function askConfirm(title, message) {
    const ui = AppUI();
    if (ui && typeof ui.confirmDialog === 'function') {
      return Boolean(await ui.confirmDialog(title, message));
    }
    return true;
  }

  // ==================== DYNAMIC v4.0 DOM INJECTION ====================
  function ensurePresetBar(configEl) {
    if (typeof document === 'undefined' || !configEl || !configEl.parentNode) return null;
    let bar = elById('ww-host-preset-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'ww-host-preset-bar';
      bar.className = 'preset-bar ww-preset-bar';
      bar.style.cssText =
        'display:flex;flex-direction:column;gap:0.45rem;margin-bottom:0.85rem;padding:0.65rem 0.75rem;border-radius:12px;background:rgba(139,92,246,0.08);border:1px solid rgba(139,92,246,0.22);';
      configEl.parentNode.insertBefore(bar, configEl);
    }
    return bar;
  }

  function ensureIngameDynamicUI() {
    if (typeof document === 'undefined') return;
    const gameEl = elById('ww-host-game');
    if (!gameEl) return;

    // [B3] Pause / Resume button in .ingame-actions
    const actionsEl = qs('.ingame-actions', gameEl);
    if (actionsEl && !elById('ww-host-pause-btn')) {
      const pauseBtn = document.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.id = 'ww-host-pause-btn';
      pauseBtn.className = 'btn btn-ghost btn-sm';
      pauseBtn.textContent = '⏸️ Tạm dừng';
      pauseBtn.onclick = () => {
        E()?.togglePause?.();
      };
      const anchor = elById('ww-host-reset-game') || elById('ww-host-open-log');
      if (anchor && anchor.parentNode === actionsEl) {
        actionsEl.insertBefore(pauseBtn, anchor);
      } else {
        actionsEl.appendChild(pauseBtn);
      }
    }

    // [B3] Pause banner above #ww-bot-announcer
    if (!elById('ww-host-pause-banner')) {
      const pauseBanner = document.createElement('div');
      pauseBanner.id = 'ww-host-pause-banner';
      pauseBanner.className = 'pause-banner';
      pauseBanner.hidden = true;
      pauseBanner.setAttribute('role', 'status');
      pauseBanner.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;padding:0.75rem 1rem;margin-bottom:0.9rem;border-radius:12px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.55);color:#fef3c7;font-weight:700;';

      const label = document.createElement('span');
      label.textContent = '⏸️ Ván đấu đang TẠM DỪNG — mọi đồng hồ và lượt thao tác đã đóng băng.';

      const resumeBtn = document.createElement('button');
      resumeBtn.type = 'button';
      resumeBtn.id = 'ww-host-resume-quick-btn';
      resumeBtn.className = 'btn btn-primary btn-sm';
      resumeBtn.textContent = '▶️ Tiếp tục';
      resumeBtn.onclick = () => {
        E()?.togglePause?.();
      };

      pauseBanner.append(label, resumeBtn);
      const announcerEl = elById('ww-bot-announcer');
      if (announcerEl && announcerEl.parentNode === gameEl) {
        gameEl.insertBefore(pauseBanner, announcerEl);
      } else {
        gameEl.prepend(pauseBanner);
      }
    }

    // [G3] Spellcaster silenced banner inside #ww-host-day-box
    const dayBox = elById('ww-host-day-box');
    if (dayBox && !elById('ww-host-silenced-banner')) {
      const banner = document.createElement('div');
      banner.id = 'ww-host-silenced-banner';
      banner.className = 'alert-box silenced-banner';
      banner.hidden = true;
      banner.style.cssText =
        'margin-bottom:0.9rem;padding:0.75rem 0.95rem;border-radius:10px;background:rgba(99,102,241,0.16);border:1px solid rgba(129,140,248,0.48);color:#e0e7ff;font-weight:700;';
      const resultBanner = elById('ww-host-night-result-banner');
      if (resultBanner && resultBanner.parentNode === dayBox) {
        resultBanner.insertAdjacentElement('afterend', banner);
      } else {
        dayBox.prepend(banner);
      }
    }

    // [G1] & [G2] Sheriff box & Last Words box inside .phase-panel
    const stagePanel = qs('.host-stage-panel', gameEl) || qs('.phase-panel', gameEl);
    if (stagePanel) {
      const overBox = elById('ww-host-gameover-box');

      // Bảng "cả làng xem thẻ bài": ai xem rồi, ai chưa
      if (!elById('ww-host-cardcheck-box')) {
        const box = document.createElement('div');
        box.id = 'ww-host-cardcheck-box';
        box.className = 'cardcheck-host-box';
        box.hidden = true;
        const title = document.createElement('h2');
        title.id = 'ww-host-cardcheck-title';
        const progress = document.createElement('p');
        progress.id = 'ww-host-cardcheck-progress';
        progress.className = 'cardcheck-progress';
        const waiting = document.createElement('p');
        waiting.id = 'ww-host-cardcheck-waiting';
        waiting.className = 'result-banner';
        const goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.id = 'ww-host-skip-cardcheck';
        goBtn.className = 'btn btn-secondary btn-block';
        goBtn.textContent = '⏭️ Đi tiếp luôn, không chờ nữa';
        goBtn.onclick = async () => {
          const st = getState();
          const check = st && st.cardCheck;
          if (!check) return;
          const waiting = ctx().cardWaitingPlayers?.() || [];
          if (check.kind !== 'dawn' && waiting.length) {
            const ok = await askConfirm(
              'Còn người chưa xem xong',
              `${waiting.map((p) => p.name).join(', ')} chưa xem xong thẻ bài. Vẫn cho cả làng nhắm mắt?`
            );
            if (!ok || getState()?.cardCheck?.id !== check.id) return;
          }
          E()?.skipCardCheck?.();
        };
        box.append(title, progress, waiting, goBtn);
        if (overBox && overBox.parentNode === stagePanel) stagePanel.insertBefore(box, overBox);
        else stagePanel.appendChild(box);
      }

      // Hết ngày: Quản Trò bấm thì đêm mới xuống
      if (!elById('ww-host-night-gate')) {
        const box = document.createElement('div');
        box.id = 'ww-host-night-gate';
        box.className = 'cardcheck-host-box';
        box.hidden = true;
        const note = document.createElement('p');
        note.className = 'panel-desc';
        note.textContent = 'Cả bàn cứ thong thả. Khi mọi người đã về chỗ thì bấm nút này.';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'ww-host-start-night';
        btn.className = 'btn btn-primary btn-lg btn-block';
        btn.onclick = () => {
          E()?.startNight?.();
        };
        box.append(note, btn);
        if (overBox && overBox.parentNode === stagePanel) stagePanel.insertBefore(box, overBox);
        else stagePanel.appendChild(box);
      }

      if (!elById('ww-host-sheriff-box')) {
        const sheriffBox = document.createElement('div');
        sheriffBox.id = 'ww-host-sheriff-box';
        sheriffBox.className = 'sheriff-host-box';
        sheriffBox.hidden = true;
        if (overBox && overBox.parentNode === stagePanel) {
          stagePanel.insertBefore(sheriffBox, overBox);
        } else {
          stagePanel.appendChild(sheriffBox);
        }
      }

      if (!elById('ww-host-lastwords-box')) {
        const lwBox = document.createElement('div');
        lwBox.id = 'ww-host-lastwords-box';
        lwBox.className = 'lastwords-host-box';
        lwBox.hidden = true;
        lwBox.style.cssText =
          'padding:1rem;border-radius:12px;background:rgba(244,63,94,0.08);border:1px solid rgba(244,63,94,0.32);display:flex;flex-direction:column;gap:0.75rem;';

        const title = document.createElement('h2');
        title.textContent = '🗣️ Lời Trăng Trối';
        title.style.margin = '0';

        const victimsEl = document.createElement('p');
        victimsEl.id = 'ww-host-lastwords-victims';
        victimsEl.className = 'result-banner';
        victimsEl.style.margin = '0';

        const timerEl = document.createElement('p');
        timerEl.id = 'ww-host-lastwords-timer';
        timerEl.className = 'day-timer';
        timerEl.style.cssText = 'margin:0;font-size:1.15rem;font-weight:800;';

        const skipBtn = document.createElement('button');
        skipBtn.type = 'button';
        skipBtn.id = 'ww-host-skip-lastwords';
        skipBtn.className = 'btn btn-primary btn-block';
        skipBtn.textContent = '⏭️ Kết thúc Lời Trăng Trối (Đi tiếp)';
        skipBtn.onclick = () => {
          E()?.skipLastWords?.();
        };

        lwBox.append(title, victimsEl, timerEl, skipBtn);
        if (overBox && overBox.parentNode === stagePanel) {
          stagePanel.insertBefore(lwBox, overBox);
        } else {
          stagePanel.appendChild(lwBox);
        }
      }
    }
  }

  // ==================== SHARE BOX & EVENTS ====================
  function renderHostShareBox() {
    const rn = RoomNet();
    const shareUrl = rn && typeof rn.buildShareUrl === 'function' ? rn.buildShareUrl() : '';
    const codeEl = elById('ww-host-code');
    if (codeEl) codeEl.textContent = (rn && rn.ROOM_LABEL) || '----';
    const urlEl = elById('ww-host-share-url');
    if (urlEl) urlEl.textContent = shareUrl;
    const qrEl = elById('ww-host-qr');
    if (qrEl) AppUI()?.renderQrCode?.(qrEl, shareUrl);
  }

  function bindHostEvents() {
    ensureIngameDynamicUI();
    const shareUrl = () => {
      const rn = RoomNet();
      return rn && typeof rn.buildShareUrl === 'function' ? rn.buildShareUrl() : '';
    };

    const copyBtn = elById('ww-host-copy-link');
    if (copyBtn) {
      copyBtn.onclick = () => {
        AppUI()?.copyText?.(shareUrl(), 'Đã copy link mở app Hội Quán!');
      };
    }

    const openWwQrZoom = () => {
      const rn = RoomNet();
      AppUI()?.openQrZoomModal?.('🐺 Quét QR để mở app Hội Quán', (rn && rn.ROOM_LABEL) || '', shareUrl());
    };
    const wwQrEl = elById('ww-host-qr');
    const wwQrBtn = elById('ww-qr-zoom-btn');
    if (wwQrEl) wwQrEl.onclick = openWwQrZoom;
    if (wwQrBtn) wwQrBtn.onclick = openWwQrZoom;

    const testVoiceBtn = elById('ww-host-test-voice');
    if (testVoiceBtn) {
      testVoiceBtn.onclick = () => {
        const audio = Audio();
        audio?.unlock?.();
        audio?.speak?.('Xin chào cả hội! Bot Quản Trò đã sẵn sàng dẫn dắt ván Ma Sói hôm nay.');
      };
    }

    const replayBotVoice = () => {
      const e = E();
      if (e && typeof e.requestReplayBot === 'function') {
        e.requestReplayBot();
        return;
      }
      const st = getState();
      const audio = Audio();
      audio?.unlock?.();
      if (st && st.botText) audio?.speak?.(st.botText);
    };
    const hostReplayBtn = elById('ww-host-replay-voice');
    if (hostReplayBtn) hostReplayBtn.onclick = replayBotVoice;
    const ingameReplayBtn = elById('ww-replay-bot');
    if (ingameReplayBtn) ingameReplayBtn.onclick = replayBotVoice;

    const leaveHost = async () => {
      const st = getState();
      if (st && st.phase !== 'LOBBY') {
        const ok = await askConfirm(
          'Thoát phòng Ma Sói?',
          'Thoát sẽ KẾT THÚC ván Ma Sói đang chơi của cả hội. Chắc chắn chứ?'
        );
        if (!ok) return;
      }
      clearHostTickTimer();
      lastHostSceneKey = '';
      E()?.discardHostSnapshot?.();
      AppUI()?.clearSession?.();
      E()?.cleanup?.();
      AppUI()?.goHome?.();
    };

    const leaveLobbyBtn = elById('ww-host-leave');
    if (leaveLobbyBtn) leaveLobbyBtn.onclick = leaveHost;
    const leaveIngameBtn = elById('ww-ingame-leave');
    if (leaveIngameBtn) leaveIngameBtn.onclick = leaveHost;

    const soundBtn = elById('ww-ingame-sound');
    if (soundBtn) {
      soundBtn.onclick = () => {
        AppUI()?.openSoundSettings?.();
      };
    }

    const addDemoBtn = elById('ww-host-add-demo');
    if (addDemoBtn) {
      addDemoBtn.onclick = () => {
        E()?.addDemoPlayer?.();
      };
    }

    const autoRolesBtn = elById('ww-host-auto-roles');
    if (autoRolesBtn) {
      autoRolesBtn.onclick = () => {
        activePresetId = null;
        E()?.autoFillRoles?.();
      };
    }

    const startBtn = elById('ww-host-start-btn');
    if (startBtn) {
      startBtn.onclick = () => {
        E()?.startNewGame?.();
        // Nút Bắt đầu nằm cuối trang: kéo lên đầu để cả bàn thấy lời Bot
        _win.scrollTo?.({ top: 0, behavior: 'instant' });
      };
    }

    const skipStepBtn = elById('ww-host-skip-step');
    if (skipStepBtn) {
      skipStepBtn.onclick = () => {
        E()?.skipNightStep?.();
      };
    }

    const skipHunterBtn = elById('ww-host-skip-hunter');
    if (skipHunterBtn) {
      skipHunterBtn.onclick = () => {
        const e = E();
        if (e && typeof e.skipRevenge === 'function') e.skipRevenge();
        else e?.skipHunterShot?.();
      };
    }

    const finalizeBtn = elById('ww-host-finalize-vote');
    if (finalizeBtn) {
      finalizeBtn.onclick = async () => {
        const st = getState();
        if (!st || st.phase !== 'DAY') return;
        const tally = getTally();
        if (!tally.leaderId) return;
        const leader = tally.isTie || tally.leaderId === '__skip__' ? null : findPlayer(st, tally.leaderId);
        const willRevote = tally.isTie && st.settings?.tieRule === 'revote' && !st.revoteUsed;
        const ok = await askConfirm(
          leader ? 'Chốt treo cổ theo phiếu bầu?' : willRevote ? 'Đang hòa phiếu' : 'Không treo cổ ai?',
          leader
            ? `Treo cổ ${leader.name} (${formatVoteCount(tally.topVotes)} phiếu)?`
            : willRevote
            ? 'Cho cả làng bỏ phiếu lại giữa những người đang hòa?'
            : 'Theo phiếu hiện tại thì hôm nay không ai bị treo cổ. Chuyển sang đêm?'
        );
        if (ok && E()?.finalizeVoteNow?.(tally) === 'changed') {
          _win.AppUI?.showToast?.('Vừa có người đổi phiếu. Xem lại kết quả rồi chốt nhé.');
          finalizeBtn.onclick();
        }
      };
    }

    const noLynchBtn = elById('ww-host-no-lynch');
    if (noLynchBtn) {
      noLynchBtn.onclick = async () => {
        const ok = await askConfirm(
          'Không treo cổ ai?',
          'Hôm nay không ai bị treo cổ và chuyển sang đêm tiếp theo?'
        );
        if (ok) E()?.skipLynchToNight?.();
      };
    }

    const playAgainBtn = elById('ww-host-play-again');
    if (playAgainBtn) {
      playAgainBtn.onclick = () => {
        lastHostSceneKey = '';
        E()?.returnToLobby?.();
      };
    }

    const openLogBtn = elById('ww-host-open-log');
    if (openLogBtn) {
      openLogBtn.onclick = () => {
        const st = getState();
        if (!st) return;
        const over = st.phase === 'GAME_OVER';
        WWViews()?.openLogDialog?.({
          title: '📜 Nhật ký ván đấu',
          entries: st.logs,
          showSecret: over,
          note: over
            ? 'Ván đã kết thúc — mọi hành động bí mật được hiện ra.'
            : 'Màn hình này cả bàn đều nhìn thấy nên chỉ hiện sự kiện công khai. Hành động bí mật ban đêm sẽ hiện sau khi ván kết thúc.'
        });
      };
    }

    const lastGameBtn = elById('ww-host-last-game-btn');
    if (lastGameBtn) {
      lastGameBtn.onclick = () => {
        const c = ctx();
        let last = null;
        try {
          last = typeof c.readLastGame === 'function' ? c.readLastGame() : JSON.parse(c.lsGet?.('hq_ww_last_game') || 'null');
        } catch (_) {}
        if (!last) return;
        const rolesMap = GD().WEREWOLF_ROLES || {};
        const winTitles = c.WIN_TITLE || {};
        const when = last.finishedAt ? new Date(last.finishedAt).toLocaleString('vi-VN') : '';
        const summary = (last.players || [])
          .map((p) => `${p.name}: ${(rolesMap[p.roleId] || {}).name || '?'}`)
          .join(' • ');
        WWViews()?.openLogDialog?.({
          title: `📜 Ván trước${when ? ` — ${when}` : ''}`,
          entries: last.logs || [],
          showSecret: true,
          note: `${winTitles[last.winner] || 'Ván đã kết thúc'}  |  ${summary}`
        });
      };
    }

    const voteCancelBtn = elById('ww-host-vote-cancel');
    if (voteCancelBtn) {
      voteCancelBtn.onclick = () => {
        const st = getState();
        if (!st || st.phase !== 'DAY' || !st.voteLock) return;
        E()?.cancelVoteLock?.();
      };
    }

    const resetBtn = elById('ww-host-reset-game');
    if (resetBtn) {
      resetBtn.onclick = async () => {
        const ok = await askConfirm(
          'Reset ván?',
          'Reset ván đang chơi và đưa cả hội về phòng chờ? Người chơi vẫn ở trong phòng.'
        );
        if (ok) {
          lastHostSceneKey = '';
          E()?.returnToLobby?.();
        }
      };
    }
  }

  // ==================== SCENE FX ====================
  function runHostScene(state) {
    if (!state) return;
    const key = `${state.phase}:${state.nightNumber}`;
    if (key === lastHostSceneKey) return;
    lastHostSceneKey = key;
    // Ban ngày bị ngắt quãng bởi xem thẻ, Thợ Săn, bầu Trưởng Làng: chỉ chiếu cảnh "Trời sáng" một lần
    if (state.phase === 'DAY') {
      const dayKey = `${state.gameNo || 0}:${state.nightNumber}`;
      if (dayKey === lastDaySceneKey) return;
      lastDaySceneKey = dayKey;
    }

    const audio = Audio();
    const fx = SceneFX();

    if (state.phase === 'ROLE_REVEAL') {
      audio?.playStart?.();
      fx?.playPhase?.({
        mode: 'role',
        icon: '🃏',
        kicker: 'CHIA VAI BÍ MẬT',
        title: 'VAI TRÒ CỦA BẠN',
        sub: 'Nhấn & giữ thẻ trên điện thoại để xem — thả tay thẻ tự úp lại.',
        duration: 2300
      });
    } else if (state.phase === 'NIGHT') {
      audio?.playNightAmbience?.();
      audio?.startNightAmbience?.();
      fx?.playPhase?.({
        mode: 'night',
        icon: '🌙',
        kicker: `MÀN ĐÊM ${state.nightNumber}`,
        title: `ĐÊM ${state.nightNumber}`,
        sub: 'Trời tối rồi, xin mời cả làng nhắm mắt lại.',
        duration: 2200
      });
    } else if (state.phase === 'DAY') {
      audio?.stopNightAmbience?.();
      fx?.playPhase?.({
        mode: 'day',
        icon: '☀️',
        kicker: `BÌNH MINH NGÀY ${state.nightNumber}`,
        title: 'TRỜI SÁNG',
        sub: 'Cả làng mở mắt và lắng nghe Bot Quản Trò.',
        duration: 2400
      });
    } else if (state.phase === 'HUNTER_REVENGE') {
      audio?.stopNightAmbience?.();
      fx?.flash?.('rgba(244, 63, 94, 0.3)');
      fx?.shake?.();
    } else if (state.phase === 'CARD_CHECK' || state.phase === 'SHERIFF_ELECTION' || state.phase === 'SHERIFF_TRANSFER' || state.phase === 'LAST_WORDS') {
      audio?.stopNightAmbience?.();
    } else if (state.phase === 'GAME_OVER') {
      audio?.stopNightAmbience?.();
      fx?.celebrate?.();
      fx?.flash?.('rgba(251, 191, 36, 0.24)');
    }
  }

  // ==================== LOBBY RENDERING ====================
  function updateHostGuideSpeakButtons(activeKey) {
    activeHostSpeechKey = activeKey || '';
    if (typeof document === 'undefined') return;
    document.querySelectorAll('[data-host-speak-key]').forEach((btn) => {
      const playing = Boolean(activeHostSpeechKey && btn.dataset.hostSpeakKey === activeHostSpeechKey);
      btn.classList.toggle('is-speaking', playing);
      btn.setAttribute('aria-pressed', String(playing));
      btn.textContent = playing
        ? (btn.dataset.activeLabel || '⏹️ Dừng đọc')
        : (btn.dataset.idleLabel || '🔊 Đọc');
    });
  }

  function speakHostGuide(key, text) {
    const audio = Audio();
    if (!audio || typeof audio.speak !== 'function' || !text) return;
    if (activeHostSpeechKey === key && typeof audio.isSpeaking === 'function' && audio.isSpeaking()) {
      audio.stopSpeech?.();
      updateHostGuideSpeakButtons('');
      return;
    }
    audio.unlock?.();
    audio.speak(text, {
      preferBrowser: true,
      allowLangFallback: true,
      forceSpeak: true,
      onStart: () => updateHostGuideSpeakButtons(key),
      onEnd: () => updateHostGuideSpeakButtons(''),
      onError: () => updateHostGuideSpeakButtons('')
    });
  }

  function ensureHostRoleGuideBox(configEl) {
    if (typeof document === 'undefined' || !configEl || !configEl.parentNode) return null;
    let box = elById('ww-host-role-guide-box');
    if (!box) {
      box = document.createElement('section');
      box.id = 'ww-host-role-guide-box';
      box.className = 'ww-host-role-guide-box';
      if (configEl.nextSibling) {
        configEl.parentNode.insertBefore(box, configEl.nextSibling);
      } else {
        configEl.parentNode.appendChild(box);
      }
    }
    return box;
  }

  function renderHostRoleGuideBox(configEl) {
    const box = ensureHostRoleGuideBox(configEl);
    if (!box) return;
    const gd = GD();
    const rolesMap = gd.WEREWOLF_ROLES || {};
    const faqs = Array.isArray(gd.ROLE_FAQ_TOPICS) ? gd.ROLE_FAQ_TOPICS : [];
    const role = rolesMap[selectedGuideRoleId] || rolesMap.werewolf || null;

    box.innerHTML = '';

    const topBar = document.createElement('div');
    topBar.className = 'ww-guide-header';

    const title = document.createElement('div');
    title.className = 'ww-guide-title';
    title.innerHTML = activeHostGuideMode === 'faq'
      ? '<strong>❓ Giải đáp luật chơi dễ nhầm</strong><small>Bấm 🔊 để máy Quản Trò đọc to cho cả bàn nghe</small>'
      : `<strong>${escapeHtml(role?.icon || '📜')} Hướng dẫn: ${escapeHtml(role?.name || 'Vai trò')}</strong><small>${escapeHtml(role?.teamName || '')} — Bấm tên vai trò hoặc 🔊 ở trên để xem &amp; nghe</small>`;

    const actions = document.createElement('div');
    actions.className = 'ww-guide-actions';

    if (activeHostGuideMode !== 'faq' && role) {
      const roleSpeechKey = `host-role:${role.id}`;
      const readBtn = document.createElement('button');
      readBtn.type = 'button';
      readBtn.className = 'btn btn-primary btn-sm';
      readBtn.dataset.hostSpeakKey = roleSpeechKey;
      readBtn.dataset.idleLabel = '🔊 Đọc hướng dẫn';
      readBtn.textContent = '🔊 Đọc hướng dẫn';
      readBtn.onclick = () => {
        speakHostGuide(roleSpeechKey, role.speechGuide || `${role.name}. ${role.howToPlay || role.desc}`);
      };
      actions.appendChild(readBtn);
    }

    const modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.className = `btn btn-sm ${activeHostGuideMode === 'faq' ? 'btn-secondary' : 'btn-ghost'}`;
    modeBtn.textContent = activeHostGuideMode === 'faq' ? '📜 Xem vai đang chọn' : '❓ Tình Nhân & câu hay gặp';
    modeBtn.onclick = () => {
      activeHostGuideMode = activeHostGuideMode === 'faq' ? 'role' : 'faq';
      renderHostRoleGuideBox(configEl);
    };
    actions.appendChild(modeBtn);

    topBar.append(title, actions);
    box.appendChild(topBar);

    if (activeHostGuideMode === 'faq') {
      const faqList = document.createElement('div');
      faqList.className = 'ww-guide-faq-list';
      faqs.forEach((topic) => {
        const item = document.createElement('div');
        item.className = 'ww-guide-faq-item';
        const head = document.createElement('div');
        head.className = 'ww-guide-faq-head';
        const q = document.createElement('strong');
        q.textContent = `${topic.icon || '❓'} ${topic.title}`;
        const key = `host-faq:${topic.id}`;
        const speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'btn btn-ghost btn-sm';
        speakBtn.dataset.hostSpeakKey = key;
        speakBtn.dataset.idleLabel = '🔊 Nghe';
        speakBtn.textContent = '🔊 Nghe';
        speakBtn.onclick = () => speakHostGuide(key, topic.speechText || topic.answer);
        head.append(q, speakBtn);
        const ans = document.createElement('p');
        ans.textContent = topic.answer;
        item.append(head, ans);
        faqList.appendChild(item);
      });
      box.appendChild(faqList);
    } else if (role) {
      const content = document.createElement('div');
      content.className = 'ww-guide-content';
      const rows = [
        { label: '📌 Tóm tắt', text: role.desc },
        { label: '🌙 Ban đêm', text: role.nightWake },
        { label: '🎮 Cách chơi', text: role.howToPlay },
        { label: '🏆 Điều kiện thắng', text: role.winRule },
        { label: '💡 Lưu ý quan trọng', text: role.tip }
      ];
      rows.forEach((entry) => {
        if (!entry.text) return;
        const p = document.createElement('p');
        p.className = 'ww-guide-line';
        const s = document.createElement('strong');
        s.textContent = `${entry.label}: `;
        p.append(s, document.createTextNode(entry.text));
        content.appendChild(p);
      });
      box.appendChild(content);
    }

    updateHostGuideSpeakButtons(activeHostSpeechKey);
  }

  function renderPresetBar(configEl, playerCount) {
    const bar = ensurePresetBar(configEl);
    if (!bar) return;

    const presets = Array.isArray(GD().ROLE_PRESETS) && GD().ROLE_PRESETS.length > 0
      ? GD().ROLE_PRESETS
      : FALLBACK_PRESETS;

    bar.innerHTML = '';

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;';
    const title = document.createElement('strong');
    title.textContent = '⚡ Chọn nhanh bộ vai';
    title.style.fontSize = '0.88rem';
    const sub = document.createElement('small');
    sub.textContent = 'Đã cân bằng sẵn theo số người trong phòng';
    sub.style.opacity = '0.72';
    head.append(title, sub);

    const grid = document.createElement('div');
    grid.className = 'preset-grid';
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0.45rem;';

    presets.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isActive = activePresetId === preset.id;
      btn.className = `btn btn-sm ${isActive ? 'btn-primary' : 'btn-secondary'}`;
      btn.title = preset.desc || preset.name;
      const minPlayers = Number(preset.minPlayers) || 5;
      const tooFew = (Number(playerCount) || 0) < minPlayers;
      btn.disabled = tooFew;
      btn.style.cssText =
        'display:flex;flex-direction:column;align-items:flex-start;gap:0.15rem;padding:0.48rem 0.65rem;text-align:left;height:auto;';

      const topLine = document.createElement('span');
      topLine.style.cssText = 'display:flex;align-items:center;gap:0.35rem;font-weight:700;width:100%;justify-content:space-between;';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = `${preset.icon || '🎲'} ${preset.name}`;
      const badgeSpan = document.createElement('span');
      badgeSpan.textContent = tooFew ? `từ ${minPlayers} người` : preset.badge || '';
      badgeSpan.style.cssText = 'font-size:0.68rem;opacity:0.85;padding:0.05rem 0.35rem;border-radius:999px;background:rgba(255,255,255,0.12);';
      topLine.append(nameSpan, badgeSpan);

      const descSpan = document.createElement('small');
      descSpan.textContent = preset.desc || '';
      descSpan.style.cssText = 'font-size:0.72rem;opacity:0.78;line-height:1.25;font-weight:400;';

      btn.append(topLine, descSpan);
      btn.addEventListener('click', () => {
        activePresetId = preset.id;
        E()?.applyRolePreset?.(preset.id);
        AppUI()?.showToast?.(`Đã áp dụng bộ "${preset.icon || ''} ${preset.name}"!`);
      });

      grid.appendChild(btn);
    });

    bar.append(head, grid);
  }

  function createCheckboxSettingRow({ id, label, hint, checked, onChange }) {
    const wrap = document.createElement('div');
    wrap.className = 'setting-row';

    const row = document.createElement('label');
    row.style.cssText = 'display:flex;align-items:center;gap:0.55rem;cursor:pointer;font-weight:700;font-size:0.95rem;';

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    if (id) cb.id = id;
    cb.checked = Boolean(checked);
    cb.style.cssText = 'width:1.05rem;height:1.05rem;accent-color:#8b5cf6;cursor:pointer;';
    cb.addEventListener('change', () => onChange(cb.checked));

    const span = document.createElement('span');
    span.textContent = label;
    row.append(cb, span);
    wrap.appendChild(row);

    if (hint) {
      const small = document.createElement('small');
      small.textContent = hint;
      wrap.appendChild(small);
    }
    return wrap;
  }

  function createSelectSettingRow({ id, label, hint, value, options, disabled, hidden, onChange }) {
    const wrap = document.createElement('div');
    wrap.className = 'setting-row';
    wrap.hidden = Boolean(hidden);

    const title = document.createElement('strong');
    title.textContent = label;

    const select = document.createElement('select');
    if (id) select.id = id;
    select.disabled = Boolean(disabled);
    select.style.cssText =
      'padding:0.48rem 0.65rem;border-radius:10px;background:rgba(15,23,42,0.85);color:#f8fafc;border:1px solid rgba(148,163,184,0.28);font:inherit;font-size:0.9rem;';

    options.forEach((opt) => {
      const o = document.createElement('option');
      o.value = String(opt.value);
      o.textContent = opt.label;
      if (String(opt.value) === String(value)) o.selected = true;
      select.appendChild(o);
    });

    select.addEventListener('change', () => onChange(select.value));
    wrap.append(title, select);

    if (hint) {
      const small = document.createElement('small');
      small.textContent = hint;
      wrap.appendChild(small);
    }
    return wrap;
  }

  function renderHostSettings(state) {
    const box = elById('ww-host-settings');
    if (!box) return;
    const c = ctx();
    const defSettings = c.DEFAULT_SETTINGS || {
      voteTimeLimit: 0,
      tieRule: 'revote',
      autoVoteLock: true,
      revealOnDeath: false,
      nightPace: 'normal',
      sheriffEnabled: false,
      lastWordsEnabled: false,
      lastWordsSeconds: 25,
      storyTheme: 'classic',
      dynamicEvents: false,
      campaignMode: false
    };
    const cur = typeof c.normalizeSettings === 'function'
      ? c.normalizeSettings(state.settings)
      : { ...defSettings, ...(state.settings || {}) };
    const voteOptions = Array.isArray(c.VOTE_TIME_OPTIONS) ? c.VOTE_TIME_OPTIONS : [0, 60, 90, 120, 180, 300];
    const nightPaceCfg = c.NIGHT_PACE_CONFIG || {
      fast: { label: 'Nhanh' },
      normal: { label: 'Vừa' },
      slow: { label: 'Chậm' }
    };

    const voteLabel = (sec) => {
      if (!sec) return 'Không giới hạn';
      if (sec % 60 === 0) return `${sec / 60} phút`;
      return `${Math.floor(sec / 60)},5 phút`;
    };

    const rows = [
      {
        title: '⏰ Giới hạn thời gian bỏ phiếu ban ngày',
        hint: 'Hết giờ, Bot tự chốt theo phiếu hiện có (ai chưa bỏ phiếu coi như phiếu trắng). Mặc định: không giới hạn.',
        options: voteOptions.map((v) => ({ label: voteLabel(v), on: cur.voteTimeLimit === v, key: 'voteTimeLimit', val: v }))
      },
      {
        title: '🤝 Khi hòa phiếu',
        hint: 'Mặc định: bỏ phiếu lại một lần giữa những người đang hòa, hòa nữa thì không ai bị treo cổ.',
        options: [
          { label: 'Bỏ phiếu lại 1 lần', on: cur.tieRule === 'revote', key: 'tieRule', val: 'revote' },
          { label: 'Không ai bị treo cổ', on: cur.tieRule === 'none', key: 'tieRule', val: 'none' }
        ]
      },
      {
        title: '⚖️ Chốt phiếu',
        hint: 'Mặc định: khi mọi người đã bỏ phiếu, Bot đếm ngược 8 giây rồi tự chốt.',
        options: [
          { label: 'Tự chốt khi bỏ phiếu xong', on: cur.autoVoteLock, key: 'autoVoteLock', val: true },
          { label: 'Quản Trò tự bấm chốt', on: !cur.autoVoteLock, key: 'autoVoteLock', val: false }
        ]
      },
      {
        title: '🌙 Nhịp đêm',
        hint: 'Bot chờ ngẫu nhiên một lúc ở mỗi lượt, kể cả khi vai đó đã chết — để không ai đoán ra ai còn sống.',
        options: Object.entries(nightPaceCfg).map(([key, cfg]) => ({
          label: cfg.label,
          on: cur.nightPace === key,
          key: 'nightPace',
          val: key
        }))
      }
    ];

    box.innerHTML = '';
    rows.forEach((row) => {
      const wrap = document.createElement('div');
      wrap.className = 'setting-row';
      const title = document.createElement('strong');
      title.textContent = row.title;
      const seg = document.createElement('div');
      seg.className = 'seg';
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', row.title);
      row.options.forEach((opt) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `seg-btn${opt.on ? ' is-on' : ''}`;
        b.textContent = opt.label;
        b.setAttribute('aria-pressed', String(opt.on));
        b.addEventListener('click', () => updateSetting(opt.key, opt.val));
        seg.appendChild(b);
      });
      const hint = document.createElement('small');
      hint.textContent = row.hint;
      wrap.append(title, seg, hint);
      box.appendChild(wrap);
    });

    box.appendChild(
      createCheckboxSettingRow({
        id: 'ww-set-reveal',
        label: '🃏 Lật vai khi chết',
        hint: 'Bật: ai chết thì cả làng thấy vai của người đó. Tắt (mặc định): giữ bí mật tới cuối ván, khó đoán hơn.',
        checked: cur.revealOnDeath,
        onChange: (checked) => updateSetting('revealOnDeath', checked)
      })
    );

    box.appendChild(
      createCheckboxSettingRow({
        id: 'ww-set-sheriff',
        label: '👑 Bầu Trưởng Làng (1,5 phiếu)',
        hint: 'Đầu Ngày 1 cả làng bầu 1 Trưởng Làng nắm 1,5 phiếu. Nếu Trưởng Làng chết có thể trao lại huy hiệu.',
        checked: cur.sheriffEnabled,
        onChange: (checked) => updateSetting('sheriffEnabled', checked)
      })
    );

    box.appendChild(
      createCheckboxSettingRow({
        id: 'ww-set-lastwords',
        label: '🗣️ Lời Trăng Trối trước khi chia tay',
        hint: 'Người vừa bị loại có thời gian phát biểu trăng trối trước khi chuyển pha.',
        checked: cur.lastWordsEnabled,
        onChange: (checked) => updateSetting('lastWordsEnabled', checked)
      })
    );

    box.appendChild(
      createSelectSettingRow({
        id: 'ww-set-lastwords-sec',
        label: '⏱️ Thời lượng Lời Trăng Trối',
        hint: 'Chỉ áp dụng khi bật Lời Trăng Trối.',
        value: cur.lastWordsSeconds || 25,
        options: LAST_WORDS_SECONDS_OPTIONS,
        disabled: !cur.lastWordsEnabled,
        hidden: !cur.lastWordsEnabled,
        onChange: (val) => updateSetting('lastWordsSeconds', Number(val) || 25)
      })
    );

    box.appendChild(
      createSelectSettingRow({
        id: 'ww-set-story-theme',
        label: '📖 Chủ đề lời dẫn',
        hint: 'Đổi chữ hiện trên màn hình. Giọng thu sẵn vẫn đọc câu cổ điển.',
        value: cur.storyTheme || 'classic',
        options: STORY_THEME_OPTIONS,
        disabled: false,
        hidden: false,
        onChange: (val) => updateSetting('storyTheme', val)
      })
    );

    box.appendChild(
      createCheckboxSettingRow({
        id: 'ww-set-dynamic-events',
        label: '🎭 Lời dẫn biến thiên theo diễn biến thật',
        hint: 'Bot tự chèn bình luận theo tình huống (đêm yên bình liên tiếp, cặp đôi, chung cuộc...).',
        checked: cur.dynamicEvents,
        onChange: (checked) => updateSetting('dynamicEvents', checked)
      })
    );

    box.appendChild(
      createCheckboxSettingRow({
        id: 'ww-set-campaign-mode',
        label: '📖 Đêm Liên Hoàn (nhớ kết quả ván trước)',
        hint: 'Ghi nhớ phe thắng và nạn nhân ván trước để nối mạch truyện xuyên suốt buổi chơi.',
        checked: cur.campaignMode,
        onChange: (checked) => updateSetting('campaignMode', checked)
      })
    );

    const resetBtn = elById('ww-host-settings-reset');
    if (resetBtn) {
      resetBtn.onclick = () => E()?.resetSettings?.();
      const isDefault = Object.keys(defSettings).every((k) => cur[k] === defSettings[k]);
      resetBtn.hidden = isDefault;
    }
  }

  function renderHostLobby(state) {
    const session = getSession();
    const c = ctx();
    const players = Array.isArray(state.players) ? state.players : [];
    const count = players.length;
    const readyCount = players.filter((p) => p.ready).length;

    const countEl = elById('ww-host-player-count');
    if (countEl) countEl.textContent = String(count);
    const readyEl = elById('ww-host-ready-summary');
    if (readyEl) readyEl.textContent = `${readyCount}/${count} sẵn sàng`;

    const listEl = elById('ww-host-player-list');
    if (listEl) {
      listEl.innerHTML = '';
      if (count === 0) {
        const empty = document.createElement('li');
        empty.className = 'player-item';
        empty.textContent = 'Chưa có ai vào phòng. Hãy quét QR hoặc nhập mã phòng trên điện thoại.';
        listEl.appendChild(empty);
      } else {
        players.forEach((p) => {
          const li = document.createElement('li');
          li.className = 'player-item pop-in';
          const left = buildPlayerLabelEl(p, 'avatar-md');

          const right = document.createElement('div');
          right.style.cssText = 'display:flex;gap:0.45rem;align-items:center;';

          const badge = document.createElement('span');
          badge.className = `pill ${p.ready ? 'pill-ready' : 'pill-wait'}`;
          badge.textContent = p.ready ? 'Sẵn sàng' : 'Đang chờ';

          const kickBtn = document.createElement('button');
          kickBtn.type = 'button';
          kickBtn.className = 'btn btn-ghost btn-sm';
          kickBtn.textContent = '✕';
          kickBtn.setAttribute('aria-label', `Xóa ${p.name}`);
          kickBtn.addEventListener('click', () => {
            E()?.kickPlayer?.(p.id);
          });

          if (!p.isDemo && session && typeof session.isClientOnline === 'function' && !session.isClientOnline(p.id)) {
            li.classList.add('is-offline');
            const off = document.createElement('span');
            off.className = 'pill pill-wait';
            off.textContent = '🔴 Mất kết nối';
            right.appendChild(off);
          }

          right.append(badge, kickBtn);
          li.append(left, right);
          listEl.appendChild(li);
        });
      }
    }

    const configEl = elById('ww-host-role-config');
    let totalRoles = 0;
    const rolesCfg = state.rolesConfig || {};

    if (configEl) {
      renderPresetBar(configEl, count);
      configEl.innerHTML = '';

      const gd = GD();
      const rolesMap = gd.WEREWOLF_ROLES || {};
      const order = Array.isArray(gd.ROLE_ORDER) && gd.ROLE_ORDER.length > 0 ? gd.ROLE_ORDER : FALLBACK_ROLE_ORDER;

      order.forEach((roleId) => {
        const role = rolesMap[roleId];
        if (!role) return;
        const val = Number(rolesCfg[roleId]) || 0;
        totalRoles += val;

        const row = document.createElement('div');
        row.className = 'role-config-row';
        if (activeHostGuideMode === 'role' && selectedGuideRoleId === roleId) {
          row.classList.add('is-guide-selected');
        }

        const info = document.createElement('div');
        info.className = 'role-config-info is-clickable';
        info.setAttribute('role', 'button');
        info.tabIndex = 0;
        info.title = `Xem hướng dẫn vai ${role.name}`;
        const selectGuideRole = () => {
          activeHostGuideMode = 'role';
          selectedGuideRoleId = roleId;
          configEl.querySelectorAll('.role-config-row').forEach((r) => r.classList.remove('is-guide-selected'));
          row.classList.add('is-guide-selected');
          renderHostRoleGuideBox(configEl);
        };
        info.addEventListener('click', selectGuideRole);
        info.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            selectGuideRole();
          }
        });
        const icon = document.createElement('span');
        icon.textContent = role.icon;
        icon.setAttribute('aria-hidden', 'true');

        const txt = document.createElement('div');
        txt.innerHTML = `<strong>${escapeHtml(role.name)}</strong><small>${escapeHtml(role.teamName)}</small>`;
        info.append(icon, txt);

        const controls = document.createElement('div');
        controls.className = 'role-config-controls';

        const guideSpeakBtn = document.createElement('button');
        guideSpeakBtn.type = 'button';
        guideSpeakBtn.className = 'btn btn-ghost btn-sm role-guide-speak-btn';
        guideSpeakBtn.dataset.hostSpeakKey = `host-role:${roleId}`;
        guideSpeakBtn.dataset.idleLabel = '🔊';
        guideSpeakBtn.dataset.activeLabel = '⏹️';
        guideSpeakBtn.textContent = '🔊';
        guideSpeakBtn.title = `Nghe giải thích vai ${role.name}`;
        guideSpeakBtn.setAttribute('aria-label', `Nghe hướng dẫn vai ${role.name}`);
        guideSpeakBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          selectGuideRole();
          speakHostGuide(`host-role:${roleId}`, role.speechGuide || `${role.name}. ${role.howToPlay || role.desc}`);
        });

        const stepper = document.createElement('div');
        stepper.className = 'stepper';
        const minus = document.createElement('button');
        minus.type = 'button';
        minus.textContent = '−';
        minus.setAttribute('aria-label', `Giảm ${role.name}`);
        minus.addEventListener('click', () => {
          activePresetId = null;
          E()?.updateRoleCount?.(roleId, -1);
        });

        const num = document.createElement('span');
        num.textContent = String(val);

        const plus = document.createElement('button');
        plus.type = 'button';
        plus.textContent = '+';
        plus.setAttribute('aria-label', `Tăng ${role.name}`);
        plus.addEventListener('click', () => {
          activePresetId = null;
          E()?.updateRoleCount?.(roleId, 1);
        });

        stepper.append(minus, num, plus);
        controls.append(guideSpeakBtn, stepper);
        row.append(info, controls);
        configEl.appendChild(row);
      });
      renderHostRoleGuideBox(configEl);
    } else if (typeof c.getRoleCountTotal === 'function') {
      totalRoles = c.getRoleCountTotal(rolesCfg);
    }

    renderHostSettings(state);

    const totalNote = elById('ww-host-role-total');
    const R = _win.WWRules;
    const problem = R ? R.validateSetup(rolesCfg, count) : '';
    const caution = R && !problem ? R.setupWarning(rolesCfg) : '';
    const canStart = !problem && readyCount === count;

    if (totalNote) {
      if (problem) {
        totalNote.textContent = `⚠️ ${problem}`;
      } else if (readyCount < count) {
        totalNote.textContent = `✅ Đủ ${totalRoles} vai. Đang chờ ${count - readyCount} người ấn Sẵn sàng.`;
      } else {
        totalNote.textContent = `🎉 Đủ ${count} người sẵn sàng, bắt đầu được rồi!`;
      }
      if (caution) totalNote.textContent += ` ⚠️ ${caution}`;
    }

    const startBtn = elById('ww-host-start-btn');
    if (startBtn) startBtn.disabled = !canStart;

    const lastBtn = elById('ww-host-last-game-btn');
    if (lastBtn) {
      const hasLast = typeof c.readLastGame === 'function' ? Boolean(c.readLastGame()) : Boolean(c.lsGet?.('hq_ww_last_game'));
      lastBtn.hidden = !hasLast;
    }
  }

  // ==================== COUNTDOWN SYNC (DAY, VOTE LOCK, LAST WORDS, PAUSE) ====================
  function remainingMsOf(obj, deadlineField, state) {
    if (!obj) return 0;
    if (state && state.isPaused && typeof obj.pausedRemainingMs === 'number') {
      return Math.max(0, obj.pausedRemainingMs);
    }
    return Math.max(0, (obj[deadlineField] || 0) - Date.now());
  }

  function hostCountdownText(state) {
    const lock = state.voteLock;
    const remMs = remainingMsOf(lock, 'endsAt', state);
    const left = Math.max(0, Math.ceil(remMs / 1000));
    const pauseTag = state.isPaused ? ' [ĐANG TẠM DỪNG]' : '';
    if (lock.kind === 'lynch') {
      const t = findPlayer(state, lock.targetId);
      return `⏳ Chốt treo cổ ${t ? t.name : ''} sau ${left} giây…${pauseTag}`;
    }
    return `⏳ Không ai bị treo cổ — chốt sau ${left} giây…${pauseTag}`;
  }

  function hostDeadlineText(state) {
    const dd = state && state.dayDeadline;
    if (!dd) return '';
    const remMs = remainingMsOf(dd, 'endsAt', state);
    const pauseTag = state.isPaused ? ' [ĐANG TẠM DỪNG]' : '';
    return `⏰ Hết giờ bỏ phiếu sau ${fmtClock(remMs / 1000)}${state.revoteUsed ? ' (vòng bỏ phiếu lại)' : ''}${pauseTag}`;
  }

  function lastWordsTimerText(state) {
    const lw = state && state.lastWords;
    if (!lw) return '';
    const remMs = remainingMsOf(lw, 'endsAt', state);
    const pauseTag = state.isPaused ? ' [ĐANG TẠM DỪNG]' : '';
    return `⏳ Thời gian trăng trối còn: ${fmtClock(remMs / 1000)}${pauseTag}`;
  }

  function syncHostCountdown() {
    const state = getState();
    const el = elById('ww-host-vote-countdown');
    const cancel = elById('ww-host-vote-cancel');
    const dayEl = elById('ww-host-day-timer');
    const lwTimerEl = elById('ww-host-lastwords-timer');

    const paused = Boolean(state && state.isPaused);
    const inDay = Boolean(state && state.phase === 'DAY');
    const active = Boolean(inDay && state.voteLock);
    const deadlineActive = Boolean(inDay && state.dayDeadline && state.flow && state.flow.key === 'day');
    const lwActive = Boolean(state && state.phase === 'LAST_WORDS' && state.lastWords);

    if (dayEl) {
      dayEl.hidden = !deadlineActive;
      if (deadlineActive) {
        const remMs = remainingMsOf(state.dayDeadline, 'endsAt', state);
        dayEl.textContent = hostDeadlineText(state);
        dayEl.classList.toggle('is-urgent', remMs <= 30000);
      }
    }

    if (el) {
      if (active) {
        el.hidden = false;
        el.textContent = hostCountdownText(state);
        if (cancel) cancel.hidden = false;
      } else {
        const lockPaused = Boolean(inDay && state.voteLockPaused);
        el.hidden = !lockPaused;
        if (lockPaused) el.textContent = '⏸ Đã tạm dừng đếm ngược — có người đổi phiếu thì chạy lại, hoặc ấn Chốt bên dưới.';
        if (cancel) cancel.hidden = true;
      }
    }

    if (lwTimerEl) {
      lwTimerEl.hidden = !lwActive;
      if (lwActive) {
        const lwRemMs = remainingMsOf(state.lastWords, 'endsAt', state);
        lwTimerEl.textContent = lastWordsTimerText(state);
        lwTimerEl.classList.toggle('is-urgent', lwRemMs <= 5000);
      }
    }

    if (!paused && (active || deadlineActive || lwActive)) {
      if (!hostTickTimer) {
        const tick = () => {
          hostTickTimer = null;
          const cur = getState();
          if (!cur || !getIsHost() || cur.isPaused) return;
          const curInDay = cur.phase === 'DAY';
          const lockNow = Boolean(curInDay && cur.voteLock);
          const ddNow = Boolean(curInDay && cur.dayDeadline && cur.flow && cur.flow.key === 'day');
          const lwNow = Boolean(cur.phase === 'LAST_WORDS' && cur.lastWords);
          if (!lockNow && !ddNow && !lwNow) return;
          if (lockNow && el) el.textContent = hostCountdownText(cur);
          if (ddNow && dayEl) {
            const remMs = remainingMsOf(cur.dayDeadline, 'endsAt', cur);
            dayEl.textContent = hostDeadlineText(cur);
            dayEl.classList.toggle('is-urgent', remMs <= 30000);
          }
          if (lwNow && lwTimerEl) {
            const lwRemMs = remainingMsOf(cur.lastWords, 'endsAt', cur);
            lwTimerEl.textContent = lastWordsTimerText(cur);
            lwTimerEl.classList.toggle('is-urgent', lwRemMs <= 5000);
          }
          hostTickTimer = setTimeout(tick, 250);
        };
        hostTickTimer = setTimeout(tick, 250);
      }
    } else {
      clearHostTickTimer();
    }
  }

  // ==================== ACTIVE GAME PHASE RENDERERS ====================
  function renderSheriffBox(state, sheriffBox) {
    if (!sheriffBox) return;
    sheriffBox.innerHTML = '';

    const players = Array.isArray(state.players) ? state.players : [];
    const alivePlayers = players.filter((p) => p.alive);

    if (state.phase === 'SHERIFF_ELECTION') {
      const h = document.createElement('h2');
      h.textContent = '👑 Bầu Trưởng Làng (1,5 phiếu)';

      const desc = document.createElement('p');
      desc.className = 'panel-desc';
      const votedCount = Object.keys(state.sheriffVotes || {}).length;
      desc.textContent = `Người chơi chọn ứng viên trên điện thoại (${votedCount}/${alivePlayers.length} đã bầu). Quản Trò cũng có thể chỉ định trực tiếp hoặc bỏ qua.`;

      const counts = {};
      let skipCount = 0;
      Object.entries(state.sheriffVotes || {}).forEach(([vId, tId]) => {
        const voter = findPlayer(state, vId);
        if (!voter || !voter.alive) return;
        if (tId === '__skip__') skipCount += 1;
        else counts[tId] = (counts[tId] || 0) + 1;
      });

      const list = document.createElement('ul');
      list.className = 'vote-tally-list';

      alivePlayers.forEach((p) => {
        const li = document.createElement('li');
        li.className = 'vote-tally-item';
        li.style.alignItems = 'center';

        const left = document.createElement('div');
        left.style.cssText = 'display:flex;align-items:center;gap:0.55rem;flex-wrap:wrap;';
        left.appendChild(buildPlayerLabelEl(p, 'avatar-md'));

        const votePill = document.createElement('span');
        votePill.className = 'pill pill-ready';
        votePill.textContent = `${counts[p.id] || 0} phiếu`;
        left.appendChild(votePill);

        const assignBtn = document.createElement('button');
        assignBtn.type = 'button';
        assignBtn.className = 'btn btn-primary btn-sm';
        assignBtn.textContent = '👑 Chọn làm Trưởng Làng';
        assignBtn.addEventListener('click', () => {
          E()?.assignSheriffDirect?.(p.id);
        });

        li.append(left, assignBtn);
        list.appendChild(li);
      });

      sheriffBox.append(h, desc, list);

      if (skipCount > 0) {
        const skipNote = document.createElement('p');
        skipNote.className = 'panel-desc';
        skipNote.textContent = `🏳️ Bỏ phiếu trắng: ${skipCount} phiếu`;
        sheriffBox.appendChild(skipNote);
      }

      const skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.className = 'btn btn-secondary btn-block';
      skipBtn.textContent = '⏭️ Bỏ qua — Không bầu Trưởng Làng';
      skipBtn.addEventListener('click', () => {
        E()?.skipSheriffElection?.();
      });
      sheriffBox.appendChild(skipBtn);
    } else if (state.phase === 'SHERIFF_TRANSFER') {
      const oldSheriff = state.sheriffId ? findPlayer(state, state.sheriffId) : null;
      const h = document.createElement('h2');
      h.textContent = '👑 Trao lại Huy hiệu Trưởng Làng';

      const desc = document.createElement('p');
      desc.className = 'result-banner';
      desc.textContent = `Trưởng Làng ${oldSheriff ? oldSheriff.name : ''} đã tử nạn! Chờ Trưởng Làng chọn người kế nhiệm trên điện thoại, hoặc Quản Trò hỗ trợ chọn bên dưới:`;

      const grid = document.createElement('div');
      grid.className = 'lynch-grid';
      alivePlayers.forEach((p) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary target-btn-avatar';
        btn.style.cssText = 'display:flex;align-items:center;gap:0.5rem;justify-content:flex-start;padding:0.55rem 0.8rem;';
        const ui = AppUI();
        if (ui && typeof ui.createAvatarEl === 'function') {
          btn.appendChild(ui.createAvatarEl(p.avatarId, 'avatar-md'));
        }
        const span = document.createElement('span');
        span.textContent = `👑 Trao cho ${p.name}`;
        btn.appendChild(span);
        btn.addEventListener('click', () => {
          E()?.resolveSheriffTransfer?.(p.id);
        });
        grid.appendChild(btn);
      });

      const tearBtn = document.createElement('button');
      tearBtn.type = 'button';
      tearBtn.className = 'btn btn-danger-outline btn-block';
      tearBtn.textContent = '🗑️ Xé bỏ huy hiệu (Không trao cho ai)';
      tearBtn.addEventListener('click', () => {
        E()?.resolveSheriffTransfer?.(null);
      });

      sheriffBox.append(h, desc, grid, tearBtn);
    }
  }

  function renderCardCheckBox(state) {
    const kind = state.cardCheck ? state.cardCheck.kind : '';
    const titleEl = elById('ww-host-cardcheck-title');
    if (titleEl) {
      titleEl.textContent =
        kind === 'role'
          ? '🃏 Mọi người xem vai trò của mình'
          : kind === 'lovers'
          ? '💘 Cả làng mở mắt xem thẻ bài'
          : '👁️ Cả làng kiểm tra thân phận';
    }
    const c = ctx();
    const waiting = typeof c.cardWaitingPlayers === 'function' ? c.cardWaitingPlayers() : [];
    const total = (state.players || []).filter((p) => p.alive && !p.isDemo).length;
    const progressEl = elById('ww-host-cardcheck-progress');
    if (progressEl) progressEl.textContent = `${total - waiting.length}/${total} đã xem xong`;
    const waitingEl = elById('ww-host-cardcheck-waiting');
    if (waitingEl) {
      waitingEl.textContent = waiting.length
        ? `Đang chờ: ${waiting.map((p) => p.name).join(', ')}`
        : 'Mọi người đã xem xong!';
    }
    const goBtn = elById('ww-host-skip-cardcheck');
    if (goBtn) {
      goBtn.textContent =
        kind === 'role'
          ? '🌙 Bắt đầu Đêm 1'
          : kind === 'lovers'
          ? '🌙 Cho cả làng nhắm mắt lại'
          : '⏭️ Đi tiếp luôn, không chờ nữa';
      const primary = kind !== 'dawn' && !waiting.length;
      goBtn.classList.toggle('btn-primary', primary);
      goBtn.classList.toggle('btn-secondary', !primary);
      goBtn.disabled = Boolean(state.isPaused);
    }
  }

  function renderLastWordsBox(state) {
    const victimsEl = elById('ww-host-lastwords-victims');
    if (victimsEl) {
      const names = state.lastWords && Array.isArray(state.lastWords.names) ? state.lastWords.names : [];
      victimsEl.textContent = names.length > 0
        ? `🗣️ Người sắp chia tay: ${names.join(', ')}`
        : '🗣️ Đang phát biểu Lời Trăng Trối...';
    }
  }

  function patchVoteTallyList(tallyEl, state, tally, maxTallyVotes) {
    if (!tallyEl || typeof document === 'undefined') return;
    const entries = Array.isArray(tally?.entries) ? tally.entries : [];

    if (entries.length === 0) {
      const curChildren = Array.from(tallyEl.children || []);
      const existingEmpty = curChildren.find((n) => n?.dataset?.empty === '1');
      if (existingEmpty && curChildren.length === 1) return;
      tallyEl.innerHTML = '';
      const empty = document.createElement('li');
      empty.className = 'vote-tally-item';
      empty.dataset.empty = '1';
      empty.textContent = 'Chưa có ai bỏ phiếu trên điện thoại.';
      tallyEl.appendChild(empty);
      return;
    }

    const sheriffEnabled = Boolean(state.settings && state.settings.sheriffEnabled);
    const existingById = new Map();
    Array.from(tallyEl.children || []).forEach((child) => {
      const tid = child?.dataset?.targetId;
      if (tid) {
        existingById.set(tid, child);
      } else if (child.parentNode === tallyEl) {
        tallyEl.removeChild(child);
      }
    });

    const wantedIds = new Set(entries.map(([tId]) => String(tId)));
    existingById.forEach((node, tid) => {
      if (!wantedIds.has(tid) && node.parentNode === tallyEl) {
        tallyEl.removeChild(node);
        existingById.delete(tid);
      }
    });

    entries.forEach(([tId, voters], idx) => {
      const key = String(tId);
      let li = existingById.get(key);
      let labelWrap;
      let voterWrap;
      let bar;
      let barFill;
      let countPill;

      if (!li) {
        li = document.createElement('li');
        li.className = 'vote-tally-item pop-in';
        li.dataset.targetId = key;

        const leftCol = document.createElement('div');
        labelWrap = document.createElement('div');
        labelWrap.className = 'tally-target-label';

        voterWrap = document.createElement('div');
        voterWrap.className = 'voter-avatars-mini';

        bar = document.createElement('div');
        bar.className = 'vote-bar';
        barFill = document.createElement('span');
        bar.appendChild(barFill);

        leftCol.append(labelWrap, voterWrap, bar);

        countPill = document.createElement('span');
        countPill.className = 'pill pill-ready tally-count-pill';

        li.append(leftCol, countPill);
      } else {
        li.classList.remove('pop-in');
        labelWrap = qs('.tally-target-label', li);
        voterWrap = qs('.voter-avatars-mini', li);
        bar = qs('.vote-bar', li);
        barFill = bar ? qs('span', bar) : null;
        countPill = qs('.tally-count-pill', li);
      }

      if (labelWrap) {
        if (tId === '__skip__') {
          const sig = '__skip__';
          if (labelWrap.dataset.labelSig !== sig) {
            labelWrap.dataset.labelSig = sig;
            labelWrap.innerHTML = '';
            const skipLabel = document.createElement('strong');
            skipLabel.textContent = '🏳️ Bỏ phiếu trắng';
            labelWrap.appendChild(skipLabel);
          }
        } else {
          const targetPlayer = findPlayer(state, tId);
          const sig = `${targetPlayer?.name || '?'}|${targetPlayer?.avatarId || ''}`;
          if (labelWrap.dataset.labelSig !== sig) {
            labelWrap.dataset.labelSig = sig;
            labelWrap.innerHTML = '';
            labelWrap.appendChild(buildPlayerLabelEl(targetPlayer, 'avatar-md'));
          }
        }
      }

      if (voterWrap) {
        const voterItems = voters.map((v) => {
          const isSheriffVoter = Boolean(
            v.isSheriff ||
              (v.weight && v.weight > 1) ||
              (sheriffEnabled && state.sheriffId && v.id === state.sheriffId)
          );
          return { v, isSheriffVoter };
        });
        const voterSig = voterItems
          .map(({ v, isSheriffVoter }) => `${v.id}:${v.name}:${v.avatarId || ''}:${isSheriffVoter ? 1 : 0}`)
          .join('|');
        if (voterWrap.dataset.voterSig !== voterSig) {
          voterWrap.dataset.voterSig = voterSig;
          voterWrap.innerHTML = '';
          const ui = AppUI();
          voterItems.forEach(({ v, isSheriffVoter }) => {
            const pill = document.createElement('span');
            pill.className = `voter-pill-mini${isSheriffVoter ? ' is-sheriff' : ''}`;
            if (isSheriffVoter) pill.title = 'Trưởng Làng (1.5 phiếu)';
            if (ui && typeof ui.createAvatarEl === 'function') {
              pill.appendChild(ui.createAvatarEl(v.avatarId, 'avatar-sm'));
            }
            const vName = document.createElement('span');
            vName.textContent = isSheriffVoter ? `${v.name} ⭐` : v.name;
            pill.appendChild(vName);
            voterWrap.appendChild(pill);
          });
        }
      }

      const weightedTotal =
        tally.weights && typeof tally.weights[tId] === 'number' ? tally.weights[tId] : voters.length;
      const pct = Math.max(7, Math.round((weightedTotal / maxTallyVotes) * 100));

      if (bar) {
        bar.classList.toggle('is-leading', tId === tally.leaderId && !tally.isTie);
      }
      if (barFill) {
        barFill.style.width = `${pct}%`;
      }
      if (countPill) {
        countPill.textContent = `${formatVoteCount(weightedTotal)} phiếu`;
      }

      const currentAtIdx = tallyEl.children ? tallyEl.children[idx] : null;
      if (currentAtIdx !== li) {
        tallyEl.insertBefore(li, currentAtIdx || null);
      }
    });
  }

  function renderHostActiveGame(state) {
    ensureIngameDynamicUI();
    const c = ctx();
    const players = Array.isArray(state.players) ? state.players : [];
    // Người vừa chết mà Bot chưa đọc tên thì vẫn tính là còn sống trên màn hình
    const hiddenDead = new Set(state.unrevealed || []);
    const aliveCount = players.filter((p) => p.alive || hiddenDead.has(p.id)).length;
    const voteOpen = state.phase === 'DAY' && Boolean(state.flow && state.flow.key === 'day');
    const isPaused = Boolean(state.isPaused);
    const canPause = state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER';

    const phaseMap = {
      ROLE_REVEAL: 'CHIA VAI TRÒ',
      CARD_CHECK: 'XEM THẺ BÀI',
      NIGHT: `ĐÊM ${state.nightNumber}`,
      HUNTER_REVENGE: state.pendingRevengeRole === 'avenger' ? 'KẺ BÁO THÙ RA TAY' : 'THỢ SĂN RA TAY',
      SHERIFF_ELECTION: 'BẦU TRƯỞNG LÀNG',
      SHERIFF_TRANSFER: 'TRAO HUY HIỆU',
      LAST_WORDS: 'LỜI TRĂNG TRỐI',
      DAY: `NGÀY ${state.nightNumber}`,
      GAME_OVER: 'KẾT THÚC'
    };

    const phaseBadge = elById('ww-host-phase-badge');
    if (phaseBadge) phaseBadge.textContent = phaseMap[state.phase] || state.phase;
    const aliveBadge = elById('ww-host-alive-count');
    if (aliveBadge) aliveBadge.textContent = `Còn sống: ${aliveCount}/${players.length}`;
    const botTextEl = elById('ww-host-bot-text');
    if (botTextEl) botTextEl.textContent = state.botText || '';

    // [B3] Update Pause button & banner
    const pauseBtn = elById('ww-host-pause-btn');
    if (pauseBtn) {
      pauseBtn.hidden = !canPause;
      pauseBtn.textContent = isPaused ? '▶️ Tiếp tục' : '⏸️ Tạm dừng';
      pauseBtn.classList.toggle('is-paused', isPaused);
      pauseBtn.classList.toggle('btn-primary', isPaused);
      pauseBtn.classList.toggle('btn-ghost', !isPaused);
    }
    const pauseBanner = elById('ww-host-pause-banner');
    if (pauseBanner) {
      pauseBanner.hidden = !(canPause && isPaused);
    }

    // Board & Game Over layout
    const isOver = state.phase === 'GAME_OVER';
    const boardEl = elById('ww-host-board');
    const gameEl = elById('ww-host-game');
    if (gameEl) gameEl.classList.toggle('is-gameover', isOver);
    if (boardEl) {
      boardEl.hidden = isOver;
      if (!isOver) {
        const vm = E()?.buildHostBoardVm?.() || c.buildHostBoardVm?.();
        if (vm) WWViews()?.hostBoard?.(boardEl, vm);
      }
    }

    syncHostCountdown();

    const nightBox = elById('ww-host-night-box');
    const dayBox = elById('ww-host-day-box');
    const overBox = elById('ww-host-gameover-box');
    const hunterWait = elById('ww-host-hunter-wait');
    const sheriffBox = elById('ww-host-sheriff-box');
    const lastWordsBox = elById('ww-host-lastwords-box');

    const cardBox = elById('ww-host-cardcheck-box');
    const checkingCards = Boolean(state.cardCheck);
    if (cardBox) cardBox.hidden = !checkingCards;
    if (checkingCards) renderCardCheckBox(state);
    const nightGate = elById('ww-host-night-gate');
    if (nightGate) {
      nightGate.hidden = !(state.phase === 'DAY' && state.flow && state.flow.key === 'to_night');
      const nightBtn = elById('ww-host-start-night');
      if (nightBtn) {
        nightBtn.textContent = `🌙 Bắt đầu Đêm ${(state.nightNumber || 0) + 1}`;
        nightBtn.disabled = isPaused;
      }
    }
    if (nightBox) nightBox.hidden = state.phase !== 'NIGHT' || checkingCards;
    // Chưa mở bỏ phiếu thì ẩn bảng phiếu, chỉ để lại lời báo
    ['.live-vote-box', '.execution-box'].forEach((sel) => {
      const node = dayBox ? qs(sel, dayBox) : null;
      if (node) node.hidden = !voteOpen;
    });
    if (dayBox) dayBox.hidden = !(state.phase === 'DAY' || state.phase === 'HUNTER_REVENGE');
    if (hunterWait) hunterWait.hidden = state.phase !== 'HUNTER_REVENGE';
    if (sheriffBox) sheriffBox.hidden = !(state.phase === 'SHERIFF_ELECTION' || state.phase === 'SHERIFF_TRANSFER');
    if (lastWordsBox) lastWordsBox.hidden = state.phase !== 'LAST_WORDS';
    if (overBox) overBox.hidden = state.phase !== 'GAME_OVER';

    // 1. Night Steps (all 9 roles via NIGHT_STEP_META)
    if (state.phase === 'NIGHT') {
      const stepsEl = elById('ww-host-night-steps');
      if (stepsEl) {
        stepsEl.innerHTML = '';
        const order = E()?.getActiveNightOrder?.() || c.getActiveNightOrder?.() || [];
        const stepMeta = c.NIGHT_STEP_META || {};
        const curIdx = state.nightStep ? order.indexOf(state.nightStep) : -1;

        order.forEach((stepKey, idx) => {
          const li = document.createElement('li');
          li.className = 'night-step-item';
          if (state.phase === 'NIGHT') {
            if (idx < curIdx) li.classList.add('done');
            else if (idx === curIdx) li.classList.add('active');
          }
          const meta = stepMeta[stepKey];
          const labelSpan = document.createElement('span');
          labelSpan.textContent = meta ? meta.label : stepKey;

          const statusSpan = document.createElement('span');
          statusSpan.textContent =
            state.phase === 'NIGHT' && idx === curIdx ? 'Đang chờ...' : idx < curIdx ? 'Xong' : '';

          li.append(labelSpan, statusSpan);
          stepsEl.appendChild(li);
        });
      }
    }

    // 2. Day & Revenge (Silenced banner, Hunter/Avenger wait, Weighted Vote Tally, Manual Lynch)
    if (state.phase === 'DAY' || state.phase === 'HUNTER_REVENGE') {
      const resultBanner = elById('ww-host-night-result-banner');
      if (resultBanner) {
        resultBanner.textContent = state.lastDawnSummary || '';
        resultBanner.hidden = !state.lastDawnSummary;
      }

      // [G3] Spellcaster silenced banner
      const silencedBanner = elById('ww-host-silenced-banner');
      if (silencedBanner) {
        // Chết là hết bị khóa miệng (Thợ Săn còn phải hô bắn). Chưa đọc tên người chết thì cứ hiện như thường, khỏi lộ.
        const silencedTarget = state.silencedId ? findPlayer(state, state.silencedId) : null;
        if (silencedTarget && (silencedTarget.alive || (state.unrevealed || []).includes(silencedTarget.id))) {
          silencedBanner.hidden = false;
          silencedBanner.textContent = `🔇 Hôm nay ${silencedTarget ? silencedTarget.name : '?'} bị Pháp Sư Câm khóa miệng — KHÔNG ĐƯỢC LÊN TIẾNG!`;
        } else {
          silencedBanner.hidden = true;
          silencedBanner.textContent = '';
        }
      }

      // [G3] Dynamic Hunter / Avenger revenge prompt
      if (state.phase === 'HUNTER_REVENGE' && hunterWait) {
        const actor = state.pendingHunterId ? findPlayer(state, state.pendingHunterId) : null;
        const actorTag = actor ? ` (${actor.name})` : '';
        const titleEl = qs('strong', hunterWait);
        const descEl = qs('p', hunterWait);
        const skipRevengeBtn = elById('ww-host-skip-hunter');
        if (skipRevengeBtn) {
          skipRevengeBtn.textContent = state.pendingRevengeRole === 'avenger' ? 'Không kéo theo ai (Bỏ qua)' : 'Không bắn ai (Bỏ qua)';
        }
        if (state.pendingRevengeRole === 'avenger') {
          if (titleEl) titleEl.textContent = `⚔️ Đang chờ Kẻ Báo Thù${actorTag} chọn người kéo theo!`;
          if (descEl) descEl.textContent = 'Kẻ Báo Thù chọn 1 người trên điện thoại để kéo theo, hoặc bỏ qua.';
        } else {
          if (titleEl) titleEl.textContent = `🏹 Đang chờ Thợ Săn${actorTag} xác nhận phát súng!`;
          if (descEl) descEl.textContent = 'Thợ Săn hô bắn ở ngoài rồi tự bấm chọn người bị bắn trên điện thoại của mình (hoặc bấm bỏ qua bên dưới).';
        }
      }

      // Live Phone Vote Tally (with Sheriff 1.5x weighted votes) — [H4] DOM Patch theo data-target-id
      const tally = getTally();
      const votedTotal = Object.keys(state.dayVotes || {}).length;
      const voteProgress = elById('ww-host-vote-progress');
      if (voteProgress) voteProgress.textContent = `${votedTotal}/${aliveCount} đã bỏ phiếu`;
      const maxTallyVotes = Math.max(1, tally.topVotes || 1);

      const tallyEl = elById('ww-host-vote-tally');
      if (tallyEl) {
        patchVoteTallyList(tallyEl, state, tally, maxTallyVotes);
      }

      const finalizeBtn = elById('ww-host-finalize-vote');
      if (finalizeBtn) {
        finalizeBtn.hidden = !(voteOpen && tally.entries && tally.entries.length > 0);
        if (!finalizeBtn.hidden) {
          if (tally.isTie && state.settings?.tieRule === 'revote' && !state.revoteUsed) {
            finalizeBtn.textContent = '🔁 Đang hòa: bỏ phiếu lại giữa những người hòa';
          } else if (tally.isTie || tally.leaderId === '__skip__') {
            finalizeBtn.textContent = '🤝 Chốt: không treo cổ ai';
          } else {
            const leader = findPlayer(state, tally.leaderId);
            finalizeBtn.textContent = `⚖️ Chốt treo cổ ${leader ? leader.name : ''} (${formatVoteCount(tally.topVotes)} phiếu)`;
          }
        }
      }

      // Direct manual lynch buttons
      const lynchGrid = elById('ww-host-lynch-grid');
      const canLynch = voteOpen;
      if (lynchGrid) {
        lynchGrid.innerHTML = '';
        players
          .filter((p) => p.alive)
          .forEach((p) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lynch-btn target-btn-avatar';
            btn.disabled = !canLynch;
            const ui = AppUI();
            if (ui && typeof ui.createAvatarEl === 'function') {
              btn.appendChild(ui.createAvatarEl(p.avatarId, 'avatar-md'));
            }
            const span = document.createElement('span');
            span.textContent = `Treo cổ ${p.name}`;
            btn.appendChild(span);
            btn.addEventListener('click', async () => {
              const ok = await askConfirm(
                'Xác nhận treo cổ?',
                `Cả làng đã đồng ý treo cổ ${p.name}?`
              );
              if (ok) E()?.lynchPlayer?.(p.id);
            });
            lynchGrid.appendChild(btn);
          });
      }
      const noLynchBtn = elById('ww-host-no-lynch');
      if (noLynchBtn) noLynchBtn.disabled = !canLynch;
    }

    // 3. Sheriff Election / Transfer [G1]
    if (state.phase === 'SHERIFF_ELECTION' || state.phase === 'SHERIFF_TRANSFER') {
      renderSheriffBox(state, sheriffBox);
    }

    // 4. Last Words [G2]
    if (state.phase === 'LAST_WORDS') {
      renderLastWordsBox(state);
    }

    // 5. Game Over
    if (state.phase === 'GAME_OVER') {
      const winTitles = c.WIN_TITLE || {};
      const banner = elById('ww-host-winner-banner');
      if (banner) {
        banner.textContent = winTitles[state.winner] || '🏆 KẾT THÚC!';
        banner.hidden = true;
      }
      const revealEl = elById('ww-host-reveal-list');
      if (revealEl) {
        revealEl.innerHTML = '';
        revealEl.hidden = true;
      }
      const revealHead = elById('ww-host-reveal-heading');
      if (revealHead) revealHead.hidden = true;
      const logHead = elById('ww-host-gameover-log-heading');
      if (logHead) logHead.hidden = false;

      const goBoardEl = elById('ww-host-gameover-board');
      const goVm = E()?.buildGameOverVm?.(state, null) || c.buildGameOverVm?.(state, null);
      if (goBoardEl && goVm) WWViews()?.gameOverBoard?.(goBoardEl, goVm);

      const goLogEl = elById('ww-host-gameover-log');
      if (goLogEl) WWViews()?.timeline?.(goLogEl, state.logs || [], { showSecret: true });
    }
  }

  // ==================== PUBLIC ENTRYPOINTS ====================
  function renderHost() {
    const state = getState();
    if (!state) return;
    runHostScene(state);
    const isActive = state.phase !== 'LOBBY';
    const phaseMode = (state.phase === 'NIGHT' && !state.cardCheck) || state.phase === 'ROLE_REVEAL' ? 'NIGHT' : 'DAY';
    AppUI()?.setActiveGameMode?.(isActive, phaseMode);

    const lobbyEl = elById('ww-host-lobby');
    const gameEl = elById('ww-host-game');

    if (state.phase === 'LOBBY') {
      if (lobbyEl) lobbyEl.hidden = false;
      if (gameEl) gameEl.hidden = true;
      clearHostTickTimer();
      renderHostLobby(state);
    } else {
      if (lobbyEl) lobbyEl.hidden = true;
      if (gameEl) gameEl.hidden = false;
      renderHostActiveGame(state);
    }
  }

  function registerHooks() {
    const e = E();
    if (e && typeof e.setRenderHooks === 'function') {
      e.setRenderHooks({
        renderHost,
        renderHostShareBox,
        bindHostEvents,
        syncHostCountdown
      });
    }
  }

  function init() {
    lastHostSceneKey = '';
    lastDaySceneKey = '';
    clearHostTickTimer();
    registerHooks();
  }

  // Tự động đăng ký hook khi nạp file
  registerHooks();

  return {
    init,
    renderHost,
    renderHostShareBox,
    bindHostEvents,
    syncHostCountdown
  };
})();

if (typeof window !== 'undefined') {
  window.WWHostUI = window.WWHostUI || globalThis.WWHostUI;
}
