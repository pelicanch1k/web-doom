# 07: Full Level and balance

**What to build:** One handcrafted tech-base **Level** that plays as a complete game: a start area, connected rooms and corridors, combat encounters with all three **Enemy** kinds, the **Shotgun**, enough **Medkit**s and **Ammo** for a careful **Player**, and an **Exit** at the end. It becomes the default **Level** the app loads, and encounters and starting values are tuned so a first-time **Player** can complete a **Run** without getting stuck on navigation or running dry.

**Blocked by:** 04 (Shotgun, Pickups, and weapon switching), 05 (Imp fireballs and Demon rush), 06 (Exit, victory, and Run lifecycle)

**Status:** ready-for-agent

- [ ] The default ASCII **Level** validates and contains a **Player** spawn, an **Exit**, at least one **Soldier**, **Imp**, and **Demon**, the **Shotgun** **Pickup**, and at least one of each **Pickup** kind (`m`, `M`, `b`, `s`).
- [ ] The layout has a readable flow from start to **Exit** with distinct combat spaces, cover, and sightlines that let each **Enemy** kind matter.
- [ ] All rooms, **Pickup**s, and the **Exit** are reachable; walls enclose the playable space, and **Enemy** navigation handles every corner and doorway without getting stuck.
- [ ] A careful **Run** is winnable with the **Health** and **Ammo** placed on the **Level**, while wasteful play still creates pressure; starting balance values are tuned against this **Level**.
- [ ] A full playthrough in a desktop browser from title through all three **Enemy** kinds, **Shotgun** acquisition, **Exit** activation, and victory succeeds with no console errors.
- [ ] Any affected fixtures or tests are updated so the whole suite still passes with the final **Level** as the default.
