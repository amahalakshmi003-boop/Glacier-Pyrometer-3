/**
 * Crevasse Bridge Pyrometer - Main Initialization System, State Machine,
 * 4-Color Kiln-Zone Filament Logic Controller, and 5-Level Puzzle Loop.
 */
(function (global) {
  'use strict';

  const { CONFIG, LEVELS, SoundEngine, GlacierWorld, Explorer, ParticleSystem } = global.CBP;

  const STATES = {
    TITLE: 'TITLE',
    LEVEL_SELECT: 'LEVEL_SELECT',
    INSTRUCTIONS: 'INSTRUCTIONS',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_CLEAR: 'LEVEL_CLEAR',
    FINALE_ANIM: 'FINALE_ANIM',
    GAMEOVER: 'GAMEOVER',
    VICTORY: 'VICTORY',
    EXITED: 'EXITED'
  };

  const PROGRESS_STORAGE_KEY = 'cbp_unlocked_progress_v1';

  class CrevasseBridgeGame {
    constructor() {
      this.stageEl = document.getElementById('game-stage');
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');

      this.ui = {
        hud: document.getElementById('hud'),
        hudLevel: document.getElementById('hud-level'),
        hudDifficulty: document.getElementById('hud-difficulty'),
        hudIntegrity: document.getElementById('hud-integrity'),
        hudCores: document.getElementById('hud-cores'),
        hudCoreStatus: document.getElementById('hud-core-status'),
        hudMatches: document.getElementById('hud-matches'),
        hudPeakTemp: document.getElementById('hud-peak-temp'),
        hudTempState: document.getElementById('hud-temp-state'),
        hudAttemptsWrap: document.getElementById('hud-attempts-wrap'),
        hudAttempts: document.getElementById('hud-attempts'),
        hudZoneMeters: document.getElementById('hud-zone-meters'),
        pyroPill: document.getElementById('pyrometer-pill'),
        pyroTemp: document.getElementById('pyro-temp'),
        pyroLabel: document.getElementById('pyro-label'),
        actionToast: document.getElementById('action-toast'),
        fogAlert: document.getElementById('fog-alert'),
        windAlert: document.getElementById('wind-alert'),
        meltVignette: document.getElementById('melt-vignette'),
        hudTimer: document.getElementById('hud-timer'),
        hudScore: document.getElementById('hud-score'),
        levelIntro: document.getElementById('level-intro'),
        introBadge: document.getElementById('intro-badge'),
        introTitle: document.getElementById('intro-title'),
        introSub: document.getElementById('intro-sub'),
        tutorialBanner: document.getElementById('tutorial-banner'),
        tutorialText: document.getElementById('tutorial-text'),
        touchControls: document.getElementById('touch-controls'),

        btnFilRed: document.getElementById('btn-fil-red'),
        btnFilBlue: document.getElementById('btn-fil-blue'),
        btnFilGreen: document.getElementById('btn-fil-green'),
        btnFilYellow: document.getElementById('btn-fil-yellow'),
        btnRotateKiln: document.getElementById('btn-rotate-kiln'),

        btnResetLevel: document.getElementById('btn-reset-level'),
        btnMute: document.getElementById('btn-mute'),
        btnTitleMute: document.getElementById('btn-title-mute'),
        btnPause: document.getElementById('btn-pause'),

        titleScreen: document.getElementById('title-screen'),
        levelSelectScreen: document.getElementById('level-select-screen'),
        levelSelectGrid: document.getElementById('level-select-grid'),
        instructionsScreen: document.getElementById('instructions-screen'),
        pauseScreen: document.getElementById('pause-screen'),
        levelScreen: document.getElementById('level-screen'),
        endScreen: document.getElementById('end-screen'),
        exitScreen: document.getElementById('exit-screen'),

        levelClearTitle: document.getElementById('level-clear-title'),
        levelClearStats: document.getElementById('level-clear-stats'),
        btnClearRestart: document.getElementById('btn-clear-restart'),
        btnClearLevels: document.getElementById('btn-clear-levels'),

        endPanel: document.getElementById('end-panel'),
        endEmblem: document.getElementById('end-emblem'),
        endBadge: document.getElementById('end-badge'),
        endTitle: document.getElementById('end-title'),
        endSummary: document.getElementById('end-summary'),
        endScore: document.getElementById('end-score'),
        endCores: document.getElementById('end-cores'),
        endLevels: document.getElementById('end-levels'),

        btnPlay: document.getElementById('btn-play'),
        btnLevelSelect: document.getElementById('btn-level-select'),
        btnLevelsBack: document.getElementById('btn-levels-back'),
        btnResetProgress: document.getElementById('btn-reset-progress'),
        btnInstructions: document.getElementById('btn-instructions'),
        btnExit: document.getElementById('btn-exit'),
        btnBackTitle: document.getElementById('btn-back-title'),
        btnInstructionsPlay: document.getElementById('btn-instructions-play'),
        btnResume: document.getElementById('btn-resume'),
        btnPauseReset: document.getElementById('btn-pause-reset'),
        btnPauseLevels: document.getElementById('btn-pause-levels'),
        btnPauseTitle: document.getElementById('btn-pause-title'),
        btnNextLevel: document.getElementById('btn-next-level'),
        btnRetryLevel: document.getElementById('btn-retry-level'),
        btnPlayAgain: document.getElementById('btn-play-again'),
        btnEndLevels: document.getElementById('btn-end-levels'),
        btnEndTitle: document.getElementById('btn-end-title'),
        btnRelaunch: document.getElementById('btn-relaunch'),

        touchLeft: document.getElementById('touch-left'),
        touchRight: document.getElementById('touch-right'),
        touchJump: document.getElementById('touch-jump'),
        touchApply: document.getElementById('touch-apply'),
        touchRotate: document.getElementById('touch-rotate')
      };

      this.sound = new SoundEngine();
      this.particles = new ParticleSystem();

      this.state = STATES.TITLE;
      this.levelIndex = 0;
      this.score = 0;
      this.totalCoresCollected = 0;
      this._levelStartScore = 0;
      this._levelStartCores = 0;
      this.mistakesUsed = 0;
      this.timeRemainingSec = 120;
      this.selectedColor = 'red'; // 'red' | 'blue' | 'green' | 'yellow'
      this.cameraX = 0;
      this.timeSec = 0;
      this.lastFrameTime = 0;
      this.rafId = null;
      this.dpr = 1;
      this._initialized = false;
      this._eventsBound = false;
      this._resizeObserver = null;
      this._lastRenderedIntegrity = -1;
      this._zoneMeterNodes = [];
      this._toastTimer = 0;
      this._introTimer = 0;
      this._finaleTimer = 0;
      this._finaleSparkTimer = 0;

      this.input = {
        left: false,
        right: false,
        pointerActive: false,
        pointerWorldX: 300,
        pointerWorldY: 450,
        pointerScreenX: 0,
        pointerScreenY: 0
      };

      this.world = null;
      this.player = null;
      this.progress = this._loadProgress();
    }

    _loadProgress() {
      const fallback = { unlockedMaxLevel: 1, completedLevels: [] };
      try {
        const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        const maxLvl = Math.max(1, Math.min(LEVELS.length, Number(parsed.unlockedMaxLevel) || 1));
        const completed = Array.isArray(parsed.completedLevels)
          ? parsed.completedLevels.filter((id) => Number.isInteger(id) && id >= 1 && id <= LEVELS.length)
          : [];
        return { unlockedMaxLevel: maxLvl, completedLevels: completed };
      } catch (_) {
        return fallback;
      }
    }

    _saveProgress() {
      try {
        window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(this.progress));
      } catch (_) {
        // Ignore storage quota/privacy mode errors
      }
    }

    _markLevelCompleted(levelId) {
      if (!this.progress.completedLevels.includes(levelId)) {
        this.progress.completedLevels.push(levelId);
      }
      if (levelId >= this.progress.unlockedMaxLevel && levelId < LEVELS.length) {
        this.progress.unlockedMaxLevel = levelId + 1;
      }
      this._saveProgress();
    }

    _resetProgress() {
      this.progress = { unlockedMaxLevel: 1, completedLevels: [] };
      this._saveProgress();
      this._renderLevelSelect();
    }

    init() {
      if (this._initialized) return;
      this._initialized = true;
      this._setupResponsiveCanvas();
      this._bindUIEvents();
      this._bindInputEvents();
      this._loadPreviewWorld();
      this._setState(STATES.TITLE);
      this._startLoop();
    }

    _setupResponsiveCanvas() {
      if (this._resizeObserver) return;
      const resizeCanvas = () => {
        const rect = this.stageEl.getBoundingClientRect();
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.canvas.width = Math.max(1, Math.round(rect.width * this.dpr));
        this.canvas.height = Math.max(1, Math.round(rect.height * this.dpr));
      };

      resizeCanvas();
      if (typeof ResizeObserver !== 'undefined') {
        this._resizeObserver = new ResizeObserver(resizeCanvas);
        this._resizeObserver.observe(this.stageEl);
      } else {
        this._resizeObserver = true;
      }
      window.addEventListener('resize', resizeCanvas);
    }

    _bindUIEvents() {
      if (this._eventsBound) return;
      this.ui.btnPlay.addEventListener('click', () => {
        this.sound.playClick();
        this.startNewExpedition();
      });

      this.ui.btnLevelSelect.addEventListener('click', () => {
        this.sound.playClick();
        this._openLevelSelect();
      });

      this.ui.btnLevelsBack.addEventListener('click', () => {
        this.sound.playClick();
        this._setState(STATES.TITLE);
      });

      this.ui.btnResetProgress.addEventListener('click', () => {
        this.sound.playClick();
        this._resetProgress();
      });

      this.ui.btnInstructions.addEventListener('click', () => {
        this.sound.playClick();
        this._setState(STATES.INSTRUCTIONS);
      });

      this.ui.btnExit.addEventListener('click', () => {
        this.sound.playClick();
        this._handleExit();
      });

      this.ui.btnBackTitle.addEventListener('click', () => {
        this.sound.playClick();
        this._setState(STATES.TITLE);
      });

      this.ui.btnInstructionsPlay.addEventListener('click', () => {
        this.sound.playClick();
        this.startNewExpedition();
      });

      // 4-Color Filament Selectors + Rotate Control (blur after click so Space jump never re-triggers HUD)
      this.ui.btnFilRed.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this._selectFilament('red');
      });
      this.ui.btnFilBlue.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this._selectFilament('blue');
      });
      this.ui.btnFilGreen.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this._selectFilament('green');
      });
      this.ui.btnFilYellow.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this._selectFilament('yellow');
      });
      this.ui.btnRotateKiln.addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (this.state === STATES.PLAYING) this._rotateNearestKiln();
      });

      this.ui.btnResetLevel.addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (this.state === STATES.PLAYING) {
          this.sound.playClick();
          this.restartCurrentLevel();
        }
      });

      this.ui.btnMute.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this._toggleMute();
      });
      this.ui.btnTitleMute.addEventListener('click', () => this._toggleMute());

      this.ui.btnPause.addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (this.state === STATES.PLAYING) {
          this.sound.playClick();
          this._setState(STATES.PAUSED);
        }
      });

      this.ui.btnResume.addEventListener('click', () => {
        if (this.state === STATES.PAUSED) {
          this.sound.playClick();
          this._setState(STATES.PLAYING);
        }
      });

      this.ui.btnPauseReset.addEventListener('click', () => {
        this.sound.playClick();
        this.restartCurrentLevel();
      });

      this.ui.btnPauseTitle.addEventListener('click', () => {
        this.sound.playClick();
        this._loadPreviewWorld();
        this._setState(STATES.TITLE);
      });

      this.ui.btnPauseLevels.addEventListener('click', () => {
        this.sound.playClick();
        this._loadPreviewWorld();
        this._openLevelSelect();
      });

      this.ui.btnNextLevel.addEventListener('click', () => {
        this.sound.playClick();
        this.levelIndex += 1;
        this._levelStartScore = this.score;
        this._levelStartCores = this.totalCoresCollected;
        this._loadLevel(this.levelIndex, false);
        this._setState(STATES.PLAYING);
        if (!this.world.level.isTutorial) {
          this._showToast(this.world.level.subtitle, 'info', 4.0);
        }
      });

      this.ui.btnClearRestart.addEventListener('click', () => {
        this.sound.playClick();
        this.restartCurrentLevel();
      });

      this.ui.btnClearLevels.addEventListener('click', () => {
        this.sound.playClick();
        this._loadPreviewWorld();
        this._openLevelSelect();
      });

      this.ui.btnRetryLevel.addEventListener('click', () => {
        this.sound.playClick();
        this.restartCurrentLevel();
      });

      this.ui.btnPlayAgain.addEventListener('click', () => {
        this.sound.playClick();
        this.startLevel(0);
      });

      this.ui.btnEndTitle.addEventListener('click', () => {
        this.sound.playClick();
        this._loadPreviewWorld();
        this._setState(STATES.TITLE);
      });

      this.ui.btnEndLevels.addEventListener('click', () => {
        this.sound.playClick();
        this._loadPreviewWorld();
        this._openLevelSelect();
      });

      this.ui.btnRelaunch.addEventListener('click', () => {
        this.sound.playClick();
        this._loadPreviewWorld();
        this._setState(STATES.TITLE);
      });
    }

    _bindInputEvents() {
      if (this._eventsBound) return;
      this._eventsBound = true;
      window.addEventListener('keydown', (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.left = true;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.right = true;

        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          if (this.state === STATES.PLAYING) {
            e.preventDefault();
            this.player.queueJump();
          }
        }

        if (this.state === STATES.PLAYING) {
          const allowed = this._getAvailableColors();
          if (e.code === 'Digit1' && allowed.includes('red')) this._selectFilament('red');
          if (e.code === 'Digit2' && allowed.includes('blue')) this._selectFilament('blue');
          if (e.code === 'Digit3' && allowed.includes('green')) this._selectFilament('green');
          if (e.code === 'Digit4' && allowed.includes('yellow')) this._selectFilament('yellow');
          if (e.code === 'KeyQ') {
            const idx = allowed.indexOf(this.selectedColor);
            const next = allowed[(idx + 1) % allowed.length];
            this._selectFilament(next);
          }
          if (e.code === 'KeyE') this._applyToNearestKiln();
          if (e.code === 'KeyF') this._rotateNearestKiln();
          if (e.code === 'KeyR') {
            this.sound.playClick();
            this.restartCurrentLevel();
          }
        }

        if (e.code === 'KeyM') {
          this._toggleMute();
        }

        if (e.code === 'Escape' || e.code === 'KeyP') {
          if (this.state === STATES.PLAYING) this._setState(STATES.PAUSED);
          else if (this.state === STATES.PAUSED) this._setState(STATES.PLAYING);
          else if (this.state === STATES.INSTRUCTIONS || this.state === STATES.LEVEL_SELECT) {
            this._setState(STATES.TITLE);
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.left = false;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.right = false;
      });

      window.addEventListener('blur', () => {
        this.input.left = false;
        this.input.right = false;
      });

      this.canvas.addEventListener('mousemove', (e) => {
        this._updatePointerCoords(e.clientX, e.clientY);
        this.input.pointerActive = true;
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (this.state !== STATES.PLAYING) return;
        this._updatePointerCoords(e.clientX, e.clientY);
        this.input.pointerActive = true;
        this._handleCanvasClick(e.button);
      });

      this.canvas.addEventListener('contextmenu', (e) => {
        if (this.state === STATES.PLAYING) e.preventDefault();
      });

      const bindHold = (el, key) => {
        const down = (e) => {
          e.preventDefault();
          this.input[key] = true;
        };
        const up = (e) => {
          e.preventDefault();
          this.input[key] = false;
        };
        el.addEventListener('touchstart', down, { passive: false });
        el.addEventListener('touchend', up, { passive: false });
        el.addEventListener('touchcancel', up, { passive: false });
      };
      bindHold(this.ui.touchLeft, 'left');
      bindHold(this.ui.touchRight, 'right');

      this.ui.touchJump.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (this.state === STATES.PLAYING) this.player.queueJump();
      }, { passive: false });

      this.ui.touchApply.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (this.state === STATES.PLAYING) this._applyToNearestKiln();
      }, { passive: false });

      this.ui.touchRotate.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (this.state === STATES.PLAYING) this._rotateNearestKiln();
      }, { passive: false });
    }

    _updatePointerCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const normX = (clientX - rect.left) / rect.width;
      const normY = (clientY - rect.top) / rect.height;
      this.input.pointerScreenX = normX * CONFIG.VIRTUAL_WIDTH;
      this.input.pointerScreenY = normY * CONFIG.VIRTUAL_HEIGHT;
      this.input.pointerWorldX = this.input.pointerScreenX + this.cameraX;
      this.input.pointerWorldY = this.input.pointerScreenY;
    }

    _handleCanvasClick(button) {
      const hit = this.world.getInteractiveAt(this.input.pointerWorldX, this.input.pointerWorldY);
      const px = this.player.x + this.player.w * 0.5;

      if (!hit) {
        this.sound.playInvalid();
        this._showToast('CLICK A KILN ZONE OR PYROMETER ASSEMBLY', 'invalid');
        return;
      }

      if (hit.type === 'beacon') {
        if (!hit.ref.unlocked) {
          this.sound.playInvalid();
          this._showToast('REGULATE ALL KILNS & COLLECT CORES FIRST', 'invalid');
        } else {
          this._showToast('WALK TO THE BEACON TO ADVANCE', 'info');
        }
        return;
      }

      if (hit.type === 'kiln') {
        if (Math.abs(px - hit.kiln.x) > 130) {
          this.sound.playInvalid();
          this.world.spawnFloatingText(hit.kiln.x, hit.kiln.y - 72, 'MOVE CLOSER TO KILN', '#ff8a98');
          this._showToast('MOVE CLOSER TO KILN STATION', 'invalid');
          return;
        }
        if (button === 2) {
          this._rotateKiln(hit.kiln);
        } else {
          const targetZone = hit.kiln.zones.find((z) => !z.matched) || hit.kiln.zones[0];
          this._connectZone(hit.kiln, targetZone, this.selectedColor);
        }
        return;
      }

      if (hit.type === 'kilnZone') {
        if (Math.abs(px - hit.kiln.x) > 460) {
          this.sound.playInvalid();
          this._showToast('KILN OUT OF PYROMETER RANGE', 'invalid');
          return;
        }
        if (button === 2) {
          this._rotateKiln(hit.kiln);
        } else {
          this._connectZone(hit.kiln, hit.zone, this.selectedColor);
        }
        return;
      }

      if (hit.type === 'bridge') {
        if (hit.bridge.state === 'collapsed') {
          this.sound.playInvalid();
          this._showToast('BRIDGE COLLAPSED — PRESS [R] TO RESET', 'invalid');
          return;
        }
        const dist = Math.abs(px - (hit.bridge.x + hit.bridge.w * 0.5));
        if (dist > CONFIG.PYROMETER.RANGE + 60) {
          this.sound.playInvalid();
          this._showToast('BRIDGE OUT OF PYROMETER RANGE', 'invalid');
          return;
        }
        if (hit.kiln && hit.zone) {
          if (button === 2) this._rotateKiln(hit.kiln);
          else this._connectZone(hit.kiln, hit.zone, this.selectedColor);
        }
      }
    }

    _connectZone(kiln, zone, color) {
      const res = this.world.connectFilamentToZone(kiln, zone, color);
      if (!res.ok) {
        this.sound.playInvalid();
        this.world.spawnFloatingText(kiln.x, kiln.y - 122, res.reason, '#ffd447');
        this._showToast(res.reason, 'invalid');
        return;
      }

      const filMeta = CONFIG.PYROMETER.FILAMENTS[color];
      const ox = this.player.x + this.player.w * 0.5 + this.player.facing * 12;
      const oy = this.player.y + 18;
      this.particles.spawnBeam(ox, oy, kiln.x, kiln.y - 96, filMeta.color);

      if (res.matched) {
        this.score += 75;
        this.sound.playMatchSuccess();
        this.particles.spawnIceShards(kiln.x, kiln.y - 96, 12, '#4ce89f');
        this.world.spawnFloatingText(kiln.x, kiln.y - 126, `✓ ${zone.label} REGULATED`, '#4ce89f');
        this._showToast(res.message, 'matched');
      } else {
        this.sound.playMatchMismatch();
        this.particles.spawnIceShards(kiln.x, kiln.y - 96, 10, '#ff5a6e');
        this.world.spawnFloatingText(kiln.x, kiln.y - 126, `✕ MISMATCH · HEAT +`, '#ff5a6e');
        this._recordMistake(res.message);
      }
      this._syncHUD();
    }

    _recordMistake(baseMessage) {
      const limit = this.world?.level?.maxMistakes;
      if (!limit) {
        this._showToast(baseMessage, 'invalid');
        return;
      }

      this.mistakesUsed += 1;
      const left = Math.max(0, limit - this.mistakesUsed);
      if (left <= 0) {
        this.sound.playDamage();
        this._showEndScreen(
          false,
          `Too many incorrect filament alignments (${limit} max)! Match zones in sequence (Z1 → Z2 → Z3).`,
          'Attempt Limit Reached!'
        );
        return;
      }
      this._showToast(`${baseMessage} (${left} ERR LEFT)`, 'invalid');
    }

    _rotateKiln(kiln) {
      const res = this.world.rotateKilnConnections(kiln);
      if (!res.ok) {
        this.sound.playInvalid();
        this._showToast(res.reason, 'invalid');
        return;
      }

      const ox = this.player.x + this.player.w * 0.5 + this.player.facing * 12;
      const oy = this.player.y + 18;
      this.particles.spawnBeam(ox, oy, kiln.x, kiln.y - 96, '#8eeaff');

      if (res.regulated) {
        this.score += 90;
        this.sound.playMatchSuccess();
        this.particles.spawnIceShards(kiln.x, kiln.y - 96, 14, '#4ce89f');
        this.world.spawnFloatingText(kiln.x, kiln.y - 126, '↻ KILN REGULATED!', '#4ce89f');
        this._showToast(res.message, 'matched');
      } else if (kiln.zones.length === 1 && kiln.mismatchCount > 0) {
        this.sound.playMatchMismatch();
        this.world.spawnFloatingText(kiln.x, kiln.y - 126, '↻ MISMATCH · HEAT +', '#ff5a6e');
        this._recordMistake(res.message);
      } else {
        this.sound.playSelect();
        this.world.spawnFloatingText(kiln.x, kiln.y - 126, '↻ ROTATED', '#90f7ff');
        this._showToast(res.message, 'info');
      }
      this._syncHUD();
    }

    _applyToNearestKiln() {
      if (!this.world) return;
      const nearby = this.world.kilns.find((k) => k.nearPlayer);
      if (!nearby) {
        this.sound.playInvalid();
        this._showToast('MOVE CLOSER TO A KILN STATION', 'invalid');
        return;
      }
      const targetZone = nearby.zones.find((z) => !z.matched) || nearby.zones[0];
      this._connectZone(nearby, targetZone, this.selectedColor);
    }

    _rotateNearestKiln() {
      if (!this.world) return;
      const nearby = this.world.kilns.find((k) => k.nearPlayer);
      if (!nearby) {
        this.sound.playInvalid();
        this._showToast('MOVE CLOSER TO A KILN TO ROTATE', 'invalid');
        return;
      }
      this._rotateKiln(nearby);
    }

    _getAvailableColors() {
      return this.world?.level?.availableColors || CONFIG.PYROMETER.COLOR_ORDER;
    }

    _syncFilamentAvailability() {
      const allowed = this._getAvailableColors();
      const btns = {
        red: this.ui.btnFilRed,
        blue: this.ui.btnFilBlue,
        green: this.ui.btnFilGreen,
        yellow: this.ui.btnFilYellow
      };
      Object.entries(btns).forEach(([color, btn]) => {
        btn.classList.toggle('hidden', !allowed.includes(color));
      });
      if (!allowed.includes(this.selectedColor)) {
        this._selectFilament(allowed[0]);
      }
    }

    _selectFilament(color) {
      if (!this._getAvailableColors().includes(color)) return;
      this.selectedColor = color;
      if (this.player) this.player.activeFilament = color;

      const btns = {
        red: this.ui.btnFilRed,
        blue: this.ui.btnFilBlue,
        green: this.ui.btnFilGreen,
        yellow: this.ui.btnFilYellow
      };

      Object.entries(btns).forEach(([key, btn]) => {
        btn.classList.toggle('active', key === color);
        btn.classList.remove('selected-pop');
        if (key === color) {
          void btn.offsetWidth;
          btn.classList.add('selected-pop');
        }
      });

      if (this.state === STATES.PLAYING) {
        const meta = CONFIG.PYROMETER.FILAMENTS[color];
        this.sound.playSelect();
        this._showToast(`${meta.label} FILAMENT SELECTED`, 'info');
      }
    }

    _showToast(message, variant = 'info', duration = 2.2) {
      this._toastTimer = duration;
      this.ui.actionToast.textContent = message;
      this.ui.actionToast.className = 'action-toast';
      if (variant === 'invalid') this.ui.actionToast.classList.add('toast-invalid');
      else if (variant === 'matched') this.ui.actionToast.classList.add('toast-matched');
    }

    _loadPreviewWorld() {
      this.levelIndex = 0;
      this.world = new GlacierWorld(Math.min(1, LEVELS.length - 1));
      const sp = this.world.level.spawn;
      this.player = new Explorer(sp.x, sp.y);
      this.cameraX = 0;
      this.particles = new ParticleSystem();
    }

    startNewExpedition() {
      const startIndex = Math.max(0, Math.min(LEVELS.length - 1, this.progress.unlockedMaxLevel - 1));
      this.startLevel(startIndex);
    }

    startLevel(index) {
      const lvl = LEVELS[index];
      if (!lvl) return;
      if (lvl.id > this.progress.unlockedMaxLevel) {
        this.sound.playInvalid();
        return;
      }

      this.sound.unlock();
      this.levelIndex = index;
      this.score = 0;
      this.totalCoresCollected = 0;
      this._levelStartScore = 0;
      this._levelStartCores = 0;
      this._loadLevel(index, true);
      if (lvl.isTutorial) {
        this._selectFilament('blue'); // Start Level 1 on Blue so player learns to select Red
      } else {
        this._selectFilament((lvl.availableColors && lvl.availableColors[0]) || 'red');
      }
      this._setState(STATES.PLAYING);
      if (!lvl.isTutorial) {
        this._showToast(lvl.subtitle, 'info', 4.0);
      }
    }

    restartCurrentLevel() {
      const lvl = LEVELS[this.levelIndex];
      if (!lvl) return;
      this.score = this._levelStartScore;
      this.totalCoresCollected = this._levelStartCores;
      this._loadLevel(this.levelIndex, true);
      if (lvl.isTutorial) {
        this._selectFilament('blue');
      } else {
        this._selectFilament((lvl.availableColors && lvl.availableColors[0]) || 'red');
      }
      this._setState(STATES.PLAYING);
      this._showToast('LEVEL RESTARTED', 'info');
    }

    _openLevelSelect() {
      this._renderLevelSelect();
      this._setState(STATES.LEVEL_SELECT);
    }

    _renderLevelSelect() {
      const grid = this.ui.levelSelectGrid;
      grid.innerHTML = '';

      LEVELS.forEach((lvl, idx) => {
        const isUnlocked = lvl.id <= this.progress.unlockedMaxLevel;
        const isCompleted = this.progress.completedLevels.includes(lvl.id);
        const zoneCount = lvl.kilns.reduce((acc, k) => acc + k.zones.length, 0);
        const coreCount = lvl.cores.length;
        const mins = Math.floor((lvl.timeLimitSec || 120) / 60);
        const secs = String((lvl.timeLimitSec || 120) % 60).padStart(2, '0');
        const diff = lvl.difficulty || 'Normal';

        const card = document.createElement('article');
        card.className = `level-card ${isUnlocked ? 'unlocked' : 'locked'} ${isCompleted ? 'completed' : ''}`;

        const top = document.createElement('div');
        top.className = 'level-card-top';

        const num = document.createElement('span');
        num.className = 'level-num';
        num.textContent = `LEVEL ${lvl.id}`;

        const diffBadge = document.createElement('span');
        diffBadge.className = `diff-badge diff-${diff.toLowerCase()}`;
        diffBadge.textContent = diff;

        top.appendChild(num);
        top.appendChild(diffBadge);

        const title = document.createElement('h3');
        title.className = 'level-card-title';
        title.textContent = lvl.name.replace(/^Level \d+:\s*/, '');

        const meta = document.createElement('p');
        meta.className = 'level-card-meta';
        meta.textContent = `${zoneCount} Zone${zoneCount > 1 ? 's' : ''} · ${coreCount} Core${coreCount > 1 ? 's' : ''} · ${mins}:${secs}`;

        const statusTag = document.createElement('span');
        statusTag.className = `level-status-tag ${
          isCompleted ? 'tag-completed' : isUnlocked ? 'tag-unlocked' : 'tag-locked'
        }`;
        statusTag.textContent = isCompleted
          ? '✓ COMPLETED'
          : isUnlocked
          ? '● UNLOCKED'
          : `🔒 COMPLETE LVL ${lvl.id - 1}`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `btn level-card-btn ${isUnlocked ? 'btn-primary' : 'btn-ghost'}`;
        btn.disabled = !isUnlocked;
        btn.textContent = isCompleted ? 'Replay' : isUnlocked ? 'Play' : 'Locked';
        if (isUnlocked) {
          btn.addEventListener('click', () => {
            this.sound.playClick();
            this.startLevel(idx);
          });
        }

        card.appendChild(top);
        card.appendChild(title);
        card.appendChild(meta);
        card.appendChild(statusTag);
        card.appendChild(btn);
        grid.appendChild(card);
      });
    }

    _loadLevel(index, resetIntegrity) {
      const prevIntegrity = this.player ? this.player.integrity : CONFIG.PLAYER.MAX_INTEGRITY;
      this.world = new GlacierWorld(index);
      const lvl = this.world.level;
      this.player = new Explorer(lvl.spawn.x, lvl.spawn.y);
      this.player.activeFilament = this.selectedColor;
      this.player.integrity = resetIntegrity ? CONFIG.PLAYER.MAX_INTEGRITY : Math.max(1, prevIntegrity);
      this.mistakesUsed = 0;
      this.timeRemainingSec = lvl.timeLimitSec || 120;
      this.cameraX = 0;
      this.particles = new ParticleSystem();
      this._lastRenderedIntegrity = -1;
      this._toastTimer = 0;
      this._introTimer = 0;
      this._finaleTimer = 0;
      this._finaleSparkTimer = 0;
      this.ui.actionToast.classList.add('hidden');
      this.ui.meltVignette.classList.add('hidden');
      this._triggerLevelIntro(lvl);
      this._syncFilamentAvailability();
      this._buildZoneMeters();
      this.input.left = false;
      this.input.right = false;
      this.input.pointerActive = false;
      this._syncHUD();
    }

    _triggerLevelIntro(lvl) {
      this._introTimer = 2.75;
      const diff = (lvl.difficulty || 'Normal').toUpperCase();
      this.ui.introBadge.textContent = `LEVEL ${lvl.id} · ${diff}`;
      this.ui.introTitle.textContent = lvl.name.replace(/^Level \d+:\s*/, '');
      this.ui.introSub.textContent = lvl.subtitle;
      this.ui.levelIntro.classList.remove('hidden', 'intro-animate');
      void this.ui.levelIntro.offsetWidth;
      this.ui.levelIntro.classList.add('intro-animate');
    }

    _toggleMute() {
      const muted = this.sound.toggleMute();
      this.ui.btnMute.textContent = muted ? '🔇' : '🔊';
      this.ui.btnTitleMute.textContent = muted ? '🔇 Audio: OFF' : '🔊 Audio: ON';
    }

    _handleExit() {
      this._setState(STATES.EXITED);
      try {
        window.close();
      } catch (_) {
        // Fallback handled by Exit screen
      }
    }

    _setState(nextState) {
      this.state = nextState;

      this.ui.titleScreen.classList.toggle('hidden', nextState !== STATES.TITLE);
      if (nextState === STATES.TITLE) {
        this.ui.btnPlay.textContent =
          this.progress.unlockedMaxLevel > 1
            ? `Continue (Level ${this.progress.unlockedMaxLevel})`
            : 'Play';
      }
      this.ui.levelSelectScreen.classList.toggle('hidden', nextState !== STATES.LEVEL_SELECT);
      this.ui.instructionsScreen.classList.toggle('hidden', nextState !== STATES.INSTRUCTIONS);
      this.ui.pauseScreen.classList.toggle('hidden', nextState !== STATES.PAUSED);
      this.ui.levelScreen.classList.toggle('hidden', nextState !== STATES.LEVEL_CLEAR);
      this.ui.endScreen.classList.toggle('hidden', nextState !== STATES.GAMEOVER && nextState !== STATES.VICTORY);
      this.ui.exitScreen.classList.toggle('hidden', nextState !== STATES.EXITED);

      const showHud = nextState === STATES.PLAYING || nextState === STATES.PAUSED;
      this.ui.hud.classList.toggle('hidden', !showHud);
      if (nextState !== STATES.PLAYING) {
        this.ui.meltVignette.classList.add('hidden');
        this.ui.levelIntro.classList.add('hidden');
        this.sound.setAmbience(nextState === STATES.FINALE_ANIM ? 0.3 : 0);
      }
      this._syncTutorialBanner();

      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      this.ui.touchControls.classList.toggle('hidden', !(showHud && isTouch));
    }

    _syncTutorialBanner() {
      const active = this.state === STATES.PLAYING && Boolean(this.world?.level?.isTutorial);
      this.ui.tutorialBanner.classList.toggle('hidden', !active);
      if (!active) return;

      const z1 = this.world.kilns[0]?.zones[0];
      const core1 = this.world.cores[0];
      let msg = '';

      if (z1 && !z1.matched) {
        if (z1.connectedColor !== null && z1.connectedColor !== z1.targetColor) {
          msg = 'Mismatch! Wrong filament heats Zone Z1. Press [1] (1·RED) and click Z1 or press [E] to regulate.';
        } else if (this.selectedColor !== z1.targetColor) {
          msg = 'Step 1: Select the RED filament (Press [1] or click 1·RED above) to match Zone Z1\'s Red target ring.';
        } else {
          msg = 'Step 2: Walk to the Kiln and press [E] (or click Zone Z1 / Pyrometer Assembly) to connect RED.';
        }
      } else if (core1 && !core1.collected) {
        msg = 'Step 3: Kiln regulated (-12°C SAFE)! Cross the Ice Bridge, collect the Fragile Core, and reach the Beacon.';
      } else {
        msg = 'Core secured! Walk to the glowing Outpost Beacon on the right to complete Level 1.';
      }

      this.ui.tutorialText.textContent = msg;
    }

    _stopLoop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _startLoop() {
      this._stopLoop();
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;

        // Freeze simulation & hazard animation time when paused
        if (this.state !== STATES.PAUSED) {
          this.timeSec += dt;
        }

        this._update(dt);
        this._render();

        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _update(dt) {
      if (!this.world || !this.player) return;

      if (this.state === STATES.PAUSED) return;

      if (this._toastTimer > 0) {
        this._toastTimer -= dt;
        if (this._toastTimer <= 0) {
          this.ui.actionToast.classList.add('hidden');
        }
      }

      if (this._introTimer > 0 && this.state === STATES.PLAYING) {
        this._introTimer -= dt;
        if (this._introTimer <= 0) {
          this.ui.levelIntro.classList.add('hidden');
        }
      }

      if (this.state === STATES.TITLE || this.state === STATES.INSTRUCTIONS || this.state === STATES.LEVEL_SELECT) {
        this.cameraX = (this.timeSec * 28) % Math.max(1, this.world.worldEndX - CONFIG.VIRTUAL_WIDTH);
        this.world.update(dt, -999, -999, false);
        return;
      }

      if (this.state === STATES.FINALE_ANIM) {
        this._finaleTimer += dt;
        this._finaleSparkTimer += dt;
        this.world.update(dt, -999, -999, false);
        this.particles.update(dt);

        // Emit celebratory 4-color crystal bursts from the Summit Beacon
        if (this._finaleSparkTimer > 0.16) {
          this._finaleSparkTimer = 0;
          const colors = ['#ff5a6e', '#4cc9ff', '#4ce89f', '#ffd447'];
          const col = colors[Math.floor(Math.random() * colors.length)];
          this.particles.spawnIceShards(this.world.beacon.x, this.world.beacon.y - 114, 14, col);
        }

        if (this._finaleTimer >= 3.4) {
          this._showEndScreen(true);
        }
        return;
      }

      if (this.state !== STATES.PLAYING) return;

      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
      if (this.timeRemainingSec <= 0) {
        this.sound.playDamage();
        this._showEndScreen(
          false,
          `Time ran out in ${this.world.level.name}! Regulate every Kiln Zone and protect all cores before the timer hits 00:00.`,
          'Time Expired!'
        );
        return;
      }

      if (this.input.pointerActive) {
        this.input.pointerWorldX = this.input.pointerScreenX + this.cameraX;
        this.input.pointerWorldY = this.input.pointerScreenY;
      }

      this.world.update(
        dt,
        this.player.x + this.player.w * 0.5,
        this.player.y + this.player.h * 0.5,
        true
      );
      this.player.update(dt, this.input, this.world, this.sound, this.particles);
      this.particles.update(dt);

      // Update snowstorm ambience & overheat warning alarm
      const stormLevel = this.world.windActive
        ? 0.88
        : this.world.fogEnabled
        ? 0.35 + this.world.fogIntensity * 0.45
        : this.world.level.windStrength > 0
        ? 0.4
        : 0.22;
      this.sound.setAmbience(stormLevel);

      const anyCritical = this.world.kilns.some((k) => k.tempState === 'critical');
      const anyMelting = this.world.cores.some((c) => !c.collected && c.melting);
      if (anyCritical || anyMelting) {
        this.sound.playOverheatAlarm(performance.now());
      }
      this.ui.meltVignette.classList.toggle('hidden', !anyMelting);

      const maxCam = Math.max(0, this.world.worldEndX - CONFIG.VIRTUAL_WIDTH);
      const targetCamX = Math.max(
        0,
        Math.min(maxCam, this.player.x - CONFIG.VIRTUAL_WIDTH * 0.34)
      );
      this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 7.5);

      this._checkCores();
      this._checkHazards();
      this._checkGoal();
      this._syncHUD();
    }

    _checkCores() {
      const px = this.player.x + this.player.w * 0.5;
      const py = this.player.y + this.player.h * 0.5;

      for (const c of this.world.cores) {
        if (c.collected) continue;
        if (c.melted) {
          this.sound.playDamage();
          this._showEndScreen(
            false,
            `Core melted above ${CONFIG.KILN.CORE_MELT_THRESHOLD_C}°C! Match filament colors to keep Kilns below ${CONFIG.KILN.MAX_SAFE_TEMP_C}°C.`,
            'Fragile Core Melted!'
          );
          return;
        }
        if (Math.hypot(c.x - px, c.y - py) < 38) {
          c.collected = true;
          this.totalCoresCollected += 1;
          this.score += 150;
          this.world.beacon.unlocked =
            this.world.areAllCoresCollected() && this.world.areAllKilnsRegulated();
          this.sound.playPickup(false);
          this.particles.spawnIceShards(c.x, c.y, 14, '#8ef9ff');
          const count = this.world.cores.filter((item) => item.collected).length;
          const msg =
            count === this.world.cores.length && this.world.areAllKilnsRegulated()
              ? 'ALL CORES PROTECTED & HARVESTED — BEACON ACTIVE!'
              : `FRAGILE CORE SECURED (${count}/${this.world.cores.length})`;
          this._showToast(msg, 'matched');
        }
      }
    }

    _checkHazards() {
      if (this.player.y > CONFIG.CREVASSE_DEATH_Y) {
        this._damagePlayer(true, 'FELL INTO CREVASSE');
        return;
      }

      const hitHazard = this.player.checkSpikeCollision(this.world);
      if (hitHazard) {
        this.player.vy = -340;
        this.player.vx = -this.player.facing * 170;
        this.particles.spawnIceShards(hitHazard.x + hitHazard.w * 0.5, hitHazard.top + 8, 10, '#9be8ff');
        const label =
          hitHazard.kind === 'snowball'
            ? 'SNOWBALL IMPACT'
            : hitHazard.kind === 'movingIce'
            ? 'MOVING ICE IMPACT'
            : 'FROST SPIKE HIT';
        this._damagePlayer(false, label);
      }
    }

    _damagePlayer(respawnToLedge, reason) {
      this.player.integrity -= 1;
      this.sound.playDamage();
      this._showToast(reason, 'invalid');

      if (this.player.integrity <= 0) {
        this._showEndScreen(
          false,
          `Critical hazard (${reason.toLowerCase()}) depleted your suit integrity.`,
          'Critical Hazard Triggered!'
        );
        return;
      }

      this.player.invulnTimer = CONFIG.PLAYER.INVULN_DURATION;
      if (respawnToLedge) {
        this.player.x = this.player.lastSafeX;
        this.player.y = this.player.lastSafeY - 8;
        this.player.vx = 0;
        this.player.vy = 0;
      }
    }

    _checkGoal() {
      const b = this.world.beacon;
      b.unlocked = this.world.areAllCoresCollected() && this.world.areAllKilnsRegulated();
      const px = this.player.x + this.player.w * 0.5;
      if (Math.abs(px - b.x) >= 46 || Math.abs(this.player.y + this.player.h - b.y) >= 90) {
        return;
      }

      if (!b.unlocked || this.timeRemainingSec <= 0 || !this.world.areAllCoresSafe()) {
        if (this._toastTimer <= 0) {
          const msg = !this.world.areAllKilnsRegulated()
            ? 'REGULATE ALL KILN ZONES FIRST'
            : 'COLLECT ALL FRAGILE CORES FIRST';
          this._showToast(msg, 'invalid');
        }
        return;
      }

      const timeBonus = Math.round(this.timeRemainingSec) * 5;
      this.score += 300 + this.levelIndex * 100 + timeBonus;
      this._markLevelCompleted(this.world.level.id);
      this.sound.playSectorClear();

      if (this.levelIndex < LEVELS.length - 1) {
        const nextLvl = LEVELS[this.levelIndex + 1];
        this.ui.levelClearTitle.textContent = `${this.world.level.name} Cleared`;
        this.ui.levelClearStats.textContent =
          `All Kiln Zones regulated and Fragile Cores safe (+${timeBonus} time bonus). Score: ${this.score}`;
        this.ui.btnNextLevel.textContent = `Continue to Level ${nextLvl.id}`;
        this._setState(STATES.LEVEL_CLEAR);
      } else {
        this._startFinaleAnimation();
      }
    }

    _startFinaleAnimation() {
      this._finaleTimer = 0;
      this._finaleSparkTimer = 0;
      this.sound.playVictoryFanfare();
      this._setState(STATES.FINALE_ANIM);
    }

    _showEndScreen(victory, customReason = null, customTitle = null) {
      this.ui.endPanel.className = `frost-panel compact-panel ${
        victory ? 'end-panel-victory' : 'end-panel-gameover'
      }`;
      this.ui.endEmblem.textContent = victory ? '★' : '⚠';
      this.ui.endEmblem.className = `end-emblem ${victory ? 'emblem-victory' : 'emblem-gameover'}`;
      this.ui.endBadge.textContent = victory ? 'ALL 5 LEVELS COMPLETE' : 'GAME OVER';
      this.ui.endBadge.className = `ice-badge ${victory ? 'badge-victory' : 'badge-gameover'}`;

      this.ui.endTitle.textContent = victory ? 'Summit Array Stabilized!' : (customTitle || 'Critical Hazard Triggered');
      this.ui.endSummary.textContent = victory
        ? 'All five Kiln Zones were regulated in sequence and every Fragile Glowing Core remained safe.'
        : customReason || 'Recalibrate the Kiln Zones and try again.';
      this.ui.endScore.textContent = String(this.score);
      this.ui.endCores.textContent = String(this.totalCoresCollected);
      this.ui.endLevels.textContent = `${
        victory ? LEVELS.length : this.progress.completedLevels.length
      } / ${LEVELS.length}`;

      this.ui.btnRetryLevel.classList.toggle('hidden', victory);
      this.ui.btnPlayAgain.classList.toggle('hidden', !victory);
      this._setState(victory ? STATES.VICTORY : STATES.GAMEOVER);
    }

    _buildZoneMeters() {
      this.ui.hudZoneMeters.innerHTML = '';
      this._zoneMeterNodes = [];
      for (const z of this.world.getAllZones()) {
        const meta = CONFIG.PYROMETER.FILAMENTS[z.targetColor];
        const meter = document.createElement('div');
        meter.className = 'zone-meter state-safe';
        meter.title = `${z.label} Target: ${meta.label} (Max Safe: ${CONFIG.KILN.MAX_SAFE_TEMP_C}°C)`;

        const dot = document.createElement('span');
        dot.className = 'zone-dot';
        dot.style.background = meta.color;

        const idSpan = document.createElement('span');
        idSpan.className = 'zone-id';
        idSpan.textContent = z.label;

        const targetSpan = document.createElement('span');
        targetSpan.className = 'zone-target-label';
        targetSpan.style.color = meta.color;
        targetSpan.textContent = meta.label;

        const track = document.createElement('div');
        track.className = 'zone-bar-track';

        const fill = document.createElement('div');
        fill.className = 'zone-bar-fill';

        const limit = document.createElement('div');
        limit.className = 'zone-bar-limit';
        track.appendChild(fill);
        track.appendChild(limit);

        const val = document.createElement('span');
        val.className = 'zone-temp-val';
        val.textContent = `${Math.round(z.tempC)}°C`;

        const matchIcon = document.createElement('span');
        matchIcon.className = 'zone-match-icon is-standby';
        matchIcon.textContent = '•';

        meter.appendChild(dot);
        meter.appendChild(idSpan);
        meter.appendChild(targetSpan);
        meter.appendChild(track);
        meter.appendChild(val);
        meter.appendChild(matchIcon);
        this.ui.hudZoneMeters.appendChild(meter);

        this._zoneMeterNodes.push({ zone: z, meter, fill, val, matchIcon });
      }
    }

    _syncHUD() {
      const diff = this.world.level.difficulty || 'Normal';
      this.ui.hudLevel.textContent = this.world.level.name;
      this.ui.hudDifficulty.textContent = diff;
      this.ui.hudDifficulty.className = `diff-badge diff-${diff.toLowerCase()}`;
      this.ui.hudScore.textContent = String(this.score);

      const collectedInLevel = this.world.cores.filter((c) => c.collected).length;
      this.ui.hudCores.textContent = `${collectedInLevel}/${this.world.cores.length}`;

      // Core health / safety status across uncollected Fragile Cores
      const activeCores = this.world.cores.filter((c) => !c.collected);
      if (activeCores.length === 0) {
        this.ui.hudCoreStatus.textContent = 'ALL SECURED';
        this.ui.hudCoreStatus.className = 'temp-badge state-safe';
      } else {
        const anyMelting = activeCores.some((c) => c.melting);
        const minIntegrity = Math.round(Math.min(...activeCores.map((c) => c.integrity)));
        if (anyMelting) {
          this.ui.hudCoreStatus.textContent = `MELTING ${minIntegrity}%`;
          this.ui.hudCoreStatus.className = 'temp-badge state-critical';
        } else if (minIntegrity < 99) {
          this.ui.hudCoreStatus.textContent = `COOLING ${minIntegrity}%`;
          this.ui.hudCoreStatus.className = 'temp-badge state-warning';
        } else {
          this.ui.hudCoreStatus.textContent = 'SAFE 100%';
          this.ui.hudCoreStatus.className = 'temp-badge state-safe';
        }
      }

      // Correct filament matches count
      const allZones = this.world.getAllZones();
      const matchedCount = allZones.filter((z) => z.matched).length;
      this.ui.hudMatches.textContent = `${matchedCount}/${allZones.length}`;

      // Peak kiln temperature & Safe/Warning/Critical state
      const peakTemp = this.world.getPeakKilnTemp();
      const peakState = this.world.classifyTempState(peakTemp);
      this.ui.hudPeakTemp.textContent = `${Math.round(peakTemp)}°C`;
      this.ui.hudTempState.textContent =
        peakState === 'critical' ? 'CRITICAL' : peakState === 'warning' ? 'WARNING' : 'SAFE';
      this.ui.hudTempState.className = `temp-badge state-${peakState}`;

      const limit = this.world.level.maxMistakes;
      if (limit) {
        const left = Math.max(0, limit - this.mistakesUsed);
        this.ui.hudAttemptsWrap.classList.remove('hidden');
        this.ui.hudAttemptsWrap.classList.toggle('low', left <= 1);
        this.ui.hudAttempts.textContent = `${left}/${limit}`;
      } else {
        this.ui.hudAttemptsWrap.classList.add('hidden');
      }

      // Update per-zone temperature meters & target match indicators on HUD
      const rangeSpan = CONFIG.KILN.MAX_TEMP_C - CONFIG.KILN.MIN_TEMP_C;
      for (const item of this._zoneMeterNodes) {
        const z = item.zone;
        const pct = Math.max(0, Math.min(100, ((z.tempC - CONFIG.KILN.MIN_TEMP_C) / rangeSpan) * 100));
        item.fill.style.width = `${pct}%`;
        item.fill.style.backgroundColor =
          z.tempState === 'critical' ? '#ff5a6e' : z.tempState === 'warning' ? '#ffd447' : '#4ce89f';
        item.val.textContent = `${Math.round(z.tempC)}°C`;
        item.meter.className = `zone-meter state-${z.tempState}`;

        const lockInfo = this.world.isZoneLocked(z);
        if (lockInfo.locked) {
          item.matchIcon.textContent = '🔒';
          item.matchIcon.className = 'zone-match-icon is-standby';
        } else if (z.matched) {
          item.matchIcon.textContent = '✓';
          item.matchIcon.className = 'zone-match-icon is-matched';
        } else if (z.connectedColor) {
          item.matchIcon.textContent = '✕';
          item.matchIcon.className = 'zone-match-icon is-mismatch';
        } else {
          item.matchIcon.textContent = '•';
          item.matchIcon.className = 'zone-match-icon is-standby';
        }
      }

      if (this._lastRenderedIntegrity !== this.player.integrity) {
        this._lastRenderedIntegrity = this.player.integrity;
        this.ui.hudIntegrity.innerHTML = '';
        for (let i = 0; i < CONFIG.PLAYER.MAX_INTEGRITY; i++) {
          const pip = document.createElement('span');
          pip.className = i < this.player.integrity ? 'pip' : 'pip lost';
          this.ui.hudIntegrity.appendChild(pip);
        }
      }

      const r = this.player.pyrometerReading;
      this.ui.pyroTemp.textContent = `${Math.round(r.tempC)}°C`;
      this.ui.pyroLabel.textContent = r.label;
      this.ui.pyroPill.className = `pyrometer-pill status-${r.status}`;

      const secs = Math.ceil(this.timeRemainingSec);
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      this.ui.hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
      this.ui.hudTimer.className =
        secs <= 12 ? 'hud-mono timer-crit' : secs <= 25 ? 'hud-mono timer-warn' : 'hud-mono';

      this.ui.fogAlert.classList.toggle('hidden', !this.world.fogEnabled);
      if (this.world.fogEnabled) {
        this.ui.fogAlert.textContent =
          this.world.fogMode === 'periodic' && this.world.fogIntensity > 0.62
            ? 'BLIZZARD WHITEOUT — TARGETS HIDDEN'
            : this.world.fogMode === 'periodic'
            ? 'DRIFTING FOG — PERIODIC SWELLS'
            : 'DRIFTING FOG — TARGETS FADING';
      }
      this.ui.windAlert.classList.toggle('hidden', !this.world.windActive);
      this._syncTutorialBanner();
    }

    _render() {
      const ctx = this.ctx;
      const scaleX = this.canvas.width / CONFIG.VIRTUAL_WIDTH;
      const scaleY = this.canvas.height / CONFIG.VIRTUAL_HEIGHT;

      ctx.save();
      ctx.scale(scaleX, scaleY);

      this.world.renderBackdrop(ctx, this.cameraX, this.timeSec);

      ctx.save();
      ctx.translate(-this.cameraX, 0);
      this.world.renderWorld(ctx, this.cameraX, this.timeSec);

      if (this.state !== STATES.TITLE && this.state !== STATES.INSTRUCTIONS && this.state !== STATES.LEVEL_SELECT && this.state !== STATES.EXITED) {
        this.player.render(ctx, this.timeSec);
      }
      this.particles.render(ctx);
      ctx.restore();

      const r = this.player?.pyrometerReading;
      const beamX = this.state === STATES.PLAYING && r ? r.hitX : null;
      const beamY = this.state === STATES.PLAYING && r ? r.hitY : null;
      this.world.renderSnowOverlay(ctx, this.cameraX, beamX, beamY);

      if (this.state === STATES.FINALE_ANIM) {
        this._renderFinaleOverlay(ctx);
      }
      ctx.restore();
    }

    _renderFinaleOverlay(ctx) {
      const t = this._finaleTimer;
      const progress = Math.min(1, t / 3.4);
      const bx = this.world.beacon.x - this.cameraX;
      const by = this.world.beacon.y - 114;

      ctx.save();

      // Four-color filament beams ascending into an Aurora Prism Crown
      const colors = ['#ff5a6e', '#4cc9ff', '#4ce89f', '#ffd447'];
      colors.forEach((col, i) => {
        const angle = -Math.PI * 0.5 + (i - 1.5) * 0.22 * Math.sin(t * 2.2 + i);
        const len = 340 * Math.min(1, t * 1.4);
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 5;
        ctx.shadowColor = col;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(angle) * len, by + Math.sin(angle) * len);
        ctx.stroke();
      });

      // Expanding cryo-aurora shockwave rings
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const ringT = (t * 0.7 + rIdx * 0.33) % 1;
        ctx.globalAlpha = (1 - ringT) * 0.65;
        ctx.strokeStyle = rIdx % 2 === 0 ? '#72f7ff' : '#4ce89f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, 24 + ringT * 260, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Celebratory Banner
      const textAlpha = Math.min(1, t * 1.3);
      ctx.globalAlpha = textAlpha;
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(5, 19, 34, 0.84)';
      ctx.strokeStyle = '#6ef3ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(CONFIG.VIRTUAL_WIDTH * 0.5 - 300, 120, 600, 74, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ULTIMATE PYROMETER SYNCHRONIZED!', CONFIG.VIRTUAL_WIDTH * 0.5, 152);

      ctx.fillStyle = '#7effc6';
      ctx.font = '700 13px "Segoe UI", sans-serif';
      ctx.fillText(
        `ALL 5 KILN ZONES REGULATED · ALL CORES INTACT (${Math.round(progress * 100)}%)`,
        CONFIG.VIRTUAL_WIDTH * 0.5,
        176
      );

      ctx.restore();
    }
  }

  /**
   * Explicit Game Initialization System
   */
  const GameBootstrap = {
    instance: null,
    init() {
      if (this.instance) return this.instance;
      this.instance = new CrevasseBridgeGame();
      this.instance.init();
      return this.instance;
    }
  };

  global.CBP = global.CBP || {};
  global.CBP.GameBootstrap = GameBootstrap;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => GameBootstrap.init());
  } else {
    GameBootstrap.init();
  }
})(window);
