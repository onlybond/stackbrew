# Benchmark results (2026-12-12)

Model: claude-sonnet-5-5. Task: [spec.md](spec.md). Scored by `run.ts` (install, typecheck, build, db:push, start, HTTP auth and isolation test).
Small samples on one spec and one model: treat as early evidence.

| Round | stackbrew given as | Runs per group | Passed without / with | Avg cost without / with | Avg time without / with |
|---|---|---|---|---|---|
| 2026-12-12T13-20-51-203Z | MCP, not told (never called) | 1 | 1 / 1 | $0.15 / $0.16 | 102s / 80s |
| 2026-12-12T13-28-50-696Z | MCP, told to use it | 3 | 3 / 3 | $0.181 / $0.205 | 94s / 89s |
| 2026-12-12T13-52-11-297Z | one CLI command | 3 | 3 / 3 | $0.163 / $0.131 | 86s / 62s |

The CLI round also included fixes to the generated project, so the two effects are not separated.
