import type { Level } from "../session/level";
import type { EnemySnapshot, Snapshot } from "../session/session";
import {
  ENEMY_DEATH_FRAME_COUNT,
  enemySpriteId,
  fireballSpriteId,
  pickupSpriteId,
  resolveSprite,
  resolveTexture,
  WEAPON_FIRE_FRAME_COUNT,
  weaponSpriteId,
  type FrameAssets,
  type Texture,
} from "./assets";

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export interface Frame {
  readonly width: number;
  readonly height: number;
  /** Row-major RGBA pixels, 4 bytes per pixel. */
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
}

/** Half-width of the camera plane; 0.66 gives a classic ~66 degree FOV. */
const CAMERA_PLANE = 0.66;
const DISTANCE_SHADE = 0.15;
const SIDE_SHADE = 0.78;
/** Eye height in tile units; walls span 0..1, so the horizon sits at 0.5. */
const CAMERA_HEIGHT = 0.5;
/** Near clipping plane for billboards, in tiles. */
const NEAR_CLIP = 0.05;
/** Fraction of the viewport height covered by the first-person Weapon overlay. */
const WEAPON_OVERLAY_HEIGHT = 0.5;
const SPRITE_ALPHA_THRESHOLD = 128;
/** Enemy chase frames alternate at four frames per second of elapsed time. */
const CHASE_FRAME_RATE = 4;

function isSolid(level: Level, tileX: number, tileY: number): boolean {
  if (tileX < 0 || tileY < 0 || tileX >= level.width || tileY >= level.height) {
    return true;
  }
  return level.walls[tileY]?.[tileX] ?? true;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function distanceShade(distance: number): number {
  return 1 / (1 + distance * DISTANCE_SHADE);
}

function writeSampledTexture(
  pixels: Uint8ClampedArray,
  index: number,
  texture: Texture,
  worldX: number,
  worldY: number,
  shade: number,
): void {
  const texX = clamp(
    Math.floor((worldX - Math.floor(worldX)) * texture.width),
    0,
    texture.width - 1,
  );
  const texY = clamp(
    Math.floor((worldY - Math.floor(worldY)) * texture.height),
    0,
    texture.height - 1,
  );
  const textureIndex = (texY * texture.width + texX) * 4;
  pixels[index] = (texture.pixels[textureIndex] ?? 0) * shade;
  pixels[index + 1] = (texture.pixels[textureIndex + 1] ?? 0) * shade;
  pixels[index + 2] = (texture.pixels[textureIndex + 2] ?? 0) * shade;
  pixels[index + 3] = 255;
}

function enemySpriteFor(
  enemy: EnemySnapshot,
  elapsed: number,
  assets: FrameAssets,
): Texture | null {
  switch (enemy.state) {
    case "dormant":
      return (
        resolveSprite(assets, enemySpriteId(enemy.kind, "idle-0")) ??
        resolveSprite(assets, enemySpriteId(enemy.kind, "chase-0"))
      );
    case "chase": {
      const frame = Math.floor(elapsed * CHASE_FRAME_RATE) % 2;
      return (
        resolveSprite(assets, enemySpriteId(enemy.kind, `chase-${frame}`)) ??
        resolveSprite(assets, enemySpriteId(enemy.kind, "chase-0")) ??
        resolveSprite(assets, enemySpriteId(enemy.kind, "idle-0"))
      );
    }
    case "attack":
      return resolveSprite(assets, enemySpriteId(enemy.kind, "attack-0"));
    case "pain":
      return resolveSprite(assets, enemySpriteId(enemy.kind, "pain-0"));
    case "dead": {
      const frame = clamp(
        Math.floor(enemy.deathProgress * ENEMY_DEATH_FRAME_COUNT),
        0,
        ENEMY_DEATH_FRAME_COUNT - 1,
      );
      return (
        resolveSprite(assets, enemySpriteId(enemy.kind, `death-${frame}`)) ??
        resolveSprite(assets, enemySpriteId(enemy.kind, "death-0"))
      );
    }
  }
}

interface ProjectedSprite {
  readonly depth: number;
  readonly screenX: number;
  readonly texture: Texture;
}

function drawBillboards(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  snapshot: Snapshot,
  assets: FrameAssets,
  dirX: number,
  dirY: number,
  planeX: number,
  planeY: number,
  zBuffer: Float64Array,
): void {
  const invDet = 1 / (planeX * dirY - dirX * planeY);
  const halfHeight = height / 2;
  const projected: ProjectedSprite[] = [];
  const project = (worldX: number, worldY: number, texture: Texture): void => {
    const dx = worldX - snapshot.player.x;
    const dy = worldY - snapshot.player.y;
    const depth = invDet * (-planeY * dx + planeX * dy);
    if (depth <= NEAR_CLIP) {
      return;
    }
    const transformX = invDet * (dirY * dx - dirX * dy);
    const screenX = (width / 2) * (1 + transformX / depth);
    projected.push({ depth, screenX, texture });
  };
  for (const enemy of snapshot.enemies) {
    const texture = enemySpriteFor(enemy, snapshot.elapsed, assets);
    if (texture !== null) {
      project(enemy.x, enemy.y, texture);
    }
  }
  for (const pickup of snapshot.pickups) {
    const texture = resolveSprite(assets, pickupSpriteId(pickup.kind));
    if (texture !== null) {
      project(pickup.x, pickup.y, texture);
    }
  }
  const fireballTexture = resolveSprite(assets, fireballSpriteId());
  if (fireballTexture !== null) {
    for (const fireball of snapshot.fireballs) {
      project(fireball.x, fireball.y, fireballTexture);
    }
  }
  projected.sort((a, b) => b.depth - a.depth);

  for (const sprite of projected) {
    const spriteHeight = height / sprite.depth;
    const spriteWidth = spriteHeight * (sprite.texture.width / sprite.texture.height);
    const left = sprite.screenX - spriteWidth / 2;
    const top = halfHeight - spriteHeight / 2;
    const startX = Math.max(0, Math.floor(left));
    const endX = Math.min(width, Math.ceil(left + spriteWidth));
    const startY = Math.max(0, Math.floor(top));
    const endY = Math.min(height, Math.ceil(top + spriteHeight));
    const shade = distanceShade(sprite.depth);

    for (let x = startX; x < endX; x += 1) {
      if (sprite.depth >= (zBuffer[x] ?? 0)) {
        continue;
      }
      const texX = Math.floor(
        ((x + 0.5 - left) / spriteWidth) * sprite.texture.width,
      );
      if (texX < 0 || texX >= sprite.texture.width) {
        continue;
      }
      for (let y = startY; y < endY; y += 1) {
        const texY = Math.floor(
          ((y + 0.5 - top) / spriteHeight) * sprite.texture.height,
        );
        if (texY < 0 || texY >= sprite.texture.height) {
          continue;
        }
        const source = (texY * sprite.texture.width + texX) * 4;
        const alpha = sprite.texture.pixels[source + 3] ?? 0;
        if (alpha < SPRITE_ALPHA_THRESHOLD) {
          continue;
        }
        const target = (y * width + x) * 4;
        pixels[target] = (sprite.texture.pixels[source] ?? 0) * shade;
        pixels[target + 1] = (sprite.texture.pixels[source + 1] ?? 0) * shade;
        pixels[target + 2] = (sprite.texture.pixels[source + 2] ?? 0) * shade;
        pixels[target + 3] = 255;
      }
    }
  }
}

function drawWeaponOverlay(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  snapshot: Snapshot,
  assets: FrameAssets,
): void {
  if (snapshot.status !== "playing") {
    return;
  }
  const { player } = snapshot;
  let texture = resolveSprite(assets, weaponSpriteId(player.weapon, "idle"));
  const firing = player.firing;
  if (firing !== null && firing.weapon === player.weapon) {
    const progress =
      firing.duration > 0
        ? clamp(1 - firing.timer / firing.duration, 0, 1)
        : 1;
    const frameIndex = Math.min(
      WEAPON_FIRE_FRAME_COUNT - 1,
      Math.floor(progress * WEAPON_FIRE_FRAME_COUNT),
    );
    const fireTexture =
      resolveSprite(assets, weaponSpriteId(player.weapon, frameIndex)) ??
      resolveSprite(assets, weaponSpriteId(player.weapon, 0));
    if (fireTexture !== null) {
      texture = fireTexture;
    }
  }
  if (texture === null) {
    return;
  }

  const targetHeight = Math.max(1, Math.round(height * WEAPON_OVERLAY_HEIGHT));
  const targetWidth = Math.max(
    1,
    Math.round(targetHeight * (texture.width / texture.height)),
  );
  const left = Math.floor((width - targetWidth) / 2);
  const top = height - targetHeight;

  for (let y = 0; y < targetHeight; y += 1) {
    const destY = top + y;
    if (destY < 0 || destY >= height) {
      continue;
    }
    const texY = clamp(
      Math.floor(((y + 0.5) / targetHeight) * texture.height),
      0,
      texture.height - 1,
    );
    for (let x = 0; x < targetWidth; x += 1) {
      const destX = left + x;
      if (destX < 0 || destX >= width) {
        continue;
      }
      const texX = clamp(
        Math.floor(((x + 0.5) / targetWidth) * texture.width),
        0,
        texture.width - 1,
      );
      const source = (texY * texture.width + texX) * 4;
      const alpha = texture.pixels[source + 3] ?? 0;
      if (alpha < SPRITE_ALPHA_THRESHOLD) {
        continue;
      }
      const target = (destY * width + destX) * 4;
      pixels[target] = texture.pixels[source] ?? 0;
      pixels[target + 1] = texture.pixels[source + 1] ?? 0;
      pixels[target + 2] = texture.pixels[source + 2] ?? 0;
      pixels[target + 3] = 255;
    }
  }
}

export function renderFrame(
  snapshot: Snapshot,
  assets: FrameAssets,
  viewport: Viewport,
): Frame {
  const { width, height } = viewport;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const { player, level } = snapshot;
  const wallTexture = resolveTexture(assets, assets.wallTextureId, "wall");
  const exitTexture =
    assets.exitTextureId === undefined
      ? wallTexture
      : resolveTexture(assets, assets.exitTextureId, "exit");
  const floorTexture = resolveTexture(assets, assets.floorTextureId, "floor");
  const ceilingTexture = resolveTexture(
    assets,
    assets.ceilingTextureId,
    "ceiling",
  );
  const halfHeight = height / 2;
  /** Pixels-per-tile scale for the projection plane at unit distance. */
  const projectionScale = CAMERA_HEIGHT * height;

  const dirX = Math.cos(player.angle);
  const dirY = Math.sin(player.angle);
  const planeX = -dirY * CAMERA_PLANE;
  const planeY = dirX * CAMERA_PLANE;
  const zBuffer = new Float64Array(width);

  for (let x = 0; x < width; x += 1) {
    const cameraX = (2 * (x + 0.5)) / width - 1;
    const rayDirX = dirX + planeX * cameraX;
    const rayDirY = dirY + planeY * cameraX;

    let mapX = Math.floor(player.x);
    let mapY = Math.floor(player.y);
    const deltaDistX = rayDirX === 0 ? Infinity : Math.abs(1 / rayDirX);
    const deltaDistY = rayDirY === 0 ? Infinity : Math.abs(1 / rayDirY);

    let stepX: number;
    let stepY: number;
    let sideDistX: number;
    let sideDistY: number;

    if (rayDirX < 0) {
      stepX = -1;
      sideDistX = (player.x - mapX) * deltaDistX;
    } else {
      stepX = 1;
      sideDistX = (mapX + 1 - player.x) * deltaDistX;
    }
    if (rayDirY < 0) {
      stepY = -1;
      sideDistY = (player.y - mapY) * deltaDistY;
    } else {
      stepY = 1;
      sideDistY = (mapY + 1 - player.y) * deltaDistY;
    }

    let side = 0;
    let hit = false;
    while (!hit) {
      if (sideDistX < sideDistY) {
        sideDistX += deltaDistX;
        mapX += stepX;
        side = 0;
      } else {
        sideDistY += deltaDistY;
        mapY += stepY;
        side = 1;
      }
      hit = isSolid(level, mapX, mapY);
    }

    const perpDist = Math.max(
      side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY,
      1e-6,
    );
    zBuffer[x] = perpDist;
    const wallHeight = height / perpDist;
    const exactTop = halfHeight - wallHeight / 2;
    const wallTop = clamp(Math.floor(exactTop), 0, height);
    const wallBottom = clamp(
      Math.floor(halfHeight + wallHeight / 2),
      0,
      height,
    );

    const columnTexture =
      level.rows[mapY]?.[mapX] === "E" ? exitTexture : wallTexture;
    let wallX =
      side === 0 ? player.y + perpDist * rayDirY : player.x + perpDist * rayDirX;
    wallX -= Math.floor(wallX);
    let textureX = clamp(
      Math.floor(wallX * columnTexture.width),
      0,
      columnTexture.width - 1,
    );
    if (side === 0 && rayDirX > 0) {
      textureX = columnTexture.width - 1 - textureX;
    }
    if (side === 1 && rayDirY < 0) {
      textureX = columnTexture.width - 1 - textureX;
    }

    const wallShade =
      distanceShade(perpDist) * (side === 1 ? SIDE_SHADE : 1);

    // Ceiling above the wall, cast onto the plane y = 1.
    for (let y = 0; y < wallTop; y += 1) {
      const denominator = halfHeight - (y + 0.5);
      const index = (y * width + x) * 4;
      if (denominator <= 0) {
        pixels[index] = 0;
        pixels[index + 1] = 0;
        pixels[index + 2] = 0;
        pixels[index + 3] = 255;
        continue;
      }
      const rowDistance = projectionScale / denominator;
      const worldX = player.x + rowDistance * rayDirX;
      const worldY = player.y + rowDistance * rayDirY;
      writeSampledTexture(
        pixels,
        index,
        ceilingTexture,
        worldX,
        worldY,
        distanceShade(rowDistance),
      );
    }

    // Textured wall column.
    for (let y = wallTop; y < wallBottom; y += 1) {
      const textureY = clamp(
        Math.floor(((y + 0.5 - exactTop) / wallHeight) * columnTexture.height),
        0,
        columnTexture.height - 1,
      );
      const textureIndex = (textureY * columnTexture.width + textureX) * 4;
      const index = (y * width + x) * 4;
      pixels[index] = (columnTexture.pixels[textureIndex] ?? 0) * wallShade;
      pixels[index + 1] =
        (columnTexture.pixels[textureIndex + 1] ?? 0) * wallShade;
      pixels[index + 2] =
        (columnTexture.pixels[textureIndex + 2] ?? 0) * wallShade;
      pixels[index + 3] = 255;
    }

    // Floor below the wall, cast onto the plane y = 0.
    for (let y = wallBottom; y < height; y += 1) {
      const denominator = y + 0.5 - halfHeight;
      const index = (y * width + x) * 4;
      if (denominator <= 0) {
        pixels[index] = 0;
        pixels[index + 1] = 0;
        pixels[index + 2] = 0;
        pixels[index + 3] = 255;
        continue;
      }
      const rowDistance = projectionScale / denominator;
      const worldX = player.x + rowDistance * rayDirX;
      const worldY = player.y + rowDistance * rayDirY;
      writeSampledTexture(
        pixels,
        index,
        floorTexture,
        worldX,
        worldY,
        distanceShade(rowDistance),
      );
    }
  }

  drawBillboards(
    pixels,
    width,
    height,
    snapshot,
    assets,
    dirX,
    dirY,
    planeX,
    planeY,
    zBuffer,
  );
  drawWeaponOverlay(pixels, width, height, snapshot, assets);

  return { width, height, pixels };
}
