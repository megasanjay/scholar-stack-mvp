/**
 * Delete a user's account without losing any collections.
 *
 * For each workspace the user leaves behind:
 * - Others are still members: the workspace carries on without them. If the
 *   user was its only owner, its longest-standing admin becomes owner. With no
 *   admin to promote, the deletion is refused until the user picks one.
 * - Nobody else is a member and it holds no collections: it is deleted.
 * - Nobody else is a member and it holds collections (this includes every
 *   personal workspace with collections): the ghost account takes it over.
 *
 * Everything else that belongs to the user (memberships, collection access,
 * stars, notifications) cascades with the user row. Uploaded images that nothing
 * uses any more are deleted from storage.
 *
 * @param userId - The id of the user to delete
 */
export default async function deleteUserAccount(userId: string) {
  if (userId === GHOST_USER_ID) {
    throw createError({
      statusCode: 400,
      statusMessage: "The ghost account cannot be deleted",
    });
  }

  const unusedImages = await prisma.$transaction(async (tx) => {
    const images: string[] = [];

    const memberships = await tx.workspaceMember.findMany({
      select: {
        role: true,
        workspace: {
          select: {
            _count: { select: { Collection: true } },
            id: true,
            title: true,
            imageUrl: true,
            WorkspaceMember: {
              orderBy: { created: "asc" },
              select: { role: true, userId: true },
              where: { userId: { not: userId } },
            },
          },
        },
      },
      where: { userId },
    });

    for (const { role, workspace } of memberships) {
      const others = workspace.WorkspaceMember;

      if (others.length === 0) {
        if (workspace._count.Collection === 0) {
          await tx.workspace.delete({ where: { id: workspace.id } });
          images.push(workspace.imageUrl);
        } else {
          await ensureGhostUser(tx);
          await tx.workspaceMember.create({
            data: {
              role: "owner",
              userId: GHOST_USER_ID,
              workspaceId: workspace.id,
            },
          });
        }

        continue;
      }

      // The entries stay, but lose the name once the account is gone
      const actor = { agent: null, userId };

      const otherOwner = others.some((member) => member.role === "owner");

      if (role !== "owner" || otherOwner) {
        await recordActivity(tx, actor, {
          action: "member.leave",
          workspaceId: workspace.id,
        });

        continue;
      }

      // Members are ordered oldest first
      const successor = others.find((member) => member.role === "admin");

      if (!successor) {
        throw createError({
          statusCode: 400,
          statusMessage: `You are the only owner of "${workspace.title}". Make another member an admin before deleting your account.`,
        });
      }

      await tx.workspaceMember.update({
        data: { role: "owner" },
        where: {
          userId_workspaceId: {
            userId: successor.userId,
            workspaceId: workspace.id,
          },
        },
      });

      await recordActivity(tx, actor, {
        action: "owner.promote",
        subjectId: successor.userId,
        workspaceId: workspace.id,
      });
    }

    const user = await tx.user.delete({
      select: { imageUrl: true },
      where: { id: userId },
    });

    return [...images, user.imageUrl];
  });

  await Promise.all(unusedImages.map(deleteStoredImage));
}
