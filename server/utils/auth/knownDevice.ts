import type { H3Event, SessionConfig } from "h3";
import { getSession, updateSession } from "h3";
import { deriveSecret } from "nuxt/server";

const DEVICE_COOKIE = "sciconnect-device";
const MAX_AGE_SECONDS = 180 * 24 * 60 * 60; // 180 days
const MAX_EMAILS = 5;

type KnownDevice = { emails?: string[] };

/**
 * Remembers in a sealed cookie which accounts have signed in from a browser.
 * Login limits those sign-ins separately, so someone else guessing at an
 * account can't lock its owner out. The cookie doesn't sign anyone in.
 */
async function deviceConfig(): Promise<SessionConfig> {
  return {
    cookie: {
      httpOnly: true,
      path: "/api/auth/login",
      sameSite: "lax",
      secure: !import.meta.dev,
    },
    maxAge: MAX_AGE_SECONDS,
    name: DEVICE_COOKIE,
    password: await deriveSecret("sciconnect:known-device"),
  };
}

/** An id for this browser if the account has signed in from it, or null */
export async function knownDeviceId(event: H3Event, emailAddress: string) {
  // Reading with no cookie would create an empty one
  if (!getCookie(event, DEVICE_COOKIE)) return null;

  const { id, data } = await getSession<KnownDevice>(
    event,
    await deviceConfig(),
  );

  return id && data.emails?.includes(emailAddress) ? id : null;
}

export async function rememberDevice(event: H3Event, emailAddress: string) {
  const config = await deviceConfig();
  const session = await getSession<KnownDevice>(event, config);
  const others = (session.data.emails ?? []).filter(
    (email) => email !== emailAddress,
  );

  // Count the lifetime from the last sign-in, not the first
  session.createdAt = Date.now();

  await updateSession(event, config, {
    emails: [emailAddress, ...others].slice(0, MAX_EMAILS),
  });
}
