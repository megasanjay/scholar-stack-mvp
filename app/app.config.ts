export default defineAppConfig({
  ui: {
    button: {
      defaultVariants: {
        size: "lg",
      },
      slots: {
        base: "cursor-pointer",
      },
    },
    colors: {
      gray: "gray",
      neutral: "zinc",
      primary: "pink",
      slate: "slate",
      stone: "stone",
      white: "white",
      zinc: "zinc",
    },
    dropdownMenu: {
      slots: {
        // Size to the longest label within sensible bounds; long labels wrap
        // rather than truncate (text-clip replaces the default `truncate` via
        // tailwind-merge). Menus that want truncation set itemLabel themselves.
        content: "min-w-48 max-w-80",
        itemLabel: "text-clip whitespace-normal",
      },
    },
    header: {
      slots: {
        // Lets long breadcrumbs shrink instead of widening the page
        left: "min-w-0",
        // useHeaderScroll slides it away. It stays while a keyboard user is on
        // one of its links
        root: "bg-default/75 backdrop-blur border-b border-default h-(--ui-header-height) sticky top-0 transition-transform duration-200 has-[:focus-visible]:translate-y-0 motion-reduce:transition-none",
      },
    },
    input: {
      slots: {
        root: "w-full",
      },
    },
    pagination: {
      slots: {
        // Wraps on the narrowest phones instead of widening the page
        list: "flex-wrap justify-center",
      },
    },
    selectMenu: {
      slots: {
        // A little wider than a narrow trigger; long labels wrap rather than
        // truncate (text-clip replaces the default `truncate` via tailwind-merge)
        content: "w-(--reka-combobox-trigger-width) min-w-72",
        itemLabel: "text-clip whitespace-normal",
      },
    },
    textarea: {
      slots: {
        root: "w-full",
      },
    },
  },
});
