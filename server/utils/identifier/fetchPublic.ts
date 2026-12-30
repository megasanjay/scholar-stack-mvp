import { lookup } from "node:dns";
import { get as httpGet, type IncomingMessage } from "node:http";
import { get as httpsGet } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
const MAX_BYTES = 1024 * 1024;

const USER_AGENT = "Mozilla/5.0 (compatible; LinkPreview/1.0)";

// Addresses that don't belong to a public website: this machine, its network,
// cloud metadata services, and ranges set aside for documentation or tests
const blockedV4 = new BlockList();

for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  blockedV4.addSubnet(network, prefix, "ipv4");
}

// Public IPv6 is all in 2000::/3. Teredo and 6to4 in it can wrap a private IPv4
const publicV6 = new BlockList();
const blockedV6 = new BlockList();

publicV6.addSubnet("2000::", 3, "ipv6");
blockedV6.addSubnet("2001::", 32, "ipv6");
blockedV6.addSubnet("2001:db8::", 32, "ipv6");
blockedV6.addSubnet("2002::", 16, "ipv6");

export const isPublicAddress = (address: string) => {
  switch (isIP(address)) {
    case 4:
      return !blockedV4.check(address, "ipv4");
    case 6:
      return (
        publicV6.check(address, "ipv6") && !blockedV6.check(address, "ipv6")
      );
    default:
      return false;
  }
};

/**
 * Checks the address that the connection is then made to. Checking the name
 * beforehand would let it resolve to something else the second time.
 */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    const [first] = addresses ?? [];

    if (error || !first) {
      callback(error ?? new Error("No address found"), "", 0);

      return;
    }

    if (!addresses.every(({ address }) => isPublicAddress(address))) {
      callback(new Error("Not a public address"), "", 0);

      return;
    }

    if (options.all) callback(null, addresses);
    else callback(null, first.address, first.family);
  });
};

const isAllowedUrl = ({
  hostname,
  password,
  port,
  protocol,
  username,
}: URL) => {
  // Names go through publicLookup, but a literal address skips it
  const address = hostname.replace(/^\[|\]$/g, "");

  return (
    (protocol === "http:" || protocol === "https:") &&
    !port &&
    !username &&
    !password &&
    (isIP(address) === 0 || isPublicAddress(address))
  );
};

const request = (url: URL, accept: string, signal: AbortSignal) =>
  new Promise<IncomingMessage>((resolve, reject) => {
    const get = url.protocol === "https:" ? httpsGet : httpGet;

    get(
      url,
      {
        // Never reuse a connection that didn't go through publicLookup
        agent: false,
        headers: {
          Accept: accept,
          "Accept-Encoding": "identity",
          "Accept-Language": "en",
          "User-Agent": USER_AGENT,
        },
        lookup: publicLookup,
        signal,
      },
      resolve,
    ).on("error", reject);
  });

const readStart = async (response: IncomingMessage) => {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of response as AsyncIterable<Buffer>) {
    chunks.push(chunk);
    size += chunk.length;

    // Leaving the loop closes the connection
    if (size >= MAX_BYTES) break;
  }

  return Buffer.concat(chunks).subarray(0, MAX_BYTES);
};

/**
 * Fetch an address that a user typed in. Use this, never fetch, for those: it
 * refuses anything that isn't a public website, also after a redirect, so it
 * can't be used to reach the server's own network.
 * @returns the start of the body, or null when it can't be had for any reason
 */
export default async function fetchPublic(link: string, accept: string) {
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  try {
    let url = new URL(link);

    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      if (!isAllowedUrl(url)) return null;

      const response = await request(url, accept, signal);
      const { headers, statusCode = 0 } = response;

      if (statusCode >= 300 && statusCode < 400 && headers.location) {
        response.destroy();
        url = new URL(headers.location, url);

        continue;
      }

      const encoding = headers["content-encoding"] ?? "identity";

      if (statusCode !== 200 || encoding !== "identity") {
        response.destroy();

        return null;
      }

      return {
        body: await readStart(response),
        contentType: headers["content-type"] ?? "",
      };
    }
  } catch {
    // A site that is down or refuses us isn't an error here: the person fills
    // in the details instead
  }

  return null;
}
