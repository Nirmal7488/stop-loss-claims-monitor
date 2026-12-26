resource "random_password" "db_password" {
  length           = 32
  special          = true
  override_special = "!#$%&*()-_=+[]{}<>:?"
}

resource "random_password" "jwt_secret" {
  length  = 48
  special = false
}

resource "aws_kms_key" "secrets" {
  description             = "KMS key for Stop-Loss Claims Monitor secrets and RDS encryption"
  deletion_window_in_days = 7
  enable_key_rotation     = true
}

resource "aws_secretsmanager_secret" "app_secrets" {
  name       = "${var.project_name}/${var.environment}/app-secrets"
  kms_key_id = aws_kms_key.secrets.arn
}

resource "aws_secretsmanager_secret_version" "app_secrets" {
  secret_id = aws_secretsmanager_secret.app_secrets.id
  secret_string = jsonencode({
    DB_USERNAME  = var.db_username
    DB_PASSWORD  = random_password.db_password.result
    JWT_SECRET   = random_password.jwt_secret.result
    DATABASE_URL = "postgresql://${var.db_username}:${random_password.db_password.result}@${aws_db_instance.postgres.endpoint}/${var.db_name}?sslmode=require"
  })
}
