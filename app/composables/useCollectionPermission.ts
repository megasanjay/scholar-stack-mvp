const ABILITIES: Record<string, string[]> = {
  admin: ["view", "edit", "publish"],
  editor: ["view", "edit"],
  viewer: ["view"],
};

/*
 * useFetch (not $fetch) so the session cookie is forwarded during SSR and the
 * result is handed to the client in the payload. With $fetch the server
 * rendered every page as unauthenticated, and hydration kept those disabled
 * buttons even after the client learned the real permission.
 */
export default async function getCollectionPermission(collectionid: string) {
  const { data, error, status } = await useFetch(
    `/api/collections/${collectionid}/permissions`,
    { key: `collection-permission-${collectionid}` },
  );

  if (error.value) {
    console.error(error.value);
  }

  const collectionPermission = computed<string>(
    () => data.value?.permission ?? "",
  );

  const collectionPermissionAbility = computed(
    () => ABILITIES[collectionPermission.value] ?? [],
  );

  // Collection URLs don't include the workspace, so it comes from here
  const workspaceId = computed<string>(() => data.value?.workspaceId ?? "");

  const workspacePermission = computed<string>(
    () => data.value?.workspacePermission ?? "",
  );

  const collectionPermissionGetLoading = computed(
    () => status.value === "pending",
  );

  return {
    collectionPermission,
    collectionPermissionAbility,
    collectionPermissionGetLoading,
    workspaceId,
    workspacePermission,
  };
}
