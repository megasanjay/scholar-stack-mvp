import COLLECTION_TYPE_JSON from "../../app/assets/json/collection-type.json";
import RELATION_TYPE_JSON from "../../app/assets/json/relation-type.json";

/** True when the type is one of the collection types we offer */
export const isValidCollectionType = (type?: string | null) =>
  COLLECTION_TYPE_JSON.some((t) => t.value === type);

/** True when the type is one of the DataCite relation types we offer */
export const isValidRelationType = (type?: string | null) =>
  RELATION_TYPE_JSON.some((t) => t.value === type);

/** The type that says the same from the other side: IsCitedBy for Cites */
export const mirrorRelationType = (type: string) =>
  RELATION_TYPE_JSON.find((t) => t.value === type)?.mirror || undefined;
