# ── ECS Fargate services behind an internal-facing ALB (fronted by CloudFront + WAF) ──
resource "aws_ecs_cluster" "this" {
  name = var.name
  setting {
    name  = "containerInsights"
    value = "enhanced"
  }
  tags = local.tags
}

resource "aws_cloudwatch_log_group" "svc" {
  for_each          = local.services
  name              = "/${var.name}/${each.key}"
  retention_in_days = local.is_prod ? 365 : 30
  kms_key_id        = aws_kms_key.data.arn
  tags              = local.tags
}

data "aws_iam_policy_document" "ecs_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}
resource "aws_iam_role" "execution" {
  name               = "${var.name}-ecs-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}
resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}
resource "aws_iam_role_policy" "execution_secrets" {
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["secretsmanager:GetSecretValue"], Resource = concat([for s in aws_secretsmanager_secret.app : s.arn], [aws_secretsmanager_secret.redis_url.arn, aws_db_instance.this.master_user_secret[0].secret_arn]) },
      { Effect = "Allow", Action = ["kms:Decrypt"], Resource = aws_kms_key.data.arn }
    ]
  })
}
# Task role for the API/worker: only the document bucket, nothing else.
resource "aws_iam_role" "task" {
  name               = "${var.name}-ecs-task"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}
resource "aws_iam_role_policy" "task" {
  role = aws_iam_role.task.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], Resource = "${aws_s3_bucket.documents.arn}/*" },
      { Effect = "Allow", Action = ["kms:GenerateDataKey", "kms:Decrypt"], Resource = aws_kms_key.data.arn }
    ]
  })
}

locals {
  common_secrets = [
    { name = "JWT_ACCESS_SECRET", valueFrom = aws_secretsmanager_secret.app["JWT_ACCESS_SECRET"].arn },
    { name = "MFA_ENCRYPTION_KEY", valueFrom = aws_secretsmanager_secret.app["MFA_ENCRYPTION_KEY"].arn },
    { name = "SMTP_URL", valueFrom = aws_secretsmanager_secret.app["SMTP_URL"].arn },
    { name = "REDIS_URL", valueFrom = aws_secretsmanager_secret.redis_url.arn },
  ]
  # DATABASE_URL is assembled at startup by the entrypoint from the RDS-managed secret
  # (username/password) and the RDS Proxy endpoint below; see documentation/deployment.md.
  api_env = [
    { name = "NODE_ENV", value = "production" },
    { name = "COOKIE_SECURE", value = "true" },
    { name = "SWAGGER_ENABLED", value = "false" },
    { name = "CORS_ORIGINS", value = "https://${var.domain_name},https://${var.admin_domain_name}" },
    { name = "WEB_APP_URL", value = "https://${var.domain_name}" },
    { name = "DATABASE_HOST", value = aws_db_proxy.this.endpoint },
    { name = "S3_BUCKET_DOCUMENTS", value = aws_s3_bucket.documents.bucket },
    { name = "OTEL_EXPORTER_OTLP_ENDPOINT", value = "http://localhost:4318" },
  ]
  task_defs = {
    api    = { port = 4000, cpu = 512, memory = 1024, env = local.api_env, secrets = concat(local.common_secrets, [{ name = "DATABASE_SECRET", valueFrom = aws_db_instance.this.master_user_secret[0].secret_arn }]) }
    worker = { port = 0, cpu = 256, memory = 512, env = local.api_env, secrets = local.common_secrets }
    web    = { port = 3000, cpu = 256, memory = 512, env = [{ name = "API_INTERNAL_URL", value = "http://api.${var.name}.local:4000" }], secrets = [] }
    admin  = { port = 3000, cpu = 256, memory = 512, env = [{ name = "API_INTERNAL_URL", value = "http://api.${var.name}.local:4000" }], secrets = [] }
  }
}

resource "aws_ecs_task_definition" "svc" {
  for_each                 = local.task_defs
  family                   = "${var.name}-${each.key}"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = each.value.cpu
  memory                   = each.value.memory
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = contains(["api", "worker"], each.key) ? aws_iam_role.task.arn : null
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }
  container_definitions = jsonencode([{
    name                   = each.key
    image                  = var.images[each.key]
    essential              = true
    readonlyRootFilesystem = true
    user                   = "app"
    portMappings           = each.value.port > 0 ? [{ containerPort = each.value.port, name = each.key }] : []
    environment            = each.value.env
    secrets                = each.value.secrets
    linuxParameters        = { initProcessEnabled = true }
    mountPoints            = []
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.svc[each.key].name
        "awslogs-region"        = var.region
        "awslogs-stream-prefix" = each.key
      }
    }
  }])
  tags = local.tags
}

resource "aws_service_discovery_private_dns_namespace" "this" {
  name = "${var.name}.local"
  vpc  = aws_vpc.this.id
}

resource "aws_ecs_service" "svc" {
  for_each               = local.task_defs
  name                   = each.key
  cluster                = aws_ecs_cluster.this.id
  task_definition        = aws_ecs_task_definition.svc[each.key].arn
  desired_count          = var.desired_counts[each.key]
  launch_type            = "FARGATE"
  enable_execute_command = false
  propagate_tags         = "SERVICE"
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  network_configuration {
    subnets          = [for s in aws_subnet.private : s.id]
    security_groups  = [aws_security_group.tasks.id]
    assign_public_ip = false
  }
  dynamic "load_balancer" {
    for_each = contains(["api", "web", "admin"], each.key) ? [1] : []
    content {
      target_group_arn = aws_lb_target_group.svc[each.key].arn
      container_name   = each.key
      container_port   = each.value.port
    }
  }
  dynamic "service_connect_configuration" {
    for_each = each.key == "api" ? [1] : []
    content {
      enabled   = true
      namespace = aws_service_discovery_private_dns_namespace.this.arn
      service {
        port_name = "api"
        client_alias {
          port     = 4000
          dns_name = "api.${var.name}.local"
        }
      }
    }
  }
  lifecycle {
    ignore_changes = [desired_count] # owned by autoscaling
  }
  tags = local.tags
}

# Target-tracking autoscaling on CPU for every service.
resource "aws_appautoscaling_target" "svc" {
  for_each           = local.task_defs
  max_capacity       = local.is_prod ? 20 : 3
  min_capacity       = var.desired_counts[each.key]
  resource_id        = "service/${aws_ecs_cluster.this.name}/${aws_ecs_service.svc[each.key].name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}
resource "aws_appautoscaling_policy" "cpu" {
  for_each           = aws_appautoscaling_target.svc
  name               = "${each.key}-cpu"
  policy_type        = "TargetTrackingScaling"
  resource_id        = each.value.resource_id
  scalable_dimension = each.value.scalable_dimension
  service_namespace  = each.value.service_namespace
  target_tracking_scaling_policy_configuration {
    target_value = 60
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
  }
}

# ── Application Load Balancer ──
# Internet-facing by design: it is the CloudFront origin. Its security group only
# admits the CloudFront origin-facing prefix list on 443, and WAF sits in front.
#trivy:ignore:AVD-AWS-0053
resource "aws_lb" "this" {
  name                       = var.name
  load_balancer_type         = "application"
  subnets                    = [for s in aws_subnet.public : s.id]
  security_groups            = [aws_security_group.alb.id]
  drop_invalid_header_fields = true
  enable_deletion_protection = local.is_prod
  tags                       = local.tags
}
resource "aws_lb_target_group" "svc" {
  for_each    = { api = 4000, web = 3000, admin = 3000 }
  name        = "${var.name}-${each.key}"
  port        = each.value
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = aws_vpc.this.id
  health_check {
    path    = each.key == "api" ? "/api/v1/health/ready" : "/"
    matcher = "200"
  }
  tags = local.tags
}
resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.this.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.alb_certificate_arn
  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.svc["web"].arn
  }
}
resource "aws_lb_listener_rule" "admin" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 10
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.svc["admin"].arn
  }
  condition {
    host_header {
      values = [var.admin_domain_name]
    }
  }
}
