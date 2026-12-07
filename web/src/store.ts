// The whole "backend": one object in localStorage (memory if storage is blocked), seeded with
// 30 days of sample traffic and orders so the admin charts have something to show.
import { useMemo, useSyncExternalStore } from 'react'
import { DELIVERY_FEE, EMIRATES, FREE_DELIVERY_FROM, PRODUCTS, VOUCHERS, findVariant, type Product } from './data/catalog'

export type Status = 'PLACED' | 'CONFIRMED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED'
export const STATUSES: Status[] = ['PLACED', 'CONFIRMED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']
export type Line = { sku: string; qty: number }
export type OrderItem = { sku: string; name: string; bottles: number; qty: number; price: number }
export type Order = {
  id: string; created: string; items: OrderItem[]; subtotal: number; discount: number; delivery: number; total: number
  voucher: string | null; name: string; phone: string; emirate: string; area: string; address: string; slot: string
  payment: 'cod' | 'card'; status: Status; source: string; campaign: string
}
export type Lead = { id: string; created: string; name: string; phone: string; emirate: string; business: string; status: string; notes: string; source: string }
export type EventType = 'view' | 'product_view' | 'add_to_cart' | 'checkout_start' | 'order' | 'lead' | 'wa_click'
export type Ev = { t: string; type: EventType; source: string }
export type DayAgg = { day: string; source: string; view: number; product_view: number; add_to_cart: number; checkout_start: number }
type Edit = { active?: boolean; badge?: string | null; prices?: Record<string, number> }
export type State = {
  v: 4; cart: Line[]; voucher: string | null; wishlist: string[]; recent: string[]
  orders: Order[]; leads: Lead[]; events: Ev[]; seed: DayAgg[]; edits: Record<string, Edit>; tourOff: boolean
}

const KEY = 'jdd_v4'
const store = (() => { try { localStorage.setItem('jdd_probe', '1'); return localStorage } catch { return null } })()
const read = (): State | null => { try { const s = JSON.parse(store?.getItem(KEY) ?? 'null'); return s?.v === 4 ? s : null } catch { return null } }

let state: State = read() ?? seeded()
persist()
const subs = new Set<() => void>()
const notify = () => subs.forEach(f => f())
function persist() { try { store?.setItem(KEY, JSON.stringify(state)) } catch { /* full or blocked: keep it in memory */ } }

// Another tab (the shop next to the admin) changed the data: pick it up.
addEventListener('storage', e => { if (e.key === KEY) { state = read() ?? state; notify() } })

export function update(fn: (s: State) => Partial<State>) { state = { ...state, ...fn(state) }; persist(); notify() }
export const getState = () => state
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => state)
export const resetDemo = () => { state = seeded(); persist(); notify() }

export function withEdits(edits: State['edits']): Product[] {
  return PRODUCTS.map(p => {
    const e = edits[p.slug] ?? {}
    return { ...p, active: e.active ?? true, badge: e.badge === undefined ? p.badge : e.badge, variants: p.variants.map(v => ({ ...v, price: e.prices?.[v.sku] ?? v.price })) }
  })
}
/** Products with admin edits applied; hidden ones are left out unless `all`. */
export function useProducts(all = false) {
  const { edits } = useStore()
  return useMemo(() => withEdits(edits).filter(p => all || p.active), [edits, all])
}

// ---- Attribution: last non-direct touch, so each demo UTM link shows up as its own source.
const params = new URLSearchParams(location.search)
if (params.get('utm_source')) {
  try { store?.setItem('jdd_src', params.get('utm_source')!); store?.setItem('jdd_cmp', params.get('utm_campaign') ?? '') } catch { /* ignore */ }
}
export const attribution = () => ({ source: store?.getItem('jdd_src') || params.get('utm_source') || 'direct', campaign: store?.getItem('jdd_cmp') || '' })

export function track(type: EventType) {
  if (type === 'view') {
    try { if (sessionStorage.getItem('jdd_seen')) return; sessionStorage.setItem('jdd_seen', '1') } catch { /* count it */ }
  }
  update(s => ({ events: [...s.events, { t: new Date().toISOString(), type, source: attribution().source }].slice(-2000) }))
}

export function openWhatsApp(message: string) {
  track('wa_click')
  alert(`Demo: this would open WhatsApp to the Dubai office with the message:\n\n${message}`)
}

// ---- Cart maths, shared by the drawer and checkout.
export function priceCart(lines: Line[], products: Product[], code: string | null) {
  const items = lines.flatMap(l => {
    const f = findVariant(products, l.sku)
    return f ? [{ sku: l.sku, name: f.p.name, bottles: f.v.bottles, qty: l.qty, price: f.v.price, was: f.v.was, slug: f.p.slug }] : []
  })
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0)
  const v = code ? VOUCHERS[code] : undefined
  const voucherOk = !!v && subtotal >= (v.min ?? 0)
  const discount = voucherOk ? (v!.percent ? Math.round(subtotal * v!.percent / 100) : v!.off ?? 0) : 0
  const delivery = !items.length || subtotal >= FREE_DELIVERY_FROM || (voucherOk && v!.freeShip) ? 0 : DELIVERY_FEE
  return { items, subtotal, discount, delivery, total: Math.max(0, subtotal - discount + delivery), voucherOk, toFree: Math.max(0, FREE_DELIVERY_FROM - subtotal) }
}

export function setQty(sku: string, qty: number) {
  update(s => {
    const q = Math.max(0, Math.min(50, qty))
    const rest = s.cart.filter(l => l.sku !== sku)
    return { cart: q ? (s.cart.some(l => l.sku === sku) ? s.cart.map(l => (l.sku === sku ? { sku, qty: q } : l)) : [...s.cart, { sku, qty: q }]) : rest }
  })
}
export function addToCart(sku: string, qty = 1) {
  const cur = state.cart.find(l => l.sku === sku)?.qty ?? 0
  setQty(sku, cur + qty)
  track('add_to_cart')
}
export const toggleWish = (slug: string) => update(s => ({ wishlist: s.wishlist.includes(slug) ? s.wishlist.filter(x => x !== slug) : [...s.wishlist, slug] }))
export const viewed = (slug: string) => update(s => ({ recent: [slug, ...s.recent.filter(x => x !== slug)].slice(0, 8) }))

const newId = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`

export function placeOrder(f: Pick<Order, 'name' | 'phone' | 'emirate' | 'area' | 'address' | 'slot' | 'payment'>): Order {
  const p = priceCart(state.cart, withEdits(state.edits), state.voucher)
  const { source, campaign } = attribution()
  const order: Order = {
    ...f, id: newId('JD'), created: new Date().toISOString(), status: 'PLACED', source, campaign,
    items: p.items.map(({ sku, name, bottles, qty, price }) => ({ sku, name, bottles, qty, price })),
    subtotal: p.subtotal, discount: p.discount, delivery: p.delivery, total: p.total, voucher: p.voucherOk ? state.voucher : null,
  }
  update(s => ({ orders: [order, ...s.orders], cart: [], voucher: null }))
  track('order')
  return order
}

export function addLead(f: Pick<Lead, 'name' | 'phone' | 'emirate' | 'business'>) {
  update(s => ({ leads: [{ ...f, id: newId('L'), created: new Date().toISOString(), status: 'NEW', notes: '', source: attribution().source }, ...s.leads] }))
  track('lead')
}

// ---- Seed: deterministic sample data for the last 30 days (ending yesterday).
function seeded(): State {
  let x = 20261208
  const rnd = () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const pick = <T,>(xs: T[], w?: number[]) => { let r = rnd() * (w ? w.reduce((a, b) => a + b) : xs.length); for (let i = 0; i < xs.length; i++) { r -= w ? w[i] : 1; if (r < 0) return xs[i] } return xs[0] }
  const n = (k: number) => Math.round(k * (0.8 + rnd() * 0.4))
  const sources: [string, number, number][] = [['instagram', 0.34, 0.9], ['google', 0.26, 1.35], ['tiktok', 0.18, 0.6], ['whatsapp', 0.1, 1.6], ['direct', 0.12, 1.1]] // share, intent
  const names = ['Aisha K.', 'Omar S.', 'Fatima A.', 'Rashid M.', 'Meera P.', 'Yousef H.', 'Hana R.', 'Khalid B.', 'Sara L.', 'Imran Q.', 'Layla N.', 'Bilal T.']
  const variants = PRODUCTS.flatMap(p => p.variants.map(v => ({ p, v })))
  const weights = variants.map(({ v }) => ({ 'JDD-12': 9, 'JDD-4': 6, 'JDD-FB12': 7, 'JDD-24': 3, 'JDD-2': 4, 'JDD-EC6': 3, 'JDD-OP24': 2, 'JDD-OP48': 1, 'JDD-RC48': 1, 'JDD-RC96': 0.4 } as Record<string, number>)[v.sku] ?? 1)
  const seed: DayAgg[] = [], orders: Order[] = [], today = new Date()
  for (let d = 30; d >= 1; d--) {
    const date = new Date(today.getTime() - d * 864e5), day = date.toISOString().slice(0, 10)
    const weekend = [5, 6].includes(date.getDay()) ? 1.35 : 1
    const visits = (60 + (30 - d) * 1.6) * weekend
    for (const [source, share, intent] of sources) {
      const view = n(visits * share), pv = n(view * 0.55), cart = n(pv * 0.3 * intent), co = n(cart * 0.55)
      seed.push({ day, source, view, product_view: pv, add_to_cart: cart, checkout_start: co })
      for (let k = n(co * 0.6); k > 0; k--) {
        const { p, v } = pick(variants, weights), qty = rnd() < 0.2 ? 2 : 1, subtotal = v.price * qty
        const code = rnd() < 0.28 ? pick(['IFTAR10', 'FREESHIP', 'RAMADAN25'], [5, 3, 2]) : null
        const pr = { discount: code === 'IFTAR10' ? Math.round(subtotal / 10) : code === 'RAMADAN25' && subtotal >= 15000 ? 2500 : 0, delivery: subtotal >= FREE_DELIVERY_FROM || code === 'FREESHIP' ? 0 : DELIVERY_FEE }
        const status: Status = rnd() < 0.05 ? 'CANCELLED' : d > 3 ? 'DELIVERED' : d > 1 ? 'OUT_FOR_DELIVERY' : 'CONFIRMED'
        orders.push({
          id: `JD-S${String(orders.length + 1).padStart(4, '0')}`, created: new Date(date.getTime() + rnd() * 864e5 * 0.9).toISOString(),
          items: [{ sku: v.sku, name: p.name, bottles: v.bottles, qty, price: v.price }], subtotal, ...pr, total: subtotal - pr.discount + pr.delivery,
          voucher: code === 'RAMADAN25' && subtotal < 15000 ? null : code, name: pick(names), phone: `+971 5${Math.floor(rnd() * 9)} 000 ${String(orders.length).padStart(4, '0')}`,
          emirate: pick(EMIRATES, [50, 15, 18, 6, 4, 4, 3]), area: 'Sample area', address: 'Sample address', slot: 'Before Maghrib', payment: rnd() < 0.7 ? 'cod' : 'card',
          status, source, campaign: source === 'instagram' ? 'ramadan27' : '',
        })
      }
    }
  }
  const leads: Lead[] = ['Al Madina Grocery', 'Bean & Date Café', 'Karama Mini Mart', 'Noor Home Kitchen', 'Sahara Fresh', 'Corner Café JLT'].map((name, i) => ({
    id: `L-S${i + 1}`, created: new Date(today.getTime() - (i * 4 + 2) * 864e5).toISOString(), name: `${name} (sample)`, phone: `+971 55 000 ${1000 + i}`,
    emirate: EMIRATES[i % 3], business: ['Grocery / supermarket', 'Café / restaurant'][i % 2], status: ['WON', 'CONTACTED', 'NEW', 'LOST', 'CONTACTED', 'NEW'][i], notes: '', source: sources[i % 5][0],
  }))
  return { v: 4, cart: [], voucher: null, wishlist: [], recent: [], orders: orders.reverse(), leads, events: [], seed, edits: {}, tourOff: false }
}
