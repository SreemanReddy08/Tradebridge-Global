# Deployment

> Nothing has been deployed. Terraform has not been applied to any AWS account. Applying requires explicit authorisation and a reviewed plan.

## Environments
`infrastructure/terraform/envs/{dev,staging,prod}` call the shared `modules/platform` module. Region default `ap-south-1` (Mumbai), CloudFront certificate in `us-east-1`.

## Topology
CloudFront (+WAF) → ALB (public subnets) → ECS Fargate services `web`, `admin`, `api`, `worker` (private subnets, ARM64, read-only root FS) → RDS PostgreSQL 17 (Multi-AZ in prod, via RDS Proxy) and ElastiCache Redis (TLS + auth) in isolated subnets; S3 for documents (private, SSE-KMS, versioned); Secrets Manager; CloudWatch logs/alarms; GuardDuty and AWS Backup in prod. Admin is served on its own hostname with a WAF IP allow-list.

## First-time steps (when authorised)
1. Create the state bucket + lock table; replace the placeholder backend values in each `envs/*/main.tf`.
2. Request ACM certificates (regional for ALB, us-east-1 for CloudFront) and set `domain_name`, `admin_domain_name`, `admin_allowed_cidrs`.
3. `terraform init && terraform plan -out plan` → review → `terraform apply plan`.
4. Build and push images (CI job `images`) to ECR; set image tags in tfvars.
5. Run `prisma migrate deploy` as a one-off ECS task, then seed reference data (the seed skips demo users and demo organisations when `NODE_ENV=production`).

## Runtime configuration
API: `DATABASE_SECRET` (RDS-managed secret JSON) + `DATABASE_HOST` (RDS Proxy endpoint), `REDIS_URL` (rediss://), `JWT_ACCESS_SECRET`, `MFA_ENCRYPTION_KEY`, `COOKIE_SECURE=true`, `CORS_ORIGINS`, `WEB_APP_URL`, `SWAGGER_ENABLED=false`. Worker: `REDIS_URL`, `SMTP_URL` (SES SMTP), `EMAIL_FROM`.

## Rollback
ECS deployment circuit breaker with rollback; migrations are expand/contract so the previous image keeps working; RDS PITR for data incidents.
