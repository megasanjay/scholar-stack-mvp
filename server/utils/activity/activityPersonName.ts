/**
 * A person's name in the activity log, or null once their account is deleted.
 * Unlike userDisplayName it never falls back to the email address, as every
 * member of the workspace can see the log.
 */
export default function activityPersonName(
  user: { familyName: string; givenName: string } | null,
) {
  if (!user) return null;

  return `${user.givenName} ${user.familyName}`.trim() || "Unnamed user";
}
