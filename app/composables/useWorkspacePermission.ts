/*
 * useFetch (not $fetch) so the session cookie is forwarded during SSR and the
 * result reaches the client in the payload; see useCollectionPermission.
 */
export default async function getWorkspacePermission(workspaceid: string) {
  const { data, error, status } = await useFetch(
    `/api/workspaces/${workspaceid}/permissions`,
    { key: `workspace-permission-${workspaceid}` },
  );

  if (error.value) {
    console.error(error.value);
  }

  const workspacePermission = computed<string>(
    () => data.value?.permission ?? "",
  );

  const workspacePermissionGetLoading = computed(
    () => status.value === "pending",
  );

  return { workspacePermission, workspacePermissionGetLoading };
}
