/**
 * Details each collection type uses. Values a type leaves out stay in the
 * database, so that switching back doesn't lose them, but the form and the
 * public page (LAYOUTS in app/pages/view/[identifier]/index.vue) hide them.
 * No public endpoint may return them either.
 */
const TYPE_DETAILS: Record<
  string,
  { career: boolean; dates: boolean; funding: boolean; license: boolean }
> = {
  organization: { career: false, dates: false, funding: false, license: false },
  person: { career: true, dates: false, funding: false, license: false },
  project: { career: false, dates: true, funding: true, license: true },
};

const DEFAULT_DETAILS = {
  career: false,
  dates: false,
  funding: true,
  license: true,
};

/** Collection types whose saved license isn't public */
export const TYPES_WITHOUT_LICENSE = Object.keys(TYPE_DETAILS).filter(
  (type) => !TYPE_DETAILS[type]!.license,
);

interface VersionDetails {
  education: unknown;
  endDate: Date | null;
  endDatePrecision: string;
  fundingReferences: unknown;
  license: string;
  positions: unknown;
  startDate: Date | null;
  startDatePrecision: string;
  subjectIdentifier: string | null;
  subjectIdentifierType: string | null;
  type: string;
}

/** Newest first: ongoing entries, then by end and start, then undated ones */
const sortCareer = (value: unknown) => {
  const entries = (Array.isArray(value) ? value : []) as CareerEntry[];

  const sortKey = ({ endDate, startDate }: CareerEntry) =>
    `${endDate ?? (startDate ? "9999" : "0000")}|${startDate ?? ""}`;

  return entries
    .map(({ endDate, startDate, text }) => ({ endDate, startDate, text }))
    .sort((a, b) => {
      const [keyA, keyB] = [sortKey(a), sortKey(b)];

      if (keyA === keyB) return 0;

      return keyA < keyB ? 1 : -1;
    });
};

/** A version's descriptive details, emptied where its type hides them */
export const publicVersionDetails = (version: VersionDetails) => {
  const shows = TYPE_DETAILS[version.type] ?? DEFAULT_DETAILS;
  const showsSubject =
    !!version.subjectIdentifier &&
    !!version.subjectIdentifierType &&
    version.subjectIdentifierType === SUBJECT_IDENTIFIER_TYPES[version.type];

  return {
    education: shows.career ? sortCareer(version.education) : [],
    endDate: shows.dates
      ? formatPartialDate(version.endDate, version.endDatePrecision)
      : null,
    fundingReferences: (shows.funding &&
    Array.isArray(version.fundingReferences)
      ? version.fundingReferences
      : []) as Partial<FundingReference>[],
    license: shows.license ? version.license : "",
    positions: shows.career ? sortCareer(version.positions) : [],
    startDate: shows.dates
      ? formatPartialDate(version.startDate, version.startDatePrecision)
      : null,
    subjectIdentifier: showsSubject ? version.subjectIdentifier : null,
    subjectIdentifierType: showsSubject ? version.subjectIdentifierType : null,
  };
};
