import type { EnemyKind, PickupKind } from "./events";

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface EnemySpawn {
  readonly kind: EnemyKind;
  /** Center of the Enemy spawn Tile in Tile coordinates. */
  readonly x: number;
  readonly y: number;
}

export interface PickupSpawn {
  readonly kind: PickupKind;
  /** Center of the Pickup spawn Tile in Tile coordinates. */
  readonly x: number;
  readonly y: number;
}

export interface Level {
  readonly width: number;
  readonly height: number;
  readonly rows: readonly string[];
  /** `walls[y][x]` is true when the Tile at column x, row y is a wall. */
  readonly walls: readonly (readonly boolean[])[];
  /** Center of the Player spawn Tile in Tile coordinates. */
  readonly playerSpawn: Vec2;
  /** Center of the Exit wall switch Tile in Tile coordinates. */
  readonly exit: Vec2;
  /** Enemy spawns in row-major scan order. */
  readonly enemies: readonly EnemySpawn[];
  /** Pickup spawns in row-major scan order. */
  readonly pickups: readonly PickupSpawn[];
}

const WALL = "#";
const FLOOR = ".";
const PLAYER_SPAWN = "P";
const EXIT_SWITCH = "E";
const SOLDIER_SPAWN = "S";
const IMP_SPAWN = "I";
const DEMON_SPAWN = "D";
const SPAWN_KINDS: Readonly<Record<string, EnemyKind>> = {
  [SOLDIER_SPAWN]: "soldier",
  [IMP_SPAWN]: "imp",
  [DEMON_SPAWN]: "demon",
};
const PICKUP_KINDS: Readonly<Record<string, PickupKind>> = {
  g: "shotgun",
  b: "bullets",
  s: "shells",
  m: "medkit-small",
  M: "medkit-large",
};
const KNOWN_SYMBOLS = new Set([
  WALL,
  FLOOR,
  PLAYER_SPAWN,
  EXIT_SWITCH,
  ...Object.keys(SPAWN_KINDS),
  ...Object.keys(PICKUP_KINDS),
]);

export function parseLevel(text: string): Level {
  const normalized = text.endsWith("\r\n")
    ? text.slice(0, -2)
    : text.endsWith("\n")
      ? text.slice(0, -1)
      : text;
  const rows = normalized.split(/\r?\n/);
  const width = rows[0]?.length ?? 0;

  if (width === 0 || rows.some((row) => row.length === 0)) {
    throw new Error("Level is empty");
  }

  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y] ?? "";
    if (row.length !== width) {
      throw new Error(
        `Level must be rectangular: row ${y + 1} has length ${row.length}, expected ${width}`,
      );
    }
  }

  const walls: boolean[][] = [];
  const enemies: EnemySpawn[] = [];
  const pickups: PickupSpawn[] = [];
  let spawn: Vec2 | null = null;
  let spawnCount = 0;
  let exit: Vec2 | null = null;

  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y] ?? "";
    const wallRow: boolean[] = [];
    for (let x = 0; x < row.length; x += 1) {
      const symbol = row[x] ?? "";
      if (!KNOWN_SYMBOLS.has(symbol)) {
        throw new Error(
          `Unknown Level symbol '${symbol}' at row ${y + 1}, column ${x + 1}`,
        );
      }
      wallRow.push(symbol === WALL || symbol === EXIT_SWITCH);
      if (symbol === PLAYER_SPAWN) {
        spawnCount += 1;
        spawn = { x: x + 0.5, y: y + 0.5 };
      }
      if (symbol === EXIT_SWITCH && exit === null) {
        exit = { x: x + 0.5, y: y + 0.5 };
      }
      const enemyKind = SPAWN_KINDS[symbol];
      if (enemyKind !== undefined) {
        enemies.push({ kind: enemyKind, x: x + 0.5, y: y + 0.5 });
      }
      const pickupKind = PICKUP_KINDS[symbol];
      if (pickupKind !== undefined) {
        pickups.push({ kind: pickupKind, x: x + 0.5, y: y + 0.5 });
      }
    }
    walls.push(wallRow);
  }

  if (spawn === null || spawnCount !== 1) {
    throw new Error(
      `Level must contain exactly one Player spawn (P), found ${spawnCount}`,
    );
  }

  if (exit === null) {
    throw new Error("Level must contain an Exit wall switch (E)");
  }

  return Object.freeze({
    width,
    height: rows.length,
    rows: Object.freeze([...rows]),
    walls: Object.freeze(walls.map((row) => Object.freeze(row))),
    playerSpawn: Object.freeze(spawn),
    exit: Object.freeze(exit),
    enemies: Object.freeze(enemies.map((enemy) => Object.freeze(enemy))),
    pickups: Object.freeze(pickups.map((pickup) => Object.freeze(pickup))),
  });
}
