/** Go back to the collection's generated image */
export default defineEventHandler(async (event) => {
  await collectionMinAdminPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };

  return setCollectionImage(event, parseInt(collectionid), "");
});
