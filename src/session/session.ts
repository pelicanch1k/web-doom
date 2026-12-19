import type { DomainEvent, EnemyKind, PickupKind, WeaponKind } from "./events";
import { type Level, parseLevel, type Vec2 } from "./level";

export type { EnemyKind, PickupKind, WeaponKind } from "./events";

export const TICK_RATE = 60;
export const TICK_SECONDS = 1 / TICK_RATE;
export const WALK_SPEED = 3;
export const RUN_SPEED = 5;
export const PLAYER_RADIUS = 0.25;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_START_BULLETS = 40;
export const MAX_BULLETS = 200;
export const MAX_SHELLS = 50;
export const PICKUP_RADIUS = 0.5;
export const MEDKIT_SMALL_HEAL = 10;
export const MEDKIT_LARGE_HEAL = 25;
export const BULLETS_PICKUP_AMOUNT = 20;
export const SHELLS_PICKUP_AMOUNT = 8;
export const FIST_RANGE = 0.8;
export const FIST_DAMAGE = 8;
export const FIST_COOLDOWN = 0.5;
export const PISTOL_DAMAGE = 12;
export const PISTOL_COOLDOWN = 0.4;
export const SHOTGUN_PELLETS = 7;
export const SHOTGUN_PELLET_DAMAGE = 6;
/** Half-angle of the Shotgun pellet spread: pellets land within ±12°. */
export const SHOTGUN_HALF_SPREAD = (12 * Math.PI) / 180;
export const SOLDIER_HEALTH = 30;
export const IMP_HEALTH = 60;
export const DEMON_HEALTH = 100;
export const SOLDIER_SPEED = 2;
export const IMP_SPEED = 1.5;
export const DEMON_SPEED = 3.2;
export const SOLDIER_RADIUS = 0.3;
export const IMP_RADIUS = 0.3;
export const DEMON_RADIUS = 0.35;
export const ENEMY_HIT_RADIUS = 0.35;
export const ENEMY_HEARING_RADIUS = 8;
export const SOLDIER_DAMAGE = 8;
export const SOLDIER_ATTACK_WINDUP = 0.35;
export const SOLDIER_ATTACK_COOLDOWN = 1.2;
export const SOLDIER_PAIN_CHANCE = 0.5;
export const SOLDIER_PAIN_DURATION = 0.3;
export const SOLDIER_DEATH_DURATION = 0.6;
export const IMP_MELEE_RANGE = 1;
export const IMP_MELEE_DAMAGE = 8;
export const IMP_PAIN_CHANCE = 0.4;
export const IMP_PAIN_DURATION = 0.3;
export const IMP_ATTACK_WINDUP = 0.4;
export const IMP_ATTACK_COOLDOWN = 1.6;
export const IMP_DEATH_DURATION = 0.6;
export const DEMON_MELEE_RANGE = 1.2;
export const DEMON_DAMAGE = 15;
export const DEMON_PAIN_CHANCE = 0.15;
export const DEMON_PAIN_DURATION = 0.3;
export const DEMON_ATTACK_WINDUP = 0.25;
export const DEMON_ATTACK_COOLDOWN = 1;
export const DEMON_DEATH_DURATION = 0.8;
export const FIREBALL_SPEED = 5;
export const FIREBALL_DAMAGE = 15;
export const FIREBALL_RADIUS = 0.12;
/** Maximum distance from the Player to the Exit Tile center to use it. */
export const EXIT_INTERACT_RANGE = 1.2;
/** The Player must face within 45° of the Exit Tile center. */
export const EXIT_FACING_DOT = Math.cos(Math.PI / 4);

export function secondsToTicks(seconds: number): number {
  return Math.round(seconds * TICK_RATE);
}

interface EnemySpec {
  readonly health: number;
  readonly speed: number;
  readonly radius: number;
  readonly windupTicks: number;
  readonly attackCooldownTicks: number;
  readonly painChance: number;
  readonly painTicks: number;
  readonly deathTicks: number;
}

const ENEMY_SPECS: Readonly<Record<EnemyKind, EnemySpec>> = {
  soldier: {
    health: SOLDIER_HEALTH,
    speed: SOLDIER_SPEED,
    radius: SOLDIER_RADIUS,
    windupTicks: secondsToTicks(SOLDIER_ATTACK_WINDUP),
    attackCooldownTicks: secondsToTicks(SOLDIER_ATTACK_COOLDOWN),
    painChance: SOLDIER_PAIN_CHANCE,
    painTicks: secondsToTicks(SOLDIER_PAIN_DURATION),
    deathTicks: secondsToTicks(SOLDIER_DEATH_DURATION),
  },
  imp: {
    health: IMP_HEALTH,
    speed: IMP_SPEED,
    radius: IMP_RADIUS,
    windupTicks: secondsToTicks(IMP_ATTACK_WINDUP),
    attackCooldownTicks: secondsToTicks(IMP_ATTACK_COOLDOWN),
    painChance: IMP_PAIN_CHANCE,
    painTicks: secondsToTicks(IMP_PAIN_DURATION),
    deathTicks: secondsToTicks(IMP_DEATH_DURATION),
  },
  demon: {
    health: DEMON_HEALTH,
    speed: DEMON_SPEED,
    radius: DEMON_RADIUS,
    windupTicks: secondsToTicks(DEMON_ATTACK_WINDUP),
    attackCooldownTicks: secondsToTicks(DEMON_ATTACK_COOLDOWN),
    painChance: DEMON_PAIN_CHANCE,
    painTicks: secondsToTicks(DEMON_PAIN_DURATION),
    deathTicks: secondsToTicks(DEMON_DEATH_DURATION),
  },
};

interface WeaponSpec {
  readonly cooldownTicks: number;
  readonly fireAnimationTicks: number;
}

const WEAPON_SPECS: Readonly<Record<WeaponKind, WeaponSpec>> = {
  fist: {
    cooldownTicks: secondsToTicks(FIST_COOLDOWN),
    fireAnimationTicks: secondsToTicks(0.25),
  },
  pistol: {
    cooldownTicks: secondsToTicks(PISTOL_COOLDOWN),
    fireAnimationTicks: secondsToTicks(0.2),
  },
  shotgun: {
    cooldownTicks: secondsToTicks(0.9),
    fireAnimationTicks: secondsToTicks(0.25),
  },
};

export type RunStatus = "playing" | "victory" | "dead";

/**
 * Per-tick input produced by the browser input adapter. The Session never
 * reads keyboard or mouse state directly.
 */
export interface InputFrame {
  /** +1 moves forward, -1 moves backward. */
  readonly forward: number;
  /** +1 strafes right, -1 strafes left. */
  readonly strafe: number;
  readonly run: boolean;
  /** Mouse turn delta in radians for this tick. Positive turns right. */
  readonly turn: number;
  /** Held fire; gated by the current Weapon's cooldown. */
  readonly fire?: boolean;
  /** Edge-triggered Exit interaction. */
  readonly use?: boolean;
  /** Edge-triggered Weapon selection; unowned or invalid choices are ignored. */
  readonly selectWeapon?: WeaponKind;
}

export interface AmmoSnapshot {
  readonly bullets: number;
  readonly shells: number;
}

export interface FiringSnapshot {
  readonly weapon: WeaponKind;
  /** Seconds remaining in the fire animation. */
  readonly timer: number;
  /** Total duration of the fire animation in seconds. */
  readonly duration: number;
}

export interface PlayerSnapshot {
  readonly x: number;
  readonly y: number;
  /** Radians. 0 faces east (+x); positive turns toward +y (south). */
  readonly angle: number;
  readonly health: number;
  readonly weapon: WeaponKind;
  readonly ownedWeapons: readonly WeaponKind[];
  readonly ammo: AmmoSnapshot;
  /** Fire animation state for the renderer; null when not firing. */
  readonly firing: FiringSnapshot | null;
}

export type EnemyState = "dormant" | "chase" | "attack" | "pain" | "dead";

export interface EnemySnapshot {
  readonly id: string;
  readonly kind: EnemyKind;
  readonly x: number;
  readonly y: number;
  readonly health: number;
  readonly maxHealth: number;
  readonly state: EnemyState;
  /**
   * 0..1 progress through the death animation; 1 once the permanent corpse is
   * at rest. Always 0 while alive.
   */
  readonly deathProgress: number;
}

export interface PickupSnapshot {
  readonly id: string;
  readonly kind: PickupKind;
  readonly x: number;
  readonly y: number;
}

/** A live Imp fireball in flight. */
export interface FireballSnapshot {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export interface Snapshot {
  readonly status: RunStatus;
  /** Seconds of simulated time; only advances when the Session is ticked. */
  readonly elapsed: number;
  readonly level: Level;
  /** Center of the Exit wall switch Tile. */
  readonly exit: Vec2;
  readonly player: PlayerSnapshot;
  readonly enemies: readonly EnemySnapshot[];
  /** Live fireballs in flight. */
  readonly fireballs: readonly FireballSnapshot[];
  /** Remaining Pickups in the Level. */
  readonly pickups: readonly PickupSnapshot[];
  readonly kills: number;
  readonly totalEnemies: number;
}

export interface SessionOptions {
  /** Seed for deterministic randomness (e.g. Enemy pain rolls). */
  readonly seed?: number;
  /** Initial Player facing in radians. Defaults to 0 (east). */
  readonly startAngle?: number;
}

export interface Session {
  snapshot(): Snapshot;
  tick(input: InputFrame): readonly DomainEvent[];
}

function clampAxis(value: number): number {
  return Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0));
}

function isSolid(level: Level, tileX: number, tileY: number): boolean {
  if (tileX < 0 || tileY < 0 || tileX >= level.width || tileY >= level.height) {
    return true;
  }
  return level.walls[tileY]?.[tileX] ?? true;
}

function collides(level: Level, x: number, y: number, radius: number): boolean {
  const minX = Math.floor(x - radius);
  const maxX = Math.floor(x + radius);
  const minY = Math.floor(y - radius);
  const maxY = Math.floor(y + radius);

  for (let tileY = minY; tileY <= maxY; tileY += 1) {
    for (let tileX = minX; tileX <= maxX; tileX += 1) {
      if (!isSolid(level, tileX, tileY)) {
        continue;
      }
      const closestX = Math.max(tileX, Math.min(x, tileX + 1));
      const closestY = Math.max(tileY, Math.min(y, tileY + 1));
      const dx = x - closestX;
      const dy = y - closestY;
      if (dx * dx + dy * dy < radius * radius) {
        return true;
      }
    }
  }
  return false;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** First wall Tile along a unit-direction ray, including its hit distance. */
function traceWall(
  level: Level,
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
): { readonly x: number; readonly y: number; readonly distance: number } {
  let mapX = Math.floor(originX);
  let mapY = Math.floor(originY);
  const deltaDistX = dirX === 0 ? Infinity : Math.abs(1 / dirX);
  const deltaDistY = dirY === 0 ? Infinity : Math.abs(1 / dirY);
  const stepX = dirX < 0 ? -1 : 1;
  const stepY = dirY < 0 ? -1 : 1;
  let sideDistX =
    dirX < 0 ? (originX - mapX) * deltaDistX : (mapX + 1 - originX) * deltaDistX;
  let sideDistY =
    dirY < 0 ? (originY - mapY) * deltaDistY : (mapY + 1 - originY) * deltaDistY;

  for (;;) {
    let side: 0 | 1;
    if (sideDistX < sideDistY) {
      sideDistX += deltaDistX;
      mapX += stepX;
      side = 0;
    } else {
      sideDistY += deltaDistY;
      mapY += stepY;
      side = 1;
    }
    if (isSolid(level, mapX, mapY)) {
      return {
        x: mapX,
        y: mapY,
        distance: Math.max(side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY, 0),
      };
    }
  }
}

function wallDistance(
  level: Level,
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
): number {
  return traceWall(level, originX, originY, dirX, dirY).distance;
}

/** Distance along a unit-direction ray to an Enemy circle, or null on a miss. */
function rayCircleDistance(
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  centerX: number,
  centerY: number,
  radius: number,
): number | null {
  const toX = centerX - originX;
  const toY = centerY - originY;
  const along = toX * dirX + toY * dirY;
  if (along < 0) {
    return null;
  }
  const perpSq = toX * toX + toY * toY - along * along;
  const radiusSq = radius * radius;
  if (perpSq > radiusSq) {
    return null;
  }
  const halfChord = Math.sqrt(radiusSq - perpSq);
  return Math.max(0, along - halfChord);
}

function hasLineOfSight(
  level: Level,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): boolean {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const distance = Math.hypot(dx, dy);
  if (distance < 1e-9) {
    return true;
  }
  return (
    wallDistance(level, fromX, fromY, dx / distance, dy / distance) >=
    distance - 1e-9
  );
}

const FLOW_UNREACHABLE = 0xffff;

/** BFS distance-to-Player field over walkable Tiles, used for Enemy chase. */
function buildFlowField(level: Level, targetTileX: number, targetTileY: number): Uint16Array {
  const size = level.width * level.height;
  const distance = new Uint16Array(size);
  distance.fill(FLOW_UNREACHABLE);
  if (isSolid(level, targetTileX, targetTileY)) {
    return distance;
  }
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  const start = targetTileY * level.width + targetTileX;
  distance[start] = 0;
  queue[tail] = start;
  tail += 1;
  const neighbors = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  while (head < tail) {
    const current = queue[head] ?? 0;
    head += 1;
    const currentX = current % level.width;
    const currentY = (current - currentX) / level.width;
    const currentDistance = distance[current] ?? FLOW_UNREACHABLE;
    for (const [dx, dy] of neighbors) {
      const nextX = currentX + dx;
      const nextY = currentY + dy;
      if (nextX < 0 || nextY < 0 || nextX >= level.width || nextY >= level.height) {
        continue;
      }
      if (isSolid(level, nextX, nextY)) {
        continue;
      }
      const next = nextY * level.width + nextX;
      if (distance[next] !== FLOW_UNREACHABLE) {
        continue;
      }
      distance[next] = currentDistance + 1;
      queue[tail] = next;
      tail += 1;
    }
  }
  return distance;
}

function traceEnemy(
  enemies: readonly Enemy[],
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  maxDistance: number,
  wallDist: number,
): Enemy | null {
  let best: Enemy | null = null;
  let bestDistance = Infinity;
  for (const enemy of enemies) {
    if (enemy.state === "dead") {
      continue;
    }
    const distance = rayCircleDistance(
      originX,
      originY,
      dirX,
      dirY,
      enemy.x,
      enemy.y,
      ENEMY_HIT_RADIUS,
    );
    if (distance === null || distance > maxDistance || distance >= wallDist) {
      continue;
    }
    if (distance < bestDistance) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

interface Enemy {
  readonly id: string;
  readonly kind: EnemyKind;
  x: number;
  y: number;
  health: number;
  maxHealth: number;
  state: EnemyState;
  /** Ticks remaining in the current timed state (windup, pain, death anim). */
  stateTicks: number;
  attackCooldownTicks: number;
}

interface Pickup {
  readonly id: string;
  readonly kind: PickupKind;
  readonly x: number;
  readonly y: number;
}

interface Fireball {
  readonly id: string;
  x: number;
  y: number;
  readonly dirX: number;
  readonly dirY: number;
}

export function createSession(levelText: string, options: SessionOptions = {}): Session {
  const level = parseLevel(levelText);
  let x = level.playerSpawn.x;
  let y = level.playerSpawn.y;
  let angle = options.startAngle ?? 0;
  let health = PLAYER_MAX_HEALTH;
  let weapon: WeaponKind = "pistol";
  const ownedWeapons: WeaponKind[] = ["fist", "pistol"];
  const ammo = { bullets: PLAYER_START_BULLETS, shells: 0 };
  let elapsedTicks = 0;
  let kills = 0;
  let status: RunStatus = "playing";
  let cooldownTicks = 0;
  let fireAnimTicks = 0;
  let fireAnimWeapon: WeaponKind = "pistol";
  const rng = createRng(options.seed ?? 0);

  const pickups: Pickup[] = level.pickups.map((spawn, index) => ({
    id: `pickup-${index + 1}`,
    kind: spawn.kind,
    x: spawn.x,
    y: spawn.y,
  }));

  const fireballs: Fireball[] = [];
  let fireballCount = 0;

  const kindCounts = new Map<EnemyKind, number>();
  const enemies: Enemy[] = level.enemies.map((spawn) => {
    const kindCount = (kindCounts.get(spawn.kind) ?? 0) + 1;
    kindCounts.set(spawn.kind, kindCount);
    const health = ENEMY_SPECS[spawn.kind].health;
    return {
      id: `${spawn.kind}-${kindCount}`,
      kind: spawn.kind,
      x: spawn.x,
      y: spawn.y,
      health,
      maxHealth: health,
      state: "dormant",
      stateTicks: 0,
      attackCooldownTicks: 0,
    };
  });

  function playerBlocked(nx: number, ny: number): boolean {
    if (collides(level, nx, ny, PLAYER_RADIUS)) {
      return true;
    }
    for (const enemy of enemies) {
      if (
        enemy.state !== "dead" &&
        Math.hypot(nx - enemy.x, ny - enemy.y) <
          PLAYER_RADIUS + ENEMY_SPECS[enemy.kind].radius - 1e-9
      ) {
        return true;
      }
    }
    return false;
  }

  function canEnemyOccupy(enemy: Enemy, nx: number, ny: number): boolean {
    const radius = ENEMY_SPECS[enemy.kind].radius;
    if (collides(level, nx, ny, radius)) {
      return false;
    }
    if (Math.hypot(nx - x, ny - y) < radius + PLAYER_RADIUS - 1e-9) {
      return false;
    }
    for (const other of enemies) {
      if (
        other !== enemy &&
        other.state !== "dead" &&
        Math.hypot(nx - other.x, ny - other.y) <
          radius + ENEMY_SPECS[other.kind].radius - 1e-9
      ) {
        return false;
      }
    }
    return true;
  }

  function stepEnemyToward(
    enemy: Enemy,
    targetX: number,
    targetY: number,
    step: number,
  ): void {
    const dx = targetX - enemy.x;
    const dy = targetY - enemy.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-9) {
      return;
    }
    const move = Math.min(step, length);
    const stepX = (dx / length) * move;
    const stepY = (dy / length) * move;
    if (canEnemyOccupy(enemy, enemy.x + stepX, enemy.y)) {
      enemy.x += stepX;
    }
    if (canEnemyOccupy(enemy, enemy.x, enemy.y + stepY)) {
      enemy.y += stepY;
    }
  }

  function navigateEnemy(enemy: Enemy, flow: Uint16Array): void {
    const tileX = Math.floor(enemy.x);
    const tileY = Math.floor(enemy.y);
    const playerTileX = Math.floor(x);
    const playerTileY = Math.floor(y);
    let targetX = x;
    let targetY = y;
    if (tileX !== playerTileX || tileY !== playerTileY) {
      let best = flow[tileY * level.width + tileX] ?? FLOW_UNREACHABLE;
      let bestX = -1;
      let bestY = -1;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) {
            continue;
          }
          const nextX = tileX + dx;
          const nextY = tileY + dy;
          if (
            nextX < 0 ||
            nextY < 0 ||
            nextX >= level.width ||
            nextY >= level.height ||
            isSolid(level, nextX, nextY)
          ) {
            continue;
          }
          if (
            dx !== 0 &&
            dy !== 0 &&
            (isSolid(level, tileX + dx, tileY) || isSolid(level, tileX, tileY + dy))
          ) {
            continue;
          }
          const nextDistance = flow[nextY * level.width + nextX] ?? FLOW_UNREACHABLE;
          if (nextDistance < best) {
            best = nextDistance;
            bestX = nextX;
            bestY = nextY;
          }
        }
      }
      if (bestX < 0) {
        return;
      }
      targetX = bestX + 0.5;
      targetY = bestY + 0.5;
    }
    stepEnemyToward(enemy, targetX, targetY, ENEMY_SPECS[enemy.kind].speed * TICK_SECONDS);
  }

  function launchFireball(enemy: Enemy, events: DomainEvent[]): void {
    const dx = x - enemy.x;
    const dy = y - enemy.y;
    const length = Math.hypot(dx, dy) || 1;
    const dirX = dx / length;
    const dirY = dy / length;
    fireballCount += 1;
    const fireball: Fireball = {
      id: `fireball-${fireballCount}`,
      x: enemy.x + dirX * (ENEMY_HIT_RADIUS + FIREBALL_RADIUS),
      y: enemy.y + dirY * (ENEMY_HIT_RADIUS + FIREBALL_RADIUS),
      dirX,
      dirY,
    };
    fireballs.push(fireball);
    events.push({ type: "fireball-launched", fireballId: fireball.id });
  }

  function damagePlayer(amount: number, events: DomainEvent[]): void {
    if (status !== "playing") {
      return;
    }
    const before = health;
    health = Math.max(0, health - amount);
    events.push({ type: "player-hurt", amount: before - health });
    if (health === 0) {
      status = "dead";
      events.push({ type: "player-died" });
    }
  }

  function updateFireballs(events: DomainEvent[]): void {
    const step = FIREBALL_SPEED * TICK_SECONDS;
    // Small substeps so a fast fireball can never tunnel through a wall or the Player.
    const substeps = Math.max(1, Math.ceil(step / 0.05));
    const substep = step / substeps;
    for (let index = fireballs.length - 1; index >= 0; index -= 1) {
      const fireball = fireballs[index];
      if (fireball === undefined) {
        continue;
      }
      let impacted = false;
      for (let s = 0; s < substeps && !impacted; s += 1) {
        const nx = fireball.x + fireball.dirX * substep;
        const ny = fireball.y + fireball.dirY * substep;
        if (isSolid(level, Math.floor(nx), Math.floor(ny))) {
          impacted = true;
          break;
        }
        if (
          Math.hypot(nx - x, ny - y) <= FIREBALL_RADIUS + PLAYER_RADIUS
        ) {
          fireball.x = nx;
          fireball.y = ny;
          damagePlayer(FIREBALL_DAMAGE, events);
          impacted = true;
          break;
        }
        fireball.x = nx;
        fireball.y = ny;
      }
      if (impacted) {
        fireballs.splice(index, 1);
        events.push({ type: "fireball-impacted", fireballId: fireball.id });
      }
    }
  }

  function updateEnemies(events: DomainEvent[], heardNoise: boolean): void {
    const flow = buildFlowField(level, Math.floor(x), Math.floor(y));
    for (const enemy of enemies) {
      if (status !== "playing") {
        break;
      }
      if (enemy.state === "dead") {
        if (enemy.stateTicks > 0) {
          enemy.stateTicks -= 1;
        }
        continue;
      }
      if (enemy.attackCooldownTicks > 0) {
        enemy.attackCooldownTicks -= 1;
      }
      if (enemy.state === "dormant") {
        const sees = hasLineOfSight(level, enemy.x, enemy.y, x, y);
        const hears =
          heardNoise &&
          Math.hypot(enemy.x - x, enemy.y - y) <= ENEMY_HEARING_RADIUS;
        if (sees || hears) {
          wakeEnemy(enemy, events);
        } else {
          continue;
        }
      }
      if (enemy.state === "pain") {
        if (enemy.stateTicks > 0) {
          enemy.stateTicks -= 1;
        }
        if (enemy.stateTicks <= 0) {
          enemy.state = "chase";
        }
        continue;
      }
      if (enemy.state === "attack") {
        if (!hasLineOfSight(level, enemy.x, enemy.y, x, y)) {
          enemy.state = "chase";
          enemy.stateTicks = 0;
        } else if (enemy.stateTicks > 0) {
          enemy.stateTicks -= 1;
          if (enemy.stateTicks === 0) {
            const distance = Math.hypot(x - enemy.x, y - enemy.y);
            enemy.state = "chase";
            enemy.attackCooldownTicks = ENEMY_SPECS[enemy.kind].attackCooldownTicks;
            events.push({
              type: "enemy-attacked",
              enemyId: enemy.id,
              kind: enemy.kind,
            });
            if (enemy.kind === "imp") {
              if (distance <= IMP_MELEE_RANGE) {
                damagePlayer(IMP_MELEE_DAMAGE, events);
              } else {
                launchFireball(enemy, events);
              }
            } else if (enemy.kind === "soldier") {
              damagePlayer(SOLDIER_DAMAGE, events);
            } else if (enemy.kind === "demon" && distance <= DEMON_MELEE_RANGE) {
              damagePlayer(DEMON_DAMAGE, events);
            }
            continue;
          }
          continue;
        }
      }
      if (enemy.state === "attack") {
        continue;
      }
      if (
        enemy.attackCooldownTicks === 0 &&
        hasLineOfSight(level, enemy.x, enemy.y, x, y) &&
        (enemy.kind !== "demon" ||
          Math.hypot(x - enemy.x, y - enemy.y) <= DEMON_MELEE_RANGE)
      ) {
        enemy.state = "attack";
        enemy.stateTicks = ENEMY_SPECS[enemy.kind].windupTicks;
        continue;
      }
      navigateEnemy(enemy, flow);
    }
  }

  function wakeEnemy(enemy: Enemy, events: DomainEvent[]): void {
    if (enemy.state !== "dormant") {
      return;
    }
    enemy.state = "chase";
    events.push({ type: "enemy-alerted", enemyId: enemy.id, kind: enemy.kind });
  }

  function damageEnemy(enemy: Enemy, amount: number, events: DomainEvent[]): void {
    if (enemy.state === "dead") {
      return;
    }
    wakeEnemy(enemy, events);
    enemy.health = Math.max(0, enemy.health - amount);
    const spec = ENEMY_SPECS[enemy.kind];
    if (enemy.health === 0) {
      enemy.state = "dead";
      enemy.stateTicks = spec.deathTicks;
      kills += 1;
      events.push({ type: "enemy-died", enemyId: enemy.id, kind: enemy.kind });
      return;
    }
    if (rng() < spec.painChance) {
      enemy.state = "pain";
      enemy.stateTicks = spec.painTicks;
      events.push({ type: "enemy-pain", enemyId: enemy.id, kind: enemy.kind });
    }
  }

  function updatePickups(events: DomainEvent[]): void {
    for (let index = pickups.length - 1; index >= 0; index -= 1) {
      const pickup = pickups[index];
      if (pickup === undefined) {
        continue;
      }
      if (Math.hypot(pickup.x - x, pickup.y - y) > PICKUP_RADIUS) {
        continue;
      }
      let collected = false;
      if (pickup.kind === "medkit-small") {
        if (health < PLAYER_MAX_HEALTH) {
          health = Math.min(PLAYER_MAX_HEALTH, health + MEDKIT_SMALL_HEAL);
          collected = true;
        }
      } else if (pickup.kind === "medkit-large") {
        if (health < PLAYER_MAX_HEALTH) {
          health = Math.min(PLAYER_MAX_HEALTH, health + MEDKIT_LARGE_HEAL);
          collected = true;
        }
      } else if (pickup.kind === "bullets") {
        if (ammo.bullets < MAX_BULLETS) {
          ammo.bullets = Math.min(MAX_BULLETS, ammo.bullets + BULLETS_PICKUP_AMOUNT);
          collected = true;
        }
      } else if (pickup.kind === "shells") {
        if (ammo.shells < MAX_SHELLS) {
          ammo.shells = Math.min(MAX_SHELLS, ammo.shells + SHELLS_PICKUP_AMOUNT);
          collected = true;
        }
      } else if (pickup.kind === "shotgun") {
        if (!ownedWeapons.includes("shotgun")) {
          ownedWeapons.push("shotgun");
          ammo.shells = Math.min(MAX_SHELLS, ammo.shells + SHELLS_PICKUP_AMOUNT);
          weapon = "shotgun";
          fireAnimTicks = 0;
          events.push({ type: "weapon-picked-up", weapon: "shotgun" });
          collected = true;
        }
      }
      if (!collected) {
        continue;
      }
      pickups.splice(index, 1);
      events.push({
        type: "pickup-collected",
        pickupId: pickup.id,
        kind: pickup.kind,
      });
    }
  }

  function canUseExit(): boolean {
    if (status !== "playing") {
      return false;
    }
    const dx = level.exit.x - x;
    const dy = level.exit.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1e-9 || distance > EXIT_INTERACT_RANGE) {
      return false;
    }
    const facingDot =
      (dx * Math.cos(angle) + dy * Math.sin(angle)) / distance;
    if (facingDot < EXIT_FACING_DOT - 1e-9) {
      return false;
    }
    const hit = traceWall(level, x, y, dx / distance, dy / distance);
    return hit.x === Math.floor(level.exit.x) && hit.y === Math.floor(level.exit.y);
  }

  function startFireAnimation(fired: WeaponKind): void {
    const spec = WEAPON_SPECS[fired];
    cooldownTicks = spec.cooldownTicks;
    fireAnimTicks = spec.fireAnimationTicks;
    fireAnimWeapon = fired;
  }

  function firePistol(events: DomainEvent[]): void {
    ammo.bullets -= 1;
    startFireAnimation("pistol");
    events.push({ type: "shot-fired", weapon: "pistol" });

    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const wallDist = wallDistance(level, x, y, dirX, dirY);
    const target = traceEnemy(enemies, x, y, dirX, dirY, Infinity, wallDist);
    if (target !== null) {
      damageEnemy(target, PISTOL_DAMAGE, events);
    }
  }

  function fireShotgun(events: DomainEvent[]): void {
    ammo.shells -= 1;
    startFireAnimation("shotgun");
    events.push({ type: "shot-fired", weapon: "shotgun" });

    for (let pellet = 0; pellet < SHOTGUN_PELLETS; pellet += 1) {
      const spread = (rng() * 2 - 1) * SHOTGUN_HALF_SPREAD;
      const pelletAngle = angle + spread;
      const dirX = Math.cos(pelletAngle);
      const dirY = Math.sin(pelletAngle);
      const wallDist = wallDistance(level, x, y, dirX, dirY);
      const target = traceEnemy(enemies, x, y, dirX, dirY, Infinity, wallDist);
      if (target !== null) {
        damageEnemy(target, SHOTGUN_PELLET_DAMAGE, events);
      }
    }
  }

  function fireFist(events: DomainEvent[]): void {
    startFireAnimation("fist");
    events.push({ type: "shot-fired", weapon: "fist" });

    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const wallDist = wallDistance(level, x, y, dirX, dirY);
    const target = traceEnemy(
      enemies,
      x,
      y,
      dirX,
      dirY,
      FIST_RANGE,
      wallDist,
    );
    if (target !== null) {
      events.push({ type: "fist-hit", enemyId: target.id });
      damageEnemy(target, FIST_DAMAGE, events);
    }
  }

  return {
    snapshot(): Snapshot {
      return Object.freeze({
        status,
        elapsed: elapsedTicks * TICK_SECONDS,
        level,
        exit: level.exit,
        player: Object.freeze({
          x,
          y,
          angle,
          health,
          weapon,
          ownedWeapons: Object.freeze([...ownedWeapons]),
          ammo: Object.freeze({ bullets: ammo.bullets, shells: ammo.shells }),
          firing:
            fireAnimTicks > 0
              ? Object.freeze({
                  weapon: fireAnimWeapon,
                  timer: fireAnimTicks * TICK_SECONDS,
                  duration:
                    WEAPON_SPECS[fireAnimWeapon].fireAnimationTicks *
                    TICK_SECONDS,
                })
              : null,
        }),
        enemies: Object.freeze(
          enemies.map((enemy) =>
            Object.freeze({
              id: enemy.id,
              kind: enemy.kind,
              x: enemy.x,
              y: enemy.y,
              health: enemy.health,
              maxHealth: enemy.maxHealth,
              state: enemy.state,
              deathProgress:
                enemy.state === "dead" &&
                ENEMY_SPECS[enemy.kind].deathTicks > 0
                  ? 1 -
                    enemy.stateTicks / ENEMY_SPECS[enemy.kind].deathTicks
                  : 0,
            }),
          ),
        ),
        fireballs: Object.freeze(
          fireballs.map((fireball) =>
            Object.freeze({ id: fireball.id, x: fireball.x, y: fireball.y }),
          ),
        ),
        pickups: Object.freeze(
          pickups.map((pickup) =>
            Object.freeze({
              id: pickup.id,
              kind: pickup.kind,
              x: pickup.x,
              y: pickup.y,
            }),
          ),
        ),
        kills,
        totalEnemies: enemies.length,
      });
    },

    tick(input: InputFrame): readonly DomainEvent[] {
      if (status !== "playing") {
        return [];
      }

      const events: DomainEvent[] = [];
      if (cooldownTicks > 0) {
        cooldownTicks -= 1;
      }
      if (fireAnimTicks > 0) {
        fireAnimTicks -= 1;
      }

      angle += Number.isFinite(input.turn) ? input.turn : 0;

      const forward = clampAxis(input.forward);
      const strafe = clampAxis(input.strafe);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      let moveX = cos * forward - sin * strafe;
      let moveY = sin * forward + cos * strafe;

      const moveLength = Math.hypot(moveX, moveY);
      if (moveLength > 1) {
        moveX /= moveLength;
        moveY /= moveLength;
      }

      const speed = input.run ? RUN_SPEED : WALK_SPEED;
      const step = speed * TICK_SECONDS;
      const stepX = moveX * step;
      const stepY = moveY * step;
      if (!playerBlocked(x + stepX, y)) {
        x += stepX;
      }
      if (!playerBlocked(x, y + stepY)) {
        y += stepY;
      }

      updatePickups(events);

      if (input.use === true && canUseExit()) {
        status = "victory";
        events.push({ type: "exit-used" });
        elapsedTicks += 1;
        return events;
      }

      const selection = input.selectWeapon;
      if (
        selection !== undefined &&
        selection !== weapon &&
        ownedWeapons.includes(selection)
      ) {
        weapon = selection;
        fireAnimTicks = 0;
        events.push({ type: "weapon-switched", weapon });
      }

      let firedWeapon = false;
      if (input.fire === true && cooldownTicks === 0) {
        if (weapon === "pistol") {
          if (ammo.bullets > 0) {
            firePistol(events);
            firedWeapon = true;
          } else {
            events.push({ type: "empty-click", weapon: "pistol" });
            weapon = "fist";
            fireAnimTicks = 0;
            events.push({ type: "weapon-switched", weapon: "fist" });
          }
        } else if (weapon === "shotgun") {
          if (ammo.shells > 0) {
            fireShotgun(events);
            firedWeapon = true;
          } else {
            events.push({ type: "empty-click", weapon: "shotgun" });
            weapon = "fist";
            fireAnimTicks = 0;
            events.push({ type: "weapon-switched", weapon: "fist" });
          }
        } else if (weapon === "fist") {
          fireFist(events);
          firedWeapon = true;
        }
      }

      updateEnemies(events, firedWeapon);
      updateFireballs(events);
      elapsedTicks += 1;
      return events;
    },
  };
}
