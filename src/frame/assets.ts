import type { EnemyKind, PickupKind, WeaponKind } from "../session/events";

/** Row-major RGBA pixel data, 4 bytes per pixel. */
export interface Texture {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray;
}

/**
 * Pixel inputs for the Frame seam. `textures` holds the solid world surfaces
 * keyed by Texture ID; `sprites` holds the generated billboard and first-person
 * frames keyed by Sprite ID. Both use the same Texture shape so future atlas
 * entries (Exit switch, pickups, projectiles, more Weapons) extend the same
 * generated manifest without changing the renderer signature.
 */
export interface FrameAssets {
  readonly textures: Readonly<Record<string, Texture>>;
  readonly wallTextureId: string;
  readonly floorTextureId: string;
  readonly ceilingTextureId: string;
  /** Optional Exit switch face; falls back to the wall texture when absent. */
  readonly exitTextureId?: string;
  readonly sprites?: Readonly<Record<string, Texture>>;
}

/** Number of generated frames in an Enemy death animation (last is the corpse). */
export const ENEMY_DEATH_FRAME_COUNT = 4;
/** Number of generated frames in a Weapon fire animation. */
export const WEAPON_FIRE_FRAME_COUNT = 2;

/**
 * Sprite ID convention shared by the generated atlas and the renderer:
 * `${kind}-${frame}`, e.g. "soldier-idle-0", "soldier-chase-1",
 * "soldier-death-3".
 */
export function enemySpriteId(kind: EnemyKind, frame: string): string {
  return `${kind}-${frame}`;
}

/**
 * Sprite ID convention for first-person Weapon frames: `${weapon}-idle` or
 * `${weapon}-fire-${index}`.
 */
export function weaponSpriteId(
  weapon: WeaponKind,
  frame: "idle" | number,
): string {
  return frame === "idle" ? `${weapon}-idle` : `${weapon}-fire-${frame}`;
}

/** Sprite ID convention for world Pickups: `pickup-medkit-small`, `pickup-shells`, ... */
export function pickupSpriteId(kind: PickupKind): string {
  return `pickup-${kind}`;
}

/** Sprite ID for a live Imp fireball billboard. */
export function fireballSpriteId(): string {
  return "fireball-0";
}

export function resolveTexture(
  assets: FrameAssets,
  textureId: string,
  role: string,
): Texture {
  const texture = assets.textures[textureId];
  if (texture === undefined) {
    throw new Error(`FrameAssets is missing ${role} texture "${textureId}"`);
  }
  return texture;
}

/**
 * Resolves an optional Sprite ID from the sprite map or texture map. Missing
 * sprites return null so a minimal world-only atlas still renders the level.
 */
export function resolveSprite(
  assets: FrameAssets,
  spriteId: string,
): Texture | null {
  return assets.sprites?.[spriteId] ?? assets.textures[spriteId] ?? null;
}
