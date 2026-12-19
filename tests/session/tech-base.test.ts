import { describe, expect, test } from "vitest";

import { TECH_BASE_LEVEL } from "../../src/levels/tech-base";
import { type Level, parseLevel } from "../../src/session/level";

function reachableTiles(level: Level): boolean[][] {
  const seen = Array.from({ length: level.height }, () =>
    Array.from({ length: level.width }, () => false),
  );
  const startX = Math.floor(level.playerSpawn.x);
  const startY = Math.floor(level.playerSpawn.y);
  const queue: [number, number][] = [[startX, startY]];
  seen[startY]![startX] = true;
  const directions = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;

  while (queue.length > 0) {
    const [x, y] = queue.shift() ?? [0, 0];
    for (const [dx, dy] of directions) {
      const nextX = x + dx;
      const nextY = y + dy;
      if (
        nextX < 0 ||
        nextY < 0 ||
        nextX >= level.width ||
        nextY >= level.height ||
        seen[nextY]?.[nextX] === true ||
        level.walls[nextY]?.[nextX] === true
      ) {
        continue;
      }
      seen[nextY]![nextX] = true;
      queue.push([nextX, nextY]);
    }
  }

  return seen;
}

describe("shipped tech-base Level", () => {
  const level = parseLevel(TECH_BASE_LEVEL);
  const reachable = reachableTiles(level);

  test("encloses the playable space with a solid border and a single Exit switch", () => {
    let exitCount = 0;
    for (let y = 0; y < level.height; y += 1) {
      for (let x = 0; x < level.width; x += 1) {
        if (level.rows[y]?.[x] === "E") {
          exitCount += 1;
        }
      }
    }
    expect(exitCount).toBe(1);

    for (let x = 0; x < level.width; x += 1) {
      expect(level.walls[0]?.[x], `top border at ${x}`).toBe(true);
      expect(level.walls[level.height - 1]?.[x], `bottom border at ${x}`).toBe(true);
    }
    for (let y = 0; y < level.height; y += 1) {
      expect(level.walls[y]?.[0], `left border at ${y}`).toBe(true);
      expect(level.walls[y]?.[level.width - 1], `right border at ${y}`).toBe(true);
    }
  });

  test("every Enemy, Pickup, and the Exit are reachable from the Player spawn", () => {
    for (const enemy of level.enemies) {
      expect(
        reachable[Math.floor(enemy.y)]?.[Math.floor(enemy.x)],
        `${enemy.kind} at ${enemy.x},${enemy.y}`,
      ).toBe(true);
    }
    for (const pickup of level.pickups) {
      expect(
        reachable[Math.floor(pickup.y)]?.[Math.floor(pickup.x)],
        `${pickup.kind} at ${pickup.x},${pickup.y}`,
      ).toBe(true);
    }

    const exitTileX = Math.floor(level.exit.x);
    const exitTileY = Math.floor(level.exit.y);
    const accesses = [
      [exitTileX + 1, exitTileY],
      [exitTileX - 1, exitTileY],
      [exitTileX, exitTileY + 1],
      [exitTileX, exitTileY - 1],
    ] as const;
    expect(
      accesses.some(([x, y]) => reachable[y]?.[x] === true),
      "Exit must have a reachable adjacent floor Tile",
    ).toBe(true);
  });

  test("places enough Medkits and Ammo for a careful Run", () => {
    const counts = {
      bullets: level.pickups.filter((pickup) => pickup.kind === "bullets").length,
      shells: level.pickups.filter((pickup) => pickup.kind === "shells").length,
      medkits: level.pickups.filter(
        (pickup) => pickup.kind === "medkit-small" || pickup.kind === "medkit-large",
      ).length,
      shotgun: level.pickups.filter((pickup) => pickup.kind === "shotgun").length,
    };

    expect(counts.shotgun).toBe(1);
    expect(counts.bullets).toBeGreaterThanOrEqual(3);
    expect(counts.shells).toBeGreaterThanOrEqual(2);
    expect(counts.medkits).toBeGreaterThanOrEqual(3);
    expect(new Set(level.enemies.map((enemy) => enemy.kind))).toEqual(
      new Set(["soldier", "imp", "demon"]),
    );
  });
});
