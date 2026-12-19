# 01: Walking skeleton: title to playable movement in a raycaster room

**What to build:** A player can open the game locally, start from the title screen, and walk around a solid, walled **Level** in first person. The **Player** turns with the mouse (Pointer Lock), moves with WASD and the arrow keys, collides and slides along walls, and sees the room through a grid raycaster drawn to a low-resolution Canvas. Esc pauses the game with Resume, Restart, and Title actions. The project ships with its dev, build, and test tooling, and the first tests establish the two seams from the spec.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `npm run dev` serves the game, `npm run build` produces a static bundle, `npm run test` runs Vitest, and TypeScript runs in strict mode.
- [ ] The title screen shows Start and Controls; pressing Start opens the **Level**, hides the title, and captures the mouse with Pointer Lock.
- [ ] An ASCII **Level** using `#` for walls, `.` for floor, and `P` for the **Player** spawn is parsed; non-rectangular grids, unknown symbols, and missing or duplicate `P` are rejected with a clear error.
- [ ] WASD and arrow keys move and strafe the **Player**; mouse movement turns the view; movement collides with walls, slides along them instead of sticking, and treats out-of-bounds as solid.
- [ ] The raycaster draws walls with correct perspective plus flat-colored floor and ceiling, renders at a low internal resolution, and scales to the viewport.
- [ ] Esc pauses: simulation ticks stop, Pointer Lock releases, and Resume, Restart, and Title work.
- [ ] Tests drive the **Session** seam (parsing, fixed-step movement, collision, pause stops ticking) and the **Frame** seam (wall projection and floor/ceiling pixels) headlessly with a fixed seed.
