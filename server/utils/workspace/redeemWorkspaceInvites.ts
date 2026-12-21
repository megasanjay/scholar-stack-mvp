import type { Prisma } from "#shared/generated/client";

/**
 * Turn the pending invites for a user's email address into workspace
 * memberships: all of them when the account is created, or one when someone who
 * already has an account accepts it.
 *
 * Each workspace's owners and admins are notified, and so is a new user.
 *
 * @param tx - The transaction to run in
 * @param workspaceId - Only redeem the invite to this workspace
 * @returns How many invites were redeemed
 */
export default async function redeemWorkspaceInvites(
  tx: Prisma.TransactionClient,
  user: {
    emailAddress: string;
    familyName: string;
    givenName: string;
    id: string;
  },
  workspaceId?: string,
) {
  const where = {
    emailAddress: user.emailAddress,
    ...(workspaceId ? { workspaceId } : {}),
  };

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
    where,
  });

  if (invites.length === 0) {
    return 0;
  }

  // Start from no collection roles or hidden collections, even if rows were
  // left over from an earlier membership
  const earlierRows = {
    Collection: {
      workspaceId: { in: invites.map(({ workspace }) => workspace.id) },
    },
    userId: user.id,
  };

  await tx.collectionAccess.deleteMany({ where: earlierRows });
  await tx.hiddenCollection.deleteMany({ where: earlierRows });

  await tx.workspaceMember.createMany({
    data: invites.map(({ workspace }) => ({
      role: "member" as const,
      userId: user.id,
      workspaceId: workspace.id,
    })),
    skipDuplicates: true,
  });

  for (const { workspace } of invites) {
    await recordActivity(
      tx,
      { agent: null, userId: user.id },
      { action: "member.join", workspaceId: workspace.id },
    );
  }

  const name = userDisplayName(user);

  await tx.notification.createMany({
    data: invites.flatMap(({ workspace }) => [
      // Someone who accepted an invite themselves already knows
      ...(workspaceId
        ? []
        : [
            {
              title: "Added to a workspace",
              body: `You joined the ${workspace.title} workspace, which you were invited to.`,
              type: "info",
              url: `/workspaces/${workspace.id}`,
              userId: user.id,
            },
          ]),
      ...workspace.WorkspaceMember.map((admin) => ({
        title: "Invitation accepted",
        body: `${name} joined the ${workspace.title} workspace.`,
        type: "success",
        url: `/workspaces/${workspace.id}/team`,
        userId: admin.userId,
      })),
    ]),
  });

  await tx.invite.deleteMany({ where });

  return invites.length;
}
