variable "region" {
  type    = string
  default = "us-east-1"
}
variable "github_repo" {
  type    = string
  default = "insikizi23/NoteIt"
}
variable "state_bucket" {
  type        = string
  description = "Bucket created by terraform/bootstrap"
}
variable "extension_id" {
  type        = string
  description = "Chrome extension ID (David has it). Used for the Cognito callback URL."
}
variable "alert_email" {
  type        = string
  description = "Where CloudWatch alarms are emailed"
}
variable "create_oidc_provider" {
  type    = bool
  default = true
}
variable "domain_name" {
  type    = string
  default = ""
}
variable "hosted_zone_id" {
  type    = string
  default = ""
}
