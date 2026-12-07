// The watchdog's one check, run every 15 minutes by the Worker's cron
// (src/index.ts). It reads the live site's data/meta.json and:
//  - when the live layers are getting old (DISPATCH_AFTER_MINUTES, 75), starts
//    the Pages workflow (workflow_dispatch, tiers=auto: it plans by data age
//    like a scheduled run), unless a run is already queued or running or the
//    last manual run started under COOLDOWN_MINUTES ago;
//  - keeps ONE labeled issue open while they are over STALE_AFTER_MINUTES
//    (180, the same 3 hours as the site's amber note and the workflow's own
//    alarm), updating its text each check, and closes it once fresh again.
// GitHub drops most scheduled runs, and the workflow's own alarm only runs
// when GitHub runs the workflow: this runs on Cloudflare's clock instead.
// Every outside value (fetch, now) is passed in, so tests run without a network.

export interface Env {
  /** Fine-grained PAT for REPO only: Actions read/write, Issues read/write. */
  GITHUB_TOKEN?: string;
  REPO?: string;
  WORKFLOW?: string;
  REF?: string;
  META_URL?: string;
  DISPATCH_AFTER_MINUTES?: string;
  STALE_AFTER_MINUTES?: string;
  COOLDOWN_MINUTES?: string;
}

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface Report {
  /** The deployed live_at (normalized), or null when it couldn't be read. */
  liveAt: string | null;
  ageMinutes: number | null;
  dispatch: "started" | "not needed" | "run active" | "cooling down" | "failed";
  issue: "opened" | "updated" | "closed" | "none" | "left as is" | "failed";
  errors: string[];
}

export const LABEL = "data-watchdog";
export const TITLE = "Live data is out of date (watchdog)";
const API = "https://api.github.com";
const SKEW_MS = 10 * 60_000; // a live_at further in the future than this is junk
const ACTIVE = new Set(["queued", "in_progress", "waiting", "requested", "pending"]);
const REPO_RE = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;
const WORKFLOW_RE = /^[A-Za-z0-9._-]{1,100}\.ya?ml$/;
const REF_RE = /^[A-Za-z0-9._/-]{1,100}$/;

interface Config {
  token: string;
  repo: string;
  workflow: string;
  ref: string;
  metaUrl: string;
  dispatchAfterMin: number;
  staleAfterMin: number;
  cooldownMin: number;
}

function minutes(v: string | undefined, fallback: number): number {
  const n = v === undefined || v === "" ? fallback : Number(v);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`bad minutes setting: ${v}`);
  return n;
}

export function config(env: Env): Config {
  const token = env.GITHUB_TOKEN ?? "";
  if (!token) throw new Error("GITHUB_TOKEN is not set (wrangler secret put GITHUB_TOKEN)");
  const repo = env.REPO ?? "";
  const workflow = env.WORKFLOW ?? "";
  const ref = env.REF ?? "main";
  if (!REPO_RE.test(repo)) throw new Error("REPO must be owner/name");
  if (!WORKFLOW_RE.test(workflow)) throw new Error("WORKFLOW must be a workflow file name");
  if (!REF_RE.test(ref) || ref.includes("..")) throw new Error("bad REF");
  const metaUrl = env.META_URL ?? "";
  if (!/^https:\/\/[^/]+\/.+\.json$/.test(metaUrl)) throw new Error("META_URL must be an https .json URL");
  const cfg = {
    token,
    repo,
    workflow,
    ref,
    metaUrl,
    dispatchAfterMin: minutes(env.DISPATCH_AFTER_MINUTES, 75),
    staleAfterMin: minutes(env.STALE_AFTER_MINUTES, 180),
    cooldownMin: minutes(env.COOLDOWN_MINUTES, 55),
  };
  if (cfg.dispatchAfterMin >= cfg.staleAfterMin) {
    throw new Error("DISPATCH_AFTER_MINUTES must be under STALE_AFTER_MINUTES");
  }
  return cfg;
}

/** The deployed live_at as epoch ms, or null (unreachable, not JSON, no
 *  usable time, or a time in the future). */
export async function readLiveAt(fetchFn: Fetch, metaUrl: string, now: number): Promise<number | null> {
  let text: string;
  try {
    const sep = metaUrl.includes("?") ? "&" : "?";
    // A fresh query string skips the Pages CDN's 10-minute cache.
    const res = await fetchFn(`${metaUrl}${sep}t=${Math.floor(now / 1000)}`, {
      headers: { "User-Agent": "community-camera-map-watchdog" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    text = await res.text();
  } catch {
    return null;
  }
  if (text.length > 100_000) return null;
  let meta: unknown;
  try {
    meta = JSON.parse(text);
  } catch {
    return null;
  }
  const raw = meta && typeof meta === "object" ? (meta as Record<string, unknown>).live_at : undefined;
  if (typeof raw !== "string" || raw.length > 40) return null;
  // Python's isoformat without a zone (older bakes) is UTC.
  const iso = /(Z|[+-]\d\d:\d\d)$/.test(raw) ? raw : `${raw}Z`;
  const t = Date.parse(iso);
  return Number.isFinite(t) && t <= now + SKEW_MS ? t : null;
}

interface GitHub {
  call(method: string, path: string, body?: unknown): Promise<Response>;
  json<T>(method: string, path: string, body?: unknown): Promise<T>;
}

/** REST calls on the one repo. Errors name the call and status only (never
 *  the token or a response body). */
function github(fetchFn: Fetch, cfg: Config): GitHub {
  const call = (method: string, path: string, body?: unknown) =>
    fetchFn(`${API}/repos/${cfg.repo}${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${cfg.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "community-camera-map-watchdog",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      // A hung request shouldn't use up the whole cron run.
      signal: AbortSignal.timeout(10_000),
    });
  return {
    call,
    async json<T>(method: string, path: string, body?: unknown): Promise<T> {
      const res = await call(method, path, body);
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`${method} ${path.split("?")[0]}: HTTP ${res.status}`);
      }
      return (await res.json()) as T;
    },
  };
}

interface Run {
  status?: string;
  event?: string;
  created_at?: string;
}

interface Issue {
  number: number;
  title?: string;
  pull_request?: unknown;
}

async function maybeDispatch(gh: GitHub, cfg: Config, now: number): Promise<Report["dispatch"]> {
  const { workflow_runs: runs = [] } = await gh.json<{ workflow_runs?: Run[] }>(
    "GET",
    `/actions/workflows/${cfg.workflow}/runs?per_page=20`,
  );
  if (runs.some((r) => ACTIVE.has(r.status ?? ""))) return "run active";
  const cooldownMs = cfg.cooldownMin * 60_000;
  const recentManual = runs.some(
    (r) => r.event === "workflow_dispatch" && now - Date.parse(r.created_at ?? "") < cooldownMs,
  );
  if (recentManual) return "cooling down";
  const res = await gh.call("POST", `/actions/workflows/${cfg.workflow}/dispatches`, {
    ref: cfg.ref,
    inputs: { tiers: "auto" },
  });
  // 204 No Content; 200 when the API returns the new run's details.
  if (res.status !== 204 && res.status !== 200) throw new Error(`dispatch: HTTP ${res.status}`);
  return "started";
}

function issueBody(cfg: Config, liveAt: string, ageMin: number, dispatch: Report["dispatch"], now: number): string {
  const hours = (ageMin / 60).toFixed(1);
  return [
    `The live site's live layers were last refreshed at ${liveAt} (${hours} hours ago), over ${cfg.staleAfterMin / 60} hours,`,
    `so visitors see the amber "data may be out of date" note.`,
    "",
    `Last watchdog check: ${new Date(now).toISOString()}; workflow run: ${dispatch}.`,
    `Runs: https://github.com/${cfg.repo}/actions/workflows/${cfg.workflow}`,
    "",
    "Opened and kept up to date by the Cloudflare watchdog (watchdog/ in this repo), which checks",
    "every 15 minutes and closes this issue once the data is fresh again.",
  ].join("\n");
}

// Closes only once the data is this much under the stale age, so data hovering
// near it doesn't open and close the issue every 15 minutes.
const CLOSE_MARGIN_MIN = 10;

async function syncIssue(
  gh: GitHub,
  cfg: Config,
  liveAt: string,
  ageMin: number,
  dispatch: Report["dispatch"],
  now: number,
): Promise<Report["issue"]> {
  // Only collaborators can label issues, so the label marks the watchdog's own.
  const open = await gh.json<Issue[]>("GET", `/issues?state=open&labels=${LABEL}&per_page=20`);
  const mine = open.find((i) => !i.pull_request && i.title === TITLE);
  const stale = ageMin > (mine ? cfg.staleAfterMin - CLOSE_MARGIN_MIN : cfg.staleAfterMin);
  if (!stale) {
    if (!mine) return "none";
    // Close first: if the comment then fails, the next check finds no open
    // issue instead of commenting again every 15 minutes.
    await gh.json("PATCH", `/issues/${mine.number}`, { state: "closed", state_reason: "completed" });
    await gh.json("POST", `/issues/${mine.number}/comments`, {
      body: `Fresh again: live layers updated ${liveAt}.`,
    });
    return "closed";
  }
  const body = issueBody(cfg, liveAt, ageMin, dispatch, now);
  if (mine) {
    await gh.json("PATCH", `/issues/${mine.number}`, { body });
    return "updated";
  }
  // The label may not exist yet (422 = it does).
  const label = await gh.call("POST", "/labels", {
    name: LABEL,
    color: "d93f0b",
    description: "Opened by the Cloudflare data watchdog",
  });
  if (label.status !== 201 && label.status !== 422) throw new Error(`label: HTTP ${label.status}`);
  await gh.json("POST", "/issues", { title: TITLE, body, labels: [LABEL] });
  return "opened";
}

export async function runWatchdog(env: Env, fetchFn: Fetch = fetch, now: number = Date.now()): Promise<Report> {
  const cfg = config(env);
  const gh = github(fetchFn, cfg);
  const errors: string[] = [];
  const t = await readLiveAt(fetchFn, cfg.metaUrl, now);
  const ageMin = t === null ? null : Math.max(0, (now - t) / 60_000);
  const liveAt = t === null ? null : new Date(t).toISOString().replace(".000Z", "Z");

  // Unknown age (site unreachable or broken meta.json): a fresh run is the
  // likeliest fix, so dispatch; but no issue either way (could be a blip).
  let dispatch: Report["dispatch"] = "not needed";
  if (ageMin === null || ageMin > cfg.dispatchAfterMin) {
    try {
      dispatch = await maybeDispatch(gh, cfg, now);
    } catch (e) {
      dispatch = "failed";
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }

  let issue: Report["issue"] = "left as is";
  if (ageMin !== null && liveAt !== null) {
    try {
      issue = await syncIssue(gh, cfg, liveAt, ageMin, dispatch, now);
    } catch (e) {
      issue = "failed";
      errors.push(e instanceof Error ? e.message : String(e));
    }
  } else {
    errors.push(`could not read live_at from ${cfg.metaUrl}`);
  }
  return {
    liveAt,
    ageMinutes: ageMin === null ? null : Math.round(ageMin),
    dispatch,
    issue,
    errors,
  };
}
