import { z } from "zod";

export default defineEventHandler(async (event) => {
  await requireUserSession(event);

  await collectionMinAdminPermission(event);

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

  const { collectionid } = event.context.params as { collectionid: string };
  const { workspaceId: workspaceid } = await collectionContext(event);

  const collectionId = parseInt(collectionid);

  const { userid } = parsedBody.data;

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

  // Check if the user is a workspace owner or admin
  if (workspaceMember.role !== "member") {
    throw createError({
      message:
        "This person is a workspace owner or admin, so they can always publish its collections",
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

  // Only an admin can be demoted. Anything else would quietly grant a
  // viewer, or someone without a role, edit access
  if (collectionRoleRecord?.role !== "admin") {
    throw createError({
      message: "This person can't publish this collection",
      statusCode: 400,
    });
  }

  const collectionTitle = await latestCollectionTitle(collectionId);

  await prisma.$transaction(async (tx) => {
    await tx.collectionAccess.update({
      data: {
        role: "editor",
      },
      where: {
        userId_collectionId: {
          collectionId,
          userId: userid,
        },
      },
    });

    await logActivity(tx, event, {
      action: "admin.remove",
      collectionId,
      subjectId: userid,
    });

    await tx.notification.create({
      data: {
        title: "You can no longer publish a collection",
        body: `You can still edit "${collectionTitle}", but no longer publish it or manage who has access.`,
        type: "warning",
        url: `/collections/${collectionId}`,
        userId: userid,
      },
    });
  });

  return {
    message: "They can no longer publish this collection",
    statusCode: 201,
  };
});
