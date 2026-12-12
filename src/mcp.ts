import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { basename, resolve } from "node:path";
import { CATS, TEMPLATES } from "./schema/catalog.js";
import { SUPPORTED, apply, plan, validate } from "./core/engine.js";
import { VERSION } from "./core/version.js";

const text = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });

const stackInput = {
  template: z.string().optional().describe("Template name from list_options, e.g. 'nextjs-saas'. Omit for defaults."),
  overrides: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional()
    .describe("Option overrides keyed by option id, e.g. {\"db\":\"postgres\",\"dbhost\":\"neon\",\"extras\":[\"agents-md\"]}. Multi-value options take arrays."),
};

export async function startMcp() {
  const server = new McpServer({ name: "stackbrew", version: VERSION });

  server.registerTool(
    "list_options",
    { description: "List templates and every option with its choices and which choices are actually implemented today. Call this first." },
    async () =>
      text({
        templates: TEMPLATES.map((t) => ({ name: t.name, description: t.desc, available: validate(t.name).ok })),
        options: CATS.map((c) => ({ id: c.id, label: c.label, multi: !!c.multi, default: c.def, choices: c.opts.map((o) => o[0]), implemented: SUPPORTED[c.id] ?? [] })),
      }),
  );

  server.registerTool(
    "validate_stack",
    { description: "Check a stack config without writing anything. Returns errors with suggested fixes and the fully resolved config.", inputSchema: stackInput },
    async ({ template, overrides }) => text(validate(template, overrides ?? {})),
  );

  server.registerTool(
    "plan_project",
    { description: "Dry run: returns the recipes, file list, dependencies and env vars that create_project would produce. Writes nothing. Show this to the user before creating.", inputSchema: { name: z.string(), ...stackInput } },
    async ({ name, template, overrides }) => {
      const v = validate(template, overrides ?? {});
      if (!v.ok) return text({ ok: false, issues: v.issues });
      const p = plan(name, v.config);
      return text({ ok: true, warnings: v.issues, recipes: p.recipes, files: Object.keys(p.files).sort(), deps: p.deps, devDeps: p.devDeps, env: p.env.map((e) => e.key), nextSteps: p.nextSteps });
    },
  );

  server.registerTool(
    "create_project",
    { description: "Scaffold the project into a new directory under `cwd`, or in `cwd` itself when name is \".\". Fails if the directory is not empty. Does not install dependencies; run the package manager afterwards.", inputSchema: { name: z.string(), cwd: z.string().describe("Absolute parent directory"), ...stackInput } },
    async ({ name, cwd, template, overrides }) => {
      const v = validate(template, overrides ?? {});
      if (!v.ok) return text({ ok: false, issues: v.issues });
      const dir = resolve(cwd, name);
      const p = plan(basename(dir), v.config);
      try {
        const files = apply(p, dir);
        const nextSteps = dir === resolve(cwd) ? p.nextSteps.slice(1) : p.nextSteps;
        return text({ ok: true, dir, files, warnings: v.issues, nextSteps });
      } catch (e) {
        return text({ ok: false, issues: [{ level: "err", message: e instanceof Error ? e.message : String(e) }] });
      }
    },
  );

  await server.connect(new StdioServerTransport());
}
