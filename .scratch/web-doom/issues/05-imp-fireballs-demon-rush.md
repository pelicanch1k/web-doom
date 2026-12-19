# 05: Imp fireballs and Demon rush

**What to build:** The other two **Enemy** kinds complete the roster. **Imp**s keep their distance and throw slow, dodgeable fireballs that vanish when they hit walls and damage the **Player** on a direct hit; **Demon**s charge quickly and attack in melee. Both wake, navigate around walls, react with pain, play death animations, and leave corpses like the **Soldier**, each with its own generated sprite frames.

**Blocked by:** 03 (Pistol, Soldier, and the death loop)

**Status:** ready-for-agent

- [ ] `I` spawns an **Imp** that wakes and navigates like other **Enemy**s, throws a fireball on a cooldown, and swipes at the **Player** in melee range.
- [ ] A fireball travels in a straight line, vanishes on wall impact, damages the **Player** on a direct hit and then vanishes, deals no splash damage, can be dodged, and never harms through walls.
- [ ] `D` spawns a **Demon** whose chase is faster than other **Enemy**s and whose melee attack deals damage on a cooldown; its pain chance is lower than the other kinds.
- [ ] **Imp** and **Demon** hits trigger pain, reduce **Health**, play death animations, leave permanent corpses, and increment kills.
- [ ] Generated **Imp**, **Demon**, and fireball sprite frames render as depth-aware billboards, and firing/impact states are observable in the snapshot.
- [ ] **Session** tests cover **Imp** wake/attack/fireball flight/wall impact/dodge/direct hit and **Demon** fast chase/melee; fixture maps with all three **Enemy** kinds prove no regressions.
- [ ] **Frame** tests cover **Imp**, **Demon**, and fireball sprite projection, distance scaling, and occlusion by walls.
