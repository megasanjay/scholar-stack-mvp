import type { H3Event } from "h3";

/**
 * Change a workspace's image. "" goes back to the generated one.
 *
 * Does not check permissions.
 */
export default function setWorkspaceImage(
  event: H3Event,
  workspaceId: string,
  imageUrl: string,
) {
  return changeImage(imageUrl, async (tx) => {
    const previous = await tx.workspace.findUniqueOrThrow({
      select: { imageUrl: true },
      where: { id: workspaceId },
    });

    if (previous.imageUrl !== imageUrl) {
      await tx.workspace.update({
        data: { imageUrl },
        where: { id: workspaceId },
      });

      await logActivity(tx, event, {
        action: "workspace.update",
        summary: "Image",
        workspaceId,
      });
    }

    return previous.imageUrl;
  });
}
