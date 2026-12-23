/** Signs the user out, says so, and takes them to the login page */
export function useLogout() {
  const { clear } = useUserSession();
  const toast = useToast();

  return async () => {
    // Awaited: until the session is cleared, /login still sees a signed-in user
    // and sends them back to the dashboard
    await clear();

    toast.add({
      title: "You're logged out",
      color: "success",
      icon: "i-lucide-circle-check",
    });

    await navigateTo("/login");
  };
}
