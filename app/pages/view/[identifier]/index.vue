<script setup lang="ts">
import { createReusableTemplate, useClipboard } from "@vueuse/core";
import { useQRCode } from "@vueuse/integrations/useQRCode";
import type { TabsItem } from "@nuxt/ui";
import RESOURCE_TYPE_JSON from "@/assets/json/resource-type.json";
import COLLECTION_TYPE_JSON from "@/assets/json/collection-type.json";
import RELATION_TYPE_JSON from "@/assets/json/relation-type.json";
import LICENSE_JSON from "@/assets/json/license.json";

definePageMeta({ layout: "public" });

const { loggedIn } = useUserSession();
const toast = useToast();
const route = useRoute();
const router = useRouter();

// Star and export buttons, placed differently by each layout
const [DefineActions, ReuseActions] = createReusableTemplate();
// Version, views and publish date, for layouts with a sidebar
const [DefineVersionDetails, ReuseVersionDetails] = createReusableTemplate();

const { $dayjs } = useNuxtApp();

const { identifier } = route.params as { identifier: string };

/* -------------------------------------------------------------------------- */
/*                                    Data                                    */
/* -------------------------------------------------------------------------- */

const { data, error } = await useFetch(
  `/api/discover/collections/${identifier}`,
);

if (error.value) {
  const status = error.value.statusCode ?? 500;
  // The API answers 400 when the identifier isn't a valid one. For a visitor
  // that is also a collection that doesn't exist
  const isMissing = status === 400 || status === 404;

  throw createError({
    fatal: true,
    statusCode: isMissing ? 404 : status,
    statusMessage: isMissing
      ? "Collection not found"
      : "Collection could not be loaded",
  });
}

useSeoMeta({
  title: () => data.value?.collectionTitle || "Collection",
  description: () => data.value?.collectionDescription?.slice(0, 160),
});

useHead({
  meta: [
    {
      name: "keywords",
      content: () => data.value?.keywords?.join(", ") || undefined,
    },
  ],
});

const collectionId = computed(() => data.value?.collection.id);
const resources = computed(() => data.value?.Resource ?? []);
const versions = computed(() => (data.value?.Versions as Version[]) ?? []);

const creators = computed(() =>
  Array.isArray(data.value?.creators)
    ? (data.value.creators as unknown as CollectionCreators)
    : [],
);

const internalRelations = computed(
  () =>
    (data.value?.InternalRelation as unknown as CatalogInternalRelation[]) ??
    [],
);

const externalRelations = computed(
  () =>
    (data.value?.ExternalRelation as unknown as CatalogExternalRelation[]) ??
    [],
);

const relationCount = computed(
  () => internalRelations.value.length + externalRelations.value.length,
);

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const resourceType = (type: string) => {
  const match = RESOURCE_TYPE_JSON.find(
    (option) => option.value.toLowerCase() === type?.toLowerCase(),
  );

  return match
    ? { icon: match.icon, label: match.label }
    : { icon: "i-lucide-file-question", label: "Other" };
};

/** The resource's subtype, when it's set and belongs to its type */
const resourceSubType = (resource: {
  resourceType: string;
  resourceSubType?: string | null;
}) =>
  isValidResourceSubType(resource.resourceType, resource.resourceSubType)
    ? findResourceSubType(resource.resourceSubType)
    : undefined;

const collectionType = (type: string) =>
  COLLECTION_TYPE_JSON.find((option) => option.value === type) ?? {
    icon: "bi:collection-fill",
    label: "Other",
  };

const relationLabel = (type: string) =>
  RELATION_TYPE_JSON.find((option) => option.value === type)?.label ?? type;

const resourceTitles = computed(
  () => new Map(resources.value.map(({ id, title }) => [id, title])),
);

const resourceTitle = (id: string) =>
  resourceTitles.value.get(id) || "Untitled resource";

/**
 * Everything the identifier's source says, leaving out what it doesn't have.
 * Its numbers are in DiscoverResourceMetrics.
 */
const publicationDetails = (metadata?: IdentifierSummary | null) =>
  [
    { label: "Publisher", value: metadata?.publisher },
    { label: "Published in", value: metadata?.container },
    { label: "Date", value: metadata?.publishedDate },
    { label: "License", value: metadata?.licenseName },
  ].filter(({ value }) => value);

/** Whether "Details" has anything to show */
const resourceHasDetails = (resource: Parameters<typeof resourceMetrics>[0]) =>
  publicationDetails(resource.metadata).length > 0 ||
  resourceMetrics(resource).length > 0;

/** Resources whose details are open */
const openDetails = ref<string[]>([]);

const toggleDetails = (id: string) => {
  openDetails.value = openDetails.value.includes(id)
    ? openDetails.value.filter((openId) => openId !== id)
    : [...openDetails.value, id];
};

/** The page a resource lives at, skipping the identifiers.org redirect */
const targetUrl = (type: string, value: string) =>
  (type === "url" ? undefined : getProviderUrl(type, value)) ??
  identifierLink(type, value);

const collectionUrl = computed(() => `${SITE_URL}/view/c${collectionId.value}`);
const versionUrl = computed(() => `${SITE_URL}/view/v${data.value?.id}`);

/** The custom address, which can change, so never cite it */
const customUrl = computed(() =>
  data.value?.collection.slug
    ? `${SITE_URL}/view/${data.value.collection.slug}`
    : undefined,
);

// A custom address shows the same page as the collection's permanent one
const pageUrl = computed(() =>
  /^[cv]\d+$/.test(identifier)
    ? `${SITE_URL}/view/${identifier}`
    : collectionUrl.value,
);

useHead({ link: [{ href: pageUrl, rel: "canonical" }] });

// Null while a DOI is being registered. Until DOIs are set up at all, these are
// placeholders that don't resolve
const collectionDoi = computed(() =>
  data.value && !data.value.dois.enabled
    ? buildCollectionDoi(PLACEHOLDER_DOI_PREFIX, data.value.collectionId)
    : (data.value?.dois.collection ?? null),
);
const versionDoi = computed(() =>
  data.value && !data.value.dois.enabled
    ? buildVersionDoi(PLACEHOLDER_DOI_PREFIX, data.value.id)
    : (data.value?.dois.version ?? null),
);

/* -------------------------------------------------------------------------- */
/*                                   Layout                                   */
/* -------------------------------------------------------------------------- */

type LayoutKey = "person" | "project" | "organization" | "other";

type TabKey =
  | "resources"
  | "members"
  | "relations"
  | "changelog"
  | "versions"
  | "links"
  | "impact";

interface LayoutConfig {
  /** Tabs to show, in order. Anything left out is hidden for this type */
  tabs: TabKey[];
  resourcesLabel: string;
  linksLabel: string;
  /** Show the formal citation block on the share tab */
  showCitation: boolean;
  /** Show the per-type output counts above the tabs */
  showOutputSummary: boolean;
  /** List people (ORCID resources) under Members instead of with the outputs */
  peopleAsMembers: boolean;
  descriptionHeading?: string;
  /** What the collection is about, linked from the header */
  subject?: "orcid" | "ror";
  keywordsLabel: string;
  websiteLabel: string;
  /**
   * Descriptive fields this type uses; mirrors the settings form, which keeps
   * values a type leaves out so switching back doesn't lose them
   */
  showCareer: boolean;
  showDates: boolean;
  showFunding: boolean;
  showLicense: boolean;
}

/**
 * Each collection type puts different things first: a project is a citable
 * bundle with a history, a person is a profile with a body of work, and an
 * organization is a group of people and what they've produced
 */
const LAYOUTS: Record<LayoutKey, LayoutConfig> = {
  organization: {
    descriptionHeading: "About",
    linksLabel: "Share",
    resourcesLabel: "Outputs",
    showCitation: false,
    showOutputSummary: true,
    peopleAsMembers: true,
    subject: "ror",
    keywordsLabel: "Topics",
    websiteLabel: "Website",
    showCareer: false,
    showDates: false,
    showFunding: false,
    showLicense: false,
    tabs: ["resources", "members", "relations", "impact", "versions", "links"],
  },
  other: {
    linksLabel: "Cite & share",
    resourcesLabel: "Resources",
    showCitation: true,
    showOutputSummary: false,
    peopleAsMembers: false,
    keywordsLabel: "Keywords",
    websiteLabel: "Website",
    showCareer: false,
    showDates: false,
    showFunding: true,
    showLicense: true,
    tabs: [
      "resources",
      "relations",
      "changelog",
      "versions",
      "links",
      "impact",
    ],
  },
  person: {
    descriptionHeading: "About",
    linksLabel: "Share",
    resourcesLabel: "Outputs",
    showCitation: false,
    showOutputSummary: true,
    peopleAsMembers: false,
    subject: "orcid",
    keywordsLabel: "Interests",
    websiteLabel: "Homepage",
    showCareer: true,
    showDates: false,
    showFunding: false,
    showLicense: false,
    tabs: ["resources", "impact", "versions", "links"],
  },
  project: {
    linksLabel: "Cite & share",
    resourcesLabel: "Resources",
    showCitation: true,
    showOutputSummary: false,
    peopleAsMembers: false,
    keywordsLabel: "Keywords",
    websiteLabel: "Project website",
    showCareer: false,
    showDates: true,
    showFunding: true,
    showLicense: true,
    tabs: [
      "resources",
      "relations",
      "changelog",
      "versions",
      "links",
      "impact",
    ],
  },
};

const isLayoutKey = (value: unknown): value is LayoutKey =>
  typeof value === "string" && value in LAYOUTS;

const collectionLayout = computed<LayoutKey>(() =>
  isLayoutKey(data.value?.type) ? data.value.type : "other",
);

// Preview switch: ?layout=person overrides the collection's own type
const layout = computed<LayoutKey>({
  get: () =>
    isLayoutKey(route.query.layout)
      ? route.query.layout
      : collectionLayout.value,
  set: (value) => {
    router.replace({
      query: {
        ...route.query,
        layout: value === collectionLayout.value ? undefined : value,
      },
    });
  },
});

const layoutConfig = computed(() => LAYOUTS[layout.value]);

// Person and organization pages keep identity details in a sidebar
const hasSidebar = computed(
  () => layout.value === "person" || layout.value === "organization",
);

const layoutOptions = COLLECTION_TYPE_JSON.map((option) => ({
  label: option.label,
  value: option.value,
  icon: option.icon,
}));

// A person collection is about its first creator
const person = computed(() => creators.value[0]);

const orcidUrl = (creator?: CollectionCreator) =>
  creator?.identifier && creator.identifierType?.toLowerCase() === "orcid"
    ? `https://orcid.org/${creator.identifier}`
    : undefined;

/* -------------------------------------------------------------------------- */
/*                             Descriptive details                            */
/* -------------------------------------------------------------------------- */

/**
 * Who or what the collection is about: its own ORCID or ROR ID when set. A
 * person without one falls back to their first creator's ORCID
 */
const subject = computed(() => {
  const kind = layoutConfig.value.subject;
  const version = data.value;

  if (!kind) return undefined;

  if (version?.subjectIdentifier && version.subjectIdentifierType === kind) {
    return {
      identifier: version.subjectIdentifier,
      url: `https://${kind === "orcid" ? "orcid.org" : "ror.org"}/${version.subjectIdentifier}`,
    };
  }

  if (kind === "orcid" && orcidUrl(person.value)) {
    return {
      identifier: person.value!.identifier!,
      url: orcidUrl(person.value)!,
    };
  }

  return undefined;
});

const keywords = computed(() => data.value?.keywords ?? []);

const website = computed(() => {
  const url = safeHttpUrl(data.value?.websiteUrl);

  if (!url) return undefined;

  const { hostname, pathname } = new URL(url);

  return {
    display: `${hostname.replace(/^www\./, "")}${pathname === "/" ? "" : pathname}`,
    url,
  };
});

const license = computed(() => {
  const id = data.value?.license;

  if (!layoutConfig.value.showLicense || !id) return undefined;

  const known = LICENSE_JSON.find((option) => option.value === id);

  return {
    id,
    label: known?.label ?? id,
    description: known?.description,
    url: `https://spdx.org/licenses/${encodeURIComponent(id)}.html`,
  };
});

/** A project date, worded with only the parts that were given */
const projectDate = (value?: string | null) => {
  if (!value) return undefined;

  const date = $dayjs(value);
  const precision = partialDatePrecision(value);

  return {
    end: date.endOf(precision),
    long: date.format(
      { day: "MMMM D, YYYY", month: "MMMM YYYY", year: "YYYY" }[precision],
    ),
    short: date.format(precision === "year" ? "YYYY" : "MMM YYYY"),
  };
};

const projectPeriod = computed(() => {
  if (!layoutConfig.value.showDates) return undefined;

  const start = projectDate(data.value?.startDate);
  const end = projectDate(data.value?.endDate);

  if (!start && !end) return undefined;

  const period = [start?.short, end?.short ?? "Present"];

  // A project within one year or month reads as just that
  const label = start
    ? [...new Set(period)].join(" – ")
    : `Until ${end!.short}`;

  const tooltip = [
    start && `Started ${start.long}`,
    end
      ? `${end.end.isBefore($dayjs()) ? "Ended" : "Ends"} ${end.long}`
      : "No end date set",
  ]
    .filter(Boolean)
    .join(" · ");

  return { label, tooltip };
});

const fundingReferences = computed(() =>
  layoutConfig.value.showFunding && Array.isArray(data.value?.fundingReferences)
    ? (data.value.fundingReferences as unknown as FundingReference[])
    : [],
);

/** A person's positions and education, leaving out empty lists */
const careerSections = computed(() =>
  layoutConfig.value.showCareer
    ? [
        {
          title: "Professional positions",
          entries: data.value?.positions ?? [],
        },
        { title: "Education", entries: data.value?.education ?? [] },
      ].filter(({ entries }) => entries.length)
    : [],
);

/** Where a funder identifier resolves to, if anywhere */
const funderUrl = (funding: FundingReference) => {
  const id = funding.funderIdentifier?.trim();

  if (!id) return undefined;

  if (safeHttpUrl(id)) return id;

  if (funding.funderIdentifierType === "ROR") return `https://ror.org/${id}`;

  if (funding.funderIdentifierType === "Crossref Funder ID") {
    return `https://doi.org/${id.startsWith("10.13039/") ? id : `10.13039/${id}`}`;
  }

  return undefined;
};

const hasDetails = computed(
  () => !!(website.value || license.value || projectPeriod.value),
);

/** A resource that points at a person rather than a piece of work */
const isPersonResource = (resource: { identifierType: string }) =>
  resource.identifierType?.toLowerCase() === "orcid";

const normalizeOrcid = (value?: string | null) =>
  value
    ?.trim()
    .toUpperCase()
    .replace(/^HTTPS?:\/\/ORCID\.ORG\//, "") ?? "";

// What shows under Outputs: everything, unless people are listed as members
const outputResources = computed(() =>
  layoutConfig.value.peopleAsMembers
    ? resources.value.filter((resource) => !isPersonResource(resource))
    : resources.value,
);

interface Member {
  key: string;
  name: string;
  /** Affiliation for a creator, the resource's description for a person resource */
  detail?: string;
  orcid?: string;
  /** Set when the member came from the resource list */
  resourceId?: string;
}

// Creators first, then any ORCID resources that aren't already a creator
const members = computed<Member[]>(() => {
  const list: Member[] = creators.value.map((creator, index) => ({
    key: `creator-${creator.creatorIndex ?? index}`,
    name: creator.creatorName,
    detail: creator.affiliation || undefined,
    orcid: orcidUrl(creator) ? normalizeOrcid(creator.identifier) : undefined,
  }));

  if (!layoutConfig.value.peopleAsMembers) return list;

  const known = new Set(list.map((member) => member.orcid).filter(Boolean));

  for (const resource of resources.value) {
    if (!isPersonResource(resource)) continue;

    const orcid = normalizeOrcid(resource.identifier);

    if (known.has(orcid)) continue;

    known.add(orcid);

    list.push({
      key: `resource-${resource.id}`,
      name: resource.title || orcid,
      detail: resource.description || undefined,
      orcid,
      resourceId: resource.id,
    });
  }

  return list;
});

// Resource counts by type, largest first, for the output summary tiles
const outputSummary = computed(() => {
  const counts = new Map<string, number>();

  for (const resource of outputResources.value) {
    const key = resource.resourceType || "other";

    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([type, count]) => ({ type, count, ...resourceType(type) }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
});

/* -------------------------------------------------------------------------- */
/*                            Structured data (JSON-LD)                       */
/* -------------------------------------------------------------------------- */

const collectionImage = computed(() =>
  entityAvatarUrl(
    data.value?.collection.id,
    withCacheBuster(
      data.value?.collection.imageUrl,
      data.value?.collection.updated,
    ),
  ),
);

/**
 * Describes the page for search engines, following the layout: a person or
 * organization page is a profile of them, and any other collection is a
 * citable bundle of resources, with its DOI once that is registered.
 */
const schemaNodes = computed(() => {
  if (!data.value) return [];

  const name = data.value.collectionTitle || "Untitled collection";
  const description = data.value.collectionDescription || undefined;
  const image = data.value.collection.imageUrl || undefined;

  const creatorNode = (creator: CollectionCreator) =>
    creator.nameType?.toLowerCase() === "organizational"
      ? {
          "@type": "Organization",
          name: creator.creatorName,
          sameAs:
            creator.identifier &&
            creator.identifierType?.toLowerCase() === "ror"
              ? `https://ror.org/${creator.identifier}`
              : undefined,
        }
      : {
          "@type": "Person",
          name: creator.creatorName,
          givenName: creator.givenName || undefined,
          familyName: creator.familyName || undefined,
          sameAs: orcidUrl(creator),
          affiliation: creator.affiliation
            ? { "@type": "Organization", name: creator.affiliation }
            : undefined,
        };

  if (layout.value === "person" || layout.value === "organization") {
    const id = `${pageUrl.value}#${layout.value}`;
    const sameAs = [subject.value?.url, website.value?.url].filter(
      (url): url is string => !!url,
    );

    const entity =
      layout.value === "person"
        ? definePerson({
            "@id": id,
            name: person.value?.creatorName || name,
            givenName: person.value?.givenName || undefined,
            familyName: person.value?.familyName || undefined,
            description,
            image,
            url: website.value?.url,
            sameAs,
            affiliation: person.value?.affiliation
              ? { "@type": "Organization", name: person.value.affiliation }
              : undefined,
            knowsAbout: keywords.value.length ? keywords.value : undefined,
          })
        : defineOrganization({
            "@id": id,
            name,
            description,
            logo: image,
            url: website.value?.url,
            sameAs,
            knowsAbout: keywords.value.length ? keywords.value : undefined,
            // Creators keep their own type; people listed as resources
            member: [
              ...creators.value.map(creatorNode),
              ...members.value
                .filter((member) => member.resourceId)
                .map((member) => ({
                  "@type": "Person",
                  name: member.name,
                  sameAs: `https://orcid.org/${member.orcid}`,
                })),
            ],
          });

    return [
      defineWebPage({
        "@type": "ProfilePage",
        mainEntity: { "@id": id },
        dateModified: data.value.publishedOn ?? undefined,
      }),
      entity,
    ];
  }

  const id = `${pageUrl.value}#collection`;

  return [
    defineWebPage({
      "@type": "CollectionPage",
      mainEntity: { "@id": id },
    }),
    {
      "@type": "Collection",
      "@id": id,
      name,
      description,
      image,
      url: versionUrl.value,
      identifier: data.value.dois.version
        ? `https://doi.org/${data.value.dois.version}`
        : undefined,
      version: data.value.name || undefined,
      datePublished: data.value.publishedOn ?? undefined,
      keywords: keywords.value.length ? keywords.value : undefined,
      license: license.value?.url,
      creator: creators.value.length
        ? creators.value.map(creatorNode)
        : undefined,
      funder: fundingReferences.value.length
        ? fundingReferences.value.map((funding) => ({
            "@type": "Organization",
            name: funding.funderName,
            sameAs: funderUrl(funding),
          }))
        : undefined,
      collectionSize: resources.value.length,
      hasPart: resources.value.map((resource) => ({
        "@type": "CreativeWork",
        name: resource.title || "Untitled resource",
        description: resource.description || undefined,
        url: identifierLink(resource.identifierType, resource.identifier),
        additionalType: resourceType(resource.resourceType).label,
      })),
      sameAs: website.value?.url,
      publisher: { "@id": `${SITE_URL}/#identity` },
    },
  ];
});

useSchemaOrg(schemaNodes);

/** This version's records in the public API */
const apiUrl = computed(() => `/api/v1/collections/v${data.value?.id}`);

// FAIR Signposting's link to metadata, which Unhead's types don't list
const DESCRIBED_BY = "describedby" as "alternate";

// Lets harvesters find the machine-readable records from the page
useHead({
  link: () =>
    data.value
      ? [
          {
            href: `${SITE_URL}${apiUrl.value}`,
            rel: "alternate",
            type: "application/json",
          },
          {
            href: `${SITE_URL}${apiUrl.value}/datacite`,
            rel: DESCRIBED_BY,
            type: "application/vnd.datacite.datacite+json",
          },
          {
            href: `${SITE_URL}${apiUrl.value}/datacite.xml`,
            rel: DESCRIBED_BY,
            type: "application/xml",
          },
          {
            href: `${SITE_URL}${apiUrl.value}/ro-crate`,
            rel: DESCRIBED_BY,
            type: "application/ld+json",
          },
        ]
      : [],
});

/* -------------------------------------------------------------------------- */
/*                                    Tabs                                    */
/* -------------------------------------------------------------------------- */

const allTabItems = computed<Record<TabKey, TabsItem>>(() => ({
  members: {
    label: "Members",
    value: "members",
    icon: "i-lucide-users",
    slot: "members" as const,
    badge: {
      label: String(members.value.length),
      color: "neutral",
      variant: "subtle",
    },
  },
  resources: {
    label: layoutConfig.value.resourcesLabel,
    value: "resources",
    icon: "i-lucide-layers",
    slot: "resources" as const,
    badge: {
      label: String(outputResources.value.length),
      color: "neutral",
      variant: "subtle",
    },
  },
  relations: {
    label: "Relations",
    value: "relations",
    icon: "i-lucide-waypoints",
    slot: "relations" as const,
    badge: {
      label: String(relationCount.value),
      color: "neutral",
      variant: "subtle",
    },
  },
  changelog: {
    label: "Changelog",
    value: "changelog",
    icon: "i-lucide-history",
    slot: "changelog" as const,
  },
  versions: {
    label: "Versions",
    value: "versions",
    icon: "i-lucide-git-branch",
    slot: "versions" as const,
    badge: {
      label: String(versions.value.length),
      color: "neutral",
      variant: "subtle",
    },
  },
  links: {
    label: layoutConfig.value.linksLabel,
    value: "links",
    icon: "i-lucide-link",
    slot: "links" as const,
  },
  impact: {
    label: "Impact",
    value: "impact",
    icon: "i-lucide-chart-no-axes-column",
    slot: "impact" as const,
  },
}));

const tabItems = computed<TabsItem[]>(() =>
  layoutConfig.value.tabs.map((key) => allTabItems.value[key]),
);

// Keep the open tab in the URL so it can be shared and survives a reload
const activeTab = computed({
  get: () => {
    const tab = String(route.query.tab ?? "resources");

    return tabItems.value.some((item) => item.value === tab)
      ? tab
      : "resources";
  },
  set: (tab: string) => {
    router.replace({
      query: { ...route.query, tab: tab === "resources" ? undefined : tab },
    });
  },
});

/* -------------------------------------------------------------------------- */
/*                                  Resources                                 */
/* -------------------------------------------------------------------------- */

const RESOURCES_PER_PAGE = 50;

const resourceSearch = ref("");
const resourcePage = ref(1);
const resourceList = useTemplateRef<HTMLElement>("resourceList");

/** Resource types whose lists are closed */
const collapsedTypes = ref<string[]>([]);

// Some layouts list people elsewhere, which changes what there is to page through
watch([resourceSearch, layout], () => {
  resourcePage.value = 1;
});

// A new filter opens every type, so it can't leave matches hidden
watch(resourceSearch, () => {
  collapsedTypes.value = [];
});

/** The pager is under the list, so start the new page from its top */
const goToResourcePage = async (page: number) => {
  resourcePage.value = page;

  await nextTick();
  resourceList.value?.scrollIntoView();
};

const groupedResources = computed(() => {
  const query = resourceSearch.value.trim().toLowerCase();

  const matches = outputResources.value.filter(
    (resource) =>
      !query ||
      resource.title.toLowerCase().includes(query) ||
      resource.description.toLowerCase().includes(query) ||
      resource.identifier.toLowerCase().includes(query) ||
      resourceSubType(resource)?.label.toLowerCase().includes(query),
  );

  const groups = new Map<string, typeof matches>();

  for (const resource of matches) {
    const key = resource.resourceType || "other";

    groups.set(key, [...(groups.get(key) ?? []), resource]);
  }

  return [...groups.entries()]
    .map(([type, items]) => ({
      type,
      ...resourceType(type),
      // Keep resources of the same subtype together (those without one last),
      // then alphabetical by title
      items: items.sort((a, b) => {
        const aSub = resourceSubType(a)?.label;
        const bSub = resourceSubType(b)?.label;

        if (aSub !== bSub) {
          if (!aSub) return 1;
          if (!bSub) return -1;

          return aSub.localeCompare(bSub);
        }

        return a.title.localeCompare(b.title, undefined, {
          sensitivity: "base",
        });
      }),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
});

// Where each group starts in the paged list. Collapsed groups take no room, so
// closing one brings the next types onto the page.
const positionedResourceGroups = computed(() => {
  let offset = 0;

  return groupedResources.value.map((group) => {
    const collapsed = collapsedTypes.value.includes(group.type);
    const start = offset;

    if (!collapsed) offset += group.items.length;

    return { ...group, collapsed, start, total: group.items.length };
  });
});

const visibleResourceCount = computed(() =>
  positionedResourceGroups.value.reduce(
    (sum, group) => sum + (group.collapsed ? 0 : group.total),
    0,
  ),
);

/** The page a group starts on; collapsed groups at the end stay on the last */
const resourceGroupPage = (start: number) =>
  Math.min(
    Math.floor(start / RESOURCES_PER_PAGE) + 1,
    Math.max(Math.ceil(visibleResourceCount.value / RESOURCES_PER_PAGE), 1),
  );

// One page of resources, running through the groups in order. A group can
// continue onto the next page, so it keeps its full count for the heading.
const pagedResourceGroups = computed(() => {
  const pageStart = (resourcePage.value - 1) * RESOURCES_PER_PAGE;
  const pageEnd = pageStart + RESOURCES_PER_PAGE;

  return positionedResourceGroups.value
    .map((group) => ({
      ...group,
      items: group.collapsed
        ? []
        : group.items.slice(
            Math.max(pageStart - group.start, 0),
            Math.max(pageEnd - group.start, 0),
          ),
    }))
    .filter((group) =>
      group.collapsed
        ? resourceGroupPage(group.start) === resourcePage.value
        : group.items.length > 0,
    );
});

const toggleResourceGroup = async (type: string) => {
  collapsedTypes.value = collapsedTypes.value.includes(type)
    ? collapsedTypes.value.filter((collapsedType) => collapsedType !== type)
    : [...collapsedTypes.value, type];

  const group = positionedResourceGroups.value.find(
    (option) => option.type === type,
  );
  const page = resourceGroupPage(group?.start ?? 0);

  // Closing a group that began on an earlier page moves its heading there
  if (page !== resourcePage.value) {
    resourcePage.value = page;

    await nextTick();
    document.getElementById(`resource-group-${type}`)?.scrollIntoView();
  }
};

const allTypesCollapsed = computed(() =>
  positionedResourceGroups.value.every((group) => group.collapsed),
);

const toggleAllResourceGroups = () => {
  collapsedTypes.value = allTypesCollapsed.value
    ? []
    : groupedResources.value.map((group) => group.type);
  resourcePage.value = 1;
};

/* -------------------------------------------------------------------------- */
/*                                  Relations                                 */
/* -------------------------------------------------------------------------- */

const RELATIONS_PER_PAGE = 50;

const relationSearch = ref("");
const relationPage = ref(1);

watch(relationSearch, () => {
  relationPage.value = 1;
});

const matchingRelations = computed(() => {
  const query = relationSearch.value.trim().toLowerCase();

  const matches = (...values: string[]) =>
    !query || values.some((value) => value.toLowerCase().includes(query));

  return {
    internal: internalRelations.value.filter((relation) =>
      matches(
        resourceTitle(relation.sourceId),
        relationLabel(relation.type),
        resourceTitle(relation.targetId),
      ),
    ),
    external: externalRelations.value.filter((relation) =>
      matches(
        resourceTitle(relation.sourceId),
        relationLabel(relation.type),
        relation.targetType,
        relation.target,
      ),
    ),
  };
});

const matchingRelationCount = computed(
  () =>
    matchingRelations.value.internal.length +
    matchingRelations.value.external.length,
);

// One page of the list, which runs through the internal relations first
const pagedRelations = computed(() => {
  const { internal, external } = matchingRelations.value;
  const start = (relationPage.value - 1) * RELATIONS_PER_PAGE;
  const end = start + RELATIONS_PER_PAGE;

  return {
    internal: internal.slice(start, end),
    external: external.slice(
      Math.max(start - internal.length, 0),
      Math.max(end - internal.length, 0),
    ),
  };
});

const recordClick = (resourceId: string) => {
  if (!resources.value.some((resource) => resource.id === resourceId)) return;

  $fetch(`/api/discover/collections/${data.value?.id}/${resourceId}`, {
    method: "POST",
  }).catch((error) => {
    console.error(error);
  });
};

/* -------------------------------------------------------------------------- */
/*                                    Stars                                   */
/* -------------------------------------------------------------------------- */

const starLoading = ref(false);
const starredStatus = ref(false);
const starCount = ref(0);

const { data: starStatusData, error: starStatusError } = await useFetch(
  `/api/discover/collections/${collectionId.value}/star`,
);

if (starStatusError.value) {
  console.error(starStatusError.value);
}

if (starStatusData.value) {
  starredStatus.value = starStatusData.value.starred;
  starCount.value = starStatusData.value.starCount;
}

const toggleStar = async () => {
  if (!loggedIn.value) {
    // Back to this page once signed in, to star it from there
    await navigateTo(loginPath(route.fullPath));

    return;
  }

  const starring = !starredStatus.value;

  starLoading.value = true;

  try {
    await $fetch(`/api/discover/collections/${collectionId.value}/star`, {
      method: starring ? "POST" : "DELETE",
    });

    starredStatus.value = starring;
    starCount.value += starring ? 1 : -1;
  } catch (error) {
    console.error(error);

    toast.add({
      title: "Something went wrong",
      color: "error",
      description: starring
        ? "We couldn't star this collection"
        : "We couldn't unstar this collection",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    starLoading.value = false;
  }
};

/* -------------------------------------------------------------------------- */
/*                              Copy, QR, export                              */
/* -------------------------------------------------------------------------- */

const { copy, isSupported: clipboardSupported } = useClipboard({
  legacy: true,
});

const copyToClipboard = async (text: string, what = "Link") => {
  if (!clipboardSupported.value) {
    toast.add({
      title: "Copying isn't supported in this browser",
      color: "error",
      icon: "i-lucide-circle-alert",
    });

    return;
  }

  await copy(text);

  toast.add({
    title: `${what} copied`,
    description: text,
    color: "success",
    icon: "i-lucide-circle-check",
  });
};

const qrOpen = ref(false);
const qrTarget = ref("");
const qrTitle = ref("");
const qrcode = useQRCode(qrTarget, { margin: 1, width: 320 });

const showQRCode = (url: string, title: string) => {
  qrTarget.value = url;
  qrTitle.value = title;
  qrOpen.value = true;
};

const downloadQRCode = () => {
  const link = document.createElement("a");

  link.download = `${qrTitle.value.replace(/\W+/g, "-").toLowerCase()}-qr.png`;
  link.href = qrcode.value;
  link.click();
};

/** The ending goes after the collection's title, e.g. ".json" */
const downloadFile = (contents: string, type: string, ending: string) => {
  if (!data.value) return;

  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `${data.value.collectionTitle}${ending}`;
  link.click();

  // prevent issues with slower devices
  setTimeout(() => URL.revokeObjectURL(url), 100);
};

/** Opens a file made in the browser in a new tab */
const viewFile = (contents: string, type: string) => {
  const url = URL.createObjectURL(
    new Blob([contents], { type: `${type};charset=utf-8` }),
  );

  window.open(url, "_blank", "noopener");

  // Long enough for the new tab to load it
  setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
};

/** Saves one of the public API's records as a file */
const downloadRecord = async (url: string, type: string, ending: string) => {
  try {
    const record = await $fetch<string>(url, { responseType: "text" });
    // The API's JSON is all on one line
    const contents = type.endsWith("json")
      ? JSON.stringify(JSON.parse(record), null, 2)
      : record;

    downloadFile(contents, type, ending);
  } catch {
    toast.add({
      title: "Couldn't download the metadata",
      description: "Please try again in a moment",
      color: "error",
      icon: "material-symbols:error",
    });
  }
};

/** Full collection, including resource relations; the only format import accepts */
const buildExportJson = () => {
  if (!data.value) return "";

  // Leave out details the collection's own type doesn't use (not the previewed
  // layout's): the database keeps them, but they aren't public
  const details = LAYOUTS[collectionLayout.value];

  // lineageId holds a canonicalId, which the file doesn't have; point at the
  // older resource's ID instead, if it's in this version too
  const idsByCanonicalId = new Map(
    resources.value.map(({ id, canonicalId }) => [canonicalId, id]),
  );

  const exportData = {
    // Marks the file as a collection export; the importer rejects anything else
    format: COLLECTION_EXPORT_FORMAT,
    formatVersion: COLLECTION_EXPORT_FORMAT_VERSION,
    // Where the file came from, as in the public API; the importer ignores both
    collectionId: `c${data.value.collection.id}`,
    versionId: `v${data.value.id}`,
    title: data.value.collectionTitle,
    // Order in the list is the creator order; the stored index is redundant
    creators: creators.value.map(
      ({ creatorIndex: _creatorIndex, ...creator }) => creator,
    ),
    description: data.value.collectionDescription,
    ...(details.showCareer && {
      education: data.value.education,
      positions: data.value.positions,
    }),
    ...(details.showDates && {
      endDate: data.value.endDate,
      startDate: data.value.startDate,
    }),
    ...(details.showFunding && {
      fundingReferences: data.value.fundingReferences,
    }),
    keywords: data.value.keywords,
    ...(details.showLicense && { license: data.value.license }),
    ...(details.subject &&
      details.subject === data.value.subjectIdentifierType && {
        subjectIdentifier: data.value.subjectIdentifier,
        subjectIdentifierType: data.value.subjectIdentifierType,
      }),
    relations: {
      external: externalRelations.value.map((relation) => ({
        resourceType: relation.resourceType,
        sourceId: relation.sourceId,
        target: relation.target,
        targetType: relation.targetType,
        type: relation.type,
      })),
      internal: internalRelations.value.map((relation) => ({
        resourceType: relation.resourceType,
        sourceId: relation.sourceId,
        targetId: relation.targetId,
        type: relation.type,
      })),
    },
    resources: resources.value.map((resource) => ({
      id: resource.id,
      title: resource.title,
      description: resource.description,
      identifier: resource.identifier,
      identifierType: resource.identifierType,
      resourceType: resource.resourceType,
      resourceSubType: resource.resourceSubType,
      versionLabel: resource.versionLabel,
      newVersionOf: resource.lineageId
        ? idsByCanonicalId.get(resource.lineageId)
        : undefined,
    })),
    type: data.value.type,
    version: data.value.name,
    publishedOn: data.value.publishedOn,
    changelog: data.value.changelog,
    websiteUrl: data.value.websiteUrl,
  };

  return JSON.stringify(exportData, null, 2);
};

// Each can be downloaded, or viewed in a new tab: at its public API address if
// it has one (`viewUrl`), otherwise as a file made in the browser (`view`)
const metadataFormats = computed(() => [
  {
    label: "JSON",
    description: "Full copy to import into a workspace",
    icon: "i-lucide-file-json",
    download: () =>
      downloadFile(buildExportJson(), "application/json", ".json"),
    view: () => viewFile(buildExportJson(), "application/json"),
  },
  {
    label: "DataCite XML",
    description: "Citation metadata for repository deposits",
    icon: "i-lucide-file-code",
    download: () =>
      downloadRecord(
        `${apiUrl.value}/datacite.xml`,
        "application/xml",
        "-datacite.xml",
      ),
    viewUrl: `${apiUrl.value}/datacite.xml`,
  },
  {
    label: "DataCite JSON",
    description: "Citation metadata in JSON format",
    icon: "i-lucide-file-json",
    download: () =>
      downloadRecord(
        `${apiUrl.value}/datacite`,
        "application/json",
        "-datacite.json",
      ),
    viewUrl: `${apiUrl.value}/datacite`,
  },
  {
    label: "RO-Crate",
    description: "Linked data with resource relations",
    icon: "i-lucide-package",
    download: () =>
      downloadRecord(
        `${apiUrl.value}/ro-crate`,
        "application/ld+json",
        "-ro-crate-metadata.json",
      ),
    viewUrl: `${apiUrl.value}/ro-crate`,
  },
]);

/* -------------------------------------------------------------------------- */
/*                               Cite and share                               */
/* -------------------------------------------------------------------------- */

const doiLinks = (doi: string | null) =>
  doi
    ? [
        {
          label: "DOI",
          icon: "i-simple-icons-doi",
          display: doi,
          url: `https://doi.org/${doi}`,
        },
      ]
    : [];

const linkGroups = computed(() => [
  {
    title: "This version",
    icon: "i-lucide-tag",
    description: `Always resolves to version ${data.value?.name}, even after newer versions are published.`,
    links: [
      ...doiLinks(versionDoi.value),
      {
        label: "URL",
        icon: "i-lucide-link",
        display: versionUrl.value,
        url: versionUrl.value,
      },
    ],
  },
  {
    title: "Latest version",
    icon: "i-lucide-layers",
    description:
      "Always resolves to the newest published version of this collection.",
    links: [
      ...(customUrl.value
        ? [
            {
              label: "Custom address",
              icon: "i-lucide-at-sign",
              display: customUrl.value,
              url: customUrl.value,
            },
          ]
        : []),
      ...doiLinks(collectionDoi.value),
      {
        label: customUrl.value ? "Permanent URL" : "URL",
        icon: "i-lucide-link",
        display: collectionUrl.value,
        url: collectionUrl.value,
      },
    ],
  },
]);

const escapeAttribute = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * Fits short lists, so the frame isn't mostly blank. Longer ones scroll. The
 * minimum leaves room for resources added after the code was pasted.
 */
const embedHeight = computed(() =>
  Math.min(480, Math.max(240, 120 + 105 * (data.value?.Resource.length ?? 0))),
);

/** HTML that shows the latest version's resources on another website */
const embedCode = computed(
  () =>
    `<iframe src="${SITE_URL}/embed/c${collectionId.value}" title="${escapeAttribute(data.value?.collectionTitle || "Collection")}" width="100%" height="${embedHeight.value}" style="border: 1px solid #ddd; border-radius: 8px" loading="lazy"></iframe>`,
);

const citation = computed(() => {
  const names = creators.value.map((creator) => creator.creatorName).join("; ");
  // The year in UTC, as in the DOI's metadata, whatever the reader's timezone
  const year = data.value?.publishedOn?.slice(0, 4) ?? "n.d.";
  const link = versionDoi.value
    ? `https://doi.org/${versionDoi.value}`
    : versionUrl.value;

  return `${names ? `${names}. ` : ""}(${year}). ${data.value?.collectionTitle} (Version ${data.value?.name}) [Collection]. ${APP_NAME}. ${link}`;
});
</script>

<template>
  <UContainer>
    <UPage>
      <UPageBody>
        <template v-if="data">
          <UAlert
            v-if="!data.isLatestVersion"
            color="warning"
            variant="subtle"
            icon="i-lucide-info"
            title="You're viewing an older version"
            :description="`A newer version of this collection has been published since ${data.name}.`"
            orientation="horizontal"
            :actions="[
              {
                label: 'Go to latest version',
                to: `/view/c${collectionId}`,
                color: 'warning',
                variant: 'solid',
                trailingIcon: 'i-lucide-arrow-right',
              },
            ]"
            class="mb-8"
          />

          <!-- Layout preview switch -->
          <div
            class="mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-dashed border-(--ui-border-accented) px-4 py-2.5 text-sm"
          >
            <span class="flex items-center gap-1.5 text-(--ui-text-muted)">
              <UIcon name="i-lucide-layout-template" class="size-4" />
              Preview layout
            </span>

            <UFieldGroup size="sm" class="flex-wrap">
              <UButton
                v-for="option in layoutOptions"
                :key="option.value"
                :color="layout === option.value ? 'primary' : 'neutral'"
                :variant="layout === option.value ? 'solid' : 'outline'"
                :icon="option.icon"
                :label="option.label"
                :aria-pressed="layout === option.value"
                @click="layout = option.value as LayoutKey"
              />
            </UFieldGroup>

            <span
              v-if="layout !== collectionLayout"
              class="text-xs text-(--ui-text-dimmed)"
            >
              This collection's own type is
              {{ collectionType(collectionLayout).label.toLowerCase() }}
            </span>
          </div>

          <!-- Star and export, shared by every layout -->
          <DefineActions>
            <div class="flex flex-wrap items-center gap-2">
              <UFieldGroup>
                <UTooltip
                  :text="
                    loggedIn
                      ? starredStatus
                        ? 'Remove your star'
                        : 'Star this collection'
                      : 'Sign in to star this collection'
                  "
                >
                  <UButton
                    color="neutral"
                    variant="outline"
                    :icon="
                      starredStatus
                        ? 'i-material-symbols-star-rounded'
                        : 'i-material-symbols-star-outline-rounded'
                    "
                    :loading="starLoading"
                    :ui="{
                      leadingIcon: starredStatus ? 'text-amber-400' : '',
                    }"
                    @click="toggleStar"
                  >
                    {{ starredStatus ? "Starred" : "Star" }}
                  </UButton>
                </UTooltip>

                <UBadge
                  color="neutral"
                  variant="outline"
                  size="lg"
                  class="tabular-nums"
                >
                  {{ displayAbbreviatedNumber(starCount) }}
                </UBadge>
              </UFieldGroup>

              <!-- Not a dropdown menu: a menu item can't hold a second button -->
              <UPopover
                :content="{ align: 'end' }"
                :ui="{ content: 'w-84 max-w-[calc(100vw-2rem)] p-1' }"
              >
                <UButton
                  color="neutral"
                  variant="outline"
                  icon="i-lucide-download"
                  trailing-icon="i-lucide-chevron-down"
                  class="whitespace-nowrap"
                >
                  Download metadata
                </UButton>

                <template #content="{ close }">
                  <ul>
                    <li
                      v-for="format in metadataFormats"
                      :key="format.label"
                      class="flex items-center gap-1"
                    >
                      <UButton
                        color="neutral"
                        variant="ghost"
                        :icon="format.icon"
                        class="min-w-0 flex-1 items-start text-left font-normal"
                        @click="
                          format.download();
                          close();
                        "
                      >
                        <span class="min-w-0">
                          <span class="block"
                            ><span class="sr-only">Download </span
                            >{{ format.label }}</span
                          >

                          <span class="block text-(--ui-text-muted)">
                            {{ format.description }}
                          </span>
                        </span>
                      </UButton>

                      <UTooltip text="View in a new tab">
                        <UButton
                          color="neutral"
                          variant="ghost"
                          size="sm"
                          icon="i-lucide-external-link"
                          :aria-label="`View ${format.label} in a new tab`"
                          :to="format.viewUrl"
                          :external="!!format.viewUrl"
                          :target="format.viewUrl ? '_blank' : undefined"
                          @click="
                            format.view?.();
                            close();
                          "
                        />
                      </UTooltip>
                    </li>
                  </ul>
                </template>
              </UPopover>
            </div>
          </DefineActions>

          <DefineVersionDetails>
            <dl
              class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm"
            >
              <dt class="flex items-center gap-2 text-(--ui-text-muted)">
                <UIcon name="i-lucide-tag" class="size-4 shrink-0" />
                Version
              </dt>

              <dd class="flex flex-wrap items-center justify-end gap-1.5">
                <span class="font-mono text-(--ui-text-toned)">
                  {{ data.name || "N/A" }}
                </span>

                <UBadge
                  v-if="data.isLatestVersion"
                  color="primary"
                  variant="subtle"
                  size="sm"
                >
                  Latest
                </UBadge>
              </dd>

              <dt class="flex items-center gap-2 text-(--ui-text-muted)">
                <UIcon name="i-lucide-eye" class="size-4 shrink-0" />
                Views
              </dt>

              <dd class="text-right text-(--ui-text-toned) tabular-nums">
                {{ displayAbbreviatedNumber(fakeViewCount(data.collectionId)) }}
              </dd>

              <template v-if="data.publishedOn">
                <dt class="flex items-center gap-2 text-(--ui-text-muted)">
                  <UIcon name="i-lucide-calendar" class="size-4 shrink-0" />
                  Published
                </dt>

                <dd class="text-right text-(--ui-text-toned)">
                  <UTooltip
                    :text="
                      $dayjs(data.publishedOn).format('MMMM D, YYYY - h:mm A')
                    "
                  >
                    <span>
                      {{ $dayjs(data.publishedOn).format("MMM D, YYYY") }}
                    </span>
                  </UTooltip>
                </dd>
              </template>
            </dl>
          </DefineVersionDetails>

          <div
            :class="
              layout === 'person'
                ? 'flex flex-col gap-10 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-14'
                : layout === 'organization'
                  ? 'flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-x-14 lg:gap-y-10'
                  : ''
            "
          >
            <!-- Person: a profile sidebar -->
            <aside
              v-if="layout === 'person'"
              class="flex flex-col gap-6 lg:sticky lg:top-24"
            >
              <div class="flex items-center gap-5 lg:flex-col lg:items-start">
                <UAvatar
                  :src="collectionImage"
                  :alt="data.collectionTitle || person?.creatorName"
                  class="size-24 shrink-0 text-3xl ring-1 ring-(--ui-border) sm:size-28 lg:size-44 lg:text-5xl"
                />

                <h1
                  class="min-w-0 text-2xl font-bold text-pretty text-(--ui-text-highlighted)"
                >
                  {{ data.collectionTitle || "Untitled collection" }}
                </h1>
              </div>

              <ul
                v-if="person?.affiliation || subject || website"
                class="flex flex-col gap-2.5 text-sm text-(--ui-text-toned)"
              >
                <li v-if="person?.affiliation" class="flex items-start gap-2">
                  <UIcon
                    name="i-lucide-building-2"
                    class="mt-0.5 size-4 shrink-0 text-(--ui-text-muted)"
                  />
                  {{ person.affiliation }}
                </li>

                <li v-if="subject">
                  <ULink
                    :to="subject.url"
                    target="_blank"
                    class="flex items-center gap-2 font-mono text-xs"
                  >
                    <UIcon
                      name="i-simple-icons-orcid"
                      class="size-4 shrink-0"
                    />
                    {{ subject.identifier }}
                  </ULink>
                </li>

                <li v-if="website" class="min-w-0">
                  <ULink
                    :to="website.url"
                    target="_blank"
                    rel="noopener"
                    class="flex min-w-0 items-center gap-2"
                  >
                    <UIcon
                      name="i-lucide-globe"
                      class="size-4 shrink-0 text-(--ui-text-muted)"
                    />

                    <span class="truncate">{{ website.display }}</span>
                  </ULink>
                </li>
              </ul>

              <ReuseActions />

              <section
                v-if="keywords.length"
                class="flex flex-col gap-2.5 border-t border-(--ui-border) pt-6"
              >
                <h2
                  class="text-xs font-semibold tracking-wide text-(--ui-text-muted) uppercase"
                >
                  {{ layoutConfig.keywordsLabel }}
                </h2>

                <ul class="flex flex-wrap gap-1.5">
                  <li v-for="keyword in keywords" :key="keyword">
                    <UBadge color="neutral" variant="soft">
                      {{ keyword }}
                    </UBadge>
                  </li>
                </ul>
              </section>

              <div class="border-t border-(--ui-border) pt-6">
                <ReuseVersionDetails />
              </div>
            </aside>

            <!-- Organization: logo, name and registry ID -->
            <header
              v-else-if="layout === 'organization'"
              class="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6 lg:col-span-2"
            >
              <div
                class="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-(--ui-bg-elevated) ring-1 ring-(--ui-border) sm:size-28"
              >
                <NuxtImg
                  :src="collectionImage"
                  :alt="data.collectionTitle"
                  class="size-full object-cover"
                />
              </div>

              <div class="flex min-w-0 flex-1 flex-col gap-2">
                <h1
                  class="text-3xl font-bold text-pretty text-(--ui-text-highlighted) sm:text-4xl"
                >
                  {{ data.collectionTitle || "Untitled collection" }}
                </h1>

                <UTooltip
                  v-if="subject"
                  text="Research Organization Registry ID"
                >
                  <ULink
                    :to="subject.url"
                    target="_blank"
                    class="flex items-center gap-1.5 self-start font-mono text-xs text-(--ui-text-toned)"
                  >
                    <UIcon
                      name="i-lucide-landmark"
                      class="size-4 shrink-0 text-(--ui-text-muted)"
                    />
                    ROR {{ subject.identifier }}
                  </ULink>
                </UTooltip>
              </div>

              <div class="shrink-0">
                <ReuseActions />
              </div>
            </header>

            <!-- Header -->
            <header
              v-else
              class="flex flex-col gap-6 lg:flex-row lg:items-start"
            >
              <NuxtImg
                :src="collectionImage"
                :alt="data.collectionTitle"
                class="size-24 shrink-0 rounded-xl object-cover ring-1 ring-(--ui-border) sm:size-28"
              />

              <div class="flex min-w-0 flex-1 flex-col gap-3">
                <div
                  class="flex flex-wrap items-center gap-2 text-sm text-(--ui-text-muted)"
                >
                  <UBadge
                    color="neutral"
                    variant="outline"
                    :icon="collectionType(data.type).icon"
                    :ui="{ leadingIcon: collectionTypeColor(data.type).text }"
                  >
                    {{ collectionType(data.type).label }}
                  </UBadge>

                  <UBadge
                    color="success"
                    variant="subtle"
                    icon="i-lucide-tag"
                    class="font-mono"
                  >
                    {{ data.name || "N/A" }}
                  </UBadge>

                  <UBadge
                    v-if="data.isLatestVersion"
                    color="primary"
                    variant="subtle"
                  >
                    Latest
                  </UBadge>

                  <UBadge
                    color="neutral"
                    variant="subtle"
                    icon="i-lucide-eye"
                    class="tabular-nums"
                  >
                    {{
                      displayAbbreviatedNumber(fakeViewCount(data.collectionId))
                    }}
                    views
                  </UBadge>

                  <UTooltip
                    v-if="data.publishedOn"
                    :text="
                      $dayjs(data.publishedOn).format('MMMM D, YYYY - h:mm A')
                    "
                  >
                    <span class="flex items-center gap-1.5">
                      <UIcon name="i-lucide-calendar" class="size-4" />
                      Published
                      {{ $dayjs(data.publishedOn).format("MMM D, YYYY") }}
                    </span>
                  </UTooltip>
                </div>

                <h1
                  class="text-3xl font-bold text-pretty text-(--ui-text-highlighted) sm:text-4xl"
                >
                  {{ data.collectionTitle || "Untitled collection" }}
                </h1>

                <ul
                  v-if="creators.length"
                  class="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm"
                >
                  <li
                    v-for="(creator, index) in creators"
                    :key="creator.creatorIndex ?? index"
                  >
                    <UTooltip
                      :text="creator.affiliation || 'No affiliation provided'"
                    >
                      <span
                        class="cursor-help text-(--ui-text-toned) underline decoration-(--ui-border-accented) decoration-dotted underline-offset-4 hover:text-(--ui-text-highlighted)"
                        >{{ creator.creatorName }}</span
                      >
                    </UTooltip>

                    <span
                      v-if="index < creators.length - 1"
                      class="text-(--ui-text-dimmed)"
                      >;</span
                    >
                  </li>
                </ul>
              </div>

              <!-- Actions -->
              <div class="flex shrink-0 flex-col gap-3 lg:items-end">
                <ReuseActions />
              </div>
            </header>

            <!-- Organization: website, research areas and version -->
            <aside
              v-if="layout === 'organization'"
              class="flex flex-col gap-6 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-2"
            >
              <section
                v-if="website"
                class="flex flex-col gap-2.5 border-t border-(--ui-border) pt-6 text-sm first:border-t-0 first:pt-0"
              >
                <h2
                  class="text-xs font-semibold tracking-wide text-(--ui-text-muted) uppercase"
                >
                  {{ layoutConfig.websiteLabel }}
                </h2>

                <ULink
                  :to="website.url"
                  target="_blank"
                  rel="noopener"
                  class="flex min-w-0 items-center gap-2 text-(--ui-text-toned)"
                >
                  <UIcon
                    name="i-lucide-globe"
                    class="size-4 shrink-0 text-(--ui-text-muted)"
                  />

                  <span class="truncate">{{ website.display }}</span>
                </ULink>
              </section>

              <section
                v-if="keywords.length"
                class="flex flex-col gap-2.5 border-t border-(--ui-border) pt-6 first:border-t-0 first:pt-0"
              >
                <h2
                  class="text-xs font-semibold tracking-wide text-(--ui-text-muted) uppercase"
                >
                  {{ layoutConfig.keywordsLabel }}
                </h2>

                <ul class="flex flex-wrap gap-1.5">
                  <li v-for="keyword in keywords" :key="keyword">
                    <UBadge color="neutral" variant="soft">
                      {{ keyword }}
                    </UBadge>
                  </li>
                </ul>
              </section>

              <div
                class="border-t border-(--ui-border) pt-6 first:border-t-0 first:pt-0"
              >
                <ReuseVersionDetails />
              </div>
            </aside>

            <div
              class="min-w-0"
              :class="
                layout === 'organization' ? 'lg:col-start-1 lg:row-start-2' : ''
              "
            >
              <div :class="hasSidebar ? 'max-w-4xl' : 'mt-6'">
                <h2
                  v-if="layoutConfig.descriptionHeading"
                  class="mb-3 text-sm font-semibold tracking-wide text-(--ui-text-muted) uppercase"
                >
                  {{ layoutConfig.descriptionHeading }}
                </h2>

                <MarkdownRender
                  v-if="data.collectionDescription"
                  :content="data.collectionDescription"
                  size="base"
                />

                <p v-else class="text-(--ui-text-muted) italic">
                  No description provided.
                </p>
              </div>

              <!-- At-a-glance details: website, project period, license -->
              <div
                v-if="!hasSidebar && hasDetails"
                class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-(--ui-text-toned)"
              >
                <UTooltip v-if="website" :text="website.url">
                  <ULink
                    :to="website.url"
                    target="_blank"
                    rel="noopener"
                    class="group flex max-w-full min-w-0 items-center gap-1.5"
                  >
                    <UIcon
                      name="i-lucide-globe"
                      class="size-4 shrink-0 text-(--ui-text-muted)"
                    />

                    <span
                      class="max-w-md truncate underline-offset-4 group-hover:underline"
                    >
                      {{ website.display }}
                    </span>
                  </ULink>
                </UTooltip>

                <UTooltip v-if="projectPeriod" :text="projectPeriod.tooltip">
                  <span class="flex items-center gap-1.5">
                    <UIcon
                      name="i-lucide-calendar-range"
                      class="size-4 shrink-0 text-(--ui-text-muted)"
                    />
                    {{ projectPeriod.label }}
                  </span>
                </UTooltip>

                <UTooltip
                  v-if="license"
                  :text="
                    license.description
                      ? `${license.description} · ${license.id}`
                      : license.id
                  "
                >
                  <ULink
                    :to="license.url"
                    target="_blank"
                    rel="noopener"
                    class="group flex items-center gap-1.5"
                  >
                    <UIcon
                      name="i-lucide-scale"
                      class="size-4 shrink-0 text-(--ui-text-muted)"
                    />

                    <span class="underline-offset-4 group-hover:underline">
                      {{ license.label }}
                    </span>
                  </ULink>
                </UTooltip>
              </div>

              <!-- Keywords / research interests / research areas -->
              <section v-if="!hasSidebar && keywords.length" class="mt-6">
                <h2
                  class="mb-2 text-sm font-semibold tracking-wide text-(--ui-text-muted) uppercase"
                >
                  {{ layoutConfig.keywordsLabel }}
                </h2>

                <ul class="flex flex-wrap gap-2">
                  <li v-for="keyword in keywords" :key="keyword">
                    <UBadge color="neutral" variant="soft">
                      {{ keyword }}
                    </UBadge>
                  </li>
                </ul>
              </section>

              <!-- Positions and education -->
              <CareerList
                v-for="section in careerSections"
                :key="section.title"
                :title="section.title"
                :entries="section.entries"
                class="mt-8 max-w-4xl"
              />

              <!-- Funding -->
              <section v-if="fundingReferences.length" class="mt-8">
                <h2
                  class="mb-3 text-sm font-semibold tracking-wide text-(--ui-text-muted) uppercase"
                >
                  Funding
                </h2>

                <ul class="flex flex-col gap-3">
                  <li
                    v-for="(funding, index) in fundingReferences"
                    :key="`${funding.funderName}-${funding.awardNumber}-${index}`"
                    class="flex items-start gap-3 rounded-lg border border-(--ui-border) p-4"
                  >
                    <div
                      class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-(--ui-bg-elevated)"
                    >
                      <UIcon
                        name="i-lucide-landmark"
                        class="size-4.5 text-(--ui-text-toned)"
                      />
                    </div>

                    <div class="flex min-w-0 flex-col gap-1">
                      <ULink
                        v-if="funderUrl(funding)"
                        :to="funderUrl(funding)"
                        target="_blank"
                        rel="noopener"
                        class="font-semibold text-(--ui-text-highlighted) hover:text-(--ui-primary)"
                      >
                        {{ funding.funderName }}
                      </ULink>

                      <span
                        v-else
                        class="font-semibold text-(--ui-text-highlighted)"
                      >
                        {{ funding.funderName }}
                      </span>

                      <span
                        v-if="funding.awardTitle"
                        class="line-clamp-2 text-sm text-(--ui-text-toned)"
                      >
                        {{ funding.awardTitle }}
                      </span>

                      <span
                        v-if="funding.awardNumber"
                        class="flex items-center gap-1.5 font-mono text-xs text-(--ui-text-muted)"
                      >
                        <UIcon name="i-lucide-hash" class="size-3.5" />
                        {{ funding.awardNumber }}
                      </span>
                    </div>
                  </li>
                </ul>
              </section>

              <!-- Output summary: what kinds of work this person or group makes -->
              <ul
                v-if="layoutConfig.showOutputSummary && outputSummary.length"
                class="mt-8 flex flex-wrap items-stretch gap-x-8 gap-y-4 rounded-lg border border-(--ui-border) px-5 py-4"
              >
                <li
                  class="flex flex-col gap-0.5 border-r border-(--ui-border) pr-8"
                >
                  <span
                    class="text-2xl font-semibold text-(--ui-text-highlighted) tabular-nums"
                  >
                    {{ outputResources.length }}
                  </span>

                  <span class="text-sm text-(--ui-text-muted)">
                    {{ outputResources.length === 1 ? "Output" : "Outputs" }}
                  </span>
                </li>

                <li
                  v-for="item in outputSummary.slice(0, 5)"
                  :key="item.type"
                  class="flex flex-col gap-0.5"
                >
                  <span
                    class="text-2xl font-semibold text-(--ui-text-highlighted) tabular-nums"
                  >
                    {{ item.count }}
                  </span>

                  <span
                    class="flex items-center gap-1.5 text-sm whitespace-nowrap text-(--ui-text-muted)"
                  >
                    <UIcon
                      :name="item.icon"
                      class="size-4 shrink-0"
                      :class="outputFamily(item.type).color.text"
                    />
                    {{ item.label }}
                  </span>
                </li>

                <li v-if="outputSummary.length > 5" class="flex items-end">
                  <UButton
                    color="neutral"
                    variant="link"
                    size="sm"
                    class="px-0"
                    trailing-icon="i-lucide-arrow-right"
                    @click="activeTab = 'resources'"
                  >
                    {{ outputSummary.length - 5 }} more
                    {{ outputSummary.length - 5 === 1 ? "type" : "types" }}
                  </UButton>
                </li>
              </ul>

              <!-- Tabs -->
              <UTabs
                v-model="activeTab"
                :items="tabItems"
                variant="link"
                class="mt-10 w-full gap-6"
                :ui="{
                  // The link indicator sits 1px below the list by default, which
                  // makes the scrolling list overflow vertically
                  list: 'overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
                  indicator: 'bottom-0',
                  trigger: 'cursor-pointer shrink-0',
                }"
              >
                <!-- Resources -->
                <template #resources>
                  <div
                    ref="resourceList"
                    class="flex scroll-mt-24 flex-col gap-4"
                  >
                    <UInput
                      v-if="outputResources.length > 5"
                      v-model="resourceSearch"
                      icon="i-lucide-search"
                      placeholder="Filter resources by title, type, description or identifier…"
                      aria-label="Filter resources"
                      class="w-full"
                    >
                      <template v-if="resourceSearch" #trailing>
                        <UButton
                          color="neutral"
                          variant="link"
                          size="sm"
                          icon="i-lucide-x"
                          aria-label="Clear filter"
                          @click="resourceSearch = ''"
                        />
                      </template>
                    </UInput>

                    <UCard v-if="!groupedResources.length">
                      <div
                        class="flex flex-col items-center gap-3 py-10 text-center"
                      >
                        <UIcon
                          name="i-lucide-layers"
                          class="size-8 text-(--ui-text-dimmed)"
                        />

                        <p class="text-sm text-(--ui-text-muted)">
                          {{
                            resourceSearch
                              ? "No resources match your filter."
                              : "This version has no resources."
                          }}
                        </p>
                      </div>
                    </UCard>

                    <div
                      v-if="groupedResources.length > 1"
                      class="-my-2 flex justify-end"
                    >
                      <UButton
                        color="neutral"
                        variant="ghost"
                        size="sm"
                        :icon="
                          allTypesCollapsed
                            ? 'i-lucide-chevrons-up-down'
                            : 'i-lucide-chevrons-down-up'
                        "
                        @click="toggleAllResourceGroups"
                      >
                        {{ allTypesCollapsed ? "Expand all" : "Collapse all" }}
                      </UButton>
                    </div>

                    <section
                      v-for="group in pagedResourceGroups"
                      :id="`resource-group-${group.type}`"
                      :key="group.type"
                      class="scroll-mt-24 overflow-hidden rounded-lg border border-(--ui-border) bg-(--ui-bg)"
                    >
                      <h2
                        class="text-sm font-semibold tracking-wide text-(--ui-text-muted)"
                      >
                        <button
                          type="button"
                          class="group/type flex w-full cursor-pointer items-center gap-2 rounded-lg bg-(--ui-bg-muted) px-4 py-3 text-left uppercase transition-colors hover:bg-(--ui-bg-accented) hover:text-(--ui-text-highlighted) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--ui-primary) sm:px-6"
                          :aria-expanded="!group.collapsed"
                          @click="toggleResourceGroup(group.type)"
                        >
                          <UIcon
                            :name="group.icon"
                            class="size-4"
                            :class="outputFamily(group.type).color.text"
                          />
                          {{ group.label }}
                          <span class="font-normal tabular-nums">
                            ({{ group.total }})
                          </span>

                          <UIcon
                            name="i-lucide-chevron-down"
                            class="ms-auto size-4 text-(--ui-text-dimmed) transition group-hover/type:text-(--ui-text-highlighted)"
                            :class="{ '-rotate-90': group.collapsed }"
                          />
                        </button>
                      </h2>

                      <ul
                        v-if="!group.collapsed"
                        class="divide-y divide-(--ui-border) border-t border-(--ui-border)"
                      >
                        <li
                          v-for="resource in group.items"
                          :key="resource.id"
                          class="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-start sm:px-6"
                        >
                          <UTooltip
                            :text="
                              resourceSubType(resource)
                                ? `${group.label} · ${resourceSubType(resource)!.label}`
                                : group.label
                            "
                          >
                            <IconTile
                              :icon="
                                resourceSubType(resource)?.icon ?? group.icon
                              "
                              :color="outputFamily(group.type).color.tile"
                              size="md"
                              class="hidden sm:flex"
                            />
                          </UTooltip>

                          <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                            <div class="flex flex-wrap items-center gap-2">
                              <h3
                                class="font-semibold text-(--ui-text-highlighted)"
                              >
                                {{ resource.title || "Untitled resource" }}
                              </h3>

                              <UBadge
                                v-if="resource.versionLabel"
                                color="neutral"
                                variant="subtle"
                                size="sm"
                                class="font-mono"
                              >
                                {{ resource.versionLabel }}
                              </UBadge>
                            </div>

                            <p
                              v-if="resource.description"
                              class="line-clamp-3 text-sm text-(--ui-text-toned)"
                            >
                              {{ resource.description }}
                            </p>

                            <div
                              class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm"
                            >
                              <template v-if="resourceSubType(resource)">
                                <UBadge
                                  color="neutral"
                                  variant="soft"
                                  size="sm"
                                  :class="outputFamily(group.type).color.tile"
                                >
                                  {{ resourceSubType(resource)!.label }}
                                </UBadge>

                                <span
                                  aria-hidden="true"
                                  class="h-3.5 w-px bg-(--ui-border-accented)"
                                />
                              </template>

                              <span
                                class="flex min-w-0 items-center gap-1.5 text-(--ui-text-muted)"
                              >
                                <UBadge
                                  color="neutral"
                                  variant="outline"
                                  size="sm"
                                  class="font-mono uppercase"
                                >
                                  {{ resource.identifierType || "none" }}
                                </UBadge>

                                <ULink
                                  v-if="
                                    identifierLink(
                                      resource.identifierType,
                                      resource.identifier,
                                    )
                                  "
                                  :to="
                                    identifierLink(
                                      resource.identifierType,
                                      resource.identifier,
                                    )
                                  "
                                  target="_blank"
                                  class="truncate font-mono text-xs"
                                  @click="recordClick(resource.id)"
                                >
                                  {{ resource.identifier }}
                                </ULink>

                                <span v-else class="truncate font-mono text-xs">
                                  {{ resource.identifier }}
                                </span>
                              </span>
                            </div>
                          </div>

                          <!-- Links at the top, Details at the end of the identifier's line -->
                          <div
                            class="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end sm:self-stretch"
                          >
                            <div class="flex shrink-0 items-center gap-1">
                              <UTooltip text="Copy link">
                                <UButton
                                  color="neutral"
                                  variant="ghost"
                                  size="sm"
                                  icon="i-lucide-copy"
                                  aria-label="Copy link"
                                  :disabled="
                                    !identifierLink(
                                      resource.identifierType,
                                      resource.identifier,
                                    )
                                  "
                                  @click="
                                    copyToClipboard(
                                      targetUrl(
                                        resource.identifierType,
                                        resource.identifier,
                                      ) ?? '',
                                    )
                                  "
                                />
                              </UTooltip>

                              <UButton
                                color="neutral"
                                variant="outline"
                                size="sm"
                                trailing-icon="i-lucide-arrow-up-right"
                                :to="
                                  identifierLink(
                                    resource.identifierType,
                                    resource.identifier,
                                  )
                                "
                                :disabled="
                                  !identifierLink(
                                    resource.identifierType,
                                    resource.identifier,
                                  )
                                "
                                target="_blank"
                                @click="recordClick(resource.id)"
                              >
                                Open
                              </UButton>
                            </div>

                            <UButton
                              v-if="resourceHasDetails(resource)"
                              class="sm:-me-2.5 sm:-mb-1"
                              color="neutral"
                              variant="ghost"
                              size="sm"
                              trailing-icon="i-lucide-chevron-down"
                              :ui="{
                                trailingIcon: [
                                  'transition-transform',
                                  openDetails.includes(resource.id) &&
                                    'rotate-180',
                                ],
                              }"
                              :aria-expanded="openDetails.includes(resource.id)"
                              :aria-controls="`details-${resource.id}`"
                              @click="toggleDetails(resource.id)"
                            >
                              Details
                            </UButton>
                          </div>

                          <dl
                            v-show="openDetails.includes(resource.id)"
                            :id="`details-${resource.id}`"
                            class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 border-t border-(--ui-border) pt-3 text-xs sm:ml-13 sm:w-[calc(100%-3.25rem)]"
                          >
                            <template
                              v-for="detail in publicationDetails(
                                resource.metadata,
                              )"
                              :key="detail.label"
                            >
                              <dt class="text-(--ui-text-muted)">
                                {{ detail.label }}
                              </dt>

                              <dd class="text-(--ui-text-highlighted)">
                                {{ detail.value }}
                              </dd>
                            </template>

                            <template v-if="resourceMetrics(resource).length">
                              <dt class="text-(--ui-text-muted)">Metrics</dt>

                              <dd>
                                <DiscoverResourceMetrics
                                  :metrics="resourceMetrics(resource)"
                                />
                              </dd>
                            </template>
                          </dl>
                        </li>
                      </ul>
                    </section>

                    <div
                      v-if="visibleResourceCount > RESOURCES_PER_PAGE"
                      class="flex justify-center"
                    >
                      <UPagination
                        aria-label="Pages"
                        :page="resourcePage"
                        :total="visibleResourceCount"
                        :items-per-page="RESOURCES_PER_PAGE"
                        @update:page="goToResourcePage"
                      />
                    </div>
                  </div>
                </template>

                <!-- Members -->
                <template #members>
                  <UCard v-if="!members.length">
                    <div
                      class="flex flex-col items-center gap-3 py-10 text-center"
                    >
                      <UIcon
                        name="i-lucide-users"
                        class="size-8 text-(--ui-text-dimmed)"
                      />

                      <p class="text-sm text-(--ui-text-muted)">
                        No members have been listed.
                      </p>
                    </div>
                  </UCard>

                  <ul
                    v-else
                    class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <li
                      v-for="member in members"
                      :key="member.key"
                      class="flex items-start gap-3 rounded-lg border border-(--ui-border) p-4"
                    >
                      <UAvatar :alt="member.name" size="lg" />

                      <div class="flex min-w-0 flex-col gap-0.5">
                        <span
                          class="font-semibold text-(--ui-text-highlighted)"
                        >
                          {{ member.name }}
                        </span>

                        <span
                          v-if="member.detail"
                          class="line-clamp-2 text-sm text-(--ui-text-muted)"
                        >
                          {{ member.detail }}
                        </span>

                        <ULink
                          v-if="member.orcid"
                          :to="`https://orcid.org/${member.orcid}`"
                          target="_blank"
                          class="mt-1 flex items-center gap-1.5 font-mono text-xs"
                          @click="
                            member.resourceId && recordClick(member.resourceId)
                          "
                        >
                          <UIcon name="i-simple-icons-orcid" class="size-3.5" />
                          {{ member.orcid }}
                        </ULink>
                      </div>
                    </li>
                  </ul>
                </template>

                <!-- Relations -->
                <template #relations>
                  <UCard v-if="!relationCount">
                    <div
                      class="flex flex-col items-center gap-3 py-10 text-center"
                    >
                      <UIcon
                        name="i-lucide-waypoints"
                        class="size-8 text-(--ui-text-dimmed)"
                      />

                      <p class="text-sm text-(--ui-text-muted)">
                        No relations have been added between these resources.
                      </p>
                    </div>
                  </UCard>

                  <div v-else class="flex flex-col gap-6">
                    <UCard
                      :ui="{ body: 'p-0 sm:p-0', header: 'px-4 py-3 sm:px-6' }"
                      class="overflow-hidden"
                    >
                      <template #header>
                        <div
                          class="flex flex-wrap items-center justify-between gap-2"
                        >
                          <h2 class="font-semibold">Relations graph</h2>

                          <span
                            class="flex items-center gap-4 text-xs text-(--ui-text-muted) tabular-nums"
                          >
                            <span>
                              {{ internalRelations.length }} within the
                              collection
                            </span>

                            <span>
                              {{ externalRelations.length }} to outside
                              resources
                            </span>
                          </span>
                        </div>
                      </template>

                      <FlowRelationsExplorer
                        :relations="{
                          internal: internalRelations,
                          external: externalRelations,
                        }"
                        :resources="resources as unknown as ResourceType[]"
                      />
                    </UCard>

                    <UCard :ui="{ body: 'p-0 sm:p-0' }">
                      <template #header>
                        <div
                          class="flex flex-wrap items-center justify-between gap-2"
                        >
                          <h2 class="font-semibold">All relations</h2>

                          <UInput
                            v-if="relationCount > RELATIONS_PER_PAGE"
                            v-model="relationSearch"
                            icon="i-lucide-search"
                            placeholder="Search relations..."
                            aria-label="Search relations"
                            class="w-full sm:w-72"
                          />
                        </div>
                      </template>

                      <p
                        v-if="!matchingRelationCount"
                        class="px-4 py-6 text-sm text-(--ui-text-muted) sm:px-6"
                      >
                        No relations match your search.
                      </p>

                      <ul class="divide-y divide-(--ui-border) text-sm">
                        <li
                          v-for="relation in pagedRelations.internal"
                          :key="relation.id"
                          class="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-4 sm:px-6"
                        >
                          <span class="truncate font-medium">
                            {{ resourceTitle(relation.sourceId) }}
                          </span>

                          <UBadge
                            color="primary"
                            variant="subtle"
                            size="sm"
                            trailing-icon="i-lucide-arrow-right"
                            class="justify-self-start sm:justify-self-center"
                          >
                            {{ relationLabel(relation.type) }}
                          </UBadge>

                          <span class="truncate font-medium">
                            {{ resourceTitle(relation.targetId) }}
                          </span>
                        </li>

                        <li
                          v-for="relation in pagedRelations.external"
                          :key="relation.id"
                          class="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-4 sm:px-6"
                        >
                          <span class="truncate font-medium">
                            {{ resourceTitle(relation.sourceId) }}
                          </span>

                          <UBadge
                            color="neutral"
                            variant="subtle"
                            size="sm"
                            trailing-icon="i-lucide-arrow-up-right"
                            class="justify-self-start sm:justify-self-center"
                          >
                            {{ relationLabel(relation.type) }}
                          </UBadge>

                          <span class="flex min-w-0 items-center gap-2">
                            <UBadge
                              color="neutral"
                              variant="outline"
                              size="sm"
                              class="shrink-0 font-mono uppercase"
                            >
                              {{ relation.targetType }}
                            </UBadge>

                            <ULink
                              v-if="
                                identifierLink(
                                  relation.targetType,
                                  relation.target,
                                )
                              "
                              :to="
                                identifierLink(
                                  relation.targetType,
                                  relation.target,
                                )
                              "
                              target="_blank"
                              class="truncate font-mono text-xs"
                            >
                              {{ relation.target }}
                            </ULink>

                            <span v-else class="truncate font-mono text-xs">
                              {{ relation.target }}
                            </span>
                          </span>
                        </li>
                      </ul>

                      <div
                        v-if="matchingRelationCount > RELATIONS_PER_PAGE"
                        class="flex justify-center border-t border-(--ui-border) px-4 py-3"
                      >
                        <UPagination
                          v-model:page="relationPage"
                          aria-label="Pages"
                          :total="matchingRelationCount"
                          :items-per-page="RELATIONS_PER_PAGE"
                        />
                      </div>
                    </UCard>
                  </div>
                </template>

                <!-- Changelog -->
                <template #changelog>
                  <UCard>
                    <template #header>
                      <div
                        class="flex flex-wrap items-center justify-between gap-2"
                      >
                        <h2 class="font-semibold">
                          What's new in
                          <span class="font-mono">{{ data.name }}</span>
                        </h2>

                        <span
                          v-if="data.publishedOn"
                          class="text-sm text-(--ui-text-muted)"
                        >
                          {{ $dayjs(data.publishedOn).format("MMMM D, YYYY") }}
                        </span>
                      </div>
                    </template>

                    <MarkdownRender
                      v-if="data.changelog"
                      :content="data.changelog"
                      size="base"
                    />

                    <div
                      v-else
                      class="flex flex-col items-center gap-3 py-10 text-center"
                    >
                      <UIcon
                        name="i-lucide-history"
                        class="size-8 text-(--ui-text-dimmed)"
                      />

                      <p class="text-sm text-(--ui-text-muted)">
                        No changelog was written for this version.
                      </p>
                    </div>
                  </UCard>
                </template>

                <!-- Versions -->
                <template #versions>
                  <DiscoverVersionSelector
                    :selected-version-identifier="data.id"
                    :versions="versions"
                    :collection-identifier="collectionId || 0"
                    @copy="copyToClipboard"
                  />
                </template>

                <!-- Cite & share -->
                <template #links>
                  <div class="flex flex-col gap-6">
                    <UCard v-if="layoutConfig.showCitation">
                      <template #header>
                        <div class="flex items-center justify-between gap-2">
                          <h2 class="flex items-center gap-2 font-semibold">
                            <UIcon name="i-lucide-quote" class="size-4" />
                            Cite this version
                          </h2>

                          <UButton
                            color="neutral"
                            variant="ghost"
                            size="xs"
                            icon="i-lucide-copy"
                            @click="copyToClipboard(citation, 'Citation')"
                          >
                            Copy
                          </UButton>
                        </div>
                      </template>

                      <p
                        class="rounded-md bg-(--ui-bg-elevated) px-4 py-3 text-sm text-(--ui-text-toned)"
                      >
                        {{ citation }}
                      </p>
                    </UCard>

                    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <UCard
                        v-for="group in linkGroups"
                        :key="group.title"
                        :ui="{ body: 'p-0 sm:p-0' }"
                      >
                        <template #header>
                          <h2 class="flex items-center gap-2 font-semibold">
                            <UIcon :name="group.icon" class="size-4" />
                            {{ group.title }}
                          </h2>

                          <p class="mt-1 text-sm text-(--ui-text-muted)">
                            {{ group.description }}
                          </p>
                        </template>

                        <ul class="divide-y divide-(--ui-border)">
                          <li
                            v-for="link in group.links"
                            :key="link.label"
                            class="flex items-center gap-3 px-4 py-3 sm:px-6"
                          >
                            <UIcon
                              :name="link.icon"
                              class="size-5 shrink-0 text-(--ui-text-muted)"
                            />

                            <div class="flex min-w-0 flex-1 flex-col">
                              <span
                                class="text-xs font-medium text-(--ui-text-dimmed)"
                              >
                                {{ link.label }}
                              </span>

                              <ULink
                                :to="link.url"
                                target="_blank"
                                class="truncate font-mono text-sm"
                              >
                                {{ link.display }}
                              </ULink>
                            </div>

                            <div class="flex shrink-0 items-center gap-1">
                              <UTooltip text="Copy">
                                <UButton
                                  color="neutral"
                                  variant="ghost"
                                  size="sm"
                                  icon="i-lucide-copy"
                                  :aria-label="`Copy ${link.label}`"
                                  @click="copyToClipboard(link.url, link.label)"
                                />
                              </UTooltip>

                              <UTooltip text="QR code">
                                <UButton
                                  color="neutral"
                                  variant="ghost"
                                  size="sm"
                                  icon="i-lucide-qr-code"
                                  :aria-label="`Show QR code for ${link.label}`"
                                  @click="
                                    showQRCode(
                                      link.url,
                                      `${group.title} ${link.label}`,
                                    )
                                  "
                                />
                              </UTooltip>
                            </div>
                          </li>
                        </ul>
                      </UCard>
                    </div>

                    <UCard>
                      <template #header>
                        <div class="flex items-center justify-between gap-2">
                          <h2 class="flex items-center gap-2 font-semibold">
                            <UIcon name="i-lucide-code" class="size-4" />
                            Embed on your website
                          </h2>

                          <UButton
                            color="neutral"
                            variant="ghost"
                            size="xs"
                            icon="i-lucide-copy"
                            @click="copyToClipboard(embedCode, 'Embed code')"
                          >
                            Copy
                          </UButton>
                        </div>

                        <p class="mt-1 text-sm text-(--ui-text-muted)">
                          Shows the list of resources, and updates when a new
                          version is published.
                        </p>
                      </template>

                      <pre
                        class="overflow-x-auto rounded-md bg-(--ui-bg-elevated) px-4 py-3 text-xs whitespace-pre-wrap text-(--ui-text-toned)"
                      ><code class="break-all">{{ embedCode }}</code></pre>

                      <h3 class="mt-6 mb-2 text-sm font-medium">Preview</h3>

                      <!-- A relative address, so it shows this site's own data
                      when running locally. Same size and border as embedCode -->
                      <iframe
                        :src="`/embed/c${collectionId}`"
                        :title="`Embed preview of ${data.collectionTitle || 'Collection'}`"
                        width="100%"
                        :height="embedHeight"
                        style="border: 1px solid #ddd; border-radius: 8px"
                        loading="lazy"
                      />
                    </UCard>
                  </div>

                  <UModal
                    v-model:open="qrOpen"
                    :title="qrTitle"
                    :description="qrTarget"
                    :ui="{ description: 'font-mono break-all' }"
                  >
                    <template #body>
                      <div class="flex justify-center">
                        <img
                          :src="qrcode"
                          :alt="`QR code for ${qrTarget}`"
                          class="size-64 rounded-lg bg-white p-2"
                        />
                      </div>
                    </template>

                    <template #footer>
                      <div class="flex w-full justify-end">
                        <UButton
                          color="neutral"
                          variant="outline"
                          icon="i-lucide-download"
                          @click="downloadQRCode"
                        >
                          Download PNG
                        </UButton>
                      </div>
                    </template>
                  </UModal>
                </template>

                <!-- Impact -->
                <template #impact>
                  <div class="flex flex-col gap-4">
                    <DiscoverImpactCloud
                      :collection-id="collectionId || 0"
                      :resources="resources"
                    />

                    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <UCard>
                        <DiscoverCollectionViewsChart
                          :collection-identifier="collectionId || 0"
                        />
                      </UCard>

                      <UCard>
                        <DiscoverVersionResolutionsChart
                          :version-identifier="data?.id || 0"
                        />
                      </UCard>
                    </div>
                  </div>
                </template>
              </UTabs>
            </div>
          </div>
        </template>
      </UPageBody>
    </UPage>
  </UContainer>
</template>
