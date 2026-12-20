/**
 * Identifier types whose website now belongs to someone else, with the reason.
 * Keyed by identifiers.org prefix, which still sends people to these sites.
 *
 * They are left out of /identifiers and the type pickers, the API doesn't accept
 * them, and neither the app nor the exports link their identifiers. Resources and
 * relations that already use one keep it and can still be edited. Remove an entry
 * once identifiers.org points the type at the right site again, or once the right
 * site is in identifierLinkOverrides.ts.
 *
 * Each site was opened on 2026-12-19.
 */
export const HIJACKED_IDENTIFIER_TYPES: Record<string, string> = {
  begdb:
    "begdb.com is now a marketing blog about lab equipment, not the Benchmark Energy & Geometry Database.",
  dbd: "transcriptionfactor.org is now a shop selling antibodies and assay kits, not the DBD transcription factor database.",
  gudmap: "gudmap.org redirects to olxmadiun.com, an online gambling site.",
};

export const isHijackedIdentifierType = (value?: string | null) =>
  !!value && Object.hasOwn(HIJACKED_IDENTIFIER_TYPES, value);
