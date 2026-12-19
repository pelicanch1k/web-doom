# 06: Exit, victory, and Run lifecycle

**What to build:** Every **Run** has a finish line and clean restarts. The **Exit** is a wall switch **Tile**; pressing E while close enough and facing it ends the **Run** in victory and shows a victory screen with elapsed time and kills. Elapsed time counts only active play, never paused time. Restart and Retry always rebuild a fresh **Run** with initial **Player** state, restored **Enemy**s and **Pickup**s, and a zeroed timer. A malformed ASCII **Level** shows a clear error instead of a broken game.

**Blocked by:** 03 (Pistol, Soldier, and the death loop)

**Status:** ready-for-agent

- [ ] `E` places an **Exit** wall switch **Tile** rendered with a switch texture; using E within interaction range (~1.2 tiles) while facing the **Exit** ends the **Run** and emits the exit event.
- [ ] Use (E) anywhere else is a no-op; there are no doors, keys, or other interactions.
- [ ] The victory state stops further simulation, and the victory screen shows elapsed time and kills with Play again and Title actions.
- [ ] Elapsed time accumulates only from active simulation ticks and does not advance while paused; it resets on Restart and Retry.
- [ ] Restart from pause or victory and Retry from death produce a fresh initial snapshot (starting **Health**, **Ammo**, **Weapon** ownership, all **Enemy**s alive, all **Pickup**s restored, timer 0).
- [ ] An invalid ASCII **Level** (unknown symbol, non-rectangular grid, missing or duplicate **Player** spawn, missing **Exit**) surfaces a clear error message to the user instead of starting a broken **Run**.
- [ ] **Session** tests cover **Exit** range/facing/use no-op, victory, stats, timer with pause, fresh restart and retry, and invalid **Level** rejection; **Frame** tests cover the **Exit** switch texture.
