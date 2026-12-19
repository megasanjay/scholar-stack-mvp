import type { H3Event } from "h3";

const REQUESTS_PER_MINUTE = 120;

/** Call first in every /api/v1 route: they need no account, so limit by IP */
export const limitPublicApi = (event: H3Event) =>
  rateLimit(event, {
    key: `public-api:ip:${getClientIP(event)}`,
    limit: REQUESTS_PER_MINUTE,
    windowMs: 60 * 1000,
  });

/**
 * Let clients and proxies reuse a successful answer for a few minutes. Short,
 * because a collection can be made private. Call once the data is loaded, so
 * errors aren't cached.
 */
export const cachePublicApi = (event: H3Event) =>
  setResponseHeader(event, "Cache-Control", "public, max-age=300");
