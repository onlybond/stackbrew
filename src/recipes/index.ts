import type { Recipe } from "../core/types.js";
import { agentsMd } from "./agents.js";

const has = (v: unknown, x: string) => (Array.isArray(v) ? v.includes(x) : v === x);
const T = "```";

const base: Recipe = {
  id: "base",
  docs: "n/a",
  applies: () => true,
  files: (c) => ({
    // pnpm >= 10 blocks dependency build scripts by default and fails the install.
    ...(c.pm === "pnpm"
      ? { "pnpm-workspace.yaml": "allowBuilds:\n  esbuild: true\n  sharp: true\n  \"@tailwindcss/oxide\": true\n  unrs-resolver: true" }
      : {}),
    ".gitignore": [
      "node_modules", ".next", "out", "dist", ".env", ".env*.local", "*.tsbuildinfo", "next-env.d.ts", ".vercel", "coverage",
    ].join("\n"),
    "README.md": [
      "# " + c.name,
      "",
      "Scaffolded with [stackbrew](https://github.com/) — recipes are version-pinned and CI-verified.",
      "",
      "## Getting started",
      "",
      T + "bash",
      c.pm + " install",
      ...(c.s.dbhost === "docker" && c.s.db !== "none" ? [c.pm + " run db:up      # start local Postgres"] : []),
      ...(c.s.orm === "drizzle" ? [c.pm + " run db:push    # create tables"] : []),
      c.pm + " run dev",
      T,
      "",
      "Open http://localhost:3000.",
      "",
      "See `AGENTS.md` for stack conventions (useful for AI coding agents).",
    ].join("\n"),
  }),
};

const next: Recipe = {
  id: "next",
  docs: "next@16 App Router",
  applies: (s) => s.framework === "next",
  deps: { next: "^16.5.0", react: "^19.3.1", "react-dom": "^19.3.1" },
  devDeps: {
    typescript: "^5.9.0",
    "@types/node": "^22.20.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
  },
  scripts: { dev: "next dev", build: "next build", start: "next start", typecheck: "tsc --noEmit" },
  providers: [],
  files: (c) => {
    const imports = c.providers.map((p) => p.import).join("\n");
    const open = c.providers.map((p) => p.open).join("");
    const close = [...c.providers].reverse().map((p) => p.close).join("");
    const auth = c.has("better-auth");
    return {
      "tsconfig.json": JSON.stringify(
        {
          compilerOptions: {
            target: "ES2022",
            lib: ["dom", "dom.iterable", "esnext"],
            allowJs: false,
            skipLibCheck: true,
            strict: true,
            noEmit: true,
            esModuleInterop: true,
            module: "esnext",
            moduleResolution: "bundler",
            resolveJsonModule: true,
            isolatedModules: true,
            jsx: "react-jsx",
            incremental: true,
            plugins: [{ name: "next" }],
            paths: { "@/*": ["./src/*"] },
          },
          include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
          exclude: ["node_modules"],
        },
        null,
        2,
      ),
      "next.config.ts": [
        'import type { NextConfig } from "next";',
        "",
        "const config: NextConfig = {",
        ...(c.s.deploy === "docker" ? ['  output: "standalone",'] : []),
        "};",
        "",
        "export default config;",
      ].join("\n"),
      "src/app/layout.tsx": [
        'import type { Metadata } from "next";',
        ...(has(c.s.styling, "tailwind") ? ['import "./globals.css";'] : []),
        imports,
        "",
        "export const metadata: Metadata = {",
        '  title: "' + c.name + '",',
        '  description: "Scaffolded with stackbrew",',
        "};",
        "",
        "export default function RootLayout({ children }: { children: React.ReactNode }) {",
        "  return (",
        '    <html lang="en">',
        "      <body>" + open + "{children}" + close + "</body>",
        "    </html>",
        "  );",
        "}",
      ].filter((l) => l !== "" || true).join("\n"),
      "src/app/page.tsx": [
        ...(auth ? ['import Link from "next/link";'] : []),
        "",
        "export default function Home() {",
        "  return (",
        '    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 p-8 text-center">',
        '      <h1 className="text-4xl font-bold">' + c.name + "</h1>",
        '      <p className="text-neutral-500">Your stack is ready. Edit src/app/page.tsx to get started.</p>',
        ...(auth
          ? [
              '      <div className="flex gap-3">',
              '        <Link className="rounded-md bg-black px-4 py-2 text-white dark:bg-white dark:text-black" href="/sign-in">Sign in</Link>',
              '        <Link className="rounded-md border px-4 py-2" href="/dashboard">Dashboard</Link>',
              "      </div>",
            ]
          : []),
        "    </main>",
        "  );",
        "}",
      ].join("\n"),
    };
  },
};

const tailwind: Recipe = {
  id: "tailwind",
  docs: "tailwindcss@4 + @tailwindcss/postcss",
  applies: (s) => has(s.styling, "tailwind"),
  devDeps: { tailwindcss: "^4.3.0", "@tailwindcss/postcss": "^4.3.0", postcss: "^8.5.0" },
  files: () => ({
    "postcss.config.mjs": 'export default { plugins: { "@tailwindcss/postcss": {} } };',
    "src/app/globals.css": '@import "tailwindcss";',
  }),
};

const shadcn: Recipe = {
  id: "shadcn",
  docs: "shadcn components.json (new-york, tailwind v4)",
  applies: (s) => s.ui === "shadcn",
  deps: { clsx: "^2.1.1", "tailwind-merge": "^3.7.0" },
  files: () => ({
    "components.json": JSON.stringify(
      {
        $schema: "https://ui.shadcn.com/schema.json",
        style: "new-york",
        rsc: true,
        tsx: true,
        tailwind: { config: "", css: "src/app/globals.css", baseColor: "neutral", cssVariables: true },
        aliases: { components: "@/components", utils: "@/lib/utils", ui: "@/components/ui", lib: "@/lib", hooks: "@/hooks" },
      },
      null,
      2,
    ),
    "src/lib/utils.ts": [
      'import { type ClassValue, clsx } from "clsx";',
      'import { twMerge } from "tailwind-merge";',
      "",
      "export function cn(...inputs: ClassValue[]) {",
      "  return twMerge(clsx(inputs));",
      "}",
    ].join("\n"),
  }),
};

const tanstackQuery: Recipe = {
  id: "tanstack-query",
  docs: "@tanstack/react-query@5",
  applies: (s) => has(s.data, "tanstack-query"),
  deps: { "@tanstack/react-query": "^5.108.0" },
  providers: [
    { import: 'import { Providers } from "@/components/providers";', open: "<Providers>", close: "</Providers>" },
  ],
  files: () => ({
    "src/components/providers.tsx": [
      '"use client";',
      "",
      'import { QueryClient, QueryClientProvider } from "@tanstack/react-query";',
      'import { useState } from "react";',
      "",
      "export function Providers({ children }: { children: React.ReactNode }) {",
      "  const [client] = useState(() => new QueryClient());",
      "  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;",
      "}",
    ].join("\n"),
  }),
};

const zod: Recipe = {
  id: "zod",
  docs: "zod@4",
  applies: (s) => s.validation === "zod",
  deps: { zod: "^4.6.0" },
};

const drizzle: Recipe = {
  id: "drizzle-postgres",
  docs: "drizzle-orm@0.45 + drizzle-kit@0.31, node-postgres",
  applies: (s) => s.db === "postgres" && s.orm === "drizzle",
  deps: { "drizzle-orm": "^0.45.0", pg: "^8.23.0" },
  devDeps: { "drizzle-kit": "^0.31.11", "@types/pg": "^8.23.0", dotenv: "^17.2.0" },
  scripts: {
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:push": "drizzle-kit push",
    "db:studio": "drizzle-kit studio",
  },
  env: (c) =>
    c.s.dbhost === "neon"
      ? [{ key: "DATABASE_URL", value: "postgresql://user:password@ep-xxxx.neon.tech/neondb?sslmode=require", note: "From your Neon dashboard → Connection string" }]
      : [{ key: "DATABASE_URL", value: "postgres://postgres:postgres@localhost:5432/" + c.name.replace(/[^a-z0-9_]/gi, "_"), note: "Local Postgres from docker-compose.yml" }],
  files: (c) => {
    const auth = c.has("better-auth");
    const envUse = c.has("env-validation");
    return {
      "drizzle.config.ts": [
        'import "dotenv/config";',
        'import { defineConfig } from "drizzle-kit";',
        "",
        "export default defineConfig({",
        '  out: "./drizzle",',
        '  schema: "./src/db/schema.ts",',
        '  dialect: "postgresql",',
        '  dbCredentials: { url: process.env.DATABASE_URL ?? "" },',
        "});",
      ].join("\n"),
      "src/db/index.ts": [
        'import { drizzle } from "drizzle-orm/node-postgres";',
        'import { Pool } from "pg";',
        ...(envUse ? ['import { env } from "@/env";'] : []),
        'import * as schema from "./schema";',
        "",
        "const pool = new Pool({ connectionString: " + (envUse ? "env.DATABASE_URL" : "process.env.DATABASE_URL") + " });",
        "// Without a listener, a dropped idle connection crashes the process.",
        'pool.on("error", (error) => console.error("Postgres pool error", error));',
        "",
        "export const db = drizzle(pool, { schema });",
      ].join("\n"),
      "src/db/schema.ts": [
        ...(auth
          ? [
              'import { boolean, pgTable, text, timestamp } from "drizzle-orm/pg-core";',
              "",
              "// Tables required by Better Auth (email + password).",
              'export const user = pgTable("user", {',
              "  id: text().primaryKey(),",
              "  name: text().notNull(),",
              "  email: text().notNull().unique(),",
              "  emailVerified: boolean().notNull().default(false),",
              "  image: text(),",
              "  createdAt: timestamp().notNull().defaultNow(),",
              "  updatedAt: timestamp().notNull().defaultNow(),",
              "});",
              "",
              'export const session = pgTable("session", {',
              "  id: text().primaryKey(),",
              "  expiresAt: timestamp().notNull(),",
              "  token: text().notNull().unique(),",
              "  createdAt: timestamp().notNull().defaultNow(),",
              "  updatedAt: timestamp().notNull().defaultNow(),",
              "  ipAddress: text(),",
              "  userAgent: text(),",
              '  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),',
              "});",
              "",
              'export const account = pgTable("account", {',
              "  id: text().primaryKey(),",
              "  accountId: text().notNull(),",
              "  providerId: text().notNull(),",
              '  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),',
              "  accessToken: text(),",
              "  refreshToken: text(),",
              "  idToken: text(),",
              "  accessTokenExpiresAt: timestamp(),",
              "  refreshTokenExpiresAt: timestamp(),",
              "  scope: text(),",
              "  password: text(),",
              "  createdAt: timestamp().notNull().defaultNow(),",
              "  updatedAt: timestamp().notNull().defaultNow(),",
              "});",
              "",
              'export const verification = pgTable("verification", {',
              "  id: text().primaryKey(),",
              "  identifier: text().notNull(),",
              "  value: text().notNull(),",
              "  expiresAt: timestamp().notNull(),",
              "  createdAt: timestamp().notNull().defaultNow(),",
              "  updatedAt: timestamp().notNull().defaultNow(),",
              "});",
            ]
          : ["// Define your tables here with pgTable from drizzle-orm/pg-core.", "export {};"]),
      ].join("\n"),
    };
  },
};

const dockerPg: Recipe = {
  id: "docker-postgres",
  docs: "postgres:17 image",
  applies: (s) => s.db === "postgres" && s.dbhost === "docker",
  scripts: { "db:up": "docker compose up -d", "db:down": "docker compose down" },
  files: (c) => ({
    "docker-compose.yml": [
      "services:",
      "  db:",
      "    image: postgres:17",
      "    restart: unless-stopped",
      "    ports:",
      '      - "5432:5432"',
      "    environment:",
      "      POSTGRES_USER: postgres",
      "      POSTGRES_PASSWORD: postgres",
      "      POSTGRES_DB: " + c.name.replace(/[^a-z0-9_]/gi, "_"),
      "    volumes:",
      "      - pgdata:/var/lib/postgresql/data",
      "volumes:",
      "  pgdata:",
    ].join("\n"),
  }),
};

const betterAuth: Recipe = {
  id: "better-auth",
  docs: "better-auth@1.7 drizzle adapter + next-js integration",
  applies: (s) => s.auth === "better-auth",
  deps: { "better-auth": "^1.7.0" },
  env: [
    { key: "BETTER_AUTH_SECRET", value: "<generate>", note: "Random 32+ byte secret; generated for local .env" },
    { key: "BETTER_AUTH_URL", value: "http://localhost:3000", note: "Base URL of this app" },
  ],
  files: () => ({
    "src/lib/auth.ts": [
      'import { betterAuth } from "better-auth";',
      'import { drizzleAdapter } from "better-auth/adapters/drizzle";',
      'import { nextCookies } from "better-auth/next-js";',
      'import { db } from "@/db";',
      'import * as schema from "@/db/schema";',
      "",
      "// `next build` imports this file without real env vars. Use throwaway values then, never at runtime.",
      'const building = process.env.NEXT_PHASE === "phase-production-build";',
      "",
      "export const auth = betterAuth({",
      "  ...(building && {",
      '    secret: process.env.BETTER_AUTH_SECRET ?? crypto.randomUUID() + crypto.randomUUID(),',
      '    baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",',
      "  }),",
      '  database: drizzleAdapter(db, { provider: "pg", schema }),',
      "  emailAndPassword: { enabled: true },",
      "  // nextCookies must be the last plugin.",
      "  plugins: [nextCookies()],",
      "});",
    ].join("\n"),
    "src/lib/auth-client.ts": [
      'import { createAuthClient } from "better-auth/react";',
      "",
      "export const authClient = createAuthClient();",
    ].join("\n"),
    "src/app/api/auth/[...all]/route.ts": [
      'import { toNextJsHandler } from "better-auth/next-js";',
      'import { auth } from "@/lib/auth";',
      "",
      "export const { GET, POST } = toNextJsHandler(auth);",
    ].join("\n"),
    "src/app/sign-in/page.tsx": [
      '"use client";',
      "",
      'import { useRouter } from "next/navigation";',
      'import { useState } from "react";',
      'import { authClient } from "@/lib/auth-client";',
      "",
      "export default function SignInPage() {",
      "  const router = useRouter();",
      '  const [mode, setMode] = useState<"in" | "up">("in");',
      '  const [error, setError] = useState("");',
      "",
      "  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {",
      "    e.preventDefault();",
      "    const f = new FormData(e.currentTarget);",
      '    const email = String(f.get("email"));',
      '    const password = String(f.get("password"));',
      '    const name = String(f.get("name") ?? "");',
      "    const res =",
      '      mode === "up"',
      "        ? await authClient.signUp.email({ email, password, name })",
      "        : await authClient.signIn.email({ email, password });",
      '    if (res.error) return setError(res.error.message ?? "Something went wrong");',
      '    router.push("/dashboard");',
      "  }",
      "",
      "  return (",
      '    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-8">',
      '      <h1 className="text-2xl font-bold">{mode === "in" ? "Sign in" : "Create account"}</h1>',
      '      <form onSubmit={onSubmit} className="flex flex-col gap-3">',
      '        {mode === "up" && <input name="name" placeholder="Name" required className="rounded-md border p-2" />}',
      '        <input name="email" type="email" placeholder="Email" required className="rounded-md border p-2" />',
      '        <input name="password" type="password" placeholder="Password" required minLength={8} className="rounded-md border p-2" />',
      '        {error && <p className="text-sm text-red-500">{error}</p>}',
      '        <button type="submit" className="rounded-md bg-black p-2 text-white dark:bg-white dark:text-black">',
      '          {mode === "in" ? "Sign in" : "Sign up"}',
      "        </button>",
      "      </form>",
      '      <button type="button" className="text-sm underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>',
      '        {mode === "in" ? "Need an account? Sign up" : "Have an account? Sign in"}',
      "      </button>",
      "    </main>",
      "  );",
      "}",
    ].join("\n"),
    "src/components/sign-out-button.tsx": [
      '"use client";',
      "",
      'import { useRouter } from "next/navigation";',
      'import { authClient } from "@/lib/auth-client";',
      "",
      "export function SignOutButton() {",
      "  const router = useRouter();",
      "  return (",
      "    <button",
      '      type="button"',
      '      className="rounded-md border px-3 py-1.5 text-sm"',
      '      onClick={async () => { await authClient.signOut(); router.push("/"); router.refresh(); }}',
      "    >",
      "      Sign out",
      "    </button>",
      "  );",
      "}",
    ].join("\n"),
    "src/app/dashboard/page.tsx": [
      'import { headers } from "next/headers";',
      'import { redirect } from "next/navigation";',
      'import { SignOutButton } from "@/components/sign-out-button";',
      'import { auth } from "@/lib/auth";',
      "",
      "export default async function Dashboard() {",
      "  const session = await auth.api.getSession({ headers: await headers() });",
      '  if (!session) redirect("/sign-in");',
      "  return (",
      '    <main className="mx-auto max-w-2xl space-y-4 p-8">',
      '      <h1 className="text-2xl font-bold">Hello, {session.user.name}</h1>',
      '      <p className="text-neutral-500">{session.user.email}</p>',
      "      <SignOutButton />",
      "    </main>",
      "  );",
      "}",
    ].join("\n"),
  }),
};

const biome: Recipe = {
  id: "biome",
  docs: "@biomejs/biome@2",
  applies: (s) => s.lint === "biome",
  devDeps: { "@biomejs/biome": "^2.6.0" },
  scripts: { lint: "biome check .", format: "biome check --write ." },
  files: () => ({
    "biome.json": JSON.stringify(
      {
        $schema: "https://biomejs.dev/schemas/2.6.10/schema.json",
        vcs: { enabled: true, clientKind: "git", useIgnoreFile: true },
        formatter: { indentStyle: "space", indentWidth: 2, lineWidth: 100 },
        linter: { enabled: true, rules: { recommended: true } },
      },
      null,
      2,
    ),
  }),
};

const vitest: Recipe = {
  id: "vitest",
  docs: "vitest@5",
  applies: (s) => has(s.testing, "vitest"),
  devDeps: { vitest: "^5.1.0" },
  scripts: { test: "vitest run" },
  files: (c) => ({
    "vitest.config.ts": [
      'import { fileURLToPath } from "node:url";',
      'import { defineConfig } from "vitest/config";',
      "",
      "export default defineConfig({",
      '  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },',
      '  test: { environment: "node" },',
      "});",
    ].join("\n"),
    "src/lib/example.test.ts": c.has("shadcn")
      ? [
          'import { describe, expect, it } from "vitest";',
          'import { cn } from "@/lib/utils";',
          "",
          'describe("cn", () => {',
          '  it("merges conflicting tailwind classes", () => {',
          '    expect(cn("p-2", "p-4")).toBe("p-4");',
          "  });",
          "});",
        ].join("\n")
      : [
          'import { describe, expect, it } from "vitest";',
          "",
          'describe("setup", () => {',
          '  it("runs tests", () => {',
          "    expect(1 + 1).toBe(2);",
          "  });",
          "});",
        ].join("\n"),
  }),
};

const envValidation: Recipe = {
  id: "env-validation",
  docs: "@t3-oss/env-nextjs@0.13",
  applies: (s) => has(s.extras, "env-validation") && s.framework === "next",
  deps: { "@t3-oss/env-nextjs": "^0.13.11" },
  files: (c) => {
    const server: string[] = [];
    if (c.s.db === "postgres") server.push("    DATABASE_URL: z.string().url(),");
    if (c.has("better-auth")) {
      server.push("    BETTER_AUTH_SECRET: z.string().min(32),", "    BETTER_AUTH_URL: z.string().url(),");
    }
    return {
      "src/env.ts": [
        'import { createEnv } from "@t3-oss/env-nextjs";',
        'import { z } from "zod";',
        "",
        "export const env = createEnv({",
        "  server: {",
        ...server,
        "  },",
        "  client: {},",
        "  experimental__runtimeEnv: {},",
        "  // `next build` imports server modules; real values are only required at runtime.",
        "  skipValidation:",
        '    !!process.env.SKIP_ENV_VALIDATION || process.env.NEXT_PHASE === "phase-production-build",',
        "});",
      ].join("\n"),
    };
  },
};

const agents: Recipe = {
  id: "agents-md",
  docs: "n/a",
  applies: (s) => has(s.extras, "agents-md"),
  files: (c) => ({ "AGENTS.md": agentsMd(c), "CLAUDE.md": "@AGENTS.md" }),
};

const ci: Recipe = {
  id: "github-actions",
  docs: "actions/checkout@v4, setup-node@v4, pnpm/action-setup@v4",
  applies: (s) => s.ci === "github-actions",
  files: (c) => {
    const run = (x: string) => (c.pm === "npm" ? "npm run " + x : c.pm + " run " + x);
    const lines = [
      "name: CI",
      "on:",
      "  push: { branches: [main] }",
      "  pull_request:",
      "jobs:",
      "  verify:",
      "    runs-on: ubuntu-latest",
      "    env:",
      '      SKIP_ENV_VALIDATION: "1"',
      "    steps:",
      "      - uses: actions/checkout@v4",
      ...(c.pm === "pnpm" ? ["      - uses: pnpm/action-setup@v4", "        with: { version: 10 }"] : []),
      ...(c.pm === "bun" ? ["      - uses: oven-sh/setup-bun@v2"] : []),
      "      - uses: actions/setup-node@v4",
      "        with: { node-version: 22 }",
      "      - run: " + (c.pm === "npm" ? "npm install" : c.pm + " install"),
      ...(c.s.lint === "biome" ? ["      - run: " + run("lint")] : []),
      "      - run: " + run("typecheck"),
      ...(has(c.s.testing, "vitest") ? ["      - run: " + run("test")] : []),
      "      - run: " + run("build"),
    ];
    return { ".github/workflows/ci.yml": lines.join("\n") };
  },
};

const dockerfile: Recipe = {
  id: "dockerfile",
  docs: "node:22-alpine, next standalone output",
  applies: (s) => s.deploy === "docker" && s.framework === "next",
  files: (c) => {
    const install = c.pm === "pnpm" ? "corepack enable && pnpm install" : c.pm === "bun" ? "npm install -g bun && bun install" : "npm install";
    const build = c.pm === "pnpm" ? "pnpm build" : c.pm === "bun" ? "bun run build" : "npm run build";
    return {
      Dockerfile: [
        "FROM node:22-alpine AS build",
        "WORKDIR /app",
        "COPY . .",
        "RUN " + install,
        "ENV SKIP_ENV_VALIDATION=1",
        "RUN " + build,
        "",
        "FROM node:22-alpine",
        "WORKDIR /app",
        "ENV NODE_ENV=production",
        "COPY --from=build /app/.next/standalone ./",
        "COPY --from=build /app/.next/static ./.next/static",
        "COPY --from=build /app/public ./public",
        "EXPOSE 3000",
        'CMD ["node", "server.js"]',
      ].join("\n"),
      "public/.gitkeep": "",
    };
  },
};

export const RECIPES: Recipe[] = [
  base, next, tailwind, shadcn, tanstackQuery, zod, drizzle, dockerPg, betterAuth,
  biome, vitest, envValidation, agents, ci, dockerfile,
];
