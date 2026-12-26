variable "aws_region" {
  description = "AWS region for deployment"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Project prefix for resource naming"
  type        = string
  default     = "stoploss-monitor"
}

variable "environment" {
  description = "Deployment environment (dev, staging, prod)"
  type        = string
  default     = "staging"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.20.0.0/16"
}

variable "db_instance_class" {
  description = "RDS PostgreSQL instance class"
  type        = string
  default     = "db.t4g.micro"
}

variable "db_name" {
  description = "PostgreSQL database name"
  type        = string
  default     = "stoploss_monitor"
}

variable "db_username" {
  description = "PostgreSQL master username"
  type        = string
  default     = "stoploss_admin"
}

variable "db_multi_az" {
  description = "Enable Multi-AZ for RDS PostgreSQL"
  type        = bool
  default     = false
}

variable "api_cpu" {
  description = "Fargate CPU units for API task"
  type        = number
  default     = 512
}

variable "api_memory" {
  description = "Fargate memory (MiB) for API task"
  type        = number
  default     = 1024
}

variable "web_cpu" {
  description = "Fargate CPU units for Web task"
  type        = number
  default     = 256
}

variable "web_memory" {
  description = "Fargate memory (MiB) for Web task"
  type        = number
  default     = 512
}
