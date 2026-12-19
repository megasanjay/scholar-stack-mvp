import { z } from "zod";

const bodySchema = z.object({ action: z.enum(["accept", "decline"]) }).strict();

/** Accept or decline an invitation to a workspace */
export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event);

  const body = await readValidatedBody(event, (b) => bodySchema.safeParse(b));

  if (!body.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid request body",
    });
  }

  const { workspaceid } = event.context.params as { workspaceid: string };
  const accept = body.data.action === "accept";

  const user = await prisma.user.findUniqueOrThrow({
    select: {
      id: true,
      emailAddress: true,
      familyName: true,
      givenName: true,
    },
    where: { id: session.user.id },
  });

  const answered = await prisma.$transaction(async (tx) => {
    if (accept) {
      return redeemWorkspaceInvites(tx, user, workspaceid);
    }

    const { count } = await tx.invite.deleteMany({
      where: { emailAddress: user.emailAddress, workspaceId: workspaceid },
    });

    return count;
  });

  if (answered === 0) {
    throw createError({
      statusCode: 404,
      statusMessage: "This invitation is no longer available",
    });
  }

  return {
    message: accept ? "Invitation accepted" : "Invitation declined",
    statusCode: 200,
  };
});
