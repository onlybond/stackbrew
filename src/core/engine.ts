import { mkdirSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomBytes } from "node:crypto";
import { CATS, RULES, TEMPLATES, defaults, type S } from "../schema/catalog.js";
import type { Issue, Plan, Pm, Validation } from "./types.js";
import { RECIPES } from "../recipes/index.js";
import { VERSION } from "./version.js";

/** What the engine can really generate today. Everything else is catalog-only. */
export const SUPPORTED: Record<string, string[]> = {
  framework: ["next"],
  backend: ["none"],
  runtime: ["node"],
  api: ["none"],
  db: ["postgres", "none"],
  orm: ["drizzle", "none"],
  dbhost: ["docker", "neon", "none"],
  auth: ["better-auth", "none"],
  authFeatures: ["email-password"],
  payments: ["none"],
  email: ["none"],
  styling: ["tailwind"],
  ui: ["shadcn", "none"],
  data: ["tanstack-query"],
  validation: ["zod"],
  storage: ["none"],
  jobs: ["none"],
  ai: [],
  observability: [],
  i18n: ["none"],
  testing: ["vitest"],
  lint: ["biome"],
  monorepo: ["single"],
  deploy: ["vercel", "docker", "none"],
  iac: ["none"],
  ci: ["github-actions", "none"],
  extras: ["env-validation", "agents-md", "docker-compose"],
};

const toArray = (v: unknown): string[] => (Array.isArray(v) ? v : v == null || v === "" ? [] : [String(v)]);

/** defaults <- template <- overrides. Multi-value categories accept "none" = []. */
export function resolveConfig(template: string | undefined, overrides: S = {}): { config: S; issues: Issue[] } {
  const issues: Issue[] = [];
  let config = defaults();
  if (template && template !== "blank") {
    const t = TEMPLATES.find((x) => x.id === template || x.name === template);
    if (!t) {
      issues.push({ level: "err", message: `Unknown template '${template}'.`, fix: `Use one of: ${TEMPLATES.map((x) => x.name).join(", ")}` });
    } else config = { ...config, ...structuredClone(t.set) };
  }
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) continue;
    const cat = CATS.find((c) => c.id === k);
    if (!cat) {
      issues.push({ level: "err", message: `Unknown option '${k}'.`, fix: `Valid options: ${CATS.map((c) => c.id).join(", ")}` });
      continue;
    }
    config[k] = cat.multi ? toArray(v).filter((x) => x !== "none") : String(v);
  }
  return { config, issues };
}

export function validate(template: string | undefined, overrides: S = {}): Validation {
  const { config, issues } = resolveConfig(template, overrides);

  for (const c of CATS) {
    const valid = c.opts.map((o) => o[0]);
    for (const v of toArray(config[c.id])) {
      if (!valid.includes(v)) {
        issues.push({ level: "err", message: `'${v}' is not a valid ${c.label} option.`, fix: `Choose: ${valid.join(", ")}` });
      }
    }
  }

  for (const rule of RULES) {
    const r = rule(config);
    if (r) issues.push({ level: r[0], message: r[1] });
  }

  // Engine-level rules (things the recipes need to actually work).
  if (config.auth === "better-auth" && (config.db !== "postgres" || config.orm !== "drizzle")) {
    issues.push({ level: "err", message: "Better Auth recipe needs PostgreSQL + Drizzle.", fix: "Set --db postgres --orm drizzle, or --auth none." });
  }
  if (config.orm === "drizzle" && config.db === "none") {
    issues.push({ level: "err", message: "Drizzle needs a database.", fix: "Set --db postgres or --orm none." });
  }
  if (config.extras.includes("docker-compose") && config.dbhost !== "docker") {
    issues.push({ level: "warn", message: "docker-compose is only useful with --dbhost docker." });
  }

  // Catalog-only options.
  for (const c of CATS) {
    const ok = SUPPORTED[c.id] ?? [];
    for (const v of toArray(config[c.id])) {
      if (v !== "none" && !ok.includes(v) && c.opts.some((o) => o[0] === v)) {
        issues.push({
          level: "err",
          message: `${c.label}: '${v}' is in the catalog but not implemented yet.`,
          fix: ok.length ? `Supported now: ${ok.join(", ")}` : `Nothing supported yet for ${c.id}; remove it.`,
        });
      }
    }
  }
  return { ok: !issues.some((i) => i.level === "err"), config, issues };
}

export function plan(name: string, config: S, pm: Pm = "pnpm"): Plan {
  const active = RECIPES.filter((r) => r.applies(config));
  const providers = active.flatMap((r) => r.providers ?? []);
  const ctx = { name, pm, s: config, providers, has: (id: string) => active.some((r) => r.id === id) };

  const files: Record<string, string> = {};
  const deps: Record<string, string> = {};
  const devDeps: Record<string, string> = {};
  const scripts: Record<string, string> = {};
  const env: Plan["env"] = [];
  for (const r of active) {
    Object.assign(deps, r.deps);
    Object.assign(devDeps, r.devDeps);
    Object.assign(scripts, r.scripts);
    env.push(...(typeof r.env === "function" ? r.env(ctx) : (r.env ?? [])));
    for (const [path, content] of Object.entries(r.files?.(ctx) ?? {})) {
      if (path in files) throw new Error(`Recipe conflict: ${r.id} tries to overwrite ${path}`);
      files[path] = content;
    }
  }

  const run = (s: string) => (pm === "npm" ? `npm run ${s}` : `${pm} ${s}`);
  const nextSteps = [`cd ${name}`];
  if (config.dbhost === "docker" && config.db !== "none") nextSteps.push(run("db:up"));
  if (config.dbhost === "neon") nextSteps.push("Create a Neon project and paste its connection string into DATABASE_URL in .env");
  if (config.orm === "drizzle") nextSteps.push(run("db:push"));
  nextSteps.push(run("dev"));

  return {
    name,
    pm,
    config,
    recipes: active.map((r) => ({ id: r.id, docs: r.docs })),
    files,
    deps,
    devDeps,
    scripts,
    env,
    nextSteps,
  };
}

const sortKeys = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

/** Writes the plan to disk. Refuses to touch a non-empty directory. */
export function apply(p: Plan, dir: string): string[] {
  if (existsSync(dir) && readdirSync(dir).length > 0) {
    throw new Error(`Directory '${dir}' is not empty.`);
  }
  const written: string[] = [];
  const write = (rel: string, content: string) => {
    const abs = join(dir, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content.endsWith("\n") ? content : content + "\n");
    written.push(rel);
  };

  const pkg = {
    name: p.name.toLowerCase(),
    version: "0.1.0",
    private: true,
    type: "module",
    scripts: sortKeys(p.scripts),
    dependencies: sortKeys(p.deps),
    devDependencies: sortKeys(p.devDeps),
    // bun skips dependency install scripts unless trusted
    ...(p.pm === "bun" ? { trustedDependencies: ["esbuild", "sharp", "@tailwindcss/oxide", "unrs-resolver"] } : {}),
  };
  write("package.json", JSON.stringify(pkg, null, 2));

  for (const [path, content] of Object.entries(p.files)) write(path, content);

  if (p.env.length) {
    const lines = p.env.map((e) => `${e.note ? `# ${e.note}\n` : ""}${e.key}=${e.value}`);
    write(".env.example", lines.join("\n"));
    const live = p.env.map((e) => `${e.key}=${e.value === "<generate>" ? randomBytes(32).toString("hex") : e.value}`);
    write(".env", live.join("\n"));
  }

  write(
    "stackbrew.json",
    JSON.stringify({ stackbrew: VERSION, config: p.config, recipes: p.recipes }, null, 2),
  );
  return written;
}
