/**
 * Prisma does not update a parent when a child changes. Bump the collection's
 * `updated` timestamp so collections can be sorted by last activity.
 *
 * @param collectionId - The id of the collection to touch
 */
const touchCollection = async (collectionId: number) => {
  try {
    await prisma.collection.update({
      data: { updated: new Date() },
      where: { id: collectionId },
    });
  } catch (error) {
    // Ordering is cosmetic: don't fail the request over it
    console.error(error);
  }
};

export default touchCollection;
