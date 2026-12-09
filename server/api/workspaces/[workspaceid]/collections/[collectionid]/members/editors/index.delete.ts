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

  const { collectionid, workspaceid } = event.context.params as {
    collectionid: string;
    workspaceid: string;
  };

  const collectionId = parseInt(collectionid);

  if (userid === loggedInUserId) {
    // The user is trying to remove themselves from the collection
    await collectionExists(event);

    // Check if the user is a workspace admin
    const workspaceAdmin = await prisma.workspaceMember.findFirst({
      where: {
        admin: true,
        userId: userid,
        workspaceId: workspaceid,
      },
    });

    const workspaceOwner = await prisma.workspaceMember.findFirst({
      where: {
        owner: true,
        userId: userid,
        workspaceId: workspaceid,
      },
    });

    if (workspaceAdmin || workspaceOwner) {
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

  // Keep the row as a viewer row if it still holds the user's hidden flag
  if (collectionRoleRecord.hidden) {
    await prisma.collectionAccess.update({ data: { role: "viewer" }, where });
  } else {
    await prisma.collectionAccess.delete({ where });
  }

  return {
    message: "User removed from the collection editor role",
    statusCode: 201,
  };
});
