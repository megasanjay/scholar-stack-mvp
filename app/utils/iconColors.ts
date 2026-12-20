// Tailwind only finds class names written out in full, so don't build these from
// a color's name
export const iconColors = {
  amber: {
    bar: "bg-amber-500",
    hex: "#d97706",
    text: "text-amber-600 dark:text-amber-400",
    tile: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  emerald: {
    bar: "bg-emerald-500",
    hex: "#059669",
    text: "text-emerald-600 dark:text-emerald-400",
    tile: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  indigo: {
    bar: "bg-indigo-500",
    hex: "#4f46e5",
    text: "text-indigo-600 dark:text-indigo-400",
    tile: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  },
  lime: {
    bar: "bg-lime-500",
    hex: "#65a30d",
    text: "text-lime-600 dark:text-lime-400",
    tile: "bg-lime-500/10 text-lime-600 dark:text-lime-400",
  },
  neutral: {
    bar: "bg-zinc-400 dark:bg-zinc-500",
    hex: "#64748b",
    text: "text-muted",
    tile: "bg-elevated text-muted",
  },
  pink: {
    bar: "bg-pink-500",
    hex: "#db2777",
    text: "text-pink-600 dark:text-pink-400",
    tile: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
  },
  red: {
    bar: "bg-red-500",
    hex: "#dc2626",
    text: "text-red-600 dark:text-red-400",
    tile: "bg-red-500/10 text-red-600 dark:text-red-400",
  },
  sky: {
    bar: "bg-sky-500",
    hex: "#0284c7",
    text: "text-sky-600 dark:text-sky-400",
    tile: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
  teal: {
    bar: "bg-teal-500",
    hex: "#0d9488",
    text: "text-teal-600 dark:text-teal-400",
    tile: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
  },
  violet: {
    bar: "bg-violet-500",
    hex: "#7c3aed",
    text: "text-violet-600 dark:text-violet-400",
    tile: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  },
};

// There are too many resource types for a color each, so similar ones share.
// The types are the values in app/assets/json/resource-type.json
const OUTPUT_FAMILIES = [
  {
    color: iconColors.pink,
    label: "Papers and writing",
    types: [
      "Book",
      "BookChapter",
      "ConferencePaper",
      "ConferenceProceeding",
      "DataPaper",
      "Dissertation",
      "Journal",
      "JournalArticle",
      "PeerReview",
      "Poster",
      "Preprint",
      "Presentation",
      "Report",
      "Standard",
      "Text",
    ],
  },
  { color: iconColors.sky, label: "Data", types: ["Dataset"] },
  {
    color: iconColors.amber,
    label: "Software and workflows",
    types: [
      "ComputationalNotebook",
      "InteractiveResource",
      "Service",
      "Software",
      "Workflow",
    ],
  },
  { color: iconColors.violet, label: "Models", types: ["Model"] },
  {
    color: iconColors.teal,
    label: "Images, video and sound",
    types: ["Audiovisual", "Image", "Sound"],
  },
  {
    color: iconColors.lime,
    label: "Materials and instruments",
    types: ["Instrument", "PhysicalObject"],
  },
  {
    color: iconColors.indigo,
    label: "Projects and plans",
    types: [
      "Award",
      "Event",
      "OutputManagementPlan",
      "Project",
      "StudyRegistration",
    ],
  },
];

const OTHER_FAMILY = { color: iconColors.neutral, label: "Other" };

const familyByType = new Map(
  OUTPUT_FAMILIES.flatMap(({ color, label, types }) =>
    types.map((type) => [type.toLowerCase(), { color, label }] as const),
  ),
);

/** The group of similar outputs a resource type belongs to, and its color */
export const outputFamily = (type?: string | null) =>
  // Types are stored in either case: Dataset or dataset
  familyByType.get(type?.toLowerCase() ?? "") ?? OTHER_FAMILY;

/** Icons and colors for the outputs in pictures, the same as in real lists */
export const exampleOutputs = {
  dataset: { color: iconColors.sky.tile, icon: "i-lucide-database" },
  model: { color: iconColors.violet.tile, icon: "i-lucide-box" },
  paper: { color: iconColors.pink.tile, icon: "i-lucide-file-text" },
  software: { color: iconColors.amber.tile, icon: "i-lucide-code" },
};

const COLLECTION_TYPE_COLORS: Record<string, typeof iconColors.neutral> = {
  organization: iconColors.teal,
  person: iconColors.emerald,
  project: iconColors.indigo,
};

/** Color for a type in app/assets/json/collection-type.json */
export const collectionTypeColor = (type?: string | null) =>
  COLLECTION_TYPE_COLORS[type ?? ""] ?? iconColors.neutral;
