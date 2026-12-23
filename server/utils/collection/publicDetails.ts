/**
 * Details each collection type uses. Values a type leaves out stay in the
 * database, so that switching back doesn't lose them, but the form and the
 * public page (LAYOUTS in app/pages/view/[identifier]/index.vue) hide them.
 * No public endpoint may return them either.
 */
const TYPE_DETAILS: Record<
  string,
  { dates: boolean; funding: boolean; license: boolean }
> = {
  organization: { dates: false, funding: false, license: false },
  person: { dates: false, funding: false, license: false },
  project: { dates: true, funding: true, license: true },
};

const DEFAULT_DETAILS = { dates: false, funding: true, license: true };

/** Collection types whose saved license isn't public */
export const TYPES_WITHOUT_LICENSE = Object.keys(TYPE_DETAILS).filter(
  (type) => !TYPE_DETAILS[type]!.license,
);

interface VersionDetails {
  endDate: Date | null;
  endDatePrecision: string;
  fundingReferences: unknown;
  license: string;
  startDate: Date | null;
  startDatePrecision: string;
  subjectIdentifier: string | null;
  subjectIdentifierType: string | null;
  type: string;
}

/** A version's descriptive details, emptied where its type hides them */
export const publicVersionDetails = (version: VersionDetails) => {
  const shows = TYPE_DETAILS[version.type] ?? DEFAULT_DETAILS;
  const showsSubject =
    !!version.subjectIdentifier &&
    !!version.subjectIdentifierType &&
    version.subjectIdentifierType === SUBJECT_IDENTIFIER_TYPES[version.type];

  return {
    endDate: shows.dates
      ? formatPartialDate(version.endDate, version.endDatePrecision)
      : null,
    fundingReferences: (shows.funding &&
    Array.isArray(version.fundingReferences)
      ? version.fundingReferences
      : []) as Partial<FundingReference>[],
    license: shows.license ? version.license : "",
    startDate: shows.dates
      ? formatPartialDate(version.startDate, version.startDatePrecision)
      : null,
    subjectIdentifier: showsSubject ? version.subjectIdentifier : null,
    subjectIdentifierType: showsSubject ? version.subjectIdentifierType : null,
  };
};
