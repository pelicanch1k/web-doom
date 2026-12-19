import "./style.css";

import type { FrameAssets } from "../frame/assets";
import { renderFrame } from "../frame/renderer";
import { TECH_BASE_LEVEL } from "../levels/tech-base";
import type { DomainEvent } from "../session/events";
import {
  createSession,
  type InputFrame,
  type Session,
  type WeaponKind,
} from "../session/session";
import { loadGeneratedAssets } from "./loadGeneratedAssets";
import { GameAudio } from "./audio";
import { loadSettings, saveSettings, validateSettings } from "./settings";

const VIEW_WIDTH = 320;
const VIEW_HEIGHT = 200;
const TICK_MS = 1000 / 60;
const MAX_FRAME_MS = 250;
/** Radians of yaw per pixel of horizontal mouse movement. */
const MOUSE_SENSITIVITY = 0.0024;

const WEAPON_LABELS: Readonly<Record<WeaponKind, string>> = {
  fist: "Fist",
  pistol: "Pistol",
  shotgun: "Shotgun",
};

type Screen = "title" | "controls" | "playing" | "paused" | "dead" | "victory";

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`Missing required element #${id}`);
  }
  return element as T;
}

const app = byId<HTMLDivElement>("app");
const canvas = byId<HTMLCanvasElement>("game");
const titleScreen = byId<HTMLElement>("title-screen");
const controlsScreen = byId<HTMLElement>("controls-screen");
const pauseScreen = byId<HTMLElement>("pause-screen");
const deathScreen = byId<HTMLElement>("death-screen");
const deathSummary = byId<HTMLElement>("death-summary");
const victoryScreen = byId<HTMLElement>("victory-screen");
const victorySummary = byId<HTMLElement>("victory-summary");
const runError = byId<HTMLElement>("run-error");
const startButton = byId<HTMLButtonElement>("start-button");
const retryAssetsButton = byId<HTMLButtonElement>("retry-assets-button");
const pointerHint = byId<HTMLElement>("pointer-hint");
const hurtFlash = byId<HTMLDivElement>("hurt-flash");
const hudHealth = byId<HTMLElement>("hud-health");
const hudWeapon = byId<HTMLElement>("hud-weapon");
const hudAmmo = byId<HTMLElement>("hud-ammo");

const context = canvas.getContext("2d", { alpha: false });
if (context === null) {
  throw new Error("Canvas 2D rendering is not available");
}
const viewContext: CanvasRenderingContext2D = context;
viewContext.imageSmoothingEnabled = false;

canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

let assets: FrameAssets | null = null;
let settings = loadSettings();
const audio = new GameAudio(settings.masterVolume);

function syncSettingsControls(): void {
  for (const prefix of ["title", "pause"]) {
    byId<HTMLInputElement>(`${prefix}-sensitivity`).value = String(settings.mouseSensitivity);
    byId<HTMLOutputElement>(`${prefix}-sensitivity-value`).value = `${settings.mouseSensitivity.toFixed(2)}×`;
    byId<HTMLInputElement>(`${prefix}-volume`).value = String(settings.masterVolume);
    byId<HTMLOutputElement>(`${prefix}-volume-value`).value = `${Math.round(settings.masterVolume * 100)}%`;
  }
}

for (const prefix of ["title", "pause"]) {
  for (const name of ["sensitivity", "volume"]) {
    byId<HTMLInputElement>(`${prefix}-${name}`).addEventListener("input", (event) => {
      const value = Number((event.currentTarget as HTMLInputElement).value);
      settings = validateSettings({
        ...settings,
        [name === "sensitivity" ? "mouseSensitivity" : "masterVolume"]: value,
      });
      audio.setVolume(settings.masterVolume);
      saveSettings(settings);
      syncSettingsControls();
    });
  }
  byId<HTMLInputElement>(`${prefix}-volume`).addEventListener("change", () => {
    audio.play({ type: "weapon-switched", weapon: "pistol" });
  });
}
syncSettingsControls();

// Capture runs before Start/Resume handlers; audio is never unlocked by a timer.
for (const type of ["pointerdown", "keydown"] as const) {
  window.addEventListener(type, (event) => {
    if (event.isTrusted) audio.unlock();
  }, { capture: true });
}
const keys = new Set<string>();
const movementKeys = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
  "KeyQ",
  "KeyC",
]);

let screen: Screen = "title";
let session: Session | null = null;
let pendingTurn = 0;
let fireHeld = false;
let fireQueued = false;
let useQueued = false;
let pendingSelectWeapon: WeaponKind | null = null;
let lastTime = performance.now();
let accumulator = 0;

function setScreen(next: Screen): void {
  screen = next;
  app.dataset.screen = next;
  titleScreen.classList.toggle("hidden", next !== "title");
  controlsScreen.classList.toggle("hidden", next !== "controls");
  pauseScreen.classList.toggle("hidden", next !== "paused");
  deathScreen.classList.toggle("hidden", next !== "dead");
  victoryScreen.classList.toggle("hidden", next !== "victory");
}

function updateHud(): void {
  if (session === null) {
    return;
  }
  const { player } = session.snapshot();
  hudHealth.textContent = String(Math.max(0, Math.round(player.health)));
  hudWeapon.textContent = WEAPON_LABELS[player.weapon];
  if (player.weapon === "fist") {
    hudAmmo.textContent = "∞";
  } else if (player.weapon === "pistol") {
    hudAmmo.textContent = String(player.ammo.bullets);
  } else {
    hudAmmo.textContent = String(player.ammo.shells);
  }
}

function flashHurt(): void {
  hurtFlash.classList.remove("active");
  // Force a reflow so rapid hits retrigger the CSS animation.
  void hurtFlash.offsetWidth;
  hurtFlash.classList.add("active");
}

function drawView(): void {
  if (session === null || assets === null) {
    return;
  }
  const frame = renderFrame(session.snapshot(), assets, {
    width: VIEW_WIDTH,
    height: VIEW_HEIGHT,
  });
  viewContext.imageSmoothingEnabled = false;
  viewContext.putImageData(new ImageData(frame.pixels, frame.width, frame.height), 0, 0);
  updateHud();
}

function showPointerFallback(): void {
  if (screen === "playing") pointerHint.classList.remove("hidden");
}

function requestPointerLock(): void {
  if (document.pointerLockElement === canvas) {
    return;
  }
  try {
    const result: unknown = canvas.requestPointerLock();
    if (result instanceof Promise) {
      void result.catch(showPointerFallback);
    }
  } catch {
    showPointerFallback();
  }
}

function releasePointerLock(): void {
  if (document.pointerLockElement === canvas) {
    document.exitPointerLock();
  }
}

function clearInput(): void {
  keys.clear();
  pendingTurn = 0;
  fireHeld = false;
  fireQueued = false;
  useQueued = false;
  pendingSelectWeapon = null;
}

function syncClock(): void {
  accumulator = 0;
  lastTime = performance.now();
}

function startRun(): void {
  if (assets === null) return;
  let nextSession: Session;
  try {
    nextSession = createSession(TECH_BASE_LEVEL);
  } catch (error: unknown) {
    clearInput();
    session = null;
    releasePointerLock();
    runError.textContent =
      error instanceof Error ? error.message : "Invalid Level data";
    runError.classList.remove("hidden");
    setScreen("title");
    return;
  }
  runError.textContent = "";
  runError.classList.add("hidden");
  session = nextSession;
  clearInput();
  hurtFlash.classList.remove("active");
  syncClock();
  setScreen("playing");
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  drawView();
  requestPointerLock();
}

function pauseRun(): void {
  if (screen !== "playing") {
    return;
  }
  clearInput();
  setScreen("paused");
  releasePointerLock();
}

function resumeRun(): void {
  if (screen !== "paused") {
    return;
  }
  syncClock();
  setScreen("playing");
  requestPointerLock();
}

function returnToTitle(): void {
  clearInput();
  session = null;
  releasePointerLock();
  setScreen("title");
}

function handleDeath(): void {
  if (screen !== "playing" || session === null) {
    return;
  }
  const snapshot = session.snapshot();
  clearInput();
  updateHud();
  deathSummary.textContent = `${snapshot.kills} / ${snapshot.totalEnemies} kills · ${snapshot.elapsed.toFixed(1)}s survived`;
  setScreen("dead");
  releasePointerLock();
}

function handleVictory(): void {
  if (screen !== "playing" || session === null) {
    return;
  }
  const snapshot = session.snapshot();
  clearInput();
  updateHud();
  victorySummary.textContent = `${snapshot.kills} / ${snapshot.totalEnemies} kills · ${snapshot.elapsed.toFixed(1)}s elapsed`;
  setScreen("victory");
  releasePointerLock();
}

function buildInput(
  turn: number,
  use: boolean,
  selectWeapon: WeaponKind | null,
): InputFrame {
  const forward =
    (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
    (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
  const strafe =
    (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
    (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);

  const frame: InputFrame = {
    forward,
    strafe,
    run: keys.has("ShiftLeft") || keys.has("ShiftRight"),
    turn: turn + ((keys.has("KeyC") ? 1 : 0) - (keys.has("KeyQ") ? 1 : 0)) * 2.4 / 60,
    fire: fireHeld || fireQueued,
    use,
  };
  if (selectWeapon !== null) {
    return { ...frame, selectWeapon };
  }
  return frame;
}

function animationLoop(now: number): void {
  requestAnimationFrame(animationLoop);

  if (screen !== "playing" || session === null) {
    return;
  }

  const delta = Math.min(Math.max(now - lastTime, 0), MAX_FRAME_MS);
  lastTime = now;
  accumulator += delta;

  if (accumulator >= TICK_MS) {
    const firstTurn = pendingTurn;
    const firstUse = useQueued;
    const firstSelect = pendingSelectWeapon;
    pendingTurn = 0;
    useQueued = false;
    pendingSelectWeapon = null;

    const events: DomainEvent[] = [];
    let firstTick = true;
    while (accumulator >= TICK_MS) {
      events.push(
        ...session.tick(
          buildInput(
            firstTick ? firstTurn : 0,
            firstTick ? firstUse : false,
            firstTick ? firstSelect : null,
          ),
        ),
      );
      fireQueued = false;
      firstTick = false;
      accumulator -= TICK_MS;
    }

    for (const event of events) {
      audio.play(event);
      if (event.type === "player-hurt") {
        flashHurt();
      }
    }
    if (session.snapshot().status === "victory") {
      handleVictory();
    } else if (session.snapshot().status === "dead") {
      handleDeath();
    }
  }

  drawView();
}

byId<HTMLButtonElement>("start-button").addEventListener("click", startRun);
byId<HTMLButtonElement>("controls-button").addEventListener("click", () => {
  setScreen("controls");
});
byId<HTMLButtonElement>("controls-back-button").addEventListener("click", () => {
  setScreen("title");
});
byId<HTMLButtonElement>("resume-button").addEventListener("click", resumeRun);
byId<HTMLButtonElement>("restart-button").addEventListener("click", startRun);
byId<HTMLButtonElement>("title-button").addEventListener("click", returnToTitle);
byId<HTMLButtonElement>("retry-button").addEventListener("click", startRun);
byId<HTMLButtonElement>("death-title-button").addEventListener("click", returnToTitle);
byId<HTMLButtonElement>("play-again-button").addEventListener("click", startRun);
byId<HTMLButtonElement>("victory-title-button").addEventListener("click", returnToTitle);

window.addEventListener("keydown", (event) => {
  if (event.code === "Escape") {
    if (screen === "playing") {
      event.preventDefault();
      pauseRun();
    } else if (screen === "controls") {
      event.preventDefault();
      setScreen("title");
    }
    return;
  }

  if (screen === "title") {
    if (
      (event.code === "Enter" || event.code === "Space") &&
      document.activeElement === document.body
    ) {
      event.preventDefault();
      startRun();
    }
    return;
  }

  if (screen !== "playing") {
    return;
  }

  if (movementKeys.has(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  } else if (event.code === "KeyE" && !event.repeat) {
    event.preventDefault();
    useQueued = true;
  } else if (event.code === "Digit1" && !event.repeat) {
    event.preventDefault();
    pendingSelectWeapon = "fist";
  } else if (event.code === "Digit2" && !event.repeat) {
    event.preventDefault();
    pendingSelectWeapon = "pistol";
  } else if (event.code === "Digit3" && !event.repeat) {
    event.preventDefault();
    pendingSelectWeapon = "shotgun";
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

window.addEventListener("blur", () => {
  clearInput();
  pauseRun();
});

document.addEventListener("mousemove", (event) => {
  if (screen !== "playing") return;
  // Without Pointer Lock, mouse look works while the cursor is over the view.
  if (document.pointerLockElement !== canvas && event.target !== canvas) return;
  pendingTurn += event.movementX * MOUSE_SENSITIVITY * settings.mouseSensitivity;
});

canvas.addEventListener("mousedown", (event) => {
  if (screen !== "playing" || event.button !== 0) {
    return;
  }
  requestPointerLock();
  fireHeld = true;
  fireQueued = true;
  event.preventDefault();
});

window.addEventListener("mouseup", (event) => {
  if (event.button === 0) {
    fireHeld = false;
  }
});

canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

document.addEventListener("pointerlockerror", showPointerFallback);
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === canvas) {
    pointerHint.classList.add("hidden");
    if (screen !== "playing") releasePointerLock();
  }
  if (screen === "playing" && document.pointerLockElement !== canvas) {
    pauseRun();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && screen === "playing") {
    pauseRun();
  }
});

async function loadAssets(): Promise<void> {
  startButton.disabled = true;
  startButton.textContent = "Loading…";
  retryAssetsButton.classList.add("hidden");
  runError.classList.add("hidden");
  try {
    assets = await loadGeneratedAssets();
    startButton.disabled = false;
    startButton.textContent = "Start";
  } catch {
    startButton.textContent = "Start";
    runError.textContent = "Could not load game artwork. Retry loading to start.";
    runError.classList.remove("hidden");
    retryAssetsButton.classList.remove("hidden");
  }
}

retryAssetsButton.addEventListener("click", () => { void loadAssets(); });
setScreen("title");
void loadAssets();
requestAnimationFrame(animationLoop);
