output "alb_dns_name" {
  description = "Public DNS name of the Application Load Balancer"
  value       = aws_lb.main.dns_name
}

output "api_ecr_repository_url" {
  description = "ECR repository URL for the NestJS API image"
  value       = aws_ecr_repository.api.repository_url
}

output "web_ecr_repository_url" {
  description = "ECR repository URL for the Next.js Web image"
  value       = aws_ecr_repository.web.repository_url
}

output "rds_endpoint" {
  description = "Private RDS PostgreSQL endpoint"
  value       = aws_db_instance.postgres.endpoint
}

output "secrets_manager_arn" {
  description = "Secrets Manager ARN holding database and JWT secrets"
  value       = aws_secretsmanager_secret.app_secrets.arn
}

