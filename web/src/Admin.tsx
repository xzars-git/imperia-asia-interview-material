import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Alert, Button, Card, CardContent, MenuItem, Table, TableBody, TableCell, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { api } from './api'

type Dashboard = {
  days: number; visits: number; wa_clicks: number; click_rate: number; leads: number
  by_source: { source: string; visits: number; wa_clicks: number; leads: number }[]
  projection: { factor: number; wa_clicks: number | null; leads: number | null }
}
type Lead = {
  id: string; full_name: string; whatsapp: string; emirate: string; business_type: string
  status: string; notes: string; utm_source: string; created_at: string
}

export default function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null)
  useEffect(() => { api('/api/admin/leads').then(() => setAuthed(true), () => setAuthed(false)) }, [])
  if (authed === null) return null
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6">
      <h1 className="m-0 mb-4 text-2xl font-semibold text-ink">Jeffer UAE Â· Admin</h1>
      {authed ? <><Stats /><Leads /></> : <Login onDone={() => setAuthed(true)} />}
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
    <form onSubmit={submit} className="flex max-w-sm flex-col gap-3">
      <TextField type="password" label="Admin password" value={password} onChange={e => setPassword(e.target.value)} autoFocus />
      <Button type="submit" variant="contained">Log in</Button>
      {error && <Alert severity="error">{error}</Alert>}
    </form>
  )
}

function Stats() {
  const [days, setDays] = useState(7)
  const [factor, setFactor] = useState('1')
  const [d, setD] = useState<Dashboard | null>(null)
  useEffect(() => {
    api<Dashboard>(`/api/admin/dashboard?days=${days}&factor=${factor || 1}`).then(setD).catch(() => {})
  }, [days, factor])
  if (!d) return null

  const kpis: [string, string][] = [
    ['Visits', String(d.visits)],
    ['WhatsApp clicks', String(d.wa_clicks)],
    ['Click rate', `${(d.click_rate * 100).toFixed(1)}%`],
    ['Reseller leads', String(d.leads)],
  ]
  const proj = (n: number | null) => (n === null ? 'Not enough data' : String(n))

  return (
    <>
      <ToggleButtonGroup exclusive size="small" value={days} onChange={(_, v) => v && setDays(v)} sx={{ mb: 2 }}>
        <ToggleButton value={7}>Last 7 days</ToggleButton>
        <ToggleButton value={30}>Last 30 days</ToggleButton>
      </ToggleButtonGroup>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map(([label, value]) => (
          <Card key={label} variant="outlined"><CardContent>
            <div className="text-sm text-ink-muted">{label}</div>
            <div className="text-3xl font-semibold">{value}</div>
          </CardContent></Card>
        ))}
      </div>

      <Card variant="outlined" sx={{ mt: 3 }}><CardContent>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-lg font-semibold text-ink">Next week projection</h2>
            <p className="m-0 text-sm text-ink-muted">Average of the last 4 full weeks Ã— seasonal factor (e.g. 1.8 for Ramadan)</p>
          </div>
          <TextField size="small" type="number" label="Seasonal factor" value={factor}
            onChange={e => setFactor(e.target.value)} slotProps={{ htmlInput: { min: 0.1, max: 5, step: 0.1 } }} sx={{ width: 150 }} />
        </div>
        <div className="mt-3 flex gap-8">
          <div><div className="text-sm text-ink-muted">WhatsApp clicks</div><div className="text-2xl font-semibold">{proj(d.projection.wa_clicks)}</div></div>
          <div><div className="text-sm text-ink-muted">Reseller leads</div><div className="text-2xl font-semibold">{proj(d.projection.leads)}</div></div>
        </div>
      </CardContent></Card>

      <h2 className="mb-2 mt-6 text-lg font-semibold text-ink">By traffic source (UTM)</h2>
      <Card variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead><TableRow><TableCell>Source</TableCell><TableCell align="right">Visits</TableCell><TableCell align="right">WhatsApp clicks</TableCell><TableCell align="right">Leads</TableCell></TableRow></TableHead>
          <TableBody>
            {d.by_source.length === 0 && <TableRow><TableCell colSpan={4}>No data yet.</TableCell></TableRow>}
            {d.by_source.map(s => (
              <TableRow key={s.source}><TableCell>{s.source}</TableCell><TableCell align="right">{s.visits}</TableCell><TableCell align="right">{s.wa_clicks}</TableCell><TableCell align="right">{s.leads}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  )
}

function Leads() {
  const [leads, setLeads] = useState<Lead[]>([])
  const load = useCallback(() => { api<Lead[]>('/api/admin/leads').then(setLeads).catch(() => {}) }, [])
  useEffect(load, [load])

  const save = (l: Lead, patch: Partial<Lead>) => {
    const next = { ...l, ...patch }
    setLeads(ls => ls.map(x => (x.id === l.id ? next : x)))
    api(`/api/admin/leads/${encodeURIComponent(l.id)}`, { method: 'PATCH', body: JSON.stringify({ status: next.status, notes: next.notes }) }).catch(load)
  }

  return (
    <>
      <h2 className="mb-2 mt-6 text-lg font-semibold text-ink">Reseller leads</h2>
      <Card variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead><TableRow>
            <TableCell>Date</TableCell><TableCell>Name</TableCell><TableCell>WhatsApp</TableCell><TableCell>Emirate</TableCell>
            <TableCell>Business</TableCell><TableCell>Source</TableCell><TableCell>Status</TableCell><TableCell>Notes</TableCell>
          </TableRow></TableHead>
          <TableBody>
            {leads.length === 0 && <TableRow><TableCell colSpan={8}>No leads yet.</TableCell></TableRow>}
            {leads.map(l => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap">{l.created_at.slice(0, 10)}</TableCell>
                <TableCell>{l.full_name}</TableCell>
                <TableCell><a href={`https://wa.me/${l.whatsapp.replace('+', '')}`} target="_blank" rel="noreferrer">{l.whatsapp}</a></TableCell>
                <TableCell>{l.emirate}</TableCell>
                <TableCell>{l.business_type}</TableCell>
                <TableCell>{l.utm_source || 'direct'}</TableCell>
                <TableCell>
                  <TextField select size="small" value={l.status} onChange={e => save(l, { status: e.target.value })}>
                    {['NEW', 'CONTACTED', 'WON', 'LOST'].map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                  </TextField>
                </TableCell>
                <TableCell>
                  <TextField size="small" defaultValue={l.notes} placeholder="Add note"
                    onBlur={e => e.target.value !== l.notes && save(l, { notes: e.target.value })} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  )
}
