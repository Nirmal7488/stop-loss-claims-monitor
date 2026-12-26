# AI Usage & Engineering Workflow

## AI Tools Used
- **Agentic IDE Assistant**: Used to inspect assessment data, scaffold the monorepo, generate Prisma schema/seed, NestJS modules, Next.js App Router pages, Docker Compose, GitHub Actions, and Terraform foundation.

## Agent Configuration & Prompting Approach
- Provided a phased architectural specification (Phases 1–10) with explicit constraints: preserve original assessment files, use strict TypeScript, enforce backend-only group isolation, and avoid faking unimplemented business logic.
- Worked sequentially through inspection → schema → backend auth/RBAC → frontend shell → Docker/CI/Terraform → verification.

## Development Workflow & Human Code-Review Process
1. Inspect generated Prisma schema against `STOP_LOSS_RULES.md` (Decimal precision, unique constraints for claim versions and alerts, nullable `policyId` for out-of-window claims).
2. Verify `GroupAccessService` and `RolesGuard` enforce `BROKER` read-only and group-isolation rules at the API layer.
3. Run `typecheck`, `lint`, `build`, and Jest/Supertest suites after scaffolding.

## Three Moments Where AI Got Something Wrong & How They Were Caught
*(To be filled in honestly during/after full implementation — do not fabricate.)*
1. **Mistake 1**: _Pending honest observation during review/Phase 2._
2. **Mistake 2**: _Pending honest observation during review/Phase 2._
3. **Mistake 3**: _Pending honest observation during review/Phase 2._

## Work Intentionally Not Delegated to AI
- Final security review of authorization boundaries (`GroupAccessService` and JWT cookie settings).
- Production threat modeling and infrastructure cost/compliance sign-off.

## Time Spent
- **Foundation Phase**: _To be recorded honestly upon completion._

