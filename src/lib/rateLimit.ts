interface AttemptRecord {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_STORE_ENTRIES = 500;

const globalForRateLimit = globalThis as typeof globalThis & {
  __epaperLoginAttempts?: Map<string, AttemptRecord>;
};

function getStore(): Map<string, AttemptRecord> {
  if (!globalForRateLimit.__epaperLoginAttempts) {
    globalForRateLimit.__epaperLoginAttempts = new Map<string, AttemptRecord>();
  }
  return globalForRateLimit.__epaperLoginAttempts;
}

function pruneExpired(store: Map<string, AttemptRecord>, now: number): void {
  if (store.size <= MAX_STORE_ENTRIES) return;
  for (const [key, rec] of store) {
    if (now > rec.resetAt) {
      store.delete(key);
    }
  }
}

/** Checks if an IP has exceeded the failed login attempt limit. */
export function checkLoginRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const store = getStore();
  const now = Date.now();
  const record = store.get(ip);

  if (!record || now > record.resetAt) {
    if (record) store.delete(ip);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (record.count >= MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((record.resetAt - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

/** Records a failed login attempt for the given IP. */
export function recordFailedLogin(ip: string): void {
  const store = getStore();
  const now = Date.now();
  pruneExpired(store, now);
  const record = store.get(ip);

  if (!record || now > record.resetAt) {
    store.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    store.set(ip, { count: record.count + 1, resetAt: record.resetAt });
  }
}

/** Clears failed login attempts after a successful sign-in. */
export function clearFailedLogins(ip: string): void {
  getStore().delete(ip);
}
