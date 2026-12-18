/*
 * Pages with a skeleton swap in as soon as they are ready. The default out-in
 * transitions would bring the previous page back, in place of the skeleton,
 * just to fade it out.
 */
export default defineNuxtRouteMiddleware((to, from) => {
  if (!to.meta.skeleton) return;

  to.meta.pageTransition = false;

  // Not `false`: that removes the <Transition> around the layout, which
  // unmounts the current layout before the next one is ready
  if (from.meta.skeleton) {
    to.meta.layoutTransition = { css: false, mode: "out-in" };
  }
});
