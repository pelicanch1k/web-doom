import { describe, expect, test } from "vitest";

import {
  createSession,
  type InputFrame,
  TICK_RATE,
  type Session,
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

function input(overrides: Partial<InputFrame> = {}): InputFrame {
  return {
    forward: 0,
    strafe: 0,
    run: false,
    turn: 0,
    ...overrides,
  };
}

const FIXED_SEED = 0x5eed;

function start(
  levelText: string,
  options: { readonly startAngle?: number } = {},
): Session {
  return createSession(levelText, { seed: FIXED_SEED, ...options });
}

function ticks(session: Session, count: number, frame: InputFrame): void {
  for (let i = 0; i < count; i += 1) {
    session.tick(frame);
  }
}

describe("Session starting state", () => {
  test("starts with 100 Health, Fist and Pistol owned, 40 Bullets, and the Pistol equipped", () => {
    const session = start(CORRIDOR);

    const snapshot = session.snapshot();
    expect(snapshot.player.health).toBe(100);
    expect(snapshot.player.weapon).toBe("pistol");
    expect(snapshot.player.ownedWeapons).toEqual(["fist", "pistol"]);
    expect(snapshot.player.ammo).toEqual({ bullets: 40, shells: 0 });
    expect(snapshot.player.firing).toBeNull();
    expect(snapshot.enemies).toEqual([]);
    expect(snapshot.kills).toBe(0);
    expect(snapshot.totalEnemies).toBe(0);
  });
});

describe("Session movement", () => {
  test("walks forward at 3 tiles per second", () => {
    const session = start(CORRIDOR);

    ticks(session, TICK_RATE, input({ forward: 1 }));

    const player = session.snapshot().player;
    expect(player.x).toBeCloseTo(5.5, 6);
    expect(player.y).toBeCloseTo(2.5, 6);
  });

  test("runs forward at 5 tiles per second", () => {
    const session = start(CORRIDOR);

    ticks(session, TICK_RATE, input({ forward: 1, run: true }));

    expect(session.snapshot().player.x).toBeCloseTo(7.5, 6);
  });

  test("turns by the turn delta and walks in the new facing direction", () => {
    const session = start(OPEN_ROOM);

    session.tick(input({ turn: Math.PI / 2 }));
    ticks(session, TICK_RATE, input({ forward: 1 }));

    const player = session.snapshot().player;
    expect(player.angle).toBeCloseTo(Math.PI / 2, 6);
    expect(player.x).toBeCloseTo(4.5, 6);
    expect(player.y).toBeCloseTo(7.5, 6);
  });

  test("strafes right without changing position along the facing axis", () => {
    const session = start(OPEN_ROOM);

    ticks(session, TICK_RATE / 2, input({ strafe: 1 }));

    const player = session.snapshot().player;
    expect(player.x).toBeCloseTo(4.5, 6);
    expect(player.y).toBeCloseTo(6.0, 6);
  });

  test("strafes left", () => {
    const session = start(OPEN_ROOM);

    ticks(session, TICK_RATE / 2, input({ strafe: -1 }));

    const player = session.snapshot().player;
    expect(player.x).toBeCloseTo(4.5, 6);
    expect(player.y).toBeCloseTo(3.0, 6);
  });

  test("stops at a wall instead of passing through it", () => {
    const session = start(CORRIDOR);

    ticks(session, TICK_RATE * 5, input({ forward: 1 }));

    const player = session.snapshot().player;
    expect(player.x).toBeCloseTo(8.75, 5);
    expect(player.y).toBeCloseTo(2.5, 6);
  });

  test("slides along a wall when moving into it at an angle", () => {
    const hall = ["E#########", "#.P......#", "##########"].join("\n");
    const session = start(hall);

    ticks(session, TICK_RATE, input({ forward: 1, strafe: 1 }));

    const player = session.snapshot().player;
    expect(player.y).toBeLessThanOrEqual(1.75);
    expect(player.y).toBeGreaterThan(1.7);
    expect(player.x).toBeGreaterThan(4.5);
  });

  test("treats out-of-bounds as solid wall", () => {
    const openFloor = ["......E", "...P...", "......."].join("\n");
    const session = start(openFloor, { startAngle: Math.PI });

    ticks(session, TICK_RATE * 5, input({ forward: 1 }));

    const player = session.snapshot().player;
    expect(player.x).toBeGreaterThanOrEqual(0.25 - 1e-9);
    expect(player.x).toBeCloseTo(0.25, 5);
  });

  test("advances elapsed time only when ticked, so pausing stops the simulation", () => {
    const session = start(OPEN_ROOM);
    expect(session.snapshot().elapsed).toBe(0);

    ticks(session, TICK_RATE / 2, input({ forward: 1 }));
    const beforePause = session.snapshot();
    expect(beforePause.elapsed).toBeCloseTo(0.5, 6);

    // No ticks are fed while paused.
    const afterPause = session.snapshot();
    expect(afterPause.elapsed).toBeCloseTo(0.5, 6);
    expect(afterPause.player).toEqual(beforePause.player);

    ticks(session, TICK_RATE / 2, input());
    expect(session.snapshot().elapsed).toBeCloseTo(1, 6);
  });

  test("starts in status playing and emits no domain events for basic movement", () => {
    const session = start(CORRIDOR);
    expect(session.snapshot().status).toBe("playing");

    const events = session.tick(input({ forward: 1 }));

    expect(events).toEqual([]);
  });

  test("is deterministic for the same seed and input sequence", () => {
    const first = start(OPEN_ROOM);
    const second = start(OPEN_ROOM);

    for (let i = 0; i < 90; i += 1) {
      const frame = input({
        forward: i % 3 === 0 ? 1 : 0,
        strafe: i % 5 === 0 ? 1 : 0,
        turn: i === 10 ? 0.2 : 0,
      });
      first.tick(frame);
      second.tick(frame);
    }

    expect(first.snapshot()).toEqual(second.snapshot());
  });
});
