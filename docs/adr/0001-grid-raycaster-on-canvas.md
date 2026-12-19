# Grid raycaster on Canvas 2D instead of real 3D

We render the game as a 2.5D grid raycaster into a Canvas 2D framebuffer, written in strict TypeScript with Vite and no game framework. Doom-style play needs no camera pitch, jump, or rooms over rooms: textured walls, billboard sprites, and a z-buffer give the right look with far less code and far easier testing than a 3D engine.

## Considered Options

- **WebGL renderer from scratch**: more flexible, but shader and mesh complexity is not worth it for a game without vertical camera movement.
- **Three.js / WebGL framework**: fast 3D, but a dependency and a modern-3D feel instead of a retro raycaster.
- **Plain JS with ES modules and no build step**: fewer tools, but no type checking and a worse TDD feedback loop.
