import { describe, expect, test } from "vitest";

import type { DomainEvent } from "../../src/session/events";
import {
  createSession,
  type EnemySnapshot,
  type InputFrame,
  type Session,
} from "../../src/session/session";

const OPEN_DUEL = [
  "E#########",
  "#........#",
  "#.P...S..#",
  "#........#",
  "##########",
].join("\n");

const IMP_DUEL = [
  "E#########",
  "#........#",
  "#.P...I..#",
  "#........#",
  "##########",
].join("\n");

const ALL_KINDS = [
  "E############",
  "#...........#",
  "#.P..S..I...#",
  "#...........#",
  "#.....D.....#",
  "#...........#",
  "#############",
].join("\n");

const SEALED_IMP = [
  "E#########",
  "#P..#....#",
  "#...#.I..#",
  "#...#....#",
  "##########",
].join("\n");

const CLOSE_IMP = ["E########", "#.PI....#", "#########"].join("\n");
const CLOSE_DEMON = ["E########", "#.PD....#", "#########"].join("\n");

/** A long straight corridor so a fight can resolve before the Enemy closes in. */
function longCorridor(symbol: string): string {
  return [
    "E#################",
    `#P${".".repeat(14)}${symbol}#`,
    "##################",
  ].join("\n");
}

/** Same geometry for each kind: a wall hides the Player from the Enemy. */
function chaseCorridor(symbol: string): string {
  return [
    "E###########",
    "#P..#......#",
    "#...#......#",
    "#...#......#",
    `#...#..${symbol}...#`,
    "#..........#",
    "############",
  ].join("\n");
}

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

function start(levelText: string, options: { readonly seed?: number } = {}): Session {
  return createSession(levelText, { seed: FIXED_SEED, ...options });
}

function ticks(session: Session, count: number, frame: InputFrame = input()): DomainEvent[] {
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

function enemy(session: Session, id: string): EnemySnapshot {
  const found = session.snapshot().enemies.find((candidate) => candidate.id === id);
  if (found === undefined) {
    throw new Error(`Missing Enemy ${id}`);
  }
  return found;
}

/** Finds the first seed in 1..1000 that satisfies a scenario predicate. */
function findSeed(predicate: (seed: number) => boolean): number {
  for (let seed = 1; seed <= 1000; seed += 1) {
    if (predicate(seed)) {
      return seed;
    }
  }
  throw new Error("No seed satisfied the scenario");
}

/** Ticks until `done()` holds, returning every event emitted along the way. */
function advanceUntil(
  session: Session,
  done: () => boolean,
  maxTicks: number,
  frame: InputFrame = input(),
): DomainEvent[] {
  const events: DomainEvent[] = [];
  for (let i = 0; i < maxTicks; i += 1) {
    events.push(...session.tick(frame));
    if (done()) {
      return events;
    }
  }
  throw new Error(`Condition not met within ${maxTicks} ticks`);
}

describe("Session Imp", () => {
  test("I spawns an Imp with its own Health that wakes on sight", () => {
    const session = start(IMP_DUEL);

    const events = session.tick(input());

    expect(events).toContainEqual({
      type: "enemy-alerted",
      enemyId: "imp-1",
      kind: "imp",
    });
    expect(enemy(session, "imp-1")).toMatchObject({
      kind: "imp",
      health: 60,
      maxHealth: 60,
    });
    expect(enemy(session, "imp-1").state).toBe("attack");
  });

  test("launches a slow fireball after a windup and exposes it in the snapshot", () => {
    const session = start(IMP_DUEL);
    session.tick(input());

    const early = ticks(session, 10);
    expect(eventsOfType(early, "fireball-launched")).toEqual([]);
    expect(session.snapshot().fireballs).toEqual([]);

    const events = advanceUntil(
      session,
      () => session.snapshot().fireballs.length > 0,
      60,
    );
    const launched = eventsOfType(events, "fireball-launched");
    expect(launched).toHaveLength(1);
    const [fireball] = session.snapshot().fireballs;
    expect(fireball).toBeDefined();
    expect(fireball?.id).toBe(launched[0]?.fireballId);
    expect(fireball?.x).toBeLessThan(6.5);
    expect(fireball?.x).toBeGreaterThan(5);
    expect(fireball?.y).toBeCloseTo(2.5, 5);
  });

  test("flies in a straight line at the slow fireball speed", () => {
    const session = start(IMP_DUEL);
    session.tick(input());
    advanceUntil(session, () => session.snapshot().fireballs.length > 0, 60);
    const before = session.snapshot().fireballs[0];
    expect(before).toBeDefined();

    ticks(session, 12);

    const after = session.snapshot().fireballs[0];
    expect(after).toBeDefined();
    // 12 ticks at 5 tiles/s = 1 tile travelled toward the Player (west).
    expect((before?.x ?? 0) - (after?.x ?? 0)).toBeCloseTo(1, 5);
    expect(after?.y).toBeCloseTo(before?.y ?? 0, 5);
  });

  test("damages the Player 15 on a direct hit and then vanishes without splash", () => {
    const session = start(IMP_DUEL);
    session.tick(input());

    const events = advanceUntil(
      session,
      () => session.snapshot().player.health < 100,
      200,
    );

    expect(eventsOfType(events, "fireball-impacted")).toHaveLength(1);
    expect(eventsOfType(events, "player-hurt")).toEqual([
      { type: "player-hurt", amount: 15 },
    ]);
    expect(session.snapshot().player.health).toBe(85);
    expect(session.snapshot().fireballs).toEqual([]);
  });

  test("can be dodged, then vanishes on the wall behind the Player", () => {
    const session = start(IMP_DUEL);
    session.tick(input());
    advanceUntil(session, () => session.snapshot().fireballs.length > 0, 60);

    const dodgeEvents = advanceUntil(
      session,
      () => session.snapshot().fireballs.length === 0,
      200,
      input({ strafe: 1 }),
    );

    expect(eventsOfType(dodgeEvents, "fireball-impacted")).toHaveLength(1);
    expect(eventsOfType(dodgeEvents, "player-hurt")).toEqual([]);
    expect(session.snapshot().player.health).toBe(100);
    expect(session.snapshot().fireballs).toEqual([]);
  });

  test("never launches or damages through a wall", () => {
    const session = start(SEALED_IMP);
    // Pistol fire is heard through the wall and wakes the Imp, but it has no line of sight.
    const wakeEvents = session.tick(input({ fire: true }));
    expect(eventsOfType(wakeEvents, "enemy-alerted")).toHaveLength(1);

    const events = ticks(session, 300);

    expect(eventsOfType(events, "fireball-launched")).toEqual([]);
    expect(eventsOfType(events, "player-hurt")).toEqual([]);
    expect(session.snapshot().player.health).toBe(100);
    expect(session.snapshot().fireballs).toEqual([]);
  });

  test("swipes at the Player in melee range instead of throwing a fireball", () => {
    const session = start(CLOSE_IMP);

    const events = advanceUntil(
      session,
      () => session.snapshot().player.health < 100,
      120,
    );

    expect(eventsOfType(events, "enemy-attacked")).toContainEqual({
      type: "enemy-attacked",
      enemyId: "imp-1",
      kind: "imp",
    });
    expect(eventsOfType(events, "fireball-launched")).toEqual([]);
    expect(eventsOfType(events, "player-hurt")).toEqual([
      { type: "player-hurt", amount: 8 },
    ]);
  });

  test("a hit can trigger pain that interrupts an Imp attack", () => {
    const seed = findSeed((candidate) => {
      const session = start(IMP_DUEL, { seed: candidate });
      session.tick(input());
      const hit = session.tick(input({ fire: true }));
      return eventsOfType(hit, "enemy-pain").some(
        (event) => event.enemyId === "imp-1",
      );
    });
    const session = start(IMP_DUEL, { seed });
    session.tick(input());
    expect(enemy(session, "imp-1").state).toBe("attack");

    const events = session.tick(input({ fire: true }));

    expect(eventsOfType(events, "enemy-pain")).toEqual([
      { type: "enemy-pain", enemyId: "imp-1", kind: "imp" },
    ]);
    expect(enemy(session, "imp-1").state).toBe("pain");
    expect(enemy(session, "imp-1").health).toBe(48);
  });
});

describe("Session Demon", () => {
  test("chases faster than a Soldier or an Imp", () => {
    const gain = (symbol: string): number => {
      const session = start(chaseCorridor(symbol));
      // Pistol fire is heard through the wall, waking the Enemy without line of sight.
      session.tick(input({ fire: true }));
      const before = session.snapshot().enemies[0];
      ticks(session, 30);
      const after = session.snapshot().enemies[0];
      if (before === undefined || after === undefined) {
        throw new Error("Missing Enemy");
      }
      const distance = (enemy: EnemySnapshot): number =>
        Math.hypot(enemy.x - session.snapshot().player.x, enemy.y - session.snapshot().player.y);
      return distance(before) - distance(after);
    };

    const demonGain = gain("D");
    const soldierGain = gain("S");
    const impGain = gain("I");

    expect(demonGain).toBeGreaterThan(soldierGain);
    expect(soldierGain).toBeGreaterThan(impGain);
    expect(demonGain).toBeGreaterThan(0);
  });

  test("melees the Player for 15 on a cooldown", () => {
    const session = start(CLOSE_DEMON);

    const firstHit = advanceUntil(
      session,
      () => session.snapshot().player.health < 100,
      120,
    );
    expect(eventsOfType(firstHit, "player-hurt")).toEqual([
      { type: "player-hurt", amount: 15 },
    ]);
    expect(session.snapshot().player.health).toBe(85);

    // The Demon's cooldown holds it back for a while.
    const duringCooldown = ticks(session, 30);
    expect(eventsOfType(duringCooldown, "player-hurt")).toEqual([]);
    expect(session.snapshot().player.health).toBe(85);

    const secondHit = advanceUntil(
      session,
      () => session.snapshot().player.health < 85,
      120,
    );
    expect(eventsOfType(secondHit, "player-hurt")).toEqual([
      { type: "player-hurt", amount: 15 },
    ]);
  });

  test("has a lower pain chance than a Soldier for the same roll", () => {
    const seed = findSeed((candidate) => {
      const soldier = start(OPEN_DUEL, { seed: candidate });
      soldier.tick(input());
      const soldierHit = soldier.tick(input({ fire: true }));
      const demon = start(CLOSE_DEMON, { seed: candidate });
      demon.tick(input());
      const demonHit = demon.tick(input({ fire: true }));
      return (
        soldierHit.some((event) => event.type === "enemy-pain") &&
        !demonHit.some((event) => event.type === "enemy-pain")
      );
    });

    const soldier = start(OPEN_DUEL, { seed });
    soldier.tick(input());
    expect(eventsOfType(soldier.tick(input({ fire: true })), "enemy-pain")).toHaveLength(1);

    const demon = start(CLOSE_DEMON, { seed });
    demon.tick(input());
    const demonHit = demon.tick(input({ fire: true }));
    expect(eventsOfType(demonHit, "enemy-pain")).toEqual([]);
    expect(enemy(demon, "demon-1").health).toBe(88);
  });

  test("a hit can still trigger pain in a Demon at its low pain chance", () => {
    const seed = findSeed((candidate) => {
      const session = start(CLOSE_DEMON, { seed: candidate });
      session.tick(input());
      const hit = session.tick(input({ fire: true }));
      return eventsOfType(hit, "enemy-pain").some(
        (event) => event.enemyId === "demon-1",
      );
    });
    const session = start(CLOSE_DEMON, { seed });

    const events = session.tick(input({ fire: true }));

    expect(eventsOfType(events, "enemy-pain")).toContainEqual({
      type: "enemy-pain",
      enemyId: "demon-1",
      kind: "demon",
    });
    expect(enemy(session, "demon-1").health).toBe(88);
  });
});

describe("Session mixed Enemy roster", () => {
  test("a fixture with all three Enemy kinds spawns independent enemies that wake together", () => {
    const session = start(ALL_KINDS);

    expect(session.snapshot().totalEnemies).toBe(3);
    expect(
      session.snapshot().enemies.map(({ id, kind, health, maxHealth }) => ({
        id,
        kind,
        health,
        maxHealth,
      })),
    ).toEqual([
      { id: "soldier-1", kind: "soldier", health: 30, maxHealth: 30 },
      { id: "imp-1", kind: "imp", health: 60, maxHealth: 60 },
      { id: "demon-1", kind: "demon", health: 100, maxHealth: 100 },
    ]);

    const events = session.tick(input());

    expect(eventsOfType(events, "enemy-alerted")).toEqual([
      { type: "enemy-alerted", enemyId: "soldier-1", kind: "soldier" },
      { type: "enemy-alerted", enemyId: "imp-1", kind: "imp" },
      { type: "enemy-alerted", enemyId: "demon-1", kind: "demon" },
    ]);
    expect(enemy(session, "soldier-1").state).toBe("attack");
    expect(enemy(session, "imp-1").state).toBe("attack");
    expect(enemy(session, "demon-1").state).toBe("chase");
  });
});

describe("Session Imp and Demon death", () => {
  const CASES = [
    { symbol: "I", kind: "imp", id: "imp-1" },
    { symbol: "D", kind: "demon", id: "demon-1" },
  ] as const;

  for (const { symbol, kind, id } of CASES) {
    test(`${kind} hits reduce Health, play a death animation, count a kill, and leave a corpse`, () => {
      const session = start(longCorridor(symbol));
      const startHealth = enemy(session, id).health;

      const shotEvents = ticks(session, 12, input({ fire: true }));
      expect(enemy(session, id).health).toBeLessThan(startHealth);
      expect(eventsOfType(shotEvents, "enemy-died")).toEqual([]);

      const events = advanceUntil(
        session,
        () => enemy(session, id).state === "dead",
        400,
        input({ fire: true }),
      );
      expect(eventsOfType(events, "enemy-died")).toContainEqual({
        type: "enemy-died",
        enemyId: id,
        kind,
      });
      expect(session.snapshot().kills).toBe(1);
      expect(enemy(session, id).state).toBe("dead");
      expect(enemy(session, id).health).toBe(0);
      const justDied = enemy(session, id);
      expect(justDied.deathProgress).toBeGreaterThan(0);
      expect(justDied.deathProgress).toBeLessThan(1);

      ticks(session, 4);
      const animating = enemy(session, id);
      expect(animating.state).toBe("dead");
      expect(animating.deathProgress).toBeGreaterThan(justDied.deathProgress);
      expect(animating.deathProgress).toBeLessThan(1);

      ticks(session, 80);
      expect(enemy(session, id).deathProgress).toBe(1);
      const corpse = enemy(session, id);
      ticks(session, 60);
      expect(enemy(session, id)).toEqual(corpse);
      expect(session.snapshot().kills).toBe(1);
    });
  }
});
