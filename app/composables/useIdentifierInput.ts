/**
 * Accept what people paste into the identifier field of a resource form: a DOI
 * link, "doi:10…" or a publisher URL is saved as the bare DOI. The field keeps
 * the text as entered; `savedIdentifier` is the value to validate and submit.
 *
 * The type follows a recognised identifier until the user picks one, so it
 * never overrides them.
 */
export const useIdentifierInput = (
  state: { identifier: string; identifierType: string },
  revalidate: () => void,
  // A locked identifier must be sent back exactly as it was stored
  isLocked: () => boolean = () => false,
) => {
  const typeChosenByUser = ref(false);

  const savedIdentifier = computed(() =>
    isLocked()
      ? state.identifier
      : cleanIdentifier(state.identifierType, state.identifier),
  );

  /** The fixed identifier, when it is not simply what was entered */
  const fixedIdentifier = computed(() =>
    !isLocked() && savedIdentifier.value !== state.identifier.trim()
      ? savedIdentifier.value
      : undefined,
  );

  const followDetectedType = () => {
    if (typeChosenByUser.value) {
      return;
    }

    const detected = detectIdentifier(savedIdentifier.value);

    // Any web address is a "url", which says nothing about what was meant
    if (
      detected &&
      detected.identifierType !== "url" &&
      detected.identifierType !== state.identifierType
    ) {
      state.identifierType = detected.identifierType;
      revalidate();
    }
  };

  const onIdentifierInput = async (event: Event) => {
    if ((event as InputEvent).inputType === "insertFromPaste") {
      // The model is updated after this listener runs
      await nextTick();
      followDetectedType();
    }
  };

  const onIdentifierTypeChosen = () => {
    typeChosenByUser.value = true;

    // Re-check the identifier against the newly chosen type
    if (state.identifier) {
      revalidate();
    }
  };

  const resetTypeChosen = () => {
    typeChosenByUser.value = false;
  };

  return {
    fixedIdentifier,
    onIdentifierChange: followDetectedType,
    onIdentifierInput,
    onIdentifierTypeChosen,
    resetTypeChosen,
    savedIdentifier,
  };
};
