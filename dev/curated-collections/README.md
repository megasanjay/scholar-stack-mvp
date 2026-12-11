# Curated collections

The ghost account hosts a **Curated Collections** workspace (ID `ghost-curated`) of real, published research outputs. An agent with web access (Hermes on LM Studio, on the AI machine) finds them and writes them to a batch file, which is sent to the dev machine with [LocalSend](https://localsend.org) and imported here.

## On the AI machine

1. Start a new Hermes session with web access and give it this message:

   > Read https://raw.githubusercontent.com/megasanjay/scholar-stack-mvp/main/dev/curated-collections/prompt.md and follow it. Keep going until I tell you to stop.

   Hermes keeps making batches until you tell it to stop (that is also the default if the message leaves it out). To cap a session, say so instead, e.g. "Make 20 batches" or "Make one batch". Each batch covers one topic completely. Hermes writes each batch to its own file, and keeps `session-log.md` (the identifiers it has added this session) so it doesn't repeat itself before the batches are imported. The log goes over with the folder; the import ignores it.

   If it can't fetch that link, paste the contents of [prompt.md](prompt.md) instead. Either way it reads `history.md` from GitHub, so push after every import (step 6) or it won't see what is already registered.

   Hermes fetches `prompt.md` and `batch.schema.json` again after every batch and follows any changes, so a pushed fix to the prompt applies from the next batch a running session writes (GitHub's raw files can take a few minutes to update). It keeps the versions it is following in the session folder's `instructions/` subfolder, which the import glob doesn't reach.

2. Each session writes into a new folder, `~/sciconnect-batches/session-batch-<x>/` (`x` counts up from 1), holding the numbered batch files (`001-alphafold.json`, `002-...`) and `session-log.md`. When the session is done, send the whole folder to the dev machine with LocalSend (it lands in `~/Downloads` by default).

## On the dev machine

3. Check the session's batches without writing anything. The files are numbered, so a glob lists them in the order they must be imported (`session-log.md` isn't matched):

   ```bash
   pnpm scripts:curated:import ~/Downloads/session-batch-3/*.json --dry-run
   ```

   Every file is checked before anything is imported, so one broken file stops the whole run: fix it, or move it aside and import it later.

   Errors name the collection and resource, e.g. a resolver link instead of a bare DOI, or a sub type under the wrong type. Fix them in the file, or send the error output back to Hermes in the same session and ask for a corrected file.

4. Import it. Each changed collection gets a new published version. Add `--draft` to leave the changes in the draft and review them in the app first (**Sign in as ghost** on the login page, dev only).

   ```bash
   pnpm scripts:curated:import ~/Downloads/session-batch-3/*.json
   ```

   Batches imported from outside the repository are copied into `scripts/data/curated/batches/session-batch-<x>/`, so the folder in `~/Downloads` can be deleted afterwards.

5. Look over the result at `/workspaces/ghost-curated` (signed in as ghost) and fix anything by hand.

6. Commit and push the batch, `history.md` and `imported.json`, so Hermes's next run builds on it:

   ```bash
   git add scripts/data/curated && git commit -m "data: import curated session-batch-3" && git push
   ```

## Good to know

The import goes to the database in `DATABASE_URL`, and `history.md` is written from that database, so import into the one the deployed site uses if Hermes should build on what is live. A batch is imported once per database (`imported.json`); `--force` imports it again. A collection whose draft has unpublished edits is skipped unless you pass `--draft`. After changing the batch format, run `pnpm scripts:curated:schema` to rewrite `batch.schema.json`.

## Files

| Path                                                                                   | What it is                                                          |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [prompt.md](prompt.md)                                                                 | The prompt for Hermes                                               |
| [scripts/import-curated-collections.ts](../../scripts/import-curated-collections.ts)   | The importer (`pnpm scripts:curated:import`, `:history`, `:schema`) |
| [scripts/data/curated/batch.schema.json](../../scripts/data/curated/batch.schema.json) | JSON Schema of a batch file, generated from the importer            |
| [scripts/data/curated/history.md](../../scripts/data/curated/history.md)               | What is registered, written after each import for Hermes to read    |
| [scripts/data/curated/imported.json](../../scripts/data/curated/imported.json)         | Batches already imported, per database                              |
| [scripts/data/curated/batches/](../../scripts/data/curated/batches/)                   | Every imported batch file                                           |
| [server/api/auth/dev/ghost.post.ts](../../server/api/auth/dev/ghost.post.ts)           | Dev-only sign-in as the ghost account                               |
