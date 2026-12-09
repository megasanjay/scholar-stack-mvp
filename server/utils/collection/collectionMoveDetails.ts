/**
 * Names used in move request notifications: the collection's latest title and
 * the display name of a user.
 */
export const latestCollectionTitle = async (collectionId: number) => {
  const version = await prisma.version.findFirst({
    orderBy: { created: "desc" },
    select: { collectionTitle: true },
    where: { collectionId },
  });

  return version?.collectionTitle || "Untitled collection";
};

export const userDisplayName = (user: {
  emailAddress: string;
  familyName: string;
  givenName: string;
}) => `${user.givenName} ${user.familyName}`.trim() || user.emailAddress;
