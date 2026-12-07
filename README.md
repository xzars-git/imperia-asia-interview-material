# Jeffer Dates Drink UAE: storefront prototype (concept demo)

Concept work by Arsenius Purbandono for an interview. Not affiliated with or endorsed by Imperia Asia. Prices, reviews and orders are samples.

- **v4 (this):** frontend-only storefront on Vercel. Vite + React + TypeScript + Tailwind, GSAP for the hero. MUI only in the lazy-loaded admin.
- **Product doc:** [docs/prd.md](docs/prd.md) · **Design:** [DESIGN.md](DESIGN.md)
- **v1–v3 (AWS: CloudFront + S3 + Go Lambda + DynamoDB):** kept in [legacy/](legacy/) for reference.

## What it does

Home with the Maghrib scroll hero, shop with filters and sort, product pages with pack sizes and sample reviews, cart with vouchers (`IFTAR10`, `FREESHIP`, `RAMADAN25`), a 3-step checkout, order tracking, wishlist, account, a reseller page with trade prices, and a designed 404.

There is no backend. Everything is stored in the visitor's browser (`localStorage`, memory if blocked) and seeded with 30 days of sample traffic, so the admin (`/admin`, demo password `jeffer-demo`) shows a funnel, UTM attribution, voucher use and a projection from the first visit.

## Run

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm run build      # dist/: one HTML file per page, 404.html and sitemap.xml
```

## Deploy (Vercel)

Project root: `web`. `vercel.json` sets the build command and `dist` output; `cleanUrls` serves `/shop` from `shop.html`, and unknown URLs get `404.html` with a real 404 status. No rewrites needed.

```bash
cd web
npx vercel          # preview
npx vercel --prod   # production
```

If the production domain is not `jeffer-uae.vercel.app`, change `SITE` in `web/scripts/pages.mjs`, the URLs in `web/index.html` and `web/public/robots.txt`.
