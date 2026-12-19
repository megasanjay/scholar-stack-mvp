import { z } from "zod";

export default defineEventHandler(async (event) => {
  await requireUserSession(event);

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

  await workspaceMinOwnerPermission(event);

  const { workspaceid } = event.context.params as { workspaceid: string };

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceid },
  });

  if (!workspace) {
    throw createError({
      statusCode: 404,
      statusMessage: "Workspace not found",
    });
  }

  const { title, description } = parsedBody.data;

  const changes = [
    ...(title === workspace.title ? [] : ["Name"]),
    ...(description === workspace.description ? [] : ["Description"]),
  ];

  // The form can be saved without changing anything
  if (changes.length > 0) {
    await prisma.$transaction(async (tx) => {
      await tx.workspace.update({
        data: {
          title,
          description,
        },
        where: { id: workspaceid },
      });

      await logActivity(tx, event, {
        action: "workspace.update",
        summary: changes.join(", "),
        workspaceId: workspaceid,
      });
    });
  }

  return {
    statusCode: 200,
    statusMessage: "Workspace updated",
  };
});
