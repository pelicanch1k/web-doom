# 03: Pistol, Soldier, and the death loop

**What to build:** A complete fight against a **Soldier**. The **Player** fires the **Pistol** with the left mouse button (hitscan, **Bullets**, cooldown) and falls back to the **Fist** with an empty click when out of ammo. **Soldier**s placed in the **Level** wake when they see or hear the **Player**, navigate around walls, and attack with hitscan fire. Hits interrupt with pain, reduce **Health**, play a death animation, leave a corpse, and count as kills. The bottom status bar shows **Health**, the current **Weapon**, and its **Ammo**. Fatal damage shows the death screen with Retry and Title; Retry starts a fresh **Run**.

**Blocked by:** 02 (Tech-base asset atlas and textured world)

**Status:** ready-for-agent

- [ ] `S` spawns a **Soldier**; firing the **Pistol** sends one hitscan ray that stops at the first wall or nearest live **Enemy**, spends 1 **Bullets**, and respects its cooldown.
- [ ] The **Fist** is always available as a short-range melee **Weapon**; firing an empty **Weapon** emits an empty-click event, does not fire, and switches the **Player** to the **Fist**.
- [ ] Keys 1 and 2 switch between the owned **Fist** and **Pistol**.
- [ ] **Soldier**s wake on line of sight or nearby **Weapon** fire, path around walls toward the **Player** without walking through walls or stacking, and attack with hitscan only when they have line of sight.
- [ ] Hits trigger a brief pain state, reduce **Enemy** **Health**, and at 0 play a death animation and leave a permanent non-blocking, non-targetable corpse while incrementing kills.
- [ ] The **Player** starts with 100 **Health**; **Enemy** attacks reduce it, emit hurt feedback, and at 0 end the **Run** as dead, showing the death screen where Retry rebuilds a fresh **Run** and Title returns to the title screen.
- [ ] Generated first-person **Weapon** sprites (including fire frames) and **Soldier** sprite frames render correctly; the status bar reflects **Health**, current **Weapon**, and **Ammo**.
- [ ] **Session** tests cover hitscan order and wall occlusion, **Ammo** spend, cooldown, **Fist**, empty click, **Soldier** wake/navigation/attack, pain, death, corpse, kills, hurt, death, Retry, and the firing animation state exposed in the snapshot; **Frame** tests cover **Soldier** billboard rendering and the first-person **Weapon** overlay with fire frame.
