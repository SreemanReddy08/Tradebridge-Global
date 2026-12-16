
locals {
  tags     = { Project = "tradebridge", Environment = var.environment, ManagedBy = "terraform" }
  is_prod  = var.environment == "prod"
  services = { api = 4000, web = 3000, admin = 3000, worker = 0 }
}

data "aws_caller_identity" "current" {}

# ── Encryption keys ─────────────────────────────────────────────
resource "aws_kms_key" "data" {
  description             = "${var.name} data at rest (RDS, S3 documents, Secrets, ElastiCache)"
  enable_key_rotation     = true
  deletion_window_in_days = 30
  tags                    = local.tags
}
resource "aws_kms_alias" "data" {
  name          = "alias/${var.name}-data"
  target_key_id = aws_kms_key.data.id
}
