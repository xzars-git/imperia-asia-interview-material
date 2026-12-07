# Jeffer Dates Drink – UAE Sales Page (Concept Demo)

Concept work by Arsenius Purbandono for an interview. Not affiliated with or endorsed by Imperia Asia. Prices are samples.

- **v0 (live):** static `index.html` on S3 + CloudFront → https://d1m216n1vy3ba3.cloudfront.net
- **v1:** React (MUI + Tailwind) sales page and admin, served by a Go API with SQLite → see [docs/](docs/)

## Run v1 locally

Needs Node 20+ and Go 1.22+.

```bash
cd web && npm install && npm run build   # builds into api/dist
cd ../api && ADMIN_PASSWORD=change-me go run .
```

Open http://localhost:8080 (sales page) and http://localhost:8080/admin (dashboard).

For frontend development with hot reload, keep the Go server running and run `npm run dev` in `web` (it proxies `/api` to port 8080).

Optional: set `VITE_WA_NUMBER=9715XXXXXXXX` before `npm run build` so the WhatsApp buttons open a real chat.

## Test

```bash
cd api && go test .
```
