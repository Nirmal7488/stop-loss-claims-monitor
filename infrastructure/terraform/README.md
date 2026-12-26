# Terraform AWS Foundation

Provisions the baseline AWS infrastructure for the Stop-Loss Claims Monitor:
- **VPC & Networking**: Public subnets (ALB + NAT Gateway) and private subnets (ECS Fargate + RDS).
- **Compute**: ECS Fargate cluster with separate `api` (NestJS) and `web` (Next.js) services behind an Application Load Balancer routing `/api/*` to the backend.
- **Database**: Private RDS PostgreSQL 16 instance encrypted with KMS.
- **Registry & Secrets**: ECR repositories with push-time scanning and AWS Secrets Manager for DB/JWT secrets.

## Pre-Production Review Checklist
1. **TLS / HTTPS**: Add an ACM certificate and HTTPS listener (port 443) with HTTP→HTTPS redirect on the ALB.
2. **IAM Least Privilege**: Attach an explicit Secrets Manager `GetSecretValue` policy to the ECS task execution role for `aws_secretsmanager_secret.app_secrets`.
3. **Remote State**: Configure an S3 + DynamoDB Terraform backend instead of local state.
4. **High Availability**: Set `db_multi_az = true` and `desired_count >= 2` with autoscaling for production.
5. **Image Pinning**: Replace `:latest` image tags with immutable Git SHA tags from CI.
