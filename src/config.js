/**
 * Configuration, alpine icefield palette, physics constants, and sector definitions
 * for Crevasse Bridge Pyrometer.
 */
(function (global) {
  'use strict';

  const CONFIG = {
    VIRTUAL_WIDTH: 1280,
    VIRTUAL_HEIGHT: 720,
    GRAVITY: 1650,
    MAX_FALL_SPEED: 1050,
    GROUND_Y: 500,
    CREVASSE_DEATH_Y: 760,

    PLAYER: {
      WIDTH: 34,
      HEIGHT: 52,
      MOVE_SPEED: 310,
      ACCEL: 2400,
      FRICTION: 2100,
      JUMP_VELOCITY: -640,
      MAX_INTEGRITY: 3,
      MAX_CRYO: 100,
      CRYO_PASSIVE_REGEN: 4.5,
      CRYO_PULSE_COST: 22,
      SCAN_DRAIN_PER_SEC: 0,
      INVULN_DURATION: 1.4
    },

    PYROMETER: {
      RANGE: 380,
      CONE_HALF_ANGLE: 0.16,
      READOUT_SMOOTHING: 10
    },

    BRIDGE: {
      REINFORCE_DURATION: 8.5,
      CRACK_TIME_UNREINFORCED: 0.65,
      CRACK_TIME_WEAK: 0.42
    },

    THEME: {
      SKY_TOP: '#04101d',
      SKY_MID: '#0a2239',
      SKY_BOTTOM: '#174264',
      AURORA_A: 'rgba(86, 207, 225, 0.18)',
      AURORA_B: 'rgba(128, 255, 219, 0.12)',
      PEAK_FAR: '#0e2d49',
      PEAK_MID: '#153d60',
      PEAK_NEAR: '#1e527a',
      ICE_SURFACE: '#d6f1ff',
      ICE_TOP_EDGE: '#ffffff',
      ICE_BODY_TOP: '#5fb8e6',
      ICE_BODY_MID: '#236696',
      ICE_BODY_DEEP: '#082038',
      BRIDGE_HIDDEN: '#cfefff',
      BRIDGE_WEAK: '#f5b851',
      BRIDGE_CRITICAL: '#ff6b6b',
      BRIDGE_FROZEN: '#6ef3ff',
      CREVASSE_VOID: '#020912',
      BEAM_COLOR: '#56e8ff',
      CRYO_COLOR: '#90f7ff'
    },

    SECTORS: [
      {
        name: 'Sector I: Windward Moraine',
        length: 2600,
        windStrength: 0,
        icicleRate: 0,
        bridgeRatio: 0.55,
        hiddenBridgeChance: 0.35
      },
      {
        name: 'Sector II: Blue Ice Fracture',
        length: 3100,
        windStrength: 45,
        icicleRate: 0.25,
        bridgeRatio: 0.68,
        hiddenBridgeChance: 0.55
      },
      {
        name: 'Sector III: Subzero Rift',
        length: 3500,
        windStrength: 75,
        icicleRate: 0.45,
        bridgeRatio: 0.78,
        hiddenBridgeChance: 0.7
      }
    ]
  };

  global.CBP = global.CBP || {};
  global.CBP.CONFIG = CONFIG;
})(window);
