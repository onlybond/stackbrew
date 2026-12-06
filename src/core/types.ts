import type { S } from "../schema/catalog.js";

export type EnvVar = { key: string; value: string; note?: string };
export type Provider = { import: string; open: string; close: string };

/** Everything a recipe may read while generating files. */
export type Ctx = { name: string; pm: Pm; s: S; providers: Provider[]; has: (id: string) => boolean };

export type Pm = "pnpm" | "npm" | "bun";
export const PMS: Pm[] = ["pnpm", "npm", "bun"];

/**
 * A recipe is one verified building block. It declares what it adds
 * (deps, env, files) so agents can inspect a plan before anything is written.
 */
export type Recipe = {
  id: string;
  /** Docs version this recipe was verified against. */
  docs: string;
  applies: (s: S) => boolean;
  deps?: Record<string, string>;
  devDeps?: Record<string, string>;
  scripts?: Record<string, string>;
  env?: EnvVar[] | ((c: Ctx) => EnvVar[]);
  providers?: Provider[];
  files?: (c: Ctx) => Record<string, string>;
};

export type Plan = {
  pm: Pm;
  name: string;
  config: S;
  recipes: { id: string; docs: string }[];
  files: Record<string, string>;
  deps: Record<string, string>;
  devDeps: Record<string, string>;
  scripts: Record<string, string>;
  env: EnvVar[];
  nextSteps: string[];
};

export type Issue = { level: "err" | "warn"; message: string; fix?: string };
export type Validation = { ok: boolean; config: S; issues: Issue[] };
