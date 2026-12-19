import { describe, expect, test } from "vitest";

import type { DomainEvent } from "../../src/session/events";
import {
  createSession,
  ENEMY_HEARING_RADIUS,
  type InputFrame,
  PLAYER_RADIUS,
  type Session,
  SOLDIER_RADIUS,
  TICK_RATE,
} from "../../src/session/session";

const OPEN_DUEL = [
  "E#########",
  "#........#",
  "#.P...S..#",
  "#........#",
  "##########",
].join("\n");

const FAR_SEALED = [
  "E##############",
  "#P....#.......#",
  "#.....#.......#",
  "#.....#...S...#",
  "#.....#.......#",
  "###############",
].join("\n");

const SEALED_CHAMBERS = [
  "E#########",
  "#P..#....#",
  "#...#.S..#",
  "#...#....#",
  "##########",
].join("\n");

const AROUND_WALL = [
  "E##########",
  "#P...#....#",
  "#....#....#",
  "#....#.S..#",
  "#.........#",
  "###########",
].join("\n");

const CORNER_DODGE = [
  "E##########",
  "#...P.....#",
  "#...#.....#",
  "#...#.....#",
  "#...#..S..#",
  "#...#.....#",
  "#.........#",
  "###########",
].join("\n");

const CLOSE_DUEL = [
  "E########",
  "#.P.S...#",
  "#########",
].join("\n");

const CLUSTER = [
  "E#########",
  "#........#",
  "#.P......#",
  "#........#",
  "#....S...#",
  "#....S...#",
  "#........#",
  "##########",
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

function soldier(session: Session, id = "soldier-1") {
  const enemy = session.snapshot().enemies.find((candidate) => candidate.id === id);
  if (enemy === undefined) {
    throw new Error(`Missing Enemy ${id}`);
  }
  return enemy;
}

function findSeed(predicate: (seed: number) => boolean): number {
  for (let seed = 1; seed <= 1000; seed += 1) {
    if (predicate(seed)) {
      return seed;
    }
  }
  throw new Error("No seed satisfied the scenario");
}

describe("Session Soldier waking", () => {
  test("stays dormant and still when far away with no sight or nearby noise", () => {
    const session = start(FAR_SEALED);

    const events = ticks(session, 120, input());

    expect(eventsOfType(events, "enemy-alerted")).toEqual([]);
    expect(soldier(session).state).toBe("dormant");
    expect(soldier(session).x).toBeCloseTo(10.5, 6);
    expect(soldier(session).y).toBeCloseTo(3.5, 6);
  });

  test("does not hear Weapon fire beyond the hearing radius", () => {
    const session = start(FAR_SEALED);

    const events = session.tick(input({ fire: true }));

    expect(eventsOfType(events, "enemy-alerted")).toEqual([]);
    expect(soldier(session).state).toBe("dormant");
  });

  test("wakes on nearby Weapon fire through a wall", () => {
    const distance = Math.hypot(6.5 - 1.5, 2.5 - 1.5);
    expect(distance).toBeLessThanOrEqual(ENEMY_HEARING_RADIUS);
    const session = start(SEALED_CHAMBERS);

    const events = session.tick(input({ fire: true }));

    expect(events).toContainEqual({
      type: "enemy-alerted",
      enemyId: "soldier-1",
      kind: "soldier",
    });
    expect(soldier(session).state).not.toBe("dormant");
  });

  test("wakes on line of sight and begins an attack windup", () => {
    const session = start(OPEN_DUEL);

    const events = session.tick(input());

    expect(events).toContainEqual({
      type: "enemy-alerted",
      enemyId: "soldier-1",
      kind: "soldier",
    });
    expect(soldier(session).state).toBe("attack");
    expect(session.snapshot().player.health).toBe(100);
  });
});

describe("Session Soldier navigation", () => {
  test("paths around walls toward the Player without entering wall Tiles", () => {
    const session = start(AROUND_WALL);
    const level = session.snapshot().level;
    const fired = session.tick(input({ fire: true }));
    expect(eventsOfType(fired, "enemy-alerted")).toHaveLength(1);

    let reachedPlayerSide = false;
    for (let i = 0; i < 600; i += 1) {
      session.tick(input());
      const enemy = soldier(session);
      expect(level.walls[Math.floor(enemy.y)]?.[Math.floor(enemy.x)]).toBe(false);
      if (enemy.x < 4.5) {
        reachedPlayerSide = true;
      }
    }

    expect(reachedPlayerSide).toBe(true);
    const enemy = soldier(session);
    expect(Math.hypot(enemy.x - 1.5, enemy.y - 1.5)).toBeLessThan(2.5);
  });

  test("never attacks or damages the Player through a wall", () => {
    const session = start(SEALED_CHAMBERS);
    // Noise wakes the Soldier, but the wall denies line of sight forever.
    const wakeEvents = session.tick(input({ fire: true }));
    expect(eventsOfType(wakeEvents, "enemy-alerted")).toHaveLength(1);

    const events = ticks(session, 300, input());

    expect(eventsOfType(events, "enemy-attacked")).toEqual([]);
    expect(eventsOfType(events, "player-hurt")).toEqual([]);
    expect(session.snapshot().player.health).toBe(100);
    expect(soldier(session).state).not.toBe("dead");
  });

  test("cancels an attack windup when the Player breaks line of sight", () => {
    const session = start(CORNER_DODGE, { startAngle: Math.PI });
    session.tick(input());
    expect(soldier(session).state).toBe("attack");

    // Run west behind the wall corner while the Soldier is winding up.
    const hideEvents = ticks(session, 7, input({ forward: 1, run: true }));
    expect(eventsOfType(hideEvents, "enemy-attacked")).toEqual([]);
    expect(soldier(session).state).toBe("chase");

    const laterEvents = ticks(session, 60, input());
    expect(eventsOfType(laterEvents, "enemy-attacked")).toEqual([]);
    expect(session.snapshot().player.health).toBe(100);
  });

  test("keeps Soldiers from stacking on each other, the Player, or inside walls", () => {
    const session = start(CLUSTER);
    const level = session.snapshot().level;

    for (let i = 0; i < 180; i += 1) {
      session.tick(input());
      const snapshot = session.snapshot();
      const [first, second] = snapshot.enemies;
      expect(first).toBeDefined();
      expect(second).toBeDefined();
      if (first === undefined || second === undefined) {
        return;
      }
      for (const enemy of snapshot.enemies) {
        expect(level.walls[Math.floor(enemy.y)]?.[Math.floor(enemy.x)]).toBe(false);
        expect(
          Math.hypot(enemy.x - snapshot.player.x, enemy.y - snapshot.player.y),
        ).toBeGreaterThanOrEqual(PLAYER_RADIUS + SOLDIER_RADIUS - 1e-6);
      }
      expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThanOrEqual(
        SOLDIER_RADIUS * 2 - 1e-6,
      );
    }
  });
});

describe("Session Soldier combat", () => {
  test("fires a hitscan attack after a windup, deals 8 damage, and respects its cooldown", () => {
    const session = start(OPEN_DUEL);

    // Tick 1: wakes, sees the Player, starts the windup.
    expect(session.tick(input())).toContainEqual({
      type: "enemy-alerted",
      enemyId: "soldier-1",
      kind: "soldier",
    });
    expect(soldier(session).state).toBe("attack");

    // 20 more ticks: still winding up (0.35 s = 21 ticks).
    expect(eventsOfType(ticks(session, 20, input()), "enemy-attacked")).toEqual([]);
    expect(session.snapshot().player.health).toBe(100);

    // Tick 22: fires.
    const shotEvents = session.tick(input());
    expect(shotEvents).toContainEqual({
      type: "enemy-attacked",
      enemyId: "soldier-1",
      kind: "soldier",
    });
    expect(shotEvents).toContainEqual({ type: "player-hurt", amount: 8 });
    expect(session.snapshot().player.health).toBe(92);
    expect(soldier(session).state).toBe("chase");

    // Next shot needs cooldown (1.2 s) plus a new windup.
    const cooldownEvents = ticks(session, 92, input());
    expect(eventsOfType(cooldownEvents, "enemy-attacked")).toEqual([]);
    expect(session.snapshot().player.health).toBe(92);

    const secondShotEvents = session.tick(input());
    expect(eventsOfType(secondShotEvents, "enemy-attacked")).toHaveLength(1);
    expect(session.snapshot().player.health).toBe(84);
  });

  test("Pain interrupts an attack windup", () => {
    // Find a seed whose first hit roll triggers Pain.
    const seed = findSeed((candidate) => {
      const session = start(OPEN_DUEL, { seed: candidate });
      session.tick(input());
      if (soldier(session).state !== "attack") {
        return false;
      }
      const events = session.tick(input({ fire: true }));
      return events.some((event) => event.type === "enemy-pain");
    });

    const session = start(OPEN_DUEL, { seed });
    session.tick(input());
    const events = session.tick(input({ fire: true }));
    expect(events).toContainEqual({
      type: "enemy-pain",
      enemyId: "soldier-1",
      kind: "soldier",
    });
    expect(soldier(session).state).toBe("pain");
    expect(soldier(session).health).toBe(18);

    // Pain holds the Soldier in place and delays the attack.
    const duringPain = ticks(session, 15, input());
    expect(eventsOfType(duringPain, "enemy-attacked")).toEqual([]);
    expect(soldier(session).state).toBe("pain");
    expect(soldier(session).x).toBeCloseTo(6.5, 6);
    expect(soldier(session).y).toBeCloseTo(2.5, 6);
    expect(session.snapshot().player.health).toBe(100);

    // Once Pain ends the Soldier resumes and eventually fires.
    const recovered = ticks(session, 60, input());
    expect(eventsOfType(recovered, "enemy-attacked").length).toBeGreaterThan(0);
  });

  test("Pain interrupts chase movement", () => {
    // Let the Soldier finish its first attack and enter chase, then hit it
    // with a seed whose roll triggers Pain.
    const seed = findSeed((candidate) => {
      const session = start(OPEN_DUEL, { seed: candidate });
      ticks(session, 22, input());
      if (soldier(session).state !== "chase") {
        return false;
      }
      const events = session.tick(input({ fire: true }));
      return events.some((event) => event.type === "enemy-pain");
    });

    const session = start(OPEN_DUEL, { seed });
    ticks(session, 22, input());
    expect(soldier(session).state).toBe("chase");
    const hitEvents = session.tick(input({ fire: true }));
    expect(hitEvents).toContainEqual({
      type: "enemy-pain",
      enemyId: "soldier-1",
      kind: "soldier",
    });
    const restingX = soldier(session).x;
    const restingY = soldier(session).y;

    ticks(session, 12, input());
    expect(soldier(session).state).toBe("pain");
    expect(soldier(session).x).toBeCloseTo(restingX, 6);
    expect(soldier(session).y).toBeCloseTo(restingY, 6);
  });

  test("hits play a death animation, count one kill, then leave a permanent corpse", () => {
    const session = start(CLOSE_DUEL);
    const shots = [input({ fire: true }), input({ fire: true }), input({ fire: true })];

    session.tick(shots[0] ?? input());
    ticks(session, 24, input());
    session.tick(shots[1] ?? input());
    ticks(session, 24, input());

    expect(soldier(session).health).toBe(6);
    const killEvents = session.tick(shots[2] ?? input());

    expect(killEvents).toContainEqual({
      type: "enemy-died",
      enemyId: "soldier-1",
      kind: "soldier",
    });
    expect(eventsOfType(killEvents, "enemy-died")).toHaveLength(1);
    expect(session.snapshot().kills).toBe(1);
    expect(session.snapshot().totalEnemies).toBe(1);
    expect(soldier(session).state).toBe("dead");
    expect(soldier(session).health).toBe(0);
    const startProgress = soldier(session).deathProgress;
    expect(startProgress).toBeGreaterThanOrEqual(0);
    expect(startProgress).toBeLessThan(0.1);

    // Halfway through the 0.6 s death animation.
    ticks(session, 17, input());
    expect(soldier(session).deathProgress).toBeCloseTo(0.5, 6);
    expect(soldier(session).state).toBe("dead");

    // The corpse settles permanently with no further kill increments.
    ticks(session, 18, input());
    expect(soldier(session).deathProgress).toBe(1);
    const corpse = soldier(session);
    ticks(session, 120, input());
    expect(soldier(session)).toEqual(corpse);
    expect(session.snapshot().kills).toBe(1);
  });

  test("a corpse is non-blocking and non-targetable", () => {
    const session = start(CLOSE_DUEL);
    session.tick(input({ fire: true }));
    ticks(session, 24, input());
    session.tick(input({ fire: true }));
    ticks(session, 24, input());
    const killEvents = session.tick(input({ fire: true }));
    expect(eventsOfType(killEvents, "enemy-died")).toHaveLength(1);
    const deadAt = soldier(session);
    expect(deadAt.state).toBe("dead");
    const healthAfterKill = session.snapshot().player.health;

    // Shooting the corpse does nothing and never counts a second kill.
    ticks(session, 24, input());
    const corpseShot = session.tick(input({ fire: true }));
    expect(corpseShot).toContainEqual({ type: "shot-fired", weapon: "pistol" });
    expect(eventsOfType(corpseShot, "enemy-pain")).toEqual([]);
    expect(eventsOfType(corpseShot, "enemy-died")).toEqual([]);
    expect(session.snapshot().kills).toBe(1);

    // Walk straight through where the corpse lies to the far wall.
    const walkEvents = ticks(session, TICK_RATE, input({ forward: 1, run: true }));
    expect(eventsOfType(walkEvents, "player-hurt")).toEqual([]);
    expect(session.snapshot().player.x).toBeGreaterThan(deadAt.x);
    expect(session.snapshot().player.x).toBeGreaterThan(7);
    expect(session.snapshot().player.health).toBe(healthAfterKill);
  });
});
