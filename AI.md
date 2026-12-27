# AI Usage & Engineering Workflow

## AI Tools Used
- **Agentic IDE Assistant (Antigravity)**: Used to inspect the assessment CSVs and rules, scaffold the npm workspaces monorepo, design and migrate the PostgreSQL/Prisma schema, build the NestJS API and Next.js 16 frontend, write Jest/Supertest suites, and author Docker, GitHub Actions, and Terraform configurations.

## Agent Configuration & Prompting Approach
- Driven in two structured phases:
  1. **Phase 1 (Foundation)**: Explicit architectural specification (monorepo layout, Prisma schema constraints, HTTP-only cookie JWT auth, `GroupAccessService` isolation, Next.js App Router shell, Docker, CI, Terraform, and required docs) with strict rules against faking unimplemented endpoints.
  2. **Phase 2 (Business Logic & Polish)**: Pre-inspected real CSV edge cases (`TRAILER` footer, `#` comment lines, `N/A` amounts, unknown/cross-group members, `REVERSED`/`V` status overrides, and `GA_2026-04_resend.csv` idempotency) before implementing parsers, versioning, spend/laser calculation, 50/75/100% alerts, and 25-row table pagination.

## Development Workflow & Human Code-Review Process
1. **Data-first verification**: Audited `data/policies.csv`, `data/lasers.csv`, `data/members.csv`, and all 16 `data/claims/*.csv` files before finalizing parser and schema rules.
2. **Security boundary review**: Verified `GroupAccessService` and `RolesGuard` enforce `BROKER` read-only and brokerage-group scoping at the API/Prisma query layer, never trusting frontend-supplied IDs.
3. **Continuous verification**: Ran `npm run typecheck`, `npm run lint`, `npm run test`, `npm run test:e2e`, and `npm run build` after each major change, followed by live end-to-end CSV uploads against Neon PostgreSQL.

## Three Moments Where AI Got Something Wrong & How They Were Caught
1. **UTF-8 BOM in generated Prisma migration SQL**:
   - *What happened*: `prisma migrate diff ... | Out-File -Encoding utf8` in Windows PowerShell 5.1 prepended a UTF-8 BOM (`\u{feff}`) to `apps/api/prisma/migrations/20261226000000_init/migration.sql`.
   - *How it was caught*: Running `prisma migrate deploy` against Neon PostgreSQL failed immediately with PostgreSQL error `42601: syntax error at or near "\u{feff}"`.
   - *Fix*: Rewrote `migration.sql` as UTF-8 without BOM and marked the failed attempt rolled back via `prisma migrate resolve --rolled-back`.
2. **Sequential per-row database writes timing out on remote PostgreSQL**:
   - *What happened*: The initial `ClaimsService.uploadFile` executed `tx.claim.create` inside a per-row loop and ran 3 alert queries per affected member (~670 sequential roundtrips for a 221-row CSV).
   - *How it was caught*: Uploading `data/claims/GA_2026-01.csv` in the live UI against Neon PostgreSQL returned a `500 Internal Server Error` due to hitting the 60s transaction timeout.
   - *Fix*: Refactored ingestion to bulk `createMany` (`Claim`, `ClaimVersion`, `FailedClaimRow`) and added `AlertEvaluatorService.evaluateBatchMemberPolicyAlerts`, cutting a 221-row upload from ~670 queries to ~8 queries.
3. **Next.js 16 ESLint `FlatCompat` circular JSON error**:
   - *What happened*: `apps/web/eslint.config.mjs` initially wrapped `eslint-config-next` using `@eslint/eslintrc`'s `FlatCompat`, which is incompatible with Next 16's native ESLint 9 flat config exports.
   - *How it was caught*: Running `npm run lint` failed with `TypeError: Converting circular structure to JSON`.
   - *Fix*: Updated `apps/web/eslint.config.mjs` to import `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript` directly.

## Work Intentionally Not Delegated to AI
- Final security review of authorization boundaries (`GroupAccessService`, `RolesGuard`, and HTTP-only cookie settings).
- Live end-to-end verification of all monthly CSV uploads, alert acknowledgements, and broker isolation in the browser.
- Production threat modeling and infrastructure cost/compliance sign-off before any real cloud deployment.

## Actual Time Spent
- **Total**: ~8 hours across Phase 1 architecture/scaffolding, Phase 2 CSV ingestion/versioning/spend/alert implementation, pagination UX polish, and live Neon PostgreSQL verification.
