import { z } from "zod";

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  const bodySchema = z
    .object({
      title: z.string().min(1).max(MAX_WORKSPACE_TITLE_LENGTH),
      description: z.string().max(MAX_WORKSPACE_DESCRIPTION_LENGTH),
    })
    .strict();

  const body = await readBody(event);

  // Check if the body is present
  if (!body) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing required fields",
    });
  }

  // Check if the body is valid
  const parsedBody = bodySchema.safeParse(body);

  if (!parsedBody.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "The provided parameters are invalid",
    });
  }

  const workspace = await prisma.$transaction(async (tx) => {
    const created = await tx.workspace.create({
      data: {
        title: parsedBody.data.title,
        description: parsedBody.data.description,
        // Personal workspaces are only created at signup
        type: "organization",
        WorkspaceMember: {
          create: {
            role: "owner",
            userId,
          },
        },
      },
    });

    await logActivity(tx, event, {
      action: "workspace.create",
      workspaceId: created.id,
    });

    return created;
  });

  return {
    statusCode: 201,
    workspace: {
      id: workspace.id,
      title: workspace.title,
      created: workspace.created,
      description: workspace.description,
      type: workspace.type,
      updated: workspace.updated,
    },
  };
});
