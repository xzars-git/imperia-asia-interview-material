# PRD: Jeffer Dates Drink UAE Sales Page

> Concept work by Arsenius Purbandono for an interview. Not affiliated with or endorsed by Imperia Asia. All prices and numbers are samples.

Tech details: [tech-spec.md](tech-spec.md)

## 1. Problem

Jeffer Dates Drink is new in the UAE. The Dubai office needs one page that:

1. turns ad and social traffic into **WhatsApp orders** (how UAE buyers like to order),
2. collects **reseller leads**,
3. shows **which campaigns work** and a simple **sales projection**.

## 2. Principle: small and fit for purpose

Orders are closed on WhatsApp by the sales team. The page doesn't need a cart, a payment gateway or a courier API. These are left out on purpose and can be added later if the volume needs them.

## 3. Features (v1)

### Public sales page
| # | Feature | Detail |
|---|---|---|
| 1 | Product packs | Loaded from the API: name, price (AED), strike-through price, badge, active on/off |
| 2 | WhatsApp order buttons | Open `wa.me/<office number>` with a message that names the pack and campaign |
| 3 | Reseller form | Name, WhatsApp number, emirate, business type, then saved to the database |
| 4 | Click tracking | Page views and button clicks, with UTM source/campaign |
| 5 | Content | Hero, benefits, FAQ, floating WhatsApp button, mobile first |

### Admin (one login)
| # | Feature | Detail |
|---|---|---|
| 6 | Dashboard | Last 7/30 days: visits, WhatsApp clicks, click rate, leads, orders, revenue, top campaigns |
| 7 | Leads | List + status `NEW → CONTACTED → WON / LOST` + notes |
| 8 | Order log *(later)* | Sales staff log each WhatsApp order in 10 seconds: pack, qty, emirate, source. This gives real revenue numbers |
| 9 | Products editor *(later)* | Edit price, promo price, badge, active. In v1, packs are seeded in the database |
| 10 | Projection | Next week of WhatsApp clicks and leads (see §5); revenue once the order log exists |

Built in v1: features 1–7 and 10. Features 8–9 were cut to keep the first version small.

## 4. KPIs

| KPI | Sample target |
|---|---|
| Visit → WhatsApp click | ≥ 8% |
| WhatsApp click → logged order | ≥ 30% |
| Reseller leads / month | 30 |
| Share of Family Box or bigger | ≥ 40% |

## 5. Projection (simple and explainable)

```
next_week = average(last 4 weeks) × seasonal_factor
seasonal_factor = 1.0 normally, set by admin (e.g. 1.8 for Ramadan weeks)
```
Fewer than 2 weeks of data → show "Not enough data".

## 6. Out of scope (v1)

Online payment, cart/checkout, courier rates, vouchers, multiple admin roles, Arabic version. Add them only when WhatsApp ordering can't keep up.

## 7. Release plan

| Phase | Content |
|---|---|
| v0 (now) | Static `index.html` on S3 + CloudFront |
| v1 | React page + Go API + admin (features 1–10) |
| v2 (if needed) | Arabic, online payment, WhatsApp Business API |
