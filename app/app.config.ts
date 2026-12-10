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
        root: "bg-default/75 backdrop-blur border-b border-default h-(--ui-header-height) static",
      },
    },
    input: {
      slots: {
        root: "w-full",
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
