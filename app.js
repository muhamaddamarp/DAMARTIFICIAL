(() => {
  'use strict';

  const STORAGE_KEY = 'damartificial_state_v1';

  const defaultState = {
    settings: {
      focusMinutes: 25,
      soundEnabled: true,
      ttsEnabled: true,
      ttsVoiceURI: '',
      motionPaused: false,
      guardEnabled: false,
      guardIntervalMinutes: 15
    },
    tasks: [],
    reminders: [],
    pinnedTaskId: null,
    gameSession: null,
    dailyHistory: {},
    stats: {
      focusMinutes: 0,
      gameMinutes: 0,
      remindersTriggered: 0,
      tasksDone: 0,
      guardSaved: 0
    }
  };

  let state = loadState();

  let focusTimer = {
    running: false,
    remainingSec: state.settings.focusMinutes * 60,
    totalSec: state.settings.focusMinutes * 60,
    endAt: 0,
    intervalId: null
  };

  let guardTimerId = null;
  let escalationTimerId = null;
  let escalationLevel = 0;
  let activeAlertContext = null;
  let substatusNotice = '';
  let substatusNoticeUntil = 0;
  let commandLogs = [];
  let awayStartedAt = 0;
  let lastGuardTriggerAt = 0;
  let pendingGameMinutes = null;
  let pendingFocusPausedByGame = false;
  let pendingResumeFocusBtn = false;
  let lastCompletedGame = null;

  const GUARD_SHORT_AWAY_MS = 45 * 1000;
  const GUARD_LONG_AWAY_MS = 3 * 60 * 1000;
  const GUARD_COOLDOWN_MS = 2 * 60 * 1000;
  const ESCALATION_INTERVAL_MS = 2 * 60 * 1000;

  // DOM Elements
  const navButtons = document.querySelectorAll('.nav-btn');
  const viewPanels = document.querySelectorAll('.view-panel');
  const globalStatusBadge = document.getElementById('global-status-badge');
  const globalStatusText = document.getElementById('global-status-text');
  const brandLogoBadge = document.getElementById('brand-logo-badge');

  const greetingText = document.getElementById('greeting-text');
  const liveClock = document.getElementById('live-clock');
  const liveDate = document.getElementById('live-date');

  const coreStage = document.getElementById('core-stage');
  const orbParticlesCanvas = document.getElementById('orb-particles-canvas');
  const hudTicksGroup = document.getElementById('hud-ticks-group');
  const hudWaveformGroup = document.getElementById('hud-waveform-group');
  const orbTriggerBtn = document.getElementById('orb-trigger-btn');
  const coreStatusText = document.getElementById('core-status-text');
  const coreSubstatus = document.getElementById('core-substatus');
  const timerActions = document.getElementById('timer-actions');
  const timerPauseBtn = document.getElementById('timer-pause-btn');
  const timerResetBtn = document.getElementById('timer-reset-btn');
  const gameStopBtn = document.getElementById('game-stop-btn');
  const resumeFocusBtn = document.getElementById('resume-focus-btn');

  // Bento Widgets
  const cardFocus = document.getElementById('card-focus');
  const widgetFocusClock = document.getElementById('widget-focus-clock');
  const widgetFocusBadge = document.getElementById('widget-focus-badge');
  const widgetFocusMeta = document.getElementById('widget-focus-meta');
  const focusProgressFill = document.getElementById('focus-progress-fill');

  const cardGuard = document.getElementById('card-guard');
  const cardGuardMeta = document.getElementById('card-guard-meta');

  const cardTasks = document.getElementById('card-tasks');
  const cardTasksMeta = document.getElementById('card-tasks-meta');
  const widgetPinnedTask = document.getElementById('widget-pinned-task');

  const cardReminder = document.getElementById('card-reminder');
  const cardReminderMeta = document.getElementById('card-reminder-meta');
  const widgetReminderPreview = document.getElementById('widget-reminder-preview');

  const miniStatFocus = document.getElementById('mini-stat-focus');
  const miniStatTasks = document.getElementById('mini-stat-tasks');
  const miniStatGuard = document.getElementById('mini-stat-guard');
  const commandLogList = document.getElementById('command-log-list');

  const motionToggleBtn = document.getElementById('motion-toggle-btn');
  const soundToggleBtn = document.getElementById('sound-toggle-btn');
  const settingsOpenBtn = document.getElementById('settings-open-btn');
  const settingsDialog = document.getElementById('settings-dialog');
  const settingsCloseBtn = document.getElementById('settings-close-btn');
  const settingsSaveBtn = document.getElementById('settings-save-btn');
  const focusDurationInput = document.getElementById('focus-duration-input');
  const settingsSoundCheckbox = document.getElementById('settings-sound-checkbox');
  const settingsTtsCheckbox = document.getElementById('settings-tts-checkbox');
  const settingsVoiceSelect = document.getElementById('settings-voice-select');
  const testTtsBtn = document.getElementById('test-tts-btn');
  const ttsTestFeedback = document.getElementById('tts-test-feedback');

  const alertBanner = document.getElementById('alert-banner');
  const alertBannerText = document.getElementById('alert-banner-text');
  const alertConfirmBtn = document.getElementById('alert-confirm-btn');
  const alertDismissBtn = document.getElementById('alert-dismiss-btn');

  const reminderForm = document.getElementById('reminder-form');
  const reminderTitleInput = document.getElementById('reminder-title-input');
  const reminderMinutesInput = document.getElementById('reminder-minutes-input');
  const reminderFeedback = document.getElementById('reminder-feedback');
  const reminderList = document.getElementById('reminder-list');

  const taskForm = document.getElementById('task-form');
  const taskInput = document.getElementById('task-input');
  const taskFeedback = document.getElementById('task-feedback');
  const taskList = document.getElementById('task-list');

  const guardEnabledCheckbox = document.getElementById('guard-enabled-checkbox');
  const guardIntervalSelect = document.getElementById('guard-interval-select');
  const testAlertBtn = document.getElementById('test-alert-btn');
  const requestNotifBtn = document.getElementById('request-notif-btn');
  const notifPermissionStatus = document.getElementById('notif-permission-status');

  const statFocusMinutes = document.getElementById('stat-focus-minutes');
  const statGameMinutes = document.getElementById('stat-game-minutes');
  const statRemindersDone = document.getElementById('stat-reminders-done');
  const statTasksDone = document.getElementById('stat-tasks-done');
  const statGuardSaved = document.getElementById('stat-guard-saved');
  const todayFocusMin = document.getElementById('today-focus-min');
  const todayGameMin = document.getElementById('today-game-min');
  const todayFocusRatio = document.getElementById('today-focus-ratio');
  const todayRatioFocus = document.getElementById('today-ratio-focus');
  const todayRatioGame = document.getElementById('today-ratio-game');
  const weeklyChart = document.getElementById('weekly-chart');
  const resetStatsBtn = document.getElementById('reset-stats-btn');

  const commandForm = document.getElementById('command-form');
  const commandInput = document.getElementById('command-input');
  const micBtn = document.getElementById('mic-btn');
  const chipButtons = document.querySelectorAll('.chip-btn');

  const gameDialog = document.getElementById('game-dialog');
  const gameDialogCloseBtn = document.getElementById('game-dialog-close-btn');
  const gameCheckinStep = document.getElementById('game-checkin-step');
  const gameDurationStep = document.getElementById('game-duration-step');
  const gameCheckinContinue = document.getElementById('game-checkin-continue');
  const gameCheckinCancel = document.getElementById('game-checkin-cancel');
  const gameDurationButtons = document.querySelectorAll('.game-duration-btn');

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      const mergedSettings = { ...defaultState.settings, ...(parsed.settings || {}) };
      if (typeof mergedSettings.ttsVoiceURI !== 'string') {
        mergedSettings.ttsVoiceURI = '';
      }
      return {
        settings: mergedSettings,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
        pinnedTaskId: parsed.pinnedTaskId || null,
        gameSession: parsed.gameSession && typeof parsed.gameSession.endAt === 'number' ? parsed.gameSession : null,
        dailyHistory: parsed.dailyHistory && typeof parsed.dailyHistory === 'object' && !Array.isArray(parsed.dailyHistory)
          ? parsed.dailyHistory
          : {},
        stats: { ...defaultState.stats, ...(parsed.stats || {}) }
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function recordDailyStat(type, minutes) {
    const mins = Math.max(0, Math.floor(Number(minutes) || 0));
    if (mins <= 0) return;

    const todayKey = getLocalDateKey();
    if (!state.dailyHistory || typeof state.dailyHistory !== 'object') {
      state.dailyHistory = {};
    }
    const existing = state.dailyHistory[todayKey] || {};
    const entry = {
      focus: Number(existing.focus) || 0,
      game: Number(existing.game) || 0
    };

    if (type === 'focus') {
      entry.focus += mins;
      state.stats.focusMinutes += mins;
    } else if (type === 'game') {
      entry.game += mins;
      state.stats.gameMinutes += mins;
    }

    state.dailyHistory[todayKey] = entry;
  }

  function formatTime(totalSec) {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function updateClock() {
    const now = new Date();
    const hour = now.getHours();
    let greet = 'Selamat malam';
    if (hour >= 4 && hour < 11) greet = 'Selamat pagi';
    else if (hour >= 11 && hour < 15) greet = 'Selamat siang';
    else if (hour >= 15 && hour < 18) greet = 'Selamat sore';

    greetingText.textContent = greet;
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    liveClock.textContent = `${hh}:${mm}`;
    liveDate.textContent = now.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  function addCommandLog(entry) {
    const _now = new Date();
    const timeStr = `${String(_now.getHours()).padStart(2, '0')}:${String(_now.getMinutes()).padStart(2, '0')}`;
    commandLogs.unshift({ text: entry, time: timeStr });
    commandLogs = commandLogs.slice(0, 5);
    renderCommandLog();
  }

  function renderCommandLog() {
    commandLogList.innerHTML = '';
    if (commandLogs.length === 0) {
      const li = document.createElement('li');
      li.className = 'item-meta';
      li.textContent = 'Belum ada perintah dijalankan.';
      commandLogList.appendChild(li);
      return;
    }
    commandLogs.forEach((item) => {
      const li = document.createElement('li');
      const txt = document.createElement('span');
      txt.textContent = item.text;
      const tm = document.createElement('span');
      tm.className = 'item-meta';
      tm.textContent = item.time;
      li.appendChild(txt);
      li.appendChild(tm);
      commandLogList.appendChild(li);
    });
  }

  function playChime() {
    if (!state.settings.soundEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.12 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.38);
      });
    } catch {
      // Ignore blocked audio
    }
  }

  function sendBrowserNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore notification errors
      }
    }
  }

  function formatTextForSpeech(text) {
    if (!text) return '';
    return String(text)
      .replace(/damartificial/gi, 'Damartifisial')
      .replace(/\bstanding by\b/gi, 'stending bai')
      .replace(/\bstandby\b/gi, 'stenbai')
      .replace(/\bcheck-in\b/gi, 'cek in')
      .replace(/\bsir\b/gi, 'Ser')
      .replace(/\bguard\b/gi, 'Gard')
      .replace(/\bgame\b/gi, 'geim');
  }

  function isIndonesianVoice(voice) {
    if (!voice || typeof voice.lang !== 'string') return false;
    if (!/^id([-_]|$)/i.test(voice.lang.trim())) return false;
    if (/multilingual/i.test(voice.name || '')) return false;
    return true;
  }

  function getVoiceSortRank(voice) {
    const name = (voice && voice.name ? voice.name : '').toLowerCase();
    if (name.includes('ardi')) return 0;
    if (name.includes('gadis')) return 1;
    return 2;
  }

  function selectPreferredVoice(voices, requestedURI) {
    if (!Array.isArray(voices) || voices.length === 0) return null;

    const idVoices = voices.filter(isIndonesianVoice);
    if (idVoices.length === 0) {
      return null;
    }

    if (requestedURI) {
      const explicitVoice = idVoices.find((v) => v.voiceURI === requestedURI);
      if (explicitVoice) return explicitVoice;
    }

    const ardiNatural = idVoices.find((v) => {
      const name = (v.name || '').toLowerCase();
      return name.includes('ardi') && (name.includes('natural') || name.includes('online'));
    });
    if (ardiNatural) return ardiNatural;

    const otherNatural = idVoices.find((v) => {
      const name = (v.name || '').toLowerCase();
      return name.includes('natural') || name.includes('online') || name.includes('google');
    });
    if (otherNatural) return otherNatural;

    return idVoices[0];
  }

  function populateVoiceOptions() {
    if (!settingsVoiceSelect) return;
    const previousSelection = settingsDialog && settingsDialog.open
      ? settingsVoiceSelect.value
      : (state.settings.ttsVoiceURI || '');

    settingsVoiceSelect.innerHTML = '';
    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    autoOpt.textContent = 'Otomatis (Prioritas Suara Natural)';
    settingsVoiceSelect.appendChild(autoOpt);

    if (!('speechSynthesis' in window) || typeof window.speechSynthesis.getVoices !== 'function') {
      settingsVoiceSelect.value = '';
      return;
    }

    let rawVoices = [];
    try {
      const list = window.speechSynthesis.getVoices();
      if (Array.isArray(list)) {
        rawVoices = list;
      }
    } catch {
      rawVoices = [];
    }

    if (rawVoices.length === 0) {
      settingsVoiceSelect.value = '';
      return;
    }

    const idVoices = rawVoices.filter(isIndonesianVoice).sort((a, b) => {
      const rankDiff = getVoiceSortRank(a) - getVoiceSortRank(b);
      if (rankDiff !== 0) return rankDiff;
      return (a.name || '').localeCompare(b.name || '');
    });

    if (state.settings.ttsVoiceURI && !idVoices.some((v) => v.voiceURI === state.settings.ttsVoiceURI)) {
      state.settings.ttsVoiceURI = '';
      saveState();
    }

    if (idVoices.length === 0) {
      settingsVoiceSelect.value = '';
      return;
    }

    idVoices.forEach((voice) => {
      const opt = document.createElement('option');
      opt.value = voice.voiceURI;
      opt.textContent = `${voice.name} (${voice.lang})`;
      settingsVoiceSelect.appendChild(opt);
    });

    const hasPrev = idVoices.some((v) => v.voiceURI === previousSelection);
    settingsVoiceSelect.value = hasPrev ? previousSelection : '';
  }

  function speakTTS(text, options = {}) {
    if (!state.settings.soundEnabled || !state.settings.ttsEnabled) return;
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;
    if (!text) return;

    try {
      window.speechSynthesis.cancel();
      const speechText = formatTextForSpeech(text);
      const utterance = new SpeechSynthesisUtterance(speechText);
      utterance.lang = 'id-ID';
      utterance.rate = typeof options.rate === 'number' ? options.rate : 1.0;
      utterance.pitch = typeof options.pitch === 'number' ? options.pitch : 0.98;

      const voices = typeof window.speechSynthesis.getVoices === 'function'
        ? window.speechSynthesis.getVoices()
        : [];
      const requestedURI = typeof options.voiceURI === 'string'
        ? options.voiceURI
        : state.settings.ttsVoiceURI;
      const chosenVoice = selectPreferredVoice(voices, requestedURI);
      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore TTS errors in restricted browsers
    }
  }

  function clearEscalationTimer() {
    if (escalationTimerId) {
      clearInterval(escalationTimerId);
      escalationTimerId = null;
    }
    escalationLevel = 0;
    alertBanner.classList.remove('is-urgent');
  }

  function showAlert(message, context) {
    clearEscalationTimer();
    activeAlertContext = context;
    alertBannerText.textContent = message;
    if (context === 'game-done') {
      alertConfirmBtn.textContent = 'Selesai Main';
      alertDismissBtn.textContent = 'Tambah 10 menit';
    } else {
      alertConfirmBtn.textContent = 'Kembali Fokus';
      alertDismissBtn.textContent = 'Tutup';
    }
    alertBanner.hidden = false;
    globalStatusBadge.classList.add('is-alert');
    globalStatusText.textContent = 'Perhatian';
    syncOrbState();
    setSubstatusNotice(message, 6000);
    playChime();
    sendBrowserNotification('DAMARTIFICIAL', message);
    speakTTS(message);

    if (context === 'game-done' || context === 'guard' || context === 'reminder') {
      escalationLevel = 1;
      escalationTimerId = setInterval(() => {
        if (alertBanner.hidden) {
          clearEscalationTimer();
          return;
        }
        if (escalationLevel < 3) {
          escalationLevel += 1;
        }

        const isUrgent = escalationLevel >= 3;
        const nextMsg = isUrgent ? pick(MSG.escalationLevel3) : pick(MSG.escalationLevel2);
        const ttsOpts = isUrgent
          ? { rate: 1.1, pitch: 0.88 }
          : { rate: 1.05, pitch: 0.95 };

        if (isUrgent) {
          alertBanner.classList.add('is-urgent');
        }
        alertBannerText.textContent = nextMsg;
        setSubstatusNotice(nextMsg, 6000);
        playChime();
        sendBrowserNotification('DAMARTIFICIAL', nextMsg);
        speakTTS(nextMsg, ttsOpts);
        addCommandLog(`Eskalasi Lv.${escalationLevel}: pengingat belum direspons`);
      }, ESCALATION_INTERVAL_MS);
    }
  }

  function hideAlert() {
    clearEscalationTimer();
    alertBanner.hidden = true;
    activeAlertContext = null;
    alertConfirmBtn.textContent = 'Kembali Fokus';
    alertDismissBtn.textContent = 'Tutup';
    globalStatusBadge.classList.remove('is-alert');
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore TTS cancel errors
      }
    }
    updateHeaderAndCoreUI();
  }

  function switchView(viewName) {
    navButtons.forEach((btn) => {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle('is-active', active);
      if (active) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    viewPanels.forEach((panel) => {
      panel.classList.toggle('is-active', panel.id === `view-${viewName}`);
    });
  }

  function getPinnedTask() {
    if (!state.pinnedTaskId) return null;
    return state.tasks.find((t) => t.id === state.pinnedTaskId && !t.done) || null;
  }

  function setSubstatusNotice(msg, durationMs = 5000) {
    substatusNotice = msg;
    substatusNoticeUntil = Date.now() + durationMs;
    coreSubstatus.textContent = msg;
  }

  // Picks a random item from an array.
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  const MSG = {
    focusStart: [
      'Sesi fokus dimulai, Sir Damar. Saya yang jaga waktunya.',
      'Siap. Semua sistem diarahkan ke tugas Anda.'
    ],
    focusResume: [
      'Sesi dilanjutkan, Sir Damar. Kembali ke tugas Anda.'
    ],
    focusPause: [
      'Sesi dijeda. Silakan beristirahat sebentar, Sir.',
      'Waktu ditahan. Saya menunggu Anda kembali.'
    ],
    focusDone: [
      'Sesi selesai, Sir Damar. Kerja bagus. Anda boleh bernapas sejenak.',
      'Target sesi tercapai. Mau lanjut, atau istirahat dulu?'
    ],
    guardCheckin: [
      'Izin bertanya, Sir. Tugas masih berjalan, atau perhatian Anda sudah pindah ke game?',
      'Pemeriksaan rutin. Semoga tugasnya masih jadi prioritas.'
    ],
    awayLong: [
      'Anda meninggalkan jendela ini beberapa menit, Sir. Tugas masih berjalan?'
    ],
    gameTooLong: [
      'Sir Damar, Anda sendiri yang meminta saya mengingatkan. Waktunya menutup game.',
      'Tugas Anda masih menunggu. Game bisa dilanjutkan nanti, saya tidak ke mana-mana.'
    ],
    escalationLevel2: [
      'Sir Damar, batas waktu sudah terlewati. Tugas Anda masih menunggu untuk segera diselesaikan.',
      'Pengingat kedua, Sir. Mohon hentikan distraksi dan kembali ke agenda utama Anda.'
    ],
    escalationLevel3: [
      'Sir Damar, peringatan terakhir. Tutup game sekarang dan segera kembali ke workstation Anda.',
      'Perhatian penuh diperlukan, Sir. Matikan game detik ini juga dan lanjutkan tugas Anda.'
    ],
    taskDone: [
      'Satu tugas selesai. Efisien, Sir.'
    ]
  };

  function isGameSessionActive() {
    return Boolean(state.gameSession && state.gameSession.endAt > Date.now());
  }

  function getGameRemainingSec() {
    if (!state.gameSession) return 0;
    return Math.max(0, Math.ceil((state.gameSession.endAt - Date.now()) / 1000));
  }

  const ORB_PARTICLE_COUNT = 320;
  const ORB_STATE_THEMES = {
    standby: { primary: '46, 230, 255', secondary: '16, 108, 133', speed: 0.24 },
    focus: { primary: '0, 242, 255', secondary: '56, 168, 255', speed: 0.72 },
    game: { primary: '255, 184, 77', secondary: '255, 122, 41', speed: 0.48 },
    alert: { primary: '255, 95, 109', secondary: '255, 42, 68', speed: 1.05 }
  };

  const ORB_ELLIPSES = [
    { rxRatio: 0.445, ryRatio: 0.145, tilt: -0.36, speedMul: 0.42, useSecondary: false },
    { rxRatio: 0.43, ryRatio: 0.17, tilt: 0.34, speedMul: -0.31, useSecondary: true },
    { rxRatio: 0.455, ryRatio: 0.125, tilt: 1.08, speedMul: 0.24, useSecondary: false }
  ];

  const prefersReducedMotionQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  let orbParticlesCtx = null;
  let orbParticlesList = [];
  let orbCanvasSize = 340;
  let orbRafId = null;
  let orbLastFrameTime = 0;
  let orbYaw = 0;
  let orbPitch = 0.28;

  function buildOrbHudSvg() {
    const svgNs = 'http://www.w3.org/2000/svg';
    const cx = 160;
    const cy = 160;

    if (hudTicksGroup && hudTicksGroup.dataset.built !== '1') {
      const tickCount = 144;
      for (let i = 0; i < tickCount; i += 1) {
        const angle = (i / tickCount) * Math.PI * 2;
        const isMajor = i % 6 === 0; // Every 15 degrees
        const rInner = isMajor ? 138 : 141.5;
        const rOuter = isMajor ? 150 : 148;
        const line = document.createElementNS(svgNs, 'line');
        line.setAttribute('x1', (cx + Math.cos(angle) * rInner).toFixed(2));
        line.setAttribute('y1', (cy + Math.sin(angle) * rInner).toFixed(2));
        line.setAttribute('x2', (cx + Math.cos(angle) * rOuter).toFixed(2));
        line.setAttribute('y2', (cy + Math.sin(angle) * rOuter).toFixed(2));
        line.setAttribute('class', isMajor ? 'hud-tick-major' : 'hud-tick-minor');
        hudTicksGroup.appendChild(line);
      }
      hudTicksGroup.dataset.built = '1';
    }

    if (hudWaveformGroup && hudWaveformGroup.dataset.built !== '1') {
      const barCount = 84;
      for (let i = 0; i < barCount; i += 1) {
        const angle = (i / barCount) * Math.PI * 2;
        const wave = Math.abs(Math.sin(i * 0.55) * 0.6 + Math.cos(i * 1.15) * 0.4);
        const barLen = 3.5 + wave * 12;
        const rInner = 98;
        const rOuter = rInner + barLen;
        const line = document.createElementNS(svgNs, 'line');
        line.setAttribute('x1', (cx + Math.cos(angle) * rInner).toFixed(2));
        line.setAttribute('y1', (cy + Math.sin(angle) * rInner).toFixed(2));
        line.setAttribute('x2', (cx + Math.cos(angle) * rOuter).toFixed(2));
        line.setAttribute('y2', (cy + Math.sin(angle) * rOuter).toFixed(2));
        line.setAttribute('class', 'hud-waveform-bar');
        line.setAttribute('opacity', (0.38 + wave * 0.57).toFixed(2));
        hudWaveformGroup.appendChild(line);
      }
      hudWaveformGroup.dataset.built = '1';
    }
  }

  function initOrbParticlesData() {
    orbParticlesList = [];
    for (let i = 0; i < ORB_PARTICLE_COUNT; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const phi = Math.acos(u);
      const sinPhi = Math.sin(phi);
      orbParticlesList.push({
        ux: sinPhi * Math.cos(theta),
        uy: Math.cos(phi),
        uz: sinPhi * Math.sin(theta),
        radiusRatio: 0.35 + Math.random() * 0.068,
        sizeBase: 0.65 + Math.random() * 0.85,
        alphaBase: 0.25 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        useSecondary: i % 3 === 0
      });
    }
  }

  function resizeOrbCanvas() {
    if (!orbParticlesCanvas || !coreStage) return;
    if (!orbParticlesCtx && typeof orbParticlesCanvas.getContext === 'function') {
      orbParticlesCtx = orbParticlesCanvas.getContext('2d');
    }
    if (!orbParticlesCtx) return;

    const rect = orbParticlesCanvas.getBoundingClientRect();
    const fallbackSize = window.innerWidth <= 640 ? 260 : 340;
    const cssSize = Math.max(220, Math.round(rect.width || fallbackSize));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    orbCanvasSize = cssSize;
    orbParticlesCanvas.width = Math.round(cssSize * dpr);
    orbParticlesCanvas.height = Math.round(cssSize * dpr);
    orbParticlesCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawOrbParticles(0);
  }

  function drawOrbParticles(dtSec) {
    if (!orbParticlesCtx || orbParticlesList.length === 0) return;
    const stateKey = (coreStage && coreStage.dataset.orbState) || 'standby';
    const theme = ORB_STATE_THEMES[stateKey] || ORB_STATE_THEMES.standby;
    const size = orbCanvasSize;
    const cx = size / 2;
    const cy = size / 2;
    const nowSec = performance.now() * 0.001;

    if (dtSec > 0) {
      orbYaw += theme.speed * dtSec;
      orbPitch = 0.26 + Math.sin(nowSec * 0.45) * 0.14;
    }

    const cosY = Math.cos(orbYaw);
    const sinY = Math.sin(orbYaw);
    const cosX = Math.cos(orbPitch);
    const sinX = Math.sin(orbPitch);

    orbParticlesCtx.globalCompositeOperation = 'source-over';
    orbParticlesCtx.clearRect(0, 0, size, size);
    orbParticlesCtx.globalCompositeOperation = 'lighter';

    // Draw 3 tilted elliptical outer orbit paths
    for (let eIdx = 0; eIdx < ORB_ELLIPSES.length; eIdx += 1) {
      const orbit = ORB_ELLIPSES[eIdx];
      const rgb = orbit.useSecondary ? theme.secondary : theme.primary;
      const rot = orbit.tilt + orbYaw * orbit.speedMul;
      orbParticlesCtx.save();
      orbParticlesCtx.translate(cx, cy);
      orbParticlesCtx.rotate(rot);
      orbParticlesCtx.beginPath();
      orbParticlesCtx.ellipse(0, 0, size * orbit.rxRatio, size * orbit.ryRatio, 0, 0, Math.PI * 2);
      orbParticlesCtx.strokeStyle = `rgba(${rgb}, ${stateKey === 'focus' || stateKey === 'alert' ? 0.42 : 0.26})`;
      orbParticlesCtx.lineWidth = 0.9;
      orbParticlesCtx.stroke();
      orbParticlesCtx.restore();
    }

    // Project 320 3D spherical shell particles to 2D with depth-based size & opacity
    for (let i = 0; i < orbParticlesList.length; i += 1) {
      const p = orbParticlesList[i];
      const x1 = p.ux * cosY - p.uz * sinY;
      const z1 = p.ux * sinY + p.uz * cosY;
      const y2 = p.uy * cosX - z1 * sinX;
      const z2 = p.uy * sinX + z1 * cosX;

      const depthNorm = (z2 + 1) * 0.5; // 0 (back) -> 1 (front)
      const perspective = 1 / (1 - z2 * 0.22);
      const wobble = stateKey === 'alert'
        ? Math.sin(nowSec * 9 + p.phase) * 1.4
        : Math.sin(nowSec * 1.6 + p.phase) * 0.7;
      const radius = size * p.radiusRatio + wobble;
      const x2d = cx + x1 * radius * perspective;
      const y2d = cy + y2 * radius * perspective;

      const dotSize = Math.max(0.6, Math.min(2.0, p.sizeBase * (0.65 + depthNorm * 0.75)));
      const twinkle = 0.72 + 0.28 * Math.sin(nowSec * 2.2 + p.phase);
      const alpha = Math.min(0.95, p.alphaBase * (0.28 + depthNorm * 0.72) * twinkle);
      const rgb = p.useSecondary ? theme.secondary : theme.primary;

      orbParticlesCtx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      orbParticlesCtx.beginPath();
      orbParticlesCtx.arc(x2d, y2d, dotSize, 0, Math.PI * 2);
      orbParticlesCtx.fill();
    }
  }

  function shouldAnimateOrbParticles() {
    if (!orbParticlesCtx) return false;
    if (state.settings.motionPaused) return false;
    if (document.hidden) return false;
    if (prefersReducedMotionQuery && prefersReducedMotionQuery.matches) return false;
    return true;
  }

  function stepOrbParticles(timestamp) {
    if (!shouldAnimateOrbParticles()) {
      orbRafId = null;
      orbLastFrameTime = 0;
      return;
    }
    const dtSec = orbLastFrameTime ? Math.min(0.05, (timestamp - orbLastFrameTime) / 1000) : 0.016;
    orbLastFrameTime = timestamp;
    drawOrbParticles(dtSec);
    orbRafId = requestAnimationFrame(stepOrbParticles);
  }

  function syncOrbParticlesAnimation() {
    if (!orbParticlesCanvas) return;
    if (!orbParticlesCtx && typeof orbParticlesCanvas.getContext === 'function') {
      orbParticlesCtx = orbParticlesCanvas.getContext('2d');
      if (orbParticlesList.length === 0) {
        initOrbParticlesData();
      }
      resizeOrbCanvas();
    }

    if (!shouldAnimateOrbParticles()) {
      if (orbRafId !== null) {
        cancelAnimationFrame(orbRafId);
        orbRafId = null;
      }
      orbLastFrameTime = 0;
      drawOrbParticles(0);
      return;
    }

    if (orbRafId === null) {
      orbLastFrameTime = performance.now();
      orbRafId = requestAnimationFrame(stepOrbParticles);
    }
  }

  function getOrbState() {
    if (alertBanner && !alertBanner.hidden) return 'alert';
    if (focusTimer.running) return 'focus';
    if (isGameSessionActive()) return 'game';
    return 'standby';
  }

  function syncOrbState() {
    const nextState = getOrbState();
    if (coreStage && coreStage.dataset.orbState !== nextState) {
      coreStage.dataset.orbState = nextState;
      if (orbRafId === null) {
        drawOrbParticles(0);
      }
    }
    if (brandLogoBadge && brandLogoBadge.dataset.orbState !== nextState) {
      brandLogoBadge.dataset.orbState = nextState;
    }
    return nextState;
  }

  function updateHeaderAndCoreUI() {
    const pinned = getPinnedTask();
    const hasActiveNotice = Date.now() < substatusNoticeUntil;
    const elapsedPct = focusTimer.totalSec > 0
      ? Math.round(((focusTimer.totalSec - focusTimer.remainingSec) / focusTimer.totalSec) * 100)
      : 0;

    widgetFocusClock.textContent = formatTime(focusTimer.remainingSec);
    focusProgressFill.style.width = `${elapsedPct}%`;

    if (focusTimer.running) {
      globalStatusBadge.classList.add('is-active');
      globalStatusText.textContent = `Fokus ${formatTime(focusTimer.remainingSec)}`;
      coreStage.classList.add('is-running');
      coreStatusText.textContent = `Fokus: ${formatTime(focusTimer.remainingSec)}`;
      coreSubstatus.textContent = hasActiveNotice
        ? substatusNotice
        : (pinned ? `Target: ${pinned.title}` : 'Tetap di tugasmu. Hindari buka game sampai sesi selesai.');
      timerActions.hidden = false;
      timerPauseBtn.hidden = false;
      timerPauseBtn.textContent = 'Jeda';
      timerResetBtn.hidden = false;
      gameStopBtn.hidden = true;
      resumeFocusBtn.hidden = true;
      cardFocus.textContent = 'Jeda';
      widgetFocusBadge.textContent = 'Aktif';
      widgetFocusMeta.textContent = 'Sesi sedang berjalan';
    } else if (isGameSessionActive()) {
      const gameRemSec = getGameRemainingSec();
      globalStatusBadge.classList.add('is-active');
      globalStatusText.textContent = `Main Game ${formatTime(gameRemSec)}`;
      coreStage.classList.add('is-running');
      coreStatusText.textContent = `Main Game: ${formatTime(gameRemSec)}`;
      coreSubstatus.textContent = hasActiveNotice
        ? substatusNotice
        : 'Sesi bermain sedang berjalan. Saya pantau waktunya, Sir.';
      timerActions.hidden = false;
      timerPauseBtn.hidden = true;
      timerResetBtn.hidden = true;
      gameStopBtn.hidden = false;
      resumeFocusBtn.hidden = true;
      const isPausedFocus = focusTimer.remainingSec < focusTimer.totalSec;
      cardFocus.textContent = isPausedFocus ? 'Lanjut' : 'Mulai';
      widgetFocusBadge.textContent = isPausedFocus ? 'Dijeda' : 'Siap';
      widgetFocusMeta.textContent = isPausedFocus ? 'Siap dilanjutkan' : `Default ${state.settings.focusMinutes} menit`;
    } else if (focusTimer.remainingSec < focusTimer.totalSec) {
      globalStatusBadge.classList.remove('is-active');
      globalStatusText.textContent = 'Dijeda';
      coreStage.classList.remove('is-running');
      coreStatusText.textContent = `Dijeda: ${formatTime(focusTimer.remainingSec)}`;
      coreSubstatus.textContent = hasActiveNotice
        ? substatusNotice
        : (pinned ? `Target: ${pinned.title}` : 'Lanjutkan sesi fokus kapan saja.');
      timerActions.hidden = false;
      timerPauseBtn.hidden = pendingResumeFocusBtn;
      timerPauseBtn.textContent = 'Lanjutkan';
      timerResetBtn.hidden = false;
      gameStopBtn.hidden = true;
      resumeFocusBtn.hidden = !pendingResumeFocusBtn;
      cardFocus.textContent = 'Lanjut';
      widgetFocusBadge.textContent = 'Dijeda';
      widgetFocusMeta.textContent = 'Siap dilanjutkan';
    } else {
      globalStatusBadge.classList.remove('is-active');
      globalStatusText.textContent = state.settings.guardEnabled ? 'Guard Aktif' : 'Standby';
      coreStage.classList.remove('is-running');
      coreStatusText.textContent = 'Mode Siaga';
      coreSubstatus.textContent = hasActiveNotice
        ? substatusNotice
        : (pinned ? `Target terkunci: ${pinned.title}` : 'Klik orb atau ketik perintah di bawah untuk mulai fokus.');
      timerActions.hidden = true;
      timerPauseBtn.hidden = false;
      timerResetBtn.hidden = false;
      gameStopBtn.hidden = true;
      resumeFocusBtn.hidden = true;
      cardFocus.textContent = 'Mulai';
      widgetFocusBadge.textContent = 'Siap';
      widgetFocusMeta.textContent = `Default ${state.settings.focusMinutes} menit`;
    }

    const activeRemindersCount = state.reminders.length;
    cardReminderMeta.textContent = `${activeRemindersCount} aktif`;

    const openTasksCount = state.tasks.filter((t) => !t.done).length;
    const isGuardingWork = focusTimer.running || openTasksCount > 0;

    cardGuard.setAttribute('aria-pressed', String(state.settings.guardEnabled));
    cardGuard.textContent = state.settings.guardEnabled ? 'Matikan Guard' : 'Aktifkan Guard';
    cardGuardMeta.textContent = state.settings.guardEnabled
      ? `${isGuardingWork ? 'Mengawasi' : 'Siaga'} (${state.settings.guardIntervalMinutes}m)`
      : 'Nonaktif';
    cardTasksMeta.textContent = `${openTasksCount} aktif`;
    widgetPinnedTask.textContent = pinned
      ? `Terkunci: ${pinned.title}`
      : (openTasksCount > 0 ? `${openTasksCount} tugas menunggu dikerjakan.` : 'Belum ada tugas dikunci.');

    coreStage.classList.toggle('is-paused', state.settings.motionPaused);
    syncOrbState();
    syncOrbParticlesAnimation();
    motionToggleBtn.setAttribute('aria-pressed', String(state.settings.motionPaused));
    motionToggleBtn.setAttribute(
      'aria-label',
      state.settings.motionPaused ? 'Lanjutkan animasi aurora' : 'Jeda animasi aurora'
    );

    soundToggleBtn.setAttribute('aria-pressed', String(state.settings.soundEnabled));
    soundToggleBtn.setAttribute(
      'aria-label',
      state.settings.soundEnabled ? 'Suara pengingat aktif' : 'Suara pengingat mati'
    );
  }

  function syncFocusTimerTick() {
    if (!focusTimer.running || !focusTimer.endAt) return;
    const remaining = Math.max(0, Math.ceil((focusTimer.endAt - Date.now()) / 1000));
    focusTimer.remainingSec = remaining;

    if (remaining > 0) {
      updateHeaderAndCoreUI();
      return;
    }

    clearInterval(focusTimer.intervalId);
    focusTimer.intervalId = null;
    focusTimer.running = false;
    focusTimer.endAt = 0;
    const completedMins = Math.round(focusTimer.totalSec / 60);
    recordDailyStat('focus', completedMins);
    saveState();
    renderStats();
    focusTimer.remainingSec = state.settings.focusMinutes * 60;
    focusTimer.totalSec = state.settings.focusMinutes * 60;
    updateHeaderAndCoreUI();
    showAlert(pick(MSG.focusDone), 'focus-done');
  }

  function startFocusTimer(minutes) {
    const mins = Number(minutes) || state.settings.focusMinutes;
    if (focusTimer.intervalId) clearInterval(focusTimer.intervalId);

    const isResuming = minutes === undefined
      && focusTimer.remainingSec > 0
      && focusTimer.remainingSec < focusTimer.totalSec;

    if (focusTimer.remainingSec === 0 || minutes !== undefined) {
      focusTimer.totalSec = mins * 60;
      focusTimer.remainingSec = mins * 60;
    }

    focusTimer.running = true;
    focusTimer.endAt = Date.now() + focusTimer.remainingSec * 1000;
    awayStartedAt = 0;
    pendingResumeFocusBtn = false;

    const activeOrDoneGame = state.gameSession || lastCompletedGame;
    if (activeOrDoneGame) {
      const gameEndedAt = state.gameSession ? Date.now() : (lastCompletedGame.endedAt || Date.now());
      const { playedSec, recordedMins, durationLabel } = commitGameSessionDuration(activeOrDoneGame, gameEndedAt);
      state.gameSession = null;
      lastCompletedGame = null;
      if (activeAlertContext === 'game-done') {
        hideAlert();
      }
      if (playedSec > 0) {
        addCommandLog(`Selesai main game (${durationLabel})`);
      }
      if (recordedMins > 0 || state.gameSession === null) {
        saveState();
        renderStats();
      }
    }
    setSubstatusNotice(isResuming ? pick(MSG.focusResume) : pick(MSG.focusStart), 6000);
    focusTimer.intervalId = setInterval(syncFocusTimerTick, 500);

    updateHeaderAndCoreUI();
  }

  function pauseFocusTimer() {
    if (focusTimer.running && focusTimer.endAt) {
      focusTimer.remainingSec = Math.max(0, Math.ceil((focusTimer.endAt - Date.now()) / 1000));
    }
    if (focusTimer.intervalId) {
      clearInterval(focusTimer.intervalId);
      focusTimer.intervalId = null;
    }
    focusTimer.running = false;
    focusTimer.endAt = 0;
    setSubstatusNotice(pick(MSG.focusPause), 6000);
    updateHeaderAndCoreUI();
  }

  function resetFocusTimer() {
    pauseFocusTimer();
    pendingResumeFocusBtn = false;
    focusTimer.endAt = 0;
    focusTimer.totalSec = state.settings.focusMinutes * 60;
    focusTimer.remainingSec = state.settings.focusMinutes * 60;
    updateHeaderAndCoreUI();
  }

  function addReminder(title, minutes) {
    const mins = Math.max(1, Math.min(240, Number(minutes) || 15));
    const triggerAt = Date.now() + mins * 60 * 1000;
    state.reminders.push({
      id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      triggerAt
    });
    saveState();
    renderReminders();
    updateHeaderAndCoreUI();
  }

  function removeReminder(id) {
    state.reminders = state.reminders.filter((r) => r.id !== id);
    saveState();
    renderReminders();
    updateHeaderAndCoreUI();
  }

  function updateReminderCountdowns() {
    if (state.reminders.length === 0) return;
    const now = Date.now();
    state.reminders.forEach((rem) => {
      const remainingSec = Math.max(0, Math.ceil((rem.triggerAt - now) / 1000));
      const formatted = formatTime(remainingSec);
      const previewEl = widgetReminderPreview.querySelector(`[data-rem-id="${rem.id}"]`);
      if (previewEl) previewEl.textContent = formatted;
      const listEl = reminderList.querySelector(`[data-rem-id="${rem.id}"]`);
      if (listEl) listEl.textContent = `Sisa waktu: ${formatted}`;
    });
  }

  function checkReminders() {
    const now = Date.now();
    const due = state.reminders.filter((r) => r.triggerAt <= now);
    if (due.length > 0) {
      state.reminders = state.reminders.filter((r) => r.triggerAt > now);
      state.stats.remindersTriggered += due.length;
      saveState();
      renderStats();
      renderReminders();
      updateHeaderAndCoreUI();
      const firstTitle = due[0].title.toLowerCase();
      const isGameReminder = /game|tutup|main|distraksi/.test(firstTitle);
      const alertMsg = isGameReminder
        ? pick(MSG.gameTooLong)
        : `Pengingat: ${due[0].title}`;
      showAlert(alertMsg, 'reminder');
      return;
    }
    updateReminderCountdowns();
  }

  function renderReminders() {
    reminderList.innerHTML = '';
    widgetReminderPreview.innerHTML = '';

    if (state.reminders.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.innerHTML = '<p>Belum ada pengingat aktif. Pasang pengingat di atas sebelum membuka aplikasi lain.</p>';
      reminderList.appendChild(empty);

      const previewEmpty = document.createElement('li');
      previewEmpty.className = 'item-meta';
      previewEmpty.textContent = 'Belum ada pengingat aktif.';
      widgetReminderPreview.appendChild(previewEmpty);
      return;
    }

    const now = Date.now();
    const sorted = state.reminders.slice().sort((a, b) => a.triggerAt - b.triggerAt);

    sorted.slice(0, 3).forEach((rem) => {
      const remainingSec = Math.max(0, Math.ceil((rem.triggerAt - now) / 1000));
      const li = document.createElement('li');
      const txt = document.createElement('span');
      txt.textContent = rem.title;
      const tm = document.createElement('span');
      tm.className = 'item-meta';
      tm.dataset.remId = rem.id;
      tm.textContent = formatTime(remainingSec);
      li.appendChild(txt);
      li.appendChild(tm);
      widgetReminderPreview.appendChild(li);
    });

    sorted.forEach((rem) => {
      const li = document.createElement('li');
      li.className = 'item-row';

      const remainingSec = Math.max(0, Math.ceil((rem.triggerAt - now) / 1000));
      const main = document.createElement('div');
      main.className = 'item-main';
      main.innerHTML = `
        <div>
          <div class="item-title"></div>
          <div class="item-meta" data-rem-id="${rem.id}">Sisa waktu: ${formatTime(remainingSec)}</div>
        </div>
      `;
      main.querySelector('.item-title').textContent = rem.title;

      const actions = document.createElement('div');
      actions.className = 'item-actions';
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-sm btn-danger';
      delBtn.textContent = 'Hapus';
      delBtn.addEventListener('click', () => removeReminder(rem.id));

      actions.appendChild(delBtn);
      li.appendChild(main);
      li.appendChild(actions);
      reminderList.appendChild(li);
    });
  }

  function addTask(title) {
    const clean = title.trim();
    if (!clean) return;
    const newTask = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: clean,
      done: false
    };
    state.tasks.unshift(newTask);
    if (!state.pinnedTaskId) {
      state.pinnedTaskId = newTask.id;
    }
    saveState();
    renderTasks();
    updateHeaderAndCoreUI();
  }

  function toggleTask(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    task.done = !task.done;
    if (task.done) {
      state.stats.tasksDone += 1;
      if (state.pinnedTaskId === id) {
        state.pinnedTaskId = null;
      }
      setSubstatusNotice(pick(MSG.taskDone), 5000);
    }
    saveState();
    renderTasks();
    renderStats();
    updateHeaderAndCoreUI();
  }

  function pinTask(id) {
    state.pinnedTaskId = state.pinnedTaskId === id ? null : id;
    saveState();
    renderTasks();
    updateHeaderAndCoreUI();
  }

  function deleteTask(id) {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    if (state.pinnedTaskId === id) {
      state.pinnedTaskId = null;
    }
    saveState();
    renderTasks();
    updateHeaderAndCoreUI();
  }

  function renderTasks() {
    taskList.innerHTML = '';
    if (state.tasks.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.innerHTML = '<p>Belum ada target tugas. Tambahkan satu tugas utama yang ingin kamu selesaikan hari ini.</p>';
      taskList.appendChild(empty);
      return;
    }

    state.tasks.forEach((task) => {
      const li = document.createElement('li');
      li.className = `item-row${task.done ? ' is-done' : ''}`;

      const main = document.createElement('div');
      main.className = 'item-main';

      const checkboxId = `task-check-${task.id}`;
      const checkboxWrap = document.createElement('label');
      checkboxWrap.className = 'task-checkbox-wrap';
      checkboxWrap.setAttribute('for', checkboxId);

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = checkboxId;
      checkbox.checked = task.done;
      checkbox.addEventListener('change', () => toggleTask(task.id));
      checkboxWrap.appendChild(checkbox);

      const titleLabel = document.createElement('label');
      titleLabel.className = 'item-title';
      titleLabel.setAttribute('for', checkboxId);
      titleLabel.textContent = task.title;

      main.appendChild(checkboxWrap);
      main.appendChild(titleLabel);

      const actions = document.createElement('div');
      actions.className = 'item-actions';

      if (!task.done) {
        const pinBtn = document.createElement('button');
        pinBtn.type = 'button';
        pinBtn.className = `btn btn-sm${state.pinnedTaskId === task.id ? ' btn-primary' : ''}`;
        pinBtn.textContent = state.pinnedTaskId === task.id ? 'Terkunci' : 'Kunci Fokus';
        pinBtn.addEventListener('click', () => pinTask(task.id));
        actions.appendChild(pinBtn);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-sm btn-danger';
      delBtn.textContent = 'Hapus';
      delBtn.addEventListener('click', () => deleteTask(task.id));
      actions.appendChild(delBtn);

      li.appendChild(main);
      li.appendChild(actions);
      taskList.appendChild(li);
    });
  }

  function hasOpenTasks() {
    return state.tasks.some((t) => !t.done);
  }

  function triggerGuardCheckin(reason = 'interval') {
    if (!state.settings.guardEnabled) return;
    if (activeAlertContext === 'guard') return;

    const now = Date.now();
    if (reason !== 'interval' && now - lastGuardTriggerAt < GUARD_COOLDOWN_MS) {
      return;
    }

    lastGuardTriggerAt = now;
    state.stats.guardSaved += 1;
    saveState();
    renderStats();

    const message = reason === 'away-long'
      ? pick(MSG.awayLong)
      : pick(MSG.guardCheckin);

    showAlert(message, 'guard');
  }

  function startGameSession(minutes, options = {}) {
    const mins = Math.max(1, Math.min(120, Number(minutes) || 15));
    const totalSec = mins * 60;
    const now = Date.now();
    const pausedFocusByGame = options.pausedFocusByGame !== undefined
      ? Boolean(options.pausedFocusByGame)
      : pendingFocusPausedByGame;
    const startedAt = typeof options.startedAt === 'number' ? options.startedAt : now;

    pendingFocusPausedByGame = false;
    pendingResumeFocusBtn = false;
    lastCompletedGame = null;
    state.gameSession = {
      startedAt,
      endAt: now + totalSec * 1000,
      totalSec,
      fiveMinNotified: false,
      pausedFocusByGame
    };
    saveState();
    awayStartedAt = 0;
    switchView('core');
    setSubstatusNotice(`Mode bermain aktif ${mins} menit, Sir Damar. Saya pantau waktunya.`, 6000);
    addCommandLog(`Sesi game dimulai (${mins} menit)`);
    updateHeaderAndCoreUI();
  }

  function formatDurationLabel(playedSec) {
    const playedMins = Math.floor(playedSec / 60);
    const remSecs = playedSec % 60;
    if (playedMins === 0) return `${remSecs} detik`;
    if (remSecs === 0) return `${playedMins} menit`;
    return `${playedMins} menit ${remSecs} detik`;
  }

  function commitGameSessionDuration(source, endedAt = Date.now()) {
    if (!source) return { playedSec: 0, recordedMins: 0, durationLabel: '0 detik' };
    const startedAt = typeof source.startedAt === 'number'
      ? source.startedAt
      : (source.endAt - source.totalSec * 1000);
    const playedMs = Math.max(0, endedAt - startedAt);
    const playedSec = Math.floor(playedMs / 1000);
    const recordedMins = playedSec >= 30 ? Math.max(1, Math.round(playedSec / 60)) : 0;
    if (recordedMins > 0) {
      recordDailyStat('game', recordedMins);
    }
    return {
      playedSec,
      recordedMins,
      durationLabel: formatDurationLabel(playedSec)
    };
  }

  function finishGameSession() {
    let source = null;
    let endedAt = Date.now();

    if (state.gameSession) {
      source = state.gameSession;
      state.gameSession = null;
    } else if (lastCompletedGame) {
      source = lastCompletedGame;
      endedAt = lastCompletedGame.endedAt || endedAt;
      lastCompletedGame = null;
    }

    if (!source) return false;

    if (activeAlertContext === 'game-done') {
      hideAlert();
    }

    const { durationLabel } = commitGameSessionDuration(source, endedAt);
    saveState();
    renderStats();
    const hasPausedFocus = Boolean(source.pausedFocusByGame) && focusTimer.remainingSec < focusTimer.totalSec;

    pendingResumeFocusBtn = hasPausedFocus;
    addCommandLog(`Selesai main game (${durationLabel})`);
    setSubstatusNotice(
      `Sesi bermain selesai, Sir Damar. Total waktu bermain: ${durationLabel}.${hasPausedFocus ? ' Sesi fokus Anda siap dilanjutkan.' : ''}`,
      7000
    );
    updateHeaderAndCoreUI();
    return true;
  }

  function beginGameSessionFlow(explicitMinutes) {
    pendingGameMinutes = explicitMinutes === null || explicitMinutes === undefined
      ? null
      : Math.max(1, Math.min(120, Number(explicitMinutes) || 15));
    pendingFocusPausedByGame = false;

    const needsCheckin = hasOpenTasks() || focusTimer.running;
    if (needsCheckin) {
      gameCheckinStep.hidden = false;
      gameDurationStep.hidden = true;
      gameDialog.showModal();
      return;
    }

    if (pendingGameMinutes !== null) {
      const mins = pendingGameMinutes;
      pendingGameMinutes = null;
      startGameSession(mins);
      return;
    }

    gameCheckinStep.hidden = true;
    gameDurationStep.hidden = false;
    gameDialog.showModal();
  }

  function syncGameSessionTick() {
    if (!state.gameSession) return;
    const remainingSec = getGameRemainingSec();

    if (remainingSec > 0 && remainingSec <= 300 && state.gameSession.totalSec > 300 && !state.gameSession.fiveMinNotified) {
      state.gameSession.fiveMinNotified = true;
      saveState();
      setSubstatusNotice('Sisa 5 menit, Sir.', 8000);
      playChime();
      sendBrowserNotification('DAMARTIFICIAL', 'Sisa 5 menit, Sir.');
    }

    if (remainingSec === 0) {
      lastCompletedGame = {
        startedAt: typeof state.gameSession.startedAt === 'number'
          ? state.gameSession.startedAt
          : (state.gameSession.endAt - state.gameSession.totalSec * 1000),
        endedAt: state.gameSession.endAt,
        totalSec: state.gameSession.totalSec,
        pausedFocusByGame: Boolean(state.gameSession.pausedFocusByGame)
      };
      state.gameSession = null;
      saveState();
      updateHeaderAndCoreUI();
      showAlert(pick(MSG.gameTooLong), 'game-done');
      addCommandLog('Waktu main game habis');
      return;
    }

    updateHeaderAndCoreUI();
  }

  function markAway() {
    if (isGameSessionActive() || !state.settings.guardEnabled || (!focusTimer.running && !hasOpenTasks())) {
      awayStartedAt = 0;
      return;
    }
    if (!awayStartedAt) {
      awayStartedAt = Date.now();
    }
  }

  function handleReturn() {
    if (focusTimer.running) {
      syncFocusTimerTick();
    }
    syncGameSessionTick();
    if (!awayStartedAt) return;
    const elapsed = Date.now() - awayStartedAt;
    awayStartedAt = 0;

    if (isGameSessionActive()) return;
    if (!state.settings.guardEnabled) return;
    if (!focusTimer.running && !hasOpenTasks()) return;

    if (elapsed >= GUARD_LONG_AWAY_MS) {
      triggerGuardCheckin('away-long');
    } else if (elapsed >= GUARD_SHORT_AWAY_MS) {
      triggerGuardCheckin('checkin');
    }
  }

  function syncGuardTimer() {
    if (guardTimerId) {
      clearInterval(guardTimerId);
      guardTimerId = null;
    }
    if (!state.settings.guardEnabled) {
      awayStartedAt = 0;
    } else {
      const ms = state.settings.guardIntervalMinutes * 60 * 1000;
      guardTimerId = setInterval(() => {
        if (isGameSessionActive()) return;
        if (!focusTimer.running && !hasOpenTasks()) return;
        const awayElapsed = awayStartedAt ? Date.now() - awayStartedAt : 0;
        const reason = awayElapsed >= GUARD_LONG_AWAY_MS ? 'away-long' : 'interval';
        triggerGuardCheckin(reason);
      }, ms);
    }
    guardEnabledCheckbox.checked = state.settings.guardEnabled;
    guardIntervalSelect.value = String(state.settings.guardIntervalMinutes);
    updateHeaderAndCoreUI();
  }

  function updateNotificationStatusText() {
    if (!('Notification' in window)) {
      notifPermissionStatus.textContent = 'Browser ini tidak mendukung Web Notification API. Pengingat tetap tampil di dalam aplikasi.';
      requestNotifBtn.disabled = true;
      return;
    }
    if (Notification.permission === 'granted') {
      notifPermissionStatus.textContent = 'Izin notifikasi browser: Aktif.';
    } else if (Notification.permission === 'denied') {
      notifPermissionStatus.textContent = 'Izin notifikasi browser: Ditolak. Aktifkan melalui pengaturan situs browser jika ingin pop-up sistem.';
    } else {
      notifPermissionStatus.textContent = 'Izin notifikasi browser: Belum diminta.';
    }
  }

  function renderWeeklyChart() {
    if (!weeklyChart) return;
    weeklyChart.innerHTML = '';

    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const today = new Date();
    const todayKey = getLocalDateKey(today);
    const days = [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const key = getLocalDateKey(d);
      const record = (state.dailyHistory && state.dailyHistory[key]) || {};
      days.push({
        key,
        label: dayNames[d.getDay()],
        dateNum: `${d.getDate()}/${d.getMonth() + 1}`,
        isToday: key === todayKey,
        focus: Number(record.focus) || 0,
        game: Number(record.game) || 0
      });
    }

    const maxVal = Math.max(1, ...days.map((d) => Math.max(d.focus, d.game)));

    days.forEach((day) => {
      const dayEl = document.createElement('div');
      dayEl.className = `chart-day${day.isToday ? ' is-today' : ''}`;
      dayEl.title = `${day.label} (${day.dateNum}): Fokus ${day.focus} menit, Game ${day.game} menit`;

      const barsEl = document.createElement('div');
      barsEl.className = 'chart-bars';

      const focusCol = document.createElement('div');
      focusCol.className = 'chart-bar-col';
      const focusVal = document.createElement('span');
      focusVal.className = 'chart-bar-val';
      focusVal.textContent = day.focus > 0 ? `${day.focus}m` : '';
      const focusBar = document.createElement('div');
      focusBar.className = `chart-bar is-focus${day.focus === 0 ? ' is-empty' : ''}`;
      focusBar.style.height = day.focus > 0 ? `${Math.max(8, Math.round((day.focus / maxVal) * 100))}%` : '3px';
      focusCol.appendChild(focusVal);
      focusCol.appendChild(focusBar);

      const gameCol = document.createElement('div');
      gameCol.className = 'chart-bar-col';
      const gameVal = document.createElement('span');
      gameVal.className = 'chart-bar-val';
      gameVal.textContent = day.game > 0 ? `${day.game}m` : '';
      const gameBar = document.createElement('div');
      gameBar.className = `chart-bar is-game${day.game === 0 ? ' is-empty' : ''}`;
      gameBar.style.height = day.game > 0 ? `${Math.max(8, Math.round((day.game / maxVal) * 100))}%` : '3px';
      gameCol.appendChild(gameVal);
      gameCol.appendChild(gameBar);

      barsEl.appendChild(focusCol);
      barsEl.appendChild(gameCol);

      const labelEl = document.createElement('span');
      labelEl.className = 'chart-day-label';
      labelEl.textContent = day.isToday ? 'Hari ini' : day.label;

      dayEl.appendChild(barsEl);
      dayEl.appendChild(labelEl);
      weeklyChart.appendChild(dayEl);
    });
  }

  function renderStats() {
    statFocusMinutes.textContent = String(state.stats.focusMinutes);
    statGameMinutes.textContent = String(state.stats.gameMinutes || 0);
    statRemindersDone.textContent = String(state.stats.remindersTriggered);
    statTasksDone.textContent = String(state.stats.tasksDone);
    statGuardSaved.textContent = String(state.stats.guardSaved);

    miniStatFocus.textContent = String(state.stats.focusMinutes);
    miniStatTasks.textContent = String(state.stats.tasksDone);
    miniStatGuard.textContent = String(state.stats.guardSaved);

    const todayKey = getLocalDateKey();
    const todayEntry = (state.dailyHistory && state.dailyHistory[todayKey]) || {};
    const todayFocus = Number(todayEntry.focus) || 0;
    const todayGame = Number(todayEntry.game) || 0;
    const todayTotal = todayFocus + todayGame;

    todayFocusMin.textContent = `${todayFocus} menit`;
    todayGameMin.textContent = `${todayGame} menit`;

    if (todayTotal > 0) {
      const focusPct = Math.round((todayFocus / todayTotal) * 100);
      const gamePct = 100 - focusPct;
      todayFocusRatio.textContent = `Rasio Fokus ${focusPct}%`;
      todayRatioFocus.style.width = `${focusPct}%`;
      todayRatioGame.style.width = `${gamePct}%`;
    } else {
      todayFocusRatio.textContent = 'Belum ada aktivitas';
      todayRatioFocus.style.width = '0%';
      todayRatioGame.style.width = '0%';
    }

    renderWeeklyChart();
  }

  function handleCommand(rawText) {
    const text = rawText.trim();
    if (!text) return;
    const lower = text.toLowerCase();
    addCommandLog(text);

    if (lower === 'selesai main' || lower === 'stop game') {
      switchView('core');
      if (!finishGameSession()) {
        setSubstatusNotice('Tidak ada sesi bermain yang sedang berjalan, Sir.', 4000);
      }
      return;
    }

    const gameMatch = lower.match(/^(?:lagi\s+)?main\s+game(?:\s+(\d+)\s*(?:menit|mnt|m|minutes?)?)?$/i);
    if (gameMatch) {
      const explicitMins = gameMatch[1] ? parseInt(gameMatch[1], 10) : null;
      beginGameSessionFlow(explicitMins);
      return;
    }

    const focusMatch = lower.match(/(?:fokus|focus)\s+(\d+)/);
    if (focusMatch) {
      const mins = Math.max(1, Math.min(180, parseInt(focusMatch[1], 10)));
      switchView('core');
      startFocusTimer(mins);
      return;
    }

    const remMatch = text.match(/^(?:ingetin|ingatkan|remind(?:\s+me)?)\s+(.+?)\s+(\d+)\s*(?:menit|mnt|m|minutes?)?$/i);
    if (remMatch) {
      addReminder(remMatch[1], parseInt(remMatch[2], 10));
      switchView('core');
      setSubstatusNotice(`Pengingat dipasang: "${remMatch[1]}" dalam ${remMatch[2]} menit.`);
      return;
    }

    const taskMatch = text.match(/^(?:tambah\s+tugas|tugas|task)\s+(.+)$/i);
    if (taskMatch) {
      addTask(taskMatch[1]);
      switchView('core');
      setSubstatusNotice(`Tugas ditambahkan & dikunci: "${taskMatch[1].trim()}".`);
      return;
    }

    if (lower === 'guard on' || lower === 'aktifkan guard') {
      state.settings.guardEnabled = true;
      saveState();
      syncGuardTimer();
      switchView('core');
      return;
    }
    if (lower === 'guard off' || lower === 'matikan guard') {
      state.settings.guardEnabled = false;
      saveState();
      syncGuardTimer();
      switchView('core');
      return;
    }

    switchView('core');
    setSubstatusNotice('Perintah tidak dikenali. Contoh: "fokus 25 menit" atau "ingetin tutup game 15 menit".');
  }

  // Event Listeners
  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  orbTriggerBtn.addEventListener('click', () => {
    if (focusTimer.running) {
      pauseFocusTimer();
    } else {
      startFocusTimer();
    }
  });

  cardFocus.addEventListener('click', () => {
    if (focusTimer.running) {
      pauseFocusTimer();
    } else {
      startFocusTimer();
    }
  });

  timerPauseBtn.addEventListener('click', () => {
    if (focusTimer.running) {
      pauseFocusTimer();
    } else {
      startFocusTimer();
    }
  });

  timerResetBtn.addEventListener('click', resetFocusTimer);

  cardReminder.addEventListener('click', () => {
    switchView('reminders');
    reminderTitleInput.focus();
  });

  cardGuard.addEventListener('click', () => {
    state.settings.guardEnabled = !state.settings.guardEnabled;
    saveState();
    syncGuardTimer();
  });

  cardTasks.addEventListener('click', () => {
    switchView('tasks');
    taskInput.focus();
  });

  chipButtons.forEach((btn) => {
    btn.addEventListener('click', () => handleCommand(btn.dataset.cmd));
  });

  motionToggleBtn.addEventListener('click', () => {
    state.settings.motionPaused = !state.settings.motionPaused;
    saveState();
    updateHeaderAndCoreUI();
  });

  soundToggleBtn.addEventListener('click', () => {
    state.settings.soundEnabled = !state.settings.soundEnabled;
    settingsSoundCheckbox.checked = state.settings.soundEnabled;
    saveState();
    updateHeaderAndCoreUI();
  });

  settingsOpenBtn.addEventListener('click', () => {
    focusDurationInput.value = String(state.settings.focusMinutes);
    settingsSoundCheckbox.checked = state.settings.soundEnabled;
    settingsTtsCheckbox.checked = state.settings.ttsEnabled;
    populateVoiceOptions();
    if (settingsVoiceSelect) {
      const targetURI = state.settings.ttsVoiceURI || '';
      const hasOption = Array.from(settingsVoiceSelect.options).some((opt) => opt.value === targetURI);
      settingsVoiceSelect.value = hasOption ? targetURI : '';
    }
    ttsTestFeedback.textContent = '';
    settingsDialog.showModal();
  });

  settingsCloseBtn.addEventListener('click', () => settingsDialog.close());

  settingsDialog.addEventListener('click', (e) => {
    if (e.target === settingsDialog) settingsDialog.close();
  });

  testTtsBtn.addEventListener('click', () => {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      ttsTestFeedback.textContent = 'Browser ini tidak mendukung Web Speech Synthesis (TTS).';
      return;
    }
    if (!settingsSoundCheckbox.checked || !settingsTtsCheckbox.checked) {
      ttsTestFeedback.textContent = 'Aktifkan Suara Pengingat dan Suara Bicara (TTS) terlebih dahulu.';
      return;
    }
    const prevSound = state.settings.soundEnabled;
    const prevTts = state.settings.ttsEnabled;
    state.settings.soundEnabled = true;
    state.settings.ttsEnabled = true;
    speakTTS('Halo Sir Damar. Sistem DAMARTIFICIAL siap menjaga fokus Anda dari distraksi game.', {
      voiceURI: settingsVoiceSelect ? settingsVoiceSelect.value : ''
    });
    state.settings.soundEnabled = prevSound;
    state.settings.ttsEnabled = prevTts;
    ttsTestFeedback.textContent = 'Memutar suara uji DAMARTIFICIAL...';
  });

  settingsSaveBtn.addEventListener('click', () => {
    const newMins = Math.max(5, Math.min(120, Number(focusDurationInput.value) || 25));
    state.settings.focusMinutes = newMins;
    state.settings.soundEnabled = settingsSoundCheckbox.checked;
    state.settings.ttsEnabled = settingsTtsCheckbox.checked;
    state.settings.ttsVoiceURI = settingsVoiceSelect ? settingsVoiceSelect.value : '';
    saveState();
    if (!focusTimer.running) {
      focusTimer.totalSec = newMins * 60;
      focusTimer.remainingSec = newMins * 60;
    }
    updateHeaderAndCoreUI();
    settingsDialog.close();
  });

  gameStopBtn.addEventListener('click', () => {
    finishGameSession();
  });

  resumeFocusBtn.addEventListener('click', () => {
    pendingResumeFocusBtn = false;
    startFocusTimer();
  });

  alertConfirmBtn.addEventListener('click', () => {
    const context = activeAlertContext;
    hideAlert();
    if (context === 'game-done') {
      finishGameSession();
      return;
    }
    if (!focusTimer.running) {
      startFocusTimer();
    }
  });

  gameDialogCloseBtn.addEventListener('click', () => {
    pendingGameMinutes = null;
    pendingFocusPausedByGame = false;
    gameDialog.close();
  });

  gameDialog.addEventListener('click', (e) => {
    if (e.target === gameDialog) {
      pendingGameMinutes = null;
      pendingFocusPausedByGame = false;
      gameDialog.close();
    }
  });

  gameCheckinCancel.addEventListener('click', () => {
    pendingGameMinutes = null;
    pendingFocusPausedByGame = false;
    gameDialog.close();
    setSubstatusNotice('Bermain dibatalkan. Kembali ke tugas Anda, Sir.', 4000);
  });

  gameCheckinContinue.addEventListener('click', () => {
    if (focusTimer.running) {
      pendingFocusPausedByGame = true;
      pauseFocusTimer();
    }
    if (pendingGameMinutes !== null) {
      const mins = pendingGameMinutes;
      pendingGameMinutes = null;
      gameDialog.close();
      startGameSession(mins);
      return;
    }
    gameCheckinStep.hidden = true;
    gameDurationStep.hidden = false;
  });

  gameDurationButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mins = Number(btn.dataset.mins) || 15;
      pendingGameMinutes = null;
      gameDialog.close();
      startGameSession(mins);
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      markAway();
    } else {
      handleReturn();
    }
    syncOrbParticlesAnimation();
  });

  window.addEventListener('resize', resizeOrbCanvas);

  if (prefersReducedMotionQuery) {
    try {
      if (typeof prefersReducedMotionQuery.addEventListener === 'function') {
        prefersReducedMotionQuery.addEventListener('change', syncOrbParticlesAnimation);
      } else if (typeof prefersReducedMotionQuery.addListener === 'function') {
        prefersReducedMotionQuery.addListener(syncOrbParticlesAnimation);
      }
    } catch {
      // Ignore unsupported matchMedia listener
    }
  }

  window.addEventListener('blur', markAway);
  window.addEventListener('focus', handleReturn);

  alertDismissBtn.addEventListener('click', () => {
    const context = activeAlertContext;
    hideAlert();
    if (context === 'game-done') {
      const prev = lastCompletedGame;
      startGameSession(10, {
        pausedFocusByGame: prev ? prev.pausedFocusByGame : false,
        startedAt: prev ? prev.startedAt : Date.now()
      });
      addCommandLog('Tambah waktu main game 10 menit');
    }
  });

  reminderForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = reminderTitleInput.value.trim();
    const mins = reminderMinutesInput.value;
    addReminder(title, mins);
    reminderFeedback.textContent = `Pengingat "${title}" dipasang untuk ${mins} menit lagi.`;
    reminderTitleInput.value = '';
    reminderMinutesInput.value = '15';
  });

  taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = taskInput.value.trim();
    addTask(title);
    taskFeedback.textContent = `Tugas "${title}" ditambahkan.`;
    taskInput.value = '';
  });

  guardEnabledCheckbox.addEventListener('change', () => {
    state.settings.guardEnabled = guardEnabledCheckbox.checked;
    saveState();
    syncGuardTimer();
  });

  guardIntervalSelect.addEventListener('change', () => {
    state.settings.guardIntervalMinutes = Number(guardIntervalSelect.value) || 15;
    saveState();
    syncGuardTimer();
  });

  testAlertBtn.addEventListener('click', () => {
    showAlert('Uji pengingat DAMARTIFICIAL berhasil. Fokus tetap terjaga.', 'test');
  });

  requestNotifBtn.addEventListener('click', async () => {
    if (!('Notification' in window)) return;
    await Notification.requestPermission();
    updateNotificationStatusText();
  });

  resetStatsBtn.addEventListener('click', () => {
    state.stats = { ...defaultState.stats };
    state.dailyHistory = {};
    saveState();
    renderStats();
  });

  commandForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleCommand(commandInput.value);
    commandInput.value = '';
  });

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = 'id-ID';
    recognition.interimResults = false;

    recognition.onstart = () => {
      micBtn.classList.add('is-listening');
      coreStatusText.textContent = 'Mendengarkan...';
    };

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      commandInput.value = transcript;
      handleCommand(transcript);
      commandInput.value = '';
    };

    recognition.onerror = () => {
      micBtn.classList.remove('is-listening');
      updateHeaderAndCoreUI();
      setSubstatusNotice('Mikrofon tidak dapat diakses. Ketik perintah langsung di kolom bawah.');
    };

    recognition.onend = () => {
      micBtn.classList.remove('is-listening');
      if (!focusTimer.running) updateHeaderAndCoreUI();
    };
  }

  micBtn.addEventListener('click', () => {
    if (!recognition) {
      switchView('core');
      setSubstatusNotice('Perintah suara belum didukung di browser ini. Gunakan kolom ketik di bawah.');
      commandInput.focus();
      return;
    }
    try {
      recognition.start();
    } catch {
      recognition.stop();
    }
  });

  // Init
  if ('speechSynthesis' in window) {
    try {
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', populateVoiceOptions);
      } else if ('onvoiceschanged' in window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = populateVoiceOptions;
      }
    } catch {
      // Ignore unsupported speechSynthesis event listeners
    }
  }
  buildOrbHudSvg();
  populateVoiceOptions();
  updateClock();
  renderReminders();
  renderTasks();
  renderStats();
  renderCommandLog();
  syncGuardTimer();
  syncGameSessionTick();
  updateNotificationStatusText();
  updateHeaderAndCoreUI();

  setInterval(() => {
    updateClock();
    checkReminders();
    syncGameSessionTick();
  }, 1000);
})();
