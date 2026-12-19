import { describe, expect, test } from "vitest";

import type { DomainEvent } from "../../src/session/events";
import {
  createSession,
  type InputFrame,
  type Session,
  TICK_RATE,
} from "../../src/session/session";

const CORRIDOR = [
  "E#########",
  "#........#",
  "#.P......#",
  "#........#",
  "##########",
].join("\n");

const OPEN_ROOM = [
  "E########",
  "#.......#",
  "#.......#",
  "#.......#",
  "#...P...#",
  "#.......#",
  "#.......#",
  "#.......#",
  "#########",
].join("\n");

const FIXED_SEED = 0x5eed;

function input(overrides: Partial<InputFrame> = {}): InputFrame {
  return {
    forward: 0,
    strafe: 0,
    run: false,
    turn: 0,
    ...overrides,
  };
}

function start(
  levelText: string,
  options: { readonly seed?: number; readonly startAngle?: number } = {},
): Session {
  return createSession(levelText, {
    seed: FIXED_SEED,
    ...options,
  });
}

function ticks(session: Session, count: number, frame: InputFrame): DomainEvent[] {
  const events: DomainEvent[] = [];
  for (let i = 0; i < count; i += 1) {
    events.push(...session.tick(frame));
  }
  return events;
}

function eventsOfType<T extends DomainEvent["type"]>(
  events: readonly DomainEvent[],
  type: T,
): Extract<DomainEvent, { type: T }>[] {
  return events.filter(
    (event): event is Extract<DomainEvent, { type: T }> => event.type === type,
  );
}

function enemyById(session: Session, id: string) {
  const enemy = session.snapshot().enemies.find((candidate) => candidate.id === id);
  if (enemy === undefined) {
    throw new Error(`Missing Enemy ${id}`);
  }
  return enemy;
}

describe("Session Pistol", () => {
  test("fires a shot that spends 1 Bullets and exposes the firing animation", () => {
    const session = start(CORRIDOR);

    const events = session.tick(input({ fire: true }));

    expect(events).toContainEqual({ type: "shot-fired", weapon: "pistol" });
    const player = session.snapshot().player;
    expect(player.ammo.bullets).toBe(39);
    expect(player.firing).not.toBeNull();
    expect(player.firing?.weapon).toBe("pistol");
    expect(player.firing?.duration).toBeCloseTo(0.2, 6);
    expect(player.firing?.timer).toBeCloseTo(0.2, 6);
  });

  test("gates held fire on the Pistol's 0.4 second cooldown", () => {
    const session = start(CORRIDOR);

    expect(session.tick(input({ fire: true }))).toContainEqual({
      type: "shot-fired",
      weapon: "pistol",
    });
    expect(session.snapshot().player.ammo.bullets).toBe(39);

    // 23 more ticks is still short of 0.4 s (24 ticks).
    ticks(session, 23, input({ fire: true }));
    expect(session.snapshot().player.ammo.bullets).toBe(39);

    const events = session.tick(input({ fire: true }));
    expect(eventsOfType(events, "shot-fired")).toHaveLength(1);
    expect(session.snapshot().player.ammo.bullets).toBe(38);

    // Held fire for 1 second fires at t = 0, 0.4, 0.8.
    const fresh = start(CORRIDOR);
    const all = ticks(fresh, TICK_RATE, input({ fire: true }));
    expect(eventsOfType(all, "shot-fired")).toHaveLength(3);
    expect(fresh.snapshot().player.ammo.bullets).toBe(37);
  });

  test("returns the firing animation to idle when it finishes", () => {
    const session = start(CORRIDOR);
    session.tick(input({ fire: true }));

    ticks(session, 6, input());
    expect(session.snapshot().player.firing?.timer).toBeCloseTo(0.1, 6);

    ticks(session, 5, input());
    expect(session.snapshot().player.firing).not.toBeNull();

    ticks(session, 1, input());
    expect(session.snapshot().player.firing).toBeNull();
  });

  test("hits the nearest live Enemy on the view ray and only that Enemy", () => {
    const twoSoldiers = [
      "E##########",
      "#.........#",
      "#.P..S..S.#",
      "#.........#",
      "###########",
    ].join("\n");
    const session = start(twoSoldiers);

    const events = session.tick(input({ fire: true }));

    expect(events).toContainEqual({ type: "shot-fired", weapon: "pistol" });
    expect(enemyById(session, "soldier-1").health).toBe(18);
    expect(enemyById(session, "soldier-2").health).toBe(30);
  });

  test("does not hit an Enemy behind a wall", () => {
    const walledOff = [
      "E########",
      "#...P...#",
      "#...##..#",
      "#...S...#",
      "#.......#",
      "#########",
    ].join("\n");
    const session = start(walledOff, { startAngle: Math.PI / 2 });

    const events = session.tick(input({ fire: true }));

    expect(events).toContainEqual({ type: "shot-fired", weapon: "pistol" });
    expect(eventsOfType(events, "enemy-pain")).toEqual([]);
    expect(eventsOfType(events, "enemy-died")).toEqual([]);
    expect(enemyById(session, "soldier-1").health).toBe(30);
  });

  test("hits an Enemy in front of a wall and ignores an Enemy outside the ray", () => {
    const room = [
      "E#########",
      "#........#",
      "#.P...S..#",
      "#.....S..#",
      "#........#",
      "##########",
    ].join("\n");
    const session = start(room);

    session.tick(input({ fire: true }));

    expect(enemyById(session, "soldier-1").health).toBe(18);
    expect(enemyById(session, "soldier-2").health).toBe(30);
  });

  test("a latent Pain or death roll is seeded deterministically from the Session seed", () => {
    const twoSoldiers = [
      "E##########",
      "#.........#",
      "#.P..S..S.#",
      "#.........#",
      "###########",
    ].join("\n");

    const run = (seed: number): readonly DomainEvent[] =>
      start(twoSoldiers, { seed }).tick(input({ fire: true }));

    expect(run(123)).toEqual(run(123));
  });
});

describe("Session Fist", () => {
  test("is always available, hits a nearby Enemy for 8 damage, and spends no Ammo", () => {
    const closeQuarters = [
      "E######",
      "#.PS..#",
      "#.....#",
      "#######",
    ].join("\n");
    const session = start(closeQuarters);

    const switched = session.tick(input({ selectWeapon: "fist" }));
    expect(switched).toContainEqual({ type: "weapon-switched", weapon: "fist" });

    const events = session.tick(input({ fire: true }));

    expect(events).toContainEqual({ type: "shot-fired", weapon: "fist" });
    expect(events).toContainEqual({ type: "fist-hit", enemyId: "soldier-1" });
    expect(enemyById(session, "soldier-1").health).toBe(22);
    expect(session.snapshot().player.ammo.bullets).toBe(40);
    expect(session.snapshot().player.firing?.weapon).toBe("fist");
  });

  test("misses an Enemy beyond its short melee range", () => {
    const tooFar = [
      "E#######",
      "#.P.S..#",
      "#......#",
      "########",
    ].join("\n");
    const session = start(tooFar);
    session.tick(input({ selectWeapon: "fist" }));

    const events = session.tick(input({ fire: true }));

    expect(events).toContainEqual({ type: "shot-fired", weapon: "fist" });
    expect(eventsOfType(events, "fist-hit")).toEqual([]);
    expect(enemyById(session, "soldier-1").health).toBe(30);
  });

  test("gates held fire on the Fist's 0.5 second cooldown", () => {
    const session = start(CORRIDOR);
    session.tick(input({ selectWeapon: "fist" }));

    const events = ticks(session, TICK_RATE, input({ fire: true }));

    // Shots at t = 0 and t = 0.5.
    expect(eventsOfType(events, "shot-fired")).toHaveLength(2);
    expect(
      eventsOfType(events, "shot-fired").every((event) => event.weapon === "fist"),
    ).toBe(true);
  });
});

const SHOTGUN_ROOM = [
  "E#########",
  "#.g......#",
  "#.....S..#",
  "#........#",
  "#.P......#",
  "#........#",
  "##########",
].join("\n");

/** Walks the Player onto a Shotgun Pickup and returns the armed Session. */
function shotgunSession(
  seed = FIXED_SEED,
  level = SHOTGUN_ROOM,
  startAngle = -Math.PI / 2,
): Session {
  const session = createSession(level, { seed, startAngle });
  let guard = 0;
  while (session.snapshot().player.weapon !== "shotgun" && guard < 300) {
    session.tick(input({ forward: 1 }));
    guard += 1;
  }
  expect(session.snapshot().player.weapon).toBe("shotgun");
  return session;
}

describe("Session Shotgun", () => {
  test("spends 1 Shell, fires, and gates on the 0.9 second cooldown", () => {
    const session = shotgunSession();
    expect(session.snapshot().player.ammo.shells).toBe(8);

    const fired = session.tick(input({ fire: true }));
    expect(fired).toContainEqual({ type: "shot-fired", weapon: "shotgun" });
    expect(session.snapshot().player.ammo.shells).toBe(7);
    expect(session.snapshot().player.firing?.weapon).toBe("shotgun");

    // 53 more ticks is still short of 0.9 s (54 ticks).
    ticks(session, 53, input({ fire: true }));
    expect(session.snapshot().player.ammo.shells).toBe(7);
    const second = session.tick(input({ fire: true }));
    expect(eventsOfType(second, "shot-fired")).toHaveLength(1);
    expect(session.snapshot().player.ammo.shells).toBe(6);

    // Held fire for 1 second fires at t = 0 and t = 0.9.
    const fresh = shotgunSession();
    const all = ticks(fresh, TICK_RATE, input({ fire: true }));
    expect(eventsOfType(all, "shot-fired")).toHaveLength(2);
    expect(fresh.snapshot().player.ammo.shells).toBe(6);
  });

  test("fires 7 pellets of 6 damage, each stopping at the nearest live Enemy", () => {
    const session = shotgunSession(
      FIXED_SEED,
      ["E#########", "#PgS.....#", "#........#", "##########"].join("\n"),
      0,
    );

    const events = session.tick(input({ fire: true }));

    expect(events).toContainEqual({ type: "shot-fired", weapon: "shotgun" });
    // 7 pellets x 6 damage kill the 30 Health Soldier at point-blank range.
    expect(enemyById(session, "soldier-1").state).toBe("dead");
    expect(session.snapshot().player.ammo.shells).toBe(7);
  });

  test("stops every pellet at a wall in front of an Enemy", () => {
    const session = shotgunSession(
      FIXED_SEED,
      [
        "E#########",
        "#.S......#",
        "####.....#",
        "#g.......#",
        "#P.......#",
        "##########",
      ].join("\n"),
      -Math.PI / 2,
    );

    const events = session.tick(input({ fire: true }));

    expect(events).toContainEqual({ type: "shot-fired", weapon: "shotgun" });
    expect(eventsOfType(events, "enemy-pain")).toEqual([]);
    expect(eventsOfType(events, "enemy-died")).toEqual([]);
    expect(enemyById(session, "soldier-1").health).toBe(30);
  });

  test("spreads pellets with the seeded RNG: same seed reproduces, different seeds differ, and one blast can hit multiple Enemies", () => {
    const spreadLevel = [
      "E#############",
      "#............#",
      "#............#",
      "#............#",
      "#....S.......#",
      "#P.g.S.......#",
      "#....S.....S.#",
      "#............#",
      "##############",
    ].join("\n");

    const blast = (seed: number) => {
      const session = shotgunSession(seed, spreadLevel, 0);
      const events = session.tick(input({ fire: true }));
      const health = session.snapshot().enemies.map((enemy) => enemy.health);
      return { events, health };
    };

    expect(blast(1)).toEqual(blast(1));
    expect(blast(1).health).not.toEqual(blast(2).health);

    const damaged = blast(1).health.filter((health) => health < 30).length;
    expect(damaged).toBeGreaterThanOrEqual(2);
  });

  test("selects the Shotgun with key 3 only once owned", () => {
    const unarmed = start(SHOTGUN_ROOM);
    expect(
      eventsOfType(unarmed.tick(input({ selectWeapon: "shotgun" })), "weapon-switched"),
    ).toEqual([]);

    const armed = shotgunSession();
    expect(armed.tick(input({ selectWeapon: "pistol" }))).toContainEqual({
      type: "weapon-switched",
      weapon: "pistol",
    });
    expect(armed.tick(input({ selectWeapon: "shotgun" }))).toContainEqual({
      type: "weapon-switched",
      weapon: "shotgun",
    });
    expect(armed.snapshot().player.weapon).toBe("shotgun");
  });

  test("falls back to the Fist with an empty click when the Shotgun is out of Shells", () => {
    const session = shotgunSession();
    let guard = 0;
    while (session.snapshot().player.ammo.shells > 0 && guard < 500) {
      session.tick(input({ fire: true }));
      guard += 1;
    }
    expect(session.snapshot().player.ammo.shells).toBe(0);
    ticks(session, 54, input());

    const events = session.tick(input({ fire: true }));

    expect(events).toContainEqual({ type: "empty-click", weapon: "shotgun" });
    expect(events).toContainEqual({ type: "weapon-switched", weapon: "fist" });
    expect(eventsOfType(events, "shot-fired")).toEqual([]);
    expect(session.snapshot().player.weapon).toBe("fist");
  });
});

describe("Session weapon selection and empty Weapons", () => {
  test("selects owned Weapons by key and ignores unowned or invalid selections", () => {
    const session = start(OPEN_ROOM);

    expect(session.tick(input({ selectWeapon: "fist" }))).toContainEqual({
      type: "weapon-switched",
      weapon: "fist",
    });
    expect(session.snapshot().player.weapon).toBe("fist");

    // Selecting the current Weapon is a no-op.
    expect(session.tick(input({ selectWeapon: "fist" }))).toEqual([]);

    expect(session.tick(input({ selectWeapon: "pistol" }))).toContainEqual({
      type: "weapon-switched",
      weapon: "pistol",
    });
    expect(session.snapshot().player.weapon).toBe("pistol");

    // Shotgun is not owned yet; unknown choices are ignored at runtime too.
    expect(session.tick(input({ selectWeapon: "shotgun" }))).toEqual([]);
    expect(
      session.tick(input({ selectWeapon: "plasma" as unknown as "fist" })),
    ).toEqual([]);
    expect(session.snapshot().player.weapon).toBe("pistol");
    expect(session.snapshot().player.ownedWeapons).toEqual(["fist", "pistol"]);
  });

  test("firing an empty Pistol clicks, does not fire, and switches to the Fist", () => {
    const session = start(CORRIDOR);
    let guard = 0;
    while (session.snapshot().player.ammo.bullets > 0 && guard < 5000) {
      session.tick(input({ fire: true }));
      guard += 1;
    }
    expect(session.snapshot().player.ammo.bullets).toBe(0);
    expect(session.snapshot().player.weapon).toBe("pistol");

    // Let the Pistol cooldown finish without firing.
    ticks(session, 24, input());

    const emptyEvents = session.tick(input({ fire: true }));

    expect(emptyEvents).toContainEqual({ type: "empty-click", weapon: "pistol" });
    expect(emptyEvents).toContainEqual({ type: "weapon-switched", weapon: "fist" });
    expect(eventsOfType(emptyEvents, "shot-fired")).toEqual([]);
    expect(session.snapshot().player.firing).toBeNull();
    expect(session.snapshot().player.weapon).toBe("fist");

    // Held fire now swings the Fist, which never runs out of Ammo.
    const nextEvents = session.tick(input({ fire: true }));
    expect(nextEvents).toContainEqual({ type: "shot-fired", weapon: "fist" });
    expect(session.snapshot().player.ammo.bullets).toBe(0);
  });
});
