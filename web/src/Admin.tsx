// Demo admin (lazy-loaded with MUI, so the shop stays light). Reads and writes the same local store as the shop.
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Alert, Button, CssBaseline, MenuItem, StyledEngineProvider, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, ThemeProvider, ToggleButton, ToggleButtonGroup, createTheme } from '@mui/material'
import { aed } from './data/catalog'
import { STATUSES, resetDemo, update, useProducts, useStore, type Lead, type Order, type State } from './store'

const theme = createTheme({
  palette: {
    primary: { main: '#3a2214' }, secondary: { main: '#187a42', contrastText: '#fff' }, success: { main: '#187a42' },
    background: { default: '#fbf7f1' }, text: { primary: '#3a2214', secondary: '#66513f' },
  },
  shape: { borderRadius: 12 },
  breakpoints: { values: { xs: 0, sm: 600, md: 735, lg: 1069, xl: 1441 } },
  typography: { fontFamily: "'Archivo', system-ui, sans-serif", fontWeightBold: 600, button: { textTransform: 'none', fontWeight: 600 } },
})

const PASSWORD = 'jeffer-demo' // printed on the login card: this is a demo, not security
const TABS = ['Dashboard', 'Orders', 'Leads', 'Products'] as const
type Tab = typeof TABS[number]
const card = 'rounded-[12px] border border-[#e4d9cb] bg-white'
const date = (s: string) => new Date(s).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', dateStyle: 'short', timeStyle: 'short' })
const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const human = (s: string) => s.toLowerCase().replace(/_/g, ' ')

export default function Admin() {
  const [authed, setAuthed] = useState(() => { try { return sessionStorage.getItem('jdd_admin') === '1' } catch { return false } })
  const [tab, setTab] = useState<Tab>('Dashboard')
  document.title = 'Admin · Jeffer Dates Drink UAE'
  const signIn = () => { try { sessionStorage.setItem('jdd_admin', '1') } catch { /* fine */ } setAuthed(true) }
  const logout = () => { try { sessionStorage.removeItem('jdd_admin') } catch { /* fine */ } setAuthed(false) }
  return (
    <StyledEngineProvider enableCssLayer>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {!authed ? <Login onDone={signIn} /> : (
          <div className="min-h-screen bg-surface text-ink md:grid md:grid-cols-[220px_1fr]" style={{ fontFamily: "'Archivo', system-ui, sans-serif" }}>
            <aside className="glass sticky top-0 z-10 flex items-center gap-1 overflow-x-auto border-b border-[#e4d9cb] px-3 py-2 md:h-screen md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-4 md:py-6">
              <div className="mr-3 whitespace-nowrap font-semibold md:mb-6 md:mr-0 md:px-3">JEFFER <span className="text-gold">ADMIN</span></div>
              <nav aria-label="Admin" className="contents">
                {TABS.map(t => (
                  <button key={t} onClick={() => setTab(t)} aria-current={tab === t ? 'page' : undefined}
                    className={`cursor-pointer whitespace-nowrap rounded-[8px] border-0 px-3 py-2 text-left text-[15px] ${tab === t ? 'bg-ink font-semibold text-surface' : 'bg-transparent text-ink-secondary hover:bg-surface-alt'}`}>{t}</button>
                ))}
              </nav>
              <div className="ml-auto flex gap-1 md:ml-0 md:mt-auto md:flex-col">
                <a href="/" className="whitespace-nowrap px-3 py-2 text-[14px] text-ink-muted no-underline hover:text-ink">View store ↗</a>
                <button onClick={() => confirm('Reset all demo data? Your test orders, leads and edits on this browser are removed and the 30 days of sample data come back.') && resetDemo()}
                  className="cursor-pointer whitespace-nowrap border-0 bg-transparent px-3 py-2 text-left text-[14px] text-ink-muted hover:text-ink">Reset demo data</button>
                <button onClick={logout} className="cursor-pointer whitespace-nowrap border-0 bg-transparent px-3 py-2 text-left text-[14px] text-ink-muted hover:text-ink">Log out</button>
              </div>
            </aside>
            <main className="min-w-0 px-4 py-6 md:px-8 md:py-8">
              <h1 className="m-0 text-[28px] font-semibold">{tab}</h1>
              <p className="m-0 mb-6 mt-1 text-[14px] text-ink-muted">Demo data in this browser: 30 days of sample traffic plus everything you do in the shop.</p>
              {tab === 'Dashboard' && <Stats />}
              {tab === 'Orders' && <Orders />}
              {tab === 'Leads' && <Leads />}
              {tab === 'Products' && <Products />}
            </main>
          </div>
        )}
      </ThemeProvider>
    </StyledEngineProvider>
  )
}

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => { e.preventDefault(); if (password === PASSWORD) onDone(); else setError('Wrong password. The demo password is shown above.') }
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-alt px-4" style={{ fontFamily: "'Archivo', system-ui, sans-serif" }}>
      <form onSubmit={submit} className={`${card} flex w-full max-w-sm flex-col gap-4 p-8`}>
        <div className="font-semibold">JEFFER <span className="text-gold">ADMIN</span></div>
        <h1 className="m-0 text-[24px] font-semibold text-ink">Sign in</h1>
        <Alert severity="info">Demo password: <b>{PASSWORD}</b></Alert>
        <TextField type="password" label="Admin password" value={password} onChange={e => setPassword(e.target.value)} autoFocus autoComplete="current-password" />
        <Button type="submit" variant="contained" disableElevation sx={{ borderRadius: 'var(--radius-pill)', py: 1.25 }}>Sign in</Button>
        {error && <Alert severity="error">{error}</Alert>}
        <a href="/" className="text-center text-[14px] text-ink-muted">Back to the store</a>
      </form>
    </main>
  )
}

// ---------- Numbers: seed aggregates + live events + orders, for the last N days.
type Src = { source: string; visits: number; carts: number; orders: number; revenue: number; leads: number }
const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10)

function dashboard(s: State, days: number, factor: number) {
  const now = Date.now(), from = dayKey(now - (days - 1) * 864e5)
  const keys = Array.from({ length: days }, (_, i) => dayKey(now - (days - 1 - i) * 864e5))
  const funnel = { view: 0, product_view: 0, add_to_cart: 0, checkout_start: 0, order: 0 }
  const src: Record<string, Src> = {}
  const S = (k: string) => (src[k] ??= { source: k, visits: 0, carts: 0, orders: 0, revenue: 0, leads: 0 })
  for (const r of s.seed) if (r.day >= from) {
    funnel.view += r.view; funnel.product_view += r.product_view; funnel.add_to_cart += r.add_to_cart; funnel.checkout_start += r.checkout_start
    S(r.source).visits += r.view; S(r.source).carts += r.add_to_cart
  }
  for (const e of s.events) if (e.t.slice(0, 10) >= from) {
    if (e.type in funnel && e.type !== 'order') funnel[e.type as keyof typeof funnel]++
    if (e.type === 'view') S(e.source).visits++
    if (e.type === 'add_to_cart') S(e.source).carts++
  }
  const orders = s.orders.filter(o => o.created.slice(0, 10) >= from && o.status !== 'CANCELLED')
  const series = keys.map(day => ({ day, revenue: 0, orders: 0 }))
  for (const o of orders) {
    funnel.order++
    S(o.source).orders++; S(o.source).revenue += o.total
    const d = series.find(x => x.day === o.created.slice(0, 10)); if (d) { d.orders++; d.revenue += o.total }
  }
  for (const l of s.leads) if (l.created.slice(0, 10) >= from) S(l.source).leads++
  const revenue = orders.reduce((a, o) => a + o.total, 0)
  const vouchers: Record<string, { n: number; off: number }> = {}
  for (const o of orders) if (o.voucher) { const v = (vouchers[o.voucher] ??= { n: 0, off: 0 }); v.n++; v.off += o.discount + (o.voucher === 'FREESHIP' ? 1500 : 0) }
  const bigShare = orders.length ? orders.filter(o => o.items.some(i => i.bottles >= 12)).length / orders.length : 0

  // Projection: average of the last 4 full weeks (ending yesterday) × seasonal factor.
  const weeks = [0, 1, 2, 3].map(w => {
    const end = dayKey(now - (1 + w * 7) * 864e5), start = dayKey(now - (7 + w * 7) * 864e5)
    const os = s.orders.filter(o => o.created.slice(0, 10) >= start && o.created.slice(0, 10) <= end && o.status !== 'CANCELLED')
    const visits = s.seed.filter(r => r.day >= start && r.day <= end).reduce((a, r) => a + r.view, 0) + s.events.filter(e => e.type === 'view' && e.t.slice(0, 10) >= start && e.t.slice(0, 10) <= end).length
    return { orders: os.length, revenue: os.reduce((a, o) => a + o.total, 0), visits, has: visits > 0 }
  }).filter(w => w.has)
  const avg = (k: 'orders' | 'revenue' | 'visits') => weeks.length >= 2 ? Math.round(weeks.reduce((a, w) => a + w[k], 0) / weeks.length * factor) : null

  return {
    funnel, revenue, orders: orders.length, aov: orders.length ? Math.round(revenue / orders.length) : 0, conv: funnel.view ? funnel.order / funnel.view : 0,
    leads: s.leads.filter(l => l.created.slice(0, 10) >= from).length, series, bySource: Object.values(src).sort((a, b) => b.revenue - a.revenue),
    vouchers, voucherRate: orders.length ? orders.filter(o => o.voucher).length / orders.length : 0, bigShare,
    projection: { orders: avg('orders'), revenue: avg('revenue'), visits: avg('visits'), weeks: weeks.length },
  }
}

function Stats() {
  const s = useStore()
  const [days, setDays] = useState(30)
  const [factor, setFactor] = useState('1')
  const d = useMemo(() => dashboard(s, days, Math.min(5, Math.max(0.1, +factor || 1))), [s, days, factor])
  const kpis: [string, string, string?][] = [
    ['Revenue', aed(d.revenue), 'cancelled orders excluded'],
    ['Orders', String(d.orders), `${pct(d.conv)} of visits`],
    ['Avg. order value', aed(d.aov)],
    ['Visits', d.funnel.view.toLocaleString('en')],
    ['Voucher use', pct(d.voucherRate), 'of orders'],
    ['Family Box or bigger', pct(d.bigShare), 'target 40% or more'],
  ]
  const steps: [string, number][] = [['Visits', d.funnel.view], ['Product views', d.funnel.product_view], ['Add to cart', d.funnel.add_to_cart], ['Checkout started', d.funnel.checkout_start], ['Orders', d.funnel.order]]
  const proj = (n: number | null, money = false) => (n === null ? 'Not enough data' : money ? aed(n) : n.toLocaleString('en'))

  return (
    <div className="flex flex-col gap-6">
      <ToggleButtonGroup exclusive size="small" value={days} onChange={(_, v) => v && setDays(v)} aria-label="Date range">
        {[7, 30].map(n => <ToggleButton key={n} value={n} sx={{ px: 2 }}>Last {n} days</ToggleButton>)}
      </ToggleButtonGroup>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {kpis.map(([label, value, sub]) => (
          <div key={label} className={`${card} p-5`}>
            <div className="text-[13px] text-ink-muted">{label}</div>
            <div className="mt-1 text-[28px] font-semibold tabular-nums">{value}</div>
            {sub && <div className="t-caption text-ink-muted">{sub}</div>}
          </div>
        ))}
      </div>

      <section className={`${card} p-5`} aria-labelledby="fn-t">
        <h2 id="fn-t" className="m-0 text-[17px] font-semibold">Funnel</h2>
        <p className="m-0 text-[13px] text-ink-muted">Each bar is a share of visits; the percentage is the step from the bar above.</p>
        <ol className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
          {steps.map(([label, n], i) => (
            <li key={label} className="grid grid-cols-[130px_1fr_120px] items-center gap-3 text-[14px]">
              <span>{label}</span>
              <span className="h-7 rounded-[6px] bg-surface-alt"><span className="block h-full rounded-[6px] bg-[#f0913a]" style={{ width: `${Math.max(1, (n / Math.max(1, steps[0][1])) * 100)}%` }} /></span>
              <span className="text-right tabular-nums">{n.toLocaleString('en')}{i > 0 && <span className="text-ink-muted"> · {pct(n / Math.max(1, steps[i - 1][1]))}</span>}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${card} p-5`}>
        <h2 className="m-0 text-[17px] font-semibold">Revenue per day</h2>
        <Bars series={d.series} />
      </section>

      <section>
        <h2 className="m-0 mb-3 text-[17px] font-semibold">By traffic source (UTM, last touch)</h2>
        <TableCard head={['Source', 'Visits', 'Add to cart', 'Orders', 'Conv.', 'Revenue', 'Leads']} empty={d.bySource.length === 0}>
          {d.bySource.map(x => (
            <TableRow key={x.source}>
              <TableCell>{x.source}</TableCell>
              {[x.visits, x.carts, x.orders].map((n, i) => <TableCell key={i} align="right">{n.toLocaleString('en')}</TableCell>)}
              <TableCell align="right">{x.visits ? pct(x.orders / x.visits) : '0%'}</TableCell>
              <TableCell align="right">{aed(x.revenue)}</TableCell>
              <TableCell align="right">{x.leads}</TableCell>
            </TableRow>
          ))}
        </TableCard>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={`${card} p-5`}>
          <h2 className="m-0 text-[17px] font-semibold">Vouchers</h2>
          <ul className="m-0 mt-3 list-none p-0 text-[14px]">
            {Object.entries(d.vouchers).map(([k, v]) => <li key={k} className="flex justify-between border-b border-[#e4d9cb] py-2"><b>{k}</b><span>{v.n} orders · {aed(v.off)} given</span></li>)}
            {!Object.keys(d.vouchers).length && <li className="text-ink-muted">No voucher orders in this range.</li>}
          </ul>
        </section>
        <section className={`${card} p-5`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-[17px] font-semibold">Next week projection</h2>
              <p className="m-0 max-w-[36ch] text-[13px] text-ink-muted">Average of the last {d.projection.weeks} full weeks × seasonal factor (for example 1.8 for Ramadan).</p>
            </div>
            <TextField size="small" type="number" label="Seasonal factor" value={factor} onChange={e => setFactor(e.target.value)} slotProps={{ htmlInput: { min: 0.1, max: 5, step: 0.1 } }} sx={{ width: 150 }} />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-4">
            {([['Revenue', proj(d.projection.revenue, true)], ['Orders', proj(d.projection.orders)], ['Visits', proj(d.projection.visits)]] as const).map(([l, v]) => (
              <div key={l}><div className="text-[13px] text-ink-muted">{l}</div><div className="text-[20px] font-semibold tabular-nums">{v}</div></div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

function Bars({ series }: { series: { day: string; revenue: number; orders: number }[] }) {
  const max = Math.max(1, ...series.map(s => s.revenue))
  const w = 100 / series.length
  return (
    <div className="mt-4">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-[160px] w-full" role="img" aria-label="Revenue per day">
        {series.map((s, i) => {
          const h = (s.revenue / max) * 38
          return <rect key={s.day} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={Math.max(h, 0.3)} fill={s.revenue ? '#f0913a' : '#e4d9cb'} rx={0.4}><title>{`${s.day}: ${aed(s.revenue)}, ${s.orders} orders`}</title></rect>
        })}
      </svg>
      <div className="t-caption mt-1 flex justify-between text-ink-muted"><span>{series[0]?.day}</span><span>max {aed(max === 1 ? 0 : max)}</span><span>{series[series.length - 1]?.day}</span></div>
    </div>
  )
}

function TableCard({ head, empty, children }: { head: string[]; empty: boolean; children: ReactNode }) {
  return (
    <div className={`${card} overflow-x-auto`}>
      <Table size="small">
        <TableHead><TableRow>{head.map((h, i) => <TableCell key={h} align={i && /Visits|cart|Orders|Conv|Revenue|Leads|Total/.test(h) ? 'right' : 'left'} sx={{ fontWeight: 600, color: 'var(--color-ink-muted)' }}>{h}</TableCell>)}</TableRow></TableHead>
        <TableBody>{empty ? <TableRow><TableCell colSpan={head.length} sx={{ color: 'var(--color-ink-muted)' }}>Nothing here yet.</TableCell></TableRow> : children}</TableBody>
      </Table>
    </div>
  )
}

function Orders() {
  const { orders } = useStore()
  const [filter, setFilter] = useState('ALL')
  const [n, setN] = useState(50)
  const setStatus = (o: Order, status: Order['status']) => update(s => ({ orders: s.orders.map(x => (x.id === o.id ? { ...x, status } : x)) }))
  const shown = (filter === 'ALL' ? orders : orders.filter(o => o.status === filter))
  return (
    <div className="flex flex-col gap-4">
      <ToggleButtonGroup exclusive size="small" value={filter} onChange={(_, v) => v && setFilter(v)} sx={{ flexWrap: 'wrap' }} aria-label="Status filter">
        <ToggleButton value="ALL" sx={{ px: 2 }}>All {orders.length}</ToggleButton>
        {STATUSES.map(s => <ToggleButton key={s} value={s} sx={{ px: 2 }}>{human(s)} {orders.filter(o => o.status === s).length}</ToggleButton>)}
      </ToggleButtonGroup>
      <TableCard head={['Date', 'Order', 'Customer', 'Items', 'Total', 'Delivery', 'Status']} empty={shown.length === 0}>
        {shown.slice(0, n).map(o => (
          <TableRow key={o.id} sx={{ opacity: o.status === 'CANCELLED' ? 0.55 : 1, bgcolor: o.id.startsWith('JD-S') ? undefined : '#fff7ea' }}>
            <TableCell className="whitespace-nowrap">{date(o.created)}</TableCell>
            <TableCell className="whitespace-nowrap font-semibold">{o.id}{!o.id.startsWith('JD-S') && <div className="t-caption text-[#b4521f]">from this browser</div>}</TableCell>
            <TableCell>{o.name}<div className="t-caption text-ink-muted">{o.phone} · via {o.source}{o.campaign && ` / ${o.campaign}`}</div></TableCell>
            <TableCell>{o.items.map(i => <div key={i.sku} className="whitespace-nowrap">{i.qty} × {i.name} ({i.bottles})</div>)}</TableCell>
            <TableCell align="right" className="whitespace-nowrap font-semibold">{aed(o.total)}{o.voucher && <div className="t-caption text-ink-muted">{o.voucher}</div>}</TableCell>
            <TableCell sx={{ minWidth: 170 }}>{o.emirate}<div className="text-[13px] text-ink-muted">{o.slot}</div></TableCell>
            <TableCell>
              <TextField select size="small" value={o.status} onChange={e => setStatus(o, e.target.value as Order['status'])} slotProps={{ select: { SelectDisplayProps: { 'aria-label': `Status of ${o.id}` } as object } }}>
                {STATUSES.map(s => <MenuItem key={s} value={s}>{human(s)}</MenuItem>)}
              </TextField>
            </TableCell>
          </TableRow>
        ))}
      </TableCard>
      {shown.length > n && <Button onClick={() => setN(n + 50)} sx={{ alignSelf: 'start' }}>Show 50 more</Button>}
    </div>
  )
}

function Leads() {
  const { leads } = useStore()
  const save = (l: Lead, patch: Partial<Lead>) => update(s => ({ leads: s.leads.map(x => (x.id === l.id ? { ...x, ...patch } : x)) }))
  return (
    <TableCard head={['Date', 'Name', 'WhatsApp', 'Emirate', 'Business', 'Source', 'Status', 'Notes']} empty={leads.length === 0}>
      {leads.map(l => (
        <TableRow key={l.id}>
          <TableCell className="whitespace-nowrap">{date(l.created)}</TableCell>
          <TableCell>{l.name}</TableCell>
          <TableCell className="whitespace-nowrap">{l.phone}</TableCell>
          <TableCell>{l.emirate}</TableCell>
          <TableCell>{l.business}</TableCell>
          <TableCell>{l.source}</TableCell>
          <TableCell>
            <TextField select size="small" value={l.status} onChange={e => save(l, { status: e.target.value })} slotProps={{ select: { SelectDisplayProps: { 'aria-label': `Status of ${l.name}` } as object } }}>
              {['NEW', 'CONTACTED', 'WON', 'LOST'].map(s => <MenuItem key={s} value={s}>{human(s)}</MenuItem>)}
            </TextField>
          </TableCell>
          <TableCell><TextField size="small" defaultValue={l.notes} placeholder="Add note" slotProps={{ htmlInput: { 'aria-label': `Notes for ${l.name}` } }} onBlur={e => e.target.value !== l.notes && save(l, { notes: e.target.value })} /></TableCell>
        </TableRow>
      ))}
    </TableCard>
  )
}

function Products() {
  const products = useProducts(true)
  const { edits } = useStore()
  const edit = (slug: string, patch: Partial<State['edits'][string]>) => update(s => ({ edits: { ...s.edits, [slug]: { ...s.edits[slug], ...patch } } }))
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-ink-secondary">Changes show on the store right away (open it in another tab to see). Prices in AED.</p>
      {products.map(p => (
        <div key={p.slug} className={`${card} grid gap-3 p-5 md:grid-cols-6`} style={{ opacity: p.active ? 1 : 0.7 }}>
          <div className="flex items-center justify-between md:col-span-6">
            <div><span className="font-semibold">{p.name}</span> <span className="text-ink-muted">· {p.category}</span></div>
            <label className="flex items-center text-[14px] text-ink-secondary">On sale<Switch checked={p.active} onChange={e => edit(p.slug, { active: e.target.checked })} color="secondary" /></label>
          </div>
          <TextField size="small" label="Badge" defaultValue={p.badge ?? ''} onBlur={e => edit(p.slug, { badge: e.target.value || null })} sx={{ gridColumn: { md: 'span 2' } }} />
          {p.variants.map(v => (
            <TextField key={v.sku} size="small" type="number" label={`${v.bottles} bottles (AED)`} defaultValue={v.price / 100} slotProps={{ htmlInput: { step: 0.5, min: 1 } }}
              onBlur={e => { const f = Math.round(parseFloat(e.target.value) * 100); if (f > 0 && f !== v.price) edit(p.slug, { prices: { ...edits[p.slug]?.prices, [v.sku]: f } }) }} />
          ))}
        </div>
      ))}
    </div>
  )
}
