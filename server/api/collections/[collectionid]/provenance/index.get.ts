/**
 * The saved provenance of each published version, newest first. For anyone in
 * the collection's workspace, never the public.
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await collectionMinViewerPermission(event);

  const { collectionId } = await collectionContext(event);

  const versions = await prisma.version.findMany({
    orderBy: { created: "desc" },
    select: { id: true, name: true, provenance: true, publishedOn: true },
    where: { collectionId, published: true },
  });

  // Null when it was published before provenance was recorded
  const provenances = await nameAgentOwners(
    versions.map(({ provenance }) => provenance as VersionProvenance | null),
  );

  return versions.map((version, index) => ({
    ...version,
    provenance: provenances[index] ?? null,
  }));
});
