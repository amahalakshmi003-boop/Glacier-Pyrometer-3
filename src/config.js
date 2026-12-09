/**
 * Configuration, alpine icefield palette, physics constants, and
 * 4-color Kiln-Zone Pyrometer puzzle rules for Crevasse Bridge Pyrometer.
 */
(function (global) {
  'use strict';

  const CONFIG = {
    VIRTUAL_WIDTH: 1280,
    VIRTUAL_HEIGHT: 720,
    GRAVITY: 1580,
    MAX_FALL_SPEED: 980,
    CREVASSE_DEATH_Y: 750,

    PLAYER: {
      WIDTH: 32,
      HEIGHT: 50,
      MOVE_SPEED: 295,
      ACCEL: 2400,
      FRICTION: 2200,
      JUMP_VELOCITY: -635,
      MAX_INTEGRITY: 3,
      INVULN_DURATION: 1.25
    },

    PYROMETER: {
      RANGE: 480,
      COLOR_ORDER: ['red', 'blue', 'green', 'yellow'],
      FILAMENTS: {
        red: {
          id: 'red',
          name: 'Red',
          label: 'RED',
          color: '#ff5a6e',
          glow: 'rgba(255, 90, 110, 0.72)',
          key: '1'
        },
        blue: {
          id: 'blue',
          name: 'Blue',
          label: 'BLUE',
          color: '#4cc9ff',
          glow: 'rgba(76, 201, 255, 0.72)',
          key: '2'
        },
        green: {
          id: 'green',
          name: 'Green',
          label: 'GREEN',
          color: '#4ce89f',
          glow: 'rgba(76, 232, 159, 0.72)',
          key: '3'
        },
        yellow: {
          id: 'yellow',
          name: 'Yellow',
          label: 'YELLOW',
          color: '#ffd447',
          glow: 'rgba(255, 212, 71, 0.75)',
          key: '4'
        }
      }
    },

    KILN: {
      SAFE_TARGET_C: -12,
      STANDBY_TEMP_C: -4,
      WARNING_TEMP_C: 25,
      MAX_SAFE_TEMP_C: 50,
      CORE_MELT_THRESHOLD_C: 60,
      MIN_TEMP_C: -15,
      MAX_TEMP_C: 85,
      COOL_RATE_C: 18,              // °C/sec cooling when matched
      BASE_HEAT_RISE_C: 1.9,        // °C/sec rise on initial level mismatches
      ACTIVE_HEAT_RISE_C: 3.4,      // °C/sec rise when player creates a mismatch
      MISMATCH_JUMP_C: 8,           // immediate °C jump on incorrect connection
      CORE_MELT_RATE: 15            // % core integrity loss/sec when linked zone >= melt threshold
    },

    BRIDGE: {
      CRACK_TIME_UNSTABLE: 0.45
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
      BRIDGE_UNSTABLE: '#f5a94c',
      KILN_BODY: '#1f3b54',
      KILN_TRIM: '#79c6e8',
      CORE_CYAN: '#8ef9ff'
    }
  };

  global.CBP = global.CBP || {};
  global.CBP.CONFIG = CONFIG;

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
