output "cloudfront_domain" { value = aws_cloudfront_distribution.this.domain_name }
output "alb_dns" { value = aws_lb.this.dns_name }
output "db_proxy_endpoint" { value = aws_db_proxy.this.endpoint }
output "documents_bucket" { value = aws_s3_bucket.documents.bucket }
output "ecs_cluster" { value = aws_ecs_cluster.this.name }
