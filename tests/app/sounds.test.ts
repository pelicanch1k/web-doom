import { expect, test } from "vitest";
import { soundForEvent } from "../../src/app/audio";
import type { DomainEvent, EnemyKind, PickupKind, WeaponKind } from "../../src/session/events";

// Contracts for sound coverage and distinct threat cues; no WebAudio mocking.
const weapons: readonly WeaponKind[] = ["fist", "pistol", "shotgun"];
const enemies: readonly EnemyKind[] = ["soldier", "imp", "demon"];
const pickups: readonly PickupKind[] = ["medkit-small", "medkit-large", "bullets", "shells", "shotgun"];
const events: DomainEvent[] = [
  ...weapons.map((weapon): DomainEvent => ({ type: "shot-fired", weapon })),
  { type: "empty-click", weapon: "pistol" },
  { type: "weapon-switched", weapon: "pistol" },
  { type: "weapon-picked-up", weapon: "shotgun" },
  { type: "fist-hit", enemyId: "soldier-1" },
  ...enemies.flatMap((kind): DomainEvent[] => [
    { type: "enemy-alerted", enemyId: `${kind}-1`, kind },
    { type: "enemy-attacked", enemyId: `${kind}-1`, kind },
    { type: "enemy-pain", enemyId: `${kind}-1`, kind },
    { type: "enemy-died", enemyId: `${kind}-1`, kind },
  ]),
  { type: "fireball-launched", fireballId: "fireball-1" },
  { type: "fireball-impacted", fireballId: "fireball-1" },
  ...pickups.map((kind): DomainEvent => ({ type: "pickup-collected", pickupId: "pickup-1", kind })),
  { type: "player-hurt", amount: 8 },
  { type: "player-died" },
  { type: "exit-used" },
];

test("every gameplay cue has its own finite, short synthesizable sound", () => {
  const signatures = new Set<string>();
  for (const event of events) {
    const spec = soundForEvent(event);
    expect(spec.frequency).toBeGreaterThan(0);
    expect(spec.endFrequency).toBeGreaterThan(0);
    expect(spec.duration).toBeGreaterThan(0.005);
    expect(spec.duration).toBeLessThanOrEqual(1);
    expect(spec.noise).toBeGreaterThanOrEqual(0);
    expect(spec.noise).toBeLessThanOrEqual(1);
    signatures.add(JSON.stringify(spec));
  }
  expect(signatures.size).toBe(events.length);
});
