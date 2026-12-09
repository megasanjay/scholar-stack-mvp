import type { Prisma } from "#shared/generated/client";

/**
 * Turn the pending invites for a new user's email address into workspace
 * memberships. Invites are made for people without an account, so this runs
 * once, when the account is created.
 *
 * The new member and each workspace's owners and admins are notified.
 *
 * @param tx - The transaction the user is being created in
 */
export default async function redeemWorkspaceInvites(
  tx: Prisma.TransactionClient,
  user: {
    emailAddress: string;
    familyName: string;
    givenName: string;
    id: string;
  },
) {
  const invites = await tx.invite.findMany({
    select: {
      workspace: {
        select: {
          id: true,
          title: true,
          WorkspaceMember: {
            select: { userId: true },
            where: { role: { in: ["owner", "admin"] } },
          },
        },
      },
    },
    where: { emailAddress: user.emailAddress },
  });

  if (invites.length === 0) {
    return;
  }

  await tx.workspaceMember.createMany({
    data: invites.map(({ workspace }) => ({
      role: "member" as const,
      userId: user.id,
      workspaceId: workspace.id,
    })),
    skipDuplicates: true,
  });

  const name = userDisplayName(user);

  await tx.notification.createMany({
    data: invites.flatMap(({ workspace }) => [
      {
        title: "Added to a workspace",
        body: `You joined the ${workspace.title} workspace, which you were invited to.`,
        type: "info",
        url: `/workspaces/${workspace.id}`,
        userId: user.id,
      },
      ...workspace.WorkspaceMember.map((admin) => ({
        title: "Invitation accepted",
        body: `${name} signed up and joined the ${workspace.title} workspace.`,
        type: "success",
        url: `/workspaces/${workspace.id}/team`,
        userId: admin.userId,
      })),
    ]),
  });

  await tx.invite.deleteMany({
    where: { emailAddress: user.emailAddress },
  });
}
