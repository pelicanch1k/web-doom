import { describe, expect, test } from "vitest";

import type { FrameAssets, Texture } from "../../src/frame/assets";
import { renderFrame, type Frame } from "../../src/frame/renderer";
import { createSession, type InputFrame, type Session, type Snapshot } from "../../src/session/session";

function solid(color: readonly [number, number, number], alpha = 255): Texture {
  return {
    width: 1,
    height: 1,
    pixels: new Uint8ClampedArray([...color, alpha]),
  };
}

const WALL = solid([200, 0, 0]);
const FLOOR = solid([10, 20, 30]);
const CEILING = solid([40, 50, 60]);

function enemySpriteSet(overrides: Record<string, Texture> = {}): Record<string, Texture> {
  return {
    "soldier-idle-0": solid([255, 0, 255]),
    "soldier-chase-0": solid([0, 200, 0]),
    "soldier-chase-1": solid([255, 128, 0]),
    "soldier-attack-0": solid([0, 255, 255]),
    "soldier-pain-0": solid([255, 255, 255]),
    "soldier-death-0": solid([255, 0, 128]),
    "soldier-death-1": solid([200, 0, 255]),
    "soldier-death-2": solid([120, 0, 255]),
    "soldier-death-3": solid([80, 80, 255]),
    ...overrides,
  };
}

function weaponSpriteSet(overrides: Record<string, Texture> = {}): Record<string, Texture> {
  return {
    "pistol-idle": solid([0, 255, 0]),
    "pistol-fire-0": solid([255, 255, 0]),
    "pistol-fire-1": solid([0, 255, 255]),
    "fist-idle": solid([0, 0, 255]),
    "fist-fire-0": solid([255, 120, 0]),
    "fist-fire-1": solid([255, 255, 255]),
    "shotgun-idle": solid([120, 255, 120]),
    "shotgun-fire-0": solid([255, 100, 100]),
    "shotgun-fire-1": solid([100, 100, 255]),
    ...overrides,
  };
}

function impSpriteSet(overrides: Record<string, Texture> = {}): Record<string, Texture> {
  return {
    "imp-idle-0": solid([255, 0, 255]),
    "imp-chase-0": solid([0, 200, 0]),
    "imp-chase-1": solid([255, 128, 0]),
    "imp-attack-0": solid([0, 255, 255]),
    "imp-pain-0": solid([255, 255, 255]),
    "imp-death-0": solid([255, 0, 128]),
    "imp-death-1": solid([200, 0, 255]),
    "imp-death-2": solid([120, 0, 255]),
    "imp-death-3": solid([80, 80, 255]),
    ...overrides,
  };
}

function demonSpriteSet(overrides: Record<string, Texture> = {}): Record<string, Texture> {
  return {
    "demon-idle-0": solid([255, 0, 255]),
    "demon-chase-0": solid([0, 200, 0]),
    "demon-chase-1": solid([255, 128, 0]),
    "demon-attack-0": solid([0, 255, 255]),
    "demon-pain-0": solid([255, 255, 255]),
    "demon-death-0": solid([255, 0, 128]),
    "demon-death-1": solid([200, 0, 255]),
    "demon-death-2": solid([120, 0, 255]),
    "demon-death-3": solid([80, 80, 255]),
    ...overrides,
  };
}

function fireballSpriteSet(): Record<string, Texture> {
  return {
    "fireball-0": solid([0, 255, 255]),
  };
}

function spriteSet(overrides: Record<string, Texture> = {}): Record<string, Texture> {
  return {
    ...enemySpriteSet(),
    ...weaponSpriteSet(),
    ...overrides,
  };
}

function assetsWith(sprites: Record<string, Texture>): FrameAssets {
  return {
    textures: { wall: WALL, floor: FLOOR, ceiling: CEILING },
    wallTextureId: "wall",
    floorTextureId: "floor",
    ceilingTextureId: "ceiling",
    sprites,
  };
}

const ASSETS = assetsWith(spriteSet());
/** Enemy billboards only: no Weapon sprites, so the overlay does not cover them. */
const ENEMY_ASSETS = assetsWith(enemySpriteSet());

const NEAR_SOLDIER = [
  "E########",
  "#.......#",
  "#.P..S..#",
  "#.......#",
  "#########",
].join("\n");

const FAR_SOLDIER = [
  "E##########",
  "#.........#",
  "#.P....S..#",
  "#.........#",
  "###########",
].join("\n");

const OPEN_SOLDIER = [
  "E#########",
  "#...P....#",
  "#........#",
  "#........#",
  "#...S....#",
  "##########",
].join("\n");

const WALLED_SOLDIER = [
  "E#########",
  "#...P....#",
  "#...##...#",
  "#...##...#",
  "#...S....#",
  "##########",
].join("\n");

const PARTIAL_WALL = [
  "E##########",
  "#.........#",
  "#.P.#.....#",
  "#....S....#",
  "###########",
].join("\n");

const BEHIND_PLAYER = [
  "E########",
  "#.......#",
  "#.S.P...#",
  "#.......#",
  "#########",
].join("\n");

const OPEN_DUEL = [
  "E#########",
  "#........#",
  "#.P...S..#",
  "#........#",
  "##########",
].join("\n");

const CLOSE_DUEL = ["E########", "#.P.S...#", "#########"].join("\n");

const ROOM = ["E####", "#...#", "#.P.#", "#...#", "#####"].join("\n");

const FIXED_SEED = 0x5eed;
const VIEWPORT = { width: 64, height: 40 };

function input(overrides: Partial<InputFrame> = {}): InputFrame {
  return { forward: 0, strafe: 0, run: false, turn: 0, ...overrides };
}

function sessionOf(levelText: string, startAngle = 0): Session {
  return createSession(levelText, { seed: FIXED_SEED, startAngle });
}

function ticks(session: Session, count: number, frame: InputFrame = input()): void {
  for (let i = 0; i < count; i += 1) {
    session.tick(frame);
  }
}

function pixels(frame: Frame): readonly [number, number, number, number][] {
  const result: [number, number, number, number][] = [];
  for (let i = 0; i < frame.pixels.length; i += 4) {
    result.push([
      frame.pixels[i] ?? -1,
      frame.pixels[i + 1] ?? -1,
      frame.pixels[i + 2] ?? -1,
      frame.pixels[i + 3] ?? -1,
    ]);
  }
  return result;
}

function pixelAt(frame: Frame, x: number, y: number): readonly [number, number, number, number] {
  const index = (y * frame.width + x) * 4;
  return [
    frame.pixels[index] ?? -1,
    frame.pixels[index + 1] ?? -1,
    frame.pixels[index + 2] ?? -1,
    frame.pixels[index + 3] ?? -1,
  ];
}

/** Sample only above the horizon so the bottom-center Weapon overlay is excluded. */
function pixelsAboveHorizon(frame: Frame): readonly [number, number, number][] {
  const result: [number, number, number][] = [];
  for (let y = 0; y < frame.height / 2; y += 1) {
    for (let x = 0; x < frame.width; x += 1) {
      const [r, g, b] = pixelAt(frame, x, y);
      result.push([r, g, b]);
    }
  }
  return result;
}

type Color = readonly [number, number, number, ...number[]];

const isMagenta = ([r, g, b]: Color): boolean => r > 100 && b > 100 && g < 40;
const isCyan = ([r, g, b]: Color): boolean => g > 80 && b > 80 && r < 40;
const isOrange = ([r, g, b]: Color): boolean =>
  r > 120 && g > 45 && b < 40 && r > g * 1.3;
const isPink = ([r, g, b]: Color): boolean =>
  r > 120 && g < 30 && b > 20 && b < r * 0.7;
const isCorpseBlue = ([r, g, b]: Color): boolean =>
  b > 100 && r > 25 && g > 25 && b > r * 1.8 && b > g * 1.8;

describe("renderFrame Soldier billboards", () => {
  test("projects a Soldier billboard at the center of the view with distance-scaled size", () => {
    const nearFrame = renderFrame(
      sessionOf(NEAR_SOLDIER).snapshot(),
      ENEMY_ASSETS,
      VIEWPORT,
    );
    const farFrame = renderFrame(
      sessionOf(FAR_SOLDIER).snapshot(),
      ENEMY_ASSETS,
      VIEWPORT,
    );

    // Depth 3 -> 40/3 = 13.33 -> 14x14 pixels; depth 5 -> 8x8 pixels.
    const nearCount = pixels(nearFrame).filter(([r, g, b]) => isMagenta([r, g, b])).length;
    const farCount = pixels(farFrame).filter(([r, g, b]) => isMagenta([r, g, b])).length;

    expect(nearCount).toBe(196);
    expect(farCount).toBe(64);
    expect(isMagenta(pixelAt(nearFrame, 32, 20))).toBe(true);
    expect(isMagenta(pixelAt(nearFrame, 20, 20))).toBe(false);
    expect(isMagenta(pixelAt(nearFrame, 32, 8))).toBe(false);
  });

  test("shifts the billboard across the view when the Player turns", () => {
    const centered = renderFrame(
      sessionOf(NEAR_SOLDIER).snapshot(),
      ENEMY_ASSETS,
      VIEWPORT,
    );
    const turned = renderFrame(
      sessionOf(NEAR_SOLDIER, 0.2).snapshot(),
      ENEMY_ASSETS,
      VIEWPORT,
    );

    const centroidX = (frame: Frame): number => {
      let total = 0;
      let count = 0;
      for (let y = 0; y < frame.height; y += 1) {
        for (let x = 0; x < frame.width; x += 1) {
          const [r, g, b] = pixelAt(frame, x, y);
          if (isMagenta([r, g, b])) {
            total += x + 0.5;
            count += 1;
          }
        }
      }
      return count === 0 ? -1 : total / count;
    };

    expect(centroidX(centered)).toBeCloseTo(32, 6);
    expect(centroidX(turned)).toBeLessThan(28);
    expect(centroidX(turned)).toBeGreaterThan(15);
  });

  test("does not draw a Soldier behind the camera", () => {
    const frame = renderFrame(
      sessionOf(BEHIND_PLAYER).snapshot(),
      ENEMY_ASSETS,
      VIEWPORT,
    );

    expect(pixels(frame).some(([r, g, b]) => isMagenta([r, g, b]))).toBe(false);
  });

  test("hides a Soldier fully occluded by a wall in front of it", () => {
    const openFrame = renderFrame(
      sessionOf(OPEN_SOLDIER, Math.PI / 2).snapshot(),
      ENEMY_ASSETS,
      VIEWPORT,
    );
    const walledFrame = renderFrame(
      sessionOf(WALLED_SOLDIER, Math.PI / 2).snapshot(),
      ENEMY_ASSETS,
      VIEWPORT,
    );

    expect(
      pixels(openFrame).filter(([r, g, b]) => isMagenta([r, g, b])).length,
    ).toBe(196);
    expect(
      pixels(walledFrame).filter(([r, g, b]) => isMagenta([r, g, b])).length,
    ).toBe(0);
  });

  test("occludes with the per-column z-buffer, showing only the part of a Soldier past a wall edge", () => {
    const frame = renderFrame(
      sessionOf(PARTIAL_WALL).snapshot(),
      ENEMY_ASSETS,
      VIEWPORT,
    );

    // Enemy center projects to x ~ 48.2; the wall covers columns up to ~48.
    const hiddenPixel = pixelAt(frame, 44, 17);
    const visiblePixel = pixelAt(frame, 52, 17);
    expect(isMagenta(hiddenPixel)).toBe(false);
    expect(hiddenPixel[0]).toBeGreaterThan(hiddenPixel[1]);
    expect(isMagenta(visiblePixel)).toBe(true);
  });

  test("selects the Soldier frame from its state and elapsed time", () => {
    const idleSession = sessionOf(OPEN_DUEL);
    const idleFrame = renderFrame(idleSession.snapshot(), ENEMY_ASSETS, VIEWPORT);
    expect(pixelsAboveHorizon(idleFrame).some(isMagenta)).toBe(true);
    expect(pixelsAboveHorizon(idleFrame).some(isCyan)).toBe(false);

    const attackSession = sessionOf(OPEN_DUEL);
    attackSession.tick(input());
    expect(attackSession.snapshot().enemies[0]?.state).toBe("attack");
    const attackFrame = renderFrame(attackSession.snapshot(), ENEMY_ASSETS, VIEWPORT);
    expect(pixelsAboveHorizon(attackFrame).some(isCyan)).toBe(true);

    // After firing, the Soldier chases; at t = 22/60 chase frame 1 is shown.
    ticks(attackSession, 21);
    expect(attackSession.snapshot().enemies[0]?.state).toBe("chase");
    const chaseFrame = renderFrame(attackSession.snapshot(), ENEMY_ASSETS, VIEWPORT);
    expect(pixelsAboveHorizon(chaseFrame).some(isOrange)).toBe(true);
    expect(pixelsAboveHorizon(chaseFrame).some(isMagenta)).toBe(false);
  });

  test("draws death animation frames and settles on the corpse frame", () => {
    const session = sessionOf(CLOSE_DUEL);
    session.tick(input({ fire: true }));
    ticks(session, 24);
    session.tick(input({ fire: true }));
    ticks(session, 24);
    session.tick(input({ fire: true }));
    expect(session.snapshot().enemies[0]?.state).toBe("dead");

    const dyingFrame = renderFrame(session.snapshot(), ENEMY_ASSETS, VIEWPORT);
    expect(pixelsAboveHorizon(dyingFrame).some(isPink)).toBe(true);

    // 35 ticks after the kill brings deathProgress to 1 (corpse frame 3).
    ticks(session, 35, input({ fire: false }));
    expect(session.snapshot().enemies[0]?.deathProgress).toBe(1);
    const corpseFrame = renderFrame(session.snapshot(), ENEMY_ASSETS, VIEWPORT);
    expect(pixelsAboveHorizon(corpseFrame).some(isCorpseBlue)).toBe(true);
    expect(pixelsAboveHorizon(corpseFrame).some(isPink)).toBe(false);
  });
});

const NEAR_IMP = [
  "E########",
  "#.......#",
  "#.P..I..#",
  "#.......#",
  "#########",
].join("\n");

const FAR_IMP = [
  "E##########",
  "#.........#",
  "#.P....I..#",
  "#.........#",
  "###########",
].join("\n");

const NEAR_DEMON = [
  "E########",
  "#.......#",
  "#.P..D..#",
  "#.......#",
  "#########",
].join("\n");

const FAR_DEMON = [
  "E##########",
  "#.........#",
  "#.P....D..#",
  "#.........#",
  "###########",
].join("\n");

const OPEN_IMP = [
  "E#########",
  "#...P....#",
  "#........#",
  "#........#",
  "#...I....#",
  "##########",
].join("\n");

const WALLED_IMP = [
  "E#########",
  "#...P....#",
  "#...##...#",
  "#...##...#",
  "#...I....#",
  "##########",
].join("\n");

const OPEN_DEMON = OPEN_IMP.replace("I", "D");
const WALLED_DEMON = WALLED_IMP.replace("I", "D");

const IMP_DUEL = [
  "E#########",
  "#........#",
  "#.P...I..#",
  "#........#",
  "##########",
].join("\n");

const CLOSE_DEMON = ["E########", "#.PD....#", "#########"].join("\n");

const FIREBALL_ROOM = [
  "E########",
  "#.......#",
  "#.P.....#",
  "#.......#",
  "#########",
].join("\n");

const WALLED_FIREBALL_ROOM = [
  "E#########",
  "#P..#....#",
  "#...#....#",
  "##########",
].join("\n");

function withFireballs(
  snapshot: Snapshot,
  positions: readonly (readonly [number, number])[],
): Snapshot {
  return {
    ...snapshot,
    fireballs: positions.map(([x, y], index) => ({
      id: `fireball-${index + 1}`,
      x,
      y,
    })),
  };
}

function countMatching(
  frame: Frame,
  predicate: ([r, g, b]: Color) => boolean,
): number {
  return pixels(frame).filter(([r, g, b]) => predicate([r, g, b])).length;
}

describe("renderFrame Imp, Demon, and fireball billboards", () => {
  test("projects an Imp at the center of the view with distance-scaled size", () => {
    const assets = assetsWith(impSpriteSet());
    const nearFrame = renderFrame(sessionOf(NEAR_IMP).snapshot(), assets, VIEWPORT);
    const farFrame = renderFrame(sessionOf(FAR_IMP).snapshot(), assets, VIEWPORT);

    expect(countMatching(nearFrame, isMagenta)).toBe(196);
    expect(countMatching(farFrame, isMagenta)).toBe(64);
    expect(isMagenta(pixelAt(nearFrame, 32, 20))).toBe(true);
    expect(isMagenta(pixelAt(farFrame, 32, 20))).toBe(true);
    expect(isMagenta(pixelAt(nearFrame, 20, 20))).toBe(false);
  });

  test("shifts the Imp billboard across the view when the Player turns", () => {
    const assets = assetsWith(impSpriteSet());
    const centroidX = (frame: Frame): number => {
      let total = 0;
      let count = 0;
      for (let y = 0; y < frame.height; y += 1) {
        for (let x = 0; x < frame.width; x += 1) {
          const [r, g, b] = pixelAt(frame, x, y);
          if (isMagenta([r, g, b])) {
            total += x + 0.5;
            count += 1;
          }
        }
      }
      return count === 0 ? -1 : total / count;
    };

    expect(centroidX(renderFrame(sessionOf(NEAR_IMP).snapshot(), assets, VIEWPORT))).toBeCloseTo(
      32,
      6,
    );
    const turned = renderFrame(sessionOf(NEAR_IMP, 0.2).snapshot(), assets, VIEWPORT);
    expect(centroidX(turned)).toBeLessThan(28);
    expect(centroidX(turned)).toBeGreaterThan(15);
  });

  test("hides an Imp fully occluded by a wall in front of it", () => {
    const assets = assetsWith(impSpriteSet());
    const openFrame = renderFrame(
      sessionOf(OPEN_IMP, Math.PI / 2).snapshot(),
      assets,
      VIEWPORT,
    );
    const walledFrame = renderFrame(
      sessionOf(WALLED_IMP, Math.PI / 2).snapshot(),
      assets,
      VIEWPORT,
    );

    expect(countMatching(openFrame, isMagenta)).toBe(196);
    expect(countMatching(walledFrame, isMagenta)).toBe(0);
  });

  test("selects Imp idle, attack, and chase frames from its state", () => {
    const assets = assetsWith(impSpriteSet());
    const session = sessionOf(IMP_DUEL);
    const idleFrame = renderFrame(session.snapshot(), assets, VIEWPORT);
    expect(pixelsAboveHorizon(idleFrame).some(isMagenta)).toBe(true);
    expect(pixelsAboveHorizon(idleFrame).some(isCyan)).toBe(false);

    session.tick(input());
    expect(session.snapshot().enemies[0]?.state).toBe("attack");
    const attackFrame = renderFrame(session.snapshot(), assets, VIEWPORT);
    expect(pixelsAboveHorizon(attackFrame).some(isCyan)).toBe(true);

    // The 0.4s windup ends on the tick after the attack starts and launches a
    // fireball; by then chase frame 1 is shown.
    ticks(session, 24);
    expect(session.snapshot().enemies[0]?.state).toBe("chase");
    expect(session.snapshot().fireballs).toHaveLength(1);
    const chaseFrame = renderFrame(session.snapshot(), assets, VIEWPORT);
    expect(pixelsAboveHorizon(chaseFrame).some(isOrange)).toBe(true);
    expect(pixelsAboveHorizon(chaseFrame).some(isMagenta)).toBe(false);
  });

  test("projects a Demon at the center of the view with distance-scaled size", () => {
    const assets = assetsWith(demonSpriteSet());
    const nearFrame = renderFrame(sessionOf(NEAR_DEMON).snapshot(), assets, VIEWPORT);
    const farFrame = renderFrame(sessionOf(FAR_DEMON).snapshot(), assets, VIEWPORT);

    expect(countMatching(nearFrame, isMagenta)).toBe(196);
    expect(countMatching(farFrame, isMagenta)).toBe(64);
    expect(isMagenta(pixelAt(nearFrame, 32, 20))).toBe(true);
    expect(isMagenta(pixelAt(farFrame, 32, 20))).toBe(true);
    expect(isMagenta(pixelAt(nearFrame, 20, 20))).toBe(false);
  });

  test("hides a Demon fully occluded by a wall in front of it", () => {
    const assets = assetsWith(demonSpriteSet());
    const openFrame = renderFrame(
      sessionOf(OPEN_DEMON, Math.PI / 2).snapshot(),
      assets,
      VIEWPORT,
    );
    const walledFrame = renderFrame(
      sessionOf(WALLED_DEMON, Math.PI / 2).snapshot(),
      assets,
      VIEWPORT,
    );

    expect(countMatching(openFrame, isMagenta)).toBe(196);
    expect(countMatching(walledFrame, isMagenta)).toBe(0);
  });

  test("selects Demon idle, attack, and chase frames from its state", () => {
    const assets = assetsWith(demonSpriteSet());
    const session = sessionOf(CLOSE_DEMON);
    const idleFrame = renderFrame(session.snapshot(), assets, VIEWPORT);
    expect(pixelsAboveHorizon(idleFrame).some(isMagenta)).toBe(true);
    expect(pixelsAboveHorizon(idleFrame).some(isCyan)).toBe(false);

    session.tick(input());
    expect(session.snapshot().enemies[0]?.state).toBe("attack");
    const attackFrame = renderFrame(session.snapshot(), assets, VIEWPORT);
    expect(pixelsAboveHorizon(attackFrame).some(isCyan)).toBe(true);

    // The 0.25s windup ends on tick 16; at t = 16/60 chase frame 1 is shown.
    ticks(session, 15);
    expect(session.snapshot().enemies[0]?.state).toBe("chase");
    const chaseFrame = renderFrame(session.snapshot(), assets, VIEWPORT);
    expect(pixelsAboveHorizon(chaseFrame).some(isOrange)).toBe(true);
    expect(pixelsAboveHorizon(chaseFrame).some(isMagenta)).toBe(false);
  });

  test("renders a fireball launched by an Imp at the center of the view", () => {
    const session = sessionOf(IMP_DUEL);
    session.tick(input());
    for (
      let i = 0;
      i < 120 && session.snapshot().fireballs.length === 0;
      i += 1
    ) {
      session.tick(input());
    }
    const snapshot = session.snapshot();
    expect(snapshot.fireballs).toHaveLength(1);

    const frame = renderFrame(
      snapshot,
      assetsWith(fireballSpriteSet()),
      VIEWPORT,
    );

    expect(isCyan(pixelAt(frame, 32, 20))).toBe(true);
    expect(isCyan(pixelAt(frame, 32, 16))).toBe(true);
    expect(isCyan(pixelAt(frame, 20, 20))).toBe(false);
  });

  test("scales a fireball with distance and hides it behind walls via the z-buffer", () => {
    const assets = assetsWith(fireballSpriteSet());
    const base = sessionOf(FIREBALL_ROOM).snapshot();
    const nearFrame = renderFrame(
      withFireballs(base, [[5.5, 2.5]]),
      assets,
      VIEWPORT,
    );
    const farFrame = renderFrame(
      withFireballs(base, [[7.5, 2.5]]),
      assets,
      VIEWPORT,
    );

    // Depth 3 -> 14x14 pixels; depth 5 -> 8x8 pixels.
    expect(countMatching(nearFrame, isCyan)).toBe(196);
    expect(countMatching(farFrame, isCyan)).toBe(64);
    expect(isCyan(pixelAt(nearFrame, 32, 20))).toBe(true);
    expect(isCyan(pixelAt(farFrame, 32, 20))).toBe(true);

    const walled = sessionOf(WALLED_FIREBALL_ROOM).snapshot();
    const hiddenFrame = renderFrame(
      withFireballs(walled, [[5.5, 1.5]]),
      assets,
      VIEWPORT,
    );
    expect(countMatching(hiddenFrame, isCyan)).toBe(0);
  });

  test("does not draw a fireball behind the camera", () => {
    const base = sessionOf(FIREBALL_ROOM).snapshot();
    const frame = renderFrame(
      withFireballs(base, [[1.5, 2.5]]),
      assetsWith(fireballSpriteSet()),
      VIEWPORT,
    );

    expect(countMatching(frame, isCyan)).toBe(0);
  });
});

const PICKUP_ROOM = ["E#######", "#P..b..#", "#......#", "########"].join("\n");

const WALLED_PICKUP = [
  "E#########",
  "#P..#..b.#",
  "#...#....#",
  "##########",
].join("\n");

const SHOTGUN_ROOM = [
  "E#######",
  "#.g....#",
  "#......#",
  "#.P....#",
  "########",
].join("\n");

const isPickupMarker = ([r, g, b]: Color): boolean => g > 120 && r < 20 && b < 20;

function shotgunSession(): Session {
  const session = createSession(SHOTGUN_ROOM, {
    seed: FIXED_SEED,
    startAngle: -Math.PI / 2,
  });
  for (
    let i = 0;
    i < 80 && session.snapshot().player.weapon !== "shotgun";
    i += 1
  ) {
    session.tick(input({ forward: 1 }));
  }
  return session;
}

describe("renderFrame Pickup billboards", () => {
  test("projects a Pickup as a billboard at the center of the view", () => {
    const assets = assetsWith({
      ...enemySpriteSet(),
      "pickup-bullets": solid([10, 250, 10]),
    });

    const frame = renderFrame(sessionOf(PICKUP_ROOM).snapshot(), assets, VIEWPORT);

    // Depth 3 -> 40/3 = 13.33 -> 14x14 pixels centred at (32, 20).
    expect(isPickupMarker(pixelAt(frame, 32, 16))).toBe(true);
    expect(isPickupMarker(pixelAt(frame, 32, 24))).toBe(true);
    expect(isPickupMarker(pixelAt(frame, 20, 16))).toBe(false);
  });

  test("hides a Pickup fully occluded by a wall via the z-buffer", () => {
    const assets = assetsWith({
      ...enemySpriteSet(),
      "pickup-bullets": solid([10, 250, 10]),
    });

    const frame = renderFrame(sessionOf(WALLED_PICKUP).snapshot(), assets, VIEWPORT);

    expect(pixels(frame).some(isPickupMarker)).toBe(false);
  });

  test("skips Pickups with no generated sprite", () => {
    const frame = renderFrame(
      sessionOf(PICKUP_ROOM).snapshot(),
      ENEMY_ASSETS,
      VIEWPORT,
    );

    expect(pixels(frame).some(isPickupMarker)).toBe(false);
  });
});

describe("renderFrame first-person Weapon overlay", () => {
  test("draws the Shotgun overlay and its fire frames", () => {
    const session = shotgunSession();
    expect(session.snapshot().player.weapon).toBe("shotgun");

    const idleFrame = renderFrame(session.snapshot(), ASSETS, VIEWPORT);
    expect(pixelAt(idleFrame, 32, 39)).toEqual([120, 255, 120, 255]);

    session.tick(input({ fire: true }));
    const fireFrame = renderFrame(session.snapshot(), ASSETS, VIEWPORT);
    expect(pixelAt(fireFrame, 32, 39)).toEqual([255, 100, 100, 255]);

    // Past the halfway point of the fire animation the second frame plays.
    ticks(session, 8);
    const secondFireFrame = renderFrame(session.snapshot(), ASSETS, VIEWPORT);
    expect(pixelAt(secondFireFrame, 32, 39)).toEqual([100, 100, 255, 255]);
  });

  test("draws the current Weapon at the bottom center over the world", () => {
    const frame = renderFrame(sessionOf(ROOM).snapshot(), ASSETS, VIEWPORT);

    // Overlay occupies rows 20..39 and columns 22..41 at 64x40.
    expect(pixelAt(frame, 32, 39)).toEqual([0, 255, 0, 255]);
    expect(pixelAt(frame, 22, 20)).toEqual([0, 255, 0, 255]);
    expect(pixelAt(frame, 41, 39)).toEqual([0, 255, 0, 255]);
    expect(pixelAt(frame, 21, 20)).not.toEqual([0, 255, 0, 255]);
    expect(pixelAt(frame, 32, 19)).not.toEqual([0, 255, 0, 255]);
  });

  test("plays fire and muzzle-flash frames while firing, then returns to idle", () => {
    const session = sessionOf(ROOM);
    session.tick(input({ fire: true }));

    const fireFrame0 = renderFrame(session.snapshot(), ASSETS, VIEWPORT);
    expect(pixelAt(fireFrame0, 32, 39)).toEqual([255, 255, 0, 255]);

    ticks(session, 6);
    const fireFrame1 = renderFrame(session.snapshot(), ASSETS, VIEWPORT);
    expect(pixelAt(fireFrame1, 32, 39)).toEqual([0, 255, 255, 255]);

    ticks(session, 6);
    expect(session.snapshot().player.firing).toBeNull();
    const idleFrame = renderFrame(session.snapshot(), ASSETS, VIEWPORT);
    expect(pixelAt(idleFrame, 32, 39)).toEqual([0, 255, 0, 255]);
  });

  test("draws the Fist overlay and its fire frames when the Fist is selected", () => {
    const session = sessionOf(ROOM);
    session.tick(input({ selectWeapon: "fist" }));

    const idleFrame = renderFrame(session.snapshot(), ASSETS, VIEWPORT);
    expect(pixelAt(idleFrame, 32, 39)).toEqual([0, 0, 255, 255]);

    session.tick(input({ fire: true }));
    const fireFrame = renderFrame(session.snapshot(), ASSETS, VIEWPORT);
    expect(pixelAt(fireFrame, 32, 39)).toEqual([255, 120, 0, 255]);
  });

  test("respects transparent overlay pixels so the world shows through", () => {
    const cutout: Texture = {
      width: 2,
      height: 2,
      pixels: new Uint8ClampedArray([
        0, 0, 0, 0,
        0, 255, 0, 255,
        0, 255, 0, 255,
        0, 255, 0, 255,
      ]),
    };
    const frame = renderFrame(
      sessionOf(ROOM).snapshot(),
      assetsWith(spriteSet({ "pistol-idle": cutout })),
      VIEWPORT,
    );

    // Top-left quadrant of the overlay samples the transparent pixel.
    expect(pixelAt(frame, 25, 22)).not.toEqual([0, 255, 0, 255]);
    expect(pixelAt(frame, 35, 22)).toEqual([0, 255, 0, 255]);
    expect(pixelAt(frame, 25, 35)).toEqual([0, 255, 0, 255]);
  });

  test("is pure and deterministic with billboards and a firing Weapon", () => {
    const session = sessionOf(OPEN_DUEL);
    session.tick(input({ fire: true }));
    const snapshot = session.snapshot();
    const assets = assetsWith(
      spriteSet({ "pistol-fire-0": { ...solid([255, 255, 0]), width: 2, height: 2, pixels: new Uint8ClampedArray([255, 255, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255, 0, 255]) } }),
    );
    const snapshotsBefore = JSON.stringify(snapshot);
    const spritePixelsBefore = Object.fromEntries(
      Object.entries(assets.sprites ?? {}).map(([id, texture]) => [
        id,
        Array.from(texture.pixels),
      ]),
    );

    const first = renderFrame(snapshot, assets, VIEWPORT);
    const second = renderFrame(snapshot, assets, VIEWPORT);

    expect(Array.from(second.pixels)).toEqual(Array.from(first.pixels));
    expect(JSON.stringify(snapshot)).toBe(snapshotsBefore);
    expect(
      Object.fromEntries(
        Object.entries(assets.sprites ?? {}).map(([id, texture]) => [
          id,
          Array.from(texture.pixels),
        ]),
      ),
    ).toEqual(spritePixelsBefore);
  });
});
