/**
 * Five handcrafted 2D logic puzzle levels centered on Kiln-Zone Filament Matching.
 *
 * Mechanic:
 * - Each Kiln Station houses 1–3 Kiln Zones, each with a Target Color (red, blue, green, yellow)
 *   and a linked Ice Bridge.
 * - Match each Kiln Zone's connected filament color to its Target Color:
 *     - Select Red/Blue/Green/Yellow (Keys 1-4) and click a Kiln Zone or Pyrometer Assembly,
 *       OR press [F] / Right-Click to rotate filament connections across a Kiln's zones.
 * - Correct matches regulate Kiln temperature, cool overheating risk, stabilize the linked
 *   Ice Bridge, and protect Fragile Glowing Cores from melting.
 * - Incorrect matches increase overheating risk; at 100% heat, Fragile Cores begin melting!
 */
(function (global) {
  'use strict';

  const LEVELS = [
    {
      id: 1,
      name: 'Level 1: Basic Alignment',
      subtitle: 'Select a filament color, match Zone Z1 to its Red target, and keep the Fragile Core safe.',
      isTutorial: true,
      availableColors: ['red', 'blue'],
      timeLimitSec: 120,
      fogHazard: false,
      worldWidth: 1280,
      windStrength: 0,
      spawn: { x: 95, y: 450 },
      platforms: [
        { id: 'p1', x: 0, y: 500, w: 480, h: 280, icicles: true },
        { id: 'p2', x: 640, y: 500, w: 640, h: 280, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 480, y: 486, w: 160, pyrometerSide: 'left' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 285,
          y: 500,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'red', connectedColor: null, bridgeId: 'b1' }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 860, y: 452, kilnId: 'k1' }
      ],
      obstacles: [],
      beacon: { x: 1120, y: 500 }
    },
    {
      id: 2,
      name: 'Level 2: Dual Target Challenge',
      subtitle: 'Regulate both Kiln Zones across the split ice lanes before drifting fog and the clock close in.',
      availableColors: ['red', 'blue', 'green'],
      timeLimitSec: 75,
      fogHazard: true,
      worldWidth: 1620,
      windStrength: 0,
      spawn: { x: 70, y: 435 },
      platforms: [
        { id: 'p1', x: 0, y: 485, w: 380, h: 295, icicles: true },
        { id: 'p2_upper', x: 540, y: 405, w: 460, h: 44, floating: true, icicles: true },
        { id: 'p3_lower', x: 540, y: 530, w: 460, h: 250, icicles: false },
        { id: 'p4', x: 1120, y: 475, w: 500, h: 305, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 380, y: 422, w: 160, pyrometerSide: 'left' },
        { id: 'b2', x: 380, y: 512, w: 160, pyrometerSide: 'left' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 245,
          y: 485,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'green', connectedColor: 'red', bridgeId: 'b1' }
          ]
        },
        {
          id: 'k2',
          x: 685,
          y: 405,
          zones: [
            { id: 'z2', label: 'Z2', targetColor: 'blue', connectedColor: 'green', bridgeId: 'b2' }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 865, y: 357, kilnId: 'k1' },
        { id: 'c2', x: 790, y: 482, kilnId: 'k2' }
      ],
      obstacles: [
        { x: 590, y: 530, w: 38, h: 34, kind: 'block' },
        { x: 1245, y: 475, w: 30, h: 24, kind: 'spikes' }
      ],
      beacon: { x: 1455, y: 475 }
    },
    {
      id: 3,
      name: 'Level 3: Frozen Crossroads',
      subtitle: 'Solve Z1 → Z2 → Z3 in sequence across interconnected ice bridges while dodging moving snowdrifts.',
      availableColors: ['red', 'blue', 'green', 'yellow'],
      timeLimitSec: 115,
      maxMistakes: 3,
      worldWidth: 2130,
      windStrength: 18,
      spawn: { x: 75, y: 450 },
      platforms: [
        { id: 'p1', x: 0, y: 500, w: 350, h: 280, icicles: true },
        { id: 'p2', x: 500, y: 495, w: 460, h: 285, icicles: true },
        { id: 'p3_upper', x: 1120, y: 395, w: 480, h: 44, floating: true, icicles: true },
        { id: 'p4_lower', x: 1120, y: 535, w: 480, h: 245, icicles: false },
        { id: 'p5', x: 1750, y: 475, w: 380, h: 305, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 350, y: 486, w: 150, pyrometerSide: 'left' },
        { id: 'b2', x: 960, y: 425, w: 160, pyrometerSide: 'left' },
        { id: 'b3', x: 960, y: 522, w: 160, pyrometerSide: 'right' },
        { id: 'b4', x: 1600, y: 488, w: 150, pyrometerSide: 'left' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 215,
          y: 500,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'yellow', connectedColor: null, bridgeId: 'b1' }
          ]
        },
        {
          id: 'k2',
          x: 645,
          y: 495,
          zones: [
            { id: 'z2', label: 'Z2', targetColor: 'green', connectedColor: 'red', bridgeId: 'b2', requiresZone: 'z1' }
          ]
        },
        {
          id: 'k3',
          x: 1495,
          y: 395,
          zones: [
            { id: 'z3', label: 'Z3', targetColor: 'blue', connectedColor: null, bridgeIds: ['b3', 'b4'], requiresZone: 'z2' }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 895, y: 447, kilnId: 'k1' },
        { id: 'c2', x: 1360, y: 347, kilnId: 'k2' },
        { id: 'c3', x: 1485, y: 487, kilnId: 'k3' }
      ],
      obstacles: [
        { x: 1165, y: 535, w: 36, h: 34, kind: 'block' },
        { x: 760, y: 495, w: 30, h: 30, kind: 'snowball', minX: 720, maxX: 865, speed: 85 },
        { x: 1220, y: 395, w: 28, h: 28, kind: 'snowball', minX: 1155, maxX: 1315, speed: 95 },
        { x: 1310, y: 535, w: 32, h: 30, kind: 'snowball', minX: 1235, maxX: 1425, speed: 105 }
      ],
      beacon: { x: 1960, y: 475 }
    },
    {
      id: 4,
      name: 'Level 4: Cryo-Thermal Lock',
      subtitle: 'Three Kiln Stations guard four bridges. Keep overheating down to save all four cores.',
      availableColors: ['red', 'blue', 'green', 'yellow'],
      timeLimitSec: 125,
      worldWidth: 2560,
      windStrength: 32,
      spawn: { x: 70, y: 460 },
      platforms: [
        { id: 'p1', x: 0, y: 510, w: 360, h: 270, icicles: true },
        { id: 'p2', x: 510, y: 465, w: 350, h: 315, icicles: true },
        { id: 'p3', x: 1020, y: 410, w: 360, h: 370, icicles: true },
        { id: 'p4', x: 1540, y: 485, w: 360, h: 295, icicles: false },
        { id: 'p5', x: 2060, y: 445, w: 500, h: 335, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 360, y: 488, w: 150, pyrometerSide: 'left' },
        { id: 'b2', x: 860, y: 438, w: 160, pyrometerSide: 'left' },
        { id: 'b3', x: 1380, y: 450, w: 160, pyrometerSide: 'right' },
        { id: 'b4', x: 1900, y: 465, w: 160, pyrometerSide: 'left' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 230,
          y: 510,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'green', connectedColor: 'red', bridgeId: 'b1' }
          ]
        },
        {
          id: 'k2',
          x: 685,
          y: 465,
          zones: [
            { id: 'z2', label: 'Z2', targetColor: 'blue', connectedColor: 'yellow', bridgeId: 'b2' },
            { id: 'z3', label: 'Z3', targetColor: 'yellow', connectedColor: 'blue', bridgeId: 'b3' }
          ]
        },
        {
          id: 'k3',
          x: 1715,
          y: 485,
          zones: [
            { id: 'z4', label: 'Z4', targetColor: 'red', connectedColor: 'green', bridgeId: 'b4' },
            { id: 'z5', label: 'Z5', targetColor: 'green', connectedColor: 'red', bridgeId: null }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 585, y: 417, kilnId: 'k1' },
        { id: 'c2', x: 1200, y: 362, kilnId: 'k2' },
        { id: 'c3', x: 1620, y: 437, kilnId: 'k2' },
        { id: 'c4', x: 2220, y: 397, kilnId: 'k3' }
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
      subtitle: 'Master all four filament colors across three multi-zone Kilns to unlock the Summit Beacon.',
      availableColors: ['red', 'blue', 'green', 'yellow'],
      timeLimitSec: 140,
      worldWidth: 2880,
      windStrength: 42,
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
        { id: 'b1', x: 360, y: 480, w: 160, pyrometerSide: 'left' },
        { id: 'b2', x: 860, y: 428, w: 160, pyrometerSide: 'right' },
        { id: 'b3', x: 1380, y: 435, w: 160, pyrometerSide: 'left' },
        { id: 'b4', x: 1890, y: 448, w: 160, pyrometerSide: 'right' },
        { id: 'b5', x: 2380, y: 410, w: 150, pyrometerSide: 'left' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 235,
          y: 505,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'red', connectedColor: 'blue', bridgeId: 'b1' },
            { id: 'z2', label: 'Z2', targetColor: 'blue', connectedColor: 'red', bridgeId: 'b2' }
          ]
        },
        {
          id: 'k2',
          x: 1200,
          y: 400,
          zones: [
            { id: 'z3', label: 'Z3', targetColor: 'green', connectedColor: 'yellow', bridgeId: 'b3' },
            { id: 'z4', label: 'Z4', targetColor: 'yellow', connectedColor: 'green', bridgeId: 'b4' }
          ]
        },
        {
          id: 'k3',
          x: 2210,
          y: 425,
          zones: [
            { id: 'z5', label: 'Z5', targetColor: 'blue', connectedColor: 'yellow', bridgeId: 'b5' },
            { id: 'z6', label: 'Z6', targetColor: 'red', connectedColor: null, bridgeId: null }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 690, y: 407, kilnId: 'k1' },
        { id: 'c2', x: 1105, y: 352, kilnId: 'k1' },
        { id: 'c3', x: 1715, y: 422, kilnId: 'k2' },
        { id: 'c4', x: 2115, y: 377, kilnId: 'k2' },
        { id: 'c5', x: 2630, y: 347, kilnId: 'k3' }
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
