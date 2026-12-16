variable "name" {
  description = "Environment name prefix, e.g. tradebridge-prod"
  type        = string
}
variable "environment" {
  type = string
  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be dev, staging or prod"
  }
}
variable "region" { type = string }
variable "vpc_cidr" { type = string }
variable "azs" { type = list(string) }
variable "domain_name" {
  description = "Public hostname for the web app, e.g. app.tradebridge.example"
  type        = string
}
variable "admin_domain_name" { type = string }
variable "admin_allowed_cidrs" {
  description = "Office/VPN CIDRs allowed to reach the admin portal (WAF IP set)"
  type        = list(string)
}
variable "db_instance_class" { type = string }
variable "db_multi_az" { type = bool }
variable "db_backup_retention_days" { type = number }
variable "redis_node_type" { type = string }
variable "images" {
  description = "Container image URIs (ECR) per service"
  type        = object({ api = string, web = string, admin = string, worker = string })
}
variable "desired_counts" {
  type = object({ api = number, web = number, admin = number, worker = number })
}
variable "certificate_arn" {
  description = "ACM certificate (us-east-1 for CloudFront) covering domain_name and admin_domain_name"
  type        = string
}
variable "alb_certificate_arn" { type = string }
