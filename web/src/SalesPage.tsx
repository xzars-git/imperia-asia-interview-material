import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Accordion, AccordionDetails, AccordionSummary, Alert, Badge, Button, Drawer, IconButton, MenuItem, Skeleton, TextField, ThemeProvider, createTheme } from '@mui/material'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { aed, api, attribution, openWhatsApp, track, type Product } from './api'
import { dubaiTime, nextMaghrib, untilText } from './maghrib'

gsap.registerPlugin(ScrollTrigger)

const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain']
const BUSINESS = ['Grocery / supermarket', 'Café / restaurant', 'Online / home seller', 'Other']
const ORDER_MSG = 'Hi, I want to order Jeffer Dates Drink.'
const NAV = [['Shop', '#shop'], ['How to order', '#how'], ['Resellers', '#reseller'], ['FAQ', '#faq']]
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// The store is night; MUI inputs, drawer and menus follow it.
const night = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#f0913a', contrastText: '#17110c' },
    secondary: { main: '#f0913a', contrastText: '#17110c' },
    background: { default: '#17110c', paper: '#221911' },
    text: { primary: '#f1e3c8', secondary: '#b8a487' },
    divider: 'rgba(241,227,200,.14)',
  },
  shape: { borderRadius: 4 },
  breakpoints: { values: { xs: 0, sm: 600, md: 735, lg: 1069, xl: 1441 } },
  typography: { fontFamily: "'Archivo', system-ui, sans-serif", button: { textTransform: 'none', fontWeight: 700 } },
})

type Cart = Record<string, number> // sku -> qty
function loadCart(): Cart {
  try { return JSON.parse(localStorage.getItem('jdd_cart') ?? '{}') } catch { return {} }
}

// Adds .in when an element scrolls into view; content stays visible if JS or IntersectionObserver is missing.
function useReveal() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    document.documentElement.classList.add('reveal-on')
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) }
    }), { rootMargin: '0px 0px -10% 0px' })
    document.querySelectorAll('.settle:not(.in)').forEach(el => io.observe(el))
    return () => io.disconnect()
  })
}

// The concept's clock: today's Maghrib in Dubai, refreshed every minute.
function useMaghrib() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30e3); return () => clearInterval(id) }, [])
  const t = nextMaghrib(now)
  return { time: dubaiTime(t), until: untilText(t, now) }
}

function Roll({ children }: { children: string }) {
  return <span className="roll"><span data-t={children}>{children}</span></span>
}

export default function SalesPage() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [cart, setCart] = useState<Cart>(loadCart)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    track('page_view')
    api<Product[]>('/api/products').then(setProducts).catch(() => setProducts([]))
  }, [])
  useEffect(() => { try { localStorage.setItem('jdd_cart', JSON.stringify(cart)) } catch { /* private mode */ } }, [cart])
  useReveal()

  const count = Object.values(cart).reduce((a, b) => a + b, 0)
  const setQty = (sku: string, qty: number) => setCart(c => {
    const next = { ...c, [sku]: Math.max(0, Math.min(50, qty)) }
    if (!next[sku]) delete next[sku]
    return next
  })
  const add = (sku: string) => { setQty(sku, (cart[sku] ?? 0) + 1); setOpen(true) }
  const best = products?.find(p => p.badge)

  return (
    <ThemeProvider theme={night}>
      <div className="store min-h-screen">
        <a href="#main" className="skip">Skip to content</a>
        <Header count={count} onCart={() => setOpen(true)} />

        <main id="main">
          <Hero best={best} />

          <section aria-label="Delivery and payment" className="border-b hair">
            <ul className="wrap m-0 grid list-none grid-cols-2 gap-x-6 gap-y-4 py-6 md:grid-cols-4">
              {[['Cash on delivery', 'or a card link on WhatsApp'], ['Delivery across the UAE', 'same or next day in Dubai'], ['Made in Malaysia', 'by Imperia Asia'], ['350 ml bottles', 'chill and serve']].map(([a, b]) =>
                <li key={a} className="ui"><span className="font-semibold">{a}</span><br /><span className="meta">{b}</span></li>)}
            </ul>
          </section>

          <section id="shop" aria-labelledby="shop-title" className="wrap scroll-mt-20 py-[72px] md:py-[120px]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="shop-title" className="d-xl settle m-0">Shop packs</h2>
              <p className="meta m-0">{products ? `${products.length} packs · prices in AED` : ''}</p>
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {products === null && [0, 1, 2].map(i => <Skeleton key={i} variant="rectangular" height={460} />)}
              {products?.length === 0 && <Alert severity="info">Packs are not available right now. Message us on WhatsApp to order.</Alert>}
              {products?.map((p, i) => <ProductCard key={p.sku} p={p} i={i} inCart={cart[p.sku] ?? 0} onAdd={() => add(p.sku)} />)}
            </div>
          </section>

          <figure className="relative m-0 flex min-h-[78vh] items-end overflow-hidden">
            <img src="/media/dates-1400.jpg" alt="A pile of glossy brown dates" width={1400} height={900} loading="lazy" decoding="async"
              className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: '50% 40%' }} />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(23,17,12,.92), rgba(23,17,12,.2) 55%, transparent)' }} />
            <figcaption className="wrap relative w-full pb-[56px] md:pb-[96px]">
              <p className="d-xl settle m-0 max-w-[12ch]">Real dates inside.</p>
              <p className="settle m-0 mt-5 max-w-[38ch] text-[19px] text-sand" style={{ '--i': 1 } as React.CSSProperties}>
                The taste every iftar table in the Gulf already knows, in a 350&nbsp;ml bottle. Nothing to mix. Chill it and pour.
              </p>
            </figcaption>
          </figure>

          <section id="how" aria-labelledby="how-title" className="wrap grid scroll-mt-20 gap-10 py-[72px] md:grid-cols-12 md:py-[120px]">
            <h2 id="how-title" className="d-xl settle m-0 md:col-span-5">How ordering works</h2>
            <ol className="m-0 list-none p-0 md:col-span-7">
              {[['Fill your cart', 'Pick a pack and how many boxes you want.'], ['Send your details', 'Name, WhatsApp number and address. You get an order number right away.'], ['Confirm on WhatsApp', 'Our Dubai team confirms the delivery time. Pay cash on delivery or by card link.']].map(([t, d], i) => (
                <li key={t} className="settle grid grid-cols-[64px_1fr] gap-4 border-t hair py-7 last:border-b md:grid-cols-[96px_1fr]" style={{ '--i': i } as React.CSSProperties}>
                  <span className="d-l text-amber" aria-hidden="true">{i + 1}</span>
                  <div><h3 className="m-0 text-[22px] font-bold">{t}</h3><p className="m-0 mt-1 text-dust">{d}</p></div>
                </li>
              ))}
            </ol>
          </section>

          <section id="reseller" aria-labelledby="reseller-title" className="scroll-mt-20 border-y hair bg-raised">
            <div className="wrap grid gap-10 py-[72px] md:grid-cols-12 md:py-[112px]">
              <div className="md:col-span-5">
                <h2 id="reseller-title" className="d-xl settle m-0">Sell it in your shop</h2>
                <p className="settle m-0 mt-5 max-w-[34ch] text-[19px] text-dust" style={{ '--i': 1 } as React.CSSProperties}>
                  Groceries, cafés and home sellers get wholesale prices and marketing support for Ramadan.
                </p>
              </div>
              <div className="md:col-span-7"><ResellerForm /></div>
            </div>
          </section>

          <section id="faq" aria-labelledby="faq-title" className="wrap scroll-mt-20 py-[72px] md:py-[120px]">
            <div className="mx-auto max-w-[760px]">
              <h2 id="faq-title" className="d-xl settle m-0 mb-8">Questions</h2>
              {[
                ['How fast is delivery?', 'Same or next day in Dubai, and 1 to 3 days for the other emirates.'],
                ['How do I pay?', 'Cash on delivery, or a card link we send on WhatsApp.'],
                ['Can I change my order?', 'Yes. Reply on WhatsApp with your order number before it is delivered.'],
                ['Is the Maghrib time on this page official?', 'It is calculated from the sun’s position for Dubai and can differ by a minute or two. Follow your local mosque for prayer and iftar times.'],
                ['Where is it made?', 'In Malaysia, by Imperia Asia International.'],
              ].map(([q, a]) => (
                <Accordion key={q} disableGutters elevation={0} sx={{ bgcolor: 'transparent', borderTop: '1px solid var(--line)', '&:last-of-type': { borderBottom: '1px solid var(--line)' }, '&:before': { display: 'none' } }}>
                  <AccordionSummary className="faq-q" expandIcon={<span aria-hidden="true" className="text-[22px] text-amber">+</span>} sx={{ px: 0, py: 1, fontWeight: 700, fontSize: 20 }}>{q}</AccordionSummary>
                  <AccordionDetails sx={{ px: 0, pt: 0, color: 'var(--color-dust)', maxWidth: '60ch' }}>{a}</AccordionDetails>
                </Accordion>
              ))}
            </div>
          </section>
        </main>

        <Footer />

        <Button className="btn-amber" sx={{ position: 'fixed', right: 16, bottom: 16, zIndex: 20 }}
          onClick={() => openWhatsApp('floating_whatsapp', ORDER_MSG)}><Roll>WhatsApp us</Roll></Button>

        <CartDrawer open={open} onClose={() => setOpen(false)} products={products ?? []} cart={cart} setQty={setQty} clear={() => setCart({})} />
      </div>
    </ThemeProvider>
  )
}

function Header({ count, onCart }: { count: number; onCart: () => void }) {
  const m = useMaghrib()
  return (
    <header className="sticky top-0 z-30 border-b hair bg-night" style={{ height: 'var(--header)' }}>
      <div className="wrap flex h-full items-center gap-6">
        <a href="#top" className="sink inline-block text-[18px] font-black tracking-[-0.02em] no-underline" style={{ fontStretch: '125%' }}>JEFFER</a>
        <nav aria-label="Main" className="hidden gap-6 md:flex">
          {NAV.map(([t, h]) => <a key={h} href={h} className="ui uline">{t}</a>)}
        </nav>
        <p className="meta m-0 ml-auto hidden text-right lg:block" aria-live="off">
          Maghrib in Dubai about <span className="text-sand">{m.time}</span> · in {m.until}
        </p>
        <IconButton aria-label={`Cart, ${count} items`} onClick={onCart} className="sink ml-auto lg:ml-0" sx={{ color: 'var(--color-sand)' }}>
          <Badge badgeContent={<span key={count} className="bump inline-block">{count}</span>} invisible={!count} color="primary"><CartIcon /></Badge>
        </IconButton>
      </div>
    </header>
  )
}

// Signature: scroll sinks the sun behind the dune and turns Asr into Maghrib (DESIGN.md).
function Hero({ best }: { best?: Product }) {
  const ref = useRef<HTMLElement>(null)
  const m = useMaghrib()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reduced()) return
    el.classList.add('is-scrub')
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true } })
        .fromTo('.sky-dusk', { opacity: 0 }, { opacity: 1, duration: 0.45 }, 0)
        .fromTo('.sky-night', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.5)
        .fromTo('.sun', { yPercent: -95 }, { yPercent: 70, duration: 0.85 }, 0)
        .fromTo('.hero-a', { color: '#2a1a10' }, { color: '#f1e3c8', duration: 0.25 }, 0.25)
        .fromTo('.hero-a-sub', { opacity: 1 }, { opacity: 0.0001, duration: 0.2 }, 0.45)
        .fromTo('.hero-b', { autoAlpha: 0, y: -28 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'expo.out' }, 0.72)
    }, el)
    return () => { ctx.revert(); el.classList.remove('is-scrub') }
  }, [])

  return (
    <section id="top" ref={ref} className="hero" aria-labelledby="hero-title">
      <div className="hero-stage">
        <div className="sky sky-day" /><div className="sky sky-dusk" /><div className="sky sky-night" />
        <div className="sun" aria-hidden="true" />
        <svg className="dune" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 140 C 240 60 420 70 640 120 S 1040 210 1220 140 S 1440 90 1440 90 V300 H0 Z" />
        </svg>
        <Bottle className="hero-bottle" />

        <div className="hero-a wrap">
          <p className="ui m-0 hero-a-sub">Asr in Dubai. Maghrib about {m.time}.</p>
          <h1 id="hero-title" className="d-mega m-0 mt-3 max-w-[9ch]">Dates, ready to drink.</h1>
          <p className="hero-a-sub m-0 mt-5 max-w-[30ch] text-[19px]">
            {best ? <>{best.name}: {best.bottle_count} bottles for {aed(best.price_fils)}.</> : 'A date drink from Malaysia, for the UAE.'}
          </p>
        </div>

        <div className="hero-b wrap">
          <p className="d-xl m-0" style={{ color: '#f0913a' }}>Maghrib.</p>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            <p className="m-0 text-[19px] text-sand">Break your fast with a date.</p>
            <Button href="#shop" className="btn-amber"><Roll>Shop packs</Roll></Button>
          </div>
        </div>
      </div>
    </section>
  )
}

function ProductCard({ p, i, inCart, onAdd }: { p: Product; i: number; inCart: number; onAdd: () => void }) {
  const off = p.compare_at_fils ? Math.round((1 - p.price_fils / p.compare_at_fils) * 100) : 0
  const label = inCart ? `Add another (${inCart} in cart)` : 'Add to cart'
  return (
    <article className="tile settle flex flex-col border hair bg-raised" style={{ '--i': i, borderRadius: 4 } as React.CSSProperties}>
      <div className="tile-sky relative h-[230px] overflow-hidden" style={{ borderRadius: '4px 4px 0 0' }}>
        <div className="tile-sun" aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 h-[34%] bg-raised" style={{ clipPath: 'ellipse(75% 100% at 50% 100%)' }} aria-hidden="true" />
        <div className="tile-bottles absolute inset-x-0 bottom-3 flex items-end justify-center" aria-hidden="true">
          {Array.from({ length: Math.min(3, Math.ceil(p.bottle_count / 8)) }, (_, k) => <Bottle key={k} className="h-[150px] w-auto" />)}
        </div>
        {p.badge && <span className="ui absolute left-4 top-4 bg-night px-3 py-1" style={{ borderRadius: 4 }}>{p.badge}</span>}
        {off > 0 && <span className="ui absolute right-4 top-4 bg-amber px-3 py-1 font-bold text-night" style={{ borderRadius: 4 }}>Save {off}%</span>}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="m-0 text-[22px] font-bold">{p.name}</h3>
          <span className="meta">{p.bottle_count} × 350&nbsp;ml</span>
        </div>
        <div className="mt-4 flex items-baseline gap-3">
          <span className="d-price text-[44px]">{aed(p.price_fils)}</span>
          {p.compare_at_fils && <s className="meta">{aed(p.compare_at_fils)}</s>}
        </div>
        <p className="meta m-0 mt-1">{aed(Math.round(p.price_fils / p.bottle_count))} a bottle</p>
        <ul className="mb-6 mt-4 flex-1 pl-5 text-[15px] text-dust">{p.perks.slice(1).map(x => <li key={x}>{x}</li>)}</ul>
        <Button fullWidth className="btn-amber" onClick={onAdd} aria-label={`${label}: ${p.name}`}><Roll>{label}</Roll></Button>
      </div>
    </article>
  )
}

function Footer() {
  return (
    <footer className="overflow-hidden border-t hair pb-28 pt-14">
      <div className="wrap grid gap-8 text-[14px] md:grid-cols-12">
        <p className="m-0 max-w-[32ch] text-dust md:col-span-5">A date drink from Malaysia, now in the UAE. Concept demo by Arsenius Purbandono, not affiliated with or endorsed by Imperia Asia. Sample prices.</p>
        <nav aria-label="Footer" className="flex flex-col gap-2 md:col-span-3">
          {NAV.map(([t, h]) => <a key={h} href={h} className="uline w-fit">{t}</a>)}
        </nav>
        <p className="meta m-0 md:col-span-4">Photo: “2019 Dates” by Michael Gaylard, CC BY 2.0, via Wikimedia Commons. Maghrib times are calculated, not official.</p>
      </div>
      <p className="wordmark wrap m-0 mt-14 text-sand" aria-hidden="true">JEFFER</p>
    </footer>
  )
}

export function NotFound() {
  return (
    <ThemeProvider theme={night}>
      <main className="store flex min-h-screen flex-col justify-end overflow-hidden">
        <div className="wrap pb-16">
          <p className="ui m-0 text-dust">404</p>
          <h1 className="d-mega m-0 mt-3 max-w-[10ch]">The sun set on this page.</h1>
          <p className="m-0 mt-6 text-[19px] text-dust">It doesn’t exist, or it moved.</p>
          <Button href="/" className="btn-amber" sx={{ mt: 4 }}><Roll>Back to the store</Roll></Button>
        </div>
      </main>
    </ThemeProvider>
  )
}

function CartDrawer({ open, onClose, products, cart, setQty, clear }: {
  open: boolean; onClose: () => void; products: Product[]; cart: Cart; setQty: (sku: string, q: number) => void; clear: () => void
}) {
  const lines = useMemo(() => products.filter(p => cart[p.sku]).map(p => ({ p, qty: cart[p.sku] })), [products, cart])
  const total = lines.reduce((s, l) => s + l.p.price_fils * l.qty, 0)
  const empty = { full_name: '', whatsapp: '', emirate: '', address: '', note: '' }
  const [form, setForm] = useState(empty)
  const [state, setState] = useState<{ busy?: boolean; error?: string; done?: { ref: string; total_fils: number; summary: string } }>({})
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setState({ busy: true })
    try {
      const res = await api<{ ref: string; total_fils: number }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ ...form, items: lines.map(l => ({ sku: l.p.sku, qty: l.qty })), utm_source: attribution.utmSource, utm_campaign: attribution.utmCampaign }),
      })
      const summary = lines.map(l => `${l.qty} × ${l.p.name}`).join(', ')
      track('lead_submit', 'order_form')
      setState({ done: { ...res, summary } })
      clear()
      setForm(empty)
    } catch (err) {
      setState({ error: (err as Error).message })
    }
  }

  return (
    <Drawer anchor="right" open={open} onClose={onClose} transitionDuration={{ enter: 450, exit: 250 }}
      SlideProps={{ easing: { enter: 'cubic-bezier(0.16, 1, 0.3, 1)', exit: 'cubic-bezier(0.16, 1, 0.3, 1)' } }}
      slotProps={{ paper: { className: 'store', sx: { width: { xs: '100%', md: 460 }, bgcolor: 'var(--color-raised)', backgroundImage: 'none' } } }}>
      <div className="flex items-center justify-between border-b hair px-6 py-4">
        <h2 className="m-0 text-[22px] font-bold">{state.done ? 'Order received' : 'Your cart'}</h2>
        <IconButton aria-label="Close cart" onClick={onClose} sx={{ color: 'var(--color-sand)' }}>✕</IconButton>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-6">
        {state.done ? (
          <div className="enter">
            <p className="m-0 text-dust">Thank you. Your order number is</p>
            <p className="d-l m-0 mt-2 text-amber">{state.done.ref}</p>
            <p className="m-0 mt-4">{state.done.summary}<br /><span className="font-bold">{aed(state.done.total_fils)}</span>, pay on delivery.</p>
            <p className="m-0 mt-4 text-dust">Send it on WhatsApp so our Dubai team can confirm the delivery time.</p>
            <Button fullWidth className="btn-amber" sx={{ mt: 3 }}
              onClick={() => openWhatsApp('order_confirm', `Hi, I placed order ${state.done!.ref}: ${state.done!.summary}, total ${aed(state.done!.total_fils)}.`)}>
              <Roll>Send to WhatsApp</Roll>
            </Button>
            <Button fullWidth className="btn-ghost" sx={{ mt: 1.5 }} onClick={() => { setState({}); onClose() }}>Continue shopping</Button>
          </div>
        ) : lines.length === 0 ? (
          <p className="text-dust">Your cart is empty. Add a pack to start.</p>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-3">
            {lines.map(({ p, qty }) => (
              <div key={p.sku} className="enter flex items-center gap-3 border-b hair pb-3">
                <div className="flex-1"><div className="font-bold">{p.name}</div><div className="meta">{aed(p.price_fils)} · {p.bottle_count} bottles</div></div>
                <div className="flex items-center rounded-full border hair">
                  <IconButton size="small" aria-label={`Fewer ${p.name}`} onClick={() => setQty(p.sku, qty - 1)} sx={{ color: 'var(--color-sand)' }}>−</IconButton>
                  <span className="w-6 text-center font-bold" aria-live="polite">{qty}</span>
                  <IconButton size="small" aria-label={`More ${p.name}`} onClick={() => setQty(p.sku, qty + 1)} sx={{ color: 'var(--color-sand)' }}>+</IconButton>
                </div>
                <div className="w-[92px] text-right font-bold">{aed(p.price_fils * qty)}</div>
              </div>
            ))}
            <div className="flex justify-between pt-2 text-[20px] font-bold"><span>Total</span><span>{aed(total)}</span></div>
            <p className="meta m-0">Any delivery fee is confirmed on WhatsApp. Pay cash on delivery or by card link.</p>

            <h3 className="m-0 mt-5 text-[18px] font-bold">Delivery details</h3>
            <Field label="Full name"><TextField fullWidth required value={form.full_name} onChange={set('full_name')} autoComplete="name" /></Field>
            <Field label="WhatsApp number"><TextField fullWidth required value={form.whatsapp} onChange={set('whatsapp')} autoComplete="tel" inputMode="tel" placeholder="+971 50 123 4567" /></Field>
            <Field label="Emirate"><TextField select fullWidth required value={form.emirate} onChange={set('emirate')} slotProps={{ select: { SelectDisplayProps: { 'aria-label': 'Emirate' } as object } }}>{EMIRATES.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField></Field>
            <Field label="Address"><TextField fullWidth required multiline minRows={2} value={form.address} onChange={set('address')} autoComplete="street-address" placeholder="Area, building, flat" /></Field>
            <Field label="Note (optional)"><TextField fullWidth value={form.note} onChange={set('note')} placeholder="For example: deliver after 5 pm" /></Field>
            {state.error && <Alert severity="error">{state.error}</Alert>}
            <Button type="submit" fullWidth className="btn-amber" disabled={state.busy} sx={{ mt: 1 }}>
              {state.busy ? 'Placing order…' : <Roll>{`Place order · ${aed(total)}`}</Roll>}
            </Button>
            <p className="meta m-0">We use these details only to deliver your order.</p>
          </form>
        )}
      </div>
    </Drawer>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="ui flex flex-col gap-1.5 text-dust">{label}{children}</label>
}

function ResellerForm() {
  const empty = { full_name: '', whatsapp: '', emirate: '', business_type: '' }
  const [form, setForm] = useState(empty)
  const [state, setState] = useState<{ ok?: boolean; msg?: string; busy?: boolean }>({})
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setState({ busy: true })
    try {
      await api('/api/leads', { method: 'POST', body: JSON.stringify({ ...form, utm_source: attribution.utmSource, utm_campaign: attribution.utmCampaign }) })
      track('lead_submit', 'reseller_form')
      setForm(empty)
      setState({ ok: true, msg: 'Thank you. Our Dubai sales team will contact you on WhatsApp.' })
    } catch (err) {
      setState({ ok: false, msg: (err as Error).message })
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
      <Field label="Full name"><TextField fullWidth required value={form.full_name} onChange={set('full_name')} autoComplete="name" /></Field>
      <Field label="WhatsApp number"><TextField fullWidth required value={form.whatsapp} onChange={set('whatsapp')} autoComplete="tel" inputMode="tel" placeholder="+971 50 123 4567" /></Field>
      <Field label="Emirate"><TextField select fullWidth required value={form.emirate} onChange={set('emirate')} slotProps={{ select: { SelectDisplayProps: { 'aria-label': 'Emirate' } as object } }}>{EMIRATES.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField></Field>
      <Field label="Business type"><TextField select fullWidth required value={form.business_type} onChange={set('business_type')} slotProps={{ select: { SelectDisplayProps: { 'aria-label': 'Business type' } as object } }}>{BUSINESS.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField></Field>
      <div className="md:col-span-2">
        <Button type="submit" className="btn-amber" disabled={state.busy}>{state.busy ? 'Sending…' : <Roll>Send my interest</Roll>}</Button>
        <p className="meta mb-0 mt-3">We only use these details to contact you about becoming a reseller.</p>
        {state.msg && <Alert severity={state.ok ? 'success' : 'error'} sx={{ mt: 1.5 }} role="status">{state.msg}</Alert>}
      </div>
    </form>
  )
}

function CartIcon() {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2" /><circle cx="9" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /></svg>
}

function Bottle({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg className={className} viewBox="0 0 220 340" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#3d2215" /><stop offset=".5" stopColor="#7a4a2c" /><stop offset="1" stopColor="#3d2215" />
        </linearGradient>
      </defs>
      <rect x="88" y="10" width="44" height="30" rx="6" fill="#c9933a" />
      <path d="M84 40h52v30c0 14 34 26 34 60v170c0 14-10 22-24 22H74c-14 0-24-8-24-22V130c0-34 34-46 34-60z" fill={`url(#${id})`} />
      <rect x="58" y="150" width="104" height="110" rx="6" fill="#f1e3c8" />
      <text x="110" y="190" textAnchor="middle" fontFamily="Archivo, system-ui" fontWeight="800" fontSize="18" fill="#17110c" style={{ fontStretch: '125%' }}>JEFFER</text>
      <text x="110" y="216" textAnchor="middle" fontFamily="Archivo, system-ui" fontWeight="700" fontSize="13" fill="#b4521f">DATES DRINK</text>
      <text x="110" y="244" textAnchor="middle" fontFamily="Archivo, system-ui" fontSize="12" fill="#5a4330">350 ml</text>
    </svg>
  )
}
