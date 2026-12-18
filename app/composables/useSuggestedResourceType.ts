/**
 * Select the matching resource type when the user changes the identifier type
 * of a resource form. For types too general to tell (DOI, URL) the resource type
 * is left alone, unless it is only there because of the previous identifier
 * type; then it is cleared for the user to choose.
 *
 * Call it after the form state is loaded, so loading does not count as a change.
 */
export const useSuggestedResourceType = (state: {
  identifierType: string;
  resourceSubType: string | undefined;
  resourceType: string;
}) => {
  watch(
    () => state.identifierType,
    (identifierType, previousIdentifierType) => {
      const suggested = getSuggestedResourceType(identifierType);
      const previous = getSuggestedResourceType(previousIdentifierType);

      if (suggested) {
        Object.assign(state, suggested);
      } else if (
        previous &&
        previous.resourceType === state.resourceType &&
        previous.resourceSubType === state.resourceSubType
      ) {
        state.resourceType = "";
        state.resourceSubType = undefined;
      }
    },
  );
};
