/**
 * Crevasse Bridge Pyrometer - Main Initialization System, State Machine,
 * Player Interaction Controller, and 5-Level Puzzle Game Loop.
 */
(function (global) {
  'use strict';

  const { CONFIG, LEVELS, SoundEngine, GlacierWorld, Explorer, ParticleSystem } = global.CBP;

  const STATES = {
    TITLE: 'TITLE',
    INSTRUCTIONS: 'INSTRUCTIONS',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_CLEAR: 'LEVEL_CLEAR',
    GAMEOVER: 'GAMEOVER',
    VICTORY: 'VICTORY',
    EXITED: 'EXITED'
  };

  class CrevasseBridgeGame {
    constructor() {
      this.stageEl = document.getElementById('game-stage');
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');

      this.ui = {
        hud: document.getElementById('hud'),
        hudLevel: document.getElementById('hud-level'),
        hudIntegrity: document.getElementById('hud-integrity'),
        hudCores: document.getElementById('hud-cores'),
        hudCryoCount: document.getElementById('hud-cryo-count'),
        hudWarmCount: document.getElementById('hud-warm-count'),
        pyroPill: document.getElementById('pyrometer-pill'),
        pyroTemp: document.getElementById('pyro-temp'),
        pyroLabel: document.getElementById('pyro-label'),
        actionToast: document.getElementById('action-toast'),
        windAlert: document.getElementById('wind-alert'),
        hudScore: document.getElementById('hud-score'),
        touchControls: document.getElementById('touch-controls'),

        btnModeCryo: document.getElementById('btn-mode-cryo'),
        btnModeWarm: document.getElementById('btn-mode-warm'),
        btnModeProbe: document.getElementById('btn-mode-probe'),
        btnResetLevel: document.getElementById('btn-reset-level'),
        btnMute: document.getElementById('btn-mute'),
        btnPause: document.getElementById('btn-pause'),

        titleScreen: document.getElementById('title-screen'),
        instructionsScreen: document.getElementById('instructions-screen'),
        pauseScreen: document.getElementById('pause-screen'),
        levelScreen: document.getElementById('level-screen'),
        endScreen: document.getElementById('end-screen'),
        exitScreen: document.getElementById('exit-screen'),

        levelClearTitle: document.getElementById('level-clear-title'),
        levelClearStats: document.getElementById('level-clear-stats'),

        endBadge: document.getElementById('end-badge'),
        endTitle: document.getElementById('end-title'),
        endSummary: document.getElementById('end-summary'),
        endScore: document.getElementById('end-score'),
        endCores: document.getElementById('end-cores'),
        endLevels: document.getElementById('end-levels'),

        btnPlay: document.getElementById('btn-play'),
        btnInstructions: document.getElementById('btn-instructions'),
        btnExit: document.getElementById('btn-exit'),
        btnBackTitle: document.getElementById('btn-back-title'),
        btnInstructionsPlay: document.getElementById('btn-instructions-play'),
        btnResume: document.getElementById('btn-resume'),
        btnPauseReset: document.getElementById('btn-pause-reset'),
        btnPauseTitle: document.getElementById('btn-pause-title'),
        btnNextLevel: document.getElementById('btn-next-level'),
        btnPlayAgain: document.getElementById('btn-play-again'),
        btnEndTitle: document.getElementById('btn-end-title'),
        btnRelaunch: document.getElementById('btn-relaunch'),

        touchLeft: document.getElementById('touch-left'),
        touchRight: document.getElementById('touch-right'),
        touchJump: document.getElementById('touch-jump'),
        touchPulse: document.getElementById('touch-pulse'),
        touchInteract: document.getElementById('touch-interact')
      };

      this.sound = new SoundEngine();
      this.particles = new ParticleSystem();

      this.state = STATES.TITLE;
      this.levelIndex = 0;
      this.score = 0;
      this.totalCoresCollected = 0;
      this.pulseMode = 'cryo'; // 'cryo' | 'warm' | 'probe'
      this.cameraX = 0;
      this.timeSec = 0;
      this.lastFrameTime = 0;
      this.rafId = null;
      this.dpr = 1;
      this._lastRenderedIntegrity = -1;
      this._toastTimer = 0;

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
    }

    init() {
      this._setupResponsiveCanvas();
      this._bindUIEvents();
      this._bindInputEvents();
      this._loadPreviewWorld();
      this._setState(STATES.TITLE);
      this._startLoop();
    }

    _setupResponsiveCanvas() {
      const resizeCanvas = () => {
        const rect = this.stageEl.getBoundingClientRect();
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.canvas.width = Math.max(1, Math.round(rect.width * this.dpr));
        this.canvas.height = Math.max(1, Math.round(rect.height * this.dpr));
      };

      resizeCanvas();
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(resizeCanvas);
        observer.observe(this.stageEl);
      }
      window.addEventListener('resize', resizeCanvas);
    }

    _bindUIEvents() {
      this.ui.btnPlay.addEventListener('click', () => {
        this.sound.playClick();
        this.startNewExpedition();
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

      // Interactive Filament Color Selectors
      this.ui.btnModeCryo.addEventListener('click', () => this._selectFilament('cryo'));
      this.ui.btnModeWarm.addEventListener('click', () => this._selectFilament('warm'));
      this.ui.btnModeProbe.addEventListener('click', () => this._selectFilament('probe'));

      this.ui.btnResetLevel.addEventListener('click', () => {
        if (this.state === STATES.PLAYING) {
          this.sound.playClick();
          this._loadLevel(this.levelIndex, false);
          this._showToast('LEVEL RESET', 'info');
        }
      });

      this.ui.btnMute.addEventListener('click', () => {
        const muted = this.sound.toggleMute();
        this.ui.btnMute.textContent = muted ? '🔇' : '🔊';
      });

      this.ui.btnPause.addEventListener('click', () => {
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
        this._loadLevel(this.levelIndex, false);
        this._setState(STATES.PLAYING);
      });

      this.ui.btnPauseTitle.addEventListener('click', () => {
        this.sound.playClick();
        this._loadPreviewWorld();
        this._setState(STATES.TITLE);
      });

      this.ui.btnNextLevel.addEventListener('click', () => {
        this.sound.playClick();
        this.levelIndex += 1;
        this._loadLevel(this.levelIndex, false);
        this._setState(STATES.PLAYING);
      });

      this.ui.btnPlayAgain.addEventListener('click', () => {
        this.sound.playClick();
        this.startNewExpedition();
      });

      this.ui.btnEndTitle.addEventListener('click', () => {
        this.sound.playClick();
        this._loadPreviewWorld();
        this._setState(STATES.TITLE);
      });

      this.ui.btnRelaunch.addEventListener('click', () => {
        this.sound.playClick();
        this._loadPreviewWorld();
        this._setState(STATES.TITLE);
      });
    }

    _bindInputEvents() {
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
          if (e.code === 'Digit1') this._selectFilament('cryo');
          if (e.code === 'Digit2') this._selectFilament('warm');
          if (e.code === 'Digit3') this._selectFilament('probe');
          if (e.code === 'KeyQ') {
            const order = ['cryo', 'warm', 'probe'];
            const next = order[(order.indexOf(this.pulseMode) + 1) % order.length];
            this._selectFilament(next);
          }
          if (e.code === 'KeyE') this._interactWithKiln();
          if (e.code === 'KeyC') this._firePulse('cryo');
          if (e.code === 'KeyV') this._firePulse('warm');
          if (e.code === 'KeyF') this._firePulse(this.pulseMode);
          if (e.code === 'KeyR') {
            this.sound.playClick();
            this._loadLevel(this.levelIndex, false);
            this._showToast('LEVEL RESET', 'info');
          }
        }

        if (e.code === 'Escape' || e.code === 'KeyP') {
          if (this.state === STATES.PLAYING) this._setState(STATES.PAUSED);
          else if (this.state === STATES.PAUSED) this._setState(STATES.PLAYING);
          else if (this.state === STATES.INSTRUCTIONS) this._setState(STATES.TITLE);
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

      this.ui.touchPulse.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (this.state === STATES.PLAYING) this._firePulse(this.pulseMode);
      }, { passive: false });

      this.ui.touchInteract.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (this.state === STATES.PLAYING) this._interactWithKiln();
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
      const mode = button === 2 ? 'warm' : this.pulseMode;
      const hit = this.world.getInteractiveAt(this.input.pointerWorldX, this.input.pointerWorldY);

      if (hit && hit.type === 'kiln') {
        if (hit.ref.nearPlayer) {
          this._interactWithKiln(hit.ref);
        } else {
          this.sound.playInvalid();
          this.world.spawnFloatingText(hit.ref.x, hit.ref.y - 68, 'MOVE CLOSER TO KILN', '#ff9b9b');
          this._showToast('MOVE CLOSER TO KILN STATION', 'invalid');
        }
        return;
      }

      if (hit && hit.type === 'beacon') {
        if (!hit.ref.unlocked) {
          const collected = this.world.cores.filter((c) => c.collected).length;
          this.sound.playInvalid();
          this._showToast(`COLLECT ALL CORES FIRST (${collected}/${this.world.cores.length})`, 'invalid');
        } else {
          this._showToast('WALK TO THE BEACON TO ADVANCE', 'info');
        }
        return;
      }

      if (hit && hit.type === 'bridge') {
        this._firePulse(mode, hit.ref);
        return;
      }

      // Clicking elsewhere uses pyrometer's currently aimed bridge target (or reports invalid cleanly)
      this._firePulse(mode, null);
    }

    _selectFilament(mode) {
      this.pulseMode = mode;
      if (this.player) this.player.activeFilament = mode;

      const btns = {
        cryo: this.ui.btnModeCryo,
        warm: this.ui.btnModeWarm,
        probe: this.ui.btnModeProbe
      };

      Object.entries(btns).forEach(([key, btn]) => {
        btn.classList.toggle('active', key === mode);
        btn.classList.remove('selected-pop');
        if (key === mode) {
          void btn.offsetWidth; // trigger CSS pop animation cleanly
          btn.classList.add('selected-pop');
        }
      });

      if (this.state === STATES.PLAYING) {
        const meta = CONFIG.PYROMETER.FILAMENTS[mode];
        this.sound.playSelect();
        this._showToast(
          `${meta.name.toUpperCase()} FILAMENT · ${meta.action}`,
          mode === 'warm' ? 'warm' : 'info'
        );
      }
    }

    _showToast(message, variant = 'info') {
      this._toastTimer = 2.0;
      this.ui.actionToast.textContent = message;
      this.ui.actionToast.className = 'action-toast';
      if (variant === 'invalid') this.ui.actionToast.classList.add('toast-invalid');
      else if (variant === 'warm') this.ui.actionToast.classList.add('toast-warm');
    }

    _loadPreviewWorld() {
      this.levelIndex = 0;
      this.world = new GlacierWorld(0);
      const sp = this.world.level.spawn;
      this.player = new Explorer(sp.x, sp.y, 3, 1);
      this.cameraX = 0;
      this.particles = new ParticleSystem();
    }

    startNewExpedition() {
      this.sound.unlock();
      this.levelIndex = 0;
      this.score = 0;
      this.totalCoresCollected = 0;
      this._loadLevel(0, true);
      this._selectFilament('cryo');
      this._setState(STATES.PLAYING);
    }

    _loadLevel(index, resetIntegrity) {
      const prevIntegrity = this.player ? this.player.integrity : CONFIG.PLAYER.MAX_INTEGRITY;
      this.world = new GlacierWorld(index);
      const lvl = this.world.level;
      this.player = new Explorer(
        lvl.spawn.x,
        lvl.spawn.y,
        lvl.startCryoCharges,
        lvl.startWarmCharges
      );
      this.player.activeFilament = this.pulseMode;
      this.player.integrity = resetIntegrity ? CONFIG.PLAYER.MAX_INTEGRITY : Math.max(1, prevIntegrity);
      this.cameraX = 0;
      this.particles = new ParticleSystem();
      this._lastRenderedIntegrity = -1;
      this.input.left = false;
      this.input.right = false;
      this._syncHUD();
    }

    _firePulse(mode, explicitTarget = null) {
      if (!this.player || !this.world) return;
      const result = this.player.applyThermalPulse(mode, this.world, this.sound, this.particles, explicitTarget);
      if (!result.ok) {
        this._showToast(result.message, 'invalid');
        return;
      }

      if (!result.isProbe) {
        this.score += 15;
        this._showToast(result.message, mode === 'warm' ? 'warm' : 'info');
      } else {
        this._showToast(result.message, 'info');
      }
      this._syncHUD();
    }

    _interactWithKiln(specificKiln = null) {
      if (!this.world || !this.player) return;
      const nearby = specificKiln || this.world.kilns.find((k) => k.nearPlayer);
      if (!nearby) {
        this.sound.playInvalid();
        this._showToast('NO KILN STATION NEARBY', 'invalid');
        return;
      }

      this.world.toggleKiln(nearby);
      this.player.warmCharges = Math.max(this.player.warmCharges, this.world.level.startWarmCharges);
      this.sound.playCryoPulse();
      this.particles.spawnIceShards(nearby.x, nearby.y - 36, 12, '#ffba66');

      const msg =
        nearby.links.length > 0
          ? `KILN ${nearby.active ? 'ENGAGED' : 'STANDBY'} — CONDUITS UPDATED`
          : 'WARM CHARGES RECHARGED AT KILN';
      this.world.spawnFloatingText(nearby.x, nearby.y - 72, msg, '#ffba66');
      this._showToast(msg, 'warm');
      this._syncHUD();
    }

    _handleExit() {
      this._setState(STATES.EXITED);
      try {
        window.close();
      } catch (_) {
        // Browser tabs not opened via script remain open with Exit screen
      }
    }

    _setState(nextState) {
      this.state = nextState;

      this.ui.titleScreen.classList.toggle('hidden', nextState !== STATES.TITLE);
      this.ui.instructionsScreen.classList.toggle('hidden', nextState !== STATES.INSTRUCTIONS);
      this.ui.pauseScreen.classList.toggle('hidden', nextState !== STATES.PAUSED);
      this.ui.levelScreen.classList.toggle('hidden', nextState !== STATES.LEVEL_CLEAR);
      this.ui.endScreen.classList.toggle('hidden', nextState !== STATES.GAMEOVER && nextState !== STATES.VICTORY);
      this.ui.exitScreen.classList.toggle('hidden', nextState !== STATES.EXITED);

      const showHud = nextState === STATES.PLAYING || nextState === STATES.PAUSED;
      this.ui.hud.classList.toggle('hidden', !showHud);

      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      this.ui.touchControls.classList.toggle('hidden', !(showHud && isTouch));
    }

    _startLoop() {
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;
        this.timeSec += dt;

        this._update(dt);
        this._render();

        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _update(dt) {
      if (!this.world || !this.player) return;

      if (this._toastTimer > 0) {
        this._toastTimer -= dt;
        if (this._toastTimer <= 0) {
          this.ui.actionToast.classList.add('hidden');
        }
      }

      if (this.state === STATES.TITLE || this.state === STATES.INSTRUCTIONS) {
        this.cameraX = (this.timeSec * 28) % Math.max(1, this.world.worldEndX - CONFIG.VIRTUAL_WIDTH);
        this.world.update(dt, -999, -999);
        return;
      }

      if (this.state !== STATES.PLAYING) return;

      if (this.input.pointerActive) {
        this.input.pointerWorldX = this.input.pointerScreenX + this.cameraX;
        this.input.pointerWorldY = this.input.pointerScreenY;
      }

      this.world.update(
        dt,
        this.player.x + this.player.w * 0.5,
        this.player.y + this.player.h * 0.5
      );
      this.player.update(dt, this.input, this.world, this.sound, this.particles);
      this.particles.update(dt);

      const maxCam = Math.max(0, this.world.worldEndX - CONFIG.VIRTUAL_WIDTH);
      const targetCamX = Math.max(
        0,
        Math.min(maxCam, this.player.x - CONFIG.VIRTUAL_WIDTH * 0.34)
      );
      this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 7.5);

      this._checkCoresAndPickups();
      this._checkHazards();
      this._checkGoal();
      this._syncHUD();
    }

    _checkCoresAndPickups() {
      const px = this.player.x + this.player.w * 0.5;
      const py = this.player.y + this.player.h * 0.5;

      for (const c of this.world.cores) {
        if (c.collected) continue;
        if (Math.hypot(c.x - px, c.y - py) < 38) {
          c.collected = true;
          this.totalCoresCollected += 1;
          this.score += 150;
          this.sound.playPickup(false);
          this.particles.spawnIceShards(c.x, c.y, 14, '#8ef9ff');
          const count = this.world.cores.filter((item) => item.collected).length;
          const msg =
            count === this.world.cores.length
              ? 'ALL CORES HARVESTED — BEACON UNLOCKED!'
              : `FRAGILE CORE (${count}/${this.world.cores.length})`;
          this._showToast(msg, 'info');
        }
      }

      for (const p of this.world.pickups) {
        if (p.collected) continue;
        if (Math.hypot(p.x - px, p.y - py) < 34) {
          p.collected = true;
          this.player.cryoCharges += 1;
          this.score += 40;
          this.sound.playPickup(true);
          this.particles.spawnIceShards(p.x, p.y, 10, '#7cf3ff');
          this._showToast('+1 CRYO CHARGE', 'info');
        }
      }
    }

    _checkHazards() {
      // Crevasse fall collision
      if (this.player.y > CONFIG.CREVASSE_DEATH_Y) {
        this._damagePlayer(true, 'FELL INTO CREVASSE');
        return;
      }

      // Jagged frost spike obstacle collision
      const hitSpike = this.player.checkSpikeCollision(this.world);
      if (hitSpike) {
        this.player.vy = -340;
        this.player.vx = -this.player.facing * 170;
        this.particles.spawnIceShards(hitSpike.x + hitSpike.w * 0.5, hitSpike.top + 8, 10, '#9be8ff');
        this._damagePlayer(false, 'FROST SPIKE HIT');
      }
    }

    _damagePlayer(respawnToLedge, reason) {
      this.player.integrity -= 1;
      this.sound.playDamage();
      this._showToast(reason, 'invalid');

      if (this.player.integrity <= 0) {
        this._showEndScreen(false);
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
      const px = this.player.x + this.player.w * 0.5;
      if (Math.abs(px - b.x) >= 46 || Math.abs(this.player.y + this.player.h - b.y) >= 90) {
        return;
      }

      if (!b.unlocked) {
        if (this._toastTimer <= 0) {
          const collected = this.world.cores.filter((c) => c.collected).length;
          this._showToast(`COLLECT ALL CORES FIRST (${collected}/${this.world.cores.length})`, 'invalid');
        }
        return;
      }

      this.score += 300 + this.levelIndex * 100;
      this.sound.playSectorClear();

      if (this.levelIndex < LEVELS.length - 1) {
        this.ui.levelClearTitle.textContent = `${this.world.level.name} Cleared`;
        this.ui.levelClearStats.textContent =
          `${this.world.level.subtitle} Score: ${this.score}`;
        this._setState(STATES.LEVEL_CLEAR);
      } else {
        this._showEndScreen(true);
      }
    }

    _showEndScreen(victory) {
      this.ui.endBadge.textContent = victory ? 'ALL 5 LEVELS COMPLETE' : 'SIGNAL LOST';
      this.ui.endTitle.textContent = victory ? 'Summit Array Stabilized!' : 'Lost in the Crevasse';
      this.ui.endSummary.textContent = victory
        ? 'You balanced every Kiln Station, stabilized the ice bridges, and harvested all Fragile Glowing Cores.'
        : 'The glacial abyss claimed your expedition. Press Play Again or reset earlier next time.';
      this.ui.endScore.textContent = String(this.score);
      this.ui.endCores.textContent = String(this.totalCoresCollected);
      this.ui.endLevels.textContent = `${victory ? LEVELS.length : this.levelIndex} / ${LEVELS.length}`;
      this._setState(victory ? STATES.VICTORY : STATES.GAMEOVER);
    }

    _syncHUD() {
      this.ui.hudLevel.textContent = this.world.level.name;
      this.ui.hudScore.textContent = String(this.score);

      const collectedInLevel = this.world.cores.filter((c) => c.collected).length;
      this.ui.hudCores.textContent = `${collectedInLevel} / ${this.world.cores.length}`;

      this.ui.hudCryoCount.textContent = String(this.player.cryoCharges);
      this.ui.hudWarmCount.textContent = String(this.player.warmCharges);
      this.ui.btnModeCryo.classList.toggle('depleted', this.player.cryoCharges <= 0);
      this.ui.btnModeWarm.classList.toggle('depleted', this.player.warmCharges <= 0);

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

      this.ui.windAlert.classList.toggle('hidden', !this.world.windActive);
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

      if (this.state !== STATES.TITLE && this.state !== STATES.INSTRUCTIONS && this.state !== STATES.EXITED) {
        this.player.render(ctx);
      }
      this.particles.render(ctx);
      ctx.restore();

      this.world.renderSnowOverlay(ctx);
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
