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
        "This user is a workspace owner or admin and cannot be removed from the collection publisher role",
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
      message: "The user is not an admin of the collection",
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
        title: "Collection admin access removed",
        body: `You are no longer an admin of "${collectionTitle}". You can still edit it.`,
        type: "warning",
        url: `/collections/${collectionId}`,
        userId: userid,
      },
    });
  });

  return {
    message: "User removed from the collection publisher role",
    statusCode: 201,
  };
});
