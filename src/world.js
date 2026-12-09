/**
 * Alpine Icefield Environment, Kiln-Zone Color Matching Logic, Overheating Risk,
 * and Fragile Core Protection Renderer for Crevasse Bridge Pyrometer.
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
        targetColor: 'blue',
        connectedColor: null,
        zoneMatched: false,
        crackProgress: 0,
        hovered: false,
        pulseFlash: 0
      }));

      this.kilns = this.level.kilns.map((k) => ({
        ...k,
        zones: k.zones.map((z) => ({ ...z })),
        overheatRisk: 0, // 0..100
        tempC: CONFIG.KILN.STANDBY_TEMP_C,
        regulated: false,
        steamTimer: 0,
        steamPuffs: [],
        nearPlayer: false
      }));

      this.cores = this.level.cores.map((c, idx) => ({
        ...c,
        collected: false,
        melted: false,
        melting: false,
        integrity: 100,
        phase: idx * 1.3
      }));

      this.obstacles = (this.level.obstacles || []).map((o) => ({
        ...o,
        top: o.y - o.h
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

      this._syncBridgesFromKilns();
      this._buildCrevasses();
      this._buildBackdrop();
      this._initSnowAndStars();
    }

    _syncBridgesFromKilns() {
      for (const k of this.kilns) {
        let allMatched = true;
        let mismatchCount = 0;

        for (const z of k.zones) {
          const matched = z.connectedColor !== null && z.connectedColor === z.targetColor;
          z.matched = matched;
          if (!matched) {
            allMatched = false;
            if (z.connectedColor !== null) mismatchCount += 1;
          }

          if (z.bridgeId) {
            const b = this.bridges.find((item) => item.id === z.bridgeId);
            if (b) {
              b.targetColor = z.targetColor;
              b.connectedColor = z.connectedColor;
              b.zoneMatched = matched;
              if (b.state !== 'collapsed') {
                b.state = matched ? 'solid' : 'unstable';
                b.crackProgress = 0;
                b.tempC = matched
                  ? CONFIG.KILN.REGULATED_TEMP_C
                  : z.connectedColor
                  ? Math.round(14 + k.overheatRisk * 0.35)
                  : CONFIG.KILN.STANDBY_TEMP_C;
              }
            }
          }
        }

        k.regulated = allMatched;
        k.mismatchCount = mismatchCount;
      }
    }

    connectFilamentToZone(kiln, zone, color) {
      if (!kiln || !zone) return { ok: false, reason: 'NO ZONE SELECTED' };
      if (zone.connectedColor === color) {
        return {
          ok: false,
          reason: `${zone.label} ALREADY SET TO ${color.toUpperCase()}`
        };
      }

      zone.connectedColor = color;
      this._syncBridgesFromKilns();

      if (zone.bridgeId) {
        const b = this.bridges.find((item) => item.id === zone.bridgeId);
        if (b) b.pulseFlash = 1;
      }

      if (zone.matched) {
        return {
          ok: true,
          matched: true,
          message: `${zone.label} MATCHED (${color.toUpperCase()}) · REGULATED`
        };
      }

      // Incorrect combination increases overheating risk immediately
      kiln.overheatRisk = Math.min(100, kiln.overheatRisk + CONFIG.KILN.MISMATCH_SPIKE);
      return {
        ok: true,
        matched: false,
        message: `${zone.label} MISMATCH — OVERHEAT RISK RISING!`
      };
    }

    rotateKilnConnections(kiln) {
      if (!kiln || kiln.zones.length === 0) return { ok: false, reason: 'NO KILN ZONES' };

      if (kiln.zones.length >= 2) {
        // Rotate connected colors across all zones in this Kiln manifold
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
        // Single-zone Kiln: rotate through Red -> Blue -> Green -> Yellow
        const z = kiln.zones[0];
        const order = CONFIG.PYROMETER.COLOR_ORDER;
        const idx = order.indexOf(z.connectedColor);
        z.connectedColor = order[(idx + 1) % order.length];
      }

      this._syncBridgesFromKilns();
      for (const z of kiln.zones) {
        if (z.bridgeId) {
          const b = this.bridges.find((item) => item.id === z.bridgeId);
          if (b) b.pulseFlash = 1;
        }
        if (z.connectedColor !== null && !z.matched) {
          kiln.overheatRisk = Math.min(100, kiln.overheatRisk + CONFIG.KILN.MISMATCH_SPIKE * 0.6);
        }
      }

      return {
        ok: true,
        regulated: kiln.regulated,
        message: kiln.regulated
          ? 'FILAMENTS ROTATED · KILN REGULATED!'
          : 'FILAMENTS ROTATED · CHECK TARGET COLORS'
      };
    }

    areAllCoresCollected() {
      return this.cores.every((c) => c.collected);
    }

    areAllKilnsRegulated() {
      return this.kilns.every((k) => k.regulated);
    }

    getMaxOverheatRisk() {
      let max = 0;
      for (const k of this.kilns) {
        if (k.overheatRisk > max) max = k.overheatRisk;
      }
      return max;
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
      // 1. Check specific Kiln Zone slots & Rotate Hub on each Kiln Station
      for (const k of this.kilns) {
        const zoneCount = k.zones.length;
        const startX = k.x - ((zoneCount - 1) * 44) * 0.5;
        for (let i = 0; i < zoneCount; i++) {
          const zx = startX + i * 44;
          const zy = k.y - 96;
          if (Math.hypot(worldX - zx, worldY - zy) <= 20) {
            return { type: 'kilnZone', kiln: k, zone: k.zones[i] };
          }
        }

        // Kiln body or Rotate button -> rotates connections or targets first unmatched zone
        if (worldX >= k.x - 36 && worldX <= k.x + 36 && worldY >= k.y - 76 && worldY <= k.y + 8) {
          return { type: 'kiln', kiln: k };
        }
      }

      // 2. Check Bridges and Crevasse-Bridge Pyrometer Assemblies (linked to a Kiln Zone!)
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

      // 3. Check Outpost Beacon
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
          if (z.bridgeId === bridgeId) return { kiln: k, zone: z };
        }
      }
      return null;
    }

    _buildCrevasses() {
      for (let i = 0; i < this.platforms.length - 1; i++) {
        const left = this.platforms[i];
        const right = this.platforms[i + 1];
        if (right.x > left.x + left.w) {
          this.crevasses.push({
            x: left.x + left.w,
            w: right.x - (left.x + left.w),
            leftY: left.y,
            rightY: left.y === right.y ? right.y : Math.min(left.y, right.y),
            lY: left.y,
            rY: right.y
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
      for (let i = 0; i < 95; i++) {
        this.snowflakes.push({
          x: Math.random() * CONFIG.VIRTUAL_WIDTH,
          y: Math.random() * CONFIG.VIRTUAL_HEIGHT,
          r: 1.2 + Math.random() * 2.4,
          speedY: 26 + Math.random() * 44,
          speedX: -14 - Math.random() * 20,
          alpha: 0.22 + Math.random() * 0.52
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
      for (const flake of this.snowflakes) {
        flake.x += (flake.speedX + windPush * 2.2) * dt;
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
      }

      // Kiln overheating simulation & steam puffs
      for (const k of this.kilns) {
        k.nearPlayer =
          Math.abs(playerCenterX - k.x) < 76 && Math.abs(playerCenterY - (k.y - 34)) < 85;

        if (isGameplayActive) {
          if (k.regulated) {
            k.overheatRisk = Math.max(0, k.overheatRisk - CONFIG.KILN.HEAT_COOL_REGULATED * dt);
          } else if (k.mismatchCount > 0) {
            k.overheatRisk = Math.min(
              100,
              k.overheatRisk + k.mismatchCount * CONFIG.KILN.HEAT_RISE_PER_MISMATCH * dt
            );
          }
        }

        k.tempC = k.regulated
          ? CONFIG.KILN.REGULATED_TEMP_C
          : Math.round(CONFIG.KILN.STANDBY_TEMP_C + (k.overheatRisk / 100) * CONFIG.KILN.OVERHEAT_TEMP_C);

        k.steamTimer += dt;
        if (k.steamTimer > (k.overheatRisk > 50 ? 0.16 : 0.42)) {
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

      // Protect Fragile Glowing Cores from melting when their Kiln overheats
      for (const c of this.cores) {
        if (c.collected || c.melted) continue;
        c.phase += dt * 2.4;

        if (isGameplayActive) {
          const linkedKiln = this.kilns.find((k) => k.id === c.kilnId);
          if (linkedKiln && !linkedKiln.regulated && linkedKiln.overheatRisk >= 85) {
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

    renderBackdrop(ctx, cameraX, timeSec) {
      const W = CONFIG.VIRTUAL_WIDTH;
      const H = CONFIG.VIRTUAL_HEIGHT;

      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, CONFIG.THEME.SKY_TOP);
      sky.addColorStop(0.55, CONFIG.THEME.SKY_MID);
      sky.addColorStop(1, CONFIG.THEME.SKY_BOTTOM);
      ctx.fillStyle = sky;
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

        const aurGrad = ctx.createLinearGradient(0, baseY - 25, 0, baseY + 115);
        aurGrad.addColorStop(0, i === 0 ? CONFIG.THEME.AURORA_A : CONFIG.THEME.AURORA_B);
        aurGrad.addColorStop(1, 'rgba(10, 38, 68, 0)');
        ctx.fillStyle = aurGrad;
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

      const mist = ctx.createLinearGradient(0, 360, 0, H);
      mist.addColorStop(0, 'rgba(168, 230, 255, 0)');
      mist.addColorStop(1, 'rgba(124, 206, 246, 0.16)');
      ctx.fillStyle = mist;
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

    renderSnowOverlay(ctx) {
      ctx.save();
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
          if (!z.bridgeId) continue;
          const b = this.bridges.find((item) => item.id === z.bridgeId);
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
      } else {
        const isMismatch = b.connectedColor !== null;
        const grad = ctx.createLinearGradient(0, b.y, 0, b.y + 20);
        grad.addColorStop(0, isMismatch ? '#ffd8b0' : '#d5ecfa');
        grad.addColorStop(0.55, isMismatch ? '#ff8b4a' : '#7ba6c4');
        grad.addColorStop(1, isMismatch ? '#8a3519' : '#3a5d78');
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

      let stateColor = '#7fc2e8';
      let stateTag = 'UNLINKED';
      if (b.state === 'collapsed') {
        stateColor = '#ff6b6b';
        stateTag = 'COLLAPSED';
      } else if (b.zoneMatched) {
        stateColor = '#4ce89f';
        stateTag = '✓ SOLID';
      } else if (b.connectedColor) {
        stateColor = '#ff6b6b';
        stateTag = '✕ MISMATCH';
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

      // Pyrometer Target & Status Readout Bezel
      const boxX = mountX - 38;
      const boxY = mountY - 92;
      ctx.fillStyle = 'rgba(5, 19, 34, 0.92)';
      ctx.strokeStyle = stateColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 76, 34, 6);
      ctx.fill();
      ctx.stroke();

      // Target swatch dot + temperature
      ctx.fillStyle = targetMeta.color;
      ctx.beginPath();
      ctx.arc(boxX + 12, boxY + 11, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${b.tempC}°C`, boxX + 22, boxY + 15);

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
          k.overheatRisk > 50
            ? `rgba(255, 145, 92, ${alpha})`
            : `rgba(186, 232, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(k.x, k.y);

      // Exhaust chimney
      ctx.fillStyle = '#18364f';
      ctx.strokeStyle = k.regulated ? '#4ce89f' : '#6eb8db';
      ctx.lineWidth = 1.5;
      ctx.fillRect(14, -72, 11, 32);
      ctx.strokeRect(14, -72, 11, 32);

      // Base plinth
      ctx.fillStyle = '#102940';
      ctx.beginPath();
      ctx.roundRect(-30, -10, 60, 10, 3);
      ctx.fill();

      // Insulated dome Kiln housing
      const borderCol = k.regulated
        ? '#4ce89f'
        : k.overheatRisk > 60
        ? '#ff5a6e'
        : CONFIG.THEME.KILN_TRIM;
      ctx.fillStyle = CONFIG.THEME.KILN_BODY;
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-24, -52, 48, 42, [16, 16, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Glowing ember viewport
      const pulse = 0.78 + Math.sin(timeSec * (k.overheatRisk > 40 ? 9 : 3)) * 0.2;
      ctx.fillStyle = k.regulated
        ? `rgba(76, 232, 159, ${pulse})`
        : k.mismatchCount > 0
        ? `rgba(255, 90, 110, ${pulse})`
        : `rgba(86, 212, 255, ${pulse * 0.8})`;
      ctx.beginPath();
      ctx.arc(0, -30, 9, Math.PI, 0);
      ctx.lineTo(9, -22);
      ctx.lineTo(-9, -22);
      ctx.closePath();
      ctx.fill();

      // Overheat Risk Gauge Bar on Kiln front
      ctx.fillStyle = 'rgba(4, 14, 24, 0.9)';
      ctx.fillRect(-18, -16, 36, 5);
      const heatW = Math.round((k.overheatRisk / 100) * 36);
      ctx.fillStyle =
        k.overheatRisk > 75 ? '#ff5a6e' : k.overheatRisk > 35 ? '#ffd447' : '#4ce89f';
      ctx.fillRect(-18, -16, heatW, 5);

      // Kiln Zone Target-vs-Connected Color Sockets above Kiln
      const zCount = k.zones.length;
      const startX = -((zCount - 1) * 44) * 0.5;
      for (let i = 0; i < zCount; i++) {
        const z = k.zones[i];
        const zx = startX + i * 44;
        const zy = -96;
        const targetMeta = CONFIG.PYROMETER.FILAMENTS[z.targetColor];
        const connMeta = z.connectedColor ? CONFIG.PYROMETER.FILAMENTS[z.connectedColor] : null;

        // Wire stem to zone socket
        ctx.strokeStyle = z.matched ? '#4ce89f' : '#659bbf';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(zx * 0.5, -52);
        ctx.lineTo(zx, zy + 16);
        ctx.stroke();

        // Outer Target Color Ring
        ctx.fillStyle = '#081b2e';
        ctx.strokeStyle = targetMeta.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(zx, zy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner Connected Filament Core
        if (connMeta) {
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

        // Match / Mismatch Status Badge
        if (z.matched) {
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

        // Zone label + Target Color hint
        ctx.fillStyle = '#d8f4ff';
        ctx.font = 'bold 9px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${z.label}:${targetMeta.label}`, zx, zy + 26);
      }

      if (k.nearPlayer) {
        ctx.fillStyle = 'rgba(5, 18, 32, 0.92)';
        ctx.strokeStyle = '#7fe8ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-64, -138, 128, 20, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('[E] APPLY  ·  [F] ROTATE', 0, -125);
      }
      ctx.restore();
    }

    _drawFragileCore(ctx, c, timeSec) {
      const floatY = Math.sin(c.phase) * 5;
      ctx.save();
      ctx.translate(c.x, c.y);

      // Containment pedestal
      ctx.fillStyle = '#163f63';
      ctx.strokeStyle = c.melting ? '#ff6b6b' : '#73d6f7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-16, 48);
      ctx.lineTo(16, 48);
      ctx.lineTo(10, 34);
      ctx.lineTo(-10, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Core Melt Protection Bar when threatened
      if (c.melting || c.integrity < 99) {
        ctx.fillStyle = 'rgba(8, 22, 36, 0.9)';
        ctx.fillRect(-18, 24, 36, 5);
        ctx.fillStyle = c.integrity < 45 ? '#ff5a6e' : '#ffd447';
        ctx.fillRect(-18, 24, Math.round((c.integrity / 100) * 36), 5);

        ctx.fillStyle = '#ff9885';
        ctx.font = 'bold 9px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MELTING!', 0, -25);
      }

      ctx.translate(0, floatY);

      ctx.save();
      ctx.rotate(timeSec * 0.9 + c.phase);
      ctx.strokeStyle = c.melting ? 'rgba(255, 110, 110, 0.85)' : 'rgba(142, 249, 255, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const glowCol = c.melting ? '#ff7066' : '#74f5ff';
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 20;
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
      ctx.shadowBlur = 0;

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

    _drawObstacle(ctx, o, timeSec) {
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
      ctx.shadowColor = 'rgba(130, 232, 255, 0.5)';
      ctx.shadowBlur = 8 + Math.sin(timeSec * 4) * 3;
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
