/**
 * Procedural Web Audio API sound effects and snowstorm ambience
 * for Crevasse Bridge Pyrometer. Runs fully offline with zero external audio assets.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastScanPing = 0;
      this.lastAlarmMs = 0;

      // Snowstorm ambience nodes
      this.ambienceNode = null;
      this.ambienceFilter = null;
      this.ambienceGain = null;
      this.ambienceTargetGain = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }

    unlock() {
      if (!this.ctx) this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.ctx && !this.ambienceNode) {
        this._initAmbience();
      }
    }

    _initAmbience() {
      if (!this.ctx || this.ambienceNode) return;
      try {
        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        // Soft pink-like filtered noise for steady alpine wind ambience
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.04 * white) / 1.04;
          data[i] = lastOut * 2.4;
        }

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 460;
        filter.Q.value = 0.85;

        const gainNode = this.ctx.createGain();
        gainNode.gain.value = 0;

        source.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        source.start();

        this.ambienceNode = source;
        this.ambienceFilter = filter;
        this.ambienceGain = gainNode;
      } catch (_) {
        // Ignore audio setup errors in restricted contexts
      }
    }

    setAmbience(level = 0) {
      // level: 0 (silent/paused), 0.25 (calm alpine), 0.7..1.0 (wind/blizzard)
      this.ambienceTargetGain = Math.max(0, Math.min(1, level)) * 0.055;
      if (!this.ctx || !this.ambienceGain) return;
      try {
        const now = this.ctx.currentTime;
        const target = this.muted ? 0 : this.ambienceTargetGain;
        this.ambienceGain.gain.setTargetAtTime(target, now, 0.25);
        if (this.ambienceFilter) {
          this.ambienceFilter.frequency.setTargetAtTime(380 + level * 360, now, 0.35);
        }
      } catch (_) {
        // Ignore scheduling error
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.ctx && this.ambienceGain) {
        try {
          const now = this.ctx.currentTime;
          this.ambienceGain.gain.setTargetAtTime(this.muted ? 0 : this.ambienceTargetGain, now, 0.08);
        } catch (_) {}
      }
      return this.muted;
    }

    playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.14, gain = 0.12, delay = 0 }) {
      if (this.muted || !this.ctx) return;
      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const amp = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
        }

        amp.gain.setValueAtTime(0.0001, now);
        amp.gain.linearRampToValueAtTime(gain, now + 0.015);
        amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc.connect(amp);
        amp.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_) {
        // Ignore audio scheduling errors in restricted contexts
      }
    }

    playClick() {
      this.unlock();
      this.playTone({ freq: 620, endFreq: 880, type: 'triangle', duration: 0.075, gain: 0.085 });
    }

    playSelect() {
      this.unlock();
      this.playTone({ freq: 740, endFreq: 1080, type: 'sine', duration: 0.07, gain: 0.08 });
    }

    playMatchSuccess() {
      this.unlock();
      this.playTone({ freq: 523.25, endFreq: 659.25, type: 'triangle', duration: 0.12, gain: 0.1 });
      this.playTone({ freq: 783.99, endFreq: 1046.5, type: 'sine', duration: 0.18, gain: 0.09, delay: 0.07 });
    }

    playMatchMismatch() {
      this.unlock();
      this.playTone({ freq: 220, endFreq: 135, type: 'sawtooth', duration: 0.14, gain: 0.095 });
      this.playTone({ freq: 165, endFreq: 110, type: 'square', duration: 0.16, gain: 0.06, delay: 0.08 });
    }

    playInvalid() {
      this.unlock();
      this.playTone({ freq: 210, endFreq: 150, type: 'sawtooth', duration: 0.08, gain: 0.07 });
    }

    playOverheatAlarm(nowMs) {
      if (this.muted || !this.ctx) return;
      if (nowMs - this.lastAlarmMs < 1300) return;
      this.lastAlarmMs = nowMs;
      this.playTone({ freq: 640, endFreq: 520, type: 'triangle', duration: 0.14, gain: 0.065 });
      this.playTone({ freq: 520, endFreq: 640, type: 'triangle', duration: 0.14, gain: 0.055, delay: 0.16 });
    }

    playJump() {
      this.unlock();
      this.playTone({ freq: 240, endFreq: 480, type: 'sine', duration: 0.14, gain: 0.095 });
    }

    playCryoPulse() {
      this.unlock();
      this.playTone({ freq: 920, endFreq: 360, type: 'triangle', duration: 0.22, gain: 0.12 });
      this.playTone({ freq: 1380, endFreq: 1760, type: 'sine', duration: 0.18, gain: 0.07, delay: 0.04 });
    }

    playIceCrack() {
      this.unlock();
      this.playTone({ freq: 190, endFreq: 65, type: 'sawtooth', duration: 0.18, gain: 0.11 });
    }

    playScanAlert(nowMs) {
      if (nowMs - this.lastScanPing < 420) return;
      this.lastScanPing = nowMs;
      this.playTone({ freq: 1040, endFreq: 980, type: 'sine', duration: 0.06, gain: 0.045 });
    }

    playPickup(isCryo) {
      this.unlock();
      if (isCryo) {
        this.playTone({ freq: 520, endFreq: 780, type: 'triangle', duration: 0.14, gain: 0.09 });
      } else {
        this.playTone({ freq: 660, endFreq: 990, type: 'sine', duration: 0.12, gain: 0.09 });
        this.playTone({ freq: 990, endFreq: 1320, type: 'sine', duration: 0.14, gain: 0.08, delay: 0.06 });
      }
    }

    playDamage() {
      this.unlock();
      this.playTone({ freq: 180, endFreq: 55, type: 'sawtooth', duration: 0.28, gain: 0.14 });
    }

    playSectorClear() {
      this.unlock();
      this.playTone({ freq: 440, endFreq: 440, type: 'triangle', duration: 0.14, gain: 0.1, delay: 0 });
      this.playTone({ freq: 554, endFreq: 554, type: 'triangle', duration: 0.14, gain: 0.1, delay: 0.1 });
      this.playTone({ freq: 659, endFreq: 659, type: 'triangle', duration: 0.24, gain: 0.11, delay: 0.2 });
    }

    playVictoryFanfare() {
      this.unlock();
      const notes = [440, 554.37, 659.25, 880, 1108.73];
      notes.forEach((f, idx) => {
        this.playTone({ freq: f, endFreq: f, type: 'triangle', duration: 0.26, gain: 0.11, delay: idx * 0.11 });
      });
    }
  }

  global.CBP = global.CBP || {};
  global.CBP.SoundEngine = SoundEngine;
})(window);
