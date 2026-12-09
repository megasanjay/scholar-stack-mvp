export default async function getCollectionPermission(collectionid: string) {
  const collectionPermissionGetLoading = ref(true);
  const collectionPermission = ref("");
  const collectionPermissionAbility = ref<string[]>([]);
  // Collection URLs don't include the workspace, so it comes from here
  const workspaceId = ref("");
  const workspacePermission = ref("");

  collectionPermissionGetLoading.value = true;

  await $fetch(`/api/collections/${collectionid}/permissions`, {})
    .then((data) => {
      collectionPermissionGetLoading.value = false;

      if (data) {
        collectionPermission.value = data.permission;
        workspaceId.value = data.workspaceId;
        workspacePermission.value = data.workspacePermission;

        switch (data.permission) {
          case "viewer":
            collectionPermissionAbility.value = ["view"];
            break;
          case "editor":
            collectionPermissionAbility.value = ["view", "edit"];
            break;
          case "admin":
            collectionPermissionAbility.value = ["view", "edit", "publish"];
            break;
          default:
            break;
        }
      }
    })
    .catch((error) => {
      console.error(error);
    })
    .finally(() => {
      collectionPermissionGetLoading.value = false;
    });

  return {
    collectionPermission,
    collectionPermissionAbility,
    collectionPermissionGetLoading,
    workspaceId,
    workspacePermission,
  };
}
