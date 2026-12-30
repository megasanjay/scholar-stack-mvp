/** The app's name, wherever people see it */
export const APP_NAME = "SciConnect";

/**
 * The public address of the site, used in links that must work anywhere. Only
 * change it to a domain we own: links, emails and exports all point there.
 */
export const SITE_URL = "https://sciconnect.io";

/** The address without https://, for showing it as text */
export const SITE_HOST = new URL(SITE_URL).host;

export const SUPPORT_EMAIL = `support@${SITE_HOST}`;
