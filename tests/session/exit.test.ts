import { describe, expect, test } from "vitest";

import type { DomainEvent } from "../../src/session/events";
import {
  createSession,
  type InputFrame,
  type Session,
} from "../../src/session/session";

/** The Exit switch sits directly north of the Player spawn. */
const EXIT_AHEAD = [
  "#E####",
  "#P...#",
  "######",
].join("\n");

/** The Exit is to the north-west, outside interaction range. */
const EXIT_TOO_FAR = [
  "#E######",
  "#..P...#",
  "########",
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
  return createSession(levelText, { seed: FIXED_SEED, ...options });
}

function ticks(session: Session, count: number, frame: InputFrame = input()): DomainEvent[] {
  const events: DomainEvent[] = [];
  for (let i = 0; i < count; i += 1) {
    events.push(...session.tick(frame));
  }
  return events;
}

describe("Session Exit", () => {
  test("using E in range while facing the Exit ends the Run in victory with stats", () => {
    const session = start(EXIT_AHEAD, { startAngle: -Math.PI / 2 });
    expect(session.snapshot().exit).toEqual({ x: 1.5, y: 0.5 });

    ticks(session, 30, input());
    expect(session.snapshot().elapsed).toBeCloseTo(0.5, 6);

    const events = session.tick(input({ use: true }));
    const victory = session.snapshot();

    expect(events).toEqual([{ type: "exit-used" }]);
    expect(victory.status).toBe("victory");
    expect(victory.kills).toBe(0);
    expect(victory.totalEnemies).toBe(0);
    expect(victory.elapsed).toBeCloseTo(31 / 60, 6);

    // Victory freezes the simulation: no events, no time, no state changes.
    const after = session.tick(
      input({ use: true, fire: true, forward: 1, turn: 1 }),
    );
    expect(after).toEqual([]);
    expect(session.snapshot()).toEqual(victory);
  });

  test("using E when facing away or out of range is a no-op", () => {
    const facingAway = start(EXIT_AHEAD, { startAngle: 0 });
    expect(facingAway.tick(input({ use: true }))).toEqual([]);
    expect(facingAway.snapshot().status).toBe("playing");

    const tooFar = start(EXIT_TOO_FAR, {
      startAngle: Math.atan2(-1, -2),
    });
    expect(tooFar.tick(input({ use: true }))).toEqual([]);
    expect(tooFar.snapshot().status).toBe("playing");
  });

  test("Restart after victory builds a fresh initial Run", () => {
    const initial = start(EXIT_AHEAD, { startAngle: -Math.PI / 2 }).snapshot();
    const completed = start(EXIT_AHEAD, { startAngle: -Math.PI / 2 });
    ticks(completed, 20, input({ forward: 1, fire: true }));
    completed.tick(input({ use: true }));
    expect(completed.snapshot().status).toBe("victory");

    const restarted = start(EXIT_AHEAD, { startAngle: -Math.PI / 2 });

    expect(restarted.snapshot()).toEqual(initial);
    expect(restarted.snapshot().status).toBe("playing");
    expect(restarted.snapshot().elapsed).toBe(0);
    expect(restarted.snapshot().player.health).toBe(100);
    expect(restarted.snapshot().player.ammo.bullets).toBe(40);
  });

  test("cannot use an Exit hidden behind a solid corner even within range", () => {
    const session = start("#####\n#...#\n#.P##\n###E#\n#####", {
      startAngle: Math.PI / 4,
    });
    ticks(session, 7, input({ forward: 1 }));
    const { player, exit } = session.snapshot();
    expect(Math.hypot(exit.x - player.x, exit.y - player.y)).toBeLessThan(1.2);
    expect(session.tick(input({ use: true }))).toEqual([]);
    expect(session.snapshot().status).toBe("playing");
  });
});
