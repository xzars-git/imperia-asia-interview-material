import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Alert, Button, MenuItem, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { aed, api, type Product } from './api'

type Src = { source: string; visits: number; wa_clicks: number; leads: number; orders: number; revenue_fils: number }
type Day = { day: string; visits: number; wa_clicks: number; orders: number; revenue_fils: number }
type Dashboard = {
  days: number; visits: number; wa_clicks: number; click_rate: number; leads: number
  orders: number; revenue_fils: number; aov_fils: number; order_rate: number
  by_source: Src[]; series: Day[]
  projection: { factor: number; wa_clicks: number | null; leads: number | null; orders: number | null; revenue_fils: number | null }
}
type Lead = { id: string; full_name: string; whatsapp: string; emirate: string; business_type: string; status: string; notes: string; utm_source: string; created_at: string }
type Order = {
  id: string; ref: string; items: { sku: string; name: string; qty: number; unit_price_fils: number }[]; total_fils: number
  full_name: string; whatsapp: string; emirate: string; address: string; note: string; status: string; utm_source: string; created_at: string
}

const TABS = ['Dashboard', 'Orders', 'Leads', 'Products'] as const
type Tab = typeof TABS[number]
const tabFromHash = (): Tab => TABS.find(t => location.hash === `#${t.toLowerCase()}`) ?? 'Dashboard'
const card = 'rounded-[12px] border border-[#e4d9cb] bg-white'
const wa = (n: string) => <a href={`https://wa.me/${n.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="text-accent">{n}</a>
const date = (s: string) => s.slice(0, 16).replace('T', ' ')

export default function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [tab, setTab] = useState<Tab>(tabFromHash)
  useEffect(() => { api('/api/admin/leads').then(() => setAuthed(true), () => setAuthed(false)) }, [])
  useEffect(() => { const f = () => setTab(tabFromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (authed === null) return null
  if (!authed) return <Login onDone={() => setAuthed(true)} />

  const logout = () => api('/api/admin/logout', { method: 'POST' }).finally(() => setAuthed(false))
  return (
    <div className="min-h-screen bg-surface text-ink md:grid md:grid-cols-[220px_1fr]">
      <aside className="glass sticky top-0 z-10 flex items-center gap-1 overflow-x-auto border-b border-[#e4d9cb] px-3 py-2 md:h-screen md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-4 md:py-6">
        <div className="mr-3 whitespace-nowrap font-semibold md:mb-6 md:mr-0 md:px-3">JEFFER <span className="text-gold">ADMIN</span></div>
        {TABS.map(t => (
          <a key={t} href={`#${t.toLowerCase()}`} aria-current={tab === t ? 'page' : undefined}
            className={`whitespace-nowrap rounded-[8px] px-3 py-2 text-[15px] no-underline ${tab === t ? 'bg-ink font-semibold text-surface' : 'text-ink-secondary hover:bg-surface-alt'}`}>{t}</a>
        ))}
        <div className="ml-auto flex gap-1 md:ml-0 md:mt-auto md:flex-col">
          <a href="/" className="whitespace-nowrap px-3 py-2 text-[14px] text-ink-muted no-underline hover:text-ink">View store ↗</a>
          <button onClick={logout} className="cursor-pointer whitespace-nowrap border-0 bg-transparent px-3 py-2 text-left text-[14px] text-ink-muted hover:text-ink">Log out</button>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 md:px-8 md:py-8">
        <h1 className="m-0 mb-6 text-[28px] font-semibold">{tab}</h1>
        {tab === 'Dashboard' && <Stats />}
        {tab === 'Orders' && <Orders />}
        {tab === 'Leads' && <Leads />}
        {tab === 'Products' && <Products />}
      </main>
    </div>
  )
}

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) }); onDone() }
    catch (err) { setError((err as Error).message) }
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-alt px-4">
      <form onSubmit={submit} className={`${card} flex w-full max-w-sm flex-col gap-4 p-8`}>
        <div className="font-semibold">JEFFER <span className="text-gold">ADMIN</span></div>
        <h1 className="m-0 text-[24px] font-semibold text-ink">Sign in</h1>
        <TextField type="password" label="Admin password" value={password} onChange={e => setPassword(e.target.value)} autoFocus autoComplete="current-password" />
        <Button type="submit" variant="contained" disableElevation sx={{ borderRadius: 'var(--radius-pill)', py: 1.25 }}>Sign in</Button>
        {error && <Alert severity="error">{error}</Alert>}
      </form>
    </div>
  )
}

function Stats() {
  const [days, setDays] = useState(7)
  const [factor, setFactor] = useState('1')
  const [d, setD] = useState<Dashboard | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api<Dashboard>(`/api/admin/dashboard?days=${days}&factor=${factor || 1}`).then(x => { setD(x); setError('') }).catch(e => setError(e.message))
  }, [days, factor])
  if (error) return <Alert severity="error">{error}</Alert>
  if (!d) return <p className="text-ink-muted">Loading…</p>

  const pct = (n: number) => `${(n * 100).toFixed(1)}%`
  const kpis: [string, string, string?][] = [
    ['Revenue', aed(d.revenue_fils), 'cancelled orders excluded'],
    ['Orders', String(d.orders), `${pct(d.order_rate)} of visits`],
    ['Avg. order', aed(d.aov_fils)],
    ['Visits', String(d.visits)],
    ['WhatsApp clicks', String(d.wa_clicks), `${pct(d.click_rate)} of visits`],
    ['Reseller leads', String(d.leads)],
  ]
  const proj = (n: number | null, money = false) => (n === null ? '—' : money ? aed(n) : String(n))

  return (
    <div className="flex flex-col gap-6">
      <ToggleButtonGroup exclusive size="small" value={days} onChange={(_, v) => v && setDays(v)}>
        {[7, 30, 90].map(n => <ToggleButton key={n} value={n} sx={{ px: 2 }}>Last {n} days</ToggleButton>)}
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

      <section className={`${card} p-5`}>
        <h2 className="m-0 text-[17px] font-semibold">Revenue per day</h2>
        <Bars series={d.series} />
      </section>

      <section className={`${card} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-[17px] font-semibold">Next week projection</h2>
            <p className="m-0 text-[13px] text-ink-muted">Average of the last 4 full weeks × seasonal factor (e.g. 1.8 for Ramadan). Needs 2 full weeks of data.</p>
          </div>
          <TextField size="small" type="number" label="Seasonal factor" value={factor}
            onChange={e => setFactor(e.target.value)} slotProps={{ htmlInput: { min: 0.1, max: 5, step: 0.1 } }} sx={{ width: 150 }} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {([['Revenue', proj(d.projection.revenue_fils, true)], ['Orders', proj(d.projection.orders)], ['WhatsApp clicks', proj(d.projection.wa_clicks)], ['Leads', proj(d.projection.leads)]] as const).map(([l, v]) => (
            <div key={l}><div className="text-[13px] text-ink-muted">{l}</div><div className="text-[22px] font-semibold tabular-nums">{v}</div></div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="m-0 mb-3 text-[17px] font-semibold">By traffic source (UTM)</h2>
        <TableCard head={['Source', 'Visits', 'WA clicks', 'Leads', 'Orders', 'Revenue']} empty={d.by_source.length === 0}>
          {d.by_source.map(s => (
            <TableRow key={s.source}>
              <TableCell>{s.source}</TableCell>
              {[s.visits, s.wa_clicks, s.leads, s.orders].map((n, i) => <TableCell key={i} align="right">{n}</TableCell>)}
              <TableCell align="right">{aed(s.revenue_fils)}</TableCell>
            </TableRow>
          ))}
        </TableCard>
      </section>
    </div>
  )
}

// Plain SVG bars: one series, no chart library needed.
function Bars({ series }: { series: Day[] }) {
  const max = Math.max(1, ...series.map(s => s.revenue_fils))
  const w = 100 / series.length
  return (
    <div className="mt-4">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-[160px] w-full" role="img" aria-label="Revenue per day">
        {series.map((s, i) => {
          const h = (s.revenue_fils / max) * 38
          return <rect key={s.day} x={i * w + w * 0.15} y={40 - h} width={w * 0.7} height={Math.max(h, 0.3)} fill={s.revenue_fils ? 'var(--color-accent)' : '#e4d9cb'} rx={0.4}>
            <title>{`${s.day}: ${aed(s.revenue_fils)}, ${s.orders} orders, ${s.visits} visits`}</title>
          </rect>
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
        <TableHead><TableRow>{head.map((h, i) => <TableCell key={h} align={i && /Visits|clicks|Leads|Orders|Revenue|Total|Price/.test(h) ? 'right' : 'left'} sx={{ fontWeight: 600, color: 'var(--color-ink-muted)' }}>{h}</TableCell>)}</TableRow></TableHead>
        <TableBody>{empty ? <TableRow><TableCell colSpan={head.length} sx={{ color: 'var(--color-ink-muted)' }}>Nothing here yet.</TableCell></TableRow> : children}</TableBody>
      </Table>
    </div>
  )
}

function useList<T>(path: string) {
  const [rows, setRows] = useState<T[] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => { api<T[]>(path).then(setRows).catch(e => setError(e.message)) }, [path])
  useEffect(load, [load])
  return { rows, setRows, error, load }
}

const ORDER_STATUSES = ['NEW', 'CONFIRMED', 'DELIVERED', 'CANCELLED']

function Orders() {
  const { rows, setRows, error, load } = useList<Order>('/api/admin/orders')
  const [filter, setFilter] = useState('ALL')
  if (error) return <Alert severity="error">{error}</Alert>
  if (!rows) return <p className="text-ink-muted">Loading…</p>

  const setStatus = (o: Order, status: string) => {
    setRows(rs => rs!.map(x => (x.id === o.id ? { ...x, status } : x)))
    api(`/api/admin/orders/${encodeURIComponent(o.id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }).catch(load)
  }
  const shown = filter === 'ALL' ? rows : rows.filter(o => o.status === filter)
  const count = (s: string) => rows.filter(o => o.status === s).length

  return (
    <div className="flex flex-col gap-4">
      <ToggleButtonGroup exclusive size="small" value={filter} onChange={(_, v) => v && setFilter(v)}>
        <ToggleButton value="ALL" sx={{ px: 2 }}>All {rows.length}</ToggleButton>
        {ORDER_STATUSES.map(s => <ToggleButton key={s} value={s} sx={{ px: 2 }}>{s.toLowerCase()} {count(s)}</ToggleButton>)}
      </ToggleButtonGroup>
      <TableCard head={['Date', 'Ref', 'Customer', 'Items', 'Total', 'Delivery', 'Status']} empty={shown.length === 0}>
        {shown.map(o => (
          <TableRow key={o.id} sx={{ opacity: o.status === 'CANCELLED' ? 0.55 : 1 }}>
            <TableCell className="whitespace-nowrap">{date(o.created_at)}</TableCell>
            <TableCell className="whitespace-nowrap font-semibold">{o.ref}</TableCell>
            <TableCell>{o.full_name}<br />{wa(o.whatsapp)}<div className="t-caption text-ink-muted">via {o.utm_source || 'direct'}</div></TableCell>
            <TableCell>{o.items.map(i => <div key={i.sku} className="whitespace-nowrap">{i.qty} × {i.name}</div>)}</TableCell>
            <TableCell align="right" className="whitespace-nowrap font-semibold">{aed(o.total_fils)}</TableCell>
            <TableCell sx={{ minWidth: 180 }}>{o.emirate}<div className="text-[13px] text-ink-muted">{o.address}</div>{o.note && <div className="text-[13px] italic text-ink-muted">“{o.note}”</div>}</TableCell>
            <TableCell>
              <TextField select size="small" value={o.status} onChange={e => setStatus(o, e.target.value)} aria-label={`Status of ${o.ref}`}>
                {ORDER_STATUSES.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </TextField>
            </TableCell>
          </TableRow>
        ))}
      </TableCard>
    </div>
  )
}

function Leads() {
  const { rows, setRows, error, load } = useList<Lead>('/api/admin/leads')
  if (error) return <Alert severity="error">{error}</Alert>
  if (!rows) return <p className="text-ink-muted">Loading…</p>

  const save = (l: Lead, patch: Partial<Lead>) => {
    const next = { ...l, ...patch }
    setRows(ls => ls!.map(x => (x.id === l.id ? next : x)))
    api(`/api/admin/leads/${encodeURIComponent(l.id)}`, { method: 'PATCH', body: JSON.stringify({ status: next.status, notes: next.notes }) }).catch(load)
  }
  return (
    <TableCard head={['Date', 'Name', 'WhatsApp', 'Emirate', 'Business', 'Source', 'Status', 'Notes']} empty={rows.length === 0}>
      {rows.map(l => (
        <TableRow key={l.id}>
          <TableCell className="whitespace-nowrap">{date(l.created_at)}</TableCell>
          <TableCell>{l.full_name}</TableCell>
          <TableCell>{wa(l.whatsapp)}</TableCell>
          <TableCell>{l.emirate}</TableCell>
          <TableCell>{l.business_type}</TableCell>
          <TableCell>{l.utm_source || 'direct'}</TableCell>
          <TableCell>
            <TextField select size="small" value={l.status} onChange={e => save(l, { status: e.target.value })} aria-label={`Status of ${l.full_name}`}>
              {['NEW', 'CONTACTED', 'WON', 'LOST'].map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </TextField>
          </TableCell>
          <TableCell>
            <TextField size="small" defaultValue={l.notes} placeholder="Add note" aria-label={`Notes for ${l.full_name}`}
              onBlur={e => e.target.value !== l.notes && save(l, { notes: e.target.value })} />
          </TableCell>
        </TableRow>
      ))}
    </TableCard>
  )
}

function Products() {
  const { rows, error, load } = useList<Product>('/api/admin/products')
  if (error) return <Alert severity="error">{error}</Alert>
  if (!rows) return <p className="text-ink-muted">Loading…</p>
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-ink-secondary">Prices are in AED. Changes show on the store within a minute.</p>
      {rows.map(p => <ProductRow key={p.sku} p={p} onSaved={load} />)}
    </div>
  )
}

function ProductRow({ p, onSaved }: { p: Product; onSaved: () => void }) {
  const init = {
    name: p.name, bottle_count: String(p.bottle_count), price: String(p.price_fils / 100),
    compare_at: p.compare_at_fils ? String(p.compare_at_fils / 100) : '', badge: p.badge ?? '',
    perks: p.perks.join('\n'), active: p.active, sort_order: String(p.sort_order),
  }
  const [f, setF] = useState(init)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const dirty = JSON.stringify(f) !== JSON.stringify(init)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setMsg(null) }
  const fils = (s: string) => Math.round(parseFloat(s) * 100)

  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      await api(`/api/admin/products/${encodeURIComponent(p.sku)}`, {
        method: 'PUT', body: JSON.stringify({
          sku: p.sku, name: f.name, bottle_count: +f.bottle_count, price_fils: fils(f.price),
          compare_at_fils: f.compare_at ? fils(f.compare_at) : null, badge: f.badge || null,
          perks: f.perks.split('\n').map(s => s.trim()).filter(Boolean), active: f.active, sort_order: +f.sort_order,
        }),
      })
      setMsg({ ok: true, text: 'Saved.' })
      onSaved()
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }) }
  }

  return (
    <form onSubmit={save} className={`${card} grid gap-3 p-5 md:grid-cols-6`} style={{ opacity: f.active ? 1 : 0.7 }}>
      <div className="flex items-center justify-between md:col-span-6">
        <div><span className="font-semibold">{p.sku}</span> <span className="text-ink-muted">· {aed(fils(f.price) || 0)}</span></div>
        <label className="flex items-center text-[14px] text-ink-secondary">On sale<Switch checked={f.active} onChange={e => { setF({ ...f, active: e.target.checked }); setMsg(null) }} color="secondary" /></label>
      </div>
      <TextField size="small" label="Name" value={f.name} onChange={set('name')} required sx={{ gridColumn: { md: 'span 2' } }} />
      <TextField size="small" label="Bottles" type="number" value={f.bottle_count} onChange={set('bottle_count')} required />
      <TextField size="small" label="Price (AED)" type="number" value={f.price} onChange={set('price')} required slotProps={{ htmlInput: { step: 0.01, min: 0.01 } }} />
      <TextField size="small" label="Was (AED)" type="number" value={f.compare_at} onChange={set('compare_at')} slotProps={{ htmlInput: { step: 0.01 } }} helperText="Optional" />
      <TextField size="small" label="Order" type="number" value={f.sort_order} onChange={set('sort_order')} />
      <TextField size="small" label="Badge" value={f.badge} onChange={set('badge')} helperText="e.g. Best value" sx={{ gridColumn: { md: 'span 2' } }} />
      <TextField size="small" label="Perks, one per line" multiline minRows={2} value={f.perks} onChange={set('perks')} sx={{ gridColumn: { md: 'span 4' } }} />
      <div className="flex items-center gap-3 md:col-span-6">
        <Button type="submit" variant="contained" disableElevation disabled={!dirty} sx={{ borderRadius: 'var(--radius-pill)', px: 3 }}>Save</Button>
        {dirty && <Button color="inherit" onClick={() => { setF(init); setMsg(null) }}>Discard</Button>}
        {msg && <span role="status" className={msg.ok ? 'text-accent' : 'text-[#b3261e]'}>{msg.text}</span>}
      </div>
    </form>
  )
}
