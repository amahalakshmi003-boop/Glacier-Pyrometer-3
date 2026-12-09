/**
 * Glacier terrain, crevasse bridges, alpine parallax backdrop,
 * snow particles, and collectibles for Crevasse Bridge Pyrometer.
 */
(function (global) {
  'use strict';

  const { CONFIG } = global.CBP;

  function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  class GlacierWorld {
    constructor(sectorIndex) {
      this.sectorIndex = sectorIndex;
      this.sector = CONFIG.SECTORS[Math.min(sectorIndex, CONFIG.SECTORS.length - 1)];
      this.platforms = [];
      this.bridges = [];
      this.pickups = [];
      this.icicles = [];
      this.snowflakes = [];
      this.peaks = [];
      this.beacon = null;
      this.windTimer = 0;
      this.windActive = false;
      this.windDirection = -1;

      this._generateTerrain();
      this._generateBackdrop();
      this._initSnow();
    }

    _generateTerrain() {
      const rand = seededRand(104729 + this.sectorIndex * 7919);
      const baseGround = CONFIG.GROUND_Y;
      let cursorX = -200;
      let currentY = baseGround;

      // Safe starting ice shelf
      const startWidth = 660;
      this.platforms.push({
        x: cursorX,
        y: currentY,
        w: startWidth,
        h: 360,
        tempC: -18.4
      });
      cursorX += startWidth;

      // Introductory visible weak snow bridge in Sector 1
      if (this.sectorIndex === 0) {
        const introBridgeW = 140;
        this.bridges.push({
          id: 'b_intro',
          x: cursorX,
          y: currentY,
          w: introBridgeW,
          h: 24,
          hidden: false,
          scanned: false,
          state: 'fragile', // fragile | frozen | collapsed
          crackProgress: 0,
          freezeTimer: 0,
          tempC: -2.2,
          critical: false
        });
        this.pickups.push({
          x: cursorX + introBridgeW * 0.5,
          y: currentY - 68,
          type: 'core',
          collected: false,
          bobOffset: rand() * Math.PI * 2
        });
        cursorX += introBridgeW;

        const nextW = 360;
        this.platforms.push({
          x: cursorX,
          y: currentY,
          w: nextW,
          h: 360,
          tempC: -17.9
        });
        this.pickups.push({
          x: cursorX + 180,
          y: currentY - 46,
          type: 'cryo',
          collected: false,
          bobOffset: rand() * Math.PI * 2
        });
        cursorX += nextW;
      }

      let bridgeCounter = 0;
      while (cursorX < this.sector.length - 420) {
        const isBridge = rand() < this.sector.bridgeRatio;
        const gapWidth = isBridge
          ? Math.round(115 + rand() * 95)
          : Math.round(95 + rand() * 75);

        if (isBridge) {
          const isHidden = rand() < this.sector.hiddenBridgeChance;
          const isCritical = rand() < 0.35 + this.sectorIndex * 0.12;
          this.bridges.push({
            id: 'b_' + bridgeCounter++,
            x: cursorX,
            y: currentY,
            w: gapWidth,
            h: 24,
            hidden: isHidden,
            scanned: false,
            state: 'fragile',
            crackProgress: 0,
            freezeTimer: 0,
            tempC: isCritical ? -(0.8 + rand() * 0.9) : -(1.9 + rand() * 1.4),
            critical: isCritical
          });

          if (rand() < 0.65) {
            this.pickups.push({
              x: cursorX + gapWidth * 0.5,
              y: currentY - 64,
              type: rand() < 0.32 ? 'cryo' : 'core',
              collected: false,
              bobOffset: rand() * Math.PI * 2
            });
          }
        } else {
          // Open crevasse: place a reward above the jump arc
          if (rand() < 0.7) {
            this.pickups.push({
              x: cursorX + gapWidth * 0.5,
              y: currentY - 92,
              type: 'core',
              collected: false,
              bobOffset: rand() * Math.PI * 2
            });
          }
        }

        cursorX += gapWidth;

        // Next solid glacier shelf
        const heightDelta = (rand() - 0.5) * 64;
        currentY = Math.max(415, Math.min(545, currentY + heightDelta));
        const platW = Math.round(230 + rand() * 240);

        this.platforms.push({
          x: cursorX,
          y: currentY,
          w: platW,
          h: 400,
          tempC: -(16.5 + rand() * 4.5)
        });

        // Place occasional Cryo-Cell on longer platforms
        if (platW > 300 && rand() < 0.55) {
          this.pickups.push({
            x: cursorX + platW * 0.5,
            y: currentY - 42,
            type: rand() < 0.5 ? 'cryo' : 'core',
            collected: false,
            bobOffset: rand() * Math.PI * 2
          });
        }

        // Overhead icicle hazard in later sectors
        if (this.sector.icicleRate > 0 && rand() < this.sector.icicleRate) {
          this.icicles.push({
            x: cursorX + platW * (0.3 + rand() * 0.4),
            y: 64,
            startY: 64,
            vy: 0,
            state: 'hanging', // hanging | shaking | falling | shattered
            triggerDist: 170,
            shakeTimer: 0
          });
        }

        cursorX += platW;
      }

      // Final Research Beacon shelf
      const finalWidth = 650;
      this.platforms.push({
        x: cursorX,
        y: baseGround,
        w: finalWidth,
        h: 400,
        tempC: -19.2
      });

      this.beacon = {
        x: cursorX + 220,
        y: baseGround,
        pulse: 0,
        reached: false
      };

      this.worldEndX = cursorX + finalWidth;
    }

    _generateBackdrop() {
      const rand = seededRand(991 + this.sectorIndex * 313);
      const layerSpecs = [
        { count: 14, baseH: 250, amp: 140, color: CONFIG.THEME.PEAK_FAR, parallax: 0.14 },
        { count: 16, baseH: 330, amp: 110, color: CONFIG.THEME.PEAK_MID, parallax: 0.28 },
        { count: 18, baseH: 405, amp: 85, color: CONFIG.THEME.PEAK_NEAR, parallax: 0.45 }
      ];

      this.peaks = layerSpecs.map((spec) => {
        const points = [];
        const span = 2600;
        const step = span / spec.count;
        for (let i = 0; i <= spec.count; i++) {
          points.push({
            x: i * step,
            y: spec.baseH - rand() * spec.amp
          });
        }
        return { ...spec, span, points };
      });
    }

    _initSnow() {
      for (let i = 0; i < 95; i++) {
        this.snowflakes.push({
          x: Math.random() * CONFIG.VIRTUAL_WIDTH,
          y: Math.random() * CONFIG.VIRTUAL_HEIGHT,
          r: 1.2 + Math.random() * 2.6,
          speedY: 28 + Math.random() * 52,
          speedX: -18 - Math.random() * 24,
          alpha: 0.25 + Math.random() * 0.55
        });
      }
    }

    update(dt, playerX) {
      // Wind gusts in Sectors II & III
      if (this.sector.windStrength > 0) {
        this.windTimer += dt;
        const cycle = this.windTimer % 9.5;
        this.windActive = cycle > 5.5;
      } else {
        this.windActive = false;
      }

      const windPush = this.windActive ? this.sector.windStrength * this.windDirection : 0;

      // Update snow particles
      for (const flake of this.snowflakes) {
        flake.x += (flake.speedX + windPush * 2.4) * dt;
        flake.y += flake.speedY * dt;
        if (flake.x < -10) flake.x = CONFIG.VIRTUAL_WIDTH + 10;
        if (flake.x > CONFIG.VIRTUAL_WIDTH + 10) flake.x = -10;
        if (flake.y > CONFIG.VIRTUAL_HEIGHT + 10) {
          flake.y = -10;
          flake.x = Math.random() * CONFIG.VIRTUAL_WIDTH;
        }
      }

      // Update bridges (freeze timers)
      for (const bridge of this.bridges) {
        if (bridge.state === 'frozen') {
          bridge.freezeTimer -= dt;
          if (bridge.freezeTimer <= 0) {
            bridge.state = 'fragile';
            bridge.crackProgress = 0;
          }
        }
      }

      // Update pickups bobbing
      for (const item of this.pickups) {
        if (!item.collected) {
          item.bobOffset += dt * 3.2;
        }
      }

      // Update hanging icicles
      for (const ic of this.icicles) {
        if (ic.state === 'hanging') {
          if (Math.abs(playerX - ic.x) < ic.triggerDist) {
            ic.state = 'shaking';
            ic.shakeTimer = 0.55;
          }
        } else if (ic.state === 'shaking') {
          ic.shakeTimer -= dt;
          if (ic.shakeTimer <= 0) {
            ic.state = 'falling';
            ic.vy = 90;
          }
        } else if (ic.state === 'falling') {
          ic.vy += CONFIG.GRAVITY * 0.68 * dt;
          ic.y += ic.vy * dt;
          const surfaceY = this.getSurfaceYAt(ic.x);
          if (surfaceY !== null && ic.y >= surfaceY) {
            ic.state = 'shattered';
          } else if (ic.y > CONFIG.VIRTUAL_HEIGHT + 80) {
            ic.state = 'shattered';
          }
        }
      }

      if (this.beacon) {
        this.beacon.pulse += dt * 3;
      }
    }

    getCurrentWindForce() {
      return this.windActive ? this.sector.windStrength * this.windDirection : 0;
    }

    getSurfaceYAt(x) {
      for (const p of this.platforms) {
        if (x >= p.x && x <= p.x + p.w) return p.y;
      }
      for (const b of this.bridges) {
        if (b.state !== 'collapsed' && x >= b.x && x <= b.x + b.w) return b.y;
      }
      return null;
    }

    renderBackdrop(ctx, cameraX, timeSec) {
      const W = CONFIG.VIRTUAL_WIDTH;
      const H = CONFIG.VIRTUAL_HEIGHT;

      // Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, CONFIG.THEME.SKY_TOP);
      skyGrad.addColorStop(0.52, CONFIG.THEME.SKY_MID);
      skyGrad.addColorStop(1, CONFIG.THEME.SKY_BOTTOM);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle polar aurora ribbons
      ctx.save();
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        const baseY = 105 + i * 48;
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= W; x += 40) {
          const wave = Math.sin(x * 0.006 + timeSec * (0.4 + i * 0.2) + i) * 26;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(W, baseY + 120);
        ctx.lineTo(0, baseY + 120);
        ctx.closePath();
        const aurGrad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 120);
        aurGrad.addColorStop(0, i === 0 ? CONFIG.THEME.AURORA_A : CONFIG.THEME.AURORA_B);
        aurGrad.addColorStop(1, 'rgba(10, 34, 57, 0)');
        ctx.fillStyle = aurGrad;
        ctx.fill();
      }
      ctx.restore();

      // Parallax alpine mountain ridges
      for (const layer of this.peaks) {
        const offset = (cameraX * layer.parallax) % layer.span;
        ctx.fillStyle = layer.color;
        for (let repeat = -1; repeat <= 1; repeat++) {
          const baseX = -offset + repeat * layer.span;
          ctx.beginPath();
          ctx.moveTo(baseX, H);
          for (const pt of layer.points) {
            ctx.lineTo(baseX + pt.x, pt.y);
          }
          ctx.lineTo(baseX + layer.span, H);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Glacial horizon mist
      const mistGrad = ctx.createLinearGradient(0, 340, 0, H);
      mistGrad.addColorStop(0, 'rgba(168, 230, 255, 0)');
      mistGrad.addColorStop(1, 'rgba(130, 212, 248, 0.14)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, 340, W, H - 340);
    }

    renderWorld(ctx, cameraX, timeSec) {
      const viewLeft = cameraX - 120;
      const viewRight = cameraX + CONFIG.VIRTUAL_WIDTH + 120;

      // Render solid glacier platforms
      for (const p of this.platforms) {
        if (p.x + p.w < viewLeft || p.x > viewRight) continue;
        this._drawGlacierBlock(ctx, p.x, p.y, p.w, p.h);
      }

      // Render snow bridges over crevasses
      for (const b of this.bridges) {
        if (b.x + b.w < viewLeft || b.x > viewRight) continue;
        this._drawBridge(ctx, b, timeSec);
      }

      // Render Research Beacon
      if (this.beacon && this.beacon.x > viewLeft && this.beacon.x < viewRight) {
        this._drawBeacon(ctx, this.beacon);
      }

      // Render Collectibles
      for (const item of this.pickups) {
        if (item.collected || item.x < viewLeft || item.x > viewRight) continue;
        this._drawPickup(ctx, item);
      }

      // Render Icicles
      for (const ic of this.icicles) {
        if (ic.state === 'shattered' || ic.x < viewLeft || ic.x > viewRight) continue;
        this._drawIcicle(ctx, ic, timeSec);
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
        ctx.fillStyle = 'rgba(180, 235, 255, 0.08)';
        ctx.fillRect(0, 0, CONFIG.VIRTUAL_WIDTH, CONFIG.VIRTUAL_HEIGHT);
      }
      ctx.restore();
    }

    _drawGlacierBlock(ctx, x, y, w, h) {
      const grad = ctx.createLinearGradient(0, y, 0, y + 260);
      grad.addColorStop(0, CONFIG.THEME.ICE_BODY_TOP);
      grad.addColorStop(0.45, CONFIG.THEME.ICE_BODY_MID);
      grad.addColorStop(1, CONFIG.THEME.ICE_BODY_DEEP);

      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Subtle diagonal ice facets
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      for (let fx = x + 16; fx < x + w - 40; fx += 85) {
        ctx.beginPath();
        ctx.moveTo(fx, y + 16);
        ctx.lineTo(fx + 38, y + 16);
        ctx.lineTo(fx + 14, y + 140);
        ctx.lineTo(fx - 12, y + 140);
        ctx.closePath();
        ctx.fill();
      }

      // Snow crust top
      ctx.fillStyle = CONFIG.THEME.ICE_SURFACE;
      ctx.fillRect(x, y, w, 14);
      ctx.fillStyle = CONFIG.THEME.ICE_TOP_EDGE;
      ctx.fillRect(x, y, w, 4);
    }

    _drawBridge(ctx, b, timeSec) {
      if (b.state === 'collapsed') {
        // Broken snow shards at crevasse edges
        ctx.fillStyle = 'rgba(207, 239, 255, 0.5)';
        ctx.fillRect(b.x, b.y, 12, 8);
        ctx.fillRect(b.x + b.w - 12, b.y, 12, 8);
        return;
      }

      // Draw deep crevasse abyss shadow underneath bridge
      const abyssGrad = ctx.createLinearGradient(0, b.y + 12, 0, b.y + 240);
      abyssGrad.addColorStop(0, 'rgba(3, 14, 28, 0.9)');
      abyssGrad.addColorStop(1, 'rgba(2, 9, 18, 0.98)');
      ctx.fillStyle = abyssGrad;
      ctx.fillRect(b.x + 2, b.y + 12, b.w - 4, 250);

      if (b.state === 'frozen') {
        // Cryo-fused solid crystalline bridge
        ctx.fillStyle = 'rgba(110, 243, 255, 0.92)';
        ctx.fillRect(b.x, b.y, b.w, 16);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(b.x, b.y, b.w, 4);

        // Crystalline lattice struts
        ctx.strokeStyle = 'rgba(180, 252, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let sx = b.x + 10; sx < b.x + b.w - 10; sx += 24) {
          ctx.moveTo(sx, b.y + 4);
          ctx.lineTo(sx + 12, b.y + 20);
          ctx.lineTo(sx + 24, b.y + 4);
        }
        ctx.stroke();

        // Remaining freeze bar
        const ratio = Math.max(0, b.freezeTimer / CONFIG.BRIDGE.REINFORCE_DURATION);
        ctx.fillStyle = 'rgba(86, 232, 255, 0.9)';
        ctx.fillRect(b.x + 6, b.y + 22, (b.w - 12) * ratio, 3);
        return;
      }

      // Fragile bridge: if hidden & unscanned, disguise top crust as normal snow!
      const isRevealed = !b.hidden || b.scanned || b.crackProgress > 0;
      if (!isRevealed) {
        ctx.fillStyle = CONFIG.THEME.ICE_SURFACE;
        ctx.fillRect(b.x, b.y, b.w, 14);
        ctx.fillStyle = CONFIG.THEME.ICE_TOP_EDGE;
        ctx.fillRect(b.x, b.y, b.w, 4);
        // Very faint ice-rim hint below
        ctx.fillStyle = 'rgba(72, 168, 219, 0.35)';
        ctx.fillRect(b.x, b.y + 14, b.w, 8);
        return;
      }

      // Revealed fragile or critical snow bridge
      const jitterY = b.crackProgress > 0 ? Math.sin(timeSec * 55) * 2.5 : 0;
      const fillColor = b.critical ? CONFIG.THEME.BRIDGE_CRITICAL : CONFIG.THEME.BRIDGE_WEAK;

      ctx.save();
      ctx.translate(0, jitterY);
      ctx.fillStyle = CONFIG.THEME.ICE_SURFACE;
      ctx.fillRect(b.x, b.y, b.w, 12);

      // Thermal warning underline / fracture dashes
      ctx.fillStyle = fillColor;
      ctx.fillRect(b.x, b.y + 12, b.w, 6);

      // Fracture lines
      ctx.strokeStyle = '#092238';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const cracks = 4 + Math.floor(b.crackProgress * 5);
      for (let i = 1; i <= cracks; i++) {
        const cx = b.x + (b.w / (cracks + 1)) * i;
        ctx.moveTo(cx, b.y);
        ctx.lineTo(cx - 5, b.y + 9);
        ctx.lineTo(cx + 4, b.y + 18);
      }
      ctx.stroke();

      // Thermal badge above scanned bridge
      if (b.scanned) {
        ctx.fillStyle = 'rgba(6, 20, 35, 0.85)';
        ctx.fillRect(b.x + b.w * 0.5 - 38, b.y - 26, 76, 18);
        ctx.strokeStyle = fillColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x + b.w * 0.5 - 38, b.y - 26, 76, 18);
        ctx.fillStyle = fillColor;
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${b.tempC.toFixed(1)}°C`, b.x + b.w * 0.5, b.y - 13);
      }
      ctx.restore();
    }

    _drawPickup(ctx, item) {
      const bobY = item.y + Math.sin(item.bobOffset) * 6;
      ctx.save();
      ctx.translate(item.x, bobY);

      if (item.type === 'cryo') {
        // Cryo-cell canister
        ctx.shadowColor = '#4cc9f0';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#0d3150';
        ctx.strokeStyle = '#6ef3ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-10, -13, 20, 26, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#6ef3ff';
        ctx.fillRect(-5, -6, 10, 12);
      } else {
        // Thermal Data Core crystal
        ctx.shadowColor = '#90f7ff';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#8ef5ff';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(11, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(-11, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 7);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawIcicle(ctx, ic, timeSec) {
      const shakeX = ic.state === 'shaking' ? Math.sin(timeSec * 65) * 3 : 0;
      ctx.save();
      ctx.translate(ic.x + shakeX, ic.y);

      // Ice anchor rock at ceiling if hanging
      if (ic.state === 'hanging' || ic.state === 'shaking') {
        ctx.fillStyle = '#1b4f78';
        ctx.beginPath();
        ctx.moveTo(-26, -64);
        ctx.lineTo(26, -64);
        ctx.lineTo(14, 0);
        ctx.lineTo(-14, 0);
        ctx.closePath();
        ctx.fill();
      }

      const grad = ctx.createLinearGradient(0, 0, 0, 44);
      grad.addColorStop(0, '#dff6ff');
      grad.addColorStop(1, '#58c4f6');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 44);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    _drawBeacon(ctx, beacon) {
      const pulseR = 18 + Math.sin(beacon.pulse) * 6;
      ctx.save();
      ctx.translate(beacon.x, beacon.y);

      // Base pad
      ctx.fillStyle = '#1a496f';
      ctx.fillRect(-34, -10, 68, 10);

      // Mast
      ctx.fillStyle = '#bfe9ff';
      ctx.fillRect(-5, -110, 10, 100);
      ctx.fillStyle = '#4cc9f0';
      ctx.fillRect(-20, -75, 40, 6);

      // Glowing beacon dish
      ctx.shadowColor = '#6ef3ff';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#90f7ff';
      ctx.beginPath();
      ctx.arc(0, -118, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(110, 243, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -118, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      // Label
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d9f4ff';
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OUTPOST BEACON', 0, -142);

      ctx.restore();
    }
  }

  global.CBP = global.CBP || {};
  global.CBP.GlacierWorld = GlacierWorld;
})(window);
