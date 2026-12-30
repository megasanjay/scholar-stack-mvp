/** Longest description a collection or workspace can have */
export const MAX_DESCRIPTION_LENGTH = 350;

/** Longest description a resource can have */
export const MAX_RESOURCE_DESCRIPTION_LENGTH = 1000;

/** Most changes one agent token can make in any 24 hours */
export const MAX_AGENT_CHANGES_PER_DAY = 2000;

/** Longest name a workspace can have */
export const MAX_WORKSPACE_TITLE_LENGTH = 100;

/** Longest description the workspace settings accept */
export const MAX_WORKSPACE_DESCRIPTION_LENGTH = 500;

/** Longest title a collection can have */
export const MAX_COLLECTION_TITLE_LENGTH = 200;

/** Longest title a resource can have */
export const MAX_RESOURCE_TITLE_LENGTH = 500;

/** Longest version label a resource can have */
export const MAX_VERSION_LABEL_LENGTH = 100;

/** Longest changelog someone can save, in characters of Markdown */
export const MAX_CHANGELOG_LENGTH = 50_000;

/** Most creators on a collection. Large collaborations list thousands */
export const MAX_CREATORS = 5000;

/** Longest name, affiliation or identifier of a creator */
export const MAX_CREATOR_FIELD_LENGTH = 500;

/** Most entries in a person's education, and in their positions */
export const MAX_CAREER_ENTRIES = 50;

/** Longest text of an education or position entry */
export const MAX_CAREER_TEXT_LENGTH = 300;

/** Longest given or family name of a user */
export const MAX_USER_NAME_LENGTH = 100;

/** Most resources in one collection import */
export const MAX_IMPORT_RESOURCES = 5000;

/** Most links someone can add to a collection at once */
export const MAX_BULK_RESOURCES = 50;

/** Most custom addresses a collection can have had, as each stays taken */
export const MAX_COLLECTION_SLUGS = 3;

/** Most relations of each kind (internal, external) in one import */
export const MAX_IMPORT_RELATIONS = 20_000;

/** Largest image someone can upload for a profile, workspace or collection */
export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Longest name an agent token can have */
export const MAX_AGENT_TOKEN_NAME_LENGTH = 60;

/** Longest summary an agent can send with a review request */
export const MAX_REVIEW_SUMMARY_LENGTH = 1000;

/** Days before an agent token expires that its owner is first reminded */
export const AGENT_EXPIRY_REMINDER_DAYS = 7;

/** How many days an agent token can last. There is no option without an end */
export const AGENT_TOKEN_LIFETIMES = [30, 90, 180, 365] as const;
