import { z } from "zod";

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user: loggedInUser } = session;
  const loggedInUserId = loggedInUser?.id as string;

  const bodySchema = z
    .object({
      userid: z.string().min(1),
    })
    .strict();

  const body = await readBody(event);

  // Check if the body is present
  if (!body) {
    throw createError({
      message: "Missing required fields",
      statusCode: 400,
    });
  }

  // Check if the body is valid
  const parsedBody = bodySchema.safeParse(body);

  if (!parsedBody.success) {
    throw createError({
      message: "The provided parameters are invalid",
      statusCode: 400,
    });
  }

  const { userid } = parsedBody.data;

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  if (userid === loggedInUserId) {
    // The user is trying to remove themselves from the collection
    await collectionExists(event);

    // Workspace admins and owners can't drop their implicit collection access
    const workspaceAdminOrOwner = await prisma.workspaceMember.findFirst({
      where: {
        role: { in: ["admin", "owner"] },
        userId: userid,
        workspaceId: workspaceid,
      },
    });

    if (workspaceAdminOrOwner) {
      throw createError({
        message: "You cannot remove yourself from the collection",
        statusCode: 400,
      });
    }
  } else {
    await collectionMinAdminPermission(event);
  }

  // Check if the user is a member of the workspace
  const workspaceMember = await prisma.workspaceMember.findFirst({
    where: {
      userId: userid,
      workspaceId: workspaceid,
    },
  });

  if (!workspaceMember) {
    throw createError({
      message: "The user is not a member of the workspace",
      statusCode: 400,
    });
  }

  // Get the collection access record for the user
  const collectionRoleRecord = await prisma.collectionAccess.findFirst({
    where: {
      collectionId,
      userId: userid,
    },
  });

  if (!collectionRoleRecord) {
    throw createError({
      message: "The user is not a member of the collection",
      statusCode: 400,
    });
  }

  // Admins must be demoted to editor (publishers DELETE) before removal
  if (collectionRoleRecord.role !== "editor") {
    throw createError({
      message: "The user is not an editor of the collection",
      statusCode: 400,
    });
  }

  const where = {
    userId_collectionId: {
      collectionId,
      userId: userid,
    },
  };

  const collectionTitle = await latestCollectionTitle(collectionId);

  await prisma.$transaction(async (tx) => {
    // Keep the row as a viewer row if it still holds the user's hidden flag
    if (collectionRoleRecord.hidden) {
      await tx.collectionAccess.update({ data: { role: "viewer" }, where });
    } else {
      await tx.collectionAccess.delete({ where });
    }

    await logActivity(tx, event, {
      action: "editor.remove",
      collectionId,
      subjectId: userid,
    });

    // No need to tell users who left on their own
    if (userid !== loggedInUserId) {
      await tx.notification.create({
        data: {
          title: "Removed as a collection editor",
          body: `You can no longer edit "${collectionTitle}".`,
          type: "warning",
          url: `/workspaces/${workspaceid}`,
          userId: userid,
        },
      });
    }
  });

  return {
    message: "User removed from the collection editor role",
    statusCode: 201,
  };
});
