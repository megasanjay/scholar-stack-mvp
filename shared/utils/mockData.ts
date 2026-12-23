import { faker } from "@faker-js/faker";
import { MAX_DESCRIPTION_LENGTH } from "./limits";
import {
  MOCK_NOTEBOOK_URLS,
  MOCK_PROJECT_IDENTIFIERS,
} from "./mockIdentifiers";

/**
 * Mock data for prefilling forms during development.
 * Built on faker's randomness but with research-specific vocabulary so that
 * collections, resources, creators and changelogs read like a real project.
 * Every domain keeps its own vocabulary so the pieces of one item agree with
 * each other (a retinal imaging dataset is not described as a soil survey).
 * People and organizations are fictional on purpose; resource identifiers are
 * real (see mockIdentifiers.ts).
 */

export interface ResearchDomain {
  /** Short name for the project, used in collection titles */
  project: string;
  /** What the project studies */
  topic: string;
  /** Who or what was studied */
  population: string;
  /** Kinds of data collected */
  modalities: string[];
  /** Analyses and tasks the software or papers address */
  tasks: string[];
  /** Methods used in papers and models */
  methods: string[];
  /** Results a paper or report could state */
  findings: string[];
  /** Words a software package could be named after */
  toolStems: string[];
}

export const DOMAINS: ResearchDomain[] = [
  {
    project: "Retinal Imaging and Diabetes Progression Study",
    topic: "how retinal changes track the progression of type 2 diabetes",
    population: "1,067 adults with and without type 2 diabetes",
    modalities: [
      "color fundus photography",
      "optical coherence tomography",
      "continuous glucose monitoring",
      "wearable activity tracking",
      "clinical laboratory",
    ],
    tasks: [
      "retinal layer segmentation",
      "harmonizing multi-device OCT scans",
      "aligning glucose traces with clinic visits",
      "quality control of fundus images",
    ],
    methods: [
      "Self-supervised representation learning",
      "Mixed-effects modeling",
      "Vision transformer fine-tuning",
      "Survival analysis",
    ],
    findings: [
      "retinal nerve fiber layer thinning precedes measurable changes in HbA1c",
      "glucose variability is associated with microvascular changes in the retina",
      "models trained on one imaging device generalize poorly without harmonization",
    ],
    toolStems: ["retina", "fundus", "octkit", "glyco"],
  },
  {
    project: "Urban Heat and Respiratory Health Cohort",
    topic:
      "the effect of extreme heat and air pollution on respiratory health in cities",
    population: "3,412 residents across six metropolitan areas",
    modalities: [
      "low-cost air quality sensor",
      "satellite land surface temperature",
      "electronic health record",
      "household survey",
    ],
    tasks: [
      "calibrating low-cost PM2.5 sensors",
      "downscaling satellite temperature to the census-tract level",
      "linking exposure estimates to clinical encounters",
    ],
    methods: [
      "Distributed lag non-linear modeling",
      "Bayesian spatial modeling",
      "Gradient-boosted exposure prediction",
      "Case-crossover analysis",
    ],
    findings: [
      "emergency visits for asthma rise sharply after two consecutive days above 35 °C",
      "calibrated low-cost sensors agree closely with regulatory monitors",
      "heat exposure is unevenly distributed across neighborhoods with less tree cover",
    ],
    toolStems: ["heatmap", "airsense", "exposure", "tract"],
  },
  {
    project: "Coastal Wetland Carbon Monitoring Network",
    topic: "carbon storage in coastal wetlands under sea level rise",
    population: "48 salt marsh and mangrove sites",
    modalities: [
      "sediment core",
      "eddy covariance flux",
      "drone multispectral",
      "tide gauge",
    ],
    tasks: [
      "gap-filling eddy covariance flux records",
      "estimating above-ground biomass from drone imagery",
      "dating sediment cores",
    ],
    methods: [
      "Random forest regression",
      "Hierarchical Bayesian modeling",
      "Time-series decomposition",
      "Structure-from-motion photogrammetry",
    ],
    findings: [
      "mangrove sites store roughly twice the soil carbon of nearby salt marshes",
      "carbon accumulation rates keep pace with moderate sea level rise scenarios",
      "drone-derived biomass estimates agree with field plots within 12%",
    ],
    toolStems: ["marsh", "fluxpipe", "sedcore", "tidal"],
  },
  {
    project: "Single-Cell Atlas of Human Kidney Development",
    topic: "cell type diversity in the developing human kidney",
    population: "62 fetal and pediatric kidney samples",
    modalities: [
      "single-cell RNA sequencing",
      "spatial transcriptomics",
      "ATAC sequencing",
      "histology",
    ],
    tasks: [
      "cell type annotation",
      "batch correction across sequencing runs",
      "mapping single-cell profiles onto spatial data",
    ],
    methods: [
      "Graph-based clustering",
      "Variational autoencoder integration",
      "Trajectory inference",
      "Differential expression analysis",
    ],
    findings: [
      "a transitional nephron progenitor population appears earlier than previously reported",
      "spatial mapping resolves cell types that are indistinguishable by expression alone",
      "batch effects dominate unintegrated data from different sequencing centers",
    ],
    toolStems: ["nephro", "scatlas", "cellmap", "spatia"],
  },
  {
    project: "Sleep and Adolescent Mental Health Study",
    topic: "links between sleep patterns and mental health in adolescents",
    population: "2,156 students aged 13 to 18",
    modalities: [
      "actigraphy",
      "ecological momentary assessment",
      "smartphone usage log",
      "validated questionnaire",
    ],
    tasks: [
      "detecting sleep episodes from actigraphy",
      "scoring PHQ-9 and GAD-7 questionnaires",
      "deriving screen-time features from phone logs",
    ],
    methods: [
      "Multilevel modeling",
      "Latent class analysis",
      "Dynamic structural equation modeling",
      "Cross-lagged panel analysis",
    ],
    findings: [
      "later sleep onset on school nights predicts next-day negative affect",
      "night-time phone use partially mediates the link between sleep and anxiety",
      "weekend catch-up sleep does not offset weekday sleep loss",
    ],
    toolStems: ["actisleep", "ema", "sleepwave", "moodlog"],
  },
  {
    project: "Open Benchmark for Clinical Language Models",
    topic: "how well language models extract information from clinical notes",
    population: "18,400 de-identified discharge summaries",
    modalities: [
      "clinical note",
      "structured diagnosis code",
      "expert annotation",
    ],
    tasks: [
      "de-identifying clinical text",
      "extracting medication mentions",
      "evaluating model calibration",
    ],
    methods: [
      "Instruction tuning",
      "Retrieval-augmented generation",
      "Inter-annotator agreement analysis",
      "Few-shot prompting",
    ],
    findings: [
      "domain-adapted models outperform general models on medication extraction",
      "model confidence is poorly calibrated on rare diagnoses",
      "annotator agreement is lowest for temporal expressions",
    ],
    toolStems: ["clinbench", "notebert", "medextract", "deid"],
  },
];

const RESEARCH_DEPARTMENTS = [
  "Department of Biomedical Informatics",
  "Department of Ophthalmology",
  "School of Public Health",
  "Department of Environmental Science",
  "Department of Computer Science",
  "Institute for Genomic Medicine",
  "Department of Psychiatry",
  "Center for Data Science",
  "Marine Ecology Laboratory",
];

const INSTITUTIONS = [
  "Northbridge University",
  "Lakeshore Institute of Technology",
  "University of Westhaven",
  "Pacific Crest University",
  "Redfield Medical Center",
  "Halvorsen Research Institute",
  "St. Aldric University Hospital",
  "Eastmoor College",
];

const pick = <T>(items: readonly T[]): T => faker.helpers.arrayElement(items);

/** A random research domain, to keep several mock items on one topic */
export const pickDomain = (): ResearchDomain => pick(DOMAINS);

const capitalize = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

/** Drops trailing sentences until the text fits within `max` characters */
const fitSentences = (text: string, max = MAX_DESCRIPTION_LENGTH) => {
  const sentences = text.split(/(?<=[.!?])\s+/);

  let result = "";

  for (const sentence of sentences) {
    const next = result ? `${result} ${sentence}` : sentence;

    if (next.length > max) {
      break;
    }

    result = next;
  }

  return result || text.slice(0, max);
};

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export interface MockIdentifier {
  identifier: string;
  identifierType: string;
}

/** A semantic version label, e.g. "v1.4.0" */
export const mockVersionLabel = () =>
  `v${faker.number.int({ max: 3, min: 0 })}.${faker.number.int({ max: 9, min: 0 })}.${faker.number.int({ max: 5, min: 0 })}`;

/** Real identifiers on the domain's topic */
const identifiersFor = (domain: ResearchDomain) => {
  const identifiers = MOCK_PROJECT_IDENTIFIERS[domain.project];

  if (!identifiers) {
    throw new Error(`No mock identifiers for "${domain.project}"`);
  }

  return identifiers;
};

const mockNotebookUrl = (extension: string) =>
  pick(MOCK_NOTEBOOK_URLS[extension] ?? []);

/** A real identifier and the type of resource it belongs to */
export const mockTypedIdentifier = (): MockIdentifier & {
  resourceType: string;
} => {
  const { articles, datasets, preprints, repositories } =
    identifiersFor(pickDomain());

  return pick([
    {
      identifier: pick(datasets),
      identifierType: "doi",
      resourceType: "Dataset",
    },
    {
      identifier: pick(articles),
      identifierType: "doi",
      resourceType: "JournalArticle",
    },
    {
      identifier: pick(preprints),
      identifierType: "doi",
      resourceType: "Preprint",
    },
    {
      identifier: pick(repositories),
      identifierType: "github",
      resourceType: "Software",
    },
    {
      identifier: mockNotebookUrl(pick(NOTEBOOK_KINDS).extension),
      identifierType: "url",
      resourceType: "ComputationalNotebook",
    },
  ]);
};

/** A real identifier: a DOI, a GitHub repository or a URL */
export const mockIdentifier = (): MockIdentifier => {
  return mockTypedIdentifier();
};

/** A collection title and description */
export const mockCollection = (domain: ResearchDomain = pickDomain()) => {
  return {
    name: domain.project,
    description: fitSentences(
      `Data, code and publications from the ${domain.project}, which studies ${domain.topic}. Includes ${pick(domain.modalities)} data from ${domain.population} and the software used to process it. Every resource is versioned so results can be traced to the exact data and code behind them.`,
    ),
  };
};

interface MockResource extends MockIdentifier {
  title: string;
  description: string;
  resourceType: string;
  /** Left out when no sub type fits, as users often do */
  resourceSubType?: string;
}

/** The dataset sub type for each kind of data the domains collect */
export const MODALITY_SUB_TYPES: Record<string, string> = {
  "ATAC sequencing": "GenomicData",
  actigraphy: "ObservationalData",
  "clinical laboratory": "ClinicalData",
  "clinical note": "ClinicalData",
  "color fundus photography": "ImagingData",
  "continuous glucose monitoring": "ClinicalData",
  "drone multispectral": "SpectralData",
  "ecological momentary assessment": "SurveyData",
  "eddy covariance flux": "ObservationalData",
  "electronic health record": "ClinicalData",
  "expert annotation": "ExperimentalData",
  histology: "ImagingData",
  "household survey": "SurveyData",
  "low-cost air quality sensor": "ObservationalData",
  "optical coherence tomography": "ImagingData",
  "satellite land surface temperature": "GeospatialData",
  "sediment core": "ChemicalData",
  "single-cell RNA sequencing": "TranscriptomicsData",
  "smartphone usage log": "ObservationalData",
  "spatial transcriptomics": "TranscriptomicsData",
  "structured diagnosis code": "ClinicalData",
  "tide gauge": "GeospatialData",
  "validated questionnaire": "SurveyData",
  "wearable activity tracking": "ObservationalData",
};

export const SOFTWARE_KINDS = [
  {
    description: "Python library",
    noun: "an open-source Python package",
    subType: "Library",
  },
  {
    description: "command-line tool",
    noun: "a command-line tool",
    subType: "CommandLineTool",
  },
  {
    description: "set of analysis scripts",
    noun: "analysis code",
    subType: "AnalysisCode",
  },
  {
    description: "web application",
    noun: "an interactive web app",
    subType: "WebApplication",
  },
  {
    description: "pipeline framework",
    noun: "a workflow framework",
    subType: "Framework",
  },
];

export const NOTEBOOK_KINDS = [
  {
    description: "A Jupyter notebook",
    extension: "ipynb",
    subType: "JupyterNotebook",
  },
  {
    description: "An R Markdown document",
    extension: "Rmd",
    subType: "RMarkdown",
  },
  {
    description: "A Quarto document",
    extension: "qmd",
    subType: "QuartoDocument",
  },
];

/** A resource with a title, description, type, sub type and a matching identifier */
export const mockResource = (domain: ResearchDomain = pickDomain()) => {
  const modality = pick(domain.modalities);
  const task = pick(domain.tasks);
  const method = pick(domain.methods);
  const finding = pick(domain.findings);
  const tool = `${pick(domain.toolStems)}${pick(["", "py", "kit", "flow"])}`;

  const software = pick(SOFTWARE_KINDS);
  const notebook = pick(NOTEBOOK_KINDS);
  const { articles, datasets, preprints, repositories } =
    identifiersFor(domain);

  const options: MockResource[] = [
    {
      title: `${capitalize(modality)} data from ${domain.population}`,
      description: `De-identified ${modality} data collected as part of the ${domain.project}. Files are organized by participant and visit, and include a data dictionary, collection protocols and quality control flags. Access is managed under a data use agreement.`,
      identifier: pick(datasets),
      identifierType: "doi",
      resourceSubType: MODALITY_SUB_TYPES[modality],
      resourceType: "Dataset",
    },
    {
      title: `${tool}: ${software.noun} for ${task}`,
      description: `${tool} provides a tested, documented ${software.description} for ${task}. It was developed for the ${domain.project} and is released under the MIT license. Installation instructions and examples are available in the repository.`,
      identifier: pick(repositories),
      identifierType: "github",
      resourceSubType: software.subType,
      resourceType: "Software",
    },
    {
      title: `${method} shows that ${finding}`,
      description: `We applied ${method.toLowerCase()} to data from ${domain.population} to study ${domain.topic}. Our results suggest that ${finding}. We discuss the implications for future studies and release all code and derived data.`,
      identifier: pick(articles),
      identifierType: "doi",
      resourceSubType: "ResearchArticle",
      resourceType: "JournalArticle",
    },
    pick([
      {
        title: `${method} for ${task}: a systematic review`,
        description: `We systematically searched the literature for studies that used ${method.toLowerCase()} for ${task}, and summarize their designs, data and reported performance. The protocol was registered before the search began.`,
        identifier: pick(articles),
        identifierType: "doi",
        resourceSubType: "SystematicReview",
        resourceType: "JournalArticle",
      },
      {
        title: `${capitalize(task)}: a review of current methods`,
        description: `A narrative review of approaches to ${task}, written for researchers new to the ${domain.project}. We compare the main methods, their assumptions and the open problems that remain.`,
        identifier: pick(articles),
        identifierType: "doi",
        resourceSubType: "ReviewArticle",
        resourceType: "JournalArticle",
      },
      {
        title: `Lessons from the ${domain.project}: a commentary on ${task}`,
        description: `A short commentary on what the ${domain.project} learned about ${task}, and what other studies of ${domain.topic} could do differently.`,
        identifier: pick(articles),
        identifierType: "doi",
        resourceSubType: "Commentary",
        resourceType: "JournalArticle",
      },
    ]),
    pick([
      {
        title: `${method} for ${task}: a preprint`,
        description: `This preprint describes how we used ${method.toLowerCase()} for ${task} in the ${domain.project}. It has not yet been peer reviewed.`,
        identifier: pick(preprints),
        identifierType: "doi",
        resourceType: "Preprint",
      },
      {
        title: `${capitalize(task)} in the ${domain.project}: a working paper`,
        description: `A working paper on our approach to ${task}, shared for comment before submission. Figures and conclusions may change in later drafts.`,
        identifier: pick(preprints),
        identifierType: "doi",
        resourceSubType: "WorkingPaper",
        resourceType: "Preprint",
      },
    ]),
    {
      title: `Notebook: reproducing the main figures for ${task}`,
      description: `${notebook.description} that downloads the published ${modality} data, runs the analysis end to end and regenerates every figure in the paper. Expected runtime is about 20 minutes on a laptop.`,
      identifier: mockNotebookUrl(notebook.extension),
      identifierType: "url",
      resourceSubType: notebook.subType,
      resourceType: "ComputationalNotebook",
    },
  ];

  const resource = pick(options);

  return {
    ...resource,
    description: fitSentences(resource.description),
    versionLabel: mockVersionLabel(),
  };
};

/**
 * A valid ORCID iD. The last character is an ISO 7064 11,2 checksum,
 * so these pass ORCID's own validation.
 */
export const mockOrcid = () => {
  const base = `000${faker.string.numeric(12)}`.slice(-15);

  let total = 0;

  for (const digit of base) {
    total = (total + Number(digit)) * 2;
  }

  const result = (12 - (total % 11)) % 11;
  const checksum = result === 10 ? "X" : String(result);
  const digits = `${base}${checksum}`;

  return digits.match(/.{4}/g)!.join("-");
};

/** An affiliation such as "Department of Ophthalmology, Northbridge University" */
export const mockAffiliation = () =>
  `${pick(RESEARCH_DEPARTMENTS)}, ${pick(INSTITUTIONS)}`;

/**
 * A well-formed ROR ID: a leading 0, six Crockford base32 characters and a
 * two digit ISO 7064 Mod 97-10 checksum. It does not resolve to a real
 * organization.
 */
export const mockRor = () => {
  const alphabet = "0123456789abcdefghjkmnpqrstvwxyz";
  const body = `0${faker.string.fromCharacters(alphabet, 6)}`;

  let value = 0n;

  for (const char of body) {
    value = value * 32n + BigInt(alphabet.indexOf(char));
  }

  const checksum = String(98n - ((value * 100n) % 97n)).padStart(2, "0");

  return `${body}${checksum}`;
};

/** A personal creator with a name, affiliation and ORCID */
export const mockCreator = () => {
  const givenName = faker.person.firstName();
  const familyName = faker.person.lastName();

  return {
    affiliation: mockAffiliation(),
    creatorName: `${givenName} ${familyName}`,
    familyName,
    givenName,
    identifier: mockOrcid(),
    identifierType: "ORCID",
    nameType: "Personal" as const,
  };
};

/** An organizational creator, such as a research lab or consortium, with a ROR ID */
export const mockOrganizationCreator = () => {
  const domain = pickDomain();
  const institution = pick(INSTITUTIONS);

  const name = pick([
    `${domain.project} Consortium`,
    `${institution} ${pick(["Data Science Core", "Research Computing Group", "Clinical Research Unit"])}`,
    institution,
  ]);

  return {
    affiliation: name === institution ? "" : institution,
    creatorName: name,
    familyName: "",
    givenName: name,
    identifier: mockRor(),
    identifierType: "ROR",
    nameType: "Organizational" as const,
  };
};

const FUNDERS = [
  "Northbridge Foundation for Health Research",
  "National Council for Biomedical Science",
  "Halvorsen Family Trust",
  "Pacific Crest Science Fund",
  "Westhaven Institute for Environmental Studies",
];

const MOCK_LICENSES = ["CC-BY-4.0", "CC0-1.0", "MIT", "Apache-2.0"];

/** "2025-03-01" for a date input, from a Date */
const toDateValue = (date: Date) => date.toISOString().slice(0, 10);

/** A made-up career, newest first: one current position and two degrees */
const mockCareer = (domain: ResearchDomain) => {
  const doctorateYear = faker.number.int({ max: 2018, min: 1995 });

  return {
    education: [
      {
        endDate: String(doctorateYear),
        startDate: `${doctorateYear - 5}-09`,
        text: `PhD, ${mockAffiliation()}`,
      },
      {
        endDate: `${doctorateYear - 5}-06`,
        startDate: `${doctorateYear - 9}-09`,
        text: `BSc, ${pick(INSTITUTIONS)}`,
      },
    ],
    positions: [
      {
        endDate: null,
        startDate: `${doctorateYear + 3}-09`,
        text: `Principal Investigator, ${domain.project}, ${pick(INSTITUTIONS)}`,
      },
      {
        endDate: `${doctorateYear + 3}-08`,
        startDate: String(doctorateYear),
        text: `Postdoctoral Researcher, ${mockAffiliation()}`,
      },
    ],
  };
};

/**
 * The optional descriptive fields on a collection's settings page, for a
 * collection of the given type. The subject identifier is an ORCID for a
 * person, a ROR ID for an organization, and empty otherwise. Only a person has
 * education and positions. The project runs
 * from a few years back to a few years ahead so it reads as active.
 */
export const mockCollectionDetails = (
  collectionType: string,
  domain: ResearchDomain = pickDomain(),
) => {
  const slug = slugify(domain.project).split("-").slice(0, 4).join("-");

  const keywords = faker.helpers.arrayElements(
    [...domain.modalities, ...domain.methods],
    { max: 6, min: 4 },
  );

  const subjectIdentifier =
    collectionType === "person"
      ? mockOrcid()
      : collectionType === "organization"
        ? mockRor()
        : "";

  const websiteUrl =
    collectionType === "person"
      ? `https://www.example.edu/people/${slugify(faker.person.lastName())}`
      : collectionType === "organization"
        ? `https://www.example.org/${slugify(pick(INSTITUTIONS))}`
        : `https://${slug}.example.org`;

  const fundingReferences = faker.helpers
    .arrayElements(FUNDERS, { max: 2, min: 1 })
    .map((funderName, index) => ({
      awardNumber: `${pick(["R01", "U24", "OT2", "P30"])}${faker.string.alpha({ casing: "upper", length: 2 })}${faker.string.numeric(6)}`,
      awardTitle:
        index === 0
          ? capitalize(domain.topic)
          : `Data infrastructure for the ${domain.project}`,
      funderIdentifier: `https://ror.org/${mockRor()}`,
      funderName,
    }));

  const career: { education: CareerEntry[]; positions: CareerEntry[] } =
    collectionType === "person"
      ? mockCareer(domain)
      : { education: [], positions: [] };

  return {
    ...career,
    endDate: toDateValue(faker.date.soon({ days: 365 * 3 })),
    fundingReferences,
    keywords,
    license: pick(MOCK_LICENSES),
    startDate: toDateValue(faker.date.past({ years: 4 })),
    subjectIdentifier,
    websiteUrl,
  };
};
