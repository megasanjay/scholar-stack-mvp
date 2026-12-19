import { AGENT_EXPIRY_REMINDER_DAYS } from "./limits";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Days left when an agent token's owner is notified. 0 is once it expired */
const REMINDER_DAYS = [AGENT_EXPIRY_REMINDER_DAYS, 3, 2, 1, 0];

/**
 * The reminder to send about an agent token now, or null when there is none.
 * After missed runs only the latest one is due, not each that was missed.
 *
 * @param reminded - When its owner was last reminded
 * @returns the days left, rounded up (0 when it expired), and since when the
 * reminder has been due
 */
export const dueExpiryReminder = (
  expires: Date,
  reminded: Date | null,
  now: Date,
): { daysLeft: number; since: Date } | null => {
  const left = expires.getTime() - now.getTime();
  const reached = REMINDER_DAYS.filter((days) => left <= days * DAY_MS);

  if (reached.length === 0) return null;

  const since = new Date(expires.getTime() - Math.min(...reached) * DAY_MS);

  if (reminded && reminded >= since) return null;

  return { daysLeft: Math.max(0, Math.ceil(left / DAY_MS)), since };
};
