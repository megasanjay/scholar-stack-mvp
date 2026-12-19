import type { H3Event } from "h3";

/**
 * Change a collection's image. "" goes back to the generated one. It isn't versioned, so it shows on the public
 * page straight away.
 *
 * Does not check permissions.
 */
export default function setCollectionImage(
  event: H3Event,
  collectionId: number,
  imageUrl: string,
) {
  return changeImage(imageUrl, async (tx) => {
    const previous = await tx.collection.findUniqueOrThrow({
      select: { imageUrl: true },
      where: { id: collectionId },
    });

    if (previous.imageUrl !== imageUrl) {
      await tx.collection.update({
        data: { imageUrl },
        where: { id: collectionId },
      });

      await logActivity(tx, event, {
        action: "collection.update",
        collectionId,
        summary: "Image",
      });
    }

    return previous.imageUrl;
  });
}
