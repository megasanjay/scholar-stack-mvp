import { z } from "zod";

/** Longest feedback summary */
export const FEEDBACK_SUBJECT_MAX = 120;

/** Longest feedback message */
export const FEEDBACK_MESSAGE_MAX = 2000;

/** Shortest feedback message, so "hi" isn't a submission */
export const FEEDBACK_MESSAGE_MIN = 10;

/** Values match the FeedbackCategory enum in prisma/schema.prisma */
export const FEEDBACK_CATEGORIES = [
  "bug",
  "feature",
  "question",
  "general",
] as const;

/** Parts of the app feedback can be about */
export const FEEDBACK_AREAS = [
  "Catalog",
  "Collections",
  "Resources",
  "Publishing & versions",
  "Workspaces & teams",
  "Inbox & notifications",
  "Account & sign in",
  "Other",
] as const;

/**
 * Feedback form, validated in the page and again by POST /api/feedback.
 */
export const feedbackSchema = z.object({
  category: z.enum(FEEDBACK_CATEGORIES),
  rating: z.number().int().min(1).max(5).optional(),
  area: z.enum(FEEDBACK_AREAS).optional(),
  subject: z
    .string()
    .trim()
    .min(1, "Add a short summary")
    .max(
      FEEDBACK_SUBJECT_MAX,
      `Must be ${FEEDBACK_SUBJECT_MAX} characters or fewer`,
    ),
  message: z
    .string()
    .trim()
    .min(
      FEEDBACK_MESSAGE_MIN,
      `Tell us a little more (at least ${FEEDBACK_MESSAGE_MIN} characters)`,
    )
    .max(
      FEEDBACK_MESSAGE_MAX,
      `Must be ${FEEDBACK_MESSAGE_MAX} characters or fewer`,
    ),
  // "" sends the feedback anonymously
  email: z
    .string()
    .trim()
    .max(254)
    .pipe(z.union([z.literal(""), z.email("Enter a valid email address")])),
  allowContact: z.boolean(),
});

export type FeedbackInput = z.output<typeof feedbackSchema>;
