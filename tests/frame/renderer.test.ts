import { describe, expect, test } from "vitest";

import type { FrameAssets, Texture } from "../../src/frame/assets";
import { renderFrame, type Frame } from "../../src/frame/renderer";
import { createSession } from "../../src/session/session";

const SOLID_WALL: Texture = {
  width: 1,
  height: 1,
  pixels: new Uint8ClampedArray([200, 0, 0, 255]),
};

const SOLID_FLOOR: Texture = {
  width: 1,
  height: 1,
  pixels: new Uint8ClampedArray([10, 20, 30, 255]),
};

const SOLID_CEILING: Texture = {
  width: 1,
  height: 1,
  pixels: new Uint8ClampedArray([40, 50, 60, 255]),
};

const TEST_ASSETS: FrameAssets = {
  textures: {
    wall: SOLID_WALL,
    floor: SOLID_FLOOR,
    ceiling: SOLID_CEILING,
  },
  wallTextureId: "wall",
  floorTextureId: "floor",
  ceilingTextureId: "ceiling",
};

const ROOM = ["E####", "#...#", "#.P.#", "#...#", "#####"].join("\n");
const FIXED_SEED = 0x5eed;

function snapshotOf(levelText: string, startAngle = 0) {
  return createSession(levelText, { seed: FIXED_SEED, startAngle }).snapshot();
}

function pixelAt(frame: Frame, x: number, y: number): [number, number, number, number] {
  const index = (y * frame.width + x) * 4;
  return [
    frame.pixels[index] ?? -1,
    frame.pixels[index + 1] ?? -1,
    frame.pixels[index + 2] ?? -1,
    frame.pixels[index + 3] ?? -1,
  ];
}

function checkerTexture(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
): Texture {
  return {
    width: 2,
    height: 2,
    pixels: new Uint8ClampedArray([
      ...a, 255,
      ...b, 255,
      ...b, 255,
      ...a, 255,
    ]),
  };
}

function countColorTransitions(
  frame: Frame,
  y: number,
  classify: (r: number, g: number, b: number) => number,
): number {
  let transitions = 0;
  let previous = -1;
  for (let x = 0; x < frame.width; x += 1) {
    const [r, g, b] = pixelAt(frame, x, y);
    const category = classify(r, g, b);
    if (previous !== -1 && category !== previous) {
      transitions += 1;
    }
    previous = category;
  }
  return transitions;
}

const WIDE_ROOM = ["E######", "#.....#", "#..P..#", "#.....#", "#######"].join("\n");

describe("renderFrame", () => {
  test("produces an opaque RGBA framebuffer at the requested viewport size", () => {
    const snapshot = snapshotOf(ROOM);

    const frame = renderFrame(snapshot, TEST_ASSETS, { width: 64, height: 40 });

    expect(frame.width).toBe(64);
    expect(frame.height).toBe(40);
    expect(frame.pixels).toHaveLength(64 * 40 * 4);
    expect(pixelAt(frame, 0, 0)[3]).toBe(255);
    expect(pixelAt(frame, 63, 39)[3]).toBe(255);
  });

  test("projects the east wall at the perspective height in the center column", () => {
    const snapshot = snapshotOf(ROOM);

    const frame = renderFrame(snapshot, TEST_ASSETS, { width: 64, height: 40 });

    const isWallPixel = (y: number): boolean => {
      const [r, g, b] = pixelAt(frame, 32, y);
      return r > g && r > b;
    };
    let wallRows = 0;
    for (let y = 0; y < frame.height; y += 1) {
      if (isWallPixel(y)) {
        wallRows += 1;
      }
    }

    // Wall at 1.5 tiles -> 40 / 1.5 = 26.67 rows -> 27 pixels in rows 6..32.
    expect(wallRows).toBe(27);
    expect(isWallPixel(5)).toBe(false);
    expect(isWallPixel(6)).toBe(true);
    expect(isWallPixel(32)).toBe(true);
    expect(isWallPixel(33)).toBe(false);
  });

  test("draws a nearer wall taller than a farther wall", () => {
    const nearFrame = renderFrame(snapshotOf(ROOM), TEST_ASSETS, {
      width: 64,
      height: 40,
    });
    const wideRoom = ["E######", "#.....#", "#..P..#", "#.....#", "#######"].join("\n");
    const farFrame = renderFrame(snapshotOf(wideRoom), TEST_ASSETS, {
      width: 64,
      height: 40,
    });

    const countWallRows = (frame: Frame): number => {
      let count = 0;
      for (let y = 0; y < frame.height; y += 1) {
        const [r, g, b] = pixelAt(frame, 32, y);
        if (r > g && r > b) {
          count += 1;
        }
      }
      return count;
    };

    // Near wall at 1.5 tiles -> 40 / 1.5 = 26.67 rows (27 pixels).
    // Far wall at 2.5 tiles -> 40 / 2.5 = 16 rows.
    expect(countWallRows(nearFrame)).toBe(27);
    expect(countWallRows(farFrame)).toBe(16);
  });

  test("samples texture colors across the projected wall", () => {
    const checker: Texture = {
      width: 2,
      height: 2,
      pixels: new Uint8ClampedArray([
        255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 0, 255,
      ]),
    };
    const assets: FrameAssets = {
      ...TEST_ASSETS,
      textures: { ...TEST_ASSETS.textures, wall: checker },
    };
    const frame = renderFrame(snapshotOf(ROOM), assets, {
      width: 64,
      height: 40,
    });

    const wallColors = new Set<string>();
    for (let y = 6; y <= 32; y += 1) {
      wallColors.add(pixelAt(frame, 32, y).slice(0, 3).join(","));
    }

    expect(wallColors.size).toBeGreaterThanOrEqual(2);
  });

  test("darkens walls with distance", () => {
    const nearFrame = renderFrame(snapshotOf(ROOM), TEST_ASSETS, {
      width: 64,
      height: 40,
    });
    const wideRoom = ["E######", "#.....#", "#..P..#", "#.....#", "#######"].join("\n");
    const farFrame = renderFrame(snapshotOf(wideRoom), TEST_ASSETS, {
      width: 64,
      height: 40,
    });

    const nearRed = pixelAt(nearFrame, 32, 20)[0] ?? 0;
    const farRed = pixelAt(farFrame, 32, 20)[0] ?? 0;

    expect(nearRed).toBeGreaterThan(farRed);
    expect(farRed).toBeGreaterThan(0);
  });

  test("renders the wall the Player faces after turning 90 degrees", () => {
    const frame = renderFrame(snapshotOf(ROOM, Math.PI / 2), TEST_ASSETS, {
      width: 64,
      height: 40,
    });

    let firstWallRow = -1;
    let lastWallRow = -1;
    for (let y = 0; y < frame.height; y += 1) {
      const [r, g, b] = pixelAt(frame, 32, y);
      if (r > g && r > b) {
        firstWallRow = firstWallRow === -1 ? y : firstWallRow;
        lastWallRow = y;
      }
    }

    // Facing south, the wall is still 1.5 tiles away -> rows 6..32.
    expect(firstWallRow).toBe(6);
    expect(lastWallRow).toBe(32);
  });

  test("selects the wall texture named by the atlas wallTextureId", () => {
    const red: Texture = {
      width: 1,
      height: 1,
      pixels: new Uint8ClampedArray([220, 0, 0, 255]),
    };
    const green: Texture = {
      width: 1,
      height: 1,
      pixels: new Uint8ClampedArray([0, 220, 0, 255]),
    };
    const assets: FrameAssets = {
      textures: { "wall-red": red, "wall-green": green, floor: SOLID_FLOOR, ceiling: SOLID_CEILING },
      wallTextureId: "wall-green",
      floorTextureId: "floor",
      ceilingTextureId: "ceiling",
    };

    const frame = renderFrame(snapshotOf(ROOM), assets, { width: 64, height: 40 });

    const [r, g, b] = pixelAt(frame, 32, 20);
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
  });

  test("renders the Exit wall Tile with the switch texture and normal walls with the wall texture", () => {
    const red: Texture = {
      width: 1,
      height: 1,
      pixels: new Uint8ClampedArray([220, 0, 0, 255]),
    };
    const green: Texture = {
      width: 1,
      height: 1,
      pixels: new Uint8ClampedArray([0, 220, 0, 255]),
    };
    const assets: FrameAssets = {
      textures: {
        wall: red,
        floor: SOLID_FLOOR,
        ceiling: SOLID_CEILING,
        exit: green,
      },
      wallTextureId: "wall",
      floorTextureId: "floor",
      ceilingTextureId: "ceiling",
      exitTextureId: "exit",
    };
    const normalRoom = ["E####", "#P..#", "#####"].join("\n");
    const exitRoom = ["E####", "#P.E#", "#####"].join("\n");

    const normalFrame = renderFrame(snapshotOf(normalRoom), assets, {
      width: 64,
      height: 40,
    });
    const exitFrame = renderFrame(snapshotOf(exitRoom), assets, {
      width: 64,
      height: 40,
    });

    expect(pixelAt(normalFrame, 32, 20)[0]).toBeGreaterThan(0);
    expect(pixelAt(normalFrame, 32, 20)[1]).toBe(0);
    expect(pixelAt(exitFrame, 32, 20)[0]).toBe(0);
    expect(pixelAt(exitFrame, 32, 20)[1]).toBeGreaterThan(0);
  });

  test("samples wall texture U coordinates across columns", () => {
    const stripes: Texture = {
      width: 4,
      height: 1,
      pixels: new Uint8ClampedArray([
        255, 0, 0, 255,
        0, 255, 0, 255,
        0, 0, 255, 255,
        255, 255, 0, 255,
      ]),
    };
    const assets: FrameAssets = {
      ...TEST_ASSETS,
      textures: { ...TEST_ASSETS.textures, wall: stripes },
    };

    const frame = renderFrame(snapshotOf(ROOM), assets, { width: 64, height: 40 });

    const colors = new Set<string>();
    let transitions = 0;
    let previous = "";
    for (let x = 0; x < frame.width; x += 1) {
      const color = pixelAt(frame, x, 20).slice(0, 3).join(",");
      colors.add(color);
      if (previous !== "" && color !== previous) {
        transitions += 1;
      }
      previous = color;
    }

    // The visible wall face spans y=1.53..3.47, crossing 7 stripe edges at
    // quarter-tile steps, so all 4 stripes appear with 7 column transitions.
    expect(colors.size).toBe(4);
    expect(transitions).toBe(7);
  });

  test("is pure and deterministic: leaves inputs untouched and repeats pixels", () => {
    const snapshot = snapshotOf(WIDE_ROOM);
    const playerBefore = { ...snapshot.player };
    const rowsBefore = [...snapshot.level.rows];
    const checkerAssets: FrameAssets = {
      textures: {
        wall: checkerTexture([220, 60, 50], [50, 90, 220]),
        floor: checkerTexture([50, 90, 220], [60, 210, 90]),
        ceiling: checkerTexture([60, 210, 90], [220, 210, 70]),
      },
      wallTextureId: "wall",
      floorTextureId: "floor",
      ceilingTextureId: "ceiling",
    };
    const texturePixelsBefore = Object.values(checkerAssets.textures).map((texture) =>
      Uint8ClampedArray.from(texture.pixels),
    );

    const first = renderFrame(snapshot, checkerAssets, { width: 64, height: 40 });
    const second = renderFrame(snapshot, checkerAssets, { width: 64, height: 40 });

    expect(Array.from(second.pixels)).toEqual(Array.from(first.pixels));
    expect(snapshot.player).toEqual(playerBefore);
    expect(snapshot.level.rows).toEqual(rowsBefore);
    Object.values(checkerAssets.textures).forEach((texture, index) => {
      expect(Array.from(texture.pixels)).toEqual(Array.from(texturePixelsBefore[index] ?? []));
    });
  });

  test("throws a clear error when a role texture ID is missing from the atlas", () => {
    const assets: FrameAssets = { ...TEST_ASSETS, wallTextureId: "missing-wall" };

    expect(() =>
      renderFrame(snapshotOf(ROOM), assets, { width: 64, height: 40 }),
    ).toThrow(/wall/i);
  });

  test("textures floor and ceiling with perspective-correct world mapping", () => {
    const floorA: readonly [number, number, number] = [220, 60, 50];
    const floorB: readonly [number, number, number] = [50, 90, 220];
    const ceilingA: readonly [number, number, number] = [60, 210, 90];
    const ceilingB: readonly [number, number, number] = [220, 210, 70];
    const assets: FrameAssets = {
      textures: {
        wall: SOLID_WALL,
        floor: checkerTexture(floorA, floorB),
        ceiling: checkerTexture(ceilingA, ceilingB),
      },
      wallTextureId: "wall",
      floorTextureId: "floor",
      ceilingTextureId: "ceiling",
    };

    const frame = renderFrame(snapshotOf(WIDE_ROOM), assets, { width: 64, height: 40 });

    const floorCategory = (r: number, g: number, b: number): number =>
      r > b && r > g ? 0 : b > r && b > g ? 1 : -1;
    const ceilingCategory = (r: number, g: number, b: number): number =>
      g > r && g > b ? 0 : r > 100 && g > 100 && b < g ? 1 : -1;

    // Center column floor rows show both checker colors (textured, not flat).
    const floorCategories = new Set<number>();
    for (let y = 28; y < 40; y += 1) {
      const [r, g, b] = pixelAt(frame, 32, y);
      floorCategories.add(floorCategory(r, g, b));
    }
    expect(floorCategories).toEqual(new Set([0, 1]));

    const ceilingCategories = new Set<number>();
    for (let y = 0; y < 12; y += 1) {
      const [r, g, b] = pixelAt(frame, 32, y);
      ceilingCategories.add(ceilingCategory(r, g, b));
    }
    expect(ceilingCategories).toEqual(new Set([0, 1]));

    // Perspective: a row near the horizon spans more world tiles across the
    // screen than a row near the bottom, so it shows more texture transitions.
    const farFloorTransitions = countColorTransitions(frame, 28, floorCategory);
    const nearFloorTransitions = countColorTransitions(frame, 39, floorCategory);
    const farCeilingTransitions = countColorTransitions(frame, 11, ceilingCategory);
    const nearCeilingTransitions = countColorTransitions(frame, 0, ceilingCategory);

    expect(farFloorTransitions).toBeGreaterThan(nearFloorTransitions);
    expect(nearFloorTransitions).toBeGreaterThanOrEqual(2);
    expect(farCeilingTransitions).toBeGreaterThan(nearCeilingTransitions);
    expect(nearCeilingTransitions).toBeGreaterThanOrEqual(2);
  });
});
