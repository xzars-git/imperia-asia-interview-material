import { useEffect, useState, type FormEvent } from 'react'
import { Accordion, AccordionDetails, AccordionSummary, Alert, Button, Card, CardContent, Chip, MenuItem, TextField } from '@mui/material'
import { aed, api, attribution, openWhatsApp, track, type Product } from './api'

const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain']
const BUSINESS = ['Grocery / supermarket', 'Café / restaurant', 'Online / home seller', 'Other']
const ORDER_MSG = 'Hi, I want to order Jeffer Dates Drink.'

const waBtn = { bgcolor: 'success.main', '&:hover': { bgcolor: '#17713d' }, borderRadius: 999, px: 3, py: 1.5 }

export default function SalesPage() {
  const [products, setProducts] = useState<Product[] | null>(null)
  useEffect(() => {
    track('page_view')
    api<Product[]>('/api/products').then(setProducts).catch(() => setProducts([]))
  }, [])

  return (
    <div className="bg-cream text-ink">
      <div className="bg-ink px-4 py-2 text-center text-[13px] text-[#f3e9dd]">
        Concept demo by Arsenius Purbandono for an interview. Not an official Imperia Asia page. Prices are samples.
      </div>

      <div className="mx-auto max-w-[1040px] px-4">
        <header className="flex items-center justify-between py-4">
          <div className="font-extrabold tracking-wide text-date">JEFFER <span className="text-gold">DRINK</span></div>
          <Button variant="outlined" href="#order" sx={{ borderRadius: 999, borderWidth: 2 }}>Order now</Button>
        </header>

        <section className="grid items-center gap-8 pb-14 pt-6 text-center md:grid-cols-[1.1fr_.9fr] md:text-left">
          <div>
            <Chip label="Now in the UAE" sx={{ bgcolor: '#f1e4d3', color: 'primary.main', fontWeight: 700 }} />
            <h1 className="my-4 text-[clamp(32px,5vw,52px)] font-extrabold leading-[1.1] text-date">The taste of dates, ready to drink.</h1>
            <p className="mx-auto max-w-[520px] text-lg text-muted md:mx-0">
              Jeffer Dates Drink is a smooth, sweet date drink from Malaysia. Chill it, open it, enjoy it: at iftar, at work, or on the go.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3 md:justify-start">
              <Button variant="contained" sx={waBtn} onClick={() => openWhatsApp('hero_whatsapp', ORDER_MSG)}>Order on WhatsApp</Button>
              <Button variant="outlined" href="#reseller" sx={{ borderRadius: 999, borderWidth: 2, px: 3 }}>Become a reseller</Button>
            </div>
          </div>
          <Bottle />
        </section>
      </div>

      <Section title="Why people love it" sub="Simple, familiar, and easy to share.">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ['🌴', 'Made with dates', 'The flavour families in the Gulf already know and love.'],
            ['🧊', 'Ready to drink', '350 ml bottle. No mixing, no preparation. Just chill and serve.'],
            ['🌙', 'Perfect for iftar', 'Break your fast with a sweet date drink, or share a box with family.'],
          ].map(([icon, title, text]) => (
            <Card key={title} variant="outlined" sx={{ borderColor: '#eadfd2' }}>
              <CardContent>
                <div className="text-3xl">{icon}</div>
                <h3 className="mb-1 mt-2 text-lg font-bold text-date">{title}</h3>
                <p className="m-0 text-muted">{text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>

      <Section id="order" title="Choose your pack" sub="Delivery across Dubai and the UAE. Order in one tap on WhatsApp.">
        {products === null && <p className="text-muted">Loading packs…</p>}
        {products?.length === 0 && <Alert severity="info">Packs are not available right now. Message us on WhatsApp to order.</Alert>}
        <div className="grid gap-4 md:grid-cols-3">
          {products?.map(p => (
            <Card key={p.sku} variant="outlined" sx={{ borderWidth: 2, borderColor: p.badge ? 'secondary.main' : '#eadfd2', overflow: 'visible', position: 'relative' }}>
              {p.badge && <Chip label={p.badge} color="secondary" size="small" sx={{ position: 'absolute', top: -12, right: 16, fontWeight: 700 }} />}
              <CardContent>
                <h3 className="mb-1 mt-2 text-lg font-bold text-date">{p.name}</h3>
                {p.compare_at_fils && <div className="text-muted line-through">{aed(p.compare_at_fils)}</div>}
                <div className="text-[34px] font-extrabold">{aed(p.price_fils)} <small className="text-[15px] font-semibold text-muted">/ {p.bottle_count} bottles</small></div>
                <ul className="mb-4 mt-3 pl-5 text-muted">{p.perks.map(x => <li key={x}>{x}</li>)}</ul>
                <Button fullWidth variant="contained" sx={waBtn}
                  onClick={() => openWhatsApp(`pack_${p.sku}`, `Hi, I want the ${p.name} (${p.bottle_count} bottles) of Jeffer Dates Drink.`)}>
                  Order on WhatsApp
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </Section>

      <section id="reseller" className="py-12">
        <div className="mx-auto max-w-[1040px] px-4">
          <div className="rounded-[20px] bg-date p-6 text-[#f6ecdf] md:p-9">
            <h2 className="m-0 mb-2 text-3xl font-bold text-white">Become a Jeffer reseller in the UAE</h2>
            <p className="mb-7 mt-0 text-[#e6d5c2]">Shops, cafés, and home sellers: get wholesale prices and marketing support.</p>
            <ResellerForm />
          </div>
        </div>
      </section>

      <Section title="Questions">
        {[
          ['How fast is delivery?', 'Same or next day in Dubai. 1–3 days for other emirates.'],
          ['How do I pay?', 'Cash on delivery or card link via WhatsApp.'],
          ['Where is it made?', 'In Malaysia, by Imperia Asia International.'],
        ].map(([q, a]) => (
          <Accordion key={q} disableGutters variant="outlined" sx={{ mb: 1.25, borderColor: '#eadfd2', borderRadius: 3, '&:before': { display: 'none' } }}>
            <AccordionSummary sx={{ fontWeight: 700, color: 'primary.main' }}>{q}</AccordionSummary>
            <AccordionDetails className="text-muted">{a}</AccordionDetails>
          </Accordion>
        ))}
      </Section>

      <footer className="px-4 pb-24 pt-8 text-center text-[13px] text-muted">
        Concept demo built by Arsenius Purbandono · Not affiliated with or endorsed by Imperia Asia.
      </footer>

      <Button variant="contained" sx={{ ...waBtn, position: 'fixed', right: 16, bottom: 16, boxShadow: '0 8px 24px rgba(0,0,0,.2)' }}
        onClick={() => openWhatsApp('floating_whatsapp', ORDER_MSG)}>WhatsApp</Button>
    </div>
  )
}

function Section({ id, title, sub, children }: { id?: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="py-12">
      <div className="mx-auto max-w-[1040px] px-4">
        <h2 className="m-0 mb-2 text-3xl font-bold text-date">{title}</h2>
        {sub && <p className="mb-7 mt-0 text-muted">{sub}</p>}
        {children}
      </div>
    </section>
  )
}

function ResellerForm() {
  const empty = { full_name: '', whatsapp: '', emirate: '', business_type: '' }
  const [form, setForm] = useState(empty)
  const [state, setState] = useState<{ ok?: boolean; msg?: string; busy?: boolean }>({})
  const field = (k: keyof typeof empty) => ({
    value: form[k], required: true, fullWidth: true, size: 'small' as const,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }),
    sx: { bgcolor: '#fff', borderRadius: 2.5 },
  })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setState({ busy: true })
    try {
      await api('/api/leads', { method: 'POST', body: JSON.stringify({ ...form, utm_source: attribution.utmSource, utm_campaign: attribution.utmCampaign }) })
      track('lead_submit', 'reseller_form')
      setForm(empty)
      setState({ ok: true, msg: 'Thank you! Our Dubai sales team will contact you on WhatsApp.' })
    } catch (err) {
      setState({ ok: false, msg: (err as Error).message })
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
      <label className="text-sm font-semibold">Full name<TextField {...field('full_name')} autoComplete="name" /></label>
      <label className="text-sm font-semibold">WhatsApp number<TextField {...field('whatsapp')} autoComplete="tel" inputMode="tel" placeholder="+971 50 123 4567" /></label>
      <label className="text-sm font-semibold">Emirate
        <TextField select {...field('emirate')}>{EMIRATES.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
      </label>
      <label className="text-sm font-semibold">Business type
        <TextField select {...field('business_type')}>{BUSINESS.map(x => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
      </label>
      <div className="md:col-span-2">
        <Button type="submit" variant="contained" color="secondary" disabled={state.busy} sx={{ borderRadius: 999, px: 3, py: 1.5 }}>
          {state.busy ? 'Sending…' : 'Send my interest'}
        </Button>
        <p className="mb-0 mt-2 text-xs text-[#e6d5c2]">We only use these details to contact you about becoming a reseller.</p>
        {state.msg && <Alert severity={state.ok ? 'success' : 'error'} sx={{ mt: 1.5 }} role="status">{state.msg}</Alert>}
      </div>
    </form>
  )
}

function Bottle() {
  return (
    <div className="flex justify-center" aria-hidden="true">
      <svg width="220" height="340" viewBox="0 0 220 340">
        <defs>
          <linearGradient id="g" x1="0" x2="1">
            <stop offset="0" stopColor="#4a2a19" /><stop offset=".5" stopColor="#7a4a2c" /><stop offset="1" stopColor="#4a2a19" />
          </linearGradient>
        </defs>
        <ellipse cx="110" cy="325" rx="80" ry="10" fill="#e4d6c5" />
        <rect x="88" y="10" width="44" height="30" rx="6" fill="#c9933a" />
        <path d="M84 40h52v30c0 14 34 26 34 60v170c0 14-10 22-24 22H74c-14 0-24-8-24-22V130c0-34 34-46 34-60z" fill="url(#g)" />
        <rect x="58" y="150" width="104" height="110" rx="10" fill="#fbf7f1" />
        <text x="110" y="190" textAnchor="middle" fontFamily="system-ui" fontWeight="800" fontSize="22" fill="#5b3420">JEFFER</text>
        <text x="110" y="216" textAnchor="middle" fontFamily="system-ui" fontWeight="700" fontSize="15" fill="#c9933a">DATES DRINK</text>
        <text x="110" y="244" textAnchor="middle" fontFamily="system-ui" fontSize="12" fill="#6f5d50">350 ml</text>
      </svg>
    </div>
  )
}
