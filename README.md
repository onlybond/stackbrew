# stackbrew

AI-first project scaffolder. One core, three interfaces:

- **Run it**: `npx create-stackbrew my-app`, `pnpm create stackbrew my-app` or `bun create stackbrew my-app` (package manager is auto-detected; pnpm, npm and bun are tested, yarn is not supported yet)
- **CLI**: `stackbrew create my-app --template nextjs-saas --db postgres --auth better-auth`
- **JSON mode**: `stackbrew create-json --json '{"name":"app","overrides":{"db":"postgres"}}'`
- **MCP server**: `stackbrew mcp` exposes `list_options`, `validate_stack`, `plan_project`, `create_project` to AI agents.

Generated projects use version-pinned, declarative recipes, and every supported combination is scaffolded, installed, linted, typechecked, tested and built in CI (`pnpm matrix`).

## For AI agents

No discovery step or MCP server is needed. In an empty directory, run:

```bash
npx create-stackbrew@latest . --yes
```

This creates Next.js, PostgreSQL, Drizzle, Better Auth (email + password), Tailwind, shadcn config and Vitest, and installs dependencies. Then read `AGENTS.md` in the new project. Change the stack with flags, for example `--auth none` or `--dbhost neon`.

## Status (early)

| Area | Implemented today |
|---|---|
| Framework | Next.js 16 (App Router) |
| Database | PostgreSQL via Drizzle (local Docker or Neon) |
| Auth | Better Auth, email + password |
| UI / data | Tailwind v4, shadcn, TanStack Query |
| Tooling | Biome, Vitest, t3-env, GitHub Actions, Dockerfile, AGENTS.md |
| Deploy | Vercel, Docker |

The catalog lists about 200 options; anything not implemented is rejected with a message telling you what is supported. Run `stackbrew list` to see the current state.

## Develop

```bash
pnpm install
pnpm dev create my-app --dry-run   # run the CLI from source
pnpm test                          # unit tests
pnpm matrix                        # scaffold + install + lint/typecheck/test/build several stacks
```

## Roadmap

Hono backend, TanStack Start, Stripe, Resend, OAuth providers, `add` / `doctor` / `upgrade` commands, a web stack builder that emits the final command.
