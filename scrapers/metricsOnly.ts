import { z } from "zod";
import type { ScrapedMetric, ScrapeResult } from "./types";

export const noDetailsSchema = z.object({});

/** The result for sources that count something but describe nothing */
export const metricsOnly = (
  source: string,
  metrics: ScrapedMetric[],
): ScrapeResult<z.infer<typeof noDetailsSchema>> => ({
  details: {},
  licenseName: "",
  licenseUrl: "",
  metrics,
  publishedDate: "",
  publisher: "",
  source,
});
