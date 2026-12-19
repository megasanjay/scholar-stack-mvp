const INTERVAL_MS = 5 * 60 * 1000;

/**
 * Publishing sends its DOIs to DataCite straight away. This picks up what that
 * missed: attempts that failed, a server that stopped halfway, and DOIs queued
 * by scripts/queue-dois.ts.
 */
export default defineNitroPlugin((nitroApp) => {
  // Also during the build's prerendering, which has no database
  if (import.meta.prerender || !dataciteConfig()) return;

  let running = false;

  const run = async () => {
    if (running) return;
    running = true;

    try {
      await syncDueDois();
    } catch (error) {
      console.error("Couldn't sync DOIs with DataCite", error);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(run, INTERVAL_MS);

  void run();

  nitroApp.hooks.hook("close", () => clearInterval(timer));
});
