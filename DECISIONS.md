# Architectural & Design Decisions

## 1. Architectural Choices
- **npm workspaces monorepo (`apps/api` + `apps/web`)**: Keeps frontend and backend independently buildable and deployable while sharing root scripts, CI, and Docker context.
- **Modular NestJS backend**: Separate domain modules (`auth`, `users`, `brokerages`, `groups`, `members`, `policies`, `claims`, `spend`, `alerts`) with a global `PrismaModule` and `CommonModule`.

## 2. Database Design Decisions
- **PostgreSQL `Decimal(14, 2)` for all monetary fields**: Avoids floating-point rounding errors on claim amounts, deductibles, and excess calculations.
- **Separate `Claim` and `ClaimVersion` tables**: `Claim` is uniquely keyed by `(groupId, claimNumber)` and tracks `currentVersion` and `policyId`. `ClaimVersion` preserves every historical row (`rawAmount`, `effectiveAmount`, `rawPayload`, `uploadId`) with `@@unique([claimId, versionNumber])` to guarantee duplicate versions cannot be inserted.
- **Nullable `Claim.policyId`**: Claims whose `serviceDate` falls outside all policy years for their group are still persisted for auditability without contributing to policy-year spend.
- **Alert uniqueness constraint**: `@@unique([memberId, policyId, threshold])` on `Alert` enforces the "alert at most once per member, policy year, and threshold" rule at the database level, even under concurrent uploads.

## 3. Claim Versioning Design (Prepared for Phase 2)
- Higher `versionNumber` replaces earlier versions; older versions arriving out of order are ignored.
- `REVERSED` (TPA One) and `VOIDED` (`V` in TPA Two) set `effectiveAmount = 0.00` while preserving `rawAmount`.
- Same `(claimId, versionNumber)` with identical normalized values is an idempotent no-op; different values are recorded in `FailedClaimRow`.

## 4. Authentication & Authorization
- **JWT in HTTP-only cookie (`sl_session`)**: Protects tokens from XSS compared to `localStorage`. Bearer token extraction is also supported for Swagger/API testing.
- **Backend-enforced group isolation (`GroupAccessService`)**: Analysts receive unfiltered queries; Brokers are strictly scoped by `user.brokerageId` via Prisma `where` clauses and `assertCanAccessGroup()`. Frontend-supplied `groupId` or `brokerageId` values are never trusted.
- **Role-based guards (`RolesGuard` + `@Roles`)**: `POST /api/claims/upload` and `PATCH /api/alerts/:id/acknowledge` are restricted to `UserRole.ANALYST`.

## 5. CSV Parser Design (Prepared for Phase 2)
- **Layout detection & adapter pattern**: `ClaimUploadValidator` infers `groupId` from filename prefix (`GA_...`) and detects TPA One (`Claim ID, Adj Seq`, `MM/DD/YYYY`, `TRAILER` summary row) vs TPA Two (`# TPA Two...` comment line, `claim_number`, `YYYY-MM-DD`, `$` amounts, whitespace-padded member IDs).

## 6. Assumptions & Unresolved Questions
1. **Brokerage assignment for `GC` and `GD`**: `policies.csv` defines `GC` and `GD` without claim files; seeded with `brokerageId = null` (visible to Analysts only).
2. **Same-version conflict detection**: Assumed comparison is against normalized `serviceDate`, `paidDate`, `rawAmount`, `status`, and `memberId`.

## 7. Shortcut List

| Shortcut | Why Acceptable Now | What Could Go Wrong | Signal It Needs Fixing | Effort to Fix |
|---|---|---|---|---|
| `POST /api/claims/upload` returns `501` | Foundation phase focuses on schema, auth, and UI shell | Analysts cannot ingest CSVs yet | Phase 2 implementation begins | 1–2 days |
| `SpendService` returns placeholder `0.00` spend | Depends on `ClaimVersion` ingestion in Phase 2 | Dashboard shows `0.00` spend until ingestion is wired | Claim upload is implemented | 0.5–1 day |
| Seed runs inside API container CMD | Convenient for `docker compose up` single-command startup | Multiple replicas racing on startup in production | Scaling API past 1 replica | 2 hours (move to one-off migration job) |
| Synchronous Multer memory upload | Assessment CSVs are ~200–300 rows | Large files (200k+ rows) could exhaust API heap | Upload latency > 2s or OOM | 1–2 days (stream to S3 + worker queue) |
| E2E tests mock `PrismaService` | Allows fast CI execution without a live DB container | Doesn't catch Postgres-specific SQL/constraint bugs | Before production release | 0.5 day (add Postgres service container in CI) |

