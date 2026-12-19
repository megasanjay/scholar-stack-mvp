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

  // Check if the user is a workspace admin or owner
  if (workspaceMember.role !== "member") {
    throw createError({
      message:
        "The user has admin or owner permissions for the workspace. They already have admin access to all collections in the workspace",
      statusCode: 400,
    });
  }

  // Check if the user already has editor permissions for the collection
  const existingMember = await prisma.collectionAccess.findFirst({
    where: {
      collectionId,
      role: "editor",
      userId: userid,
    },
  });

  if (!existingMember) {
    throw createError({
      message:
        "The user does not have editor permissions for the collection. Only editors can be promoted to admin",
      statusCode: 400,
    });
  }

  const collectionTitle = await latestCollectionTitle(collectionId);

  const adminAccess = await prisma.$transaction(async (tx) => {
    // Update the user's role to admin/
    // Using updateMany since update can't handle non unique conditions
    const access = await tx.collectionAccess.updateMany({
      data: {
        role: "admin",
      },
      where: {
        collectionId,
        userId: userid,
      },
    });

    // todo: might need to fail gracefully for different conditions here
    if (!access || access.count === 0 || access.count > 1) {
      throw createError({
        message: "Failed to provide admin privileges to the user",
        statusCode: 500,
      });
    }

    await tx.notification.create({
      data: {
        title: "You are now a collection admin",
        body: `You have been made an admin of "${collectionTitle}". You can now publish it and manage its team.`,
        type: "success",
        url: `/collections/${collectionId}`,
        userId: userid,
      },
    });

    await logActivity(tx, event, {
      action: "admin.add",
      collectionId,
      subjectId: userid,
    });

    return access;
  });

  // get user details
  const user = await prisma.user.findFirst({
    select: {
      id: true,
      emailAddress: true,
      familyName: true,
      givenName: true,
    },
    where: {
      id: userid,
    },
  });

  if (!user) {
    throw createError({
      message: "User not found",
      statusCode: 404,
    });
  }

  const addedAdmin = {
    ...user,
    name: `${user.givenName} ${user.familyName}`,
    ...adminAccess,
  };

  return {
    admin: addedAdmin,
    statusCode: 201,
  };
});
