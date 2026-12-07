# Jeffer Dates Drink UAE Storefront v4 PRD (frontend-only prototype)

Status: Draft for approval · Owner: Arsenius Purbandono · Date: 2026-12-07
Replaces the v1 PRD (WhatsApp-only sales page). The old version is in git history.
Legend: 🔶 Assumption (plausible, not validated) · 🔵 Open Question (needs a decision)

> Concept work for an interview. Not affiliated with or endorsed by Imperia Asia. All prices, reviews and numbers are samples.

---

## 1. Executive Summary

We are turning the Jeffer storefront into a **frontend-only prototype** for UAE iftar buyers and resellers. It will run on Vercel with mock data and browser storage. The goal is to show an Imperia Asia recruiter a **rich, believable e-commerce funnel**, plus the marketing thinking behind it: promos, attribution, KPIs and a projection. The prototype must be clickable from the first visit to a tracked order in under 2 minutes, and the admin dashboard must show that journey as funnel and UTM data.

## 2. Problem Statement

**Who has this problem?**
1. The recruiter or hiring manager who reviews my Digital Marketer application.
2. Inside the story: UAE households buying for iftar, and small resellers.

**What is the problem?**
- The current demo depends on AWS (Lambda + DynamoDB + CloudFront). It is costly to keep running and fragile: the WAF needs a User-Agent, and the CloudFront 403 rule hides real 404s.
- The demo is too thin for a retail role. It has one page, three packs, no product detail, no search, no promos and no checkout flow. The audit flagged "thin content".
- The marketing value (funnel, attribution, offers) is hidden behind an admin login on the live backend.

**Why is it painful?**
- Recruiter impact: they get a few minutes per candidate. A thin page does not prove e-commerce or growth skills. 🔶
- My impact: the AWS stack can fail or cost money during the interview window.

**Evidence**
- The QA audit on 2026-12-07 reported "only 19 words of visible text (thin content)".
- The reference sites (Sports Station ID, New Balance ID) show what a "complete" retail experience means to a regional retail recruiter: category navigation, filters, product detail, wishlist, vouchers. 🔶 that this is the recruiter's benchmark.

## 3. Target Users & Personas

**Primary: Recruiter "Rina" (demo viewer)**
- Hiring manager or recruiter for a Digital Marketer role in Dubai.
- Goals: judge in under 5 minutes whether I understand e-commerce, funnels and campaign measurement.
- Behaviour: opens the link on a phone or laptop and clicks the main path. 🔶 She will follow a "demo guide" if one is visible.

**Inside the story: Iftar buyer "Fatima"**
- Dubai or Sharjah household, buys before and during Ramadan, mostly on mobile.
- Goals: a quick, trusted order for iftar and gifting, cash on delivery.
- Pains: unclear delivery times, hidden fees, slow checkout.

**Inside the story: Reseller "Omar"**
- Grocery or café owner who wants wholesale cartons.
- Goal: get a price list and a contact fast.

**Jobs to be done**
- Rina: "When I review a marketing candidate, I want to see a working funnel and the numbers behind it, so I can judge real skill, not slides."
- Fatima: "When Ramadan is near, I want to stock a trusted date drink quickly, so iftar is ready without a shop trip."
- Omar: "When I add a new product to my shelf, I want clear margins and minimum order sizes, so I can decide in one call."

## 4. Strategic Context

- **Personal goal:** win the Imperia Asia Digital Marketer role (interview 2026-12-08, 15:00 WIB).
- **Business story:** Jeffer (made in Malaysia by Imperia Asia International) entering the UAE in time for Ramadan 2027 (about mid-February 2027). 🔶 for the date.
- **Why now:** the interview is tomorrow, and the AWS demo has ongoing cost and risk.
- **Market sizing:** out of scope. 🔵 Should the admin show a simple TAM/SAM/SOM card for the UAE?

## 5. Solution Overview

A static Vite + React SPA on Vercel. All data comes from `src/data/*.ts` (products, reviews, vouchers, seed orders). All state lives in a small localStorage store (cart, wishlist, recently viewed, orders, leads, events, admin edits). It keeps the v3 art direction from DESIGN.md: the "fast ends at Maghrib" concept, the dark palette and the Archivo type.

**Main flow (the 2-minute demo path)**
Landing with a UTM link → Home (Maghrib hero, promo strip) → Shop (filters, sort) → Product detail (pack variant, reviews) → Add to cart (drawer, voucher) → Checkout (3 steps) → Confirmation (order ID) → Track order → Admin (the same order appears, the funnel moves).

**Feature set**
- Discovery: category landing, a menu (simple mega menu), search with suggestions, filters (pack size, use case, price) and sort.
- Product: detail page with a gallery, pack-size variants, a reviews summary and list (sample), related products, quick view from the grid.
- Retention hooks: wishlist, recently viewed.
- Offers: promo banner, voucher codes (for example `IFTAR10`, `FREESHIP`), a "build your iftar box" bundle builder.
- Conversion: cart drawer, 3-step mock checkout (details → delivery slot → payment: COD or card link), confirmation.
- Post-purchase: order tracking timeline, a mock account (orders, addresses, wishlist).
- B2B: reseller page with the form (lead goes to localStorage).
- Admin (`/admin`, demo password shown on the page): KPIs, a funnel chart, a UTM/source table, the projection from v1, orders with a status change, leads, product edits, and a "Reset demo data" button.
- Demo guide: a small dismissible "Recruiter tour" panel with the 5 steps and sample UTM links.

## 6. Success Metrics

**Primary metric:** a viewer can complete the demo path (visit → order → see it in admin) **in under 2 minutes without help**. Target: 3 of 3 test runs (me plus 2 friends). 🔶

**Secondary metrics (shown in the prototype's admin from the event log)**
- Funnel: view → product view → add to cart → checkout start → order (conversion % per step).
- AOV, voucher usage rate, revenue by UTM source, share of Family Box or bigger (v1 target ≥ 40%).

**Quality metrics (from the /awwwards QA)**
- Mobile LCP < 2.5 s, CLS < 0.05, 0 serious axe issues, 0 audit FAILs.
- Lighthouse performance ≥ 90 on mobile. 🔶 that this is reachable with MUI removed from the storefront.

**Guardrails**
- No real payment form, and no personal data leaves the browser.
- Everything that is a placeholder (prices, reviews, photos) is labelled as a sample.

## 7. User Stories & Requirements

**Epic hypothesis:** We believe a rich, backend-free storefront with a visible funnel dashboard will convince a retail recruiter that I can run e-commerce growth. We will know it works when test viewers finish the demo path in under 2 minutes and can explain the funnel numbers afterwards.

**S1 Browse and filter (Must)**
As a buyer, I want to filter packs by size and use case and sort by price, so I find the right pack fast.
- [ ] Filters update the grid and the URL query (shareable).
- [ ] Sort: featured, price low→high, price high→low.
- [ ] An empty result shows a "clear filters" action.

**S2 Product detail (Must)**
As a buyer, I want a product page with variants and reviews, so I trust what I buy.
- [ ] Route `/p/:slug` with a gallery, variant selector, price per bottle, savings badge.
- [ ] Reviews summary (average and count) and 3+ sample reviews marked "sample".
- [ ] Related products row; the page is added to "recently viewed".

**S3 Cart and vouchers (Must)**
As a buyer, I want to change quantities and apply a voucher, so I see my real total.
- [ ] The cart drawer persists across reloads (localStorage).
- [ ] Valid code: a discount line appears. Invalid code: an inline error. One code per order.
- [ ] A free-delivery threshold with a progress message ("AED X to free delivery").

**S4 Checkout (Must)**
As a buyer, I want a short checkout with a delivery time choice, so ordering feels easy.
- [ ] 3 steps: contact (name, UAE mobile +971 validation), delivery (emirate, area, slot before Maghrib), payment (COD or card link, mock).
- [ ] Submitting creates an order `JD-XXXXXX` with status "Placed", clears the cart, and logs an `order` event with the UTM.
- [ ] No real card fields.

**S5 Order tracking (Should)**
As a buyer, I want to see my order status, so I know when it arrives.
- [ ] `/track` by order ID shows a timeline (Placed → Confirmed → Out for delivery → Delivered).
- [ ] Status changes made in admin show up here.

**S6 Search (Should)**
- [ ] The header search suggests products and FAQ answers while typing. Enter opens the results.

**S7 Wishlist and recently viewed (Should)**
- [ ] A heart on cards and the product page; a `/wishlist` page; the count shows in the header.

**S8 Bundle builder (Could)**
- [ ] Pick 12 bottles across flavours 🔶 (invented placeholders), with a live price and an "add bundle" action.

**S9 Reseller lead (Must)**
- [ ] The reseller form validates and saves a lead with the source/UTM. A success state shows the next step.

**S10 Admin dashboard (Must)**
As the recruiter, I want to see the funnel and attribution from my own clicks, so the marketing logic is visible.
- [ ] Demo login (the password is printed on the login card; this is not real security).
- [ ] KPI cards (revenue, orders, AOV, conversion), a funnel chart, a revenue-by-source table, voucher usage.
- [ ] A projection card: next week = average of the last 4 weeks × seasonal factor (set in admin, for example 1.8 for Ramadan).
- [ ] Orders table with a status change; leads table with status; product price/active edits that the storefront reflects.
- [ ] Seeded with about 30 days of mock orders and events so the charts are not empty, plus a "Reset demo data" button.

**S11 Recruiter tour (Must)**
- [ ] A dismissible panel with the 5 demo steps and 2 UTM links (`?utm_source=instagram&utm_campaign=ramadan27`, `?utm_source=google`).

**S12 Mock account (Could)**
- [ ] `/account` shows past orders and the wishlist from localStorage. No auth.

**Constraints and edge cases**
- localStorage can be blocked (private mode): the store falls back to memory and the page still works.
- Data is per browser: the recruiter sees only her own clicks plus seed data. The tour says so.
- No dashes in visible copy; copy fits the device (no "hover" on touch).
- SPA routing on Vercel needs a rewrite to `index.html`. 🔵 A real 404 status for unknown paths is not possible with a catch-all rewrite.

## 8. Out of Scope

- Any backend, real payments, auth, email or WhatsApp sending (the demo keeps the "would open WhatsApp" message).
- Arabic / RTL (🔵 a strong "Could" for a UAE story, but too big for a 1-day build).
- Real product photography, real reviews, real prices.
- Copying branding, layout or assets from the reference sites. They inform features only.
- Server-side rendering. 🔶 A static shell in index.html (already in v3) may be enough for LCP and SEO.

## 9. Dependencies & Risks

**Dependencies**
- Vercel account (owned by the user; the user deploys).
- The existing DESIGN.md, font and Maghrib module (reused).

**Risks and mitigations**
- **Scope too big for 1 day.** Build in the order of the list below; anything after the cut line is a bonus.
- **The AWS stack keeps running and billing.** After the Vercel deploy works, the user deletes the CloudFront distribution, Lambda, DynamoDB table and S3 bucket.
- **Mobile LCP stays high because of MUI.** Use plain components on the storefront and keep MUI for the lazy-loaded admin only.
- **The recruiter thinks the data is real.** "Concept demo" and "sample" labels in the footer, the tour and the admin.

## 10. Open Questions

- 🔵 Keep the Go API in the repo or delete it? Proposal: move it to `legacy/`, so the AWS work still counts in the interview story.
- 🔵 Flavours or sizes as variants? There is only one real product (350 ml). Proposal: variants = pack size; flavours only in the bundle builder, marked as placeholders.
- 🔵 Arabic toggle: skip for v4?
- 🔵 Vercel project name / domain (for example `jeffer-uae.vercel.app`).

---

## Prioritised build list (about 1 day, ~9 h)

| # | Item | Story | Est. |
|---|------|-------|------|
| 1 | Remove the backend: `src/data/` mock data, a localStorage store (+ memory fallback), event log, seed orders, `vercel.json` rewrites | S10 base | 1.0 h |
| 2 | Router + layout: header with menu, search box, cart and wishlist counts; footer; designed 404 | — | 0.75 h |
| 3 | Shop page: grid, filters, sort, URL query, quick view | S1 | 1.25 h |
| 4 | Product detail page: gallery, variants, reviews, related, recently viewed | S2 | 1.25 h |
| 5 | Cart drawer + vouchers + free-delivery bar | S3 | 0.75 h |
| 6 | 3-step checkout + confirmation + order event | S4 | 1.0 h |
| 7 | Admin: KPIs, funnel, source table, projection, orders/leads/products, reset | S10 | 1.25 h |
| 8 | Recruiter tour + reseller lead | S11, S9 | 0.5 h |
| — | **Cut line: the items above are the demo-ready MVP (~7.75 h)** | | |
| 9 | Order tracking page | S5 | 0.4 h |
| 10 | Search suggestions + wishlist page | S6, S7 | 0.5 h |
| 11 | /awwwards QA passes 1–2 + mobile LCP fix | Quality | 1.0 h |
| 12 | Bundle builder, mock account | S8, S12 | bonus |

Deploy (`vercel` by the user) happens only after QA and after you confirm.

---

## Self-assessment

- **Strongest section:** 7. The stories map one to one to the demo path, and every one is testable.
- **Weakest section:** 2. There is no real user evidence; the recruiter persona is an assumption.
- **Top assumptions to validate:** (1) the recruiter will open the admin if the tour invites her; (2) 2 minutes is enough for the path; (3) removing MUI from the storefront fixes mobile LCP.
- **Recommended next step:** approve the scope and the cut line, answer the 4 open questions, then run the `/awwwards` build prompt.
