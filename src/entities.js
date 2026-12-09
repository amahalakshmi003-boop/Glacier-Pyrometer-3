/**
 * Player explorer, Thermal Pyrometer beam scanner, Cryo-Pulse waves,
 * and ice/snow particle effects for Crevasse Bridge Pyrometer.
 */
(function (global) {
  'use strict';

  const { CONFIG } = global.CBP;

  class Explorer {
    constructor(x, y) {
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
      this.cryo = CONFIG.PLAYER.MAX_CRYO;
      this.invulnTimer = 0;
      this.walkCycle = 0;
      this.aimAngle = 0.28; // slightly downward forward default
      this.lastSafeX = x;
      this.lastSafeY = y;
      this.standingBridge = null;
      this.pyrometerReading = {
        tempC: -18.4,
        label: 'SOLID GLACIER',
        status: 'safe', // safe | warning | critical | frozen | void
        hitX: x + 160,
        hitY: y + 40,
        targetBridge: null
      };
    }

    queueJump() {
      this.jumpBufferTimer = 0.12;
    }

    update(dt, input, world, sound, particles) {
      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      this.cryo = Math.min(CONFIG.PLAYER.MAX_CRYO, this.cryo + CONFIG.PLAYER.CRYO_PASSIVE_REGEN * dt);

      // Horizontal acceleration & friction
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
        if (Math.abs(this.vx) <= drop) {
          this.vx = 0;
        } else {
          this.vx -= Math.sign(this.vx) * drop;
        }
      }

      // Wind push
      const windForce = world.getCurrentWindForce();
      if (windForce !== 0) {
        this.vx += windForce * 1.45 * dt;
      }

      // Coyote time & jump buffering
      if (this.onGround) {
        this.coyoteTimer = 0.1;
      } else {
        this.coyoteTimer -= dt;
      }

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer -= dt;
        if (this.coyoteTimer > 0) {
          this.vy = CONFIG.PLAYER.JUMP_VELOCITY;
          this.onGround = false;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          sound.playJump();
          particles.spawnSnowBurst(this.x + this.w * 0.5, this.y + this.h, 8);
        }
      }

      // Gravity
      this.vy = Math.min(CONFIG.MAX_FALL_SPEED, this.vy + CONFIG.GRAVITY * dt);

      // Horizontal movement
      this.x += this.vx * dt;
      if (this.x < 10) {
        this.x = 10;
        this.vx = 0;
      }
      if (this.x + this.w > world.worldEndX - 10) {
        this.x = world.worldEndX - 10 - this.w;
        this.vx = 0;
      }

      // Horizontal wall bump against higher adjacent platforms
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

      // Vertical movement & landing collision
      const prevBottom = this.y + this.h;
      this.y += this.vy * dt;
      this.onGround = false;
      this.standingBridge = null;

      if (this.vy >= 0) {
        const leftFoot = this.x + 6;
        const rightFoot = this.x + this.w - 6;

        // Check solid platforms
        for (const p of world.platforms) {
          if (rightFoot > p.x && leftFoot < p.x + p.w) {
            if (prevBottom <= p.y + 14 && this.y + this.h >= p.y) {
              this.y = p.y - this.h;
              this.vy = 0;
              this.onGround = true;
              this.lastSafeX = Math.max(p.x + 18, Math.min(this.x, p.x + p.w - this.w - 18));
              this.lastSafeY = p.y - this.h;
              break;
            }
          }
        }

        // Check snow bridges if not already on solid platform
        if (!this.onGround) {
          for (const b of world.bridges) {
            if (b.state === 'collapsed') continue;
            if (rightFoot > b.x && leftFoot < b.x + b.w) {
              if (prevBottom <= b.y + 14 && this.y + this.h >= b.y) {
                this.y = b.y - this.h;
                this.vy = 0;
                this.onGround = true;
                this.standingBridge = b;
                break;
              }
            }
          }
        }
      }

      // Update standing fragile bridge fracture
      if (this.standingBridge && this.standingBridge.state === 'fragile') {
        const b = this.standingBridge;
        b.scanned = true;
        const crackLimit = b.critical ? CONFIG.BRIDGE.CRACK_TIME_WEAK : CONFIG.BRIDGE.CRACK_TIME_UNREINFORCED;
        b.crackProgress += dt / crackLimit;
        if (Math.random() < 0.35) {
          particles.spawnSnowBurst(this.x + this.w * 0.5, b.y + 6, 2);
        }
        if (b.crackProgress >= 1) {
          b.state = 'collapsed';
          this.onGround = false;
          this.standingBridge = null;
          sound.playIceCrack();
          particles.spawnIceShards(b.x + b.w * 0.5, b.y + 8, 16);
        }
      }

      if (this.onGround && Math.abs(this.vx) > 20) {
        this.walkCycle += dt * 11;
      } else {
        this.walkCycle = 0;
      }

      // Update pyrometer aim & scan raycast
      this._updatePyrometer(input, world, sound);
    }

    _updatePyrometer(input, world, sound) {
      const originX = this.x + this.w * 0.5 + this.facing * 10;
      const originY = this.y + 20;

      if (input.pointerActive) {
        const dx = input.pointerWorldX - originX;
        const dy = input.pointerWorldY - originY;
        this.aimAngle = Math.atan2(dy, dx);
        if (Math.abs(dx) > 12) {
          this.facing = dx >= 0 ? 1 : -1;
        }
      } else {
        this.aimAngle = this.facing >= 0 ? 0.32 : Math.PI - 0.32;
      }

      const dirX = Math.cos(this.aimAngle);
      const dirY = Math.sin(this.aimAngle);
      const maxRange = CONFIG.PYROMETER.RANGE;

      let bestDist = maxRange;
      let hitX = originX + dirX * maxRange;
      let hitY = originY + dirY * maxRange;
      let hitSurface = null;
      let hitBridge = null;

      // March along ray in small increments to detect ice, bridges, or crevasse voids
      const step = 10;
      for (let d = 18; d <= maxRange; d += step) {
        const px = originX + dirX * d;
        const py = originY + dirY * d;

        // Check platforms
        for (const p of world.platforms) {
          if (px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h) {
            bestDist = d;
            hitX = px;
            hitY = p.y;
            hitSurface = p;
            break;
          }
        }
        if (hitSurface) break;

        // Check bridges
        for (const b of world.bridges) {
          if (b.state !== 'collapsed' && px >= b.x && px <= b.x + b.w && py >= b.y - 2 && py <= b.y + 24) {
            bestDist = d;
            hitX = px;
            hitY = b.y;
            hitBridge = b;
            b.scanned = true;
            break;
          }
        }
        if (hitBridge) break;
      }

      if (hitBridge) {
        if (hitBridge.state === 'frozen') {
          this.pyrometerReading = {
            tempC: -19.8,
            label: 'CRYO-FUSED BRIDGE',
            status: 'frozen',
            hitX,
            hitY,
            targetBridge: hitBridge
          };
        } else {
          sound.playScanAlert(performance.now());
          this.pyrometerReading = {
            tempC: hitBridge.tempC,
            label: hitBridge.critical ? 'CRITICAL FRACTURE' : 'UNSTABLE SNOW BRIDGE',
            status: hitBridge.critical ? 'critical' : 'warning',
            hitX,
            hitY,
            targetBridge: hitBridge
          };
        }
      } else if (hitSurface) {
        this.pyrometerReading = {
          tempC: hitSurface.tempC,
          label: 'SOLID GLACIER ICE',
          status: 'safe',
          hitX,
          hitY,
          targetBridge: null
        };
      } else {
        this.pyrometerReading = {
          tempC: -27.4,
          label: 'OPEN CREVASSE / AIR',
          status: 'void',
          hitX,
          hitY,
          targetBridge: null
        };
      }
    }

    fireCryoPulse(world, sound, particles) {
      if (this.cryo < CONFIG.PLAYER.CRYO_PULSE_COST) return false;

      // Prefer the bridge currently targeted by the pyrometer; fallback to closest unscanned/fragile bridge within reach
      let target = this.pyrometerReading.targetBridge;
      if (!target || target.state === 'collapsed') {
        const px = this.x + this.w * 0.5;
        let closestDist = 260;
        for (const b of world.bridges) {
          if (b.state === 'fragile') {
            const center = b.x + b.w * 0.5;
            const dist = Math.abs(center - px);
            if (dist < closestDist) {
              closestDist = dist;
              target = b;
            }
          }
        }
      }

      if (!target || target.state !== 'fragile') return false;

      this.cryo -= CONFIG.PLAYER.CRYO_PULSE_COST;
      target.scanned = true;
      target.state = 'frozen';
      target.crackProgress = 0;
      target.freezeTimer = CONFIG.BRIDGE.REINFORCE_DURATION;

      const originX = this.x + this.w * 0.5 + this.facing * 12;
      const originY = this.y + 20;
      particles.spawnCryoBeam(originX, originY, target.x + target.w * 0.5, target.y + 6);
      particles.spawnIceShards(target.x + target.w * 0.5, target.y + 6, 14, '#8ff7ff');
      sound.playCryoPulse();
      return true;
    }

    render(ctx) {
      const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0;
      if (blink) return;

      const cx = this.x + this.w * 0.5;
      const cy = this.y + this.h * 0.5;
      const legSwing = Math.sin(this.walkCycle) * 7;

      // Pyrometer laser beam & reticle (drawn behind/from instrument)
      this._renderPyrometerBeam(ctx);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(this.facing, 1);

      // Cryo backpack tank
      ctx.fillStyle = '#0e3454';
      ctx.strokeStyle = '#62d7ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-16, -12, 10, 24, 3);
      ctx.fill();
      ctx.stroke();

      // Legs / snow boots
      ctx.strokeStyle = '#0d263f';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, 10);
      ctx.lineTo(-4 + legSwing, 24);
      ctx.moveTo(5, 10);
      ctx.lineTo(5 - legSwing, 24);
      ctx.stroke();

      // Alpine parka torso
      ctx.fillStyle = '#1e78b4';
      ctx.beginPath();
      ctx.roundRect(-10, -10, 20, 24, 6);
      ctx.fill();

      // Reflective icy chest stripe
      ctx.fillStyle = '#9cf5ff';
      ctx.fillRect(-8, 0, 16, 4);

      // Hooded helmet & icy visor
      ctx.fillStyle = '#e2f5ff';
      ctx.beginPath();
      ctx.arc(0, -17, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38d3ff';
      ctx.beginPath();
      ctx.roundRect(1, -21, 9, 7, 3);
      ctx.fill();

      // Handheld Pyrometer scanner device
      ctx.fillStyle = '#95d9f5';
      ctx.fillRect(6, -5, 12, 6);
      ctx.fillStyle = '#56e8ff';
      ctx.fillRect(16, -4, 4, 4);

      ctx.restore();
    }

    _renderPyrometerBeam(ctx) {
      const originX = this.x + this.w * 0.5 + this.facing * 12;
      const originY = this.y + 20;
      const r = this.pyrometerReading;

      let beamColor = 'rgba(86, 232, 255, 0.55)';
      let dotColor = '#6ef3ff';
      if (r.status === 'warning') {
        beamColor = 'rgba(245, 184, 81, 0.72)';
        dotColor = '#f5b851';
      } else if (r.status === 'critical') {
        beamColor = 'rgba(255, 107, 107, 0.78)';
        dotColor = '#ff6b6b';
      } else if (r.status === 'void') {
        beamColor = 'rgba(86, 232, 255, 0.28)';
        dotColor = '#56e8ff';
      }

      ctx.save();
      // Subtle translucent scan cone
      const angle = Math.atan2(r.hitY - originY, r.hitX - originX);
      const dist = Math.hypot(r.hitX - originX, r.hitY - originY);
      const spread = Math.min(26, dist * 0.08);
      const perpX = -Math.sin(angle) * spread;
      const perpY = Math.cos(angle) * spread;

      const coneGrad = ctx.createLinearGradient(originX, originY, r.hitX, r.hitY);
      coneGrad.addColorStop(0, beamColor);
      coneGrad.addColorStop(1, 'rgba(86, 232, 255, 0.04)');

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(r.hitX + perpX, r.hitY + perpY);
      ctx.lineTo(r.hitX - perpX, r.hitY - perpY);
      ctx.closePath();
      ctx.fill();

      // Center laser line
      ctx.strokeStyle = beamColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(r.hitX, r.hitY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Reticle ring at probe point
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
          vx: (Math.random() - 0.5) * 220,
          vy: -80 - Math.random() * 180,
          size: 3 + Math.random() * 4,
          life: 0.6 + Math.random() * 0.4,
          maxLife: 1.0,
          color
        });
      }
    }

    spawnCryoBeam(x1, y1, x2, y2) {
      this.beams.push({ x1, y1, x2, y2, life: 0.28, maxLife: 0.28 });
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
        ctx.strokeStyle = `rgba(140, 249, 255, ${alpha})`;
        ctx.lineWidth = 6 * alpha;
        ctx.shadowColor = '#6ef3ff';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }

      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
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
