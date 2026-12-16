# staging environment. Applying this creates billable AWS resources: run only with explicit authorisation.
terraform {
  required_version = ">= 1.9"
  backend "s3" {
    bucket       = "REPLACE-tradebridge-tfstate"
    key          = "staging/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = var.region
  default_tags { tags = { Project = "tradebridge", Environment = "staging" } }
}
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
}

variable "region" { default = "ap-south-1" }
variable "images" { type = object({ api = string, web = string, admin = string, worker = string }) }
variable "certificate_arn" { type = string }
variable "alb_certificate_arn" { type = string }
variable "admin_allowed_cidrs" { type = list(string) }

module "platform" {
  source    = "../../modules/platform"
  providers = { aws = aws, aws.us_east_1 = aws.us_east_1 }

  name                     = "tradebridge-staging"
  environment              = "staging"
  region                   = var.region
  vpc_cidr                 = "10.20.0.0/16"
  azs                      = ["ap-south-1a", "ap-south-1b"]
  domain_name              = "staging.tradebridge.example"
  admin_domain_name        = "admin-staging.tradebridge.example"
  admin_allowed_cidrs      = var.admin_allowed_cidrs
  db_instance_class        = "db.t4g.medium"
  db_multi_az              = false
  db_backup_retention_days = 7
  redis_node_type          = "cache.t4g.small"
  images                   = var.images
  desired_counts           = { api = 1, web = 1, admin = 1, worker = 1 }
  certificate_arn          = var.certificate_arn
  alb_certificate_arn      = var.alb_certificate_arn
}

output "cloudfront_domain" { value = module.platform.cloudfront_domain }
