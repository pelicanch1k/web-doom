import { describe, expect, test } from "vitest";

import { TECH_BASE_LEVEL } from "../../src/levels/tech-base";
import { parseLevel } from "../../src/session/level";

const ROOM = ["E####", "#...#", "#.P.#", "#...#", "#####"].join("\n");

describe("parseLevel", () => {
  test("parses a rectangular level and places the Player at the spawn tile center", () => {
    const level = parseLevel(ROOM);

    expect(level.width).toBe(5);
    expect(level.height).toBe(5);
    expect(level.playerSpawn).toEqual({ x: 2.5, y: 2.5 });
    expect(level.walls[0]?.[0]).toBe(true);
    expect(level.walls[1]?.[1]).toBe(false);
    expect(level.walls[2]?.[2]).toBe(false);
  });

  test("parses Soldier spawns and leaves enemies empty when none are present", () => {
    const empty = parseLevel(ROOM);
    expect(empty.enemies).toEqual([]);

    const withSoldiers = parseLevel(
      ["E####", "#.P.#", "#.S.#", "#S..#", "#####"].join("\n"),
    );
    expect(withSoldiers.enemies).toEqual([
      { kind: "soldier", x: 2.5, y: 2.5 },
      { kind: "soldier", x: 1.5, y: 3.5 },
    ]);
  });

  test("parses Imp and Demon spawns alongside Soldiers in row-major order", () => {
    const level = parseLevel(
      ["E######", "#.P.S.#", "#.I.D.#", "#######"].join("\n"),
    );

    expect(level.enemies).toEqual([
      { kind: "soldier", x: 4.5, y: 1.5 },
      { kind: "imp", x: 2.5, y: 2.5 },
      { kind: "demon", x: 4.5, y: 2.5 },
    ]);
  });

  test("parses Pickup spawns into kind and Tile-center positions in row-major order", () => {
    const level = parseLevel(
      ["E######", "#gbsmM#", "#..P..#", "#######"].join("\n"),
    );

    expect(level.pickups).toEqual([
      { kind: "shotgun", x: 1.5, y: 1.5 },
      { kind: "bullets", x: 2.5, y: 1.5 },
      { kind: "shells", x: 3.5, y: 1.5 },
      { kind: "medkit-small", x: 4.5, y: 1.5 },
      { kind: "medkit-large", x: 5.5, y: 1.5 },
    ]);
    expect(level.enemies).toEqual([]);
  });

  test("accepts a trailing newline", () => {
    const level = parseLevel(`${ROOM}\n`);

    expect(level.height).toBe(5);
    expect(level.playerSpawn).toEqual({ x: 2.5, y: 2.5 });
  });

  test("rejects a non-rectangular grid", () => {
    expect(() => parseLevel(["E####", "#...#", "#.P.#", "#...#", "####"].join("\n"))).toThrow(
      /rectangular/,
    );
  });

  test("rejects an unknown symbol", () => {
    expect(() => parseLevel(["E####", "#.@.#", "#.P.#", "#...#", "#####"].join("\n"))).toThrow(
      /Unknown Level symbol '@'/,
    );
  });

  test("rejects a level without a Player spawn", () => {
    expect(() => parseLevel(["E####", "#...#", "#...#", "#...#", "#####"].join("\n"))).toThrow(
      /exactly one Player spawn/,
    );
  });

  test("rejects a level with more than one Player spawn", () => {
    expect(() => parseLevel(["E####", "#.P.#", "#.P.#", "#...#", "#####"].join("\n"))).toThrow(
      /exactly one Player spawn/,
    );
  });

  test("rejects a level without an Exit wall switch", () => {
    expect(() => parseLevel(["#####", "#...#", "#.P.#", "#...#", "#####"].join("\n"))).toThrow(
      /Exit wall switch/,
    );
  });

  test("the shipped tech-base Level parses and includes all three Enemy kinds plus the Shotgun", () => {
    const level = parseLevel(TECH_BASE_LEVEL);
    const kinds = new Set(level.enemies.map((enemy) => enemy.kind));
    const pickupKinds = new Set(level.pickups.map((pickup) => pickup.kind));

    expect(kinds).toEqual(new Set(["soldier", "imp", "demon"]));
    expect(level.enemies.filter((enemy) => enemy.kind === "imp").length).toBeGreaterThanOrEqual(1);
    expect(level.enemies.filter((enemy) => enemy.kind === "demon").length).toBeGreaterThanOrEqual(1);
    expect(pickupKinds).toEqual(
      new Set(["shotgun", "bullets", "shells", "medkit-small", "medkit-large"]),
    );
    expect(level.rows[level.exit.y - 0.5]?.[level.exit.x - 0.5]).toBe("E");
  });
});
