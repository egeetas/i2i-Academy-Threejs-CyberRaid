# 🌌 CYBER-RAID: COSMIC STORM

```
   ______  __  __  ____    ______  ____         ____    ___    ____ ____  
  / ____/  \ \/ / / __ )  / ____/ / __ \       / __ \  /   |  /  _// __ \ 
 / /        \  / / __  | / __/   / /_/ /______/ /_/ / / /| |  / / / / / / 
/ /___      / / / /_/ / / /___  / _, _//_____/ _, _/ / ___ |_/ / / /_/ /  
\____/     /_/ /_____/ /_____/ /_/ |_|      /_/ |_| /_/  |_/___//_____/   
                                                                      
          -- NEURAL VISOR OVERLAY // ARCADE ROGUELITE --
```

**CYBER-RAID: COSMIC STORM** is a premium, high-octane 3D space shooter built with **React**, **Three.js**, and **React Three Fiber (R3F)**. The game implements a state-of-the-art cyberpunk telemetry dashboard overlay, progressive wave mechanics, procedural audio synthesis, and tactical roguelite spaceship upgrade trees.

---

## 🎮 Cockpit Manual & Controls

Navigate the spacecraft through dense grid lanes using the custom flight-stick controls:

*   **Move Left/Right**: `[A]` / `[D]` or `[Left Arrow]` / `[Right Arrow]` (strafes between grid sectors).
*   **Throttle Forward (Boost)**: `[W]` / `[Up Arrow]` (maneuvers forward and fires reactor thruster boost automatically).
*   **Throttle Backward**: `[S]` / `[Down Arrow]` (maneuvers backward to buy reaction time against obstacles).
*   **Fire Weapon**: `[SPACE]` (discharges lasers).
*   **Open Configuration Menu**: `[CONFIG_SETTINGS // ⚙]` button in the top right (pauses flight and displays cockpit key guides).

---

## 🛠️ Project Architecture & Component Stack

The codebase is split into modular components for optimal reactivity, HMR consistency, and clean separation of concerns:

1.  [`src/App.jsx`](file:///Users/egetas/Desktop/game/src/App.jsx): Main stage phase controller, linking canvas fiber instances to HUD dashboards.
2.  [`src/components/GameWorld.jsx`](file:///Users/egetas/Desktop/game/src/components/GameWorld.jsx): Handles 3D WebGL meshes (Magma Meteors, Dreadnought Boss, Spacecraft engines), collision metrics, and frame updates.
3.  [`src/components/Hud.jsx`](file:///Users/egetas/Desktop/game/src/components/Hud.jsx): Visa telemetry monitors, roguelike perk matrices, keyboard guides, and custom SVG branding emblems.
4.  [`src/utils/sounds.js`](file:///Users/egetas/Desktop/game/src/utils/sounds.js): Sound synthesis engine utilizing the browser **Web Audio API** to generate real-time laser sweeps, explosions, alarm sweeps, and thruster rumbles without external assets.

---

## ⚠️ PROPRIETARY SOFTWARE LICENSE & TERMS OF USE

**Copyright (c) 2026. All Rights Reserved.**

### 1. Ownership & Licensing Restrictions
This software, including all source code files, custom visual assets, CSS styling matrices, procedural sound algorithms, and logo configurations, is the exclusive proprietary property of the owner. 

### 2. Forbidden Actions
Without prior written authorization from the owner, the following acts are strictly prohibited:
*   **No Copying or Redistribution**: You may not copy, duplicate, clone, translate, publish, or distribute the source code or binary builds of this project.
*   **No Commercial Use**: You may not use this software, or any portion of it, for commercial sales, monetization, public arcade deployments, or revenue-generating activities.
*   **No Derivative Works**: You may not modify, refactor, rewrite, or build derivative products based on the source code, game mechanics, or visual components of this software.

### 3. Termination
Any unauthorized usage of the code in breach of these terms will immediately terminate your permission to access or view the repository, and may subject the violating party to intellectual property claims.
