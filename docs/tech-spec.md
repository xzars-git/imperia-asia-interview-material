# Tech Spec

Status: **v1 built** (sales page + Go API + admin). Items marked *later* were cut to keep v1 small.

## 1. Stack

| Part | Choice |
|---|---|
| Frontend | React + Vite + TypeScript, **MUI** for components, **Tailwind v4** for layout. Tailwind preflight is not loaded, and MUI styles sit in a CSS layer (`StyledEngineProvider enableCssLayer`), so Tailwind utilities win without conflicts |
| Backend | Go, standard `net/http` (method routing), one file `api/main.go` |
| Database | DynamoDB, one table `jeffer` (`pk`/`sk` strings: `LEAD` and `EVENT` partitions, time-ordered sort keys), provisioned 5/5 (Always Free) |
| Hosting | CloudFront: `/*` â†’ private S3 (OAC) with the React build; `/api/*` â†’ Lambda Function URL (Go, `provided.al2023`, arm64). Locally the same binary serves everything on :8080 against DynamoDB Local |

## 2. Repo layout

```
/index.html   v0 static demo (live on CloudFront)
/docs         PRD and this spec
/web          React: sales page (/) and admin (/admin)
/api          Go: main.go, main_test.go; React build goes to api/dist
```

## 3. Data (money in fils, 1 AED = 100 fils)

**products**: `sku` PK, `name`, `bottle_count`, `price_fils`, `compare_at_fils`, `badge`, `perks` (`|`-separated), `active`, `sort_order`. Seeded with the 3 packs on first start.

**leads**: `id`, `full_name`, `whatsapp`, `emirate`, `business_type`, `status` (NEW/CONTACTED/WON/LOST), `notes`, `utm_source`, `utm_campaign`, `created_at`

**events**: `id`, `session_id`, `event` (page_view / wa_click / lead_submit), `cta_id`, `utm_source`, `utm_campaign`, `created_at`. No personal data in events.

*Later:* `orders` (staff order log, needed for revenue numbers).

## 4. API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/products` | â€“ | Active packs (cached 60 s) |
| POST | `/api/leads` | â€“ | Reseller form, validated on the server |
| POST | `/api/events` | â€“ | Tracking |
| POST | `/api/admin/login` | â€“ | Password â†’ HttpOnly session cookie |
| GET | `/api/admin/dashboard?days=7&factor=1` | admin | KPIs, by-source table, next-week projection |
| GET | `/api/admin/leads` | admin | Lead list |
| PATCH | `/api/admin/leads/{id}` | admin | Update status/notes |

*Later:* order log API, product editor API.

## 5. Projection

`next week = average of the last 4 full weeks Ã— seasonal factor`, for WhatsApp clicks and leads. Fewer than 2 full weeks of data â†’ "Not enough data".

## 6. Security (in v1)

- Server-side validation (name length, phone `^\+?[0-9]{8,15}$`, emirate and business type lists)
- Rate limit: 30 POSTs per minute per IP (in memory, per Lambda instance)
- Admin: one password from the `ADMIN_PASSWORD` env var, constant-time compare, HMAC-signed session token in an HttpOnly, SameSite=Strict cookie (12 h)
- Same origin for page and API, so no CORS is needed
- Privacy notice on the reseller form, and no personal data in events

## 7. Known limits / next steps

- The Lambda runs with a broad existing role (PowerUserAccess). Production: a least-privilege role with only `PutItem`, `Query`, `UpdateItem` on the table.
- Rate limiting is per Lambda instance; add AWS WAF rate-based rules if the forms get abused.
- Admin sessions are stateless HMAC-signed cookies (12 h), so they survive Lambda cold starts.
