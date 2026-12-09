import { z } from "zod";

/**
 * Move a collection to another workspace.
 * The user must be an admin or owner of both the source and target workspace.
 */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  // Moving a collection out of a workspace is a workspace-level decision,
  // so collection admins alone can't do it
  await workspaceMinAdminPermission(event);

  const collectionId = await collectionExists(event);

  const bodySchema = z
    .object({
      workspaceId: z.string().min(1),
    })
    .strict();

  const body = await readBody(event);

  if (!body) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing required fields",
    });
  }

  const parsedBody = bodySchema.safeParse(body);

  if (!parsedBody.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "The provided parameters are invalid",
    });
  }

  const { workspaceid } = event.context.params as { workspaceid: string };
  const targetWorkspaceId = parsedBody.data.workspaceId;

  if (targetWorkspaceId === workspaceid) {
    throw createError({
      statusCode: 400,
      statusMessage: "The collection is already in this workspace",
    });
  }

  // The user must be able to manage collections in the target workspace too
  const targetMember = await prisma.workspaceMember.findFirst({
    where: { userId, workspaceId: targetWorkspaceId },
  });

  if (!targetMember || targetMember.role === "member") {
    throw createError({
      statusCode: 403,
      statusMessage:
        "You must be an admin or owner of the workspace you are moving the collection to",
    });
  }

  // Plain members of the target workspace keep their collection roles.
  // Everyone else's access row is dropped: either they aren't in the target
  // workspace, or they are its admins/owners and already have full access.
  const targetPlainMembers = await prisma.workspaceMember.findMany({
    select: { userId: true },
    where: { role: "member", workspaceId: targetWorkspaceId },
  });

  await prisma.$transaction([
    prisma.collectionAccess.deleteMany({
      where: {
        collectionId,
        userId: { notIn: targetPlainMembers.map((member) => member.userId) },
      },
    }),
    prisma.collection.update({
      data: { workspaceId: targetWorkspaceId },
      where: { id: collectionId, workspaceId: workspaceid },
    }),
  ]);

  return {
    message: "Collection moved",
    statusCode: 200,
    workspaceId: targetWorkspaceId,
  };
});
