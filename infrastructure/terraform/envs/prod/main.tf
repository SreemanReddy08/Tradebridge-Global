# prod environment. Applying this creates billable AWS resources: run only with explicit authorisation.
terraform {
  required_version = ">= 1.9"
  backend "s3" {
    bucket       = "REPLACE-tradebridge-tfstate"
    key          = "prod/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = var.region
  default_tags { tags = { Project = "tradebridge", Environment = "prod" } }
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

  name                     = "tradebridge-prod"
  environment              = "prod"
  region                   = var.region
  vpc_cidr                 = "10.30.0.0/16"
  azs                      = ["ap-south-1a", "ap-south-1b", "ap-south-1c"]
  domain_name              = "app.tradebridge.example"
  admin_domain_name        = "admin.tradebridge.example"
  admin_allowed_cidrs      = var.admin_allowed_cidrs
  db_instance_class        = "db.r7g.large"
  db_multi_az              = true
  db_backup_retention_days = 35
  redis_node_type          = "cache.r7g.large"
  images                   = var.images
  desired_counts           = { api = 3, web = 3, admin = 2, worker = 2 }
  certificate_arn          = var.certificate_arn
  alb_certificate_arn      = var.alb_certificate_arn
}

output "cloudfront_domain" { value = module.platform.cloudfront_domain }
