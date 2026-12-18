// Sample numbers, shown next to the real ones until those cover enough types
const MOCK_METRICS = [
  {
    icon: "i-lucide-quote",
    label: "citations",
    max: 13,
    min: 3,
    types: ["dataset", "journalArticle", "software"],
  },
  {
    icon: "i-lucide-download",
    label: "downloads",
    max: 420,
    min: 69,
    types: ["dataset", "software"],
  },
  {
    icon: "i-lucide-star",
    label: "stars",
    max: 23,
    min: 2,
    types: ["software"],
  },
  {
    icon: "i-lucide-eye",
    label: "views",
    max: 45,
    min: 20,
    types: ["poster", "conferencePresentation"],
  },
  {
    icon: "i-lucide-mouse-pointer-click",
    label: "clicks",
    max: 15234,
    min: 545,
    types: ["other", "webPage"],
  },
  {
    icon: "i-lucide-newspaper",
    label: "works",
    max: 15,
    min: 2,
    types: ["person"],
  },
];

export type ResourceMetric = {
  icon: string;
  key: string;
  label: string;
  mock: boolean;
};

/**
 * A resource's numbers: what its identifier's sources counted, then clicks on
 * its link, then sample ones. Leaves out zeros.
 */
export const resourceMetrics = (resource: {
  clicks: number;
  id: string;
  metadata: IdentifierSummary | null;
  resourceType: string;
}): ResourceMetric[] => {
  const { clicks, id, metadata, resourceType } = resource;

  const counted = (Object.keys(IDENTIFIER_METRICS) as IdentifierMetricName[])
    .filter((metric) => (metadata?.metrics[metric] ?? 0) > 0)
    .map((metric) => ({
      icon: METRIC_ICONS[metric],
      key: metric,
      label: formatIdentifierMetric(metric, metadata?.metrics[metric] ?? 0),
      mock: false,
    }));

  const clicked =
    clicks > 0
      ? [
          {
            icon: "i-lucide-mouse-pointer-click",
            key: "clicks",
            label: `${clicks.toLocaleString("en-US")} ${clicks === 1 ? "click" : "clicks"}`,
            mock: false,
          },
        ]
      : [];

  const sample = MOCK_METRICS.filter(({ types }) =>
    // Types are stored in either case: Dataset or dataset
    types.some((type) => type.toLowerCase() === resourceType.toLowerCase()),
  ).map(({ icon, label, max, min }) => ({
    icon,
    key: `mock-${label}`,
    label: `${mockNumber(`${id}:${label}`, min, max).toLocaleString("en-US")} ${label}`,
    mock: true,
  }));

  return [...counted, ...clicked, ...sample];
};
