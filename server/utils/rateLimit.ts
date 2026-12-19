import type { H3Event } from "h3";

/**
 * Fixed-window, in-memory rate limiter.
 *
 * State lives in this process, so limits are per server instance and reset on
 * restart. If the app is ever scaled horizontally, move the buckets to a shared
 * store (e.g. Redis via `useStorage`) or rate limit at the reverse proxy.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

// Drop expired buckets so the map can't grow without bound
const CLEANUP_INTERVAL_MS = 60 * 1000;
let lastCleanup = Date.now();

function cleanup(now: number) {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;

  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitOptions {
  /** Unique key, e.g. `login:ip:1.2.3.4` */
  key: string;
  /** Maximum requests allowed in the window */
  limit: number;
  /** Window length in milliseconds */
  windowMs: number;
}

/**
 * Count a hit against `key` and throw a 429 once `limit` is exceeded within
 * `windowMs`. Sets a `Retry-After` header on rejection.
 */
export function rateLimit(event: H3Event, options: RateLimitOptions) {
  const { key, limit, windowMs } = options;
  const now = Date.now();

  cleanup(now);

  let bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  bucket.count += 1;

  if (bucket.count > limit) {
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);

    setResponseHeader(event, "Retry-After", retryAfter);

    throw createError({
      statusCode: 429,
      statusMessage: "Too many attempts. Please try again later.",
    });
  }
}

/** Forget a key, e.g. clear the per-email counter after a successful login. */
export function resetRateLimit(key: string) {
  buckets.delete(key);
}

/**
 * The client IP. `X-Forwarded-For` is only read when NUXT_TRUST_PROXY says how
 * many proxies are in front of the app (`true` means one).
 *
 * Each proxy adds the address it saw to the end of the list, so only that many
 * entries from the end can be trusted. Anything before them came from the
 * client, who could put a new address there on every try to dodge the limit.
 */
export function getClientIP(event: H3Event) {
  const { trustProxy } = useRuntimeConfig(event);
  const proxies = Math.max(0, Math.floor(Number(trustProxy)) || 0);

  if (proxies > 0) {
    const addresses = (getRequestHeader(event, "x-forwarded-for") ?? "")
      .split(",")
      .map((address) => address.trim())
      .filter(Boolean);
    const address = addresses.at(-proxies);

    if (address) return address;
  }

  return getRequestIP(event) ?? "unknown";
}
