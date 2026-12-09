# Crevasse Bridge Pyrometer

A 2D HTML5 Canvas alpine logic-puzzle platformer built with vanilla HTML, CSS, and JavaScript—no external game engines or frameworks required.

## Concept & Core Mechanics
You play as an alpine glaciology engineer crossing a fractured icefield across **five handcrafted levels**.
- **Crevasse-Bridge Pyrometer & Kiln Zones**: Each Kiln Station contains color-coded **Kiln Zones** (`Red`, `Blue`, `Green`, `Yellow`) linked to **Ice Bridges** spanning deep crevasses.
- **Match & Regulate**: Match each Kiln Zone's connected filament color to its outer **Target Color** ring to regulate kiln temperature (`-12°C SAFE`) and solidify its Ice Bridge.
- **Prevent Overheating & Core Melt**: Mismatched filaments raise zone temperature past the `50°C` max safe limit. Above `60°C`, linked **Fragile Glowing Cores** begin melting—if any core melts to `0%`, the expedition fails.
- **Unlock & Advance**: Regulate all required Kiln Zones, keep every Fragile Core safe and collected, and reach the **Outpost Beacon** before the countdown hits `00:00`.

## Controls
- **Move**: `A` / `D` or `Left` / `Right` Arrow
- **Jump**: `W`, `Up` Arrow, or `Space`
- **Select Filament Color**: `1` (Red), `2` (Blue), `3` (Green), `4` (Yellow), `Q` (Cycle), or click the top HUD buttons
- **Connect Filament**: `E` near a Kiln Station, or `Left Click` on a Kiln Zone / Pyrometer Assembly / Ice Bridge
- **Rotate Kiln Connections**: `F`, `Right Click` on a Kiln/Bridge, or click `↻ ROTATE [F]`
- **Pause / Resume**: `Esc` or `P` (or HUD `⏸` button)
- **Instant Restart Level**: `R` (or HUD `↺` button)
- **Mute / Unmute Audio**: `M` (or `🔊` button)

## Five Levels
1. **Level 1 — Basic Alignment** (*Tutorial*): Controlled single-screen room with 1 Kiln Zone, 1 Fragile Core, 2 filament colors (`Red`, `Blue`), and step-by-step tutorial prompts.
2. **Level 2 — Dual Target Challenge** (*Easy*): 2 Kiln Zones, 2 Fragile Cores, 3 filament colors, split upper/lower ice lanes, gradual drifting fog, and an `85s` timer.
3. **Level 3 — Frozen Crossroads** (*Medium*): 3 sequential Kiln Zones (`Z1 → Z2 → Z3`), 3 Fragile Cores, 4 filament colors, interconnected ice bridges, rolling snowballs, and a 3-mistake limit.
4. **Level 4 — Blizzard Pressure** (*Hard*): 4 Kiln Zones with priority temperature pressure, 4 Fragile Cores, periodic blizzard whiteout fog, shearing snow cornices, and moving ice hazards.
5. **Level 5 — Ultimate Pyrometer** (*Expert*): 5 sequential Kiln Zones (`Z1 → Z5`), 5 Fragile Cores, multi-tier interconnected bridge lanes, combined hazards, and a finale completion animation.

Progress (`unlockedMaxLevel` and completed levels) is saved automatically in `localStorage` and can be replayed or reset from the **Select Level** screen.

## How to Run

### Option 1: Open Directly in Browser
Open `index.html` directly in any modern desktop browser (Chrome, Edge, Firefox, Safari). All scripts load via standard `<script defer>` tags so no server or build step is required.

### Option 2: Run with a Local Development Server
Using Python 3 from the project root:

```bash
python -m http.server 8080
```

Then visit `http://localhost:8080` in your browser.

## Project Structure
```text
├── index.html          # Semantic stage, HUD, menus, and script loader
├── style.css           # Alpine icefield theme, HUD, transitions, and responsive layout
├── game.js             # Initialization system, state machine, input, HUD sync, and game loop
├── README.md           # Documentation and launch instructions
└── src/
    ├── config.js       # Theme palette, physics constants, filament colors, thermal thresholds
    ├── audio.js        # Procedural Web Audio API SFX and snowstorm ambience
    ├── levels.js       # Handcrafted 5-level definitions and progression metadata
    ├── world.js        # Alpine environment renderer, kiln logic, fog, cornices, and snowfall
    └── entities.js     # Explorer physics/animations, pyrometer raycast, and crystal particles
```
