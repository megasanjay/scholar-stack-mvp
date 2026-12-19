/**
 * The registered DOIs of a collection and its versions. Public pages and
 * exports must not show one that DataCite hasn't accepted.
 * @param includePending - Also those still waiting, for the records we send
 */
export const collectionDois = async (
  collectionId: number,
  { includePending = false } = {},
) => {
  const config = dataciteConfig();

  const rows = config
    ? await prisma.doi.findMany({
        select: { doi: true, versionId: true },
        where: {
          collectionId,
          doi: { startsWith: `${config.prefix}/` },
          ...(!includePending && { registeredOn: { not: null } }),
        },
      })
    : [];

  return {
    collection: rows.find(({ versionId }) => versionId === null)?.doi ?? null,
    /** False while there is no prefix to register DOIs with */
    enabled: config !== null,
    versions: new Map(
      rows.flatMap(({ doi, versionId }): [number, string][] =>
        versionId === null ? [] : [[versionId, doi]],
      ),
    ),
  };
};
