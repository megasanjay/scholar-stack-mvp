/** Logging out ends the session on the server too, not just in this browser */
export default defineNitroPlugin(() => {
  sessionHooks.hook("clear", async (session) => {
    const id = session.secure?.sessionId;

    if (id) await prisma.session.deleteMany({ where: { id } });
  });
});
