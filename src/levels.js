/**
 * Five handcrafted 2D logic puzzle levels for Crevasse Bridge Pyrometer.
 *
 * Puzzle Rules:
 * - Bridges are SOLID when temperature is between -18°C and -6°C (inclusive).
 * - Bridges > -6°C are MELTING (unstable). Bridges < -18°C are BRITTLE (shatter underfoot).
 * - Kiln Stations toggle thermal conduits wired to specific bridges (+deltaC / -deltaC)
 *   and refill the player's Warm Charges.
 * - Handheld Pyrometer applies Cryo-Cool (-12°C) or Kiln-Warm (+12°C) pulses.
 * - Collect all Fragile Glowing Cores in a level to unlock the Outpost Beacon.
 */
(function (global) {
  'use strict';

  const LEVELS = [
    {
      id: 1,
      name: 'Level 1: Moraine Threshold',
      subtitle: 'Cool the melting bridge with Cryo-Pulse and collect both Fragile Cores.',
      worldWidth: 1620,
      windStrength: 0,
      startCryoCharges: 3,
      startWarmCharges: 1,
      spawn: { x: 80, y: 450 },
      platforms: [
        { id: 'p1', x: 0, y: 500, w: 390, h: 280, icicles: true },
        { id: 'p2', x: 540, y: 470, w: 360, h: 310, icicles: false },
        { id: 'p3', x: 1050, y: 440, w: 570, h: 340, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 390, y: 486, w: 150, tempC: 0, pyrometerSide: 'left' },
        { id: 'b2', x: 900, y: 456, w: 150, tempC: -12, pyrometerSide: 'right' }
      ],
      kilns: [
        { id: 'k1', x: 250, y: 500, active: false, links: [] }
      ],
      cores: [
        { id: 'c1', x: 720, y: 422 },
        { id: 'c2', x: 1210, y: 392 }
      ],
      pickups: [
        { x: 640, y: 426, type: 'cryo' }
      ],
      obstacles: [
        { x: 165, y: 500, w: 36, h: 24, kind: 'block' },
        { x: 1330, y: 440, w: 30, h: 24, kind: 'spikes' }
      ],
      beacon: { x: 1460, y: 440 }
    },
    {
      id: 2,
      name: 'Level 2: Twin Conduit Span',
      subtitle: 'Use the Kiln Station to temper the brittle span, then cool the warm bridge.',
      worldWidth: 1960,
      windStrength: 0,
      startCryoCharges: 2,
      startWarmCharges: 1,
      spawn: { x: 75, y: 460 },
      platforms: [
        { id: 'p1', x: 0, y: 510, w: 380, h: 270, icicles: true },
        { id: 'p2', x: 530, y: 475, w: 390, h: 305, icicles: true },
        { id: 'p3', x: 1070, y: 435, w: 360, h: 345, icicles: false },
        { id: 'p4', x: 1580, y: 460, w: 380, h: 320, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 380, y: 494, w: 150, tempC: -26, pyrometerSide: 'left' },
        { id: 'b2', x: 920, y: 456, w: 150, tempC: -10, pyrometerSide: 'left' },
        { id: 'b3', x: 1430, y: 448, w: 150, tempC: 2, pyrometerSide: 'right' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 245,
          y: 510,
          active: false,
          links: [
            { bridgeId: 'b1', deltaC: 14 },
            { bridgeId: 'b2', deltaC: -4 }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 725, y: 427 },
        { id: 'c2', x: 1250, y: 387 },
        { id: 'c3', x: 1680, y: 412 }
      ],
      pickups: [
        { x: 1160, y: 392, type: 'cryo' }
      ],
      obstacles: [
        { x: 615, y: 475, w: 36, h: 30, kind: 'block' },
        { x: 815, y: 475, w: 30, h: 24, kind: 'spikes' }
      ],
      beacon: { x: 1835, y: 460 }
    },
    {
      id: 3,
      name: 'Level 3: Serac Cascade',
      subtitle: 'Balance two coupled Kiln Stations across upper and lower glacier shelves.',
      worldWidth: 2220,
      windStrength: 22,
      startCryoCharges: 2,
      startWarmCharges: 2,
      spawn: { x: 70, y: 440 },
      platforms: [
        { id: 'p1', x: 0, y: 490, w: 380, h: 290, icicles: true },
        { id: 'p2', x: 530, y: 430, w: 340, h: 350, icicles: true },
        { id: 'p3', x: 1020, y: 520, w: 400, h: 260, icicles: false },
        { id: 'p4', x: 1570, y: 440, w: 650, h: 340, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 380, y: 462, w: 150, tempC: -24, pyrometerSide: 'left' },
        { id: 'b2', x: 870, y: 478, w: 150, tempC: 4, pyrometerSide: 'right' },
        { id: 'b3', x: 1420, y: 482, w: 150, tempC: -28, pyrometerSide: 'left' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 245,
          y: 490,
          active: false,
          links: [
            { bridgeId: 'b1', deltaC: 12 },
            { bridgeId: 'b2', deltaC: -12 }
          ]
        },
        {
          id: 'k2',
          x: 1210,
          y: 520,
          active: false,
          links: [
            { bridgeId: 'b3', deltaC: 16 }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 700, y: 382 },
        { id: 'c2', x: 1320, y: 472 },
        { id: 'c3', x: 1810, y: 392 }
      ],
      pickups: [
        { x: 600, y: 386, type: 'cryo' }
      ],
      obstacles: [
        { x: 780, y: 430, w: 30, h: 24, kind: 'spikes' },
        { x: 1690, y: 440, w: 40, h: 34, kind: 'block' },
        { x: 1935, y: 440, w: 30, h: 24, kind: 'spikes' }
      ],
      beacon: { x: 2060, y: 440 }
    },
    {
      id: 4,
      name: 'Level 4: Cryo-Thermal Lock',
      subtitle: 'Coupled kilns shift bridges in tandem. Plan your sequence before crossing.',
      worldWidth: 2560,
      windStrength: 35,
      startCryoCharges: 2,
      startWarmCharges: 2,
      spawn: { x: 70, y: 460 },
      platforms: [
        { id: 'p1', x: 0, y: 510, w: 360, h: 270, icicles: true },
        { id: 'p2', x: 510, y: 465, w: 350, h: 315, icicles: true },
        { id: 'p3', x: 1020, y: 410, w: 360, h: 370, icicles: true },
        { id: 'p4', x: 1540, y: 485, w: 360, h: 295, icicles: false },
        { id: 'p5', x: 2060, y: 445, w: 500, h: 335, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 360, y: 488, w: 150, tempC: -2, pyrometerSide: 'left' },
        { id: 'b2', x: 860, y: 438, w: 160, tempC: -26, pyrometerSide: 'left' },
        { id: 'b3', x: 1380, y: 450, w: 160, tempC: 2, pyrometerSide: 'right' },
        { id: 'b4', x: 1900, y: 465, w: 160, tempC: -30, pyrometerSide: 'left' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 685,
          y: 465,
          active: false,
          links: [
            { bridgeId: 'b2', deltaC: 14 },
            { bridgeId: 'b3', deltaC: -12 }
          ]
        },
        {
          id: 'k2',
          x: 1715,
          y: 485,
          active: false,
          links: [
            { bridgeId: 'b4', deltaC: 18 }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 590, y: 417 },
        { id: 'c2', x: 1200, y: 362 },
        { id: 'c3', x: 1620, y: 437 },
        { id: 'c4', x: 2220, y: 397 }
      ],
      pickups: [
        { x: 1110, y: 366, type: 'cryo' },
        { x: 1810, y: 440, type: 'cryo' }
      ],
      obstacles: [
        { x: 770, y: 465, w: 30, h: 24, kind: 'spikes' },
        { x: 2130, y: 445, w: 36, h: 30, kind: 'block' },
        { x: 2320, y: 445, w: 30, h: 24, kind: 'spikes' }
      ],
      beacon: { x: 2410, y: 445 }
    },
    {
      id: 5,
      name: 'Level 5: Summit Core Array',
      subtitle: 'Master all three Kiln Stations and stabilize every bridge to reach the Summit Beacon.',
      worldWidth: 2880,
      windStrength: 48,
      startCryoCharges: 3,
      startWarmCharges: 2,
      spawn: { x: 75, y: 455 },
      platforms: [
        { id: 'p1', x: 0, y: 505, w: 360, h: 275, icicles: true },
        { id: 'p2', x: 520, y: 455, w: 340, h: 325, icicles: true },
        { id: 'p3', x: 1020, y: 400, w: 360, h: 380, icicles: true },
        { id: 'p4', x: 1540, y: 470, w: 350, h: 310, icicles: true },
        { id: 'p5', x: 2050, y: 425, w: 330, h: 355, icicles: false },
        { id: 'p6', x: 2530, y: 395, w: 350, h: 385, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 360, y: 480, w: 160, tempC: -28, pyrometerSide: 'left' },
        { id: 'b2', x: 860, y: 428, w: 160, tempC: 4, pyrometerSide: 'right' },
        { id: 'b3', x: 1380, y: 435, w: 160, tempC: -24, pyrometerSide: 'left' },
        { id: 'b4', x: 1890, y: 448, w: 160, tempC: 2, pyrometerSide: 'right' },
        { id: 'b5', x: 2380, y: 410, w: 150, tempC: -32, pyrometerSide: 'left' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 235,
          y: 505,
          active: false,
          links: [
            { bridgeId: 'b1', deltaC: 16 }
          ]
        },
        {
          id: 'k2',
          x: 1200,
          y: 400,
          active: false,
          links: [
            { bridgeId: 'b3', deltaC: 12 },
            { bridgeId: 'b4', deltaC: -12 }
          ]
        },
        {
          id: 'k3',
          x: 2210,
          y: 425,
          active: false,
          links: [
            { bridgeId: 'b5', deltaC: 20 }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 690, y: 407 },
        { id: 'c2', x: 1110, y: 352 },
        { id: 'c3', x: 1715, y: 422 },
        { id: 'c4', x: 2130, y: 377 },
        { id: 'c5', x: 2630, y: 347 }
      ],
      pickups: [
        { x: 610, y: 410, type: 'cryo' },
        { x: 1620, y: 425, type: 'cryo' }
      ],
      obstacles: [
        { x: 775, y: 455, w: 30, h: 24, kind: 'spikes' },
        { x: 1795, y: 470, w: 36, h: 32, kind: 'block' },
        { x: 2695, y: 395, w: 30, h: 24, kind: 'spikes' }
      ],
      beacon: { x: 2765, y: 395 }
    }
  ];

  global.CBP = global.CBP || {};
  global.CBP.LEVELS = LEVELS;
})(window);
