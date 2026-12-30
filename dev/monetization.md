# Making money

Ideas for charging for the platform, as of December 2026. Nothing here is built, priced or tested with customers.

## The rule

The core always stays free and accessible: making, publishing, reading and exporting collections. We charge for identity, scale and what institutions need.

## What we could charge for

| Free                                    | Paid                                                       | Who pays                  |
| --------------------------------------- | ---------------------------------------------------------- | ------------------------- |
| Permanent links to every version        | DOIs                                                       | Labs and institutions     |
| One simple custom URL (`/view/my-show`) | Own domain (`sources.myshow.com`), extra or short names    | Creators, organizations   |
| Basic public page and embed             | Own branding, no "View on SciConnect", audience statistics | Creators, organizations   |
| Small teams                             | Single sign-on, audit log, branded organization page       | Institutions              |
| Adding links by hand or as a list       | Bulk import, higher API and agent limits                   | Institutions, heavy users |
| Setting up a collection yourself        | Setup or curation done for you                             | Labs, archives            |

DOIs and custom URLs are the two we want to pursue. The rest are suggestions. Grants and sponsorship could also help, especially for the research side.

## If someone stops paying

What they already shared keeps working: DOIs, permanent `c` and `v` links, and custom URLs. They only lose the ability to make new ones. People cite and print these links, so breaking them would hurt readers and our reputation. How this applies to a customer's own domain is still open, since they control it.

## What we won't do

- Charge to read or export a collection
- Show ads or sell data about readers
- Sell a higher place in the catalog

## To decide or check

- **DataCite:** its current fees, and whether its terms let us offer DOIs to paying customers.
- **Custom URLs:** whether the first one is free, as suggested above, or all of them are paid.
- **Name:** SciConnect for now. Before registering real DOIs, settle the name and domain. DOIs contain `sciconnect` and can't be renamed.
- **Prices and plans:** ask a few labs and creators what they would pay for before building billing.

## Where it would go in the code

- Custom URLs are set in one place, `server/api/collections/[collectionid]/slug.put.ts`, so a plan check fits there. The rules they follow are in [19-public-identifiers.md](mermaid/19-public-identifiers.md).
- How DOIs are registered is in [20-dois.md](mermaid/20-dois.md).
