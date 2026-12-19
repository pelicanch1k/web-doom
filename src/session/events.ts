export type WeaponKind = "fist" | "pistol" | "shotgun";
export type EnemyKind = "soldier" | "imp" | "demon";
export type PickupKind =
  | "medkit-small"
  | "medkit-large"
  | "bullets"
  | "shells"
  | "shotgun";

/**
 * Typed notifications emitted by the Session for browser adapters (audio,
 * HUD flashes, tests). Every event is a plain, immutable value.
 */
export type DomainEvent =
  | { readonly type: "shot-fired"; readonly weapon: WeaponKind }
  | { readonly type: "empty-click"; readonly weapon: WeaponKind }
  | { readonly type: "weapon-switched"; readonly weapon: WeaponKind }
  | { readonly type: "weapon-picked-up"; readonly weapon: WeaponKind }
  | { readonly type: "fist-hit"; readonly enemyId: string }
  | { readonly type: "enemy-alerted"; readonly enemyId: string; readonly kind: EnemyKind }
  | { readonly type: "enemy-pain"; readonly enemyId: string; readonly kind: EnemyKind }
  | { readonly type: "enemy-died"; readonly enemyId: string; readonly kind: EnemyKind }
  | { readonly type: "enemy-attacked"; readonly enemyId: string; readonly kind: EnemyKind }
  | { readonly type: "fireball-launched"; readonly fireballId: string }
  | { readonly type: "fireball-impacted"; readonly fireballId: string }
  | { readonly type: "pickup-collected"; readonly pickupId: string; readonly kind: PickupKind }
  | { readonly type: "player-hurt"; readonly amount: number }
  | { readonly type: "player-died" }
  | { readonly type: "exit-used" };
