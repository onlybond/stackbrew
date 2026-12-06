/**
 * Scaffolds stack combinations into .matrix/, installs them and runs each
 * project's own checks. This is the proof that recipes really work together.
 * Run: pnpm matrix            (all combos)
 *      pnpm matrix defaults   (only combos whose name matches)
 */
import { spawnSync } from "node:child_process";
import { existsSync, rmSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const out = join(root, ".matrix");
const cli = join(root, "src/cli.ts");

type Combo = { name: string; args: string[]; pm?: string };
const COMBOS: Combo[] = [
  { name: "defaults", args: [] },
  { name: "no-db-no-auth", args: ["--auth", "none", "--db", "none", "--orm", "none", "--dbhost", "none"] },
  { name: "neon-no-ui", args: ["--dbhost", "neon", "--ui", "none"] },
  { name: "docker-deploy", args: ["--deploy", "docker"] },
  { name: "landing-npm", args: ["--template", "blank", "--auth", "none", "--db", "none", "--orm", "none", "--dbhost", "none", "--data", "none"], pm: "npm" },
  { name: "bun-defaults", args: [], pm: "bun" },
  { name: "bun-docker-deploy", args: ["--deploy", "docker"], pm: "bun" },
];

const filter = process.argv[2];
const run = (cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = {}) =>
  spawnSync(cmd, args, { cwd, encoding: "utf8", env: { ...process.env, ...env } });

mkdirSync(out, { recursive: true });
const rows: string[][] = [];
let failed = 0;

for (const combo of COMBOS.filter((c) => !filter || c.name.includes(filter))) {
  const dir = join(out, combo.name);
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  const pm = combo.pm ?? "pnpm";
  const steps: [string, boolean][] = [];

  const create = run("npx", ["tsx", cli, "create", dir, "--pm", pm, "--no-git", ...combo.args], root);
  steps.push(["create+install", create.status === 0]);
  if (create.status === 0) {
    const scripts = JSON.parse(run("node", ["-p", "JSON.stringify(require('./package.json').scripts)"], dir).stdout || "{}");
    for (const s of ["lint", "typecheck", "test", "build"]) {
      if (!scripts[s]) continue;
      const r = run(pm, ["run", s], dir, { SKIP_ENV_VALIDATION: "1", CI: "1" });
      steps.push([s, r.status === 0]);
      if (r.status !== 0) {
        console.log("\n--- " + combo.name + " :: " + s + " failed ---\n" + (r.stdout + r.stderr).split("\n").slice(-25).join("\n"));
        break;
      }
    }
  } else {
    console.log("\n--- " + combo.name + " :: create failed ---\n" + (create.stdout + create.stderr).split("\n").slice(-20).join("\n"));
  }
  const ok = steps.every(([, p]) => p);
  if (!ok) failed++;
  rows.push([ok ? "PASS" : "FAIL", combo.name, steps.map(([n, p]) => (p ? "✔" : "✕") + n).join("  ")]);
  console.log(rows[rows.length - 1].join("  "));
}

console.log("\n" + rows.map((r) => r.join("  ")).join("\n"));
process.exit(failed ? 1 : 0);
