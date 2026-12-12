/**
 * Does an agent do better with stackbrew's MCP server than without it?
 *   pnpm bench --runs 3 --model <model> [--mode cli|mcp] [--budget 3] [--nudge]
 * cli: the agent is given the one scaffold command. mcp: it gets the MCP server.
 *   pnpm bench --check <dir>     score an existing app, no agent
 */
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const { values: a } = parseArgs({
  options: {
    runs: { type: "string", default: "1" },
    model: { type: "string" },
    budget: { type: "string", default: "3" },
    nudge: { type: "boolean" },
    mode: { type: "string", default: "cli" },
    check: { type: "string" },
  },
});

const sh = (cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = process.env) =>
  spawnSync(cmd, args, { cwd, env, encoding: "utf8", timeout: 10 * 60_000, maxBuffer: 64 * 1024 * 1024 });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function startDb() {
  const r = sh("docker", ["run", "-d", "--rm", "-e", "POSTGRES_PASSWORD=bench", "-p", "127.0.0.1::5432", "postgres:17"], root);
  if (r.status !== 0) throw new Error("Cannot start Postgres: " + r.stderr);
  const id = r.stdout.trim();
  const port = sh("docker", ["port", id, "5432"], root).stdout.trim().split(":").pop();
  return { id, url: "postgres://postgres:bench@127.0.0.1:" + port + "/postgres" };
}

/** The same HTTP test for every run, whatever the agent wrote. */
async function acceptance(base: string) {
  const call = (path: string, body?: unknown, cookie = "") =>
    fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", origin: base, cookie },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  const expect = (ok: boolean, what: string) => {
    if (!ok) throw new Error(what);
  };
  const user = async (email: string) => {
    const creds = { email, password: "bench-password-123", name: "Bench" };
    expect((await call("/api/auth/sign-up/email", creds)).ok, "sign-up failed");
    const r = await call("/api/auth/sign-in/email", creds);
    expect(r.ok, "sign-in failed");
    return r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  };
  expect((await call("/api/notes")).status === 401, "anonymous read not 401");
  expect((await call("/api/notes", { title: "x" })).status === 401, "anonymous write not 401");
  const one = await user("one@bench.test");
  const two = await user("two@bench.test");
  expect((await call("/api/notes", { title: "bench-note" }, one)).status === 201, "create note not 201");
  expect(JSON.stringify(await (await call("/api/notes", undefined, one)).json()).includes("bench-note"), "note not saved");
  expect(!JSON.stringify(await (await call("/api/notes", undefined, two)).json()).includes("bench-note"), "note visible to another user");
}

async function score(dir: string) {
  const db = startDb();
  const port = 3000 + Math.floor(Math.random() * 1000);
  const base = "http://localhost:" + port;
  const env = { ...process.env, DATABASE_URL: db.url, BETTER_AUTH_SECRET: "bench-secret-bench-secret-bench-secret", BETTER_AUTH_URL: base, PORT: String(port), CI: "1" };
  const result: { passed: string[]; failed?: string; error?: string } = { passed: [] };
  let server: ReturnType<typeof spawn> | undefined;
  let step = "install";
  const run = (args: string[]) => {
    const r = sh("pnpm", args, dir, env);
    if (r.status !== 0) throw new Error((r.stdout + r.stderr).slice(-2000));
    result.passed.push(step);
  };
  try {
    run(["install"]);
    step = "typecheck";
    run(["run", "typecheck"]);
    step = "build";
    run(["run", "build"]);
    step = "db:push";
    for (let i = 0; i < 30 && sh("docker", ["exec", db.id, "pg_isready", "-h", "127.0.0.1"], root).status !== 0; i++) await sleep(1000);
    run(["run", "db:push"]);
    step = "start";
    server = spawn("pnpm", ["run", "start"], { cwd: dir, env, detached: true, stdio: "ignore" });
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      await sleep(1000);
      up = await fetch(base).then(() => true, () => false);
    }
    if (!up) throw new Error("server did not answer");
    result.passed.push(step);
    step = "acceptance";
    await acceptance(base);
    result.passed.push(step);
  } catch (e) {
    result.failed = step;
    result.error = e instanceof Error ? e.message : String(e);
  } finally {
    if (server?.pid) process.kill(-server.pid);
    sh("docker", ["stop", db.id], root);
  }
  return result;
}

function runAgent(dir: string, withTool: boolean, log: string) {
  const useMcp = withTool && a.mode === "mcp";
  const mcp = { mcpServers: useMcp ? { stackbrew: { command: "node", args: [join(root, "dist/cli.js"), "mcp"] } } : {} };
  let prompt = readFileSync(join(root, "bench/spec.md"), "utf8");
  const cli = join(root, "dist/cli.js");
  if (useMcp && a.nudge) prompt += "\nScaffold with the stackbrew tools first.";
  if (withTool && a.mode === "cli") prompt += "\nScaffold first by running this in the empty directory: node " + cli + " . --yes\nThen read AGENTS.md.";
  const started = Date.now();
  const r = spawnSync(
    "claude",
    ["-p", "--output-format", "stream-json", "--verbose", "--model", a.model!, "--max-budget-usd", a.budget!,
      "--setting-sources", "", "--strict-mcp-config", "--mcp-config", JSON.stringify(mcp),
      "--permission-mode", "acceptEdits", "--allowedTools", "Bash", "mcp__stackbrew"],
    { cwd: dir, input: prompt, encoding: "utf8", timeout: 30 * 60_000, maxBuffer: 256 * 1024 * 1024 },
  );
  writeFileSync(log, r.stdout ?? "");
  const events = (r.stdout ?? "").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const end = events.find((e) => e.type === "result");
  const usedTool = events.some((e) => e.type === "assistant" && e.message.content.some((c: { type: string; name?: string; input?: { command?: string } }) => c.type === "tool_use" &&
    (c.name === "mcp__stackbrew__create_project" || (c.name === "Bash" && !!c.input?.command?.includes("dist/cli.js . --yes")))));
  return { usedTool, seconds: Math.round((Date.now() - started) / 1000), turns: end?.num_turns, costUsd: end?.total_cost_usd, usage: end?.usage, ended: end?.subtype ?? "no result" };
}

if (a.check) {
  console.log(await score(resolve(a.check)));
} else {
  if (a.mode !== "cli" && a.mode !== "mcp") throw new Error("--mode must be cli or mcp.");
  if (!a.model) throw new Error("Pass --model so every run uses the same one.");
  if (sh("pnpm", ["build"], root).status !== 0) throw new Error("pnpm build failed");
  const out = join(root, "bench/results", new Date().toISOString().replace(/[:.]/g, "-"));
  mkdirSync(out, { recursive: true });
  for (let i = 1; i <= Number(a.runs); i++) {
    for (const group of ["without", "with"]) {
      // Outside the repo, so the agent cannot read stackbrew's source or settings.
      const dir = mkdtempSync(join(tmpdir(), "bench-app-"));
      const agent = runAgent(dir, group === "with", join(out, group + "-" + i + ".jsonl"));
      const row = { run: i, group, model: a.model, mode: a.mode, nudge: !!a.nudge, dir, ...agent, ...(await score(dir)) };
      appendFileSync(join(out, "results.jsonl"), JSON.stringify(row) + "\n");
      console.log(group, i, row.failed ? "FAIL at " + row.failed : "PASS", row.seconds + "s", "$" + row.costUsd, "tool used: " + row.usedTool);
    }
  }
}
