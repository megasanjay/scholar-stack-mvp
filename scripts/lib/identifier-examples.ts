/**
 * Example identifiers to use instead of the registry's own sample ID, keyed by
 * identifiers.org prefix. Run `pnpm scripts:sync:identifiers` after editing to
 * apply them to app/assets/json/prefix.json.
 *
 * Only for a type whose site works but no longer has the sample's record. If
 * the site is down, or its links are broken for every identifier, another
 * example does not help.
 *
 * Each one was opened on the provider's site on 2026-12-19 and shows a record.
 */
export const EXAMPLE_OVERRIDES: Record<string, string> = {
  "6vts": "2afacf00-9a1d-4d80-8c32-69d3923d3913",
  bykdb: "P38134",
  crop2ml: "000000002",
  "dg.md1r": "00001e99-cdd5-43d1-871a-09b6f9df5dad",
  dpv: "400",
  ifloprop: "code0500",
  "mgnify.samp": "SAMEA3313249",
  oci: "06101801781-06180334099",
};
