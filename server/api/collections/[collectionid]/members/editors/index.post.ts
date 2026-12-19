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
        "The user has admin or owner permissions for the workspace. They already have edit access to all collections in the workspace",
      statusCode: 400,
    });
  }

  // Check if the user is already has editor or admin permissions for the collection
  const existingMember = await prisma.collectionAccess.findFirst({
    where: {
      collectionId,
      userId: userid,
    },
  });

  // A viewer row only stores the user's hidden flag, so it can be upgraded
  if (existingMember && existingMember.role !== "viewer") {
    throw createError({
      message:
        "The user already has editor or admin permissions for the collection",
      statusCode: 400,
    });
  }

  const collectionTitle = await latestCollectionTitle(collectionId);

  const editorAccess = await prisma.$transaction(async (tx) => {
    // Create or upgrade the collection access record
    const access = await tx.collectionAccess.upsert({
      create: {
        collectionId,
        role: "editor",
        userId: userid,
      },
      update: { role: "editor" },
      where: {
        userId_collectionId: {
          collectionId,
          userId: userid,
        },
      },
    });

    await tx.notification.create({
      data: {
        title: "Added as a collection editor",
        body: `You can now edit "${collectionTitle}".`,
        type: "info",
        url: `/collections/${collectionId}`,
        userId: userid,
      },
    });

    await logActivity(tx, event, {
      action: "editor.add",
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

  const addedEditor = {
    ...user,
    name: `${user.givenName} ${user.familyName}`,
    ...editorAccess,
  };

  return {
    editor: addedEditor,
    statusCode: 201,
  };
});
