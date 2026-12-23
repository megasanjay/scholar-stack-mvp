# Future issues

Known problems we have decided to fix later. Add new ones at the top. Delete an entry when it is fixed.

For each one, say what is wrong, what it is waiting for, and what the fix needs.

## Workspace invitations can be claimed by someone else

- **Type:** security
- **Added:** 2026-12-22
- **Waiting for:** a way to send email, such as an SMTP server

### Problem

Signup accepts the pending invitations for an email address without checking that the person owns it. Anyone who knows an invited address with no account can sign up with it and join the workspace. ORCID signup does the same when the address isn't one ORCID reported as verified.

An existing account with an unverified address can also accept invitations from the dashboard, so fixing signup alone is not enough.

### Why it is waiting

The app can't send email. Only ORCID signup, with the address ORCID reported as verified, sets `emailVerified`. If invitations required it today, accounts made with a password could not join any workspace.

### What the fix needs

1. Send a verification email at signup, with a way to send it again. `User` already has `emailVerificationToken` and `emailVerificationTokenExpires`.
2. Add a route that checks the token, sets `emailVerified` and updates the session, which keeps its own copy.
3. Require `emailVerified` before invitations can be redeemed, listed, accepted or declined, and before an account is notified of one.
4. Let existing accounts verify their address too.
5. Update `03-auth.md`, `09-workspaces-and-members.md`, `14-notifications.md` and `18-activity-log.md` in `dev/mermaid`.

### Check when done

- Signing up with an invited address leaves the invitation pending until the address is verified.
- An unverified account can't see, accept or decline invitations.
- After verifying, the person can accept and join.
