export interface Settings {
  /** Multiplier of the baseline mouse yaw speed. */
  readonly mouseSensitivity: number;
  readonly masterVolume: number;
}

export const SETTINGS_KEY = "web-doom.settings.v1";
export const DEFAULT_SETTINGS: Settings = Object.freeze({
  mouseSensitivity: 1,
  masterVolume: 1,
});

function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
    ? value
    : fallback;
}

/** Validate fields independently so one broken setting does not discard the other. */
export function validateSettings(value: unknown): Settings {
  const record = typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  return Object.freeze({
    mouseSensitivity: numberInRange(record.mouseSensitivity, 0.25, 3, DEFAULT_SETTINGS.mouseSensitivity),
    masterVolume: numberInRange(record.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume),
  });
}

export function parseSettings(text: string | null): Settings {
  try {
    return validateSettings(text === null ? null : JSON.parse(text));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function loadSettings(): Settings {
  try {
    return parseSettings(localStorage.getItem(SETTINGS_KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Settings still apply for this page when storage is disabled or full.
  }
}
