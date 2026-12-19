/** A field a draft changed since the last published version */
interface DraftFieldChange {
  after: string;
  before: string;
  field: string;
}

interface IdentifierCheck {
  /** What its source calls it, when that differs from the resource's title */
  registeredTitle?: string;
  status: "found" | "notFound" | "titleDiffers" | "unchecked";
}
