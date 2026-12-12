/**
 * Per-IP limits for routes that are easy to abuse, used with @Throttle.
 * Everything else gets the default from ThrottlerModule in app.module.ts (120 a minute).
 */
export const RATE_LIMITS = {
  /** New guest accounts: plenty for reinstalls, too few to farm accounts. */
  guestSignup: { default: { limit: 5, ttl: 60 * 60_000 } },
  /** Live name checks while typing (the app waits 450 ms between keystrokes). */
  nameCheck: { default: { limit: 40, ttl: 60_000 } },
  /** Registering a hero. */
  createHero: { default: { limit: 10, ttl: 60_000 } },
  /** Deleting and restoring heroes. */
  manageHero: { default: { limit: 20, ttl: 60_000 } },
  /** Starting and finishing fights (a fight lasts 10+ seconds). */
  battles: { default: { limit: 30, ttl: 60_000 } },
};
