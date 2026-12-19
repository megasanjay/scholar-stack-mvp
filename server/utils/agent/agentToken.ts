import { createHash, randomBytes } from "node:crypto";

/** Makes a leaked token recognisable, to people and to secret scanners */
const PREFIX = "sciconnect_agent_";

/**
 * Tokens are 256 random bits, so a plain SHA-256 is enough: unlike a password,
 * there is nothing to guess. It also lets a token be found by its hash.
 */
export const hashAgentToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** A new token, with what to store of it. The token itself is never stored */
export const createAgentToken = () => {
  const token = `${PREFIX}${randomBytes(32).toString("base64url")}`;

  return { hint: token.slice(-4), token, tokenHash: hashAgentToken(token) };
};
