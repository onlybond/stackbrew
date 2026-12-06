import * as p from "@clack/prompts";
import { CATS, TEMPLATES, type S } from "./schema/catalog.js";
import { SUPPORTED, validate } from "./core/engine.js";
import { PMS, type Pm } from "./core/types.js";

export type WizardResult = { name: string; template?: string; overrides: S; pm: Pm; install: boolean; git: boolean };
export type WizardSeed = { name?: string; template?: string; overrides: S; pm: Pm; install: boolean; git: boolean };

/** Steps shown to the user, in order. Categories not listed here are never asked about. */
const STEPS: { title: string; ids: string[] }[] = [
  { title: "App", ids: ["framework", "backend", "runtime", "api", "styling", "ui", "data"] },
  { title: "Data", ids: ["db", "orm", "dbhost"] },
  { title: "Auth & money", ids: ["auth", "authFeatures", "payments", "email"] },
  { title: "Services", ids: ["storage", "jobs", "ai", "observability", "i18n"] },
  { title: "Tooling", ids: ["validation", "testing", "lint", "monorepo", "extras"] },
  { title: "Ship", ids: ["deploy", "iac", "ci"] },
];

const arr = (v: unknown): string[] => (Array.isArray(v) ? v : v == null ? [] : [String(v)]);

/** A category is only worth asking when its answer can change anything. */
function relevant(id: string, s: S): boolean {
  if ((id === "orm" || id === "dbhost") && s.db === "none") return false;
  if (id === "authFeatures" && s.auth === "none") return false;
  return true;
}

function cancelled<T>(v: T): Exclude<T, symbol> {
  if (p.isCancel(v)) {
    p.cancel("Cancelled — nothing was written.");
    process.exit(0);
  }
  return v as Exclude<T, symbol>;
}

export async function runWizard(seed: WizardSeed): Promise<WizardResult> {
  p.intro("stackbrew — scaffold a project");

  const name = seed.name ?? cancelled(await p.text({
    message: "Project name",
    placeholder: "my-app",
    defaultValue: "my-app",
    validate: (v) => (v && !/^[a-z0-9][a-z0-9._-]*$/i.test(v) ? "Use letters, numbers, - . _" : undefined),
  }));

  let template = seed.template;
  if (!template) {
    template = cancelled(await p.select({
      message: "Start from a template?",
      options: TEMPLATES.map((t) => {
        const ok = validate(t.name).ok;
        return { value: t.name, label: t.name, hint: ok ? t.desc : "coming soon", disabled: !ok };
      }),
      initialValue: "blank",
    }));
  }

  const overrides: S = { ...seed.overrides };
  const cur = () => validate(template, overrides).config;

  for (const step of STEPS) {
    p.log.step(step.title);
    for (const id of step.ids) {
      const cat = CATS.find((c) => c.id === id);
      if (!cat || id in seed.overrides || !relevant(id, cur())) continue;
      const ok = SUPPORTED[id] ?? [];
      const selectable = cat.opts.filter(([v]) => ok.includes(v));
      // Nothing to choose between yet: keep the default silently.
      if (selectable.length < 2 && !cat.multi) continue;
      if (selectable.length === 0) continue;
      const options = cat.opts.map(([value, label]) => ({
        value,
        label,
        hint: ok.includes(value) ? undefined : "coming soon",
        disabled: !ok.includes(value),
      }));
      const now = cur()[id];
      if (cat.multi) {
        const initial = arr(now).filter((v) => ok.includes(v));
        overrides[id] = cancelled(await p.multiselect({ message: cat.label, options, initialValues: initial, required: false }));
      } else {
        const initial = ok.includes(now) ? now : selectable[0][0];
        overrides[id] = cancelled(await p.select({ message: cat.label, options, initialValue: initial }));
      }
    }
  }

  const v = validate(template, overrides);
  for (const i of v.issues) (i.level === "err" ? p.log.error : p.log.warn)(i.message + (i.fix ? " — " + i.fix : ""));

  const pm = seed.pm;
  const install = cancelled(await p.confirm({ message: `Install dependencies with ${pm}?`, initialValue: seed.install }));
  const git = cancelled(await p.confirm({ message: "Initialize a git repository?", initialValue: seed.git }));

  return { name, template, overrides, pm, install, git };
}

export { PMS };
