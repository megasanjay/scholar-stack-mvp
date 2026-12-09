// Log request paths in development only. Query strings are left out because
// they can contain sensitive data.
export default defineEventHandler((event) => {
  if (!import.meta.dev) {
    return;
  }

  console.log(`New request: ${event.method} ${getRequestURL(event).pathname}`);
});
