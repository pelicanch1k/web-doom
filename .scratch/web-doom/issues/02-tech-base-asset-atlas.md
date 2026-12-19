# 02: Tech-base asset atlas and textured world

**What to build:** The raycaster room now looks like the chosen tech-base theme: dark blue-gray metal wall panels, industrial floor and ceiling textures, and distance shading. All textures are original pixel art produced by a deterministic generator script in the repo and committed as PNGs; the Canvas keeps crisp pixels when scaling.

**Blocked by:** 01 (Walking skeleton: title to playable movement in a raycaster room)

**Status:** ready-for-agent

- [ ] A repeatable generator script writes the tech-base wall, floor, and ceiling textures as PNG files plus atlas metadata, and its committed output is deterministic.
- [ ] The **Frame** renderer maps wall textures with correct column and height sampling and applies distance shading that darkens farther walls.
- [ ] Floor and ceiling are textured rather than flat-colored and scale correctly with distance.
- [ ] The viewport renders at low internal resolution and scales with nearest-neighbor filtering so pixels stay crisp at any window size.
- [ ] **Frame** tests use a small synthetic atlas to assert texture sampling, shaded pixels, and floor/ceiling output without a browser.
