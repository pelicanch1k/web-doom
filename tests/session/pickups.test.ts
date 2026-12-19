import { describe, expect, test } from "vitest";

import type { DomainEvent } from "../../src/session/events";
import {
  createSession,
  type InputFrame,
  type Session,
} from "../../src/session/session";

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

describe("Session Pickups", () => {
  test("lists Level Pickups in the snapshot with stable ids", () => {
    const level = [
      "E#######",
      "#P.b.s.#",
      "#......#",
      "########",
    ].join("\n");
    const session = start(level);

    expect(session.snapshot().pickups).toEqual([
      { id: "pickup-1", kind: "bullets", x: 3.5, y: 1.5 },
      { id: "pickup-2", kind: "shells", x: 5.5, y: 1.5 },
    ]);
  });

  test("collects a Medkit +10 within pickup radius, heals up to 100, and removes it with an event", () => {
    // Soldier at (6.5, 4.5) has line of sight to the Player at (2.5, 2.5).
    const level = [
      "E#########",
      "#........#",
      "#.mP.....#",
      "#........#",
      "#.....S..#",
      "##########",
    ].join("\n");
    const session = start(level, { startAngle: Math.PI });

    // Pickup sits 1 tile away: outside pickup radius while the Player waits.
    ticks(session, 25, input());
    expect(session.snapshot().player.health).toBe(92);
    expect(session.snapshot().pickups).toHaveLength(1);

    const events = ticks(session, 12, input({ forward: 1 }));
    expect(session.snapshot().player.health).toBe(100);
    expect(session.snapshot().pickups).toEqual([]);
    expect(events).toContainEqual({
      type: "pickup-collected",
      pickupId: "pickup-1",
      kind: "medkit-small",
    });
  });

  test("collects a Medkit +25 and clamps Health at 100", () => {
    const level = [
      "E#########",
      "#........#",
      "#.MP.....#",
      "#........#",
      "#.....S..#",
      "##########",
    ].join("\n");
    const session = start(level, { startAngle: Math.PI });
    ticks(session, 25, input());
    expect(session.snapshot().player.health).toBe(92);

    const events = ticks(session, 12, input({ forward: 1 }));
    expect(session.snapshot().player.health).toBe(100);
    expect(events).toContainEqual({
      type: "pickup-collected",
      pickupId: "pickup-1",
      kind: "medkit-large",
    });
  });

  test("collects Bullets +20 and Shells +8 within pickup radius", () => {
    const level = [
      "E#########",
      "#P.b..s..#",
      "#........#",
      "##########",
    ].join("\n");
    const session = start(level);

    const events = ticks(session, 180, input({ forward: 1, run: true }));

    expect(session.snapshot().player.ammo).toEqual({ bullets: 60, shells: 8 });
    expect(events).toContainEqual({
      type: "pickup-collected",
      pickupId: "pickup-1",
      kind: "bullets",
    });
    expect(events).toContainEqual({
      type: "pickup-collected",
      pickupId: "pickup-2",
      kind: "shells",
    });
    expect(session.snapshot().pickups).toEqual([]);
  });

  test("caps Bullets at 200 and leaves extra Bullet Pickups in place at the cap", () => {
    // 9 Bullet Pickups: the first 8 top Bullets up from 40 to 200; the last stays.
    const level = [
      `EP.${"b".repeat(9)}${".".repeat(8)}#`,
      "#...................#",
      "#...................#",
      "#####################",
    ].join("\n");
    const session = start(level);

    const events = ticks(session, 300, input({ forward: 1, run: true }));

    expect(session.snapshot().player.ammo.bullets).toBe(200);
    const collected = events.filter(
      (event) => event.type === "pickup-collected" && event.kind === "bullets",
    );
    expect(collected).toHaveLength(8);
    expect(session.snapshot().pickups).toEqual([
      { id: "pickup-9", kind: "bullets", x: 11.5, y: 0.5 },
    ]);
  });

  test("caps Shells at 50 and leaves extra Shell Pickups in place at the cap", () => {
    // 8 Shell Pickups: 7 are collected (0 -> 48 -> 50), the last stays at cap.
    const level = [
      `EP.${"s".repeat(8)}${".".repeat(9)}#`,
      "#...................#",
      "#...................#",
      "#####################",
    ].join("\n");
    const session = start(level);

    const events = ticks(session, 300, input({ forward: 1, run: true }));

    expect(session.snapshot().player.ammo.shells).toBe(50);
    const collected = events.filter(
      (event) => event.type === "pickup-collected" && event.kind === "shells",
    );
    expect(collected).toHaveLength(7);
    expect(session.snapshot().pickups).toEqual([
      { id: "pickup-8", kind: "shells", x: 10.5, y: 0.5 },
    ]);
  });

  test("collects the Shotgun only when unowned, granting 8 Shells and equipping it once", () => {
    const level = [
      "E#######",
      "#g.P...#",
      "#......#",
      "########",
    ].join("\n");
    const session = start(level, { startAngle: Math.PI });

    const events = ticks(session, 40, input({ forward: 1 }));

    const player = session.snapshot().player;
    expect(player.weapon).toBe("shotgun");
    expect(player.ownedWeapons).toEqual(["fist", "pistol", "shotgun"]);
    expect(player.ammo.shells).toBe(8);
    expect(session.snapshot().pickups).toEqual([]);
    expect(events).toContainEqual({
      type: "pickup-collected",
      pickupId: "pickup-1",
      kind: "shotgun",
    });
    expect(events).toContainEqual({ type: "weapon-picked-up", weapon: "shotgun" });
  });

  test("leaves a Shotgun Pickup in place once the Shotgun is owned", () => {
    const level = [
      "E#########",
      "#g.g.P...#",
      "#........#",
      "##########",
    ].join("\n");
    const session = start(level, { startAngle: Math.PI });

    const events = ticks(session, 150, input({ forward: 1 }));

    // The Player walks over both; the second is within pickup radius but has no effect.
    expect(session.snapshot().pickups).toEqual([
      { id: "pickup-1", kind: "shotgun", x: 1.5, y: 1.5 },
    ]);
    expect(events.filter((event) => event.type === "pickup-collected")).toHaveLength(1);
    expect(events.filter((event) => event.type === "weapon-picked-up")).toHaveLength(1);
  });

  test("collects the Shotgun even when Shells are capped, clamping at 50", () => {
    const level = [
      "E#####################",
      "#P.s.s.s.s.s.s.s.g...#",
      "#....................#",
      "######################",
    ].join("\n");
    const session = start(level);

    ticks(session, 600, input({ forward: 1, run: true }));

    expect(session.snapshot().player.ammo.shells).toBe(50);
    expect(session.snapshot().player.ownedWeapons).toEqual([
      "fist",
      "pistol",
      "shotgun",
    ]);
    expect(session.snapshot().pickups).toEqual([]);
  });

  test("leaves Medkits in place at full Health without events", () => {
    const level = [
      "E#######",
      "#.mP...#",
      "#......#",
      "########",
    ].join("\n");
    const session = start(level, { startAngle: Math.PI });

    const events = ticks(session, 30, input({ forward: 1 }));
    expect(session.snapshot().player.health).toBe(100);
    expect(session.snapshot().pickups).toHaveLength(1);
    expect(events.filter((event) => event.type === "pickup-collected")).toEqual([]);
  });
});
