import { z } from "zod";
import { safeHttpUrl } from "../shared/utils/identifier";
import { dependentsMetrics } from "./extraMetrics";
import { getJson } from "./getJson";
import type { IdentifierScraper } from "./types";

const detailsSchema = z.object({
  topics: z.array(z.string()),
});

type GitlabProject = {
  created_at: string;
  forks_count?: number; // left out when the project has forking turned off
  license?: { html_url: string | null; key: string; name: string } | null;
  namespace: { name: string };
  star_count: number;
  topics?: string[];
};

/** Looks up a project on gitlab.com, written as group/name */
export const gitlabScraper: IdentifierScraper<z.infer<typeof detailsSchema>> = {
  detailsSchema,
  scrape: async (identifier) => {
    const project = await getJson<GitlabProject>(
      `https://gitlab.com/api/v4/projects/${encodeURIComponent(identifier)}?license=true`,
    );

    if (!project) {
      return null;
    }

    // other: there is a license file, but GitLab doesn't recognize it
    const license = project.license?.key === "other" ? null : project.license;

    return {
      details: { topics: project.topics ?? [] },
      licenseName: license?.name ?? "",
      licenseUrl: safeHttpUrl(license?.html_url) ?? "",
      metrics: [
        { metric: "stars", source: "gitlab", value: project.star_count },
        ...(project.forks_count === undefined
          ? []
          : [
              {
                metric: "forks" as const,
                source: "gitlab",
                value: project.forks_count,
              },
            ]),
        ...(await dependentsMetrics(`https://gitlab.com/${identifier}`)),
      ],
      publishedDate: project.created_at.slice(0, 10),
      publisher: project.namespace.name,
      source: "gitlab",
    };
  },
};
