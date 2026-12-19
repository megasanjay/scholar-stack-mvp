/**
 * Tell people that an agent's token is about to expire: 7, 3, 2 and 1 days
 * before, and once it has. Runs once and exits.
 * .github/workflows/remind-agent-expiry.yml runs it daily.
 *
 *   pnpm scripts:remind:agent-expiry
 *   pnpm scripts:remind:agent-expiry --dry-run   # only count who would be told
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../shared/generated/client";
import { dueExpiryReminder } from "../shared/utils/agentExpiry";
import { AGENT_EXPIRY_REMINDER_DAYS } from "../shared/utils/limits";

const DAY_MS = 24 * 60 * 60 * 1000;

// Tokens that expired longer ago are old news
const EXPIRED_NOTICE_DAYS = 7;

const { values } = parseArgs({
  options: { "dry-run": { default: false, type: "boolean" } },
});

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const main = async () => {
  const now = new Date();

  const expiring = await prisma.agentToken.findMany({
    select: {
      id: true,
      name: true,
      expires: true,
      expiryReminded: true,
      userId: true,
      workspace: {
        select: { title: true, WorkspaceMember: { select: { userId: true } } },
      },
      workspaceId: true,
    },
    where: {
      expires: {
        gt: new Date(now.getTime() - EXPIRED_NOTICE_DAYS * DAY_MS),
        lte: new Date(now.getTime() + AGENT_EXPIRY_REMINDER_DAYS * DAY_MS),
      },
    },
  });

  const reminders = expiring.flatMap((token) => {
    const due = dueExpiryReminder(token.expires, token.expiryReminded, now);

    // The token of someone who left the workspace has already stopped working
    const isMember = token.workspace.WorkspaceMember.some(
      ({ userId }) => userId === token.userId,
    );

    return due && isMember ? [{ ...token, ...due }] : [];
  });

  if (values["dry-run"]) {
    console.log(`${reminders.length} reminders to send`);

    return;
  }

  let sent = 0;

  for (const reminder of reminders) {
    const { id, name, daysLeft, expires, since, userId, workspaceId } =
      reminder;
    const expired = daysLeft === 0;
    const days = daysLeft === 1 ? "1 day" : `${daysLeft} days`;

    await prisma.$transaction(async (tx) => {
      // Claim it first, so two runs at once don't both send it
      const { count } = await tx.agentToken.updateMany({
        data: { expiryReminded: now },
        where: {
          id,
          OR: [{ expiryReminded: null }, { expiryReminded: { lt: since } }],
        },
      });

      if (count === 0) return;

      const date = expires.toLocaleDateString("en-US", {
        dateStyle: "long",
        timeZone: "UTC",
      });

      await tx.notification.create({
        data: {
          title: expired
            ? "An agent's access has expired"
            : `An agent's access expires in ${days}`,
          body: `The token of the agent "${name}" in "${reminder.workspace.title}" ${expired ? "expired" : "expires"} on ${date}. To keep the agent running, add a new one in the workspace's settings, give your agent the new token, then revoke this one.`,
          type: "info",
          url: `/workspaces/${workspaceId}/settings/agents`,
          userId,
        },
      });

      sent += 1;
    });
  }

  console.log(`Sent ${sent} reminders`);
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
