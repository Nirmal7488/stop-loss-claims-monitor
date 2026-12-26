# Production Scaling Plan (50 Insurers · 5M Members · 100M Claims/Year)

## 1. Multi-Tenancy & Data Isolation
- Introduce an explicit `insurerId` (tenant ID) on all domain tables (`Brokerage`, `EmployerGroup`, `Member`, `Policy`, `Claim`, `ClaimUpload`, `Alert`).
- Enforce tenant isolation at two layers: application-level `TenantContext` derived from verified JWT claims, and PostgreSQL **Row-Level Security (RLS)** policies keyed on `app.current_insurer_id` set per transaction.
- Use dedicated per-tenant S3 prefixes (`s3://claims-ingest/{insurer_id}/{upload_id}/`) encrypted with per-tenant KMS keys for high-compliance enterprise insurers.

## 2. Health Data Security & Compliance (HIPAA / PHI)
- **Encryption**: TLS 1.3 in transit (ACM + ALB); AES-256 KMS encryption at rest for RDS, S3, SQS, and CloudWatch logs.
- **PHI Minimization**: Strip/tokenize unnecessary PII in logs and error payloads; never log `firstName`, `lastName`, `dateOfBirth`, or `diagnosisCode` in application logs.
- **Audit Trail**: Immutable append-only audit log (who uploaded/viewed/exported/acknowledged what, when, and from which IP) shipped to write-once S3 Object Lock storage.
- **Auth**: Replace local email/password with SAML 2.0 / OIDC SSO (Okta/Entra ID), MFA enforcement, and short-lived tokens.

## 3. Ingestion & Background Processing (100M Claims/Year ≈ ~275k/day, bursty monthly)
- Decouple HTTP upload from parsing: `POST /api/claims/upload` issues a presigned S3 URL, creates a `PENDING` upload record, and enqueues an SQS/EventBridge job.
- Dedicated **ECS/Fargate worker pool** streams CSVs directly from S3 (no in-memory buffering), batches `ClaimVersion` upserts in chunks of 1,000–5,000 rows inside bounded transactions, and uses PostgreSQL advisory locks per `(insurerId, groupId)` to serialize concurrent uploads for the same group.
- Failed rows are written to S3 + indexed in `FailedClaimRow` for async inspection.

## 4. Database & Horizontal Scaling
- **Partitioning**: Range-partition `ClaimVersion` and `Claim` by `serviceDate` (yearly/quarterly) or list-partition by `insurerId` to keep indexes small across 100M+ rows/year.
- **Read Replicas & Materialized Spend**: Maintain a `MemberPolicySpend` summary table updated incrementally during batch ingestion so dashboard/ranking queries (`ORDER BY pct_used DESC`) hit indexed pre-aggregated rows on read replicas instead of scanning `ClaimVersion`.
- **Stateless API & Web**: Scale ECS Fargate API and Next.js tasks horizontally behind the ALB using CPU/request-count target tracking, with RDS Proxy for connection pooling.

## 5. Observability & Deployment
- **Observability**: OpenTelemetry traces (API → DB → Worker), structured JSON logs with `correlationId` and `uploadId` (no PHI), Prometheus/CloudWatch metrics for ingestion throughput, row-error rate, and alert-evaluation latency, with PagerDuty SLO alerts.
- **Deployment**: Blue/green or rolling ECS deployments via GitHub Actions OIDC → ECR immutable SHA tags → Terraform/ECS update, with automated pre-deploy `prisma migrate deploy` in a one-off Fargate migration task.

