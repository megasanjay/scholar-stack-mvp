import { z } from "zod";
import { nanoid } from "nanoid";

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const { user } = session;
  const userId = user.id;

  const bodySchema = z
    .object({
      title: z.string().min(1),
      description: z.string(),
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

  const workspaceId = nanoid();

  const workspace = await prisma.workspace.create({
    data: {
      id: workspaceId,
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

  if (!workspace) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to create workspace",
    });
  }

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
