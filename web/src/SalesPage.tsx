import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Accordion, AccordionDetails, AccordionSummary, Alert, Badge, Button, Drawer, IconButton, MenuItem, Skeleton, TextField } from '@mui/material'
import { aed, api, attribution, openWhatsApp, track, type Product } from './api'

const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain']
const BUSINESS = ['Grocery / supermarket', 'Café / restaurant', 'Online / home seller', 'Other']
const ORDER_MSG = 'Hi, I want to order Jeffer Dates Drink.'

const pill = { borderRadius: 'var(--radius-pill)', px: 3, py: 1.25, fontSize: 17, letterSpacing: '-0.022em' }
const accentBtn = { ...pill, bgcolor: 'var(--color-accent)', color: 'var(--color-on-accent)', '&:hover': { bgcolor: '#136436' } }
const field = { mt: 0.75, bgcolor: '#fff', borderRadius: 'var(--radius-tile)' }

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
    document.querySelectorAll('.reveal:not(.in)').forEach(el => io.observe(el))
    return () => io.disconnect()
  })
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
    <div className="bg-surface text-ink">
      <div className="t-caption bg-ink px-4 py-2 text-center text-surface">
        Free delivery in Dubai on the Iftar Family Box · Concept demo by Arsenius Purbandono, not an official Imperia Asia page
      </div>

      <header className="glass sticky top-0 z-20 border-b border-[#e4d9cb]/70">
        <div className="mx-auto flex max-w-[1068px] items-center gap-6 px-4 py-3">
          <a href="#top" className="font-semibold tracking-[0.04em] text-ink no-underline">JEFFER <span className="text-gold">DRINK</span></a>
          <nav className="hidden gap-6 text-[14px] md:flex">
            {[['Shop', '#shop'], ['How to order', '#how'], ['Resellers', '#reseller'], ['FAQ', '#faq']].map(([t, h]) =>
              <a key={h} href={h} className="text-ink-secondary no-underline hover:text-ink">{t}</a>)}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button size="small" sx={{ ...pill, py: 0.5, fontSize: 14, display: { xs: 'none', md: 'inline-flex' } }} color="inherit"
              onClick={() => openWhatsApp('header_whatsapp', ORDER_MSG)}>Chat on WhatsApp</Button>
            <IconButton aria-label={`Cart, ${count} items`} onClick={() => setOpen(true)}>
              <Badge badgeContent={<span key={count} className="bump inline-block">{count}</span>} invisible={!count} color="secondary"><CartIcon /></Badge>
            </IconButton>
          </div>
        </div>
      </header>

      {/* Promo hero */}
      <section id="top" className="mx-auto grid max-w-[1068px] items-center gap-6 px-4 pb-10 pt-8 md:grid-cols-[1.15fr_.85fr] md:pb-[60px]">
        <div className="reveal">
          <p className="t-intro m-0 font-semibold text-accent">Ramadan offer</p>
          <h1 className="t-hero m-0 mt-[0.15em]">Dates, ready to&nbsp;drink.</h1>
          <p className="t-intro m-0 mt-[0.8em] max-w-[32ch] text-ink-secondary">
            {best ? <>The {best.name}: {best.bottle_count} bottles for {aed(best.price_fils)}{best.compare_at_fils && <> <s>{aed(best.compare_at_fils)}</s></>}.</> : 'Smooth and sweet, from Malaysia.'}
          </p>
          <div className="mt-[1.6em] flex flex-wrap items-center gap-5">
            <Button variant="contained" disableElevation sx={accentBtn} href="#shop">Shop packs</Button>
            <a href="#reseller" className="font-semibold text-accent no-underline hover:underline">Become a reseller ›</a>
          </div>
        </div>
        <Bottle big />
      </section>

      {/* Trust strip: facts only */}
      <section className="border-y border-[#e4d9cb] bg-surface-alt">
        <ul className="mx-auto grid max-w-[1068px] list-none grid-cols-2 gap-4 px-4 py-5 text-[14px] md:grid-cols-4">
          {[['Cash on delivery', 'or a card link'], ['Delivery across the UAE', 'same/next day in Dubai'], ['Made in Malaysia', 'by Imperia Asia'], ['350 ml bottles', 'ready to drink']].map(([a, b]) =>
            <li key={a}><span className="font-semibold">{a}</span><br /><span className="text-ink-muted">{b}</span></li>)}
        </ul>
      </section>

      {/* Product grid */}
      <section id="shop" className="mx-auto max-w-[1068px] scroll-mt-20 px-4 py-[60px] md:py-[100px]">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="t-head reveal m-0">Shop packs.</h2>
          <p className="m-0 text-ink-secondary">{products ? `${products.length} packs` : ''}</p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {products === null && [0, 1, 2].map(i => <Skeleton key={i} variant="rounded" height={420} sx={{ borderRadius: 'var(--radius-card)' }} />)}
          {products?.length === 0 && <Alert severity="info">Packs are not available right now. Message us on WhatsApp to order.</Alert>}
          {products?.map((p, i) => <ProductCard key={p.sku} p={p} i={i} inCart={cart[p.sku] ?? 0} onAdd={() => add(p.sku)} />)}
        </div>
      </section>

      <PhotoBand src="/media/dates-1400.jpg" alt="A pile of glossy brown dates" position="50% 40%">
        <h2 className="t-head reveal m-0 text-white">Real dates inside.</h2>
        <p className="t-intro reveal m-0 mt-[0.8em] max-w-[34ch] text-white">
          The taste families in the Gulf already know. 350&nbsp;ml, no mixing. Just chill and&nbsp;serve.
        </p>
      </PhotoBand>

      <section id="how" className="mx-auto max-w-[1068px] scroll-mt-20 px-4 py-[60px] md:py-[100px]">
        <h2 className="t-head reveal m-0">How to order.</h2>
        <ol className="mt-8 grid list-none gap-8 p-0 md:grid-cols-3">
          {[['Add packs to your cart', 'Pick a pack and the number of boxes.'], ['Send your details', 'Name, WhatsApp number and address. You get an order number.'], ['Confirm on WhatsApp', 'Our Dubai team confirms delivery. Pay cash on delivery or by card link.']].map(([t, d], i) => (
            <li key={t} className="reveal" style={{ '--i': i } as React.CSSProperties}>
              <div className="text-[48px] font-semibold leading-none text-gold">{i + 1}</div>
              <h3 className="t-label m-0 mt-3">{t}</h3>
              <p className="m-0 mt-2 text-ink-secondary">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <PhotoBand src="/media/palms-1400.jpg" alt="Date palms in silhouette against an evening sky" position="40% 50%" tall>
        <h2 className="t-hero reveal m-0 text-white">Sunset. Then&nbsp;a&nbsp;date.</h2>
        {best && <Button variant="contained" disableElevation sx={{ ...accentBtn, mt: 4 }} onClick={() => add(best.sku)}>Add the {best.name}</Button>}
      </PhotoBand>

      <section id="reseller" className="scroll-mt-20 bg-surface-alt px-4 py-[60px] md:py-[100px]">
        <div className="mx-auto max-w-[1068px]">
          <h2 className="t-head reveal m-0">Sell Jeffer in your&nbsp;shop.</h2>
          <p className="t-intro reveal m-0 mb-[1.6em] mt-[0.8em] text-ink-secondary">Groceries, cafés and home sellers get wholesale prices and marketing&nbsp;support.</p>
          <ResellerForm />
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-[1068px] scroll-mt-20 px-4 py-[60px] md:py-[100px]">
        <h2 className="t-head reveal m-0 mb-[0.8em]">Questions.</h2>
        {[
          ['How fast is delivery?', 'Same or next day in Dubai. 1–3 days for other emirates.'],
          ['How do I pay?', 'Cash on delivery, or a card link on WhatsApp.'],
          ['Can I change my order?', 'Yes. Reply on WhatsApp with your order number before it is delivered.'],
          ['Where is it made?', 'In Malaysia, by Imperia Asia International.'],
        ].map(([q, a]) => (
          <Accordion key={q} disableGutters elevation={0} sx={{ bgcolor: 'transparent', borderBottom: '1px solid #e4d9cb', '&:before': { display: 'none' } }}>
            <AccordionSummary sx={{ px: 0, fontWeight: 600, fontSize: 19 }}>{q}</AccordionSummary>
            <AccordionDetails sx={{ px: 0, pt: 0, color: 'var(--color-ink-secondary)' }}>{a}</AccordionDetails>
          </Accordion>
        ))}
      </section>

      <footer className="border-t border-[#e4d9cb] bg-surface-alt px-4 pb-24 pt-10">
        <div className="mx-auto grid max-w-[1068px] gap-6 text-[14px] md:grid-cols-3">
          <div><div className="font-semibold">JEFFER <span className="text-gold">DRINK</span></div><p className="m-0 mt-2 text-ink-muted">Dates drink from Malaysia, now in the UAE.</p></div>
          <div className="flex flex-col gap-1">{[['Shop', '#shop'], ['How to order', '#how'], ['Resellers', '#reseller'], ['FAQ', '#faq']].map(([t, h]) => <a key={h} href={h} className="text-ink-secondary no-underline hover:text-ink">{t}</a>)}</div>
          <p className="t-caption m-0 text-ink-muted">Concept demo by Arsenius Purbandono · Not affiliated with or endorsed by Imperia Asia. Photos: “2019 Dates” by Michael Gaylard, CC BY 2.0; “Date palms backlit at sunset” by Wilfredo Rodríguez, CC0; via Wikimedia Commons.</p>
        </div>
      </footer>

      <Button variant="contained" sx={{ ...accentBtn, position: 'fixed', right: 16, bottom: 16, boxShadow: '0 8px 24px rgba(0,0,0,.2)' }}
        onClick={() => openWhatsApp('floating_whatsapp', ORDER_MSG)}>WhatsApp</Button>

      <CartDrawer open={open} onClose={() => setOpen(false)} products={products ?? []} cart={cart} setQty={setQty} clear={() => setCart({})} />
    </div>
  )
}

function ProductCard({ p, i, inCart, onAdd }: { p: Product; i: number; inCart: number; onAdd: () => void }) {
  const off = p.compare_at_fils ? Math.round((1 - p.price_fils / p.compare_at_fils) * 100) : 0
  return (
    <div className="reveal flex" style={{ '--i': i } as React.CSSProperties}>
    <article className="lift flex flex-1 flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_1px_0_#e4d9cb]">
      <div className="relative flex h-[220px] items-end justify-center bg-surface-alt pt-4">
        {p.badge && <span className="t-caption absolute left-4 top-4 rounded-[980px] bg-ink px-3 py-1 font-semibold text-surface">{p.badge}</span>}
        {off > 0 && <span className="t-caption absolute right-4 top-4 rounded-[980px] bg-accent px-3 py-1 font-semibold text-white">−{off}%</span>}
        <div className="flex items-end">{Array.from({ length: Math.min(3, Math.ceil(p.bottle_count / 8)) }, (_, k) => <Bottle key={k} />)}</div>
        <span className="t-caption absolute bottom-3 right-4 font-semibold text-ink-secondary">× {p.bottle_count}</span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="t-label m-0">{p.name}</h3>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[28px] font-semibold">{aed(p.price_fils)}</span>
          {p.compare_at_fils && <s className="text-ink-muted">{aed(p.compare_at_fils)}</s>}
        </div>
        <div className="t-caption text-ink-muted">{aed(Math.round(p.price_fils / p.bottle_count))} per bottle</div>
        <ul className="mb-5 mt-3 flex-1 pl-5 text-[14px] text-ink-secondary">{p.perks.slice(1).map(x => <li key={x}>{x}</li>)}</ul>
        <Button fullWidth variant="contained" disableElevation sx={accentBtn} onClick={onAdd}>
          {inCart ? `Add another (${inCart} in cart)` : 'Add to cart'}
        </Button>
      </div>
    </article>
    </div>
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
    <Drawer anchor="right" open={open} onClose={onClose} transitionDuration={{ enter: 400, exit: 250 }}
      SlideProps={{ easing: { enter: 'cubic-bezier(0.32, 0.72, 0, 1)', exit: 'cubic-bezier(0.23, 1, 0.32, 1)' } }} slotProps={{ paper: { sx: { width: { xs: '100%', md: 440 }, bgcolor: 'var(--color-surface)' } } }}>
      <div className="flex items-center justify-between border-b border-[#e4d9cb] px-5 py-4">
        <h2 className="t-label m-0">{state.done ? 'Order received' : 'Your cart'}</h2>
        <IconButton aria-label="Close cart" onClick={onClose}>✕</IconButton>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-5">
        {state.done ? (
          <div className="enter">
            <p className="m-0 text-ink-secondary">Thank you. Your order number is</p>
            <p className="m-0 mt-1 text-[40px] font-semibold">{state.done.ref}</p>
            <p className="m-0 mt-3">{state.done.summary}<br /><span className="font-semibold">{aed(state.done.total_fils)}</span>, pay on delivery.</p>
            <p className="m-0 mt-4 text-ink-secondary">Send it on WhatsApp so our Dubai team can confirm the delivery time.</p>
            <Button fullWidth variant="contained" disableElevation sx={{ ...accentBtn, mt: 3 }}
              onClick={() => openWhatsApp('order_confirm', `Hi, I placed order ${state.done!.ref}: ${state.done!.summary}, total ${aed(state.done!.total_fils)}.`)}>
              Send to WhatsApp
            </Button>
            <Button fullWidth sx={{ ...pill, mt: 1 }} color="inherit" onClick={() => { setState({}); onClose() }}>Continue shopping</Button>
          </div>
        ) : lines.length === 0 ? (
          <p className="text-ink-secondary">Your cart is empty. Add a pack to start.</p>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-3">
            {lines.map(({ p, qty }) => (
              <div key={p.sku} className="enter flex items-center gap-3 rounded-[12px] bg-white p-3">
                <div className="flex-1"><div className="font-semibold">{p.name}</div><div className="t-caption text-ink-muted">{aed(p.price_fils)} · {p.bottle_count} bottles</div></div>
                <div className="flex items-center rounded-[980px] border border-[#e4d9cb]">
                  <IconButton size="small" aria-label={`Fewer ${p.name}`} onClick={() => setQty(p.sku, qty - 1)}>−</IconButton>
                  <span className="w-6 text-center font-semibold" aria-live="polite">{qty}</span>
                  <IconButton size="small" aria-label={`More ${p.name}`} onClick={() => setQty(p.sku, qty + 1)}>+</IconButton>
                </div>
                <div className="w-[88px] text-right font-semibold">{aed(p.price_fils * qty)}</div>
              </div>
            ))}
            <div className="flex justify-between border-t border-[#e4d9cb] pt-3 text-[19px] font-semibold"><span>Total</span><span>{aed(total)}</span></div>
            <p className="t-caption m-0 text-ink-muted">Delivery fee, if any, is confirmed on WhatsApp. Pay cash on delivery or by card link.</p>

            <h3 className="t-label m-0 mt-4">Delivery details</h3>
            <label className="text-[14px] font-semibold text-ink-secondary">Full name<TextField fullWidth required value={form.full_name} onChange={set('full_name')} autoComplete="name" sx={field} /></label>
            <label className="text-[14px] font-semibold text-ink-secondary">WhatsApp number<TextField fullWidth required value={form.whatsapp} onChange={set('whatsapp')} autoComplete="tel" inputMode="tel" placeholder="+971 50 123 4567" sx={field} /></label>
            <label className="text-[14px] font-semibold text-ink-secondary">Emirate
              <TextField select fullWidth required value={form.emirate} onChange={set('emirate')} sx={field}>{EMIRATES.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
            </label>
            <label className="text-[14px] font-semibold text-ink-secondary">Address<TextField fullWidth required multiline minRows={2} value={form.address} onChange={set('address')} autoComplete="street-address" placeholder="Area, building, flat" sx={field} /></label>
            <label className="text-[14px] font-semibold text-ink-secondary">Note (optional)<TextField fullWidth value={form.note} onChange={set('note')} placeholder="e.g. deliver after 5 pm" sx={field} /></label>
            {state.error && <Alert severity="error" sx={{ borderRadius: 'var(--radius-tile)' }}>{state.error}</Alert>}
            <Button type="submit" fullWidth variant="contained" disableElevation disabled={state.busy} sx={{ ...accentBtn, mt: 1 }}>
              {state.busy ? 'Placing order…' : `Place order · ${aed(total)}`}
            </Button>
            <p className="t-caption m-0 text-ink-muted">We use these details only to deliver your order.</p>
          </form>
        )}
      </div>
    </Drawer>
  )
}

function PhotoBand({ src, alt, position, tall, children }: { src: string; alt: string; position: string; tall?: boolean; children: ReactNode }) {
  return (
    <section className={`relative flex items-end overflow-hidden ${tall ? 'min-h-[90vh]' : 'min-h-[70vh]'}`}>
      <img src={src} alt={alt} width={1400} height={900} loading="lazy" decoding="async"
        className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(20,10,4,.68), rgba(20,10,4,.25) 35%, transparent 65%)' }} />
      <div className="relative mx-auto w-full max-w-[1068px] px-4 pb-[60px] md:pb-[100px]">{children}</div>
    </section>
  )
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
      <label className="text-[14px] font-semibold text-ink-secondary">Full name<TextField fullWidth required value={form.full_name} onChange={set('full_name')} autoComplete="name" sx={field} /></label>
      <label className="text-[14px] font-semibold text-ink-secondary">WhatsApp number<TextField fullWidth required value={form.whatsapp} onChange={set('whatsapp')} autoComplete="tel" inputMode="tel" placeholder="+971 50 123 4567" sx={field} /></label>
      <label className="text-[14px] font-semibold text-ink-secondary">Emirate
        <TextField select fullWidth required value={form.emirate} onChange={set('emirate')} sx={field}>{EMIRATES.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
      </label>
      <label className="text-[14px] font-semibold text-ink-secondary">Business type
        <TextField select fullWidth required value={form.business_type} onChange={set('business_type')} sx={field}>{BUSINESS.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
      </label>
      <div className="md:col-span-2">
        <Button type="submit" variant="contained" disableElevation disabled={state.busy} sx={accentBtn}>{state.busy ? 'Sending…' : 'Send my interest'}</Button>
        <p className="t-caption mb-0 mt-3 text-ink-muted">We only use these details to contact you about becoming a reseller.</p>
        {state.msg && <Alert severity={state.ok ? 'success' : 'error'} sx={{ mt: 1.5, borderRadius: 'var(--radius-tile)' }} role="status">{state.msg}</Alert>}
      </div>
    </form>
  )
}

function CartIcon() {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2" /><circle cx="9" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /></svg>
}

function Bottle({ big }: { big?: boolean }) {
  return (
    <div className={big ? 'reveal flex justify-center' : ''} aria-hidden="true">
      <svg className={big ? 'h-[340px] w-auto md:h-[480px]' : 'h-[170px] w-auto'} viewBox="0 0 220 340">
        <defs>
          <linearGradient id="g" x1="0" x2="1">
            <stop offset="0" stopColor="#4a2a19" /><stop offset=".5" stopColor="#7a4a2c" /><stop offset="1" stopColor="#4a2a19" />
          </linearGradient>
        </defs>
        {big && <ellipse cx="110" cy="325" rx="80" ry="10" fill="#eadfd2" />}
        <rect x="88" y="10" width="44" height="30" rx="6" fill="#c9933a" />
        <path d="M84 40h52v30c0 14 34 26 34 60v170c0 14-10 22-24 22H74c-14 0-24-8-24-22V130c0-34 34-46 34-60z" fill="url(#g)" />
        <rect x="58" y="150" width="104" height="110" rx="10" fill="#fbf7f1" />
        <text x="110" y="190" textAnchor="middle" fontFamily="system-ui" fontWeight="600" fontSize="22" fill="#3a2214">JEFFER</text>
        <text x="110" y="216" textAnchor="middle" fontFamily="system-ui" fontWeight="600" fontSize="15" fill="#c9933a">DATES DRINK</text>
        <text x="110" y="244" textAnchor="middle" fontFamily="system-ui" fontSize="12" fill="#66513f">350 ml</text>
      </svg>
    </div>
  )
}
