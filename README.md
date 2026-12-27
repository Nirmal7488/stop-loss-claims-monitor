# Stop-Loss Claims Monitor

Full-stack foundation for a specific stop-loss insurance claims monitoring platform. Analysts upload monthly TPA claim files, the system tracks member spend per policy year against group and laser deductibles, and raises threshold alerts at 50%, 75%, and 100%.

## Current Implementation Status

Core application features are implemented and runnable:
- **Auth & RBAC**: JWT HTTP-only cookie authentication, `ANALYST` vs `BROKER` roles, and backend-enforced brokerage group isolation (`GroupAccessService`).
- **Claim Ingestion & Versioning**: `POST /api/claims/upload` parses both TPA One (`GA_*`) and TPA Two (`GB_*`) CSV layouts, skips summary/comment lines, reports row-level failures, enforces claim-version replacement/reversal/idempotency rules, and handles same-version conflicts.
- **Spend & Alerts**: Computes policy-year spend using current claim versions, applies member-specific `LaserDeductible` overrides, ranks members by `% used`, calculates `excess`, and raises once-per-threshold alerts at 50%, 75%, and 100% with analyst acknowledgement notes.
- **Tests & Ops**: Jest unit tests, Supertest E2E auth/RBAC tests, GitHub Actions CI, Docker Compose, and AWS Terraform foundation.

## Architecture

```mermaid
flowchart LR
    User["Analyst / Broker Browser"] --> Web["Next.js 16 App (Port 3000)"]
    Web -->|"HTTP-only Cookie JWT (/api/*)"| Api["NestJS REST API (Port 4000)"]
    Api -->|"Prisma ORM"| Db[("PostgreSQL 16")]
    Api -->|"Seed Data"| Data["data/*.csv"]
```

## Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS, TanStack Query, React Hook Form + Zod, TanStack Table, Recharts, Lucide icons.
- **Backend**: NestJS 11, TypeScript (strict), Prisma ORM, PostgreSQL 16, Passport JWT + HTTP-only cookies, bcrypt, class-validator, Multer, Swagger/OpenAPI.
- **Testing & Ops**: Jest, Supertest, Docker & Docker Compose, GitHub Actions, Terraform (AWS ECS Fargate + RDS + ECR + Secrets Manager).

## Folder Structure

```text
stop-loss-claims-monitor/
├── apps/
│   ├── api/                 # NestJS backend + Prisma schema/migrations/seed
│   └── web/                 # Next.js 16 App Router frontend
├── data/                    # Original assessment CSVs (preserved)
├── infrastructure/terraform/# AWS ECS/RDS/ECR Terraform configuration
├── .github/workflows/       # CI pipeline
└── docker-compose.yml       # Local Postgres + API + Web orchestration
```

## Prerequisites

- Node.js 20+ and npm 10+
- Docker & Docker Compose (for containerized run)

## Environment Setup

Copy `.env.example` to `.env` if running outside Docker Compose:

```bash
cp .env.example .env
```

## Running with Docker Compose

```bash
docker compose up --build
```

This starts PostgreSQL, runs Prisma migrations (`prisma migrate deploy`), seeds `data/` reference records and user logins (`prisma/seed.ts`), and launches the API (`http://localhost:4000`) and Web UI (`http://localhost:3000`).

## Database Migration & Seed Commands

```bash
# Generate Prisma client
npm run prisma:generate

# Run migrations (requires running PostgreSQL)
npm run prisma:migrate

# Seed brokerages, users, groups, policies, members, and lasers
npm run prisma:seed
```

## Seed Account Credentials (Development Only)

| Role | Email | Password | Group Scope |
|---|---|---|---|
| Analyst | `analyst@example.test` | `DevPassword123!` | All groups (`GA`, `GB`, `GC`, `GD`) |
| Broker | `broker.a@example.test` | `DevPassword123!` | Group A (`GA`) only |
| Broker | `broker.b@example.test` | `DevPassword123!` | Group B (`GB`) only |

## API Documentation

Swagger/OpenAPI UI is served at:
- `http://localhost:4000/api/docs`

## Testing Commands

```bash
# Unit tests (including auth, RBAC, and group isolation)
npm run test --workspace=apps/api

# End-to-end Supertest suite
npm run test:e2e --workspace=apps/api

# TypeScript checks & lint
npm run typecheck
npm run lint
```
