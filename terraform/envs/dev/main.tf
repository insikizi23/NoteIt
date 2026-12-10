data "aws_caller_identity" "me" {}

locals {
  function_name = "noteit-api"
}

module "database" {
  source = "../../modules/database"
}

module "registry" {
  source               = "../../modules/registry"
  github_repo          = var.github_repo
  github_immutable_sub = var.github_immutable_sub
  function_name        = local.function_name
  state_bucket         = var.state_bucket
  create_oidc_provider = var.create_oidc_provider
}

module "auth" {
  source        = "../../modules/auth"
  callback_urls = ["https://${var.extension_id}.chromiumapp.org/"]
  domain_prefix = "noteit-${data.aws_caller_identity.me.account_id}"
}

module "api" {
  source        = "../../modules/api"
  function_name = local.function_name
  image_uri     = "${module.registry.repository_url}:latest"
  table_name    = module.database.table_name
  table_arn     = module.database.table_arn
  user_pool_arn = module.auth.user_pool_arn
}

module "site" {
  source         = "../../modules/site"
  domain_name    = var.domain_name
  hosted_zone_id = var.hosted_zone_id
  providers      = { aws.us_east_1 = aws.us_east_1 }
}

module "alarms" {
  source        = "../../modules/alarms"
  function_name = module.api.function_name
  api_name      = module.api.api_name
  alert_email   = var.alert_email
}
