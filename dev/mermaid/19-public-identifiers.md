# Public identifiers

Policy for the identifiers people cite and link to. Changes to the app, its scripts and its database must keep to it.

| Identifier        | Names                                 | Page                                                                     |
| ----------------- | ------------------------------------- | ------------------------------------------------------------------------ |
| `c{collectionId}` | A collection, across all its versions | `/view/c2`: the latest published version, with the others under Versions |
| `v{versionId}`    | One published version                 | `/view/v6`: always that version                                          |

Their DOIs have the same names: `{prefix}/sciconnect.c2` and `{prefix}/sciconnect.v6` ([20-dois.md](20-dois.md)).

A collection can also have a **custom address**, such as `/view/my-show`. It shows the same page as `/view/c2`, but it is a convenience for sharing and not an identifier: its owner can change it. Never use one in a citation, a DOI record or an export. The page names its `c` or `v` address as the canonical one.

## Rules

1. **Never reuse or renumber.** Once `c2` or `v6` exists, it belongs to that collection or version forever, even if it is deleted.
   - Never restart or lower the `Collection` and `Version` ID sequences. Gaps are fine: discarded drafts leave them.
   - When moving to another database, copy the IDs as they are, then set both sequences to at least their old position, not just the highest ID still in use.
   - Published collections and versions can't be deleted in the app. If one ever has to be removed, its page must become a tombstone (HTTP 410) that says it existed and was removed. Build that before removing anything.
2. **A `c` page never redirects permanently.** `/view/c2` is a landing page, served directly. If it ever redirects to the latest version instead, use a 302: browsers and crawlers cache a 301, and the latest version changes.
3. **`v` pages never change.** A published version's content is frozen. Anything that decides what the page shows, such as the collection's type and subject, is stored on `Version`, never on `Collection`. Only what surrounds it may change, such as the "older version" banner, the version list, stars, views, and metrics or metadata looked up from outside sources. Its DOI's metadata may gain a link to the next version, and `DoiUpdate` logs every record sent.
4. **`c` and `v` are reserved.** Under `/view/` and in the APIs, `c` or `v` followed by a number is always one of these identifiers. Don't give those prefixes another meaning or add routes that collide with them. A custom address can't start with either letter and a number (`collectionSlugError`).
5. **Custom addresses are never handed on.** Once a collection has used one, it keeps working for that collection and nobody else can take it, even after it is changed or removed. `CollectionSlug` holds every address, current and former.

## Limits on custom addresses

Addresses are shared by everyone and never handed on, so `PUT /api/collections/:id/slug` limits how many can be taken:

- **Published collections only.** An empty collection can't hold a name.
- **3 per collection** (`MAX_COLLECTION_SLUGS`), current and former.
- **30 requests an hour per person.** This includes failed ones.

Going back to one of the collection's former addresses is not a new claim, so it doesn't count again. There is no limit per person or workspace.
