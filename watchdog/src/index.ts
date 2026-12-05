// Cloudflare Worker entry: a cron trigger only (wrangler.toml), no HTTP
// routes. See watchdog.ts for what one check does, README.md to deploy.
import { runWatchdog, type Env } from "./watchdog.ts";

export default {
  async scheduled(_controller: unknown, env: Env): Promise<void> {
    // Wrapped, not passed bare: a detached `fetch` can throw "Illegal invocation" in Workers.
    const report = await runWatchdog(env, (input, init) => fetch(input, init));
    console.log(JSON.stringify(report));
    // A failed check shows as an error in the Worker's cron log.
    if (report.errors.length) throw new Error(report.errors.join("; "));
  },
};
