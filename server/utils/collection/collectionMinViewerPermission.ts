/**
 * Check the user can view the collection.
 *
 * Every member of the collection's workspace can, so there is no "viewer" role
 * in CollectionAccess: a viewer is a member without a row there.
 * collectionExists already checks the membership, and what an agent's token
 * covers. Anyone outside the workspace gets its 404.
 */
export default defineEventHandler(async (event) => {
  await collectionExists(event);

  return true;
});
