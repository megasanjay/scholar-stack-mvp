import { z } from "zod";
import { dependentsMetrics } from "./extraMetrics";
import { getJson } from "./getJson";
import type { IdentifierScraper } from "./types";

const detailsSchema = z.object({
  /** Read-only, so no longer maintained */
  archived: z.boolean(),
  /** Main programming language */
  language: z.string(),
  topics: z.array(z.string()),
});

type GithubRepository = {
  archived: boolean;
  created_at: string;
  forks_count: number;
  language: string | null;
  license: { name: string; spdx_id: string | null } | null;
  owner: { login: string };
  stargazers_count: number;
  topics?: string[];
};

/** Looks up a repository, written as owner/name */
export const githubScraper: IdentifierScraper<z.infer<typeof detailsSchema>> = {
  detailsSchema,
  scrape: async (identifier) => {
    const path = identifier.split("/").map(encodeURIComponent).join("/");
    const token = process.env.GITHUB_TOKEN;

    const repository = await getJson<GithubRepository>(
      `https://api.github.com/repos/${path}`,
      token ? { Authorization: `Bearer ${token}` } : {},
    );

    if (!repository) {
      return null;
    }

    // NOASSERTION: there is a license file, but GitHub doesn't recognize it
    const license =
      repository.license?.spdx_id === "NOASSERTION" ? null : repository.license;

    return {
      details: {
        archived: repository.archived,
        language: repository.language ?? "",
        topics: repository.topics ?? [],
      },
      licenseName: license?.name ?? "",
      licenseUrl: license?.spdx_id
        ? `https://spdx.org/licenses/${license.spdx_id}.html`
        : "",
      metrics: [
        {
          metric: "stars",
          source: "github",
          value: repository.stargazers_count,
        },
        { metric: "forks", source: "github", value: repository.forks_count },
        ...(await dependentsMetrics(`https://github.com/${identifier}`)),
      ],
      publishedDate: repository.created_at.slice(0, 10),
      publisher: repository.owner.login,
      source: "github",
    };
  },
};
