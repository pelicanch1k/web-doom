# 04: Shotgun, Pickups, and weapon switching

**What to build:** Resource **Pickup**s and a second gun make the **Level** worth exploring. The **Player** finds the **Shotgun**, gaining 8 **Shells** and equipping it; collects **Bullets**, **Shells**, and **Medkit**s automatically only when they have an effect; and switches between **Fist**, **Pistol**, and **Shotgun** with keys 1, 2, and 3. The **Shotgun** spends one **Shells** and fires a seeded spread of seven pellets that can hit multiple **Enemy**s.

**Blocked by:** 03 (Pistol, Soldier, and the death loop)

**Status:** ready-for-agent

- [ ] `g` collects the **Shotgun** only when not yet owned, grants 8 **Shells**, and equips the **Shotgun** once; it is left in place otherwise.
- [ ] `b` and `s` add fixed amounts of **Bullets** and **Shells** up to the caps of 200 and 50, and are left in place at the cap and never wasted.
- [ ] `m` and `M` heal 10 or 25 **Health** up to 100, are collected automatically within pickup radius, and are left in place at full **Health**.
- [ ] Collecting a **Pickup** emits its event and removes it from the **Level**; pickups render as billboard sprites via the generated atlas.
- [ ] Keys 1, 2, and 3 select **Fist**, **Pistol**, and **Shotgun** only when owned; firing an empty **Shotgun** or **Pistol** switches to the **Fist** with an empty click.
- [ ] The **Shotgun** respects its cooldown, spends 1 **Shells** per shot, and fires 7 independently spread pellets within roughly ±12° using the seeded RNG; each pellet stops at the first wall or nearest live **Enemy**; the same seed and inputs reproduce identical outcomes and different seeds produce different spreads.
- [ ] Generated **Pickup** and first-person **Shotgun** frames render; the status bar switches its **Ammo** readout with the current **Weapon**.
- [ ] **Session** tests cover every pickup rule, cap, no-waste behavior, weapon ownership and switching, empty fallback, and deterministic spread; **Frame** tests cover pickup sprites and **Shotgun** fire-frame overlay.
