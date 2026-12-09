import RESOURCE_TYPE_JSON from "../../app/assets/json/resource-type.json";
import RESOURCE_SUB_TYPE_JSON from "../../app/assets/json/resource-sub-type.json";

/**
 * Resource types are DataCite's resourceTypeGeneral values.
 * Sub types are our finer-grained terms; each belongs to exactly one
 * DataCite type and is exported as DataCite's free-text resourceType.
 */

export const findResourceType = (type?: string | null) =>
  RESOURCE_TYPE_JSON.find((t) => t.value === type);

export const findResourceSubType = (subType?: string | null) =>
  RESOURCE_SUB_TYPE_JSON.find((s) => s.value === subType);

/** True when the sub type exists and belongs to the given DataCite type */
export const isValidResourceSubType = (
  type?: string | null,
  subType?: string | null,
) => findResourceSubType(subType)?.parentType === type;

/** True when the type is one of the DataCite types we offer */
export const isValidResourceType = (type?: string | null) =>
  !!findResourceType(type);
