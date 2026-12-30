/** What a pasted link says about itself. Empty where it couldn't be read */
interface LinkPreview {
  title: string;
  description: string;
  /** A value from resource-type.json, or null when it can't be told */
  resourceType: string | null;
}
