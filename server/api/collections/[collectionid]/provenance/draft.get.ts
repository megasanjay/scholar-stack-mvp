/**
 * What agents have changed in the open draft, or null when there is none. For
 * anyone in the collection's workspace, never the public.
 */
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);
  await collectionMinViewerPermission(event);

  const { collectionId } = await collectionContext(event);

  const draft = await prisma.version.findFirst({
    select: { id: true, collectionId: true },
    where: { collectionId, published: false },
  });

  const [provenance] = await nameAgentOwners([
    draft ? await draftProvenance(draft, user.id) : null,
  ]);

  return { provenance: provenance ?? null };
});
