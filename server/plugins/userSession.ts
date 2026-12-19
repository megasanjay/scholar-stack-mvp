export default defineNitroPlugin(() => {
  // Read each time rather than kept in the cookie: the old file is deleted when
  // an image is replaced, which would leave the user's other browsers with a
  // broken one
  sessionHooks.hook("fetch", async (session) => {
    if (!session.user) return;

    const user = await prisma.user.findUnique({
      select: { imageUrl: true },
      where: { id: session.user.id },
    });

    session.user = { ...session.user, imageUrl: user?.imageUrl ?? "" };
  });

  // Logging out ends the session on the server too, not just in this browser
  sessionHooks.hook("clear", async (session) => {
    const id = session.secure?.sessionId;

    if (id) await prisma.session.deleteMany({ where: { id } });
  });
});
