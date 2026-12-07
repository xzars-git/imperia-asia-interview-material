# Legacy: v1–v3 on AWS

The earlier versions ran on CloudFront → private S3 (React build) and `/api/*` → a Go Lambda Function URL → DynamoDB (table `jeffer`).

- `api/`: the Go API (orders, leads, products, admin dashboard, rate limit). It embeds a `dist/` folder, so copy a web build into `legacy/api/dist` before `go build`.
- `e2e.ps1`: end-to-end checks against a running API (`-Base`, `-Write`, `-RateLimit`).
- `tech-spec.md`: the v2 tech spec. `v0-index.html`: the first static page.

v4 replaced all of this with a frontend-only prototype. Delete the AWS resources (CloudFront distribution, Lambda, DynamoDB table, S3 bucket) when the old URL is no longer needed.
