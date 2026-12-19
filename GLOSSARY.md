# Web Doom

A single-player, browser-based Doom-like shooter rendered with a grid raycaster. This glossary fixes the vocabulary for its world, actors, combat, and items.

## Language

### World

**Level**:
The single handcrafted map, stored as an ASCII grid, that a **Run** takes place on.
_Avoid_: map, stage, mission, world

**Tile**:
One cell of the **Level** grid. A **Tile** is either a wall or a floor; a floor may hold a **Pickup**, spawn an **Enemy**, or hold the **Exit**.
_Avoid_: cell, block, square

**Exit**:
The wall switch at the end of the **Level** that ends a **Run** when used.
_Avoid_: goal, finish, portal, exit pad

**Run**:
One play-through of the **Level**, from the **Player** spawn until the **Exit** is used or **Health** reaches 0.
_Avoid_: game, session, attempt

### Actors

**Player**:
The human-controlled character and the only actor the user steers, carrying **Health**, **Ammo**, and **Weapon**s.
_Avoid_: hero, character, marine

**Enemy**:
A hostile actor driven by the game. The three kinds are **Soldier**, **Imp**, and **Demon**.
_Avoid_: monster, mob, NPC

**Soldier**:
A ranged **Enemy** that attacks the **Player** with hitscan fire.
_Avoid_: zombie, trooper, guard

**Imp**:
An **Enemy** that throws a slow fireball the **Player** can dodge.
_Avoid_: thrower, caster

**Demon**:
A fast melee **Enemy** that charges the **Player**.
_Avoid_: pinky, rusher, demon rusher

### Combat

**Weapon**:
A tool the **Player** fires. The **Player** carries a **Fist**, a **Pistol**, and a **Shotgun**.
_Avoid_: gun, armament

**Fist**:
The **Weapon** the **Player** falls back on when no **Ammo** remains.
_Avoid_: punch, melee, kick

**Pistol**:
A hitscan **Weapon** that spends **Bullets**.
_Avoid_: handgun, sidearm

**Shotgun**:
A hitscan **Weapon** that spends **Shells** and fires a spread of pellets.
_Avoid_: scattergun, boomstick

**Health**:
The **Player**'s life total, from 0 to 100; at 0 the **Run** ends.
_Avoid_: HP, life, vitality

**Ammo**:
The expendable resource a **Weapon** spends when fired. The two kinds are **Bullets** and **Shells**.
_Avoid_: ammunition, munitions

**Bullets**:
The **Ammo** spent by the **Pistol**.
_Avoid_: clips, rounds

**Shells**:
The **Ammo** spent by the **Shotgun**.
_Avoid_: buckshot, shells ammo

### Items

**Pickup**:
An item on a **Tile** that the **Player** collects automatically by walking over it. Pickups are **Medkit**s and **Ammo**.
_Avoid_: powerup, item, drop

**Medkit**:
A **Pickup** that restores **Health** (+10 or +25).
_Avoid_: health pack, stimpack, medipack
