import { setTimeout as sleep } from "node:timers/promises";

const TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 3;

// Waits up to this long happen during the run; longer ones end the lookup
const MAX_WAIT_MS = 60_000;

// When a source says to slow down but not for how long
const DEFAULT_PAUSE_MS = 60_000;

// Least time between two requests to a host, to stay under its published limit
const DEFAULT_SPACING_MS = 1000;
const SPACING_MS: Record<string, number> = {
  "api.crossref.org": 250, // 5 a second
  "api.datacite.org": 650, // 500 per 5 minutes
  "api.github.com": 250, // by the hour, which its headers keep track of
  "api.openalex.org": 250, // single works are free; 100 a second
  "gitlab.com": 250, // 400 to 500 a minute
  "packages.ecosyste.ms": 750, // 5,000 an hour
  "www.ebi.ac.uk": 250, // Europe PMC, 10 a second
  "www.wikidata.org": 500, // no fixed limit, asks for one at a time
};

// ecosyste.ms and Zenodo turn away clients that don't say what they are
const USER_AGENT = "identifier-metrics-scraper/1.0";

/** The source wants no more requests before `retryAt` */
export class RateLimitError extends Error {
  constructor(
    host: string,
    readonly retryAt: Date,
  ) {
    super(`${host} rate limit reached until ${retryAt.toISOString()}`);
    this.name = "RateLimitError";
  }
}

// By host, the time before which nothing may be sent
const nextRequestAt = new Map<string, number>();

const holdUntil = (host: string, time: number) =>
  nextRequestAt.set(host, Math.max(time, nextRequestAt.get(host) ?? 0));

/** Wait for the host's turn, or throw when that takes too long */
const waitForTurn = async (host: string) => {
  const now = Date.now();
  const turn = Math.max(now, nextRequestAt.get(host) ?? 0);

  if (turn - now > MAX_WAIT_MS) {
    throw new RateLimitError(host, new Date(turn));
  }

  // Taken before waiting, so simultaneous requests get different turns
  nextRequestAt.set(host, turn + (SPACING_MS[host] ?? DEFAULT_SPACING_MS));
  await sleep(turn - now);
};

/** Seconds from now, or a date; undefined when absent or unreadable */
const parseRetryAfter = (value: string | null): number | undefined => {
  if (!value) {
    return undefined;
  }

  const seconds = Number(value);
  const time = Number.isNaN(seconds)
    ? Date.parse(value)
    : Date.now() + seconds * 1000;

  return Number.isNaN(time) ? undefined : time;
};

/** When the limit resets, if the headers say that it is used up */
const parseReset = (headers: Headers): number | undefined => {
  const header = (name: string) =>
    headers.get(`x-ratelimit-${name}`) ?? headers.get(`ratelimit-${name}`);

  const reset = Number(header("reset") ?? NaN);

  if (header("remaining") !== "0" || Number.isNaN(reset)) {
    return undefined;
  }

  // GitHub and GitLab send a Unix time, others the seconds left. One second
  // extra, as the reset is rounded down.
  return (reset > 1e9 ? reset * 1000 : Date.now() + reset * 1000) + 1000;
};

/** GitHub uses 403 for both its rate limits and denied access */
const isRateLimited = async (response: Response): Promise<boolean> =>
  response.status === 429 ||
  (response.status === 403 &&
    (response.headers.has("retry-after") ||
      parseReset(response.headers) !== undefined ||
      /rate limit/i.test(await response.text())));

/**
 * Every scraper's requests go through here, so that they respect the source's
 * rate limit: requests to a host are spaced out, and held back once it says
 * that the limit is reached.
 *
 * @returns the parsed body, or null when the source answers 404
 * @throws RateLimitError when the limit takes more than a minute to reset
 */
export const getJson = async <T>(
  url: string,
  headers: Record<string, string> = {},
): Promise<T | null> => {
  const { host } = new URL(url);

  for (let attempt = 1; ; attempt += 1) {
    await waitForTurn(host);

    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
        ...headers,
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const reset = parseReset(response.headers);

    if (await isRateLimited(response)) {
      const retryAt =
        parseRetryAfter(response.headers.get("retry-after")) ??
        reset ??
        Date.now() + DEFAULT_PAUSE_MS;

      holdUntil(host, retryAt);

      if (attempt === MAX_ATTEMPTS) {
        throw new RateLimitError(host, new Date(retryAt));
      }

      continue;
    }

    // This was the last request allowed, so hold back the next one
    if (reset !== undefined) {
      holdUntil(host, reset);
    }

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`${host} answered ${response.status}`);
    }

    return (await response.json()) as T;
  }
};
