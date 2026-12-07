import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Accordion, AccordionDetails, AccordionSummary, Alert, Button, MenuItem, TextField } from '@mui/material'
import { aed, api, attribution, openWhatsApp, track, type Product } from './api'

const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain']
const BUSINESS = ['Grocery / supermarket', 'Café / restaurant', 'Online / home seller', 'Other']
const ORDER_MSG = 'Hi, I want to order Jeffer Dates Drink.'

const pill = { borderRadius: 'var(--radius-pill)', px: 3, py: 1.25, fontSize: 17, letterSpacing: '-0.022em' }
const accentBtn = { ...pill, bgcolor: 'var(--color-accent)', color: 'var(--color-on-accent)', '&:hover': { bgcolor: '#136436' } }

// Adds .in when an element scrolls into view; content stays visible if JS or IntersectionObserver is missing.
function useReveal() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    document.documentElement.classList.add('reveal-on')
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) }
    }), { rootMargin: '0px 0px -10% 0px' })
    document.querySelectorAll('.reveal').forEach(el => io.observe(el))
    return () => io.disconnect()
  })
}

export default function SalesPage() {
  const [products, setProducts] = useState<Product[] | null>(null)
  useEffect(() => {
    track('page_view')
    api<Product[]>('/api/products').then(setProducts).catch(() => setProducts([]))
  }, [])
  useReveal()

  return (
    <div className="bg-surface text-ink">
      <div className="t-caption bg-ink px-4 py-2 text-center text-surface">
        Concept demo by Arsenius Purbandono for an interview. Not an official Imperia Asia page. Prices are samples.
      </div>

      <header className="mx-auto flex max-w-[1068px] items-center justify-between px-4 py-4">
        <div className="font-semibold tracking-[0.04em]">JEFFER <span className="text-gold">DRINK</span></div>
        <Button sx={{ ...pill, py: 0.75, fontSize: 14 }} onClick={() => openWhatsApp('header_order', ORDER_MSG)} variant="outlined" color="inherit">
          Order
        </Button>
      </header>

      {/* Hero: loud. One subject (the bottle), copy in the opposite half. */}
      <section className="mx-auto grid max-w-[1068px] items-center gap-6 px-4 pb-[60px] pt-6 md:grid-cols-[1.15fr_.85fr] md:pb-[100px]">
        <div className="reveal">
          <p className="t-intro m-0 font-semibold text-ink-secondary">Jeffer Dates Drink. Now in the UAE.</p>
          <h1 className="t-hero m-0 mt-[0.15em]">Dates, ready to&nbsp;drink.</h1>
          <p className="t-intro m-0 mt-[0.8em] max-w-[30ch] text-ink-secondary">
            Smooth and sweet, from Malaysia. Chill it, open it, enjoy&nbsp;it.
          </p>
          <div className="mt-[1.6em] flex flex-wrap items-center gap-5">
            <Button variant="contained" disableElevation sx={accentBtn} onClick={() => openWhatsApp('hero_whatsapp', ORDER_MSG)}>Order on WhatsApp</Button>
            <a href="#reseller" className="font-semibold text-accent no-underline hover:underline">Become a reseller ›</a>
          </div>
        </div>
        <Bottle />
      </section>

      {/* Rest: one line on the alternate surface. Shorter than what surrounds it. */}
      <section className="bg-surface-alt px-4 py-[60px] text-center">
        <p className="t-head reveal m-0 text-ink-secondary">Made in Malaysia. <span className="text-ink">Made for iftar.</span></p>
      </section>

      {/* Loud: full-bleed photograph, copy on it in the lower-left third. */}
      <PhotoBand src="/media/dates-1400.jpg" alt="A pile of glossy brown dates" position="50% 40%">
        <h2 className="t-head reveal m-0 text-white">Real dates inside.</h2>
        <p className="t-intro reveal m-0 mt-[0.8em] max-w-[34ch] text-white" style={{ '--i': 1 } as React.CSSProperties}>
          The taste families in the Gulf already know. 350&nbsp;ml, no mixing. Just chill and&nbsp;serve.
        </p>
      </PhotoBand>

      {/* Spec rest: the packs, side by side because they are a comparison. */}
      <section id="order" className="mx-auto max-w-[1068px] px-4 py-[60px] md:py-[100px]">
        <h2 className="t-head reveal m-0">Pick a pack.</h2>
        <p className="t-intro reveal m-0 mt-[0.8em] text-ink-secondary">Delivery across the UAE. Order in one tap on&nbsp;WhatsApp.</p>
        {products === null && <p className="mt-8 text-ink-muted">Loading packs…</p>}
        {products?.length === 0 && <Alert severity="info" sx={{ mt: 4 }}>Packs are not available right now. Message us on WhatsApp to order.</Alert>}
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {products?.map((p, i) => (
            <div key={p.sku} className={`reveal relative flex flex-col rounded-[28px] p-7 ${p.badge ? 'bg-ink text-surface' : 'bg-surface-alt'}`}
              style={{ '--i': i } as React.CSSProperties}>
              {p.badge && <span className="t-caption font-semibold text-gold">{p.badge}</span>}
              <h3 className="t-label m-0 mt-[0.4em]">{p.name}</h3>
              <div className="mt-6 text-[40px] font-semibold leading-[1.1]">{aed(p.price_fils)}</div>
              <div className={p.badge ? 'text-surface/80' : 'text-ink-secondary'}>
                {p.compare_at_fils && <s className="mr-2">{aed(p.compare_at_fils)}</s>}{p.bottle_count} bottles
              </div>
              <ul className={`mb-6 mt-4 flex-1 pl-5 ${p.badge ? 'text-surface/80' : 'text-ink-secondary'}`}>
                {p.perks.slice(1).map(x => <li key={x}>{x}</li>)}
              </ul>
              <Button fullWidth variant="contained" disableElevation sx={accentBtn}
                onClick={() => openWhatsApp(`pack_${p.sku}`, `Hi, I want the ${p.name} (${p.bottle_count} bottles) of Jeffer Dates Drink.`)}>
                Order on WhatsApp
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* Climax: the loudest screen, the least type. */}
      <PhotoBand src="/media/palms-1400.jpg" alt="Date palms in silhouette against an evening sky" position="40% 50%" tall>
        <h2 className="t-hero reveal m-0 text-white">Sunset. Then&nbsp;a&nbsp;date.</h2>
        <Button variant="contained" disableElevation sx={{ ...accentBtn, mt: 4 }} className="reveal"
          onClick={() => openWhatsApp('climax_whatsapp', 'Hi, I want the Iftar Family Box of Jeffer Dates Drink.')}>
          Order the Iftar Box
        </Button>
      </PhotoBand>

      <section id="reseller" className="bg-surface-alt px-4 py-[60px] md:py-[100px]">
        <div className="mx-auto max-w-[1068px]">
          <h2 className="t-head reveal m-0">Sell Jeffer in your&nbsp;shop.</h2>
          <p className="t-intro reveal m-0 mb-[1.6em] mt-[0.8em] text-ink-secondary">Groceries, cafés and home sellers get wholesale prices and marketing&nbsp;support.</p>
          <ResellerForm />
        </div>
      </section>

      <section className="mx-auto max-w-[1068px] px-4 py-[60px] md:py-[100px]">
        <h2 className="t-head reveal m-0 mb-[0.8em]">Questions.</h2>
        {[
          ['How fast is delivery?', 'Same or next day in Dubai. 1–3 days for other emirates.'],
          ['How do I pay?', 'Cash on delivery, or a card link on WhatsApp.'],
          ['Where is it made?', 'In Malaysia, by Imperia Asia International.'],
        ].map(([q, a]) => (
          <Accordion key={q} disableGutters elevation={0}
            sx={{ bgcolor: 'transparent', borderBottom: '1px solid #e4d9cb', '&:before': { display: 'none' } }}>
            <AccordionSummary sx={{ px: 0, fontWeight: 600, fontSize: 19 }}>{q}</AccordionSummary>
            <AccordionDetails sx={{ px: 0, pt: 0, color: 'var(--color-ink-secondary)' }}>{a}</AccordionDetails>
          </Accordion>
        ))}
      </section>

      <footer className="t-caption border-t border-[#e4d9cb] px-4 pb-24 pt-6 text-center text-ink-muted">
        Concept demo built by Arsenius Purbandono · Not affiliated with or endorsed by Imperia Asia.<br />
        Photos: “2019 Dates” by Michael Gaylard, CC BY 2.0; “Date palms backlit at sunset” by Wilfredo Rodríguez, CC0. Both via Wikimedia Commons, cropped.
      </footer>

      <Button variant="contained" sx={{ ...accentBtn, position: 'fixed', right: 16, bottom: 16, boxShadow: '0 8px 24px rgba(0,0,0,.2)' }}
        onClick={() => openWhatsApp('floating_whatsapp', ORDER_MSG)}>WhatsApp</Button>
    </div>
  )
}

function PhotoBand({ src, alt, position, tall, children }: { src: string; alt: string; position: string; tall?: boolean; children: ReactNode }) {
  return (
    <section className={`relative overflow-hidden ${tall ? 'min-h-[90vh]' : 'min-h-[80vh]'} flex items-end`}>
      <img src={src} alt={alt} width={1400} height={900} loading="lazy" decoding="async"
        className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }} />
      {/* Scrim reaches the top line of the lockup: transparent → .25 at 35% → .68 */}
      <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(20,10,4,.68), rgba(20,10,4,.25) 35%, transparent 65%)' }} />
      <div className="relative mx-auto w-full max-w-[1068px] px-4 pb-[60px] md:pb-[100px]">{children}</div>
    </section>
  )
}

function ResellerForm() {
  const empty = { full_name: '', whatsapp: '', emirate: '', business_type: '' }
  const [form, setForm] = useState(empty)
  const [state, setState] = useState<{ ok?: boolean; msg?: string; busy?: boolean }>({})
  const field = (k: keyof typeof empty) => ({
    value: form[k], required: true, fullWidth: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }),
    sx: { mt: 0.75, bgcolor: '#fff', borderRadius: 'var(--radius-tile)' },
  })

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
      <label className="text-[14px] font-semibold text-ink-secondary">Full name<TextField {...field('full_name')} autoComplete="name" /></label>
      <label className="text-[14px] font-semibold text-ink-secondary">WhatsApp number<TextField {...field('whatsapp')} autoComplete="tel" inputMode="tel" placeholder="+971 50 123 4567" /></label>
      <label className="text-[14px] font-semibold text-ink-secondary">Emirate
        <TextField select {...field('emirate')}>{EMIRATES.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
      </label>
      <label className="text-[14px] font-semibold text-ink-secondary">Business type
        <TextField select {...field('business_type')}>{BUSINESS.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
      </label>
      <div className="md:col-span-2">
        <Button type="submit" variant="contained" disableElevation disabled={state.busy} sx={accentBtn}>
          {state.busy ? 'Sending…' : 'Send my interest'}
        </Button>
        <p className="t-caption mb-0 mt-3 text-ink-muted">We only use these details to contact you about becoming a reseller.</p>
        {state.msg && <Alert severity={state.ok ? 'success' : 'error'} sx={{ mt: 1.5, borderRadius: 'var(--radius-tile)' }} role="status">{state.msg}</Alert>}
      </div>
    </form>
  )
}

function Bottle() {
  return (
    <div className="reveal flex justify-center" aria-hidden="true" style={{ '--i': 1 } as React.CSSProperties}>
      <svg className="h-[360px] w-auto md:h-[520px]" viewBox="0 0 220 340">
        <defs>
          <linearGradient id="g" x1="0" x2="1">
            <stop offset="0" stopColor="#4a2a19" /><stop offset=".5" stopColor="#7a4a2c" /><stop offset="1" stopColor="#4a2a19" />
          </linearGradient>
        </defs>
        <ellipse cx="110" cy="325" rx="80" ry="10" fill="#eadfd2" />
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
