#!/usr/bin/env node
import { parseArgs } from "node:util";
import { spawnSync } from "node:child_process";
import { basename, resolve } from "node:path";
import { CATS, TEMPLATES, type S } from "./schema/catalog.js";
import { SUPPORTED, apply, plan, validate } from "./core/engine.js";
import { PMS, type Pm } from "./core/types.js";

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
const camel = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const catIds = new Set(CATS.map((c) => c.id));

// Declare every flag so `--db postgres` is read as a value, not a stray word.
const OPTIONS: Record<string, { type: "string" | "boolean" }> = {
  template: { type: "string" },
  pm: { type: "string" },
  "dry-run": { type: "boolean" },
  "no-install": { type: "boolean" },
  "no-git": { type: "boolean" },
  yes: { type: "boolean" },
  help: { type: "boolean" },
  ...Object.fromEntries(CATS.map((c) => [kebab(c.id), { type: "string" as const }])),
};

const HELP = `stackbrew — AI-first project scaffolder

Usage
  stackbrew create <name> [--template <t>] [--<option> <value>] [--dry-run] [--json]
  stackbrew create-json --json '{"name":"app","template":"nextjs-saas","overrides":{...}}'
  stackbrew list [--json]         templates + options (+ what is implemented)
  stackbrew validate [flags]      check a stack without writing files
  stackbrew mcp                   start the MCP server (stdio) for AI agents

Common flags
  --template <name>   start from a template (see 'list')
  --pm <pnpm|npm|bun>   package manager (default: the one you ran this with)
  --dry-run           print the plan, write nothing
  --no-install        skip dependency install
  --no-git            skip git init
  --json              machine-readable output
  --yes               skip the interactive prompts and use defaults

Run with no flags in a terminal to get the step-by-step wizard.

Options (override template values): ${[...catIds].map(kebab).map((x) => "--" + x).join(" ")}
`;

function out(json: boolean, data: unknown, text: string) {
  console.log(json ? JSON.stringify(data, null, 2) : text);
}

function fmtIssues(issues: { level: string; message: string; fix?: string }[]) {
  return issues.map((i) => (i.level === "err" ? "  ✕ " : "  ! ") + i.message + (i.fix ? "\n      fix: " + i.fix : "")).join("\n");
}

function overridesFrom(values: Record<string, unknown>): S {
  const o: S = {};
  for (const [k, v] of Object.entries(values)) {
    const id = camel(k);
    if (catIds.has(id) && typeof v === "string") o[id] = CATS.find((c) => c.id === id)!.multi ? v.split(",").map((x) => x.trim()).filter(Boolean) : v;
  }
  return o;
}

async function create(name: string, template: string | undefined, overrides: S, opts: { pm: Pm; dry: boolean; json: boolean; install: boolean; git: boolean }) {
  const v = validate(template, overrides);
  if (!v.ok) {
    out(opts.json, { ok: false, issues: v.issues }, "Cannot create this stack:\n" + fmtIssues(v.issues));
    process.exit(1);
  }
  const dir = resolve(process.cwd(), name);
  name = basename(dir);
  const p = plan(name, v.config, opts.pm);
  if (opts.dry) {
    out(
      opts.json,
      { ok: true, dryRun: true, warnings: v.issues, recipes: p.recipes, files: Object.keys(p.files).concat(["package.json", "stackbrew.json", ".env", ".env.example"]), deps: p.deps, devDeps: p.devDeps, env: p.env.map((e) => e.key), nextSteps: p.nextSteps },
      [
        "Plan for '" + name + "' (nothing written)",
        "",
        "Recipes: " + p.recipes.map((r) => r.id).join(", "),
        "Files:\n" + Object.keys(p.files).sort().map((f) => "  + " + f).join("\n"),
        "Env: " + (p.env.map((e) => e.key).join(", ") || "none"),
        v.issues.length ? "\nWarnings:\n" + fmtIssues(v.issues) : "",
      ].join("\n"),
    );
    return;
  }
  const written = apply(p, dir);
  // No `cd` step when the project was created in the current directory.
  const nextSteps = dir === process.cwd() ? p.nextSteps.slice(1) : p.nextSteps;
  if (opts.git) spawnSync("git", ["init", "-q"], { cwd: dir });
  let installed = false;
  if (opts.install) {
    const r = spawnSync(opts.pm, ["install"], { cwd: dir, stdio: opts.json ? "ignore" : "inherit" });
    installed = r.status === 0;
    // Generated files are not pre-formatted; make the project pass its own lint out of the box.
    if (installed && v.config.lint === "biome") {
      spawnSync(opts.pm, ["run", "format"], { cwd: dir, stdio: "ignore" });
    }
  }
  out(
    opts.json,
    { ok: true, dir, files: written, installed, warnings: v.issues, nextSteps },
    "\n✔ Created " + name + " (" + written.length + " files" + (installed ? ", deps installed" : "") + ")\n\nNext steps:\n" + nextSteps.map((s) => "  " + s).join("\n") + (v.issues.length ? "\n\nNotes:\n" + fmtIssues(v.issues) : ""),
  );
}

async function main() {
  const argv = process.argv.slice(2);
  const COMMANDS = ["create", "create-json", "list", "validate", "mcp", "help"];
  // `npx create-stackbrew my-app` passes the name first, so a non-command word means "create <name>".
  const cmd = argv[0] && COMMANDS.includes(argv[0]) ? argv[0] : "create";
  const rest = cmd === argv[0] ? argv.slice(1) : argv;
  const parsed = parseArgs({ args: rest, allowPositionals: true, options: { ...OPTIONS, json: { type: cmd === "create-json" ? "string" : "boolean" } } });
  const values = parsed.values as Record<string, string | boolean | undefined>;
  const positionals = parsed.positionals;
    const wantsJson = values.json === true;
  const detected = (process.env.npm_config_user_agent ?? "").split("/")[0];
  const pmRaw = typeof values.pm === "string" ? values.pm : (PMS as string[]).includes(detected) ? detected : "pnpm";
  if (!(PMS as string[]).includes(pmRaw)) {
    console.error("Unsupported package manager '" + pmRaw + "'. Supported: " + PMS.join(", "));
    process.exit(1);
  }
  const pm = pmRaw as Pm;

  if (cmd === "help" || values.help) return console.log(HELP);

  if (cmd === "mcp") {
    const { startMcp } = await import("./mcp.js");
    return startMcp();
  }

  if (cmd === "list") {
    const data = {
      templates: TEMPLATES.map((t) => ({ name: t.name, description: t.desc, available: validate(t.name).ok })),
      options: CATS.map((c) => ({ id: c.id, flag: "--" + kebab(c.id), multi: !!c.multi, default: c.def, choices: c.opts.map((o) => o[0]), implemented: SUPPORTED[c.id] ?? [] })),
    };
    return out(
      wantsJson,
      data,
      "Templates:\n" + data.templates.map((t) => "  " + (t.available ? "✔" : "·") + " " + t.name + " — " + t.description).join("\n") +
        "\n\n(✔ = fully implemented today)\n\nOptions (implemented now / total):\n" +
        data.options.map((o) => "  " + o.flag.padEnd(20) + o.implemented.join(", ") + "  (" + o.choices.length + " in catalog)").join("\n"),
    );
  }

  if (cmd === "validate") {
    const v = validate(typeof values.template === "string" ? values.template : undefined, overridesFrom(values));
    return out(wantsJson, v, (v.ok ? "✔ valid" : "✕ invalid") + (v.issues.length ? "\n" + fmtIssues(v.issues) : ""));
  }

  if (cmd === "create-json") {
    const raw = typeof values.json === "string" ? values.json : "";
    let cfg: { name?: string; template?: string; overrides?: S; pm?: Pm; dryRun?: boolean };
    try {
      cfg = JSON.parse(raw);
    } catch {
      console.log(JSON.stringify({ ok: false, issues: [{ level: "err", message: "--json must be valid JSON" }] }));
      process.exit(1);
    }
    if (!cfg.name) {
      console.log(JSON.stringify({ ok: false, issues: [{ level: "err", message: "'name' is required" }] }));
      process.exit(1);
    }
    return create(cfg.name, cfg.template, cfg.overrides ?? {}, { pm: cfg.pm && (PMS as string[]).includes(cfg.pm) ? cfg.pm : "pnpm", dry: !!cfg.dryRun, json: true, install: values["no-install"] !== true, git: values["no-git"] !== true });
  }

  if (cmd === "create") {
    let name = positionals[0];
    let template = typeof values.template === "string" ? values.template : undefined;
    let overrides = overridesFrom(values);
    let install = values["no-install"] !== true;
    let git = values["no-git"] !== true;
    let finalPm = pm;
    // Interactive wizard: a real terminal, no --yes/--json/--dry-run, and not driven by an agent.
    const interactive = process.stdin.isTTY && process.stdout.isTTY && !wantsJson && values.yes !== true && values["dry-run"] !== true;
    if (interactive) {
      const { runWizard } = await import("./wizard.js");
      const r = await runWizard({ name, template, overrides, pm, install, git });
      ({ name, template, overrides, install, git } = r);
      finalPm = r.pm;
    }
    if (!name) {
      console.error("Missing project name.\n\n" + HELP);
      process.exit(1);
    }
    return create(name, template, overrides, {
      pm: finalPm,
      dry: values["dry-run"] === true,
      json: wantsJson,
      install,
      git,
    });
  }

  console.error("Unknown command '" + cmd + "'.\n\n" + HELP);
  process.exit(1);
}

main().catch((e) => {
  console.error("Error: " + (e instanceof Error ? e.message : String(e)));
  process.exit(1);
});
