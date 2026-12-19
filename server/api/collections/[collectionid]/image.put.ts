/** Upload the collection's image, sent as the request's body */
export default defineEventHandler(async (event) => {
  await collectionMinAdminPermission(event);

  const { collectionid } = event.context.params as { collectionid: string };

  const image = await readImageUpload(event);

  return setCollectionImage(
    event,
    parseInt(collectionid),
    await storeImage("collections", image),
  );
});
