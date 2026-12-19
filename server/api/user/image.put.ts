/** Upload the signed-in user's profile image, sent as the request's body */
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  const image = await readImageUpload(event);

  return setUserImage(user.id, await storeImage("users", image));
});
