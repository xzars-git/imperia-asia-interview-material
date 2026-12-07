# DESIGN.md: Jeffer store, v3 (awwwards pass)

## Brief (inferred, no questions asked)

- **Subject:** Jeffer Dates Drink, a ready-to-drink date beverage from Malaysia, launching in the UAE.
- **Audience:** UAE families shopping for Ramadan, plus grocery and café owners who could resell it.
- **Job:** sell packs (cart → order → WhatsApp confirm) and collect reseller leads. It is a store first.
- **Constraints:** keep the working cart, checkout, admin and API. Interview demo on 8 Dec 2026, so no risky rewrite of logic. English copy. No fake reviews, awards or metrics.
- **Assumptions:** prices are samples, the WhatsApp number is a demo, photos are licensed Wikimedia images (credited).

## Concepts

| | Idea | Anchor | Signature | O / F / Fe / P |
|---|---|---|---|---|
| A. Place and culture | The page is the last hour of a fasting day in Dubai: you scroll the sun down to Maghrib, and the store opens at nightfall | Dates are the food that breaks the fast at sunset. The product launches for Ramadan in the UAE. Maghrib time in Dubai is a real, computable fact | scrolling the hero sinks the sun behind a dune line while the sky turns from Asr sand to night | 4 / 5 / 4 / 2 |
| B. Material | The bottle is the gauge: a fixed 350 ml bottle fills as you scroll and pours when you add to cart | the product is a 350 ml ready-to-drink bottle | the liquid level follows scroll progress | 3 / 4 / 4 / 4 |
| C. Formal | A souk stall price board: every pack is a hand-set price tag with Latin and Arabic-Indic numerals | Gulf date markets | tags flip like a split-flap board | 3 / 3 / 3 / 3 |

**Pick A.** It fits best and cannot be moved to another drink: it depends on dates, iftar and Dubai's real sunset. B fails the swap test (any bottle). Steal from C for one detail only: prices set large in the display width, like a stall board.

Scale of theatre: a product store, so **no loader and no WebGL**. One pinned hero moment and quiet craft everywhere else.

## Concept card

```
Idea:        The fast ends at Maghrib. Scroll the sun down, and the store opens at nightfall.
Metaphor:    one Dubai afternoon turning into iftar night.
Signature:   pinned hero (sticky stage). One scroll-scrubbed GSAP timeline sinks the sun behind
             the dune, turns the sky Asr sand → ember dusk → night, and brings in "Maghrib".
Emotion:     warm anticipation, then relief and welcome.
Motion verb: sink and settle, like the sun: things arrive from slightly above and settle down.
Screenshot:  the bottle standing on the dune, the sun half under the horizon, "Maghrib" set wide.
```

Live fact: the header shows today's computed sunset (Maghrib) for Dubai and a countdown that updates every minute. It is the concept's clock and the only thing that changes at rest. Decision: no decorative idle motion beyond that; hovers and the signature carry the life.

## System

**Palette** (night is the store's ground; the sky exists only inside the hero):

| Role | Hex | Use |
|---|---|---|
| ground | `#17110c` | date-skin night, page background |
| raised | `#221911` | cards, drawer, inputs |
| ink | `#f1e3c8` | text on night (14.9:1) |
| muted | `#b8a487` | secondary text (7.6:1) |
| line | `rgba(241,227,200,.14)` | hairlines |
| accent | `#f0913a` | sunset amber: primary actions only, dark text on it (8:1) |
| sky | Asr `#efd9a7→#e3a866`, dusk `#c8532a→#5b2236`, night `#1d1830→#17110c` | hero only |

Rejected: the v2 cream + brown palette (an AI-default tell), and WhatsApp green as a second accent.

**Type:** Archivo variable, self-hosted (88 KB). Display = width 125 (expanded), weight 800, tracking −0.035em, leading 0.9. Text = width 100, weight 400, 17 px, leading 1.55. Prices = width 125, tabular figures (the souk-board detail). UI = 13 to 14 px, weight 500.

Scale: mega `clamp(3rem, 1rem + 9vw, 9.5rem)`, xl `clamp(2.25rem, 1.2rem + 4.2vw, 5.25rem)`, l `clamp(1.5rem, 1.15rem + 1.5vw, 2.5rem)`, body 17 px, s 14 px, xs 12 px.

**Grid:** 12 columns, max 1240 px, gutter 24 px (16 on phones). Section rhythm varies: hero pinned 240vh, trust strip tight, shop 120 px, photo band full bleed, steps asymmetric 5/7, form split, FAQ narrow.

**Shape:** radius 4 px on inputs and tags, 999 px on buttons, 0 on photo bands. Cards 4 px.

**Motion language:** ease `cubic-bezier(0.16, 1, 0.3, 1)` everywhere (GSAP `expo.out` equivalent). Small 200 ms, medium 450 ms, large 900 ms. Reveals settle *down* 20 px (from above). Buttons: the label slides down out of its clip and a copy drops in (one treatment for every primary button). Product card: the bottle sinks 8 px, and the tile's sun lowers. Utility links: underline draws.

**Reduced motion / no JS:** hero is not pinned, the sky shows dusk, headline, Maghrib line and CTA are all visible at once. No scrub.

## Composition plan

```
HEADER  [JEFFER]  Shop  How to order  Resellers  FAQ        Maghrib 17:29 · in 2h 10m   [Cart 2]

HERO (sticky stage, 240vh)
  "Asr in Dubai"                             ( sun )
  DATES, READY                               [bottle]
  TO DRINK.                         ~~~~~~~~ dune ~~~~~~~~~
                    → scrolls to →  MAGHRIB.  Break your fast.  [Shop packs]

TRUST  Cash on delivery | UAE delivery | Made in Malaysia | 350 ml   (4 cols, hairlines)

SHOP   "Shop packs" (xl, left)  .................  3 packs (right, muted)
       [tile: mini sunset + bottles] [tile] [tile]   price set wide

PHOTO  full-bleed dates photo, caption bottom-left

STEPS  left 5 cols: "How ordering works"   right 7 cols: 1 / 2 / 3 rows with hairlines

RESELL split: copy left, form right on a raised panel

FAQ    narrow centered column, hairline accordions

FOOTER giant JEFFER wordmark across the width, links, credits
```

## Genericness test

- "Dark store with an amber accent" alone would be generic. What makes it Jeffer: the sky lives only inside the hero, the live Maghrib clock, and "sink and settle" motion from the sun.
- Changed after the test: dropped the second sunset photo band (it repeated the hero idea), dropped the eyebrow label above every heading (only the hero keeps its real time label), and removed the decorative 01/02/03 except in "How ordering works", which is a real sequence.

## v4 (2026-12-07): frontend-only storefront

- Same concept, palette, type and motion verb. The hero is unchanged; GSAP now loads only on the home page, and CSS holds the afternoon frame until it arrives.
- New pages follow the same system: one display line (d-xl) per page, hairline rows instead of cards for lists (categories, vouchers, steps, reviews), product cards keep the small sunset that sinks on hover.
- Every hover answers with the verb: small targets sink 2 to 4 px, button labels roll down, nav underlines draw from the left.
- Dialogs: the cart and the phone menu slide in as sheets; quick view and the tour settle from above.
- Still page at rest is a decision (unchanged from v3): the live Maghrib countdown is the only idle motion.
- Images: the product art is an honest drawing (sky, sun, bottles). The dates and palm photos are labelled placeholders.