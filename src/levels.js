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
      name: 'Level 1: Moraine Threshold',
      subtitle: 'Match each Kiln Zone to its Target Color (Red & Blue) to stabilize bridges and protect the cores.',
      worldWidth: 1620,
      windStrength: 0,
      spawn: { x: 80, y: 450 },
      platforms: [
        { id: 'p1', x: 0, y: 500, w: 390, h: 280, icicles: true },
        { id: 'p2', x: 540, y: 470, w: 360, h: 310, icicles: false },
        { id: 'p3', x: 1050, y: 440, w: 570, h: 340, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 390, y: 486, w: 150, pyrometerSide: 'left' },
        { id: 'b2', x: 900, y: 456, w: 150, pyrometerSide: 'right' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 250,
          y: 500,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'red', connectedColor: null, bridgeId: 'b1' }
          ]
        },
        {
          id: 'k2',
          x: 685,
          y: 470,
          zones: [
            { id: 'z2', label: 'Z2', targetColor: 'blue', connectedColor: 'red', bridgeId: 'b2' }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 785, y: 422, kilnId: 'k1' },
        { id: 'c2', x: 1210, y: 392, kilnId: 'k2' }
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
      subtitle: 'Rotate or switch swapped filaments at Kiln 1 (Green & Yellow), then match Kiln 2 (Red).',
      worldWidth: 1960,
      windStrength: 0,
      spawn: { x: 75, y: 460 },
      platforms: [
        { id: 'p1', x: 0, y: 510, w: 380, h: 270, icicles: true },
        { id: 'p2', x: 530, y: 475, w: 390, h: 305, icicles: true },
        { id: 'p3', x: 1070, y: 435, w: 360, h: 345, icicles: false },
        { id: 'p4', x: 1580, y: 460, w: 380, h: 320, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 380, y: 494, w: 150, pyrometerSide: 'left' },
        { id: 'b2', x: 920, y: 456, w: 150, pyrometerSide: 'left' },
        { id: 'b3', x: 1430, y: 448, w: 150, pyrometerSide: 'right' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 245,
          y: 510,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'green', connectedColor: 'yellow', bridgeId: 'b1' },
            { id: 'z2', label: 'Z2', targetColor: 'yellow', connectedColor: 'green', bridgeId: 'b2' }
          ]
        },
        {
          id: 'k2',
          x: 1215,
          y: 435,
          zones: [
            { id: 'z3', label: 'Z3', targetColor: 'red', connectedColor: 'blue', bridgeId: 'b3' }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 725, y: 427, kilnId: 'k1' },
        { id: 'c2', x: 1320, y: 387, kilnId: 'k1' },
        { id: 'c3', x: 1680, y: 412, kilnId: 'k2' }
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
      subtitle: 'Regulate both dual-zone Kiln Stations across upper and lower glacier shelves.',
      worldWidth: 2220,
      windStrength: 20,
      spawn: { x: 70, y: 440 },
      platforms: [
        { id: 'p1', x: 0, y: 490, w: 380, h: 290, icicles: true },
        { id: 'p2', x: 530, y: 430, w: 340, h: 350, icicles: true },
        { id: 'p3', x: 1020, y: 520, w: 400, h: 260, icicles: false },
        { id: 'p4', x: 1570, y: 440, w: 650, h: 340, icicles: true }
      ],
      bridges: [
        { id: 'b1', x: 380, y: 462, w: 150, pyrometerSide: 'left' },
        { id: 'b2', x: 870, y: 478, w: 150, pyrometerSide: 'right' },
        { id: 'b3', x: 1420, y: 482, w: 150, pyrometerSide: 'left' }
      ],
      kilns: [
        {
          id: 'k1',
          x: 245,
          y: 490,
          zones: [
            { id: 'z1', label: 'Z1', targetColor: 'blue', connectedColor: 'red', bridgeId: 'b1' },
            { id: 'z2', label: 'Z2', targetColor: 'red', connectedColor: null, bridgeId: 'b2' }
          ]
        },
        {
          id: 'k2',
          x: 1190,
          y: 520,
          zones: [
            { id: 'z3', label: 'Z3', targetColor: 'yellow', connectedColor: 'green', bridgeId: 'b3' },
            { id: 'z4', label: 'Z4', targetColor: 'green', connectedColor: 'yellow', bridgeId: null }
          ]
        }
      ],
      cores: [
        { id: 'c1', x: 700, y: 382, kilnId: 'k1' },
        { id: 'c2', x: 1325, y: 472, kilnId: 'k2' },
        { id: 'c3', x: 1810, y: 392, kilnId: 'k2' }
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
      subtitle: 'Three Kiln Stations guard four bridges. Keep overheating down to save all four cores.',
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
