import type { Prisma } from "#shared/generated/client";

/**
 * Point a user, workspace or collection at another image, then delete the one
 * it replaces.
 *
 * @param imageUrl - The new image. Deleted again if the change can't be saved
 * @param change - Saves the new URL and returns the previous one
 */
export default async function changeImage(
  imageUrl: string,
  change: (tx: Prisma.TransactionClient) => Promise<string>,
) {
  let previous: string;

  try {
    previous = await prisma.$transaction(change);
  } catch (error) {
    await deleteStoredImage(imageUrl);

    throw error;
  }

  if (previous !== imageUrl) await deleteStoredImage(previous);

  return { imageUrl };
}
