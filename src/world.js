/**
 * Alpine Icefield Environment, Per-Zone Kiln Temperature Management,
 * and Fragile Core Melt Protection for Crevasse Bridge Pyrometer.
 */
(function (global) {
  'use strict';

  const { CONFIG, LEVELS } = global.CBP;

  function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  class GlacierWorld {
    constructor(levelIndex) {
      this.levelIndex = Math.max(0, Math.min(levelIndex, LEVELS.length - 1));
      this.level = LEVELS[this.levelIndex];
      this.worldEndX = this.level.worldWidth;

      this.platforms = this.level.platforms.map((p) => ({ ...p }));
      this.bridges = this.level.bridges.map((b) => ({
        ...b,
        state: 'unstable', // solid | unstable | collapsed
        tempC: CONFIG.KILN.STANDBY_TEMP_C,
        tempState: 'safe', // safe | warning | critical
        targetColor: 'blue',
        connectedColor: null,
        zoneMatched: false,
        solidAnim: 0,
        crackProgress: 0,
        hovered: false,
        pulseFlash: 0
      }));

      this.kilns = this.level.kilns.map((k) => ({
        ...k,
        zones: k.zones.map((z) => {
          const initTemp =
            typeof z.initialTempC === 'number'
              ? z.initialTempC
              : z.connectedColor === z.targetColor
              ? CONFIG.KILN.SAFE_TARGET_C
              : z.connectedColor
              ? -2
              : CONFIG.KILN.STANDBY_TEMP_C;
          return {
            ...z,
            tempC: initTemp,
            tempState: this.classifyTempState(initTemp),
            playerMismatched: false,
            matched: z.connectedColor !== null && z.connectedColor === z.targetColor
          };
        }),
        peakTempC: CONFIG.KILN.STANDBY_TEMP_C,
        tempState: 'safe',
        regulated: false,
        mismatchCount: 0,
        steamTimer: 0,
        steamPuffs: [],
        nearPlayer: false
      }));

      this.cornices = (this.level.cornices || []).map((cor) => ({
        ...cor,
        timer: cor.phase || 0,
        state: 'solid' // solid | shearing | off
      }));

      this.cores = this.level.cores.map((c, idx) => ({
        ...c,
        collected: false,
        melted: false,
        melting: false,
        tempC: CONFIG.KILN.STANDBY_TEMP_C,
        integrity: 100,
        phase: idx * 1.3
      }));

      this.obstacles = (this.level.obstacles || []).map((o) => ({
        ...o,
        top: o.y - o.h,
        dir: 1,
        spin: 0
      }));

      this.beacon = {
        ...this.level.beacon,
        unlocked: false,
        pulse: 0
      };

      this.snowflakes = [];
      this.stars = [];
      this.peaks = [];
      this.crevasses = [];
      this.floatingTexts = [];
      this.windTimer = 0;
      this.windActive = false;
      this.fogEnabled = Boolean(this.level.fogHazard);
      this.fogMode = this.level.fogMode || 'gradual';
      this.fogTimer = 0;
      this.fogIntensity = this.fogEnabled ? 0.08 : 0;
      this.fogBanks = [];
      this._cachedGrads = null;

      this._syncBridgesFromKilns();
      this._buildCrevasses();
      this._buildBackdrop();
      this._initSnowAndStars();
      this._initFogBanks();
    }

    classifyTempState(tempC) {
      if (tempC > CONFIG.KILN.MAX_SAFE_TEMP_C) return 'critical';
      if (tempC > CONFIG.KILN.WARNING_TEMP_C) return 'warning';
      return 'safe';
    }

    _syncBridgesFromKilns() {
      for (const k of this.kilns) {
        let allMatched = true;
        let mismatchCount = 0;
        let peakTemp = CONFIG.KILN.MIN_TEMP_C;

        for (const z of k.zones) {
          const matched = z.connectedColor !== null && z.connectedColor === z.targetColor;
          z.matched = matched;
          z.tempState = this.classifyTempState(z.tempC);
          if (z.tempC > peakTemp) peakTemp = z.tempC;

          if (!matched) {
            allMatched = false;
            if (z.connectedColor !== null) mismatchCount += 1;
          }

          const bridgeList = z.bridgeIds || (z.bridgeId ? [z.bridgeId] : []);
          for (const bId of bridgeList) {
            const b = this.bridges.find((item) => item.id === bId);
            if (b) {
              b.targetColor = z.targetColor;
              b.connectedColor = z.connectedColor;
              b.zoneMatched = matched;
              b.tempC = z.tempC;
              b.tempState = z.tempState;
              if (b.state !== 'collapsed') {
                b.state = matched && z.tempC <= CONFIG.KILN.MAX_SAFE_TEMP_C ? 'solid' : 'unstable';
                if (b.state === 'solid') b.crackProgress = 0;
              }
            }
          }
        }

        k.regulated = allMatched;
        k.mismatchCount = mismatchCount;
        k.peakTempC = peakTemp;
        k.tempState = this.classifyTempState(peakTemp);
      }
    }

    isZoneLocked(zone) {
      if (!zone || !zone.requiresZone) return { locked: false, reqLabel: '' };
      const req = this.getAllZones().find((z) => z.id === zone.requiresZone);
      if (req && !req.matched) {
        return { locked: true, reqLabel: req.label };
      }
      return { locked: false, reqLabel: '' };
    }

    connectFilamentToZone(kiln, zone, color) {
      if (!kiln || !zone) return { ok: false, reason: 'NO ZONE SELECTED' };
      const lockInfo = this.isZoneLocked(zone);
      if (lockInfo.locked) {
        return {
          ok: false,
          locked: true,
          reason: `SEQUENCE LOCKED — SOLVE ${lockInfo.reqLabel} FIRST`
        };
      }
      if (zone.connectedColor === color) {
        return {
          ok: false,
          reason: `${zone.label} ALREADY SET TO ${color.toUpperCase()}`
        };
      }

      zone.connectedColor = color;
      const isMatch = color === zone.targetColor;

      if (isMatch) {
        zone.playerMismatched = false;
      } else {
        zone.playerMismatched = true;
        zone.tempC = Math.min(CONFIG.KILN.MAX_TEMP_C, zone.tempC + CONFIG.KILN.MISMATCH_JUMP_C);
      }

      this._syncBridgesFromKilns();

      const bridgeList = zone.bridgeIds || (zone.bridgeId ? [zone.bridgeId] : []);
      for (const bId of bridgeList) {
        const b = this.bridges.find((item) => item.id === bId);
        if (b) b.pulseFlash = 1;
      }

      if (isMatch) {
        return {
          ok: true,
          matched: true,
          message: `${zone.label} MATCHED (${color.toUpperCase()}) · STABILIZING TEMP`
        };
      }

      return {
        ok: true,
        matched: false,
        message: `${zone.label} MISMATCH (+${CONFIG.KILN.MISMATCH_JUMP_C}°C) · TEMP RISING!`
      };
    }

    rotateKilnConnections(kiln) {
      if (!kiln || kiln.zones.length === 0) return { ok: false, reason: 'NO KILN ZONES' };
      const firstLocked = kiln.zones.find((z) => this.isZoneLocked(z).locked);
      if (firstLocked) {
        const lockInfo = this.isZoneLocked(firstLocked);
        return {
          ok: false,
          locked: true,
          reason: `SEQUENCE LOCKED — SOLVE ${lockInfo.reqLabel} FIRST`
        };
      }

      if (kiln.zones.length >= 2) {
        const colors = kiln.zones.map((z) => z.connectedColor);
        const allNull = colors.every((c) => c === null);
        if (allNull) {
          kiln.zones[0].connectedColor = CONFIG.PYROMETER.COLOR_ORDER[0];
        } else {
          const last = colors[colors.length - 1];
          for (let i = kiln.zones.length - 1; i > 0; i--) {
            kiln.zones[i].connectedColor = colors[i - 1];
          }
          kiln.zones[0].connectedColor = last;
        }
      } else {
        const z = kiln.zones[0];
        const order = this.level.availableColors || CONFIG.PYROMETER.COLOR_ORDER;
        const idx = order.indexOf(z.connectedColor);
        z.connectedColor = order[(idx + 1) % order.length];
      }

      for (const z of kiln.zones) {
        if (z.connectedColor !== null && z.connectedColor !== z.targetColor) {
          z.playerMismatched = true;
          z.tempC = Math.min(CONFIG.KILN.MAX_TEMP_C, z.tempC + 4);
        } else {
          z.playerMismatched = false;
        }
        const bridgeList = z.bridgeIds || (z.bridgeId ? [z.bridgeId] : []);
        for (const bId of bridgeList) {
          const b = this.bridges.find((item) => item.id === bId);
          if (b) b.pulseFlash = 1;
        }
      }

      this._syncBridgesFromKilns();

      return {
        ok: true,
        regulated: kiln.regulated,
        message: kiln.regulated
          ? 'FILAMENTS ROTATED · KILN TEMPERATURE STABILIZING'
          : 'FILAMENTS ROTATED · MISMATCHED ZONES HEATING'
      };
    }

    getAllZones() {
      const list = [];
      for (const k of this.kilns) {
        for (const z of k.zones) {
          list.push(z);
        }
      }
      return list;
    }

    getPeakKilnTemp() {
      let peak = CONFIG.KILN.MIN_TEMP_C;
      for (const k of this.kilns) {
        if (k.peakTempC > peak) peak = k.peakTempC;
      }
      return peak;
    }

    areAllCoresSafe() {
      return this.cores.every((c) => !c.melted);
    }

    areAllCoresCollected() {
      return this.cores.every((c) => c.collected && !c.melted);
    }

    areAllKilnsRegulated() {
      return this.kilns.every(
        (k) => k.regulated && k.zones.every((z) => z.tempC <= CONFIG.KILN.MAX_SAFE_TEMP_C)
      );
    }

    spawnFloatingText(x, y, text, color = '#90f7ff') {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.15,
        maxLife: 1.15
      });
    }

    getInteractiveAt(worldX, worldY) {
      for (const k of this.kilns) {
        const zoneCount = k.zones.length;
        const startX = k.x - ((zoneCount - 1) * 48) * 0.5;
        for (let i = 0; i < zoneCount; i++) {
          const zx = startX + i * 48;
          const zy = k.y - 98;
          if (Math.hypot(worldX - zx, worldY - zy) <= 22) {
            return { type: 'kilnZone', kiln: k, zone: k.zones[i] };
          }
        }

        if (worldX >= k.x - 36 && worldX <= k.x + 36 && worldY >= k.y - 76 && worldY <= k.y + 8) {
          return { type: 'kiln', kiln: k };
        }
      }

      for (const b of this.bridges) {
        const mountX = b.pyrometerSide === 'right' ? b.x + b.w + 18 : b.x - 18;
        const hitBridge =
          worldX >= b.x - 12 &&
          worldX <= b.x + b.w + 12 &&
          worldY >= b.y - 26 &&
          worldY <= b.y + 38;
        const hitAssembly =
          worldX >= mountX - 38 &&
          worldX <= mountX + 38 &&
          worldY >= b.y - 94 &&
          worldY <= b.y + 8;

        if (hitBridge || hitAssembly) {
          const linked = this._findZoneForBridge(b.id);
          return { type: 'bridge', bridge: b, kiln: linked?.kiln || null, zone: linked?.zone || null };
        }
      }

      if (
        worldX >= this.beacon.x - 34 &&
        worldX <= this.beacon.x + 34 &&
        worldY >= this.beacon.y - 135 &&
        worldY <= this.beacon.y
      ) {
        return { type: 'beacon', ref: this.beacon };
      }

      return null;
    }

    _findZoneForBridge(bridgeId) {
      for (const k of this.kilns) {
        for (const z of k.zones) {
          const bridgeList = z.bridgeIds || (z.bridgeId ? [z.bridgeId] : []);
          if (bridgeList.includes(bridgeId)) return { kiln: k, zone: z };
        }
      }
      return null;
    }

    _buildCrevasses() {
      const groundPlatforms = this.platforms
        .filter((p) => !p.floating)
        .sort((a, b) => a.x - b.x);
      for (let i = 0; i < groundPlatforms.length - 1; i++) {
        const left = groundPlatforms[i];
        const right = groundPlatforms[i + 1];
        if (right.x > left.x + left.w) {
          this.crevasses.push({
            x: left.x + left.w,
            w: right.x - (left.x + left.w),
            lY: left.y,
            rY: right.y,
            rightY: Math.min(left.y, right.y)
          });
        }
      }
    }

    _buildBackdrop() {
      const rand = seededRand(4109 + this.levelIndex * 997);
      const specs = [
        { count: 14, baseH: 255, amp: 145, color: CONFIG.THEME.PEAK_FAR, parallax: 0.12 },
        { count: 16, baseH: 335, amp: 115, color: CONFIG.THEME.PEAK_MID, parallax: 0.25 },
        { count: 18, baseH: 410, amp: 90, color: CONFIG.THEME.PEAK_NEAR, parallax: 0.4 }
      ];

      this.peaks = specs.map((spec) => {
        const span = 2600;
        const step = span / spec.count;
        const points = [];
        for (let i = 0; i <= spec.count; i++) {
          points.push({ x: i * step, y: spec.baseH - rand() * spec.amp });
        }
        return { ...spec, span, points };
      });
    }

    _initSnowAndStars() {
      const rand = seededRand(881 + this.levelIndex * 101);
      for (let i = 0; i < 42; i++) {
        this.stars.push({
          x: rand() * CONFIG.VIRTUAL_WIDTH,
          y: rand() * 230,
          r: 0.7 + rand() * 1.4,
          twinkle: rand() * Math.PI * 2
        });
      }
      for (let i = 0; i < 105; i++) {
        const depth = 0.45 + Math.random() * 0.55;
        this.snowflakes.push({
          x: Math.random() * CONFIG.VIRTUAL_WIDTH,
          y: Math.random() * CONFIG.VIRTUAL_HEIGHT,
          r: (1.0 + Math.random() * 1.9) * depth,
          depth,
          speedY: (22 + Math.random() * 38) * depth,
          speedX: (-10 - Math.random() * 18) * depth,
          swayPhase: Math.random() * Math.PI * 2,
          alpha: (0.2 + Math.random() * 0.52) * depth
        });
      }
    }

    _initFogBanks() {
      if (!this.fogEnabled) return;
      for (let i = 0; i < 14; i++) {
        this.fogBanks.push({
          x: (i * 210) % (this.worldEndX + 300),
          y: 245 + (i % 4) * 74,
          rx: 135 + (i % 3) * 55,
          ry: 44 + (i % 2) * 24,
          speed: (i % 2 === 0 ? 1 : 0.72) * (20 + (i % 4) * 8),
          phase: i * 0.9
        });
      }
    }

    getCurrentWindForce() {
      return this.windActive ? -this.level.windStrength : 0;
    }

    update(dt, playerCenterX, playerCenterY, isGameplayActive = true) {
      if (this.level.windStrength > 0) {
        this.windTimer += dt;
        this.windActive = (this.windTimer % 9) > 5.2;
      } else {
        this.windActive = false;
      }

      const windPush = this.getCurrentWindForce();
      if (this.fogEnabled) {
        if (isGameplayActive) {
          if (this.fogMode === 'periodic') {
            this.fogTimer += dt;
            // Swells smoothly between clear (0.12) and dense whiteout (0.94) every ~9.5s
            const wave = (Math.sin(this.fogTimer * 0.66 - 0.8) + 1) * 0.5;
            this.fogIntensity = 0.12 + wave * 0.82;
          } else {
            this.fogIntensity = Math.min(0.86, this.fogIntensity + dt * 0.017);
          }
        }
        for (const bank of this.fogBanks) {
          bank.x -= (bank.speed - windPush * 0.5) * dt;
          bank.phase += dt * 1.1;
          if (bank.x + bank.rx < -120) {
            bank.x = this.worldEndX + bank.rx + 60;
          }
        }
      }
      for (const flake of this.snowflakes) {
        flake.swayPhase += dt * 1.8;
        const sway = Math.sin(flake.swayPhase) * 14 * flake.depth;
        flake.x += (flake.speedX + sway + windPush * 2.2 * flake.depth) * dt;
        flake.y += flake.speedY * dt;
        if (flake.x < -10) flake.x = CONFIG.VIRTUAL_WIDTH + 10;
        if (flake.x > CONFIG.VIRTUAL_WIDTH + 10) flake.x = -10;
        if (flake.y > CONFIG.VIRTUAL_HEIGHT + 10) {
          flake.y = -10;
          flake.x = Math.random() * CONFIG.VIRTUAL_WIDTH;
        }
      }

      for (const b of this.bridges) {
        if (b.pulseFlash > 0) b.pulseFlash = Math.max(0, b.pulseFlash - dt * 2.5);
        const targetAnim = b.state === 'solid' ? 1 : 0;
        b.solidAnim += (targetAnim - b.solidAnim) * Math.min(1, dt * 7);
      }

      // Moving snow & moving ice obstacles patrol
      if (isGameplayActive) {
        for (const o of this.obstacles) {
          if (o.kind !== 'snowball' && o.kind !== 'movingIce') continue;
          o.x += o.dir * o.speed * dt;
          o.spin += o.dir * dt * 4.5;
          if (o.x <= o.minX) {
            o.x = o.minX;
            o.dir = 1;
          } else if (o.x + o.w >= o.maxX) {
            o.x = o.maxX - o.w;
            o.dir = -1;
          }
        }

        // Shearing snow cornices cycling on/off
        for (const cor of this.cornices) {
          cor.timer = (cor.timer + dt) % cor.cycleSec;
          if (cor.timer < cor.onSec - 0.9) {
            cor.state = 'solid';
          } else if (cor.timer < cor.onSec) {
            cor.state = 'shearing';
          } else {
            cor.state = 'off';
          }
        }
      }

      // Per-zone Kiln temperature update
      for (const k of this.kilns) {
        k.nearPlayer =
          Math.abs(playerCenterX - k.x) < 76 && Math.abs(playerCenterY - (k.y - 34)) < 85;

        if (isGameplayActive) {
          for (const z of k.zones) {
            if (z.connectedColor !== null && z.connectedColor === z.targetColor) {
              // Correct match stabilizes & cools zone toward SAFE_TARGET_C (-12°C)
              if (z.tempC > CONFIG.KILN.SAFE_TARGET_C) {
                z.tempC = Math.max(CONFIG.KILN.SAFE_TARGET_C, z.tempC - CONFIG.KILN.COOL_RATE_C * dt);
              }
            } else if (z.connectedColor !== null) {
              // Incorrect match increases zone temperature past MAX_SAFE_TEMP_C
              const baseRate = typeof z.heatRate === 'number' ? z.heatRate : CONFIG.KILN.BASE_HEAT_RISE_C;
              const rate = z.playerMismatched
                ? Math.max(CONFIG.KILN.ACTIVE_HEAT_RISE_C, baseRate)
                : baseRate;
              z.tempC = Math.min(CONFIG.KILN.MAX_TEMP_C, z.tempC + rate * dt);
            } else {
              // Unlinked zone gently drifts toward standby temperature
              if (z.tempC > CONFIG.KILN.STANDBY_TEMP_C) {
                z.tempC = Math.max(CONFIG.KILN.STANDBY_TEMP_C, z.tempC - 4 * dt);
              }
            }
          }
        }

        k.steamTimer += dt;
        if (k.steamTimer > (k.tempState === 'critical' ? 0.14 : k.tempState === 'warning' ? 0.25 : 0.45)) {
          k.steamTimer = 0;
          k.steamPuffs.push({
            x: k.x + 18 + (Math.random() - 0.5) * 6,
            y: k.y - 74,
            r: 4 + Math.random() * 4,
            vy: -26 - Math.random() * 14,
            vx: windPush * 0.35 + (Math.random() - 0.5) * 8,
            life: 1.0,
            maxLife: 1.0
          });
        }
        for (let i = k.steamPuffs.length - 1; i >= 0; i--) {
          const p = k.steamPuffs[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.r += dt * 5;
          p.life -= dt;
          if (p.life <= 0) k.steamPuffs.splice(i, 1);
        }
      }

      this._syncBridgesFromKilns();

      // Fragile Cores: must remain below CORE_MELT_THRESHOLD_C (60°C)
      for (const c of this.cores) {
        if (c.collected || c.melted) continue;
        c.phase += dt * 2.4;

        if (isGameplayActive) {
          const linkedKiln = this.kilns.find((k) => k.id === c.kilnId);
          const kilnTemp = linkedKiln ? linkedKiln.peakTempC : CONFIG.KILN.STANDBY_TEMP_C;
          c.tempC += (kilnTemp - c.tempC) * Math.min(1, dt * 3);

          if (kilnTemp >= CONFIG.KILN.CORE_MELT_THRESHOLD_C) {
            c.melting = true;
            c.integrity = Math.max(0, c.integrity - CONFIG.KILN.CORE_MELT_RATE * dt);
            if (c.integrity <= 0) {
              c.melted = true;
            }
          } else {
            c.melting = false;
            c.integrity = Math.min(100, c.integrity + 18 * dt);
          }
        }
      }

      this.beacon.unlocked = this.areAllCoresCollected() && this.areAllKilnsRegulated();
      this.beacon.pulse += dt * 3.2;

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 28 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    _ensureCachedGradients(ctx) {
      if (this._cachedGrads && this._cachedGrads.ctx === ctx) return this._cachedGrads;
      const H = CONFIG.VIRTUAL_HEIGHT;

      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, CONFIG.THEME.SKY_TOP);
      sky.addColorStop(0.55, CONFIG.THEME.SKY_MID);
      sky.addColorStop(1, CONFIG.THEME.SKY_BOTTOM);

      const aur0 = ctx.createLinearGradient(0, 73, 0, 213);
      aur0.addColorStop(0, CONFIG.THEME.AURORA_A);
      aur0.addColorStop(1, 'rgba(10, 38, 68, 0)');

      const aur1 = ctx.createLinearGradient(0, 117, 0, 257);
      aur1.addColorStop(0, CONFIG.THEME.AURORA_B);
      aur1.addColorStop(1, 'rgba(10, 38, 68, 0)');

      const mist = ctx.createLinearGradient(0, 360, 0, H);
      mist.addColorStop(0, 'rgba(168, 230, 255, 0)');
      mist.addColorStop(1, 'rgba(124, 206, 246, 0.16)');

      this._cachedGrads = { ctx, sky, aur: [aur0, aur1], mist };
      return this._cachedGrads;
    }

    renderBackdrop(ctx, cameraX, timeSec) {
      const W = CONFIG.VIRTUAL_WIDTH;
      const H = CONFIG.VIRTUAL_HEIGHT;
      const grads = this._ensureCachedGradients(ctx);

      ctx.fillStyle = grads.sky;
      ctx.fillRect(0, 0, W, H);

      for (const s of this.stars) {
        const a = 0.28 + 0.35 * Math.sin(timeSec * 1.5 + s.twinkle);
        ctx.fillStyle = `rgba(218, 245, 255, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      for (let i = 0; i < 2; i++) {
        const baseY = 98 + i * 44;
        ctx.beginPath();
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= W; x += 40) {
          const wave = Math.sin(x * 0.0055 + timeSec * (0.35 + i * 0.18) + i * 2) * 24;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(W, baseY + 115);
        ctx.lineTo(0, baseY + 115);
        ctx.closePath();

        ctx.fillStyle = grads.aur[i];
        ctx.fill();
      }
      ctx.restore();

      for (let li = 0; li < this.peaks.length; li++) {
        const layer = this.peaks[li];
        const offset = (cameraX * layer.parallax) % layer.span;
        for (let repeat = -1; repeat <= 1; repeat++) {
          const baseX = -offset + repeat * layer.span;
          ctx.fillStyle = layer.color;
          ctx.beginPath();
          ctx.moveTo(baseX, H);
          for (const pt of layer.points) ctx.lineTo(baseX + pt.x, pt.y);
          ctx.lineTo(baseX + layer.span, H);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = li === 2 ? 'rgba(162, 228, 255, 0.22)' : 'rgba(130, 206, 245, 0.12)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < layer.points.length; i++) {
            const pt = layer.points[i];
            if (i === 0) ctx.moveTo(baseX + pt.x, pt.y);
            else ctx.lineTo(baseX + pt.x, pt.y);
          }
          ctx.stroke();
        }
      }

      ctx.fillStyle = grads.mist;
      ctx.fillRect(0, 360, W, H - 360);
    }

    renderWorld(ctx, cameraX, timeSec) {
      const viewLeft = cameraX - 160;
      const viewRight = cameraX + CONFIG.VIRTUAL_WIDTH + 160;

      for (const c of this.crevasses) {
        if (c.x + c.w < viewLeft || c.x > viewRight) continue;
        this._drawDeepCrevasse(ctx, c, timeSec);
      }

      this._drawThermalConduits(ctx, timeSec);

      for (const p of this.platforms) {
        if (p.x + p.w < viewLeft || p.x > viewRight) continue;
        this._drawSnowPlatform(ctx, p);
      }

      for (const o of this.obstacles) {
        if (o.x + o.w < viewLeft || o.x > viewRight) continue;
        this._drawObstacle(ctx, o, timeSec);
      }

      for (const b of this.bridges) {
        if (b.x + b.w < viewLeft || b.x > viewRight) continue;
        this._drawIceBridge(ctx, b, timeSec);
        this._drawPyrometerAssembly(ctx, b, timeSec);
      }

      for (const cor of this.cornices) {
        if (cor.x + cor.w < viewLeft || cor.x > viewRight) continue;
        this._drawSnowCornice(ctx, cor, timeSec);
      }

      for (const k of this.kilns) {
        if (k.x < viewLeft || k.x > viewRight) continue;
        this._drawKilnStation(ctx, k, timeSec);
      }

      for (const c of this.cores) {
        if (c.collected || c.x < viewLeft || c.x > viewRight) continue;
        this._drawFragileCore(ctx, c, timeSec);
      }

      if (this.beacon.x > viewLeft && this.beacon.x < viewRight) {
        this._drawOutpostBeacon(ctx, this.beacon);
      }

      for (const ft of this.floatingTexts) {
        const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 13px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#041221';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }

    renderSnowOverlay(ctx, cameraX = 0, beamHitX = null, beamHitY = null) {
      ctx.save();
      if (this.fogEnabled && this.fogIntensity > 0) {
        // Global atmospheric haze that gradually reduces visibility
        ctx.fillStyle = `rgba(178, 224, 246, ${this.fogIntensity * 0.28})`;
        ctx.fillRect(0, 0, CONFIG.VIRTUAL_WIDTH, CONFIG.VIRTUAL_HEIGHT);

        for (const bank of this.fogBanks) {
          const sx = bank.x - cameraX;
          const sy = bank.y + Math.sin(bank.phase) * 10;
          if (sx + bank.rx < -80 || sx - bank.rx > CONFIG.VIRTUAL_WIDTH + 80) continue;

          // Aiming pyrometer beam nearby parts the fog slightly around the probe
          let clearFactor = 1;
          if (beamHitX !== null && beamHitY !== null) {
            const dist = Math.hypot(bank.x - beamHitX, sy - beamHitY);
            if (dist < 145) clearFactor = Math.max(0.28, dist / 145);
          }

          const alpha = Math.min(0.68, this.fogIntensity * 0.72) * clearFactor;
          const grad = ctx.createRadialGradient(sx, sy, bank.rx * 0.15, sx, sy, bank.rx);
          grad.addColorStop(0, `rgba(198, 234, 250, ${alpha})`);
          grad.addColorStop(0.65, `rgba(164, 214, 238, ${alpha * 0.55})`);
          grad.addColorStop(1, 'rgba(164, 214, 238, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(sx, sy, bank.rx, bank.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (const flake of this.snowflakes) {
        ctx.fillStyle = `rgba(225, 246, 255, ${flake.alpha})`;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.windActive) {
        ctx.fillStyle = 'rgba(170, 232, 255, 0.08)';
        ctx.fillRect(0, 0, CONFIG.VIRTUAL_WIDTH, CONFIG.VIRTUAL_HEIGHT);
      }
      ctx.restore();
    }

    _drawDeepCrevasse(ctx, c, timeSec) {
      const topY = c.rightY + 12;
      const H = CONFIG.VIRTUAL_HEIGHT + 40;

      const abyss = ctx.createLinearGradient(0, topY, 0, H);
      abyss.addColorStop(0, 'rgba(9, 32, 56, 0.72)');
      abyss.addColorStop(0.45, 'rgba(4, 15, 29, 0.94)');
      abyss.addColorStop(1, CONFIG.THEME.CREVASSE_ABYSS);
      ctx.fillStyle = abyss;
      ctx.fillRect(c.x - 4, topY, c.w + 8, H - topY);

      ctx.fillStyle = CONFIG.THEME.CREVASSE_WALL;
      ctx.beginPath();
      ctx.moveTo(c.x, c.lY + 14);
      ctx.lineTo(c.x + 22, c.lY + 85);
      ctx.lineTo(c.x + 12, c.lY + 150);
      ctx.lineTo(c.x + 32, H);
      ctx.lineTo(c.x - 4, H);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(c.x + c.w, c.rY + 14);
      ctx.lineTo(c.x + c.w - 22, c.rY + 90);
      ctx.lineTo(c.x + c.w - 10, c.rY + 165);
      ctx.lineTo(c.x + c.w - 30, H);
      ctx.lineTo(c.x + c.w + 4, H);
      ctx.closePath();
      ctx.fill();

      const mistWave = Math.sin(timeSec * 1.4 + c.x * 0.02) * 8;
      const mistGrad = ctx.createLinearGradient(0, H - 150, 0, H);
      mistGrad.addColorStop(0, 'rgba(72, 180, 232, 0)');
      mistGrad.addColorStop(1, 'rgba(86, 212, 255, 0.18)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(c.x + 8, H - 140 + mistWave, c.w - 16, 150);
    }

    _drawSnowPlatform(ctx, p) {
      const iceGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      iceGrad.addColorStop(0, CONFIG.THEME.ICE_BODY_TOP);
      iceGrad.addColorStop(0.38, CONFIG.THEME.ICE_BODY_MID);
      iceGrad.addColorStop(1, CONFIG.THEME.ICE_BODY_DEEP);
      ctx.fillStyle = iceGrad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      for (let fx = p.x + 22; fx < p.x + p.w - 46; fx += 78) {
        ctx.beginPath();
        ctx.moveTo(fx, p.y + 18);
        ctx.lineTo(fx + 36, p.y + 18);
        ctx.lineTo(fx + 14, p.y + 145);
        ctx.lineTo(fx - 12, p.y + 145);
        ctx.closePath();
        ctx.fill();
      }

      if (p.icicles) {
        ctx.fillStyle = 'rgba(176, 238, 255, 0.65)';
        for (let ix = p.x + 28; ix < p.x + p.w - 28; ix += 54) {
          const dropH = 14 + ((ix * 13) % 18);
          ctx.beginPath();
          ctx.moveTo(ix - 5, p.y + 18);
          ctx.lineTo(ix + 5, p.y + 18);
          ctx.lineTo(ix, p.y + 18 + dropH);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.fillStyle = CONFIG.THEME.ICE_SNOW_SHADOW;
      ctx.beginPath();
      ctx.roundRect(p.x - 3, p.y, p.w + 6, 20, 6);
      ctx.fill();

      ctx.fillStyle = CONFIG.THEME.ICE_SURFACE;
      ctx.beginPath();
      ctx.roundRect(p.x - 3, p.y, p.w + 6, 14, 6);
      ctx.fill();

      ctx.fillStyle = CONFIG.THEME.ICE_TOP_EDGE;
      ctx.fillRect(p.x + 2, p.y, p.w - 4, 4);
    }

    _drawThermalConduits(ctx, timeSec) {
      ctx.save();
      for (const k of this.kilns) {
        for (const z of k.zones) {
          const bridgeList = z.bridgeIds || (z.bridgeId ? [z.bridgeId] : []);
          for (const bId of bridgeList) {
            const b = this.bridges.find((item) => item.id === bId);
            if (!b) continue;

            const startX = k.x;
            const startY = k.y + 12;
            const endX = b.pyrometerSide === 'right' ? b.x + b.w + 18 : b.x - 18;
            const endY = b.y + 8;
            const midY = Math.max(startY, endY) + 26;

            const filColor = z.connectedColor
              ? CONFIG.PYROMETER.FILAMENTS[z.connectedColor].color
              : '#5caad4';

            ctx.strokeStyle = z.matched
              ? 'rgba(104, 236, 255, 0.8)'
              : z.connectedColor
              ? filColor
              : 'rgba(92, 170, 212, 0.35)';
            ctx.lineWidth = z.matched ? 3.2 : 2.4;
            ctx.setLineDash([8, 6]);
            ctx.lineDashOffset = -timeSec * (z.matched ? 24 : 12);

            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(startX, midY);
            ctx.lineTo(endX, midY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    _drawIceBridge(ctx, b, timeSec) {
      ctx.fillStyle = '#184a70';
      ctx.fillRect(b.x - 6, b.y - 3, 10, 26);
      ctx.fillRect(b.x + b.w - 4, b.y - 3, 10, 26);

      if (b.state === 'collapsed') {
        ctx.fillStyle = 'rgba(180, 232, 255, 0.45)';
        ctx.fillRect(b.x, b.y, 14, 10);
        ctx.fillRect(b.x + b.w - 14, b.y, 14, 10);
        return;
      }

      const jitterY = b.crackProgress > 0 ? Math.sin(timeSec * 60) * 2.5 : 0;
      ctx.save();
      ctx.translate(0, jitterY);

      if (b.state === 'solid') {
        const grad = ctx.createLinearGradient(0, b.y, 0, b.y + 22);
        grad.addColorStop(0, '#c8f8ff');
        grad.addColorStop(0.5, CONFIG.THEME.BRIDGE_SOLID);
        grad.addColorStop(1, '#2687ba');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, 20, 4);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let sx = b.x + 12; sx < b.x + b.w - 14; sx += 24) {
          ctx.moveTo(sx, b.y + 4);
          ctx.lineTo(sx + 12, b.y + 16);
          ctx.lineTo(sx + 24, b.y + 4);
        }
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(b.x + 2, b.y, b.w - 4, 3);

        // Travelling crystalline shimmer along solid ice bridge
        const shimmerX = b.x + ((timeSec * 90 + b.x * 0.4) % Math.max(20, b.w - 28));
        ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.fillRect(shimmerX, b.y + 3, 24, 13);
      } else {
        const isCritical = b.tempState === 'critical';
        const grad = ctx.createLinearGradient(0, b.y, 0, b.y + 20);
        grad.addColorStop(0, isCritical ? '#ffc8c8' : '#ffd8b0');
        grad.addColorStop(0.55, isCritical ? '#ff5a6e' : b.connectedColor ? '#ff9f4a' : '#7ba6c4');
        grad.addColorStop(1, isCritical ? '#7a1925' : b.connectedColor ? '#8a3519' : '#3a5d78');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y + 2, b.w, 16, 5);
        ctx.fill();

        ctx.strokeStyle = 'rgba(20, 32, 48, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let cx = b.x + 24; cx < b.x + b.w - 18; cx += 32) {
          ctx.moveTo(cx, b.y + 2);
          ctx.lineTo(cx - 5, b.y + 10);
          ctx.lineTo(cx + 4, b.y + 17);
        }
        ctx.stroke();
      }

      if (b.hovered || b.pulseFlash > 0) {
        ctx.strokeStyle = b.pulseFlash > 0 ? '#ffffff' : 'rgba(138, 245, 255, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(b.x - 1, b.y - 1, b.w + 2, 22);
      }
      ctx.restore();
    }

    _drawPyrometerAssembly(ctx, b, timeSec) {
      const mountX = b.pyrometerSide === 'right' ? b.x + b.w + 18 : b.x - 18;
      const mountY = b.y;
      const dir = b.pyrometerSide === 'right' ? -1 : 1;

      const targetMeta = CONFIG.PYROMETER.FILAMENTS[b.targetColor] || CONFIG.PYROMETER.FILAMENTS.blue;
      const connMeta = b.connectedColor ? CONFIG.PYROMETER.FILAMENTS[b.connectedColor] : null;

      let stateColor = '#4ce89f';
      let stateTag = 'SAFE';
      if (b.state === 'collapsed') {
        stateColor = '#ff5a6e';
        stateTag = 'COLLAPSED';
      } else if (b.tempState === 'critical') {
        stateColor = '#ff5a6e';
        stateTag = 'CRITICAL';
      } else if (b.tempState === 'warning') {
        stateColor = '#ffd447';
        stateTag = 'WARNING';
      } else if (b.zoneMatched) {
        stateColor = '#4ce89f';
        stateTag = '✓ SAFE';
      } else {
        stateColor = '#7fc2e8';
        stateTag = 'STANDBY';
      }

      ctx.save();
      ctx.strokeStyle = '#79c6e8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mountX - 8, mountY);
      ctx.lineTo(mountX, mountY - 38);
      ctx.lineTo(mountX + 8, mountY);
      ctx.stroke();

      ctx.fillStyle = '#143857';
      ctx.strokeStyle = stateColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(mountX - 11, mountY - 50, 22, 14, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = connMeta ? connMeta.color : targetMeta.color;
      ctx.beginPath();
      ctx.arc(mountX + dir * 9, mountY - 43, 3.5, 0, Math.PI * 2);
      ctx.fill();

      if (b.state !== 'collapsed') {
        const targetX = b.x + b.w * 0.5 + Math.sin(timeSec * 2.2 + b.x) * 18;
        const targetY = b.y + 3;
        ctx.strokeStyle = stateColor;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(mountX + dir * 10, mountY - 43);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      const boxX = mountX - 38;
      const boxY = mountY - 92;
      ctx.fillStyle = 'rgba(5, 19, 34, 0.92)';
      ctx.strokeStyle = stateColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 76, 34, 6);
      ctx.fill();
      ctx.stroke();

      const targetAlpha = this.fogEnabled
        ? Math.max(this.fogMode === 'periodic' ? 0.08 : 0.24, 1 - this.fogIntensity * 0.94)
        : 1;
      ctx.save();
      ctx.globalAlpha = targetAlpha;
      ctx.fillStyle = targetMeta.color;
      ctx.beginPath();
      ctx.arc(boxX + 12, boxY + 11, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${Math.round(b.tempC)}°C`, boxX + 22, boxY + 15);

      ctx.fillStyle = stateColor;
      ctx.font = 'bold 9px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stateTag, mountX, boxY + 28);
      ctx.restore();
    }

    _drawKilnStation(ctx, k, timeSec) {
      ctx.save();

      for (const p of k.steamPuffs) {
        const alpha = (p.life / p.maxLife) * 0.44;
        ctx.fillStyle =
          k.tempState === 'critical'
            ? `rgba(255, 110, 110, ${alpha})`
            : k.tempState === 'warning'
            ? `rgba(255, 204, 110, ${alpha})`
            : `rgba(186, 232, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(k.x, k.y);

      // Lightweight glowing thermal halo around Kiln Station (no heavy shadowBlur)
      const haloR = 46 + Math.sin(timeSec * 3.2) * 5;
      const haloGrad = ctx.createRadialGradient(0, -28, 6, 0, -28, haloR);
      const haloRgb =
        k.tempState === 'critical'
          ? '255, 90, 110'
          : k.tempState === 'warning'
          ? '255, 212, 71'
          : k.regulated
          ? '76, 232, 159'
          : '86, 212, 255';
      haloGrad.addColorStop(0, `rgba(${haloRgb}, 0.28)`);
      haloGrad.addColorStop(1, `rgba(${haloRgb}, 0)`);
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(0, -28, haloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#18364f';
      ctx.strokeStyle = k.regulated ? '#4ce89f' : '#6eb8db';
      ctx.lineWidth = 1.5;
      ctx.fillRect(14, -72, 11, 32);
      ctx.strokeRect(14, -72, 11, 32);

      ctx.fillStyle = '#102940';
      ctx.beginPath();
      ctx.roundRect(-30, -10, 60, 10, 3);
      ctx.fill();

      const borderCol =
        k.tempState === 'critical'
          ? '#ff5a6e'
          : k.tempState === 'warning'
          ? '#ffd447'
          : k.regulated
          ? '#4ce89f'
          : CONFIG.THEME.KILN_TRIM;

      ctx.fillStyle = CONFIG.THEME.KILN_BODY;
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-24, -52, 48, 42, [16, 16, 4, 4]);
      ctx.fill();
      ctx.stroke();

      const pulse = 0.78 + Math.sin(timeSec * (k.tempState === 'critical' ? 10 : 3)) * 0.2;
      ctx.fillStyle =
        k.tempState === 'critical'
          ? `rgba(255, 90, 110, ${pulse})`
          : k.tempState === 'warning'
          ? `rgba(255, 212, 71, ${pulse})`
          : k.regulated
          ? `rgba(76, 232, 159, ${pulse})`
          : `rgba(86, 212, 255, ${pulse * 0.8})`;
      ctx.beginPath();
      ctx.arc(0, -30, 9, Math.PI, 0);
      ctx.lineTo(9, -22);
      ctx.lineTo(-9, -22);
      ctx.closePath();
      ctx.fill();

      // Kiln Peak Temperature Bar with 50°C Max Safe Marker
      ctx.fillStyle = 'rgba(4, 14, 24, 0.9)';
      ctx.fillRect(-19, -17, 38, 6);
      const norm = Math.max(
        0,
        Math.min(1, (k.peakTempC - CONFIG.KILN.MIN_TEMP_C) / (CONFIG.KILN.MAX_TEMP_C - CONFIG.KILN.MIN_TEMP_C))
      );
      ctx.fillStyle = borderCol;
      ctx.fillRect(-19, -17, Math.round(norm * 38), 6);
      const maxSafeX = -19 + Math.round(((CONFIG.KILN.MAX_SAFE_TEMP_C - CONFIG.KILN.MIN_TEMP_C) / (CONFIG.KILN.MAX_TEMP_C - CONFIG.KILN.MIN_TEMP_C)) * 38);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(maxSafeX, -18, 1.5, 8);

      // Kiln Zones with Live Temperature Value & State
      const zCount = k.zones.length;
      const startX = -((zCount - 1) * 48) * 0.5;
      for (let i = 0; i < zCount; i++) {
        const z = k.zones[i];
        const zx = startX + i * 48;
        const zy = -98;
        const targetMeta = CONFIG.PYROMETER.FILAMENTS[z.targetColor];
        const connMeta = z.connectedColor ? CONFIG.PYROMETER.FILAMENTS[z.connectedColor] : null;
        const zStateCol =
          z.tempState === 'critical' ? '#ff5a6e' : z.tempState === 'warning' ? '#ffd447' : '#4ce89f';

        ctx.strokeStyle = z.matched ? '#4ce89f' : zStateCol;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(zx * 0.5, -52);
        ctx.lineTo(zx, zy + 16);
        ctx.stroke();

      // Outer Target Color Ring (obscured by drifting fog; periodically hidden in blizzard swells)
        const targetAlpha = this.fogEnabled
          ? Math.max(this.fogMode === 'periodic' ? 0.08 : 0.24, 1 - this.fogIntensity * 0.94)
          : 1;
        ctx.fillStyle = '#081b2e';
        ctx.strokeStyle = targetMeta.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(zx, zy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.globalAlpha = targetAlpha;
        ctx.stroke();
        ctx.restore();

        if (connMeta) {
          ctx.fillStyle = connMeta.glow;
          ctx.beginPath();
          ctx.arc(zx, zy, 11 + Math.sin(timeSec * 5 + i) * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = connMeta.color;
          ctx.beginPath();
          ctx.arc(zx, zy, 8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(200, 235, 255, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(zx, zy, 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        const lockInfo = this.isZoneLocked(z);
        if (lockInfo.locked) {
          ctx.fillStyle = '#254a6b';
          ctx.strokeStyle = '#9acde8';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(zx - 19, zy - 30, 38, 13, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#dff5ff';
          ctx.font = 'bold 8px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`REQ ${lockInfo.reqLabel}`, zx, zy - 21);
        } else if (z.matched) {
          ctx.fillStyle = '#4ce89f';
          ctx.beginPath();
          ctx.arc(zx + 12, zy - 12, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#041a12';
          ctx.font = 'bold 9px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✓', zx + 12, zy - 9);
        } else if (connMeta) {
          ctx.fillStyle = '#ff5a6e';
          ctx.beginPath();
          ctx.arc(zx + 12, zy - 12, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 9px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✕', zx + 12, zy - 9);
        }

        ctx.fillStyle = zStateCol;
        ctx.font = 'bold 9px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${z.label} ${Math.round(z.tempC)}°C`, zx, zy + 26);
      }

      if (k.nearPlayer) {
        ctx.fillStyle = 'rgba(5, 18, 32, 0.92)';
        ctx.strokeStyle = '#7fe8ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-64, -142, 128, 20, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('[E] APPLY  ·  [F] ROTATE', 0, -129);
      }
      ctx.restore();
    }

    _drawFragileCore(ctx, c, timeSec) {
      const floatY = Math.sin(c.phase) * 5;
      const shakeX = c.melting ? Math.sin(timeSec * 42) * 2 : 0;
      ctx.save();
      ctx.translate(c.x + shakeX, c.y);

      // Expanding thermal shockwave rings when core is melting
      if (c.melting) {
        const ringT = (timeSec * 1.4) % 1;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 90, 110, ${(1 - ringT) * 0.8})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, floatY, 18 + ringT * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#163f63';
      ctx.strokeStyle = c.melting ? '#ff5a6e' : '#73d6f7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-16, 48);
      ctx.lineTo(16, 48);
      ctx.lineTo(10, 34);
      ctx.lineTo(-10, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (c.melting || c.integrity < 99) {
        ctx.fillStyle = 'rgba(8, 22, 36, 0.9)';
        ctx.fillRect(-20, 24, 40, 5);
        ctx.fillStyle = c.integrity < 45 ? '#ff5a6e' : '#ffd447';
        ctx.fillRect(-20, 24, Math.round((c.integrity / 100) * 40), 5);

        ctx.fillStyle = '#ff8b96';
        ctx.font = 'bold 9px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`MELTING ${Math.round(c.tempC)}°C`, 0, -25);
      }

      ctx.translate(0, floatY);

      ctx.save();
      ctx.rotate(timeSec * 0.9 + c.phase);
      ctx.strokeStyle = c.melting ? 'rgba(255, 90, 110, 0.85)' : 'rgba(142, 249, 255, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Lightweight translucent aura instead of shadowBlur
      ctx.fillStyle = c.melting ? 'rgba(255, 90, 110, 0.24)' : 'rgba(116, 245, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();

      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.55, c.melting ? '#ff9d6e' : CONFIG.THEME.CORE_CYAN);
      coreGrad.addColorStop(1, c.melting ? 'rgba(255, 90, 80, 0.4)' : 'rgba(68, 198, 245, 0.4)');
      ctx.fillStyle = coreGrad;

      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(10, 44, 74, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.lineTo(1, 0);
      ctx.lineTo(-2, 7);
      ctx.moveTo(1, 0);
      ctx.lineTo(6, -3);
      ctx.stroke();

      ctx.restore();
    }

    _drawOutpostBeacon(ctx, beacon) {
      const unlocked = beacon.unlocked;
      const color = unlocked ? '#4ce89f' : '#658aa6';
      const pulseR = 16 + Math.sin(beacon.pulse) * 6;

      ctx.save();
      ctx.translate(beacon.x, beacon.y);

      ctx.fillStyle = '#184469';
      ctx.fillRect(-30, -10, 60, 10);
      ctx.fillStyle = '#bfe9ff';
      ctx.fillRect(-5, -106, 10, 96);
      ctx.fillStyle = color;
      ctx.fillRect(-18, -74, 36, 5);

      ctx.shadowColor = color;
      ctx.shadowBlur = unlocked ? 24 : 6;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, -114, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (unlocked) {
        ctx.strokeStyle = 'rgba(76, 232, 159, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -114, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = unlocked ? '#e6fbff' : '#8cb3cc';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(unlocked ? 'BEACON ACTIVE' : 'CORES / KILNS LOCKED', 0, -136);
      ctx.restore();
    }

    _drawSnowCornice(ctx, cor, timeSec) {
      if (cor.state === 'off') {
        // Faint dashed outline showing where cornice will reform
        ctx.save();
        ctx.strokeStyle = 'rgba(130, 212, 248, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(cor.x, cor.y, cor.w, 16);
        ctx.restore();
        return;
      }

      const jitterY = cor.state === 'shearing' ? Math.sin(timeSec * 55) * 2.5 : 0;
      ctx.save();
      ctx.translate(0, jitterY);

      const grad = ctx.createLinearGradient(0, cor.y, 0, cor.y + 22);
      grad.addColorStop(0, cor.state === 'shearing' ? '#ffe5c4' : '#eefaff');
      grad.addColorStop(0.55, cor.state === 'shearing' ? '#f5b851' : '#8fdbf7');
      grad.addColorStop(1, '#2a6f9c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(cor.x, cor.y, cor.w, 18, 6);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cor.x + 3, cor.y, cor.w - 6, 3);

      // Hanging snow cornice underside teeth
      ctx.fillStyle = 'rgba(198, 242, 255, 0.75)';
      for (let sx = cor.x + 12; sx < cor.x + cor.w - 14; sx += 22) {
        ctx.beginPath();
        ctx.moveTo(sx - 5, cor.y + 18);
        ctx.lineTo(sx + 5, cor.y + 18);
        ctx.lineTo(sx, cor.y + 27);
        ctx.closePath();
        ctx.fill();
      }

      if (cor.state === 'shearing') {
        ctx.fillStyle = '#ffd447';
        ctx.font = 'bold 9px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SHEARING!', cor.x + cor.w * 0.5, cor.y - 6);
      }
      ctx.restore();
    }

    _drawObstacle(ctx, o, timeSec) {
      if (o.kind === 'movingIce') {
        const cx = o.x + o.w * 0.5;
        const cy = o.top + o.h * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.shadowColor = '#56e8ff';
        ctx.shadowBlur = 12;

        // Jagged gliding cryo-ice cluster
        const grad = ctx.createLinearGradient(0, -o.h * 0.5, 0, o.h * 0.5);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, '#68ecff');
        grad.addColorStop(1, '#1a5e8f');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -o.h * 0.55);
        ctx.lineTo(o.w * 0.5, -2);
        ctx.lineTo(o.w * 0.32, o.h * 0.48);
        ctx.lineTo(-o.w * 0.32, o.h * 0.48);
        ctx.lineTo(-o.w * 0.5, -2);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (o.kind === 'snowball') {
        const cx = o.x + o.w * 0.5;
        const cy = o.top + o.h * 0.5;
        const r = o.w * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(o.spin || 0);

        const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.65, '#baeaff');
        grad.addColorStop(1, '#4ea3d1');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.58, 0.2, 2.2);
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (o.kind === 'block') {
        const grad = ctx.createLinearGradient(0, o.top, 0, o.y);
        grad.addColorStop(0, '#8fe2ff');
        grad.addColorStop(1, '#1e5f8f');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(o.x, o.top, o.w, o.h, 5);
        ctx.fill();

        ctx.strokeStyle = 'rgba(225, 248, 255, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#e6f8ff';
        ctx.beginPath();
        ctx.roundRect(o.x - 1, o.top, o.w + 2, 7, 4);
        ctx.fill();
        return;
      }

      const spikes = 3;
      const stepW = o.w / spikes;
      ctx.save();
      const shimmerAlpha = 0.16 + Math.sin(timeSec * 4) * 0.06;
      ctx.fillStyle = `rgba(130, 232, 255, ${shimmerAlpha})`;
      ctx.fillRect(o.x, o.top + 4, o.w, o.h - 4);
      for (let i = 0; i < spikes; i++) {
        const sx = o.x + i * stepW;
        const grad = ctx.createLinearGradient(sx, o.top, sx, o.y);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, '#7de7ff');
        grad.addColorStop(1, '#1a5d8a');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sx + 1, o.y);
        ctx.lineTo(sx + stepW * 0.5, o.top);
        ctx.lineTo(sx + stepW - 1, o.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  global.CBP = global.CBP || {};
  global.CBP.GlacierWorld = GlacierWorld;
})(window);
