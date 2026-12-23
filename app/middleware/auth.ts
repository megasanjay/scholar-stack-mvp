export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn } = useUserSession();

  if (!loggedIn.value) {
    // Say why they are at /login, and come back here after signing in
    return navigateTo(loginRequiredPath(to.fullPath));
  }
});
