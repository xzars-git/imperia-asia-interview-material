# Tech Spec

## 1. Stack

| Part | Choice |
|---|---|
| Frontend | React + Vite + TypeScript, **MUI** for components (forms, tables, charts with MUI X Charts) + **Tailwind** for layout. Set Tailwind `preflight: false` and use MUI `StyledEngineProvider injectFirst` so they don't conflict |
| Backend | Go, standard `net/http` (Go 1.22 routing), `pgx` for Postgres |
| Database | PostgreSQL (4 tables) |
| Hosting | AWS: S3 + CloudFront (frontend), API Gateway + Lambda (Go) |

## 2. Repo layout

```
/index.html   v0 static demo
/docs         this folder
/web          React: sales page (/) and admin (/admin)
/api          Go: main.go, handlers, SQL, migrations
```

## 3. Data (money in fils, 1 AED = 100 fils)

**products**: `sku` PK, `name`, `bottle_count`, `price_fils`, `compare_at_fils` (null), `badge` (null), `image_url`, `active`, `sort_order`

**leads**: `id`, `full_name`, `whatsapp`, `emirate`, `business_type`, `status` (NEW/CONTACTED/WON/LOST), `notes`, `utm_source`, `utm_campaign`, `created_at`

**orders** (logged by staff): `id`, `sku`, `qty`, `total_fils`, `emirate`, `utm_source`, `utm_campaign`, `created_at`

**events**: `id`, `session_id`, `event` (page_view / wa_click / lead_submit), `cta_id`, `utm_source`, `utm_campaign`, `created_at`. No personal data in events.

Indexes: `created_at` on leads, orders and events.

## 4. API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/products` | – | Active packs |
| POST | `/api/leads` | – | Reseller form |
| POST | `/api/events` | – | Tracking |
| POST | `/api/admin/login` | – | Password → session cookie |
| GET | `/api/admin/dashboard?days=7` | admin | KPI numbers |
| GET | `/api/admin/projection?factor=1.0` | admin | 4-week forecast |
| GET/PATCH | `/api/admin/leads` | admin | List, update status/notes |
| GET/POST | `/api/admin/orders` | admin | Order log |
| GET/PATCH | `/api/admin/products` | admin | Edit packs |

## 5. AWS

```
Browser ─HTTPS─► CloudFront ─► S3 (private, OAC)          React build
                     └─ /api/* ─► API Gateway ─► Lambda (Go) ─► Postgres
```

- Lambda: `GOOS=linux GOARCH=arm64`, runtime `provided.al2023`. Low traffic fits the free tier.
- Postgres: Neon free tier, or RDS `db.t4g.micro` (free 12 months on new accounts, otherwise about USD 15/month). ⚠️ Check the cost first.
- Secrets (DB URL, admin password hash) in SSM Parameter Store, not in the repo.

## 6. Must-haves (small but not skippable)

- HTTPS only
- One admin account, bcrypt password hash, HttpOnly session cookie
- Rate limit on `/api/leads` and `/api/events` (API Gateway throttling)
- CORS: only the site's own origin
- Validate input on the server (phone format, emirate list)
- Privacy notice on the form, and no personal data in logs or URLs
