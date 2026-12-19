/**
 * In development Nuxt sends server logs to the browser console, but it can't
 * serialize plain errors (such as a FetchError from $fetch). One logged during
 * SSR drops all of that request's logs with NUXT_E8003. Nuxt already handles
 * its own NuxtError, which is what useFetch returns.
 */
export default definePayloadPlugin(() => {
  if (!import.meta.dev) return;

  definePayloadReducer(
    "RawError",
    (data) =>
      data instanceof Error &&
      !isNuxtError(data) && {
        name: data.name,
        message: data.message,
        stack: data.stack,
      },
  );

  definePayloadReviver(
    "RawError",
    (data: { name: string; message: string; stack?: string }) =>
      Object.assign(new Error(data.message), data),
  );
});
