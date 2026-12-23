import { normalizeIdentifier } from "./identifier";

interface ExternalRelationIdentity {
  sourceId: string;
  target: string;
  targetType: string;
  type: string;
}

/**
 * What makes a relation to an outside identifier unique in a version. Compares
 * the target as duplicate resources are compared: one identifier can be spelled
 * in several ways, and two identifier types can share a number.
 */
export const externalRelationKey = ({
  sourceId,
  target,
  targetType,
  type,
}: ExternalRelationIdentity) =>
  JSON.stringify([
    sourceId,
    type,
    targetType,
    normalizeIdentifier(targetType, target).toLowerCase(),
  ]);
