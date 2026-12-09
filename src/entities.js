/**
 * Player explorer, filament-colored Thermal Pyrometer beam,
 * collision detection (platforms, bridges, obstacles), and particle effects.
 */
(function (global) {
  'use strict';

  const { CONFIG } = global.CBP;

  class Explorer {
    constructor(x, y, cryoCharges, warmCharges) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.w = CONFIG.PLAYER.WIDTH;
      this.h = CONFIG.PLAYER.HEIGHT;
      this.facing = 1;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.integrity = CONFIG.PLAYER.MAX_INTEGRITY;
      this.cryoCharges = cryoCharges;
      this.warmCharges = warmCharges;
      this.activeFilament = 'cryo'; // 'cryo' | 'warm' | 'probe'
      this.invulnTimer = 0;
      this.walkCycle = 0;
      this.aimAngle = 0.25;
      this.lastSafeX = x;
      this.lastSafeY = y;
      this.standingBridge = null;

      this.pyrometerReading = {
        tempC: -14,
        label: 'SOLID GLACIER ICE',
        status: 'safe',
        hitX: x + 150,
        hitY: y + 40,
        targetBridge: null
      };
    }

    queueJump() {
      this.jumpBufferTimer = 0.12;
    }

    update(dt, input, world, sound, particles) {
      if (this.invulnTimer > 0) this.invulnTimer -= dt;

      let moveDir = 0;
      if (input.left) moveDir -= 1;
      if (input.right) moveDir += 1;

      if (moveDir !== 0) {
        this.facing = moveDir;
        this.vx += moveDir * CONFIG.PLAYER.ACCEL * dt;
        const maxSpeed = CONFIG.PLAYER.MOVE_SPEED;
        if (this.vx > maxSpeed) this.vx = maxSpeed;
        if (this.vx < -maxSpeed) this.vx = -maxSpeed;
      } else {
        const drop = CONFIG.PLAYER.FRICTION * dt;
        if (Math.abs(this.vx) <= drop) this.vx = 0;
        else this.vx -= Math.sign(this.vx) * drop;
      }

      const windForce = world.getCurrentWindForce();
      if (windForce !== 0) {
        this.vx += windForce * 1.45 * dt;
      }

      if (this.onGround) this.coyoteTimer = 0.1;
      else this.coyoteTimer -= dt;

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer -= dt;
        if (this.coyoteTimer > 0) {
          this.vy = CONFIG.PLAYER.JUMP_VELOCITY;
          this.onGround = false;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          sound.playJump();
          particles.spawnSnowBurst(this.x + this.w * 0.5, this.y + this.h, 7);
        }
      }

      this.vy = Math.min(CONFIG.MAX_FALL_SPEED, this.vy + CONFIG.GRAVITY * dt);

      // --- Horizontal Move & Solid Collisions (Platforms + Solid Ice Block Obstacles) ---
      this.x += this.vx * dt;
      if (this.x < 8) {
        this.x = 8;
        this.vx = 0;
      }
      if (this.x + this.w > world.worldEndX - 8) {
        this.x = world.worldEndX - 8 - this.w;
        this.vx = 0;
      }

      for (const p of world.platforms) {
        if (
          this.y + this.h > p.y + 10 &&
          this.y < p.y + p.h &&
          this.x + this.w > p.x &&
          this.x < p.x + p.w
        ) {
          if (this.vx > 0) {
            this.x = p.x - this.w;
            this.vx = 0;
          } else if (this.vx < 0) {
            this.x = p.x + p.w;
            this.vx = 0;
          }
        }
      }

      for (const o of world.obstacles) {
        if (o.kind !== 'block') continue;
        if (
          this.y + this.h > o.top + 6 &&
          this.y < o.y &&
          this.x + this.w > o.x &&
          this.x < o.x + o.w
        ) {
          if (this.vx > 0) {
            this.x = o.x - this.w;
            this.vx = 0;
          } else if (this.vx < 0) {
            this.x = o.x + o.w;
            this.vx = 0;
          }
        }
      }

      // --- Vertical Move & Landing Collisions (Platforms, Ice Blocks, Ice Bridges) ---
      const prevBottom = this.y + this.h;
      const prevTop = this.y;
      this.y += this.vy * dt;
      this.onGround = false;
      this.standingBridge = null;

      if (this.vy >= 0) {
        const leftFoot = this.x + 5;
        const rightFoot = this.x + this.w - 5;

        // Solid Ice Block Obstacles (higher priority if standing on top)
        for (const o of world.obstacles) {
          if (o.kind !== 'block') continue;
          if (rightFoot > o.x && leftFoot < o.x + o.w) {
            if (prevBottom <= o.top + 12 && this.y + this.h >= o.top) {
              this.y = o.top - this.h;
              this.vy = 0;
              this.onGround = true;
              break;
            }
          }
        }

        // Snow-Covered Platforms
        if (!this.onGround) {
          for (const p of world.platforms) {
            if (rightFoot > p.x && leftFoot < p.x + p.w) {
              if (prevBottom <= p.y + 15 && this.y + this.h >= p.y) {
                this.y = p.y - this.h;
                this.vy = 0;
                this.onGround = true;
                this.lastSafeX = Math.max(p.x + 16, Math.min(this.x, p.x + p.w - this.w - 16));
                this.lastSafeY = p.y - this.h;
                break;
              }
            }
          }
        }

        // Ice Bridges
        if (!this.onGround) {
          for (const b of world.bridges) {
            if (b.state === 'collapsed') continue;
            if (rightFoot > b.x && leftFoot < b.x + b.w) {
              if (prevBottom <= b.y + 15 && this.y + this.h >= b.y) {
                this.y = b.y - this.h;
                this.vy = 0;
                this.onGround = true;
                this.standingBridge = b;
                break;
              }
            }
          }
        }
      } else {
        // Upward ceiling check against platform overhangs
        for (const p of world.platforms) {
          if (this.x + this.w > p.x + 4 && this.x < p.x + p.w - 4) {
            if (prevTop >= p.y + p.h && this.y < p.y + p.h) {
              this.y = p.y + p.h;
              this.vy = 0;
              break;
            }
          }
        }
      }

      // Unstable (melting or brittle) bridge fractures underfoot
      if (this.standingBridge && this.standingBridge.state !== 'solid') {
        const b = this.standingBridge;
        b.crackProgress += dt / CONFIG.BRIDGE.CRACK_TIME_UNSTABLE;
        if (Math.random() < 0.4) {
          particles.spawnSnowBurst(this.x + this.w * 0.5, b.y + 6, 2);
        }
        if (b.crackProgress >= 1) {
          b.state = 'collapsed';
          this.onGround = false;
          this.standingBridge = null;
          sound.playIceCrack();
          particles.spawnIceShards(b.x + b.w * 0.5, b.y + 8, 16);
          world.spawnFloatingText(b.x + b.w * 0.5, b.y - 18, 'BRIDGE COLLAPSED! [R] RESET', '#ff8080');
        }
      }

      if (this.onGround && Math.abs(this.vx) > 18) this.walkCycle += dt * 11;
      else this.walkCycle = 0;

      this._updatePyrometer(input, world);
    }

    checkSpikeCollision(world) {
      if (this.invulnTimer > 0) return null;
      // Forgiving inner player hitbox vs frost spikes
      const px1 = this.x + 6;
      const py1 = this.y + 8;
      const px2 = this.x + this.w - 6;
      const py2 = this.y + this.h - 2;

      for (const o of world.obstacles) {
        if (o.kind !== 'spikes') continue;
        const ox1 = o.x + 4;
        const oy1 = o.top + 5;
        const ox2 = o.x + o.w - 4;
        const oy2 = o.y;
        if (px2 > ox1 && px1 < ox2 && py2 > oy1 && py1 < oy2) {
          return o;
        }
      }
      return null;
    }

    _updatePyrometer(input, world) {
      for (const b of world.bridges) b.hovered = false;

      const originX = this.x + this.w * 0.5 + this.facing * 10;
      const originY = this.y + 18;

      if (input.pointerActive) {
        const dx = input.pointerWorldX - originX;
        const dy = input.pointerWorldY - originY;
        this.aimAngle = Math.atan2(dy, dx);
        if (Math.abs(dx) > 12) this.facing = dx >= 0 ? 1 : -1;
      } else {
        this.aimAngle = this.facing >= 0 ? 0.28 : Math.PI - 0.28;
      }

      const dirX = Math.cos(this.aimAngle);
      const dirY = Math.sin(this.aimAngle);
      const maxRange = CONFIG.PYROMETER.RANGE;

      let hitX = originX + dirX * maxRange;
      let hitY = originY + dirY * maxRange;
      let hitSurface = null;
      let hitBridge = null;

      const step = 10;
      for (let d = 18; d <= maxRange; d += step) {
        const px = originX + dirX * d;
        const py = originY + dirY * d;

        for (const p of world.platforms) {
          if (px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h) {
            hitX = px;
            hitY = p.y;
            hitSurface = p;
            break;
          }
        }
        if (hitSurface) break;

        for (const b of world.bridges) {
          if (b.state !== 'collapsed' && px >= b.x && px <= b.x + b.w && py >= b.y - 4 && py <= b.y + 24) {
            hitX = px;
            hitY = b.y;
            hitBridge = b;
            b.hovered = true;
            break;
          }
        }
        if (hitBridge) break;
      }

      if (hitBridge) {
        const statusMap = {
          solid: { label: 'TEMPERED BRIDGE (SAFE)', status: 'safe' },
          melting: { label: 'MELTING BRIDGE (COOL!)', status: 'warning' },
          brittle: { label: 'BRITTLE BRIDGE (WARM!)', status: 'brittle' }
        };
        const meta = statusMap[hitBridge.state] || statusMap.solid;
        this.pyrometerReading = {
          tempC: hitBridge.tempC,
          label: meta.label,
          status: meta.status,
          hitX,
          hitY,
          targetBridge: hitBridge
        };
      } else if (hitSurface) {
        this.pyrometerReading = {
          tempC: -14,
          label: 'SOLID GLACIER ICE',
          status: 'safe',
          hitX,
          hitY,
          targetBridge: null
        };
      } else {
        this.pyrometerReading = {
          tempC: -28,
          label: 'DEEP CREVASSE',
          status: 'void',
          hitX,
          hitY,
          targetBridge: null
        };
      }
    }

    applyThermalPulse(mode, world, sound, particles, explicitTarget = null) {
      let target = explicitTarget || this.pyrometerReading.targetBridge;
      if (!target) {
        const px = this.x + this.w * 0.5;
        let closestDist = 290;
        for (const b of world.bridges) {
          const dist = Math.abs(b.x + b.w * 0.5 - px);
          if (dist < closestDist) {
            closestDist = dist;
            target = b;
          }
        }
      }

      if (!target) {
        sound.playInvalid();
        return { ok: false, message: 'AIM AT AN ICE BRIDGE OR ASSEMBLY' };
      }

      if (target.state === 'collapsed') {
        sound.playInvalid();
        world.spawnFloatingText(target.x + target.w * 0.5, target.y - 20, 'COLLAPSED — PRESS [R]', '#ff8080');
        return { ok: false, message: 'BRIDGE COLLAPSED — PRESS [R] TO RESET' };
      }

      // Inspect / Frost White filament: zero cost diagnostic scan
      if (mode === 'probe') {
        const msg =
          target.state === 'solid'
            ? `SAFE (${Math.round(target.tempC)}°C)`
            : target.state === 'melting'
            ? `TOO WARM (${Math.round(target.tempC)}°C) — USE CYAN`
            : `TOO COLD (${Math.round(target.tempC)}°C) — USE AMBER`;
        const col = target.state === 'solid' ? '#68ecff' : target.state === 'melting' ? '#ffad4c' : '#c5d8ff';
        const originX = this.x + this.w * 0.5 + this.facing * 12;
        const originY = this.y + 18;
        particles.spawnBeam(originX, originY, target.x + target.w * 0.5, target.y + 8, '#e8f9ff');
        world.spawnFloatingText(target.x + target.w * 0.5, target.y - 22, msg, col);
        sound.playSelect();
        return { ok: true, isProbe: true, message: msg };
      }

      // Prevent invalid/wasteful thermal shifts
      if (mode === 'cryo') {
        if (this.cryoCharges <= 0) {
          sound.playInvalid();
          world.spawnFloatingText(this.x + this.w * 0.5, this.y - 16, 'NO CRYO CHARGES', '#ff8080');
          return { ok: false, message: 'NO CRYO CHARGES LEFT' };
        }
        if (target.tempC < CONFIG.THERMAL.SOLID_MIN) {
          sound.playInvalid();
          world.spawnFloatingText(target.x + target.w * 0.5, target.y - 22, 'ALREADY BRITTLE — USE AMBER', '#c5d8ff');
          return { ok: false, message: 'ALREADY BELOW -18°C — USE WARM FILAMENT' };
        }
      } else if (mode === 'warm') {
        if (this.warmCharges <= 0) {
          sound.playInvalid();
          world.spawnFloatingText(this.x + this.w * 0.5, this.y - 16, 'RECHARGE AT KILN', '#ffad4c');
          return { ok: false, message: 'NO WARM CHARGES — RECHARGE AT A KILN' };
        }
        if (target.tempC > CONFIG.THERMAL.SOLID_MAX) {
          sound.playInvalid();
          world.spawnFloatingText(target.x + target.w * 0.5, target.y - 22, 'ALREADY MELTING — USE CYAN', '#ffad4c');
          return { ok: false, message: 'ALREADY ABOVE -6°C — USE CRYO FILAMENT' };
        }
      }

      const delta = mode === 'cryo' ? -CONFIG.THERMAL.STEP_DELTA : CONFIG.THERMAL.STEP_DELTA;
      world.shiftBridgeTemp(target, delta);

      if (mode === 'cryo') this.cryoCharges -= 1;
      else this.warmCharges -= 1;

      const originX = this.x + this.w * 0.5 + this.facing * 12;
      const originY = this.y + 18;
      const color = mode === 'cryo' ? '#7ff7ff' : '#ffb85c';
      const deltaLabel = `${delta > 0 ? '+' : ''}${delta}°C → ${Math.round(target.tempC)}°C`;

      particles.spawnBeam(originX, originY, target.x + target.w * 0.5, target.y + 8, color);
      particles.spawnIceShards(target.x + target.w * 0.5, target.y + 8, 12, color);
      world.spawnFloatingText(target.x + target.w * 0.5, target.y - 24, deltaLabel, color);
      sound.playCryoPulse();

      return { ok: true, isProbe: false, message: `BRIDGE TEMPERED (${Math.round(target.tempC)}°C)` };
    }

    render(ctx) {
      const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0;
      if (blink) return;

      this._renderPyrometerBeam(ctx);

      const cx = this.x + this.w * 0.5;
      const cy = this.y + this.h * 0.5;
      const legSwing = Math.sin(this.walkCycle) * 7;
      const filament = CONFIG.PYROMETER.FILAMENTS[this.activeFilament] || CONFIG.PYROMETER.FILAMENTS.cryo;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(this.facing, 1);

      // Thermal pack
      ctx.fillStyle = '#0e3352';
      ctx.strokeStyle = filament.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-15, -11, 9, 23, 3);
      ctx.fill();
      ctx.stroke();

      // Boots
      ctx.strokeStyle = '#0b2238';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, 10);
      ctx.lineTo(-4 + legSwing, 23);
      ctx.moveTo(5, 10);
      ctx.lineTo(5 - legSwing, 23);
      ctx.stroke();

      // Parka torso
      ctx.fillStyle = '#1f7bb8';
      ctx.beginPath();
      ctx.roundRect(-10, -10, 20, 23, 6);
      ctx.fill();

      ctx.fillStyle = '#9cf5ff';
      ctx.fillRect(-8, 0, 16, 4);

      // Helmet & visor
      ctx.fillStyle = '#e5f6ff';
      ctx.beginPath();
      ctx.arc(0, -16, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38d3ff';
      ctx.beginPath();
      ctx.roundRect(1, -20, 9, 7, 3);
      ctx.fill();

      // Handheld Pyrometer emitter glowing with selected filament color
      ctx.fillStyle = '#95d9f5';
      ctx.fillRect(6, -5, 12, 6);
      ctx.fillStyle = filament.color;
      ctx.shadowColor = filament.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(16, -4, 4, 4);
      ctx.shadowBlur = 0;

      ctx.restore();
    }

    _renderPyrometerBeam(ctx) {
      const originX = this.x + this.w * 0.5 + this.facing * 12;
      const originY = this.y + 18;
      const r = this.pyrometerReading;
      const filament = CONFIG.PYROMETER.FILAMENTS[this.activeFilament] || CONFIG.PYROMETER.FILAMENTS.cryo;

      const beamColor = filament.beamRgba;
      const dotColor = filament.color;

      ctx.save();
      ctx.strokeStyle = beamColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(r.hitX, r.hitY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = dotColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.hitX, r.hitY, 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(r.hitX, r.hitY, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.beams = [];
    }

    spawnSnowBurst(x, y, count) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 140,
          vy: -40 - Math.random() * 120,
          size: 2 + Math.random() * 3,
          life: 0.45 + Math.random() * 0.3,
          maxLife: 0.75,
          color: '#e5f8ff'
        });
      }
    }

    spawnIceShards(x, y, count, color = '#9be8ff') {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 40,
          y,
          vx: (Math.random() - 0.5) * 210,
          vy: -75 - Math.random() * 165,
          size: 3 + Math.random() * 4,
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9,
          color
        });
      }
    }

    spawnBeam(x1, y1, x2, y2, color = '#8cf9ff') {
      this.beams.push({ x1, y1, x2, y2, color, life: 0.28, maxLife: 0.28 });
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }
    }

    render(ctx) {
      for (const b of this.beams) {
        const alpha = b.life / b.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 5 * alpha;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }

      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }
  }

  global.CBP = global.CBP || {};
  global.CBP.Explorer = Explorer;
  global.CBP.ParticleSystem = ParticleSystem;
})(window);
