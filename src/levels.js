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
      difficulty: 'Tutorial',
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
      difficulty: 'Easy',
      subtitle: 'Regulate both Kiln Zones across the split ice lanes before drifting fog and the clock close in.',
      availableColors: ['red', 'blue', 'green'],
      timeLimitSec: 85,
      fogHazard: true,
      worldWidth: 1620,
      windStrength: 0,
      spawn: { x: 70, y: 435 },
      platforms: [
        { id: 'p1', x: 0, y: 485, w: 380, h: 295, icicles: true },
        { id: 'p2_upper', x: 540, y: 405, w: 380, h: 44, floating: true, icicles: true },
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
        { id: 'c1', x: 845, y: 357, kilnId: 'k1' },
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
      difficulty: 'Medium',
      subtitle: 'Solve Z1 → Z2 → Z3 in sequence across interconnected ice bridges while dodging moving snowdrifts.',
      availableColors: ['red', 'blue', 'green', 'yellow'],
      timeLimitSec: 110,
      maxMistakes: 3,
      worldWidth: 2130,
      windStrength: 18,
      spawn: { x: 75, y: 450 },
      platforms: [
        { id: 'p1', x: 0, y: 500, w: 350, h: 280, icicles: true },
        { id: 'p2', x: 500, y: 495, w: 460, h: 285, icicles: true },
        { id: 'p3_upper', x: 1120, y: 395, w: 410, h: 44, floating: true, icicles: true },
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
          x: 1455,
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
      name: 'Level 4: Blizzard Pressure',
      difficulty: 'Hard',
      subtitle: 'Prioritize critical Kiln Zones, time shearing snow cornices, and beat the blizzard countdown.',
      availableColors: ['red', 'blue', 'green', 'yellow'],
      timeLimitSec: 105,
      fogHazard: true,
      fogMode: 'periodic',
      worldWidth: 2780,
      windStrength: 34,
      spawn: { x: 70, y: 450 },
      platforms: [
        { id: 'p1', x: 0, y: 500, w: 360, h: 280, icicles: true },
        { id: 'p2', x: 510, y: 475, w: 400, h: 305, icicles: true },
        { id: 'p3', x: 1060, y: 440, w: 400, h: 340, icicles: true },
        { id: 'p4', x: 1610, y: 455, w: 260, h: 325, icicles: false },
        { id: 'p5', x: 2130, y: 455, w: 180, h: 325, icicles: false },
        { id: 'p6', x: 2460, y: 455, w: 320, h: 325, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 360, y: 486, w: 150, pyrometerSide: 'left' },
        { id: 'b2', x: 910, y: 458, w: 150, pyrometerSide: 'left' },
        { id: 'b3', x: 1460, y: 448, w: 150, pyrometerSide: 'right' },
        { id: 'b4', x: 2310, y: 455, w: 150, pyrometerSide: 'left' }
      ],
      cornices: [
        { id: 'cor1', x: 1880, y: 455, w: 105, cycleSec: 5.5, onSec: 3.6, phase: 0 },
        { id: 'cor2', x: 2015, y: 455, w: 105, cycleSec: 5.5, onSec: 3.6, phase: 1.4 }
      ],
      kilns: [
        {
          id: 'k1',
          x: 225,
          y: 500,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'red', connectedColor: 'yellow', initialTempC: 36, heatRate: 2.3, bridgeId: 'b1' },
            { id: 'z2', label: 'Z2', targetColor: 'blue', connectedColor: null, initialTempC: 2, bridgeId: 'b2' }
          ]
        },
        {
          id: 'k2',
          x: 695,
          y: 475,
          zones: [
            { id: 'z3', label: 'Z3', targetColor: 'green', connectedColor: 'red', initialTempC: 24, heatRate: 1.4, bridgeId: 'b3' }
          ]
        },
        {
          id: 'k3',
          x: 1245,
          y: 440,
          zones: [
            { id: 'z4', label: 'Z4', targetColor: 'yellow', connectedColor: 'blue', initialTempC: 10, heatRate: 1.1, bridgeId: 'b4' }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 585, y: 427, kilnId: 'k1' },
        { id: 'c2', x: 1135, y: 392, kilnId: 'k1' },
        { id: 'c3', x: 1390, y: 392, kilnId: 'k2' },
        { id: 'c4', x: 2220, y: 407, kilnId: 'k3' }
      ],
      obstacles: [
        { x: 800, y: 475, w: 32, h: 34, kind: 'movingIce', minX: 755, maxX: 885, speed: 110 },
        { x: 1730, y: 455, w: 34, h: 34, kind: 'movingIce', minX: 1655, maxX: 1840, speed: 125 }
      ],
      beacon: { x: 2640, y: 455 }
    },
    {
      id: 5,
      name: 'Level 5: Ultimate Pyrometer',
      difficulty: 'Expert',
      subtitle: 'Regulate Z1 → Z5 in sequence across interconnected glacier lanes and protect all five cores.',
      availableColors: ['red', 'blue', 'green', 'yellow'],
      timeLimitSec: 135,
      fogHazard: true,
      fogMode: 'periodic',
      worldWidth: 2940,
      windStrength: 36,
      spawn: { x: 70, y: 450 },
      platforms: [
        { id: 'p1', x: 0, y: 500, w: 360, h: 280, icicles: true },
        { id: 'p2_upper_a', x: 520, y: 405, w: 220, h: 44, floating: true, icicles: true },
        { id: 'p2_upper_b', x: 810, y: 405, w: 170, h: 44, floating: true, icicles: true },
        { id: 'p3_lower', x: 520, y: 535, w: 460, h: 245, icicles: false },
        { id: 'p4_upper', x: 1140, y: 415, w: 320, h: 44, floating: true, icicles: true },
        { id: 'p4_lower', x: 1140, y: 525, w: 390, h: 255, icicles: false },
        { id: 'p5', x: 1740, y: 455, w: 360, h: 325, icicles: true },
        { id: 'p6', x: 2260, y: 445, w: 200, h: 335, icicles: false },
        { id: 'p7', x: 2610, y: 435, w: 330, h: 345, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 360, y: 422, w: 160, pyrometerSide: 'left' },
        { id: 'b2', x: 360, y: 515, w: 160, pyrometerSide: 'left' },
        { id: 'b3', x: 980, y: 412, w: 160, pyrometerSide: 'left' },
        { id: 'b4', x: 980, y: 522, w: 160, pyrometerSide: 'right' },
        { id: 'b5', x: 2100, y: 445, w: 160, pyrometerSide: 'left' },
        { id: 'b6', x: 2460, y: 435, w: 150, pyrometerSide: 'right' }
      ],
      cornices: [
        { id: 'cor1', x: 1555, y: 435, w: 140, cycleSec: 5.4, onSec: 3.6, phase: 0 },
        { id: 'cor2', x: 1555, y: 505, w: 140, cycleSec: 5.4, onSec: 3.6, phase: 1.5 }
      ],
      kilns: [
        {
          id: 'k1',
          x: 225,
          y: 500,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'blue', connectedColor: 'red', initialTempC: 34, heatRate: 2.0, bridgeId: 'b1' },
            { id: 'z2', label: 'Z2', targetColor: 'yellow', connectedColor: 'green', initialTempC: 18, heatRate: 1.4, bridgeId: 'b2', requiresZone: 'z1' }
          ]
        },
        {
          id: 'k2',
          x: 895,
          y: 405,
          zones: [
            { id: 'z3', label: 'Z3', targetColor: 'red', connectedColor: 'yellow', initialTempC: 16, heatRate: 1.1, bridgeId: 'b3', requiresZone: 'z2' }
          ]
        },
        {
          id: 'k3',
          x: 895,
          y: 535,
          zones: [
            { id: 'z4', label: 'Z4', targetColor: 'green', connectedColor: 'blue', initialTempC: 10, heatRate: 0.9, bridgeId: 'b4', requiresZone: 'z3' }
          ]
        },
        {
          id: 'k4',
          x: 1920,
          y: 455,
          zones: [
            { id: 'z5', label: 'Z5', targetColor: 'yellow', connectedColor: 'red', initialTempC: 0, heatRate: 0.45, bridgeIds: ['b5', 'b6'], requiresZone: 'z4' }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 615, y: 357, kilnId: 'k1' },
        { id: 'c2', x: 635, y: 487, kilnId: 'k1' },
        { id: 'c3', x: 1320, y: 367, kilnId: 'k2' },
        { id: 'c4', x: 1350, y: 477, kilnId: 'k3' },
        { id: 'c5', x: 2360, y: 397, kilnId: 'k4' }
      ],
      obstacles: [
        { x: 560, y: 535, w: 36, h: 34, kind: 'block' },
        { x: 755, y: 535, w: 38, h: 34, kind: 'block' },
        { x: 1185, y: 525, w: 36, h: 34, kind: 'block' },
        { x: 655, y: 405, w: 28, h: 30, kind: 'movingIce', minX: 640, maxX: 730, speed: 95 },
        { x: 685, y: 535, w: 30, h: 30, kind: 'snowball', minX: 660, maxX: 745, speed: 90 },
        { x: 1410, y: 525, w: 32, h: 34, kind: 'movingIce', minX: 1385, maxX: 1495, speed: 110 }
      ],
      beacon: { x: 2790, y: 435 }
    }
  ];

  global.CBP = global.CBP || {};
  global.CBP.LEVELS = LEVELS;
})(window);
