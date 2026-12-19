#!/usr/bin/env node
/**
 * Deterministic dev-time generator for the original Web Doom tech-base atlas.
 *
 * Writes RGBA PNG textures to src/assets/textures/, sprite frames to
 * src/assets/sprites/, and the generated metadata module src/assets/atlas.ts.
 * Uses only Node built-ins (zlib + fs) so the project needs no image or PNG
 * dependency. Do not edit the generated files by hand; run
 * `npm run generate:assets`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS_DIR = join(ROOT, "src", "assets");
const TEXTURES_DIR = join(ASSETS_DIR, "textures");
const SPRITES_DIR = join(ASSETS_DIR, "sprites");

/** Shared limited palette for every generated pixel-art asset. */
const PALETTE = {
  void: "#090c12",
  shadow: "#141b26",
  steelDark: "#1f2a3a",
  steelMid: "#2e3c50",
  steelLight: "#43566f",
  steelHi: "#6f88a6",
  redDark: "#7a2028",
  red: "#c4323c",
  redBright: "#ee6a5f",
  caution: "#c7903a",
  // Appended palette entries keep the texture colors above byte-identical.
  white: "#f2f6fb",
  flash: "#ffe08a",
  olive: "#4d6b3f",
  oliveDark: "#2f4529",
  oliveLight: "#6b8a54",
  skin: "#d39a72",
  skinDark: "#9c6648",
  skinLight: "#e8b58c",
  gunmetal: "#1a222d",
};

const RGB = Object.fromEntries(
  Object.entries(PALETTE).map(([name, hex]) => [name, hexToRgb(hex)]),
);

function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function createCanvas(width, height) {
  const pixels = new Uint8Array(width * height * 4);

  function setPixel(x, y, colorName) {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return;
    }
    const [r, g, b] = RGB[colorName];
    const index = (y * width + x) * 4;
    pixels[index] = r;
    pixels[index + 1] = g;
    pixels[index + 2] = b;
    pixels[index + 3] = 255;
  }

  function fill(colorName) {
    rect(0, 0, width, height, colorName);
  }

  function rect(x, y, w, h, colorName) {
    for (let py = y; py < y + h; py += 1) {
      for (let px = x; px < x + w; px += 1) {
        setPixel(px, py, colorName);
      }
    }
  }

  function frame(x, y, w, h, colorName) {
    rect(x, y, w, 1, colorName);
    rect(x, y + h - 1, w, 1, colorName);
    rect(x, y, 1, h, colorName);
    rect(x + w - 1, y, 1, h, colorName);
  }

  return { width, height, pixels, setPixel, rect, frame, fill };
}

function drawRivet(canvas, x, y) {
  canvas.setPixel(x, y, "steelHi");
  canvas.setPixel(x + 1, y, "steelLight");
  canvas.setPixel(x, y + 1, "steelDark");
  canvas.setPixel(x + 1, y + 1, "shadow");
}

function drawPanelFrame(canvas, x, y, size) {
  // Outer seam, beveled highlight on the top/left, shadow on bottom/right.
  canvas.rect(x, y, size, size, "void");
  canvas.rect(x + 1, y + 1, size - 2, size - 2, "steelDark");
  canvas.rect(x + 2, y + 2, size - 4, size - 4, "steelMid");
  canvas.rect(x + 2, y + 2, size - 4, 1, "steelLight");
  canvas.rect(x + 2, y + 2, 1, size - 4, "steelLight");
  canvas.rect(x + 2, y + size - 3, size - 4, 1, "steelDark");
  canvas.rect(x + size - 3, y + 2, 1, size - 4, "steelDark");
}

function drawWallPanel() {
  const canvas = createCanvas(64, 64);
  canvas.fill("steelMid");

  // Tile seam around the outer 2px edge and beveled inner plate.
  canvas.rect(0, 0, 64, 2, "steelDark");
  canvas.rect(0, 0, 2, 64, "steelDark");
  canvas.rect(0, 62, 64, 2, "steelDark");
  canvas.rect(62, 0, 2, 64, "steelDark");
  canvas.rect(2, 2, 60, 2, "steelLight");
  canvas.rect(2, 2, 2, 60, "steelLight");
  canvas.rect(2, 60, 60, 2, "steelDark");
  canvas.rect(60, 2, 2, 60, "steelDark");

  // Upper plate with subtle brushed-metal banding.
  canvas.rect(4, 4, 56, 38, "steelMid");
  for (let y = 10; y < 40; y += 8) {
    canvas.rect(5, y, 54, 1, "steelDark");
    canvas.rect(5, y + 1, 54, 1, "steelLight");
  }

  // Central vertical seam splitting the upper plate into two panels.
  canvas.rect(31, 4, 2, 38, "steelDark");
  canvas.rect(33, 4, 1, 38, "steelLight");

  // Rivets on the upper panels.
  for (const [x, y] of [
    [7, 7],
    [27, 7],
    [35, 7],
    [55, 7],
    [7, 34],
    [27, 34],
    [35, 34],
    [55, 34],
  ]) {
    drawRivet(canvas, x, y);
  }

  // Small emergency status lamp on the upper-right panel.
  canvas.rect(42, 12, 8, 5, "shadow");
  canvas.rect(43, 13, 6, 3, "redDark");
  canvas.rect(44, 14, 4, 1, "red");
  canvas.setPixel(45, 14, "redBright");

  // Horizontal groove between upper plate and lower kick plate.
  canvas.rect(4, 42, 56, 2, "shadow");
  canvas.rect(4, 44, 56, 1, "steelLight");
  canvas.rect(4, 45, 56, 1, "steelDark");

  // Lower kick plate with diagonal emergency-red hazard stripes.
  canvas.rect(4, 46, 56, 14, "steelDark");
  canvas.rect(5, 48, 54, 10, "redDark");
  for (let y = 49; y < 57; y += 1) {
    for (let x = 6; x < 58; x += 1) {
      if ((x + y) % 8 < 4) {
        canvas.setPixel(x, y, "red");
      }
    }
  }
  canvas.rect(5, 48, 54, 1, "redBright");
  canvas.rect(5, 57, 54, 1, "shadow");
  drawRivet(canvas, 7, 51);
  drawRivet(canvas, 55, 51);

  return canvas;
}

function drawFloorPlate() {
  const canvas = createCanvas(64, 64);
  canvas.fill("void");

  // 2x2 grid of beveled metal floor plates with staggered tread bars.
  const plateOrigins = [
    [2, 2],
    [34, 2],
    [2, 34],
    [34, 34],
  ];
  for (const [px, py] of plateOrigins) {
    canvas.rect(px, py, 30, 30, "steelDark");
    canvas.rect(px + 1, py + 1, 28, 28, "steelMid");
    canvas.rect(px + 1, py + 1, 28, 1, "steelLight");
    canvas.rect(px + 1, py + 1, 1, 28, "steelLight");
    canvas.rect(px + 1, py + 28, 28, 1, "steelDark");
    canvas.rect(px + 28, py + 1, 1, 28, "steelDark");

    for (let row = 0; row < 4; row += 1) {
      const y = py + 6 + row * 6;
      const shift = row % 2 === 0 ? 5 : 8;
      for (let x = px + shift; x + 4 <= px + 28; x += 9) {
        canvas.rect(x, y, 4, 2, "steelLight");
        canvas.rect(x, y, 2, 1, "steelHi");
        canvas.rect(x, y + 2, 4, 1, "shadow");
      }
    }

    drawRivet(canvas, px + 4, py + 4);
    drawRivet(canvas, px + 24, py + 4);
    drawRivet(canvas, px + 4, py + 24);
    drawRivet(canvas, px + 24, py + 24);
  }

  return canvas;
}

function drawCeilingPanel() {
  const canvas = createCanvas(64, 64);
  canvas.fill("void");

  // Four ceiling panels: horizontal vent, emergency red light, access hatch,
  // and vertical louver vent.
  const plates = [
    [2, 2],
    [34, 2],
    [2, 34],
    [34, 34],
  ];
  for (const [px, py] of plates) {
    drawPanelFrame(canvas, px, py, 30);
  }

  // Top-left: horizontal vent grille.
  const [hx, hy] = plates[0];
  for (let y = hy + 6; y < hy + 25; y += 4) {
    canvas.rect(hx + 5, y, 20, 2, "void");
    canvas.rect(hx + 5, y + 2, 20, 1, "steelMid");
  }
  drawRivet(canvas, hx + 3, hy + 3);
  drawRivet(canvas, hx + 25, hy + 3);
  drawRivet(canvas, hx + 3, hy + 25);
  drawRivet(canvas, hx + 25, hy + 25);

  // Top-right: emergency red light housing.
  const [ex, ey] = plates[1];
  canvas.rect(ex + 4, ey + 9, 22, 12, "void");
  canvas.rect(ex + 5, ey + 10, 20, 10, "steelDark");
  canvas.rect(ex + 6, ey + 11, 18, 8, "redDark");
  canvas.rect(ex + 7, ey + 13, 16, 4, "red");
  canvas.rect(ex + 8, ey + 14, 14, 2, "redBright");
  canvas.setPixel(ex + 6, ey + 11, "steelHi");
  canvas.setPixel(ex + 23, ey + 11, "steelHi");

  // Bottom-left: recessed access hatch with a caution stripe.
  const [ax, ay] = plates[2];
  canvas.rect(ax + 5, ay + 5, 20, 20, "shadow");
  canvas.rect(ax + 6, ay + 6, 18, 18, "steelMid");
  canvas.rect(ax + 7, ay + 7, 16, 16, "steelDark");
  canvas.rect(ax + 10, ay + 15, 10, 2, "caution");
  canvas.rect(ax + 10, ay + 15, 4, 2, "shadow");
  drawRivet(canvas, ax + 8, ay + 8);
  drawRivet(canvas, ax + 20, ay + 8);
  drawRivet(canvas, ax + 8, ay + 20);
  drawRivet(canvas, ax + 20, ay + 20);

  // Bottom-right: vertical louver vent.
  const [vx, vy] = plates[3];
  for (let x = vx + 6; x < vx + 25; x += 4) {
    canvas.rect(x, vy + 5, 2, 20, "void");
    canvas.rect(x + 2, vy + 5, 1, 20, "steelMid");
  }
  drawRivet(canvas, vx + 3, vy + 3);
  drawRivet(canvas, vx + 25, vy + 3);
  drawRivet(canvas, vx + 3, vy + 25);
  drawRivet(canvas, vx + 25, vy + 25);

  return canvas;
}

function drawExitSwitch() {
  const canvas = createCanvas(64, 64);
  canvas.fill("steelDark");

  // Beveled outer wall plate.
  canvas.rect(2, 2, 60, 60, "steelMid");
  canvas.rect(2, 2, 60, 2, "steelLight");
  canvas.rect(2, 2, 2, 60, "steelLight");
  canvas.rect(2, 60, 60, 2, "steelDark");
  canvas.rect(60, 2, 2, 60, "steelDark");

  // Hazard stripes along the top and bottom edges.
  canvas.rect(6, 5, 52, 6, "caution");
  canvas.rect(6, 53, 52, 6, "caution");
  for (let x = 4; x < 62; x += 10) {
    canvas.rect(x, 5, 4, 6, "shadow");
    canvas.rect(x + 5, 53, 4, 6, "shadow");
  }
  canvas.rect(6, 5, 52, 1, "flash");
  canvas.rect(6, 53, 52, 1, "flash");

  // Recessed switch housing.
  canvas.rect(10, 13, 44, 38, "void");
  canvas.rect(11, 14, 42, 36, "steelDark");
  canvas.rect(13, 16, 38, 32, "steelMid");
  canvas.rect(13, 16, 38, 2, "steelLight");
  canvas.rect(13, 46, 38, 2, "steelDark");

  // Red switch face plate with glowing warning rim.
  canvas.rect(17, 19, 30, 26, "redDark");
  canvas.rect(18, 20, 28, 24, "red");
  canvas.rect(20, 21, 24, 2, "redBright");
  canvas.rect(18, 42, 28, 2, "redDark");

  // Heavy lever set to the active position.
  canvas.rect(27, 22, 10, 20, "steelDark");
  canvas.rect(28, 23, 8, 18, "gunmetal");
  canvas.rect(30, 24, 4, 15, "caution");
  canvas.rect(31, 25, 2, 13, "flash");
  canvas.rect(29, 21, 6, 3, "steelHi");
  canvas.rect(29, 39, 6, 3, "steelDark");

  // Lit indicator lamps flanking the lever.
  canvas.rect(20, 24, 4, 4, "flash");
  canvas.rect(21, 25, 2, 2, "white");
  canvas.rect(40, 24, 4, 4, "flash");
  canvas.rect(41, 25, 2, 2, "white");
  canvas.rect(20, 36, 4, 4, "redBright");
  canvas.rect(40, 36, 4, 4, "redBright");

  drawRivet(canvas, 5, 12);
  drawRivet(canvas, 57, 12);
  drawRivet(canvas, 5, 49);
  drawRivet(canvas, 57, 49);

  return canvas;
}

// --- Enemy and Weapon sprite frames (original tech-base pixel art) --------

const SOLDIER_WIDTH = 48;
const SOLDIER_HEIGHT = 64;
const WEAPON_WIDTH = 128;
const WEAPON_HEIGHT = 80;

function createSoldierCanvas() {
  return createCanvas(SOLDIER_WIDTH, SOLDIER_HEIGHT);
}

function drawSoldierHelmet(canvas, dx, dy, pain) {
  const x = 14 + dx;
  const y = 4 + dy;
  // Domed helmet with a top highlight and dark rim.
  canvas.rect(x + 3, y, 12, 2, "steelLight");
  canvas.rect(x + 1, y + 2, 16, 3, "steelMid");
  canvas.rect(x, y + 5, 18, 6, "steelMid");
  canvas.rect(x + 2, y + 1, 8, 1, "steelHi");
  canvas.rect(x, y + 10, 18, 2, "steelDark");
  // Armored visor with a glowing eye slit.
  canvas.rect(x + 3, y + 6, 12, 4, pain ? "redBright" : "redDark");
  canvas.rect(x + 4, y + 7, 4, 2, pain ? "white" : "red");
  canvas.rect(x + 11, y + 7, 3, 2, pain ? "white" : "redBright");
  // Face and breather mask.
  canvas.rect(x + 5, y + 12, 8, 5, "skin");
  canvas.rect(x + 5, y + 15, 8, 2, "skinDark");
  canvas.rect(x + 4, y + 12, 1, 5, "steelDark");
  canvas.rect(x + 13, y + 12, 1, 5, "steelDark");
  canvas.rect(x + 8, y + 13, 2, 3, "steelDark");
  // Neck.
  canvas.rect(x + 6, y + 17, 6, 3, "skinDark");
}

function drawSoldierChest(canvas, dx, dy) {
  const x = 14 + dx;
  const y = 20 + dy;
  // Shoulder pads.
  canvas.rect(x - 5, y + 2, 6, 9, "oliveDark");
  canvas.rect(x - 4, y + 3, 4, 2, "oliveLight");
  canvas.rect(x + 19, y + 2, 6, 9, "oliveDark");
  canvas.rect(x + 20, y + 3, 4, 2, "oliveLight");
  // Torso and armor trim.
  canvas.rect(x, y, 20, 21, "olive");
  canvas.rect(x, y, 20, 2, "oliveLight");
  canvas.rect(x, y + 2, 3, 17, "oliveLight");
  canvas.rect(x + 17, y + 2, 3, 17, "oliveDark");
  canvas.rect(x, y + 18, 20, 3, "steelDark");
  // Chest plate with the red unit insignia.
  canvas.rect(x + 4, y + 4, 12, 11, "steelDark");
  canvas.rect(x + 5, y + 5, 10, 9, "steelMid");
  canvas.rect(x + 5, y + 5, 10, 1, "steelLight");
  canvas.rect(x + 5, y + 13, 10, 1, "steelDark");
  canvas.rect(x + 8, y + 8, 4, 4, "red");
  canvas.rect(x + 9, y + 9, 2, 2, "redBright");
  // Belt pouches and collar.
  canvas.rect(x + 2, y + 18, 3, 3, "caution");
  canvas.rect(x + 15, y + 18, 3, 3, "caution");
  canvas.rect(x + 5, y - 1, 10, 2, "steelDark");
}

function drawSoldierArm(canvas, x, y, length) {
  canvas.rect(x, y, 6, length, "olive");
  canvas.rect(x, y, 2, length, "oliveLight");
  canvas.rect(x + 4, y, 2, length, "oliveDark");
  canvas.rect(x, y + length - 2, 6, 2, "steelDark");
}

function drawSoldierHand(canvas, x, y) {
  canvas.rect(x, y, 5, 5, "skin");
  canvas.rect(x, y + 4, 5, 1, "skinDark");
}

function drawSoldierLegs(canvas, leftDx, leftLift, rightDx, rightLift) {
  // Left leg.
  canvas.rect(16 + leftDx, 40, 7, 16 - leftLift, "oliveDark");
  canvas.rect(16 + leftDx, 40, 2, 16 - leftLift, "olive");
  canvas.rect(15 + leftDx, 56 - leftLift, 9, 5, "gunmetal");
  canvas.rect(16 + leftDx, 56 - leftLift, 7, 1, "steelLight");
  // Right leg.
  canvas.rect(25 + rightDx, 40, 7, 16 - rightLift, "oliveDark");
  canvas.rect(25 + rightDx, 40, 2, 16 - rightLift, "olive");
  canvas.rect(24 + rightDx, 56 - rightLift, 9, 5, "gunmetal");
  canvas.rect(25 + rightDx, 56 - rightLift, 7, 1, "steelHi");
  // Hip armor over the top of the legs.
  canvas.rect(15, 39, 18, 4, "steelDark");
  canvas.rect(23, 40, 2, 2, "steelLight");
}

function drawSoldierPistol(canvas, x, y, flash) {
  // Hand-held sidearm, 8px wide and 10px tall plus optional muzzle flash.
  canvas.rect(x, y, 8, 4, "steelDark");
  canvas.rect(x + 1, y + 1, 6, 2, "steelMid");
  canvas.rect(x + 2, y + 4, 4, 5, "gunmetal");
  canvas.rect(x + 1, y + 5, 2, 3, "steelDark");
  if (flash) {
    canvas.rect(x + 1, y - 5, 6, 5, "flash");
    canvas.rect(x + 2, y - 8, 4, 3, "white");
    canvas.rect(x + 3, y - 3, 2, 3, "white");
    canvas.setPixel(x - 2, y - 2, "redBright");
    canvas.setPixel(x + 9, y - 2, "redBright");
    canvas.setPixel(x - 1, y - 3, "flash");
    canvas.setPixel(x + 8, y - 3, "flash");
  }
}

function drawSoldierIdle() {
  const canvas = createSoldierCanvas();
  drawSoldierLegs(canvas, -1, 0, 1, 0);
  drawSoldierHelmet(canvas, 0, 0, false);
  drawSoldierChest(canvas, 0, 0);
  drawSoldierArm(canvas, 8, 24, 14);
  drawSoldierHand(canvas, 9, 38);
  drawSoldierArm(canvas, 34, 24, 13);
  drawSoldierHand(canvas, 35, 37);
  drawSoldierPistol(canvas, 34, 36, false);
  return canvas;
}

function drawSoldierChase(frame) {
  const canvas = createSoldierCanvas();
  if (frame === 0) {
    drawSoldierLegs(canvas, -3, 0, 2, 2);
    drawSoldierHelmet(canvas, 0, 1, false);
    drawSoldierChest(canvas, 0, 1);
    drawSoldierArm(canvas, 7, 25, 13);
    drawSoldierHand(canvas, 8, 38);
    drawSoldierArm(canvas, 33, 25, 11);
    drawSoldierHand(canvas, 34, 36);
    drawSoldierPistol(canvas, 33, 34, false);
  } else {
    drawSoldierLegs(canvas, 2, 2, -3, 0);
    drawSoldierHelmet(canvas, 0, 0, false);
    drawSoldierChest(canvas, 0, 0);
    drawSoldierArm(canvas, 8, 24, 11);
    drawSoldierHand(canvas, 9, 35);
    drawSoldierArm(canvas, 34, 24, 13);
    drawSoldierHand(canvas, 35, 37);
    drawSoldierPistol(canvas, 35, 37, false);
  }
  // Subtle chest shading so the two gait frames read as motion.
  canvas.rect(17, 31, 2, 5, "oliveLight");
  return canvas;
}

function drawSoldierAttack() {
  const canvas = createSoldierCanvas();
  drawSoldierLegs(canvas, -3, 0, 2, 0);
  drawSoldierHelmet(canvas, 0, 2, false);
  drawSoldierChest(canvas, 0, 2);
  drawSoldierArm(canvas, 9, 26, 10);
  drawSoldierArm(canvas, 33, 26, 10);
  // Both hands thrust the pistol toward the viewer with a bright muzzle flash.
  drawSoldierHand(canvas, 16, 33);
  drawSoldierHand(canvas, 27, 33);
  canvas.rect(18, 24, 12, 10, "steelDark");
  canvas.rect(19, 25, 10, 4, "steelMid");
  canvas.rect(20, 29, 8, 6, "gunmetal");
  canvas.rect(22, 31, 4, 5, "void");
  canvas.rect(21, 17, 6, 7, "flash");
  canvas.rect(22, 12, 4, 6, "white");
  canvas.rect(20, 14, 8, 2, "flash");
  canvas.rect(19, 19, 10, 2, "redBright");
  canvas.setPixel(18, 18, "flash");
  canvas.setPixel(29, 18, "flash");
  canvas.setPixel(23, 11, "white");
  return canvas;
}

function drawSoldierPain() {
  const canvas = createSoldierCanvas();
  drawSoldierLegs(canvas, -3, 0, 3, 0);
  drawSoldierHelmet(canvas, 2, -1, true);
  drawSoldierChest(canvas, -1, -1);
  // Recoiling arms thrown back and out.
  drawSoldierArm(canvas, 5, 21, 9);
  drawSoldierHand(canvas, 4, 30);
  drawSoldierArm(canvas, 37, 21, 9);
  drawSoldierHand(canvas, 39, 29);
  drawSoldierPistol(canvas, 40, 28, false);
  // Hit flashes across the chest plate.
  canvas.rect(19, 25, 6, 2, "white");
  canvas.rect(21, 24, 2, 4, "white");
  canvas.rect(14, 23, 3, 2, "redBright");
  canvas.setPixel(31, 30, "redBright");
  canvas.setPixel(12, 36, "redBright");
  canvas.setPixel(35, 35, "redBright");
  return canvas;
}

function drawSoldierDeath(frame) {
  const canvas = createSoldierCanvas();
  if (frame === 0) {
    // Struck: staggering backward with arms flung wide.
    drawSoldierLegs(canvas, -3, 0, 3, 0);
    drawSoldierHelmet(canvas, 2, 1, true);
    drawSoldierChest(canvas, 1, 3);
    drawSoldierArm(canvas, 3, 22, 10);
    drawSoldierHand(canvas, 1, 32);
    drawSoldierArm(canvas, 37, 23, 10);
    drawSoldierHand(canvas, 40, 32);
    canvas.rect(18, 26, 8, 2, "white");
    canvas.rect(13, 24, 4, 2, "redBright");
    canvas.rect(30, 30, 4, 2, "red");
    canvas.rect(22, 36, 4, 2, "redBright");
    canvas.setPixel(9, 38, "red");
    canvas.setPixel(38, 38, "red");
  } else if (frame === 1) {
    // Knees buckle: helmet and torso drop toward the floor.
    canvas.rect(14, 52, 10, 9, "oliveDark");
    canvas.rect(15, 52, 2, 9, "olive");
    canvas.rect(13, 59, 12, 4, "gunmetal");
    canvas.rect(26, 53, 10, 8, "oliveDark");
    canvas.rect(27, 53, 2, 8, "olive");
    canvas.rect(25, 59, 12, 4, "gunmetal");
    drawSoldierChest(canvas, 0, 13);
    drawSoldierHelmet(canvas, 2, 10, true);
    drawSoldierArm(canvas, 7, 37, 9);
    drawSoldierHand(canvas, 6, 46);
    drawSoldierArm(canvas, 34, 38, 8);
    drawSoldierHand(canvas, 35, 46);
    canvas.rect(20, 40, 6, 2, "white");
    canvas.setPixel(15, 41, "redBright");
    canvas.setPixel(31, 45, "red");
  } else if (frame === 2) {
    // Collapsing sideways onto the deck.
    canvas.rect(8, 58, 32, 5, "shadow");
    canvas.rect(10, 47, 12, 13, "oliveDark");
    canvas.rect(10, 47, 3, 13, "olive");
    canvas.rect(11, 56, 10, 6, "gunmetal");
    canvas.rect(21, 46, 17, 15, "olive");
    canvas.rect(21, 46, 17, 2, "oliveLight");
    canvas.rect(24, 49, 10, 8, "steelMid");
    canvas.rect(24, 49, 10, 2, "steelLight");
    canvas.rect(27, 52, 4, 3, "red");
    drawSoldierHelmet(canvas, 16, 30, true);
    canvas.rect(33, 36, 6, 10, "olive");
    canvas.rect(34, 44, 5, 5, "skin");
    canvas.rect(14, 50, 6, 2, "white");
    canvas.rect(18, 58, 6, 2, "redDark");
    canvas.setPixel(29, 58, "red");
  } else {
    // Permanent corpse: helmet, chest, and limbs flattened in a dark pool.
    canvas.rect(7, 55, 34, 7, "shadow");
    canvas.rect(10, 58, 26, 4, "redDark");
    canvas.rect(12, 51, 14, 10, "olive");
    canvas.rect(12, 51, 14, 2, "oliveLight");
    canvas.rect(16, 52, 8, 7, "steelDark");
    canvas.rect(17, 53, 6, 5, "steelMid");
    canvas.rect(19, 54, 2, 2, "redBright");
    canvas.rect(25, 54, 11, 8, "steelMid");
    canvas.rect(26, 55, 9, 2, "steelLight");
    canvas.rect(29, 58, 5, 3, "steelDark");
    canvas.rect(29, 57, 3, 2, "redDark");
    canvas.rect(8, 56, 5, 4, "skin");
    canvas.rect(8, 59, 5, 1, "skinDark");
    canvas.rect(35, 57, 6, 4, "oliveDark");
    canvas.rect(36, 58, 4, 2, "gunmetal");
    canvas.rect(19, 61, 6, 1, "red");
    canvas.setPixel(31, 60, "redBright");
  }
  return canvas;
}

// --- Imp sprite frames ----------------------------------------------------

const IMP_WIDTH = 48;
const IMP_HEIGHT = 64;

function createImpCanvas() {
  return createCanvas(IMP_WIDTH, IMP_HEIGHT);
}

function drawImpHead(canvas, dx, dy, pain) {
  const x = 16 + dx;
  const y = 6 + dy;
  // Curved horns jutting up from the skull.
  canvas.rect(x + 1, y - 7, 4, 3, "caution");
  canvas.rect(x, y - 4, 4, 4, "caution");
  canvas.rect(x + 1, y - 2, 2, 2, "white");
  canvas.rect(x + 27, y - 7, 4, 3, "caution");
  canvas.rect(x + 28, y - 4, 4, 4, "caution");
  canvas.rect(x + 29, y - 2, 2, 2, "white");
  // Skull with a red brow plate.
  canvas.rect(x + 3, y, 22, 14, "redDark");
  canvas.rect(x + 4, y + 1, 20, 5, "red");
  canvas.rect(x + 5, y + 2, 18, 2, "redBright");
  canvas.rect(x + 3, y + 12, 22, 2, "shadow");
  // Angry brow and glowing eyes.
  canvas.rect(x + 6, y + 5, 6, 2, "redDark");
  canvas.rect(x + 16, y + 5, 6, 2, "redDark");
  canvas.rect(x + 7, y + 7, 5, 3, pain ? "white" : "flash");
  canvas.rect(x + 16, y + 7, 5, 3, pain ? "white" : "flash");
  canvas.setPixel(x + 9, y + 8, pain ? "white" : "red");
  canvas.setPixel(x + 18, y + 8, pain ? "white" : "red");
  // Snout and jagged teeth.
  canvas.setPixel(x + 13, y + 9, "redDark");
  canvas.setPixel(x + 15, y + 9, "redDark");
  canvas.rect(x + 9, y + 11, 10, 4, "void");
  canvas.rect(x + 10, y + 11, 2, 2, "white");
  canvas.rect(x + 13, y + 11, 2, 2, "white");
  canvas.rect(x + 16, y + 11, 2, 2, "white");
  canvas.rect(x + 11, y + 14, 6, 1, "redBright");
}

function drawImpTorso(canvas, dx, dy, pain) {
  const x = 14 + dx;
  const y = 20 + dy;
  // Bone spikes poking up over the hunched shoulders.
  canvas.rect(x - 6, y + 3, 3, 4, "caution");
  canvas.rect(x - 7, y + 1, 2, 3, "white");
  canvas.rect(x + 23, y + 3, 3, 4, "caution");
  canvas.rect(x + 25, y + 1, 2, 3, "white");
  // Shoulders.
  canvas.rect(x - 5, y + 2, 7, 9, "redDark");
  canvas.rect(x - 4, y + 3, 5, 3, "red");
  canvas.rect(x + 18, y + 2, 7, 9, "redDark");
  canvas.rect(x + 19, y + 3, 5, 3, "red");
  // Torso with an armored upper rim.
  canvas.rect(x, y, 20, 21, "red");
  canvas.rect(x, y, 20, 3, "redBright");
  canvas.rect(x, y + 3, 3, 16, "redDark");
  canvas.rect(x + 17, y + 3, 3, 16, "redDark");
  // Exposed belly and rib ridges.
  canvas.rect(x + 5, y + 6, 10, 12, "skinDark");
  canvas.rect(x + 6, y + 7, 8, 3, "skin");
  canvas.rect(x + 6, y + 11, 8, 1, "redDark");
  canvas.rect(x + 6, y + 14, 8, 1, "redDark");
  // Belt, pouches, and loincloth.
  canvas.rect(x + 1, y + 17, 18, 4, "steelDark");
  canvas.rect(x + 3, y + 18, 4, 2, "caution");
  canvas.rect(x + 13, y + 18, 4, 2, "caution");
  canvas.rect(x + 7, y + 20, 6, 7, "oliveDark");
  canvas.rect(x + 8, y + 21, 4, 2, "olive");
  if (pain) {
    canvas.rect(x + 4, y + 5, 12, 2, "white");
    canvas.rect(x + 9, y + 4, 2, 5, "white");
    canvas.rect(x + 2, y + 11, 3, 2, "redBright");
    canvas.setPixel(x + 15, y + 15, "redBright");
  }
}

function drawImpLegs(canvas, leftDx, leftLift, rightDx, rightLift) {
  // Left digitigrade leg with a clawed foot.
  canvas.rect(15 + leftDx, 42, 8, 13 - leftLift, "redDark");
  canvas.rect(15 + leftDx, 42, 2, 13 - leftLift, "red");
  canvas.rect(13 + leftDx, 52 - leftLift, 11, 7, "red");
  canvas.rect(13 + leftDx, 56 - leftLift, 11, 3, "gunmetal");
  canvas.rect(11 + leftDx, 59 - leftLift, 3, 2, "caution");
  canvas.rect(15 + leftDx, 59 - leftLift, 3, 2, "caution");
  canvas.rect(19 + leftDx, 59 - leftLift, 3, 2, "caution");
  // Right digitigrade leg.
  canvas.rect(25 + rightDx, 42, 8, 13 - rightLift, "redDark");
  canvas.rect(25 + rightDx, 42, 2, 13 - rightLift, "red");
  canvas.rect(24 + rightDx, 52 - rightLift, 11, 7, "red");
  canvas.rect(24 + rightDx, 56 - rightLift, 11, 3, "gunmetal");
  canvas.rect(22 + rightDx, 59 - rightLift, 3, 2, "caution");
  canvas.rect(26 + rightDx, 59 - rightLift, 3, 2, "caution");
  canvas.rect(30 + rightDx, 59 - rightLift, 3, 2, "caution");
  // Hip guard.
  canvas.rect(14, 41, 20, 4, "steelDark");
  canvas.rect(22, 42, 4, 2, "redBright");
}

function drawImpArm(canvas, x, y, length) {
  canvas.rect(x, y, 6, length, "red");
  canvas.rect(x, y, 2, length, "redBright");
  canvas.rect(x + 4, y, 2, length, "redDark");
  canvas.rect(x - 1, y + length - 2, 8, 5, "skinDark");
  canvas.rect(x - 2, y + length + 3, 2, 3, "caution");
  canvas.rect(x + 2, y + length + 3, 2, 3, "caution");
  canvas.rect(x + 6, y + length + 3, 2, 3, "caution");
}

function drawImpIdle() {
  const canvas = createImpCanvas();
  drawImpLegs(canvas, 0, 0, 0, 0);
  drawImpTorso(canvas, 0, 0, false);
  drawImpHead(canvas, 0, 0, false);
  drawImpArm(canvas, 8, 24, 14);
  drawImpArm(canvas, 34, 24, 14);
  return canvas;
}

function drawImpChase(frame) {
  const canvas = createImpCanvas();
  if (frame === 0) {
    drawImpLegs(canvas, -3, 0, 2, 2);
    drawImpTorso(canvas, 0, 1, false);
    drawImpHead(canvas, 0, 1, false);
    drawImpArm(canvas, 7, 25, 13);
    drawImpArm(canvas, 33, 25, 12);
  } else {
    drawImpLegs(canvas, 2, 2, -3, 0);
    drawImpTorso(canvas, 0, 0, false);
    drawImpHead(canvas, 0, 0, false);
    drawImpArm(canvas, 8, 24, 12);
    drawImpArm(canvas, 34, 24, 13);
  }
  canvas.rect(19, 31, 3, 5, "redBright");
  return canvas;
}

function drawImpAttack() {
  const canvas = createImpCanvas();
  drawImpLegs(canvas, -2, 0, 2, 0);
  drawImpTorso(canvas, 0, 1, false);
  drawImpHead(canvas, 0, 1, false);
  // Left arm braces low while the right arm gathers a fireball overhead.
  drawImpArm(canvas, 8, 26, 12);
  canvas.rect(31, 27, 7, 11, "red");
  canvas.rect(31, 27, 2, 11, "redBright");
  canvas.rect(33, 20, 6, 9, "red");
  canvas.rect(34, 19, 6, 5, "skinDark");
  canvas.rect(33, 8, 12, 12, "redDark");
  canvas.rect(34, 9, 10, 10, "red");
  canvas.rect(35, 10, 8, 8, "redBright");
  canvas.rect(36, 11, 6, 6, "flash");
  canvas.rect(37, 12, 4, 4, "white");
  canvas.setPixel(35, 8, "flash");
  canvas.setPixel(43, 10, "flash");
  canvas.setPixel(34, 16, "flash");
  canvas.setPixel(44, 15, "flash");
  canvas.rect(30, 13, 2, 2, "flash");
  canvas.rect(45, 12, 2, 2, "flash");
  return canvas;
}

function drawImpPain() {
  const canvas = createImpCanvas();
  drawImpLegs(canvas, -3, 0, 3, 0);
  drawImpTorso(canvas, -1, -1, true);
  drawImpHead(canvas, 2, -2, true);
  // Recoiling arms thrown back and out.
  drawImpArm(canvas, 4, 21, 9);
  drawImpArm(canvas, 37, 21, 10);
  canvas.rect(18, 26, 8, 2, "white");
  canvas.rect(20, 25, 4, 4, "white");
  canvas.rect(13, 24, 3, 2, "redBright");
  canvas.setPixel(32, 30, "redBright");
  canvas.setPixel(11, 37, "redBright");
  canvas.setPixel(36, 36, "redBright");
  return canvas;
}

function drawImpDeath(frame) {
  const canvas = createImpCanvas();
  if (frame === 0) {
    // Struck: staggering backward with arms flung wide.
    drawImpLegs(canvas, -3, 0, 3, 0);
    drawImpTorso(canvas, 1, 3, true);
    drawImpHead(canvas, 2, 2, true);
    drawImpArm(canvas, 2, 23, 10);
    drawImpArm(canvas, 38, 23, 10);
    canvas.rect(17, 27, 8, 2, "white");
    canvas.rect(12, 25, 4, 2, "redBright");
    canvas.rect(29, 31, 4, 2, "red");
    canvas.rect(21, 37, 4, 2, "redBright");
    canvas.setPixel(8, 39, "red");
    canvas.setPixel(39, 39, "red");
  } else if (frame === 1) {
    // Knees buckle as the Imp drops toward the deck.
    canvas.rect(14, 52, 10, 9, "redDark");
    canvas.rect(15, 52, 2, 9, "red");
    canvas.rect(13, 59, 12, 4, "gunmetal");
    canvas.rect(25, 52, 10, 8, "redDark");
    canvas.rect(26, 52, 2, 8, "red");
    canvas.rect(24, 59, 12, 4, "gunmetal");
    drawImpTorso(canvas, 0, 12, true);
    drawImpHead(canvas, 2, 20, true);
    drawImpArm(canvas, 6, 38, 8);
    drawImpArm(canvas, 35, 39, 8);
    canvas.rect(19, 42, 6, 2, "white");
    canvas.setPixel(14, 43, "redBright");
    canvas.setPixel(31, 47, "red");
  } else if (frame === 2) {
    // Collapsing sideways into a heap.
    canvas.rect(8, 58, 32, 5, "shadow");
    canvas.rect(10, 47, 12, 13, "redDark");
    canvas.rect(10, 47, 3, 13, "red");
    canvas.rect(11, 56, 10, 6, "gunmetal");
    canvas.rect(21, 46, 17, 15, "red");
    canvas.rect(21, 46, 17, 2, "redBright");
    canvas.rect(24, 50, 10, 6, "skinDark");
    canvas.rect(24, 50, 10, 2, "skin");
    drawImpHead(canvas, 4, 30, true);
    canvas.rect(33, 36, 6, 10, "red");
    canvas.rect(34, 44, 5, 5, "skinDark");
    canvas.rect(13, 50, 6, 2, "white");
    canvas.rect(18, 58, 6, 2, "redDark");
    canvas.setPixel(29, 58, "red");
  } else {
    // Permanent corpse: broken skull, torso, and limbs in a dark pool.
    canvas.rect(7, 54, 34, 8, "shadow");
    canvas.rect(10, 58, 26, 4, "redDark");
    canvas.rect(12, 50, 15, 10, "red");
    canvas.rect(12, 50, 15, 2, "redBright");
    canvas.rect(15, 52, 9, 7, "skinDark");
    canvas.rect(17, 53, 5, 4, "skin");
    canvas.rect(27, 53, 11, 8, "redDark");
    canvas.rect(28, 54, 9, 2, "red");
    canvas.rect(29, 58, 5, 3, "steelDark");
    canvas.rect(9, 53, 5, 4, "caution");
    canvas.rect(6, 56, 5, 3, "caution");
    canvas.rect(36, 57, 6, 4, "redDark");
    canvas.rect(37, 58, 4, 2, "gunmetal");
    canvas.rect(19, 61, 6, 1, "redBright");
    canvas.setPixel(31, 60, "redBright");
  }
  return canvas;
}

// --- Demon sprite frames --------------------------------------------------

const DEMON_WIDTH = 48;
const DEMON_HEIGHT = 64;

function createDemonCanvas() {
  return createCanvas(DEMON_WIDTH, DEMON_HEIGHT);
}

function drawDemonHead(canvas, dx, dy, pain, roar) {
  const x = 15 + dx;
  const y = 4 + dy;
  // Thick forward-curving horns.
  canvas.rect(x + 1, y - 4, 5, 4, "caution");
  canvas.rect(x, y - 1, 5, 5, "caution");
  canvas.rect(x + 2, y - 4, 2, 2, "white");
  canvas.rect(x + 23, y - 4, 5, 4, "caution");
  canvas.rect(x + 24, y - 1, 5, 5, "caution");
  canvas.rect(x + 26, y - 4, 2, 2, "white");
  // Armored skull.
  canvas.rect(x + 4, y, 20, 15, "redDark");
  canvas.rect(x + 5, y + 1, 18, 5, "red");
  canvas.rect(x + 6, y + 2, 16, 2, "redBright");
  // Heavy brow and glowing eyes.
  canvas.rect(x + 5, y + 5, 7, 3, "redDark");
  canvas.rect(x + 16, y + 5, 7, 3, "redDark");
  canvas.rect(x + 6, y + 7, 5, 2, pain ? "white" : "flash");
  canvas.rect(x + 17, y + 7, 5, 2, pain ? "white" : "flash");
  // Massive jaw with teeth.
  canvas.rect(x + 4, y + 10, 20, 8, "skinDark");
  canvas.rect(x + 5, y + 11, 18, 2, "skin");
  if (roar) {
    canvas.rect(x + 5, y + 12, 18, 7, "void");
    for (let tx = 6; tx < 21; tx += 4) {
      canvas.rect(x + tx, y + 12, 2, 3, "white");
      canvas.rect(x + tx + 1, y + 16, 2, 2, "white");
    }
    canvas.rect(x + 8, y + 17, 12, 2, "redBright");
  } else {
    canvas.rect(x + 6, y + 13, 16, 4, "void");
    for (let tx = 7; tx < 20; tx += 4) {
      canvas.rect(x + tx, y + 13, 2, 2, "white");
    }
    canvas.rect(x + 8, y + 16, 12, 1, "red");
  }
}

function drawDemonTorso(canvas, dx, dy, pain) {
  const x = 12 + dx;
  const y = 20 + dy;
  // Huge shoulders with bone spikes.
  canvas.rect(x - 5, y + 1, 9, 12, "redDark");
  canvas.rect(x - 4, y + 2, 7, 4, "red");
  canvas.rect(x - 6, y - 1, 3, 3, "caution");
  canvas.rect(x + 20, y + 1, 9, 12, "redDark");
  canvas.rect(x + 21, y + 2, 7, 4, "red");
  canvas.rect(x + 27, y - 1, 3, 3, "caution");
  // Barrel torso.
  canvas.rect(x, y, 24, 22, "red");
  canvas.rect(x, y, 24, 3, "redBright");
  canvas.rect(x, y + 3, 4, 19, "redDark");
  canvas.rect(x + 20, y + 3, 4, 19, "redDark");
  // Exposed chest and ridged abs.
  canvas.rect(x + 6, y + 5, 12, 12, "skinDark");
  canvas.rect(x + 7, y + 6, 10, 3, "skin");
  canvas.rect(x + 7, y + 11, 10, 1, "redDark");
  canvas.rect(x + 7, y + 15, 10, 1, "redDark");
  canvas.rect(x + 11, y + 2, 2, 17, "redDark");
  // Belt and buckle plates.
  canvas.rect(x + 1, y + 18, 22, 5, "steelDark");
  canvas.rect(x + 4, y + 19, 5, 3, "caution");
  canvas.rect(x + 15, y + 19, 5, 3, "caution");
  if (pain) {
    canvas.rect(x + 5, y + 6, 14, 2, "white");
    canvas.rect(x + 11, y + 4, 2, 7, "white");
    canvas.rect(x + 1, y + 13, 4, 2, "redBright");
    canvas.setPixel(x + 19, y + 16, "redBright");
  }
}

function drawDemonLegs(canvas, leftDx, leftLift, rightDx, rightLift) {
  // Left pillar leg.
  canvas.rect(10 + leftDx, 42, 11, 14 - leftLift, "redDark");
  canvas.rect(10 + leftDx, 42, 3, 14 - leftLift, "red");
  canvas.rect(8 + leftDx, 54 - leftLift, 15, 7, "red");
  canvas.rect(8 + leftDx, 58 - leftLift, 15, 3, "gunmetal");
  canvas.rect(7 + leftDx, 61 - leftLift, 3, 2, "caution");
  canvas.rect(12 + leftDx, 61 - leftLift, 3, 2, "caution");
  canvas.rect(17 + leftDx, 61 - leftLift, 3, 2, "caution");
  // Right pillar leg.
  canvas.rect(27 + rightDx, 42, 11, 14 - rightLift, "redDark");
  canvas.rect(27 + rightDx, 42, 3, 14 - rightLift, "red");
  canvas.rect(25 + rightDx, 54 - rightLift, 15, 7, "red");
  canvas.rect(25 + rightDx, 58 - rightLift, 15, 3, "gunmetal");
  canvas.rect(24 + rightDx, 61 - rightLift, 3, 2, "caution");
  canvas.rect(29 + rightDx, 61 - rightLift, 3, 2, "caution");
  canvas.rect(34 + rightDx, 61 - rightLift, 3, 2, "caution");
  // Armored hip plate.
  canvas.rect(9, 41, 30, 5, "steelDark");
  canvas.rect(22, 42, 4, 3, "redBright");
}

function drawDemonArm(canvas, x, y, length) {
  canvas.rect(x, y, 8, length, "red");
  canvas.rect(x, y, 2, length, "redBright");
  canvas.rect(x + 6, y, 2, length, "redDark");
  canvas.rect(x - 1, y + length - 2, 10, 6, "skinDark");
  canvas.rect(x - 3, y + length + 4, 3, 4, "caution");
  canvas.rect(x + 2, y + length + 4, 3, 4, "caution");
  canvas.rect(x + 7, y + length + 4, 3, 4, "caution");
}

function drawDemonIdle() {
  const canvas = createDemonCanvas();
  drawDemonLegs(canvas, 0, 0, 0, 0);
  drawDemonTorso(canvas, 0, 0, false);
  drawDemonHead(canvas, 0, 0, false, false);
  drawDemonArm(canvas, 5, 26, 14);
  drawDemonArm(canvas, 35, 26, 14);
  return canvas;
}

function drawDemonChase(frame) {
  const canvas = createDemonCanvas();
  if (frame === 0) {
    drawDemonLegs(canvas, -3, 0, 2, 2);
    drawDemonTorso(canvas, 0, 1, false);
    drawDemonHead(canvas, 0, 1, false, false);
    drawDemonArm(canvas, 4, 27, 12);
    drawDemonArm(canvas, 34, 27, 13);
  } else {
    drawDemonLegs(canvas, 2, 2, -3, 0);
    drawDemonTorso(canvas, 0, 0, false);
    drawDemonHead(canvas, 0, 0, false, false);
    drawDemonArm(canvas, 5, 26, 13);
    drawDemonArm(canvas, 35, 26, 12);
  }
  canvas.rect(21, 32, 4, 6, "redBright");
  return canvas;
}

function drawDemonAttack() {
  const canvas = createDemonCanvas();
  drawDemonLegs(canvas, -3, 0, 3, 0);
  drawDemonTorso(canvas, 0, 2, false);
  drawDemonHead(canvas, 0, 3, false, true);
  // Both clawed arms sweep forward with bright slash trails.
  drawDemonArm(canvas, 2, 27, 13);
  drawDemonArm(canvas, 36, 27, 13);
  canvas.rect(4, 30, 3, 9, "white");
  canvas.rect(41, 30, 3, 9, "white");
  canvas.rect(7, 45, 5, 2, "flash");
  canvas.rect(35, 45, 5, 2, "flash");
  canvas.rect(17, 28, 14, 2, "redBright");
  return canvas;
}

function drawDemonPain() {
  const canvas = createDemonCanvas();
  drawDemonLegs(canvas, -3, 0, 3, 0);
  drawDemonTorso(canvas, -1, -1, true);
  drawDemonHead(canvas, 2, -2, true, false);
  drawDemonArm(canvas, 1, 23, 9);
  drawDemonArm(canvas, 37, 23, 9);
  canvas.rect(18, 27, 8, 2, "white");
  canvas.rect(21, 25, 3, 5, "white");
  canvas.rect(12, 23, 3, 2, "redBright");
  canvas.setPixel(34, 31, "redBright");
  canvas.setPixel(9, 38, "redBright");
  canvas.setPixel(38, 37, "redBright");
  return canvas;
}

function drawDemonDeath(frame) {
  const canvas = createDemonCanvas();
  if (frame === 0) {
    // Struck: reeling back with arms flung out.
    drawDemonLegs(canvas, -3, 0, 3, 0);
    drawDemonTorso(canvas, 1, 3, true);
    drawDemonHead(canvas, 2, 2, true, true);
    drawDemonArm(canvas, 1, 25, 10);
    drawDemonArm(canvas, 38, 25, 10);
    canvas.rect(17, 27, 10, 2, "white");
    canvas.rect(11, 24, 4, 2, "redBright");
    canvas.rect(29, 32, 4, 2, "red");
    canvas.setPixel(7, 40, "red");
    canvas.setPixel(40, 41, "red");
  } else if (frame === 1) {
    // Knees give out and the bulk of the Demon sinks down.
    canvas.rect(11, 51, 12, 10, "redDark");
    canvas.rect(12, 51, 3, 10, "red");
    canvas.rect(9, 59, 15, 4, "gunmetal");
    canvas.rect(25, 51, 12, 9, "redDark");
    canvas.rect(26, 51, 3, 9, "red");
    canvas.rect(24, 59, 15, 4, "gunmetal");
    drawDemonTorso(canvas, 0, 11, true);
    drawDemonHead(canvas, 0, 18, true, false);
    drawDemonArm(canvas, 2, 37, 8);
    drawDemonArm(canvas, 38, 38, 8);
    canvas.rect(19, 42, 8, 2, "white");
    canvas.setPixel(13, 44, "redBright");
    canvas.setPixel(32, 47, "red");
  } else if (frame === 2) {
    // Collapsing sideways onto the deck.
    canvas.rect(7, 57, 34, 6, "shadow");
    canvas.rect(9, 46, 13, 14, "redDark");
    canvas.rect(9, 46, 3, 14, "red");
    canvas.rect(10, 56, 11, 6, "gunmetal");
    canvas.rect(21, 45, 19, 16, "red");
    canvas.rect(21, 45, 19, 2, "redBright");
    canvas.rect(24, 49, 12, 7, "skinDark");
    canvas.rect(24, 49, 12, 2, "skin");
    drawDemonHead(canvas, 7, 28, true, false);
    canvas.rect(34, 36, 8, 11, "red");
    canvas.rect(36, 46, 6, 5, "skinDark");
    canvas.rect(13, 49, 6, 2, "white");
    canvas.rect(18, 58, 6, 2, "redDark");
    canvas.setPixel(30, 58, "red");
  } else {
    // Permanent corpse: broad body, horn, and claw in a dark pool.
    canvas.rect(6, 54, 36, 8, "shadow");
    canvas.rect(9, 58, 28, 4, "redDark");
    canvas.rect(11, 49, 18, 11, "red");
    canvas.rect(11, 49, 18, 2, "redBright");
    canvas.rect(15, 52, 10, 7, "skinDark");
    canvas.rect(17, 53, 6, 4, "skin");
    canvas.rect(29, 52, 12, 9, "redDark");
    canvas.rect(30, 53, 10, 2, "red");
    canvas.rect(31, 58, 6, 3, "steelDark");
    canvas.rect(8, 52, 5, 5, "caution");
    canvas.rect(5, 56, 5, 3, "caution");
    canvas.rect(38, 56, 6, 4, "redDark");
    canvas.rect(39, 57, 4, 2, "gunmetal");
    canvas.rect(18, 61, 7, 1, "redBright");
    canvas.setPixel(33, 60, "redBright");
  }
  return canvas;
}

// --- Imp fireball projectile ----------------------------------------------

function drawFireball() {
  const canvas = createCanvas(16, 16);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const dx = x + 0.5 - 8;
      const dy = y + 0.5 - 8;
      const distance = Math.hypot(dx, dy);
      if (distance <= 2.2) {
        canvas.setPixel(x, y, "white");
      } else if (distance <= 4) {
        canvas.setPixel(x, y, "flash");
      } else if (distance <= 5.5) {
        canvas.setPixel(x, y, "redBright");
      } else if (distance <= 6.8) {
        canvas.setPixel(x, y, "red");
      } else if (distance <= 7.5 && (x + y) % 2 === 0) {
        canvas.setPixel(x, y, "redDark");
      }
    }
  }
  // Flickering flame tongues around the core.
  canvas.setPixel(8, 0, "flash");
  canvas.setPixel(7, 1, "redBright");
  canvas.setPixel(9, 1, "redBright");
  canvas.setPixel(14, 8, "flash");
  canvas.setPixel(13, 9, "redBright");
  canvas.setPixel(1, 7, "redBright");
  canvas.setPixel(2, 6, "red");
  canvas.setPixel(8, 14, "red");
  canvas.setPixel(6, 13, "redBright");
  return canvas;
}

function createWeaponCanvas() {
  return createCanvas(WEAPON_WIDTH, WEAPON_HEIGHT);
}

function drawPistolBase(canvas, offsetY) {
  const o = offsetY;
  // Forearm sleeve rising from the bottom edge.
  canvas.rect(46, 66 + o, 36, 20 - o, "olive");
  canvas.rect(46, 66 + o, 4, 20 - o, "oliveLight");
  canvas.rect(78, 66 + o, 4, 20 - o, "oliveDark");
  canvas.rect(48, 69 + o, 32, 3, "steelDark");
  // Hand wrapped around the grip.
  canvas.rect(47, 56 + o, 34, 14, "skin");
  canvas.rect(47, 66 + o, 34, 4, "skinDark");
  canvas.rect(49, 57 + o, 8, 8, "skinLight");
  // Grip.
  canvas.rect(55, 46 + o, 18, 22, "gunmetal");
  canvas.rect(58, 49 + o, 12, 15, "steelDark");
  for (let y = 51 + o; y < 63 + o; y += 4) {
    canvas.rect(58, y, 12, 1, "gunmetal");
  }
  // Frame and trigger guard.
  canvas.rect(56, 39 + o, 16, 8, "steelDark");
  canvas.rect(62, 43 + o, 4, 4, "void");
  // Slide with top highlight and rear serrations.
  canvas.rect(52, 20 + o, 24, 20, "steelMid");
  canvas.rect(53, 21 + o, 22, 2, "steelHi");
  canvas.rect(52, 37 + o, 24, 3, "steelDark");
  for (let i = 0; i < 4; i += 1) {
    canvas.rect(54 + i * 5, 28 + o, 2, 8, "steelDark");
  }
  canvas.rect(59, 19 + o, 10, 3, "steelDark");
  // Muzzle end.
  canvas.rect(58, 10 + o, 12, 10, "gunmetal");
  canvas.rect(60, 11 + o, 8, 2, "steelDark");
  canvas.rect(61, 13 + o, 6, 3, "void");
  canvas.rect(59, 16 + o, 2, 2, "steelHi");
  // Fingers curled over the grip and thumb along the side.
  canvas.rect(53, 55 + o, 9, 4, "skinLight");
  canvas.rect(64, 54 + o, 9, 4, "skinLight");
  canvas.rect(53, 60 + o, 20, 4, "skin");
  canvas.rect(73, 50 + o, 6, 12, "skin");
  canvas.rect(75, 51 + o, 3, 6, "skinLight");
}

function drawPistolIdle() {
  const canvas = createWeaponCanvas();
  drawPistolBase(canvas, 0);
  return canvas;
}

function drawPistolFire(frame) {
  const canvas = createWeaponCanvas();
  if (frame === 0) {
    drawPistolBase(canvas, 0);
    // Large star muzzle flash above the barrel.
    canvas.rect(58, 0, 12, 12, "flash");
    canvas.rect(60, 0, 8, 14, "white");
    canvas.rect(52, 3, 24, 6, "flash");
    canvas.rect(55, 1, 18, 10, "white");
    canvas.rect(50, 5, 4, 2, "redBright");
    canvas.rect(74, 5, 4, 2, "redBright");
    canvas.setPixel(57, 1, "flash");
    canvas.setPixel(71, 1, "flash");
    canvas.rect(63, 0, 2, 4, "flash");
    // Heat glint on the slide.
    canvas.rect(54, 21, 12, 1, "white");
  } else {
    drawPistolBase(canvas, 4);
    // Recoil frame: smaller flash and an ejected casing.
    canvas.rect(59, 6, 10, 8, "flash");
    canvas.rect(61, 4, 6, 8, "white");
    canvas.rect(55, 10, 18, 3, "flash");
    canvas.rect(56, 12, 8, 2, "redBright");
    canvas.rect(71, 12, 2, 3, "caution");
    canvas.rect(84, 34, 3, 6, "caution");
    canvas.setPixel(87, 32, "flash");
  }
  return canvas;
}

function drawFistPose(canvas, dx, dy, impact) {
  const x = 40 + dx;
  const y = 24 + dy;
  // Forearm sleeve with a heavy cuff.
  canvas.rect(x + 6, y + 34, 36, 22, "olive");
  canvas.rect(x + 6, y + 34, 5, 22, "oliveLight");
  canvas.rect(x + 37, y + 34, 5, 22, "oliveDark");
  canvas.rect(x + 5, y + 34, 38, 5, "steelDark");
  canvas.rect(x + 10, y + 36, 28, 1, "steelLight");
  // Glove / knuckle block.
  canvas.rect(x, y + 8, 48, 28, "skin");
  canvas.rect(x, y + 8, 48, 3, "skinDark");
  canvas.rect(x, y + 33, 48, 3, "skinDark");
  // Four curled fingers with highlighted knuckles.
  const fingers = [
    [2, 6, 10],
    [14, 4, 10],
    [26, 4, 10],
    [38, 6, 9],
  ];
  for (const [fx, fy, fw] of fingers) {
    canvas.rect(x + fx, y + fy, fw, 24, "skin");
    canvas.rect(x + fx, y + fy, fw, 4, "skinLight");
    canvas.rect(x + fx, y + fy, 2, 24, "skinDark");
    canvas.rect(x + fx + fw - 2, y + fy + 2, 2, 20, "skinDark");
  }
  // Thumb folded across the lower knuckles.
  canvas.rect(x + 10, y + 24, 28, 10, "skinLight");
  canvas.rect(x + 10, y + 31, 28, 3, "skinDark");
  canvas.rect(x + 36, y + 22, 6, 8, "skin");
  // Armored knuckle plate.
  canvas.rect(x + 12, y + 4, 24, 4, "steelDark");
  canvas.rect(x + 14, y + 5, 20, 1, "steelHi");
  if (impact) {
    // Punch impact flash at the knuckle line.
    canvas.rect(x + 8, y - 8, 32, 6, "flash");
    canvas.rect(x + 12, y - 12, 24, 8, "white");
    canvas.rect(x + 4, y - 4, 6, 3, "redBright");
    canvas.rect(x + 38, y - 4, 6, 3, "redBright");
    canvas.setPixel(x + 22, y - 14, "flash");
    canvas.setPixel(x + 26, y - 14, "flash");
  }
}

function drawFistIdle() {
  const canvas = createWeaponCanvas();
  drawFistPose(canvas, 0, 0, false);
  return canvas;
}

function drawFistFire(frame) {
  const canvas = createWeaponCanvas();
  if (frame === 0) {
    drawFistPose(canvas, 0, -6, true);
    // Speed lines trailing the extended punch.
    canvas.rect(18, 58, 14, 2, "skinLight");
    canvas.rect(96, 58, 14, 2, "skinLight");
    canvas.rect(24, 68, 18, 2, "flash");
    canvas.rect(86, 68, 18, 2, "flash");
  } else {
    drawFistPose(canvas, 4, -2, false);
    // Follow-through sweep streaks.
    canvas.rect(10, 44, 18, 2, "white");
    canvas.rect(100, 44, 18, 2, "white");
    canvas.rect(16, 54, 12, 2, "skinLight");
    canvas.rect(100, 54, 12, 2, "skinLight");
    canvas.rect(30, 34, 10, 2, "flash");
    canvas.rect(88, 34, 10, 2, "flash");
  }
  return canvas;
}

function drawShotgunBase(canvas, offsetY) {
  const o = offsetY;
  // Forearm sleeve rising from the bottom edge.
  canvas.rect(64, 62 + o, 34, 18 - o, "olive");
  canvas.rect(64, 62 + o, 4, 18 - o, "oliveLight");
  canvas.rect(94, 62 + o, 4, 18 - o, "oliveDark");
  canvas.rect(66, 65 + o, 30, 3, "steelDark");
  // Hands wrapped around the fore-end.
  canvas.rect(52, 48 + o, 32, 18, "skin");
  canvas.rect(52, 62 + o, 32, 4, "skinDark");
  canvas.rect(54, 49 + o, 8, 8, "skinLight");
  canvas.rect(70, 49 + o, 8, 8, "skinLight");
  // Wooden stock and receiver shoulder.
  canvas.rect(84, 46 + o, 20, 20, "caution");
  canvas.rect(84, 46 + o, 4, 20, "flash");
  canvas.rect(84, 62 + o, 20, 4, "steelDark");
  canvas.rect(88, 44 + o, 16, 6, "steelDark");
  // Receiver with a dark ejection port.
  canvas.rect(38, 34 + o, 34, 14, "steelDark");
  canvas.rect(40, 35 + o, 30, 3, "steelMid");
  canvas.rect(44, 40 + o, 20, 5, "gunmetal");
  // Ribbed pump under the barrels.
  canvas.rect(44, 30 + o, 24, 8, "steelMid");
  for (let x = 46; x < 66; x += 4) {
    canvas.rect(x, 31 + o, 2, 6, "steelDark");
  }
  canvas.rect(44, 30 + o, 24, 1, "steelHi");
  // Twin barrels rising to the muzzle.
  canvas.rect(48, 6 + o, 18, 24, "steelMid");
  canvas.rect(48, 6 + o, 2, 24, "steelHi");
  canvas.rect(64, 6 + o, 2, 24, "steelDark");
  canvas.rect(56, 6 + o, 2, 24, "steelDark");
  canvas.rect(46, 4 + o, 22, 4, "gunmetal");
  canvas.rect(48, 5 + o, 7, 2, "steelHi");
  canvas.rect(57, 5 + o, 7, 2, "steelDark");
}

function drawShotgunIdle() {
  const canvas = createWeaponCanvas();
  drawShotgunBase(canvas, 0);
  return canvas;
}

function drawShotgunFire(frame) {
  const canvas = createWeaponCanvas();
  if (frame === 0) {
    drawShotgunBase(canvas, 0);
    // Double-barrel muzzle blast.
    canvas.rect(44, 0, 26, 10, "flash");
    canvas.rect(48, 0, 18, 14, "white");
    canvas.rect(36, 2, 42, 5, "flash");
    canvas.rect(40, 1, 34, 8, "white");
    canvas.rect(34, 4, 4, 2, "redBright");
    canvas.rect(78, 4, 4, 2, "redBright");
    canvas.setPixel(47, 0, "flash");
    canvas.setPixel(67, 0, "flash");
  } else {
    // Recoil frame: the gun kicks down and a spent shell is ejected.
    drawShotgunBase(canvas, 4);
    canvas.rect(50, 6, 14, 6, "flash");
    canvas.rect(53, 3, 8, 7, "white");
    canvas.rect(46, 9, 22, 3, "flash");
    canvas.rect(78, 30, 3, 7, "red");
    canvas.rect(78, 36, 3, 2, "caution");
    canvas.setPixel(82, 26, "flash");
  }
  return canvas;
}

// --- Pickup sprites -------------------------------------------------------

const PICKUP_SIZE = 32;

function createPickupCanvas() {
  return createCanvas(PICKUP_SIZE, PICKUP_SIZE);
}

function drawMedkitPickup(large) {
  const canvas = createPickupCanvas();
  const w = large ? 26 : 20;
  const h = large ? 22 : 16;
  const x = Math.floor((PICKUP_SIZE - w) / 2);
  const y = Math.floor((PICKUP_SIZE - h) / 2) + 1;
  // Case body with a beveled lid and a carry handle.
  canvas.rect(x, y, w, h, "white");
  canvas.rect(x, y, w, 3, "flash");
  canvas.rect(x, y + h - 3, w, 3, "steelLight");
  canvas.rect(x, y, 2, h, "flash");
  canvas.rect(x + w - 2, y, 2, h, "steelDark");
  canvas.frame(x, y, w, h, "steelDark");
  canvas.rect(x + Math.floor(w / 2) - 4, y - 3, 8, 3, "steelDark");
  canvas.rect(x + Math.floor(w / 2) - 2, y - 2, 4, 1, "steelHi");
  // Red cross.
  const cx = x + Math.floor(w / 2);
  const cy = y + Math.floor(h / 2) + 1;
  const arm = large ? 6 : 5;
  const thick = large ? 4 : 3;
  canvas.rect(cx - thick, cy - arm, thick * 2, arm * 2, "red");
  canvas.rect(cx - arm, cy - thick, arm * 2, thick * 2, "red");
  canvas.rect(cx - thick + 1, cy - arm + 1, thick, arm * 2 - 2, "redBright");
  canvas.rect(cx - arm + 1, cy - thick + 1, arm * 2 - 2, thick - 1, "redBright");
  return canvas;
}

function drawBulletsPickup() {
  const canvas = createPickupCanvas();
  // Brass cartridges standing behind an open ammo box.
  for (let i = 0; i < 3; i += 1) {
    const x = 10 + i * 5;
    canvas.rect(x, 5, 4, 11, "caution");
    canvas.rect(x, 5, 4, 2, "flash");
    canvas.rect(x, 14, 4, 2, "steelDark");
  }
  canvas.rect(4, 15, 24, 13, "oliveDark");
  canvas.rect(5, 16, 22, 6, "olive");
  canvas.rect(5, 16, 22, 1, "oliveLight");
  canvas.rect(5, 22, 22, 2, "shadow");
  canvas.rect(4, 15, 24, 1, "steelDark");
  canvas.rect(6, 25, 20, 2, "oliveLight");
  canvas.rect(9, 18, 14, 3, "caution");
  canvas.rect(10, 19, 12, 1, "flash");
  return canvas;
}

function drawShellsPickup() {
  const canvas = createPickupCanvas();
  for (let i = 0; i < 3; i += 1) {
    const x = 7 + i * 7;
    canvas.rect(x, 8, 5, 16, "red");
    canvas.rect(x, 8, 5, 3, "redBright");
    canvas.rect(x + 1, 12, 3, 8, "redDark");
    canvas.rect(x, 22, 5, 4, "caution");
    canvas.rect(x, 25, 5, 1, "flash");
    canvas.setPixel(x + 2, 7, "white");
  }
  canvas.rect(4, 26, 24, 2, "shadow");
  return canvas;
}

function drawShotgunPickup() {
  const canvas = createPickupCanvas();
  // Barrel with muzzle.
  canvas.rect(4, 10, 18, 5, "steelMid");
  canvas.rect(4, 10, 18, 1, "steelHi");
  canvas.rect(4, 14, 18, 1, "steelDark");
  canvas.rect(2, 9, 4, 6, "gunmetal");
  canvas.rect(2, 10, 2, 1, "steelHi");
  // Ribbed pump.
  canvas.rect(8, 15, 10, 4, "caution");
  canvas.rect(8, 15, 10, 1, "flash");
  for (let x = 9; x < 18; x += 3) {
    canvas.rect(x, 16, 1, 2, "steelDark");
  }
  // Receiver, trigger guard, and wooden stock.
  canvas.rect(21, 9, 8, 8, "steelDark");
  canvas.rect(22, 10, 6, 3, "steelMid");
  canvas.rect(24, 12, 4, 6, "gunmetal");
  canvas.rect(22, 15, 5, 3, "shadow");
  canvas.rect(27, 10, 4, 12, "caution");
  canvas.rect(27, 10, 1, 12, "flash");
  canvas.rect(4, 24, 24, 2, "shadow");
  return canvas;
}

// --- Minimal deterministic PNG encoder (8-bit RGBA, filter None) ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, "ascii");
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function encodePng(canvas) {
  const { width, height, pixels } = canvas;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter type None
    Buffer.from(pixels.buffer, pixels.byteOffset + y * stride, stride).copy(
      raw,
      y * (stride + 1) + 1,
    );
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- Atlas manifest --------------------------------------------------------

const TEXTURES = [
  {
    id: "wall-panel",
    kind: "wall",
    file: "textures/wall-panel.png",
    canvas: drawWallPanel(),
  },
  {
    id: "floor-plate",
    kind: "floor",
    file: "textures/floor-plate.png",
    canvas: drawFloorPlate(),
  },
  {
    id: "ceiling-panel",
    kind: "ceiling",
    file: "textures/ceiling-panel.png",
    canvas: drawCeilingPanel(),
  },
  {
    id: "exit-switch",
    kind: "exit",
    file: "textures/exit-switch.png",
    canvas: drawExitSwitch(),
  },
];

function spriteEntry(id, kind, subject, frame, canvas) {
  return {
    id,
    kind,
    subject,
    frame,
    file: `sprites/${id}.png`,
    canvas,
  };
}

const SPRITES = [
  spriteEntry("soldier-idle-0", "enemy", "soldier", "idle-0", drawSoldierIdle()),
  spriteEntry("soldier-chase-0", "enemy", "soldier", "chase-0", drawSoldierChase(0)),
  spriteEntry("soldier-chase-1", "enemy", "soldier", "chase-1", drawSoldierChase(1)),
  spriteEntry("soldier-attack-0", "enemy", "soldier", "attack-0", drawSoldierAttack()),
  spriteEntry("soldier-pain-0", "enemy", "soldier", "pain-0", drawSoldierPain()),
  spriteEntry("soldier-death-0", "enemy", "soldier", "death-0", drawSoldierDeath(0)),
  spriteEntry("soldier-death-1", "enemy", "soldier", "death-1", drawSoldierDeath(1)),
  spriteEntry("soldier-death-2", "enemy", "soldier", "death-2", drawSoldierDeath(2)),
  spriteEntry("soldier-death-3", "enemy", "soldier", "death-3", drawSoldierDeath(3)),
  spriteEntry("imp-idle-0", "enemy", "imp", "idle-0", drawImpIdle()),
  spriteEntry("imp-chase-0", "enemy", "imp", "chase-0", drawImpChase(0)),
  spriteEntry("imp-chase-1", "enemy", "imp", "chase-1", drawImpChase(1)),
  spriteEntry("imp-attack-0", "enemy", "imp", "attack-0", drawImpAttack()),
  spriteEntry("imp-pain-0", "enemy", "imp", "pain-0", drawImpPain()),
  spriteEntry("imp-death-0", "enemy", "imp", "death-0", drawImpDeath(0)),
  spriteEntry("imp-death-1", "enemy", "imp", "death-1", drawImpDeath(1)),
  spriteEntry("imp-death-2", "enemy", "imp", "death-2", drawImpDeath(2)),
  spriteEntry("imp-death-3", "enemy", "imp", "death-3", drawImpDeath(3)),
  spriteEntry("demon-idle-0", "enemy", "demon", "idle-0", drawDemonIdle()),
  spriteEntry("demon-chase-0", "enemy", "demon", "chase-0", drawDemonChase(0)),
  spriteEntry("demon-chase-1", "enemy", "demon", "chase-1", drawDemonChase(1)),
  spriteEntry("demon-attack-0", "enemy", "demon", "attack-0", drawDemonAttack()),
  spriteEntry("demon-pain-0", "enemy", "demon", "pain-0", drawDemonPain()),
  spriteEntry("demon-death-0", "enemy", "demon", "death-0", drawDemonDeath(0)),
  spriteEntry("demon-death-1", "enemy", "demon", "death-1", drawDemonDeath(1)),
  spriteEntry("demon-death-2", "enemy", "demon", "death-2", drawDemonDeath(2)),
  spriteEntry("demon-death-3", "enemy", "demon", "death-3", drawDemonDeath(3)),
  spriteEntry("fireball-0", "projectile", "fireball", "0", drawFireball()),
  spriteEntry("fist-idle", "weapon", "fist", "idle", drawFistIdle()),
  spriteEntry("fist-fire-0", "weapon", "fist", "fire-0", drawFistFire(0)),
  spriteEntry("fist-fire-1", "weapon", "fist", "fire-1", drawFistFire(1)),
  spriteEntry("pistol-idle", "weapon", "pistol", "idle", drawPistolIdle()),
  spriteEntry("pistol-fire-0", "weapon", "pistol", "fire-0", drawPistolFire(0)),
  spriteEntry("pistol-fire-1", "weapon", "pistol", "fire-1", drawPistolFire(1)),
  spriteEntry("shotgun-idle", "weapon", "shotgun", "idle", drawShotgunIdle()),
  spriteEntry("shotgun-fire-0", "weapon", "shotgun", "fire-0", drawShotgunFire(0)),
  spriteEntry("shotgun-fire-1", "weapon", "shotgun", "fire-1", drawShotgunFire(1)),
  spriteEntry(
    "pickup-medkit-small",
    "pickup",
    "medkit-small",
    "idle",
    drawMedkitPickup(false),
  ),
  spriteEntry(
    "pickup-medkit-large",
    "pickup",
    "medkit-large",
    "idle",
    drawMedkitPickup(true),
  ),
  spriteEntry("pickup-bullets", "pickup", "bullets", "idle", drawBulletsPickup()),
  spriteEntry("pickup-shells", "pickup", "shells", "idle", drawShellsPickup()),
  spriteEntry("pickup-shotgun", "pickup", "shotgun", "idle", drawShotgunPickup()),
];

const ROLES = {
  wall: "wall-panel",
  floor: "floor-plate",
  ceiling: "ceiling-panel",
  exit: "exit-switch",
};

function metadataSource() {
  const paletteLines = Object.entries(PALETTE)
    .map(([name, hex]) => `  { name: ${JSON.stringify(name)}, hex: ${JSON.stringify(hex)} },`)
    .join("\n");
  const textureLines = TEXTURES.map(
    (texture) =>
      `  { id: ${JSON.stringify(texture.id)}, kind: ${JSON.stringify(texture.kind)}, file: ${JSON.stringify(texture.file)}, width: ${texture.canvas.width}, height: ${texture.canvas.height} },`,
  ).join("\n");
  const spriteLines = SPRITES.map(
    (sprite) =>
      `  { id: ${JSON.stringify(sprite.id)}, kind: ${JSON.stringify(sprite.kind)}, subject: ${JSON.stringify(sprite.subject)}, frame: ${JSON.stringify(sprite.frame)}, file: ${JSON.stringify(sprite.file)}, width: ${sprite.canvas.width}, height: ${sprite.canvas.height} },`,
  ).join("\n");

  return `// Generated by scripts/generate-assets.mjs. Do not edit by hand.
// Run \`npm run generate:assets\` after changing the generator.

export interface PaletteEntry {
  readonly name: string;
  readonly hex: string;
}

export interface AtlasTextureEntry {
  readonly id: string;
  readonly kind: "wall" | "floor" | "ceiling" | "exit";
  readonly file: string;
  readonly width: number;
  readonly height: number;
}

export interface AtlasSpriteEntry {
  readonly id: string;
  readonly kind: "enemy" | "weapon" | "pickup" | "projectile";
  readonly subject: string;
  readonly frame: string;
  readonly file: string;
  readonly width: number;
  readonly height: number;
}

/** Limited shared palette for all generated pixel art. */
export const ATLAS_PALETTE: readonly PaletteEntry[] = [
${paletteLines}
];

/**
 * Generated texture manifest. Future tickets extend this ID-keyed list with
 * the Exit switch texture.
 */
export const ATLAS_TEXTURES: readonly AtlasTextureEntry[] = [
${textureLines}
];

/**
 * Generated sprite-frame manifest. Sprites share the Texture shape with
 * world textures; future enemies, Pickups, projectiles, and Weapons append
 * entries here without changing the renderer.
 */
export const ATLAS_SPRITES: readonly AtlasSpriteEntry[] = [
${spriteLines}
];

/** Texture IDs the renderer uses for the solid world surfaces. */
export const ATLAS_ROLES = {
  wall: ${JSON.stringify(ROLES.wall)},
  floor: ${JSON.stringify(ROLES.floor)},
  ceiling: ${JSON.stringify(ROLES.ceiling)},
  exit: ${JSON.stringify(ROLES.exit)},
} as const;
`;
}

function main() {
  mkdirSync(TEXTURES_DIR, { recursive: true });
  mkdirSync(SPRITES_DIR, { recursive: true });
  for (const texture of TEXTURES) {
    const outputPath = join(ASSETS_DIR, texture.file);
    writeFileSync(outputPath, encodePng(texture.canvas));
  }
  for (const sprite of SPRITES) {
    const outputPath = join(ASSETS_DIR, sprite.file);
    writeFileSync(outputPath, encodePng(sprite.canvas));
  }
  writeFileSync(join(ASSETS_DIR, "atlas.ts"), metadataSource(), "utf8");
  console.log(
    `Generated ${TEXTURES.length} textures, ${SPRITES.length} sprites, and src/assets/atlas.ts`,
  );
}

main();
