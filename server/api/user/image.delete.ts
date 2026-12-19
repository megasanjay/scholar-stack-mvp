/** Go back to the generated profile image */
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event);

  return setUserImage(user.id, "");
});
