// Where to go after signing in. Pages that send people to /login pass the page
// they were on as ?redirect=, and sign-in returns them there.

export const DEFAULT_AFTER_SIGN_IN = "/dashboard";

// Coming back to these would loop or make no sense once signed in
const AUTH_PAGES = ["/login", "/signup", "/forgot-password"];

function isAuthPage(path: string) {
  const pathname = path.split(/[?#]/, 1)[0]!;

  return AUTH_PAGES.some(
    (page) => pathname === page || pathname.startsWith(`${page}/`),
  );
}

/**
 * A ?redirect= value if it is a path on this site, otherwise the dashboard.
 * Anything else could send someone to another site after they sign in:
 * `//evil.com` and `/\evil.com` are read by browsers as other hosts.
 */
export function safeRedirectPath(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_AFTER_SIGN_IN;

  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    // Control characters, which browsers strip before parsing the URL
    // eslint-disable-next-line no-control-regex
    /[\u0000-\u001F\u007F]/.test(value) ||
    value.startsWith("/api/") ||
    isAuthPage(value)
  ) {
    return DEFAULT_AFTER_SIGN_IN;
  }

  return value;
}

/** /login, with the page to come back to when it is worth coming back to */
export function loginPath(returnTo?: string) {
  if (!returnTo || returnTo === "/" || isAuthPage(returnTo)) return "/login";

  const redirect = safeRedirectPath(returnTo);

  return redirect === DEFAULT_AFTER_SIGN_IN
    ? "/login"
    : `/login?redirect=${encodeURIComponent(redirect)}`;
}

/**
 * loginPath for someone stopped at a page that needs an account. The marker
 * makes /login say why they are there, which ?redirect= can't: ordinary login
 * links set it too, and it is left out for the dashboard.
 */
export function loginRequiredPath(returnTo: string) {
  const path = loginPath(returnTo);

  return `${path}${path.includes("?") ? "&" : "?"}required=1`;
}
