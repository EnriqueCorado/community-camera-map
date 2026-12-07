// node --test (Node 23.6+ runs .ts directly). Every network call goes to a
// fake: the live site's meta.json and a tiny in-memory GitHub.
import assert from "node:assert/strict";
import { test } from "node:test";
import { config, LABEL, readLiveAt, runWatchdog, TITLE, type Env } from "../src/watchdog.ts";

const NOW = Date.parse("2026-12-04T18:00:00Z");
const MIN = 60_000;
const META_URL = "https://enriquecorado.github.io/community-camera-map/data/meta.json";
const ENV: Env = {
  GITHUB_TOKEN: "test-token",
  REPO: "EnriqueCorado/community-camera-map",
  WORKFLOW: "pages.yml",
  REF: "main",
  META_URL,
  DISPATCH_AFTER_MINUTES: "75",
  STALE_AFTER_MINUTES: "180",
  COOLDOWN_MINUTES: "55",
};

interface Call {
  method: string;
  url: string;
  body: unknown;
  auth: string | null;
}

interface Fake {
  meta?: unknown; // the JSON meta.json serves (string: served as-is)
  metaStatus?: number;
  metaThrows?: boolean;
  runs?: { status: string; event: string; created_at: string }[];
  issues?: { number: number; title: string; pull_request?: unknown }[];
  dispatchStatus?: number;
  labelStatus?: number;
}

function fakeFetch(f: Fake) {
  const calls: Call[] = [];
  const fetchFn = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const method = init.method ?? "GET";
    const headers = new Headers(init.headers);
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body, auth: headers.get("Authorization") });
    if (url.startsWith(META_URL)) {
      if (f.metaThrows) throw new TypeError("network down");
      const text = typeof f.meta === "string" ? f.meta : JSON.stringify(f.meta ?? {});
      return new Response(text, { status: f.metaStatus ?? 200 });
    }
    const path = url.replace("https://api.github.com/repos/EnriqueCorado/community-camera-map", "");
    const json = (data: unknown, status = 200) => Response.json(data, { status });
    if (method === "GET" && path.startsWith("/actions/workflows/pages.yml/runs")) {
      return json({ workflow_runs: f.runs ?? [] });
    }
    if (method === "POST" && path === "/actions/workflows/pages.yml/dispatches") {
      return new Response(null, { status: f.dispatchStatus ?? 204 });
    }
    if (method === "GET" && path.startsWith("/issues?")) return json(f.issues ?? []);
    if (method === "POST" && path === "/labels") return json({}, f.labelStatus ?? 201);
    if (method === "POST" && path === "/issues") return json({ number: 99 }, 201);
    if (method === "PATCH" && path.startsWith("/issues/")) return json({});
    if (method === "POST" && /^\/issues\/\d+\/comments$/.test(path)) return json({}, 201);
    return json({ message: "unexpected" }, 404);
  };
  return { fetchFn, calls };
}

const liveAt = (minAgo: number) => ({ live_at: new Date(NOW - minAgo * MIN).toISOString() });
const githubCalls = (calls: Call[]) => calls.filter((c) => c.url.startsWith("https://api.github.com"));
const find = (calls: Call[], method: string, suffix: string) =>
  calls.filter((c) => c.method === method && c.url.split("?")[0]!.endsWith(suffix));

test("fresh data: no dispatch, no issue", async () => {
  const { fetchFn, calls } = fakeFetch({ meta: liveAt(30) });
  const r = await runWatchdog(ENV, fetchFn, NOW);
  assert.equal(r.ageMinutes, 30);
  assert.equal(r.dispatch, "not needed");
  assert.equal(r.issue, "none");
  assert.deepEqual(r.errors, []);
  // Only the issue lookup touched GitHub.
  assert.deepEqual(
    githubCalls(calls).map((c) => c.method),
    ["GET"],
  );
  // The meta.json request skips the CDN cache and carries no token.
  const meta = calls[0]!;
  assert.match(meta.url, /meta\.json\?t=\d+$/);
  assert.equal(meta.auth, null);
});

test("getting old: dispatches the workflow with tiers=auto", async () => {
  const { fetchFn, calls } = fakeFetch({
    meta: liveAt(90),
    runs: [{ status: "completed", event: "schedule", created_at: new Date(NOW - 100 * MIN).toISOString() }],
  });
  const r = await runWatchdog(ENV, fetchFn, NOW);
  assert.equal(r.dispatch, "started");
  assert.equal(r.issue, "none"); // 90 minutes is not stale yet
  const [d] = find(calls, "POST", "/actions/workflows/pages.yml/dispatches");
  assert.deepEqual(d!.body, { ref: "main", inputs: { tiers: "auto" } });
  assert.equal(d!.auth, "Bearer test-token");
});

test("no dispatch while a run is queued or running, or right after a manual one", async () => {
  for (const status of ["queued", "in_progress", "waiting", "pending", "requested"]) {
    const { fetchFn, calls } = fakeFetch({
      meta: liveAt(90),
      runs: [{ status, event: "schedule", created_at: new Date(NOW - 5 * MIN).toISOString() }],
    });
    const r = await runWatchdog(ENV, fetchFn, NOW);
    assert.equal(r.dispatch, "run active", status);
    assert.equal(find(calls, "POST", "/dispatches").length, 0);
  }
  const recent = fakeFetch({
    meta: liveAt(90),
    runs: [{ status: "completed", event: "workflow_dispatch", created_at: new Date(NOW - 20 * MIN).toISOString() }],
  });
  assert.equal((await runWatchdog(ENV, recent.fetchFn, NOW)).dispatch, "cooling down");
  // An older manual run doesn't hold it back.
  const older = fakeFetch({
    meta: liveAt(90),
    runs: [{ status: "completed", event: "workflow_dispatch", created_at: new Date(NOW - 60 * MIN).toISOString() }],
  });
  assert.equal((await runWatchdog(ENV, older.fetchFn, NOW)).dispatch, "started");
});

test("stale: opens one labeled issue (creating the label), then updates it", async () => {
  const first = fakeFetch({ meta: liveAt(240), labelStatus: 201 });
  const r = await runWatchdog(ENV, first.fetchFn, NOW);
  assert.equal(r.dispatch, "started");
  assert.equal(r.issue, "opened");
  const [label] = find(first.calls, "POST", "/labels");
  assert.equal((label!.body as { name: string }).name, LABEL);
  const [created] = find(first.calls, "POST", "/issues");
  const issue = created!.body as { title: string; body: string; labels: string[] };
  assert.equal(issue.title, TITLE);
  assert.deepEqual(issue.labels, [LABEL]);
  assert.match(issue.body, /2026-12-04T14:00:00Z \(4\.0 hours ago\)/);
  assert.ok(!issue.body.includes("test-token"));

  // Label already there (422) is fine too.
  const again = fakeFetch({ meta: liveAt(240), labelStatus: 422 });
  assert.equal((await runWatchdog(ENV, again.fetchFn, NOW)).issue, "opened");

  // Next check: the open issue is updated in place, not duplicated.
  const next = fakeFetch({
    meta: liveAt(255),
    issues: [
      { number: 5, title: "Live data is out of date (watchdog)", pull_request: {} }, // a PR: ignored
      { number: 6, title: "Something else" },
      { number: 7, title: TITLE },
    ],
  });
  const r2 = await runWatchdog(ENV, next.fetchFn, NOW);
  assert.equal(r2.issue, "updated");
  const [patch] = find(next.calls, "PATCH", "/issues/7");
  assert.match((patch!.body as { body: string }).body, /4\.3 hours ago/);
  assert.equal(find(next.calls, "POST", "/issues").length, 0);
  // The lookup only lists the watchdog's label.
  const [list] = find(next.calls, "GET", "/issues");
  assert.match(list!.url, new RegExp(`labels=${LABEL}`));
});

test("fresh again: comments and closes the issue", async () => {
  const { fetchFn, calls } = fakeFetch({ meta: liveAt(10), issues: [{ number: 7, title: TITLE }] });
  const r = await runWatchdog(ENV, fetchFn, NOW);
  assert.equal(r.issue, "closed");
  assert.equal(find(calls, "POST", "/issues/7/comments").length, 1);
  const [close] = find(calls, "PATCH", "/issues/7");
  assert.deepEqual(close!.body, { state: "closed", state_reason: "completed" });
});

test("closes before commenting, so a failed comment isn't repeated every check", async () => {
  const { fetchFn, calls } = fakeFetch({ meta: liveAt(10), issues: [{ number: 7, title: TITLE }] });
  await runWatchdog(ENV, fetchFn, NOW);
  const order = githubCalls(calls).map((c) => `${c.method} ${c.url.split("?")[0]!.split("/").slice(-2).join("/")}`);
  assert.ok(order.indexOf("PATCH issues/7") < order.indexOf("POST 7/comments"), order.join(", "));
});

test("an open issue stays open until the data is 10 minutes under the stale age", async () => {
  const issues = [{ number: 7, title: TITLE }];
  const hovering = fakeFetch({ meta: liveAt(175), issues });
  assert.equal((await runWatchdog(ENV, hovering.fetchFn, NOW)).issue, "updated");
  const fresh = fakeFetch({ meta: liveAt(165), issues });
  assert.equal((await runWatchdog(ENV, fresh.fetchFn, NOW)).issue, "closed");
  // Without an open issue, 175 minutes is not stale yet.
  const none = fakeFetch({ meta: liveAt(175) });
  assert.equal((await runWatchdog(ENV, none.fetchFn, NOW)).issue, "none");
});

test("unreadable meta.json: dispatches, leaves any issue alone, reports an error", async () => {
  for (const f of [
    { metaThrows: true },
    { metaStatus: 404, meta: "Not Found" },
    { meta: "not json" },
    { meta: { live_at: 12 } },
    { meta: { live_at: "yesterday" } },
    { meta: { live_at: "2099-01-01T00:00:00Z" } }, // the future: junk
  ] as Fake[]) {
    const { fetchFn, calls } = fakeFetch({ ...f, issues: [{ number: 7, title: TITLE }] });
    const r = await runWatchdog(ENV, fetchFn, NOW);
    assert.equal(r.liveAt, null, JSON.stringify(f));
    assert.equal(r.dispatch, "started");
    assert.equal(r.issue, "left as is");
    assert.equal(r.errors.length, 1);
    assert.equal(find(calls, "PATCH", "/issues/7").length, 0);
  }
});

test("a naive live_at (older bakes) is UTC", async () => {
  const { fetchFn } = fakeFetch({ meta: { live_at: "2026-12-04T17:00:00" } });
  assert.equal(await readLiveAt(fetchFn, META_URL, NOW), NOW - 60 * MIN);
  const offset = fakeFetch({ meta: { live_at: "2026-12-04T10:00:00-08:00" } });
  assert.equal(await readLiveAt(offset.fetchFn, META_URL, NOW), NOW);
});

test("GitHub errors are reported without the token, and one failure doesn't stop the other step", async () => {
  const { fetchFn, calls } = fakeFetch({ meta: liveAt(240), dispatchStatus: 403 });
  const r = await runWatchdog(ENV, fetchFn, NOW);
  assert.equal(r.dispatch, "failed");
  assert.equal(r.issue, "opened"); // the issue still says what's going on
  assert.match(r.errors.join(), /dispatch: HTTP 403/);
  assert.ok(!r.errors.join().includes("test-token"));
  assert.match((find(calls, "POST", "/issues")[0]!.body as { body: string }).body, /workflow run: failed/);
});

test("config is checked before anything runs", () => {
  assert.throws(() => config({ ...ENV, GITHUB_TOKEN: "" }), /GITHUB_TOKEN/);
  assert.throws(() => config({ ...ENV, REPO: "a/b/../c" }), /REPO/);
  assert.throws(() => config({ ...ENV, WORKFLOW: "../x.yml" }), /WORKFLOW/);
  assert.throws(() => config({ ...ENV, REF: "main..x" }), /REF/);
  assert.throws(() => config({ ...ENV, META_URL: "http://example.com/meta.json" }), /META_URL/);
  assert.throws(() => config({ ...ENV, DISPATCH_AFTER_MINUTES: "200" }), /under/);
  assert.throws(() => config({ ...ENV, STALE_AFTER_MINUTES: "-1" }), /minutes/);
  const c = config({ ...ENV, DISPATCH_AFTER_MINUTES: undefined, COOLDOWN_MINUTES: "" });
  assert.equal(c.dispatchAfterMin, 75);
  assert.equal(c.cooldownMin, 55);
});

test("the Worker entry throws on a failed check (so the cron log shows it)", async () => {
  const worker = (await import("../src/index.ts")).default;
  const saved = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new TypeError("offline");
  }) as typeof fetch;
  const log = console.log;
  console.log = () => {};
  try {
    await assert.rejects(worker.scheduled(undefined, ENV), /could not read live_at|HTTP|offline/);
  } finally {
    globalThis.fetch = saved;
    console.log = log;
  }
});
