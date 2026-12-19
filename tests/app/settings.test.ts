import { describe, expect, test } from "vitest";
import { DEFAULT_SETTINGS, parseSettings, validateSettings } from "../../src/app/settings";

describe("settings validation", () => {
  test.each([null, "", "{", "null", "[]", "42", '"settings"', "true"])(
    "uses defaults for absent or corrupt storage: %s", (text) => {
      expect(parseSettings(text)).toEqual(DEFAULT_SETTINGS);
    },
  );

  test("restores valid values, including mute and the range boundaries", () => {
    expect(parseSettings('{"mouseSensitivity":0.25,"masterVolume":0}'))
      .toEqual({ mouseSensitivity: 0.25, masterVolume: 0 });
    expect(validateSettings({ mouseSensitivity: 3, masterVolume: 1 }))
      .toEqual({ mouseSensitivity: 3, masterVolume: 1 });
  });

  test.each([NaN, Infinity, -Infinity, -1, 4, "1", null, undefined])(
    "rejects invalid sensitivity without losing valid volume: %s", (mouseSensitivity) => {
      expect(validateSettings({ mouseSensitivity, masterVolume: 0.35 }))
        .toEqual({ mouseSensitivity: 1, masterVolume: 0.35 });
    },
  );

  test.each([NaN, Infinity, -Infinity, -0.01, 1.01, "0.5", null, undefined])(
    "rejects invalid volume without losing valid sensitivity: %s", (masterVolume) => {
      expect(validateSettings({ mouseSensitivity: 1.75, masterVolume }))
        .toEqual({ mouseSensitivity: 1.75, masterVolume: 1 });
    },
  );
});
