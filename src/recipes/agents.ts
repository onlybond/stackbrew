import type { Ctx } from "../core/types.js";
import { CATS } from "../schema/catalog.js";

const label = (cat: string, v: string) => CATS.find((c) => c.id === cat)?.opts.find((o) => o[0] === v)?.[1] ?? v;

/** AGENTS.md written into every project so later AI sessions follow the same conventions. */
export function agentsMd(c: Ctx): string {
  const run = (s: string) => (c.pm === "npm" ? "npm run " + s : c.pm + " run " + s);
  const stack: string[] = ["Next.js (App Router, `src/app`)", "TypeScript (strict)"];
  if (c.s.styling === "tailwind") stack.push("Tailwind CSS v4");
  if (c.s.ui === "shadcn") stack.push("shadcn/ui (add components with `npx shadcn@latest add <name>`)");
  if (c.s.orm === "drizzle") stack.push(label("db", c.s.db) + " via Drizzle ORM (`src/db`)");
  if (c.s.auth === "better-auth") stack.push("Better Auth (`src/lib/auth.ts`, route at `/api/auth/*`)");
  if (c.s.data.includes("tanstack-query")) stack.push("TanStack Query");
  if (c.has("env-validation")) stack.push("Typed env via `src/env.ts` (t3-env + zod)");
  if (c.s.lint === "biome") stack.push("Biome for lint/format");
  if (c.s.testing.includes("vitest")) stack.push("Vitest");

  const cmds = [
    ["dev", "start dev server"],
    ["build", "production build"],
    ["typecheck", "TypeScript check"],
    ...(c.s.lint === "biome" ? [["lint", "lint + format check"]] : []),
    ...(c.s.testing.includes("vitest") ? [["test", "run tests"]] : []),
    ...(c.s.orm === "drizzle"
      ? [["db:push", "sync schema to the database (dev)"], ["db:generate", "generate SQL migration"], ["db:migrate", "apply migrations"]]
      : []),
    ...(c.s.dbhost === "docker" && c.s.db === "postgres" ? [["db:up", "start local Postgres"]] : []),
  ];

  const rules = [
    "Use the `@/` alias for imports from `src/`.",
    "Prefer Server Components; add `\"use client\"` only where state or browser APIs are needed.",
    ...(c.s.orm === "drizzle" ? ["Change the database only through `src/db/schema.ts`, then run `db:generate`/`db:push`. Never edit generated SQL by hand."] : []),
    ...(c.has("env-validation") ? ["Read environment variables through `env` from `@/env`, not `process.env`. Add new vars to `src/env.ts` and `.env.example`."] : []),
    ...(c.s.auth === "better-auth" ? ["Check sessions on the server with `auth.api.getSession({ headers: await headers() })`. Do not trust client-only checks."] : []),
    "Run `" + run("typecheck") + "`" + (c.s.lint === "biome" ? " and `" + run("lint") + "`" : "") + " before finishing a task.",
  ];

  return [
    "# " + c.name,
    "",
    "Scaffolded with stackbrew. Stack and conventions below; the exact config is in `stackbrew.json`.",
    "",
    "## Stack",
    ...stack.map((s) => "- " + s),
    "",
    "## Commands",
    ...cmds.map(([k, d]) => "- `" + run(k) + "` — " + d),
    "",
    "## Conventions",
    ...rules.map((r) => "- " + r),
  ].join("\n");
}
