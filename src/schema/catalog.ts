// Source of truth for options, templates and compatibility rules.
// Shared by the CLI, the MCP server and (later) the web builder.
export type S = Record<string, any>;
export type Cat = {
  id: string;
  label: string;
  def: string | string[];
  multi?: boolean;
  hint?: string;
  opts: [string, string][];
};
export type Template = { id: string; name: string; desc: string; set: S };
export type Rule = (s: S) => false | undefined | null | ["err" | "warn", string];

export const CATS: Cat[] = [
  { id: "framework", label: "Frontend framework", def: "next", opts: [["next","Next.js"],["tanstack-start","TanStack Start"],["tanstack-router","TanStack Router (SPA)"],["react-router","React Router v7"],["remix","Remix"],["astro","Astro"],["nuxt","Nuxt"],["sveltekit","SvelteKit"],["solid-start","SolidStart"],["qwik","Qwik City"],["angular","Angular"],["vite-react","Vite + React"],["expo","Expo (React Native)"],["none","None (API only)"]] },
  { id: "backend", label: "Backend", def: "none", hint: "'none' = use framework's server", opts: [["none","Framework built-in"],["hono","Hono"],["elysia","Elysia"],["express","Express"],["fastify","Fastify"],["nestjs","NestJS"],["adonis","AdonisJS"],["convex","Convex"],["fastapi","FastAPI (Python)"],["django","Django (Python)"],["go-fiber","Go Fiber"],["go-chi","Go Chi"],["axum","Rust Axum"]] },
  { id: "runtime", label: "Runtime", def: "node", opts: [["node","Node.js"],["bun","Bun"],["deno","Deno"],["workers","Cloudflare Workers"]] },
  { id: "api", label: "API layer", def: "none", opts: [["none","None / REST"],["trpc","tRPC"],["orpc","oRPC"],["graphql-yoga","GraphQL (Yoga)"],["hono-rpc","Hono RPC"],["ts-rest","ts-rest"],["openapi","OpenAPI (zod-openapi)"]] },
  { id: "db", label: "Database", def: "postgres", opts: [["postgres","PostgreSQL"],["mysql","MySQL"],["sqlite","SQLite"],["mongodb","MongoDB"],["redis","Redis only"],["none","None"]] },
  { id: "orm", label: "ORM / query builder", def: "drizzle", opts: [["drizzle","Drizzle"],["prisma","Prisma"],["kysely","Kysely"],["mongoose","Mongoose"],["typeorm","TypeORM"],["sqlalchemy","SQLAlchemy"],["none","None"]] },
  { id: "dbhost", label: "Database hosting", def: "docker", opts: [["docker","Local Docker"],["neon","Neon"],["supabase","Supabase"],["planetscale","PlanetScale"],["turso","Turso"],["d1","Cloudflare D1"],["atlas","MongoDB Atlas"],["rds","AWS RDS"],["none","None"]] },
  { id: "auth", label: "Authentication", def: "better-auth", opts: [["better-auth","Better Auth"],["authjs","Auth.js"],["clerk","Clerk"],["supabase-auth","Supabase Auth"],["workos","WorkOS"],["kinde","Kinde"],["lucia-style","Roll-your-own sessions"],["none","None"]] },
  { id: "authFeatures", label: "Auth features", multi: true, def: ["email-password"], opts: [["email-password","Email + password"],["oauth-github","GitHub OAuth"],["oauth-google","Google OAuth"],["magic-link","Magic link"],["passkeys","Passkeys"],["2fa","2FA"],["orgs","Organizations / teams"],["rbac","RBAC"]] },
  { id: "payments", label: "Payments", def: "none", opts: [["none","None"],["stripe","Stripe"],["polar","Polar"],["lemonsqueezy","Lemon Squeezy"],["paddle","Paddle"],["razorpay","Razorpay"]] },
  { id: "email", label: "Email", def: "none", opts: [["none","None"],["resend","Resend + React Email"],["postmark","Postmark"],["ses","AWS SES"],["nodemailer","Nodemailer (SMTP)"]] },
  { id: "styling", label: "Styling", def: "tailwind", opts: [["tailwind","Tailwind CSS v4"],["css-modules","CSS Modules"],["panda","Panda CSS"],["unocss","UnoCSS"],["vanilla-extract","vanilla-extract"]] },
  { id: "ui", label: "UI components", def: "shadcn", opts: [["shadcn","shadcn/ui"],["base-ui","Base UI"],["radix","Radix Primitives"],["mantine","Mantine"],["chakra","Chakra UI"],["heroui","HeroUI"],["daisyui","daisyUI"],["none","None"]] },
  { id: "data", label: "Data fetching & state", multi: true, def: ["tanstack-query"], opts: [["tanstack-query","TanStack Query"],["tanstack-form","TanStack Form"],["react-hook-form","React Hook Form"],["zustand","Zustand"],["jotai","Jotai"],["tanstack-table","TanStack Table"],["nuqs","nuqs (URL state)"]] },
  { id: "validation", label: "Validation", def: "zod", opts: [["zod","Zod"],["valibot","Valibot"],["arktype","ArkType"]] },
  { id: "storage", label: "File storage", def: "none", opts: [["none","None"],["s3","AWS S3"],["r2","Cloudflare R2"],["uploadthing","UploadThing"],["supabase-storage","Supabase Storage"]] },
  { id: "jobs", label: "Background jobs", def: "none", opts: [["none","None"],["inngest","Inngest"],["trigger","Trigger.dev"],["bullmq","BullMQ"],["qstash","Upstash QStash"]] },
  { id: "ai", label: "AI", multi: true, def: [], opts: [["ai-sdk","Vercel AI SDK"],["anthropic","Anthropic SDK"],["openai","OpenAI SDK"],["mastra","Mastra agents"],["pgvector","pgvector embeddings"]] },
  { id: "observability", label: "Analytics & observability", multi: true, def: [], opts: [["posthog","PostHog"],["sentry","Sentry"],["otel","OpenTelemetry"],["plausible","Plausible"],["axiom","Axiom logs"]] },
  { id: "i18n", label: "i18n", def: "none", opts: [["none","None"],["next-intl","next-intl"],["paraglide","Paraglide"],["i18next","i18next"]] },
  { id: "testing", label: "Testing", multi: true, def: ["vitest"], opts: [["vitest","Vitest"],["jest","Jest"],["playwright","Playwright"],["testing-library","Testing Library"],["msw","MSW"]] },
  { id: "lint", label: "Lint & format", def: "biome", opts: [["biome","Biome"],["eslint-prettier","ESLint + Prettier"],["oxlint","Oxlint"]] },
  { id: "monorepo", label: "Repo structure", def: "single", opts: [["single","Single app"],["turborepo","Turborepo"],["nx","Nx"],["pnpm-ws","Plain workspaces"]] },
  { id: "deploy", label: "Deploy target", def: "vercel", opts: [["vercel","Vercel"],["netlify","Netlify"],["cloudflare","Cloudflare"],["railway","Railway"],["fly","Fly.io"],["render","Render"],["aws-sst","AWS (SST)"],["docker","Docker / self-host"],["coolify","Coolify"],["none","None"]] },
  { id: "iac", label: "Infrastructure as code", def: "none", opts: [["none","None"],["sst","SST"],["terraform","Terraform"],["pulumi","Pulumi"],["cdk","AWS CDK"]] },
  { id: "ci", label: "CI/CD", def: "github-actions", opts: [["github-actions","GitHub Actions"],["gitlab-ci","GitLab CI"],["none","None"]] },
  { id: "extras", label: "Extras", multi: true, def: ["env-validation", "agents-md"], opts: [["env-validation","Typed env (t3-env)"],["agents-md","AGENTS.md / CLAUDE.md"],["mcp-config","MCP config for agents"],["husky","Git hooks"],["pwa","PWA"],["tauri","Tauri desktop"],["storybook","Storybook"],["seed","DB seed script"],["docker-compose","docker-compose dev"],["devcontainer","Dev container"]] },
];

export const TEMPLATES: Template[] = [
  { id: "blank", name: "blank", desc: "Framework defaults, nothing else.", set: {} },
  { id: "nextjs-saas", name: "nextjs-saas", desc: "Next + Better Auth + Stripe + Resend + orgs.", set: { framework: "next", auth: "better-auth", authFeatures: ["email-password","oauth-google","orgs","rbac"], payments: "stripe", email: "resend", dbhost: "neon", observability: ["posthog","sentry"] } },
  { id: "nextjs-hono-ecommerce", name: "nextjs-hono-ecommerce", desc: "Storefront + Hono API, Stripe, R2 images, jobs.", set: { framework: "next", backend: "hono", api: "hono-rpc", payments: "stripe", storage: "r2", email: "resend", jobs: "inngest", monorepo: "turborepo", extras: ["env-validation","agents-md","seed"] } },
  { id: "nextjs-landing", name: "nextjs-landing", desc: "Marketing site, no DB, analytics.", set: { framework: "next", db: "none", orm: "none", dbhost: "none", auth: "none", authFeatures: [], data: [], observability: ["plausible"], testing: ["playwright"] } },
  { id: "tanstack-hono-dashboard", name: "tanstack-hono-dashboard", desc: "TanStack Start + Hono, tables, RBAC.", set: { framework: "tanstack-start", backend: "hono", api: "orpc", authFeatures: ["email-password","orgs","rbac"], data: ["tanstack-query","tanstack-table","tanstack-form"], monorepo: "turborepo" } },
  { id: "nextjs-ai-chat", name: "nextjs-ai-chat", desc: "Chat app with AI SDK, pgvector, streaming.", set: { framework: "next", ai: ["ai-sdk","anthropic","pgvector"], auth: "better-auth", dbhost: "neon" } },
  { id: "astro-content", name: "astro-content", desc: "Astro blog/docs, SQLite, i18n.", set: { framework: "astro", db: "sqlite", dbhost: "turso", auth: "none", authFeatures: [], data: [], i18n: "paraglide", ui: "none", deploy: "cloudflare" } },
  { id: "expo-hono-mobile", name: "expo-hono-mobile", desc: "Expo app + Hono on Workers + D1.", set: { framework: "expo", backend: "hono", runtime: "workers", db: "sqlite", dbhost: "d1", deploy: "cloudflare", ui: "none", styling: "tailwind" } },
  { id: "nextjs-fastapi", name: "nextjs-fastapi", desc: "Next frontend + Python FastAPI + SQLAlchemy.", set: { framework: "next", backend: "fastapi", orm: "sqlalchemy", api: "openapi", monorepo: "pnpm-ws", deploy: "docker", extras: ["env-validation","agents-md","docker-compose"] } },
  { id: "aws-enterprise", name: "aws-enterprise", desc: "TanStack Start, NestJS, RDS, SST, OTel.", set: { framework: "tanstack-start", backend: "nestjs", dbhost: "rds", auth: "workos", authFeatures: ["orgs","rbac"], deploy: "aws-sst", iac: "sst", observability: ["otel","sentry"], monorepo: "nx" } },
];

export const RULES: Rule[] = [
  (s) => s.orm === "mongoose" && s.db !== "mongodb" && ["err", "Mongoose requires MongoDB."],
  (s) => s.db === "mongodb" && ["drizzle","kysely","sqlalchemy"].includes(s.orm) && ["err", `${s.orm} doesn't support MongoDB — use Prisma or Mongoose.`],
  (s) => s.orm === "sqlalchemy" && !["fastapi","django"].includes(s.backend) && ["err", "SQLAlchemy needs a Python backend (FastAPI/Django)."],
  (s) => ["fastapi","django","go-fiber","go-chi","axum"].includes(s.backend) && ["drizzle","prisma","kysely","typeorm","mongoose"].includes(s.orm) && ["warn", `${s.orm} is a TS ORM; ${s.backend} will need its own data layer.`],
  (s) => s.db === "none" && s.orm !== "none" && ["err", "Choose a database or set ORM to None."],
  (s) => s.db === "none" && s.dbhost !== "none" && ["warn", "DB hosting is ignored without a database."],
  (s) => s.dbhost === "turso" && s.db !== "sqlite" && ["err", "Turso is SQLite (libSQL)."],
  (s) => s.dbhost === "d1" && s.db !== "sqlite" && ["err", "Cloudflare D1 is SQLite."],
  (s) => s.dbhost === "atlas" && s.db !== "mongodb" && ["err", "Atlas is MongoDB-only."],
  (s) => ["neon","supabase"].includes(s.dbhost) && s.db !== "postgres" && ["err", `${s.dbhost} is PostgreSQL.`],
  (s) => s.dbhost === "planetscale" && !["mysql","postgres"].includes(s.db) && ["err", "PlanetScale supports MySQL/Postgres."],
  (s) => s.auth === "supabase-auth" && s.dbhost !== "supabase" && ["warn", "Supabase Auth works best with Supabase DB."],
  (s) => s.auth === "none" && s.authFeatures.length > 0 && ["warn", "Auth features ignored with no auth provider."],
  (s) => s.auth === "none" && s.payments !== "none" && ["warn", "Payments usually need user accounts."],
  (s) => s.api === "trpc" && !["none","hono","express","fastify","elysia"].includes(s.backend) && ["err", "tRPC needs a TS backend."],
  (s) => s.api === "hono-rpc" && s.backend !== "hono" && ["err", "Hono RPC requires the Hono backend."],
  (s) => s.runtime === "workers" && ["express","nestjs","fastify","adonis"].includes(s.backend) && ["err", `${s.backend} doesn't run on Cloudflare Workers — use Hono.`],
  (s) => s.runtime === "workers" && s.dbhost === "docker" && ["warn", "Workers can't reach a local Docker DB in prod — use D1/Neon/Turso."],
  (s) => s.framework === "expo" && s.ui === "shadcn" && ["warn", "shadcn/ui is web-only; consider react-native-reusables."],
  (s) => s.framework === "none" && s.backend === "none" && ["err", "Choose a frontend or a backend."],
  (s) => s.i18n === "next-intl" && s.framework !== "next" && ["err", "next-intl is for Next.js."],
  (s) => s.ai.includes("pgvector") && s.db !== "postgres" && ["err", "pgvector requires PostgreSQL."],
  (s) => s.iac === "sst" && s.deploy !== "aws-sst" && ["warn", "SST IaC pairs with the AWS (SST) deploy target."],
  (s) => s.deploy === "cloudflare" && s.runtime !== "workers" && s.backend !== "none" && ["warn", "Cloudflare deploy: set runtime to Workers."],
];

export const defaults = (): S =>
  Object.fromEntries(CATS.map((c) => [c.id, Array.isArray(c.def) ? [...c.def] : c.def]));
