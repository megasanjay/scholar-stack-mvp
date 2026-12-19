/**
 * Who changed what in the collection. For anyone in its workspace, never the
 * public.
 */
export default defineEventHandler(async (event) => {
  await requireUserSession(event);
  await collectionMinViewerPermission(event);

  const { collectionId } = await collectionContext(event);

  return activityPage(event, { collectionId });
});
