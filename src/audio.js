/**
 * Procedural Web Audio API sound effects for Crevasse Bridge Pyrometer.
 * Runs fully offline with zero external audio assets.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastScanPing = 0;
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
    }

    toggleMute() {
      this.muted = !this.muted;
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
      this.playTone({ freq: 620, endFreq: 880, type: 'triangle', duration: 0.08, gain: 0.09 });
    }

    playSelect() {
      this.unlock();
      this.playTone({ freq: 740, endFreq: 1080, type: 'sine', duration: 0.07, gain: 0.08 });
    }

    playInvalid() {
      this.unlock();
      this.playTone({ freq: 210, endFreq: 150, type: 'sawtooth', duration: 0.08, gain: 0.08 });
      this.playTone({ freq: 170, endFreq: 130, type: 'sawtooth', duration: 0.09, gain: 0.07, delay: 0.08 });
    }

    playJump() {
      this.unlock();
      this.playTone({ freq: 240, endFreq: 480, type: 'sine', duration: 0.14, gain: 0.1 });
    }

    playCryoPulse() {
      this.unlock();
      this.playTone({ freq: 920, endFreq: 360, type: 'triangle', duration: 0.22, gain: 0.13 });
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
      this.playTone({ freq: 180, endFreq: 55, type: 'sawtooth', duration: 0.28, gain: 0.15 });
    }

    playSectorClear() {
      this.unlock();
      this.playTone({ freq: 440, endFreq: 440, type: 'triangle', duration: 0.14, gain: 0.1, delay: 0 });
      this.playTone({ freq: 554, endFreq: 554, type: 'triangle', duration: 0.14, gain: 0.1, delay: 0.1 });
      this.playTone({ freq: 659, endFreq: 659, type: 'triangle', duration: 0.22, gain: 0.11, delay: 0.2 });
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
