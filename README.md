# NoteIt
Chrome Note-Taking Extension For Youtube 

## Diagram
<img width="1146" height="839" alt="Untitled-2026-12-09-1429 excalidraw" src="https://github.com/user-attachments/assets/f1f17e03-4280-4053-8e68-3f3fdb7a51f0" />
https://excalidraw.com/#json=T7axQuY9Du64cmPKCCexh,M0ro5pxrhPI9YksrdEzLHA

## Backend

- `backend/` Node 22 Lambda (container image) that serves the Tier 1 routes. `cd backend && npm test`.
- `terraform/` all AWS resources. `bootstrap/` makes the state bucket, `envs/dev/` is the stack.
- `site/` static landing page, served from S3 through CloudFront.

### Deploy from a fresh clone

Use an IAM user (not root) and run everything with `AWS_PROFILE=<profile>`. If Terraform cannot find credentials after `aws login`, run `eval "$(aws configure export-credentials --format env)"` first.

1. `cd terraform/bootstrap && terraform init && terraform apply`. Note the `state_bucket` output. Its state file stays local and is gitignored.
2. In `terraform/envs/dev`, copy `backend.hcl.example` to `backend.hcl` and `terraform.tfvars.example` to `terraform.tfvars`, then fill them in (`state_bucket`, `extension_id`, `alert_email`). If the account already has a GitHub OIDC provider, add `create_oidc_provider = false`. Both files are gitignored.
3. `terraform init -backend-config=backend.hcl`, then `terraform apply -target=module.registry` (ECR and the GitHub roles).
4. Push the first image by hand (the Lambda cannot be created without one). Docker must be running:
   ```
   ECR=<account-id>.dkr.ecr.us-east-1.amazonaws.com
   aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin $ECR
   docker build --provenance=false -t $ECR/noteit-api:latest backend
   docker push $ECR/noteit-api:latest
   ```
5. `terraform apply` for the rest (CloudFront takes about 5 minutes), then `terraform output`.
6. Confirm the SNS subscription email, and create test users:
   `aws cognito-idp admin-create-user ... --message-action SUPPRESS`, then `admin-set-user-password ... --permanent`.
   Get an ID token with `aws cognito-idp initiate-auth --auth-flow USER_PASSWORD_AUTH`.
7. In GitHub, add repository **variables** `PUSH_ROLE_ARN`, `PLAN_ROLE_ARN`, `STATE_BUCKET`, `EXTENSION_ID`, `ALERT_EMAIL` so the workflows can run.

The API URL and Cognito values for the extension come from `terraform output`.
A new Chrome extension for note-taking on YouTube. Developed by Moving Company.

# Overview
NoteIt allows users to create timestamped notes on videos and share them with others. When the video plays, the notes will pop up over the video. 

By seeing your notes overlay a video, dancers and singers can practice more efficiently, and a teacher can now assign an online tutorial to their class while emphasizing important sections. 

Currently, NoteIt's functionality only supports YouTube videos on Chrome, with plans to support more websites and browsers in the future.

# Moving Company
David Shi - dzs19@pitt.edu

Insiah Kizilbash - ink27@pitt.edu
