/*
 * The route the header (breadcrumb and tabs) describes. useRoute() stays on the
 * previous page until the next one has loaded, but the next page's skeleton is
 * already on screen by then, so the header follows the router instead. Pages
 * without a skeleton leave the previous page, and so its header, in place while
 * they load.
 */
export default function useHeaderRoute() {
  const route = useRoute();
  const { currentRoute } = useRouter();

  return computed(() =>
    currentRoute.value.meta.skeleton ? currentRoute.value : route,
  );
}
