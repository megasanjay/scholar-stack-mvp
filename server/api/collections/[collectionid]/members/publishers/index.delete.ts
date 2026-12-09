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

  const collectionTitle = await latestCollectionTitle(collectionId);

  await prisma.$transaction(async (tx) => {
    if (!collectionRoleRecord) {
      await tx.collectionAccess.create({
        data: {
          collectionId,
          role: "editor",
          userId: userid,
        },
      });
    } else {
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
    }

    // Only tell users whose role actually went down
    if (collectionRoleRecord?.role === "admin") {
      await tx.notification.create({
        data: {
          title: "Collection admin access removed",
          body: `You are no longer an admin of "${collectionTitle}". You can still edit it.`,
          type: "warning",
          url: `/collections/${collectionId}`,
          userId: userid,
        },
      });
    }
  });

  return {
    message: "User removed from the collection publisher role",
    statusCode: 201,
  };
});
