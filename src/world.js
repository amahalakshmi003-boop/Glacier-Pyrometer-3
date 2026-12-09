/**
 * Alpine Icefield Environment & Visual Renderer for Crevasse Bridge Pyrometer.
 * Renders:
 * - Alpine icefield background (sky, stars, aurora, parallax peaks, glacial mist, snow)
 * - Snow-covered platforms (faceted glacier bodies, sculpted snow caps, hanging icicles)
 * - Deep crevasses (jagged chasm walls, abyssal gradient, rising mist)
 * - Ice bridges connecting platforms (solid / melting / brittle / collapsed + thermal conduits)
 * - Kiln stations (insulated alpine furnace, glowing ember chamber, exhaust steam, valve lever)
 * - Crevasse-bridge pyrometer assemblies (gantry mast, scanning laser, live °C readout bezel)
 * - Fragile glowing cores (containment pedestal, rotating bioluminescent crystal, fracture rings)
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

      // Deep-clone mutable level objects
      this.platforms = this.level.platforms.map((p) => ({ ...p }));
      this.bridges = this.level.bridges.map((b) => ({
        ...b,
        state: this.classifyBridgeTemp(b.tempC), // solid | melting | brittle | collapsed
        crackProgress: 0,
        hovered: false,
        pulseFlash: 0
      }));
      this.kilns = this.level.kilns.map((k) => ({
        ...k,
        links: k.links.map((l) => ({ ...l })),
        steamTimer: 0,
        steamPuffs: [],
        nearPlayer: false
      }));
      this.cores = this.level.cores.map((c, idx) => ({
        ...c,
        collected: false,
        phase: idx * 1.3
      }));
      this.pickups = this.level.pickups.map((p, idx) => ({
        ...p,
        collected: false,
        phase: idx * 1.7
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
      this.meltDrops = [];
      this.floatingTexts = [];
      this.windTimer = 0;
      this.windActive = false;

      this._buildCrevasses();
      this._buildBackdrop();
      this._initSnowAndStars();
    }

    classifyBridgeTemp(tempC) {
      if (tempC > CONFIG.THERMAL.SOLID_MAX) return 'melting';
      if (tempC < CONFIG.THERMAL.SOLID_MIN) return 'brittle';
      return 'solid';
    }

    shiftBridgeTemp(bridge, deltaC) {
      if (!bridge || bridge.state === 'collapsed') return false;
      bridge.tempC = Math.max(
        CONFIG.THERMAL.MIN_TEMP,
        Math.min(CONFIG.THERMAL.MAX_TEMP, bridge.tempC + deltaC)
      );
      bridge.state = this.classifyBridgeTemp(bridge.tempC);
      bridge.crackProgress = 0;
      bridge.pulseFlash = 1;
      return true;
    }

    toggleKiln(kiln) {
      if (!kiln) return;
      kiln.active = !kiln.active;
      const sign = kiln.active ? 1 : -1;
      for (const link of kiln.links) {
        const bridge = this.bridges.find((b) => b.id === link.bridgeId);
        if (bridge && bridge.state !== 'collapsed') {
          this.shiftBridgeTemp(bridge, link.deltaC * sign);
        }
      }
    }

    areAllCoresCollected() {
      return this.cores.every((c) => c.collected);
    }

    spawnFloatingText(x, y, text, color = '#90f7ff') {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.05,
        maxLife: 1.05
      });
    }

    getInteractiveAt(worldX, worldY) {
      // Check Kiln Stations first
      for (const k of this.kilns) {
        if (worldX >= k.x - 36 && worldX <= k.x + 36 && worldY >= k.y - 84 && worldY <= k.y + 8) {
          return { type: 'kiln', ref: k };
        }
      }

      // Check Bridges and their Crevasse-Bridge Pyrometer Assemblies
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
          return { type: 'bridge', ref: b };
        }
      }

      // Check Outpost Beacon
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

    _buildCrevasses() {
      for (let i = 0; i < this.platforms.length - 1; i++) {
        const left = this.platforms[i];
        const right = this.platforms[i + 1];
        if (right.x > left.x + left.w) {
          this.crevasses.push({
            x: left.x + left.w,
            w: right.x - (left.x + left.w),
            leftY: left.y,
            rightY: right.y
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
          points.push({
            x: i * step,
            y: spec.baseH - rand() * spec.amp
          });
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

    update(dt, playerCenterX, playerCenterY) {
      if (this.level.windStrength > 0) {
        this.windTimer += dt;
        this.windActive = (this.windTimer % 9) > 5.2;
      } else {
        this.windActive = false;
      }

      const windPush = this.getCurrentWindForce();

      // Snow particles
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

      // Bridge flash decay & melt droplets
      for (const b of this.bridges) {
        if (b.pulseFlash > 0) b.pulseFlash = Math.max(0, b.pulseFlash - dt * 2.5);
        if (b.state === 'melting' && Math.random() < dt * 4.5) {
          this.meltDrops.push({
            x: b.x + 16 + Math.random() * (b.w - 32),
            y: b.y + 18,
            vy: 40,
            life: 0.9
          });
        }
      }

      for (let i = this.meltDrops.length - 1; i >= 0; i--) {
        const d = this.meltDrops[i];
        d.vy += 420 * dt;
        d.y += d.vy * dt;
        d.life -= dt;
        if (d.life <= 0) this.meltDrops.splice(i, 1);
      }

      // Kilns: steam puffs & proximity check
      for (const k of this.kilns) {
        k.nearPlayer =
          Math.abs(playerCenterX - k.x) < 62 && Math.abs(playerCenterY - (k.y - 34)) < 70;
        k.steamTimer += dt;
        if (k.steamTimer > (k.active ? 0.22 : 0.48)) {
          k.steamTimer = 0;
          k.steamPuffs.push({
            x: k.x + 18 + (Math.random() - 0.5) * 6,
            y: k.y - 74,
            r: 4 + Math.random() * 4,
            vy: -26 - Math.random() * 14,
            vx: windPush * 0.35 + (Math.random() - 0.5) * 8,
            life: 1.1,
            maxLife: 1.1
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

      // Fragile glowing cores & pickups animation
      for (const c of this.cores) {
        if (!c.collected) c.phase += dt * 2.4;
      }
      for (const p of this.pickups) {
        if (!p.collected) p.phase += dt * 3;
      }

      this.beacon.unlocked = this.areAllCoresCollected();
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

      // 1. Alpine Icefield Sky Gradient
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, CONFIG.THEME.SKY_TOP);
      sky.addColorStop(0.55, CONFIG.THEME.SKY_MID);
      sky.addColorStop(1, CONFIG.THEME.SKY_BOTTOM);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Faint polar stars
      for (const s of this.stars) {
        const a = 0.28 + 0.35 * Math.sin(timeSec * 1.5 + s.twinkle);
        ctx.fillStyle = `rgba(218, 245, 255, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Undulating Polar Aurora ribbons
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

      // Parallax alpine mountain silhouettes with moonlit snow ridges
      for (let li = 0; li < this.peaks.length; li++) {
        const layer = this.peaks[li];
        const offset = (cameraX * layer.parallax) % layer.span;
        for (let repeat = -1; repeat <= 1; repeat++) {
          const baseX = -offset + repeat * layer.span;
          ctx.fillStyle = layer.color;
          ctx.beginPath();
          ctx.moveTo(baseX, H);
          for (const pt of layer.points) {
            ctx.lineTo(baseX + pt.x, pt.y);
          }
          ctx.lineTo(baseX + layer.span, H);
          ctx.closePath();
          ctx.fill();

          // Subtle icy ridge highlight along sunlit mountain slopes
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

      // Glacial horizon mist
      const mist = ctx.createLinearGradient(0, 360, 0, H);
      mist.addColorStop(0, 'rgba(168, 230, 255, 0)');
      mist.addColorStop(1, 'rgba(124, 206, 246, 0.16)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 360, W, H - 360);
    }

    renderWorld(ctx, cameraX, timeSec) {
      const viewLeft = cameraX - 160;
      const viewRight = cameraX + CONFIG.VIRTUAL_WIDTH + 160;

      // 2. Deep Crevasses (drawn behind platform walls and bridges)
      for (const c of this.crevasses) {
        if (c.x + c.w < viewLeft || c.x > viewRight) continue;
        this._drawDeepCrevasse(ctx, c, timeSec);
      }

      // 3. Thermal Conduits connecting Kilns to Pyrometer Assemblies / Bridges
      this._drawThermalConduits(ctx, timeSec);

      // 4. Snow-Covered Platforms
      for (const p of this.platforms) {
        if (p.x + p.w < viewLeft || p.x > viewRight) continue;
        this._drawSnowPlatform(ctx, p);
      }

      // 4b. Glacial Obstacles (Ice Blocks & Frost Spikes)
      for (const o of this.obstacles) {
        if (o.x + o.w < viewLeft || o.x > viewRight) continue;
        this._drawObstacle(ctx, o, timeSec);
      }

      // 5. Ice Bridges & Crevasse-Bridge Pyrometer Assemblies
      for (const b of this.bridges) {
        if (b.x + b.w < viewLeft || b.x > viewRight) continue;
        this._drawIceBridge(ctx, b, timeSec);
        this._drawPyrometerAssembly(ctx, b, timeSec);
      }

      // Meltwater droplets
      ctx.fillStyle = 'rgba(255, 198, 122, 0.85)';
      for (const d of this.meltDrops) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 6. Kiln Stations
      for (const k of this.kilns) {
        if (k.x < viewLeft || k.x > viewRight) continue;
        this._drawKilnStation(ctx, k, timeSec);
      }

      // 7. Fragile Glowing Cores
      for (const c of this.cores) {
        if (c.collected || c.x < viewLeft || c.x > viewRight) continue;
        this._drawFragileCore(ctx, c, timeSec);
      }

      // Cryo pickups
      for (const item of this.pickups) {
        if (item.collected || item.x < viewLeft || item.x > viewRight) continue;
        this._drawCryoPickup(ctx, item);
      }

      // Outpost Extraction Beacon
      if (this.beacon.x > viewLeft && this.beacon.x < viewRight) {
        this._drawOutpostBeacon(ctx, this.beacon);
      }

      // World-space floating thermal feedback popups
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
      const topY = Math.min(c.leftY, c.rightY) + 12;
      const H = CONFIG.VIRTUAL_HEIGHT + 40;

      // Abyssal core gradient
      const abyss = ctx.createLinearGradient(0, topY, 0, H);
      abyss.addColorStop(0, 'rgba(9, 32, 56, 0.72)');
      abyss.addColorStop(0.45, 'rgba(4, 15, 29, 0.94)');
      abyss.addColorStop(1, CONFIG.THEME.CREVASSE_ABYSS);
      ctx.fillStyle = abyss;
      ctx.fillRect(c.x - 4, topY, c.w + 8, H - topY);

      // Jagged inward glacial walls
      ctx.fillStyle = CONFIG.THEME.CREVASSE_WALL;
      ctx.beginPath();
      ctx.moveTo(c.x, c.leftY + 14);
      ctx.lineTo(c.x + 22, c.leftY + 85);
      ctx.lineTo(c.x + 12, c.leftY + 150);
      ctx.lineTo(c.x + 32, H);
      ctx.lineTo(c.x - 4, H);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(c.x + c.w, c.rightY + 14);
      ctx.lineTo(c.x + c.w - 22, c.rightY + 90);
      ctx.lineTo(c.x + c.w - 10, c.rightY + 165);
      ctx.lineTo(c.x + c.w - 30, H);
      ctx.lineTo(c.x + c.w + 4, H);
      ctx.closePath();
      ctx.fill();

      // Subtle rising abyssal mist wisps
      const mistWave = Math.sin(timeSec * 1.4 + c.x * 0.02) * 8;
      const mistGrad = ctx.createLinearGradient(0, H - 150, 0, H);
      mistGrad.addColorStop(0, 'rgba(72, 180, 232, 0)');
      mistGrad.addColorStop(1, 'rgba(86, 212, 255, 0.18)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(c.x + 8, H - 140 + mistWave, c.w - 16, 150);
    }

    _drawSnowPlatform(ctx, p) {
      // Main translucent glacier ice cliff body
      const iceGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      iceGrad.addColorStop(0, CONFIG.THEME.ICE_BODY_TOP);
      iceGrad.addColorStop(0.38, CONFIG.THEME.ICE_BODY_MID);
      iceGrad.addColorStop(1, CONFIG.THEME.ICE_BODY_DEEP);
      ctx.fillStyle = iceGrad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Faceted crystalline ice striations inside cliff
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

      // Subtle edge bevel shadows on left & right walls
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(p.x, p.y + 14, 4, p.h - 14);
      ctx.fillStyle = 'rgba(4, 17, 32, 0.25)';
      ctx.fillRect(p.x + p.w - 5, p.y + 14, 5, p.h - 14);

      // Decorative glacial icicles along cliff face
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

      // Sculpted snow cap with rounded overhangs
      ctx.fillStyle = CONFIG.THEME.ICE_SNOW_SHADOW;
      ctx.beginPath();
      ctx.roundRect(p.x - 3, p.y, p.w + 6, 20, 6);
      ctx.fill();

      ctx.fillStyle = CONFIG.THEME.ICE_SURFACE;
      ctx.beginPath();
      ctx.roundRect(p.x - 3, p.y, p.w + 6, 14, 6);
      ctx.fill();

      // Crisp bright top snow rim
      ctx.fillStyle = CONFIG.THEME.ICE_TOP_EDGE;
      ctx.fillRect(p.x + 2, p.y, p.w - 4, 4);
    }

    _drawThermalConduits(ctx, timeSec) {
      ctx.save();
      for (const k of this.kilns) {
        for (const link of k.links) {
          const b = this.bridges.find((item) => item.id === link.bridgeId);
          if (!b) continue;

          const startX = k.x;
          const startY = k.y + 12;
          const endX = b.pyrometerSide === 'right' ? b.x + b.w + 18 : b.x - 18;
          const endY = b.y + 8;
          const midY = Math.max(startY, endY) + 26;

          ctx.strokeStyle = k.active ? 'rgba(255, 178, 92, 0.72)' : 'rgba(92, 204, 245, 0.38)';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -timeSec * (k.active ? 28 : 10);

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
      // Anchor sockets on both platform rims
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
        // Tempered solid crystalline ice bridge
        const grad = ctx.createLinearGradient(0, b.y, 0, b.y + 22);
        grad.addColorStop(0, '#c8f8ff');
        grad.addColorStop(0.5, CONFIG.THEME.BRIDGE_SOLID);
        grad.addColorStop(1, '#2687ba');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, 20, 4);
        ctx.fill();

        // Internal diamond crystal trusses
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
      } else if (b.state === 'melting') {
        // Overheated / melting amber slush span
        const grad = ctx.createLinearGradient(0, b.y, 0, b.y + 20);
        grad.addColorStop(0, '#ffe3b3');
        grad.addColorStop(0.55, CONFIG.THEME.BRIDGE_MELT);
        grad.addColorStop(1, '#9c5221');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y + 2, b.w, 16, 5);
        ctx.fill();

        // Melting warning cracks
        ctx.strokeStyle = 'rgba(70, 26, 8, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let cx = b.x + 24; cx < b.x + b.w - 18; cx += 32) {
          ctx.moveTo(cx, b.y + 2);
          ctx.lineTo(cx - 5, b.y + 10);
          ctx.lineTo(cx + 4, b.y + 17);
        }
        ctx.stroke();
      } else {
        // Cryo-brittle over-frozen span
        const grad = ctx.createLinearGradient(0, b.y, 0, b.y + 20);
        grad.addColorStop(0, '#eef4ff');
        grad.addColorStop(0.5, CONFIG.THEME.BRIDGE_BRITTLE);
        grad.addColorStop(1, '#687ab8');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, 18, 3);
        ctx.fill();

        // Jagged cryogenic stress fractures
        ctx.strokeStyle = '#334685';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let cx = b.x + 18; cx < b.x + b.w - 14; cx += 26) {
          ctx.moveTo(cx, b.y);
          ctx.lineTo(cx + 6, b.y + 9);
          ctx.lineTo(cx - 4, b.y + 18);
        }
        ctx.stroke();
      }

      // Highlight outline when targeted by player's pyrometer or after pulse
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

      let stateColor = '#56e8ff';
      let stateTag = 'SOLID';
      if (b.state === 'melting') {
        stateColor = '#ffad4c';
        stateTag = 'MELT';
      } else if (b.state === 'brittle') {
        stateColor = '#b9c9ff';
        stateTag = 'BRITTLE';
      } else if (b.state === 'collapsed') {
        stateColor = '#ff6b6b';
        stateTag = 'VOID';
      }

      ctx.save();
      // Tripod / Gantry post anchored on platform edge
      ctx.strokeStyle = '#79c6e8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mountX - 8, mountY);
      ctx.lineTo(mountX, mountY - 38);
      ctx.lineTo(mountX + 8, mountY);
      ctx.stroke();

      // Optical sensor head
      ctx.fillStyle = '#143857';
      ctx.strokeStyle = stateColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(mountX - 11, mountY - 50, 22, 14, 4);
      ctx.fill();
      ctx.stroke();

      // Optical lens emitter
      ctx.fillStyle = stateColor;
      ctx.beginPath();
      ctx.arc(mountX + dir * 9, mountY - 43, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Live Measurement Laser aimed at bridge center
      if (b.state !== 'collapsed') {
        const targetX = b.x + b.w * 0.5 + Math.sin(timeSec * 2.2 + b.x) * 18;
        const targetY = b.y + 3;
        ctx.strokeStyle = stateColor;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(mountX + dir * 10, mountY - 43);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // Floating Digital Thermal Readout Display above gantry
      const boxX = mountX - 34;
      const boxY = mountY - 88;
      ctx.fillStyle = 'rgba(5, 19, 34, 0.9)';
      ctx.strokeStyle = stateColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 68, 30, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(b.tempC)}°C`, mountX, boxY + 13);

      ctx.fillStyle = stateColor;
      ctx.font = 'bold 9px "Segoe UI", sans-serif';
      ctx.fillText(stateTag, mountX, boxY + 25);
      ctx.restore();
    }

    _drawKilnStation(ctx, k, timeSec) {
      ctx.save();

      // Rising warm steam puffs from chimney
      for (const p of k.steamPuffs) {
        const alpha = (p.life / p.maxLife) * 0.42;
        ctx.fillStyle = k.active
          ? `rgba(255, 214, 165, ${alpha})`
          : `rgba(186, 232, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(k.x, k.y);

      // Exhaust chimney stack
      ctx.fillStyle = '#18364f';
      ctx.strokeStyle = '#6eb8db';
      ctx.lineWidth = 1.5;
      ctx.fillRect(12, -74, 12, 34);
      ctx.strokeRect(12, -74, 12, 34);
      ctx.fillStyle = '#89d4f5';
      ctx.fillRect(10, -77, 16, 4);

      // Heavy snow-anchored base plinth
      ctx.fillStyle = '#102940';
      ctx.beginPath();
      ctx.roundRect(-28, -10, 56, 10, 3);
      ctx.fill();

      // Insulated dome kiln chamber
      ctx.fillStyle = CONFIG.THEME.KILN_BODY;
      ctx.strokeStyle = k.active ? '#ffba66' : CONFIG.THEME.KILN_TRIM;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-22, -52, 44, 42, [16, 16, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Ribbed cooling/thermal rings
      ctx.fillStyle = 'rgba(130, 212, 248, 0.28)';
      ctx.fillRect(-20, -40, 40, 3);
      ctx.fillRect(-20, -18, 40, 3);

      // Glowing ember viewport window
      const emberPulse = 0.78 + Math.sin(timeSec * (k.active ? 8 : 3)) * 0.2;
      ctx.shadowColor = k.active ? '#ff9d3b' : '#4cc9f0';
      ctx.shadowBlur = k.active ? 18 : 10;
      ctx.fillStyle = k.active
        ? `rgba(255, 174, 82, ${emberPulse})`
        : `rgba(90, 224, 255, ${emberPulse * 0.85})`;
      ctx.beginPath();
      ctx.arc(0, -29, 9, Math.PI, 0);
      ctx.lineTo(9, -22);
      ctx.lineTo(-9, -22);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      // Valve lever on side
      ctx.strokeStyle = '#d6f2ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-22, -26);
      ctx.lineTo(-31, k.active ? -38 : -16);
      ctx.stroke();
      ctx.fillStyle = k.active ? '#ffb35c' : '#56e8ff';
      ctx.beginPath();
      ctx.arc(-31, k.active ? -38 : -16, 4, 0, Math.PI * 2);
      ctx.fill();

      // Interactive prompt when explorer is close
      if (k.nearPlayer) {
        ctx.fillStyle = 'rgba(5, 18, 32, 0.9)';
        ctx.strokeStyle = '#7fe8ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-48, -104, 96, 22, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        const label = k.links.length > 0 ? '[E] TOGGLE KILN' : '[E] RECHARGE WARM';
        ctx.fillText(label, 0, -89);
      }
      ctx.restore();
    }

    _drawFragileCore(ctx, c, timeSec) {
      const floatY = Math.sin(c.phase) * 5;
      ctx.save();
      ctx.translate(c.x, c.y);

      // Snow-mounted containment pedestal
      ctx.fillStyle = '#163f63';
      ctx.strokeStyle = '#73d6f7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-16, 48);
      ctx.lineTo(16, 48);
      ctx.lineTo(10, 34);
      ctx.lineTo(-10, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pedestal emitter glow
      ctx.fillStyle = 'rgba(110, 243, 255, 0.45)';
      ctx.fillRect(-8, 32, 16, 3);

      // Levitating Fragile Glowing Core
      ctx.translate(0, floatY);

      // Outer delicate frost ring
      ctx.save();
      ctx.rotate(timeSec * 0.9 + c.phase);
      ctx.strokeStyle = 'rgba(142, 249, 255, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Core aura
      ctx.shadowColor = '#74f5ff';
      ctx.shadowBlur = 20;
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
      coreGrad.addColorStop(0, '#ffffff');
      coreGrad.addColorStop(0.55, CONFIG.THEME.CORE_CYAN);
      coreGrad.addColorStop(1, 'rgba(68, 198, 245, 0.4)');
      ctx.fillStyle = coreGrad;

      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      // Fragile hairline fracture facets inside crystal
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

    _drawCryoPickup(ctx, item) {
      const bobY = item.y + Math.sin(item.phase) * 5;
      ctx.save();
      ctx.translate(item.x, bobY);
      ctx.shadowColor = '#56e8ff';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#0e3252';
      ctx.strokeStyle = '#7cf3ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-9, -12, 18, 24, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#7cf3ff';
      ctx.fillRect(-4, -5, 8, 10);
      ctx.restore();
    }

    _drawOutpostBeacon(ctx, beacon) {
      const unlocked = beacon.unlocked;
      const color = unlocked ? '#72f7ff' : '#658aa6';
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
        ctx.strokeStyle = 'rgba(114, 247, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -114, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = unlocked ? '#e6fbff' : '#8cb3cc';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(unlocked ? 'BEACON ACTIVE' : 'CORES LOCKED', 0, -136);
      ctx.restore();
    }

    _drawObstacle(ctx, o, timeSec) {
      if (o.kind === 'block') {
        // Solid glacial ice step/boulder with snow cap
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

        // Snow top crust
        ctx.fillStyle = '#e6f8ff';
        ctx.beginPath();
        ctx.roundRect(o.x - 1, o.top, o.w + 2, 7, 4);
        ctx.fill();
        return;
      }

      // Jagged Frost Spikes hazard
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
