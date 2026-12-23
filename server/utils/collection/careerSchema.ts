import { z } from "zod";

/** A year, with an optional month */
const monthSchema = z
  .string()
  .refine(isPartialMonth, "Dates must be a year or a year and month")
  .nullable()
  .default(null);

/** A person's education or positions as clients send them, for saving and importing */
export const careerEntriesSchema = z
  .array(
    z
      .object({
        endDate: monthSchema,
        startDate: monthSchema,
        text: z.string().trim().min(1).max(MAX_CAREER_TEXT_LENGTH),
      })
      .strict()
      .refine(
        ({ endDate, startDate }) => isPartialDateRange(startDate, endDate),
        { message: "End date must be on or after the start date" },
      ),
  )
  .max(MAX_CAREER_ENTRIES);
