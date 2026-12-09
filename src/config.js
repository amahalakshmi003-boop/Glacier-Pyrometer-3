/**
 * Configuration, alpine icefield palette, physics constants, and thermal logic rules
 * for Crevasse Bridge Pyrometer (5-Level 2D Logic Puzzle).
 */
(function (global) {
  'use strict';

  const CONFIG = {
    VIRTUAL_WIDTH: 1280,
    VIRTUAL_HEIGHT: 720,
    GRAVITY: 1580,
    MAX_FALL_SPEED: 980,
    CREVASSE_DEATH_Y: 750,

    // Bridge temperature stability thresholds (°C)
    THERMAL: {
      SOLID_MIN: -18,
      SOLID_MAX: -6,
      STEP_DELTA: 12,
      MIN_TEMP: -36,
      MAX_TEMP: 14
    },

    PLAYER: {
      WIDTH: 32,
      HEIGHT: 50,
      MOVE_SPEED: 290,
      ACCEL: 2400,
      FRICTION: 2200,
      JUMP_VELOCITY: -635,
      MAX_INTEGRITY: 3,
      INVULN_DURATION: 1.25
    },

    PYROMETER: {
      RANGE: 420,
      FILAMENTS: {
        cryo: {
          id: 'cryo',
          name: 'Ice Cyan',
          action: 'COOL -12°C',
          color: '#56e8ff',
          beamRgba: 'rgba(86, 232, 255, 0.72)',
          deltaC: -12
        },
        warm: {
          id: 'warm',
          name: 'Ember Gold',
          action: 'WARM +12°C',
          color: '#ffad4c',
          beamRgba: 'rgba(255, 173, 76, 0.78)',
          deltaC: 12
        },
        probe: {
          id: 'probe',
          name: 'Frost White',
          action: 'INSPECT 0°C',
          color: '#e8f9ff',
          beamRgba: 'rgba(232, 249, 255, 0.68)',
          deltaC: 0
        }
      }
    },

    BRIDGE: {
      CRACK_TIME_UNSTABLE: 0.42
    },

    THEME: {
      SKY_TOP: '#030f1e',
      SKY_MID: '#0a2644',
      SKY_BOTTOM: '#17486f',
      AURORA_A: 'rgba(86, 232, 255, 0.16)',
      AURORA_B: 'rgba(130, 255, 224, 0.11)',
      PEAK_FAR: '#0d2b47',
      PEAK_MID: '#133b5e',
      PEAK_NEAR: '#1a4c76',
      ICE_SURFACE: '#dcf4ff',
      ICE_TOP_EDGE: '#ffffff',
      ICE_SNOW_SHADOW: '#8dcbe8',
      ICE_BODY_TOP: '#57b5e6',
      ICE_BODY_MID: '#206090',
      ICE_BODY_DEEP: '#081f36',
      CREVASSE_WALL: '#0b2945',
      CREVASSE_ABYSS: '#020913',
      BRIDGE_SOLID: '#68ecff',
      BRIDGE_MELT: '#f5a94c',
      BRIDGE_BRITTLE: '#c5d8ff',
      KILN_BODY: '#1f3b54',
      KILN_TRIM: '#79c6e8',
      KILN_EMBER: '#ffae52',
      CORE_CYAN: '#8ef9ff',
      CORE_GOLD: '#ffe49e'
    }
  };

  global.CBP = global.CBP || {};
  global.CBP.CONFIG = CONFIG;

  // Fallback polyfill for CanvasRenderingContext2D.roundRect on older browsers
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const radius = Math.min(typeof r === 'number' ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2);
      this.moveTo(x + radius, y);
      this.arcTo(x + w, y, x + w, y + h, radius);
      this.arcTo(x + w, y + h, x, y + h, radius);
      this.arcTo(x, y + h, x, y, radius);
      this.arcTo(x, y, x + w, y, radius);
      this.closePath();
      return this;
    };
  }
})(window);
