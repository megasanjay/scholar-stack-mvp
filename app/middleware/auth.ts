export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn } = useUserSession();

  if (!loggedIn.value) {
    // Come back here after signing in
    return navigateTo(loginPath(to.fullPath));
  }
});
