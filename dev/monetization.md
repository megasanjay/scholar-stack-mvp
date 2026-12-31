# Making money

Ideas for charging for the platform, as of December 2026. Nothing here is built, priced or tested with customers.

## The rule

The core always stays free and accessible: making, publishing, reading and exporting collections. We charge for identity, scale, work we do for people, and what institutions need.

## What we could charge for

| Free                                    | Paid                                                       | Who pays                  |
| --------------------------------------- | ---------------------------------------------------------- | ------------------------- |
| Permanent links to every version        | DOIs                                                       | Labs and institutions     |
| One simple custom URL (`/view/my-show`) | Own domain (`sources.myshow.com`), extra or short names    | Creators, organizations   |
| Basic public page and embed             | Own branding, no "View on SciConnect", audience statistics | Creators, organizations   |
| Small teams                             | Single sign-on, audit log, branded organization page       | Institutions              |
| Adding links by hand or as a list       | Bulk import, higher API and agent limits                   | Institutions, heavy users |
| Setting up a collection yourself        | Setup or curation done for you                             | Labs, archives            |
| Running your own agent                  | Agents we run that find new items for a collection         | Labs, creators            |

DOIs and custom URLs are the two we want to pursue. The rest are suggestions. Grants and sponsorship could also help, especially for the research side.

## Agents we run

Most people won't set up and schedule their own agent. We could run one that suggests items, while a person still reviews and publishes them. In the order we would build it:

1. **Monitoring:** a regular check for new papers by a person, releases of a repository, or work that cites a dataset. Mostly searches of structured sources, so it should be the cheapest to run.
2. **First-time setup:** draft a collection from an ORCID, lab page or show website. Could be a one-off price, or one free run.
3. **Open web research:** useful for creators, whose sources aren't in scholarly databases, but likely the most expensive and error-prone. Leave it for later.

Every run costs us money, so plans would include a set number of runs or monitored collections, never unlimited. Connecting your own agent stays free.

Test it first: run monitoring by hand for 5 to 10 real collections for a month. See how many suggestions people keep, and whether they would pay to continue.

## If someone stops paying

What they already shared keeps working: DOIs, permanent `c` and `v` links, and custom URLs. They only lose the ability to make new ones. Agents we run for them stop, but what the agents added stays. People cite and print these links, so breaking them would hurt readers and our reputation. How this applies to a customer's own domain is still open, since they control it.

## What we won't do

- Charge to read or export a collection
- Show ads or sell data about readers
- Sell a higher place in the catalog

## To decide or check

- **DataCite:** its current fees, and whether its terms let us offer DOIs to paying customers.
- **Custom URLs:** whether the first one is free, as suggested above, or all of them are paid.
- **Name:** SciConnect for now. Before registering real DOIs, settle the name and domain. DOIs contain `sciconnect` and can't be renamed.
- **Agent costs:** what a monitoring run costs for a typical collection.
- **Agent sources:** whether each source's terms allow commercial use. Don't scrape sites that prohibit it.
- **Agent privacy:** drafts are private, so people should opt in before their content goes to a model provider.
- **Prices and plans:** ask a few labs and creators what they would pay for before building billing.

## Where it would go in the code

- Custom URLs are set in one place, `server/api/collections/[collectionid]/slug.put.ts`, so a plan check fits there. The rules they follow are in [19-public-identifiers.md](mermaid/19-public-identifiers.md).
- How DOIs are registered is in [20-dois.md](mermaid/20-dois.md).
- Agents we run could use the same API, instructions (`server/utils/agent/agentGuide.ts`) and review requests as people's own agents. The [scrapers](../scrapers/README.md) already query sources such as OpenAlex and GitHub, but only for identifiers already in a collection. Finding new items would be new work.
