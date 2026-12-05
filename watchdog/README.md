# Data watchdog (Cloudflare Worker)

GitHub runs only a fraction of the Pages workflow's scheduled runs (about 8 a
day out of 96+), and in late 2026 the live data went stale for seven weeks
without anyone noticing. The workflow's own `freshness-alarm` job can't help
when GitHub doesn't run the workflow at all. This Worker runs on Cloudflare's
clock instead, every 15 minutes:

1. It reads the live site's
   [`data/meta.json`](https://enriquecorado.github.io/community-camera-map/data/meta.json)
   and works out how old `live_at` is.
2. **Over 75 minutes:** it starts the Pages workflow (`workflow_dispatch` with
   `tiers=auto`, so the run refreshes only what's due by data age, like a
   scheduled run). It skips this while a run is queued or running, and within
   55 minutes of the last manual run (so a failing run is retried about hourly).
   If `meta.json` can't be read at all, it also starts a run.
3. **Over 3 hours:** it keeps one issue open, titled
   "Live data is out of date (watchdog)" with the label `data-watchdog`, and
   updates its text on each check (an edit, so no notification every 15
   minutes). Once the data is fresh again it comments and closes the issue.

Settings are the `[vars]` in `wrangler.toml`. The only secret is the GitHub
token. No public URL: `workers_dev` and preview URLs are off and the Worker
has no `fetch` handler. It fits the free plan (one cron trigger, about six
requests per run).

## Deploy (one time)

### 1. Make the GitHub token (fine-grained PAT)

1. Open GitHub → Settings → Developer settings → Personal access tokens →
   **Fine-grained tokens** → **Generate new token**
   (<https://github.com/settings/personal-access-tokens/new>).
2. Name: `community-camera-map watchdog`. Expiration: up to a year. Put a
   reminder in your calendar to make a new one before then; when it expires,
   the Worker's cron log shows `HTTP 401` errors.
3. Resource owner: `EnriqueCorado`. Repository access: **Only select
   repositories** → `EnriqueCorado/community-camera-map`.
4. Repository permissions (everything else stays "No access"):
   - **Actions: Read and write** (start the workflow, see whether a run is going)
   - **Issues: Read and write** (open, update and close the issue; create the label)
   - Metadata: Read-only (GitHub adds it automatically)
5. Generate it and copy it (it starts with `github_pat_`). Don't paste it
   anywhere else; it goes straight into step 3.

### 2. Install Wrangler and sign in to Cloudflare

```bash
npm i -g wrangler
npx wrangler login        # opens the browser; use your Cloudflare account
```

### 3. Store the token and deploy

```bash
cd watchdog
npx wrangler secret put GITHUB_TOKEN     # paste the token when asked
npx wrangler deploy
```

(`wrangler secret put` may offer to create the Worker first: say yes.)

### 4. Check it

- Cloudflare dashboard → Workers & Pages → `community-camera-map-watchdog` →
  **Settings → Triggers** shows the `*/15 * * * *` cron. **Logs** (or
  `npx wrangler tail`) shows one JSON line per check, for example
  `{"liveAt":"2026-12-04T17:30:00Z","ageMinutes":30,"dispatch":"not needed","issue":"none","errors":[]}`.
- A check that hit an error (bad token, GitHub down) shows as a failed cron
  run with the reason (never the token).
- In GitHub, runs it starts show as "workflow_dispatch" runs of
  "Deploy to GitHub Pages" by your account.

To change a setting, edit `wrangler.toml` and `npx wrangler deploy` again.
To replace the token, run `npx wrangler secret put GITHUB_TOKEN` again.
To stop it: `npx wrangler delete` (and revoke the token on GitHub).

## Develop

```bash
cd watchdog
npm ci
npm test              # node --test, every request mocked (Node 23.6+ runs .ts directly)
npm run typecheck
npx wrangler deploy --dry-run --outdir /tmp/watchdog-out   # bundles, deploys nothing
```

The logic is `src/watchdog.ts`; `src/index.ts` is the Worker entry. The Pages
workflow side (the `tiers` input, planning by data age) is
`backend/scripts/freshness.py`.
