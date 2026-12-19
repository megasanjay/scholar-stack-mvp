/** Change a user's profile image. "" goes back to the generated one */
export default function setUserImage(userId: string, imageUrl: string) {
  return changeImage(imageUrl, async (tx) => {
    const previous = await tx.user.findUniqueOrThrow({
      select: { imageUrl: true },
      where: { id: userId },
    });

    await tx.user.update({ data: { imageUrl }, where: { id: userId } });

    return previous.imageUrl;
  });
}
