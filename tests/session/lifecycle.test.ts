import { describe, expect, test } from "vitest";

import type { DomainEvent } from "../../src/session/events";
import {
  createSession,
  type InputFrame,
  PLAYER_MAX_HEALTH,
  type Session,
  TICK_RATE,
} from "../../src/session/session";

const OPEN_DUEL = [
  "E#########",
  "#........#",
  "#.P...S..#",
  "#........#",
  "##########",
].join("\n");

const CORRIDOR = [
  "E#########",
  "#........#",
  "#.P......#",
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

function eventsOfType<T extends DomainEvent["type"]>(
  events: readonly DomainEvent[],
  type: T,
): Extract<DomainEvent, { type: T }>[] {
  return events.filter(
    (event): event is Extract<DomainEvent, { type: T }> => event.type === type,
  );
}

function runUntilDead(session: Session): DomainEvent[] {
  const events: DomainEvent[] = [];
  for (let i = 0; i < 5000; i += 1) {
    events.push(...session.tick(input()));
    if (session.snapshot().status === "dead") {
      return events;
    }
  }
  throw new Error("Player never died");
}

describe("Session Player damage and death", () => {
  test("Soldier hits reduce Health and emit player-hurt events", () => {
    const session = start(OPEN_DUEL);
    session.tick(input());
    expect(session.snapshot().player.health).toBe(100);

    let hurts: Extract<DomainEvent, { type: "player-hurt" }>[] = [];
    for (let i = 0; i < 30 && hurts.length === 0; i += 1) {
      hurts = eventsOfType(session.tick(input()), "player-hurt");
    }

    expect(hurts).toEqual([{ type: "player-hurt", amount: 8 }]);
    expect(session.snapshot().player.health).toBe(92);
  });

  test("clamps Health at 0, ends the Run as dead, and stops simulating", () => {
    const session = start(OPEN_DUEL);

    const events = runUntilDead(session);
    const snapshot = session.snapshot();

    expect(snapshot.status).toBe("dead");
    expect(snapshot.player.health).toBe(0);
    expect(snapshot.kills).toBe(0);
    const hurts = eventsOfType(events, "player-hurt");
    expect(hurts.reduce((sum, event) => sum + event.amount, 0)).toBe(PLAYER_MAX_HEALTH);
    expect(hurts.at(-1)?.amount).toBe(4);
    expect(eventsOfType(events, "player-died")).toEqual([{ type: "player-died" }]);

    // Further ticks do nothing: no events, no elapsed time, no Enemy motion.
    const frozen = session.snapshot();
    const afterEvents = session.tick(
      input({ fire: true, forward: 1, turn: 1, selectWeapon: "fist" }),
    );
    expect(afterEvents).toEqual([]);
    expect(session.snapshot()).toEqual(frozen);
    expect(session.snapshot().elapsed).toBeCloseTo(snapshot.elapsed, 6);
  });

  test("Retry constructs a fresh Session from the same Level with initial state", () => {
    const initial = start(OPEN_DUEL).snapshot();
    const doomed = start(OPEN_DUEL);
    runUntilDead(doomed);
    expect(doomed.snapshot().status).toBe("dead");

    const retried = start(OPEN_DUEL);

    expect(retried.snapshot()).toEqual(initial);
    expect(retried.snapshot().status).toBe("playing");
    expect(retried.snapshot().elapsed).toBe(0);
    expect(retried.snapshot().player.health).toBe(100);
    expect(retried.snapshot().player.ammo.bullets).toBe(40);
    expect(retried.snapshot().enemies[0]?.state).toBe("dormant");
    expect(retried.snapshot().enemies[0]?.health).toBe(30);
  });
});

describe("Session determinism with combat", () => {
  test("same seed and input sequence produce identical snapshots and events", () => {
    const script: InputFrame[] = [];
    for (let i = 0; i < 300; i += 1) {
      const base = input({
        fire: i % 7 === 0,
        forward: i % 40 < 10 ? 1 : 0,
        strafe: i % 50 < 5 ? 1 : 0,
        turn: i === 60 ? 0.4 : 0,
      });
      if (i === 0) {
        script.push({ ...base, selectWeapon: "fist" });
      } else if (i === 100) {
        script.push({ ...base, selectWeapon: "pistol" });
      } else {
        script.push(base);
      }
    }

    const play = (seed: number): { events: DomainEvent[]; snapshots: unknown[] } => {
      const session = createSession(OPEN_DUEL, { seed });
      const events: DomainEvent[] = [];
      const snapshots: unknown[] = [];
      for (const frame of script) {
        events.push(...session.tick(frame));
        snapshots.push(session.snapshot());
      }
      return { events, snapshots };
    };

    expect(play(FIXED_SEED)).toEqual(play(FIXED_SEED));
    // Sanity check the script actually exercises combat.
    const events = eventsOfType(play(FIXED_SEED).events, "shot-fired");
    expect(events.length).toBeGreaterThan(0);
  });

  test("movement still works with no Enemies present and elapsed only ticks while alive", () => {
    const session = start(CORRIDOR);
    for (let i = 0; i < TICK_RATE; i += 1) {
      session.tick(input({ forward: 1 }));
    }
    expect(session.snapshot().player.x).toBeCloseTo(5.5, 6);
    expect(session.snapshot().status).toBe("playing");
  });
});
