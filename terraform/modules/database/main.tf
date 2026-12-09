resource "aws_dynamodb_table" "noteit" {
  name         = "noteit"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "PK"
  range_key    = "SK"

  attribute {
    name = "PK"
    type = "S"
  }
  attribute {
    name = "SK"
    type = "S"
  }

  point_in_time_recovery { enabled = true }
  server_side_encryption { enabled = true }
}

output "table_name" { value = aws_dynamodb_table.noteit.name }
output "table_arn" { value = aws_dynamodb_table.noteit.arn }
