# Jeffer Dates Drink â€“ UAE Sales Page (Concept Demo)

Concept work by Arsenius Purbandono for an interview. Not affiliated with or endorsed by Imperia Asia. Prices are samples.

- **v0 (live):** static `index.html` on S3 + CloudFront â†’ https://d1m216n1vy3ba3.cloudfront.net
- **v1:** React (MUI + Tailwind) sales page and admin, served by a Go API with SQLite â†’ see [docs/](docs/)

## Architecture (v1)

```
Browser ─HTTPS─► CloudFront ─┬─ /*      ─► S3 (private, OAC): React build
                             └─ /api/*  ─► Lambda Function URL (Go, arm64) ─► DynamoDB table "jeffer"
```

All inside the AWS Always Free tier at demo traffic (DynamoDB in provisioned mode, 5 RCU / 5 WCU).

## Run locally

Needs Node 20+, Go 1.22+ and DynamoDB Local (Java) on port 8000 with a table `jeffer` (keys `pk`, `sk`, both strings).

```bash
cd web && npm install && npm run build   # builds into api/dist
cd ../api && DYNAMO_ENDPOINT=http://localhost:8000 AWS_REGION=us-east-1 AWS_ACCESS_KEY_ID=local AWS_SECRET_ACCESS_KEY=local ADMIN_PASSWORD=change-me go run .
```

Open http://localhost:8080 and http://localhost:8080/admin.

## Build for Lambda

```bash
cd api
GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -tags lambda.norpc -ldflags="-s -w" -o ../deploy/bootstrap .
go run github.com/aws/aws-lambda-go/cmd/build-lambda-zip@v1.49.0 -o ../deploy/function.zip ../deploy/bootstrap
```

Lambda: runtime `provided.al2023`, arm64, env `TABLE_NAME`, `ADMIN_PASSWORD`. Upload `api/dist/*` to the S3 bucket.

## Test

```bash
cd api && go test .
```
