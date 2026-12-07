// Shared helpers: API calls, UTM capture, click tracking, WhatsApp links.

export type Product = {
  sku: string; name: string; bottle_count: number; price_fils: number
  compare_at_fils: number | null; badge: string | null; perks: string[]
  active: boolean; sort_order: number
}

export const aed = (fils: number) => `AED ${(fils / 100).toLocaleString('en-AE')}`

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init })
  const body = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`)
  return body as T
}

function stored(key: string, make: () => string) {
  try {
    const v = localStorage.getItem(key) ?? make()
    localStorage.setItem(key, v)
    return v
  } catch { return make() }
}

// First-touch attribution: keep the UTM params from the first visit.
const params = new URLSearchParams(location.search)
export const attribution = {
  sessionId: stored('jdd_sid', () => crypto.randomUUID()),
  utmSource: stored('jdd_src', () => params.get('utm_source') ?? ''),
  utmCampaign: stored('jdd_cmp', () => params.get('utm_campaign') ?? ''),
}

export function track(event: 'page_view' | 'wa_click' | 'lead_submit', ctaId = '') {
  const { sessionId, utmSource, utmCampaign } = attribution
  api('/api/events', { method: 'POST', keepalive: true, body: JSON.stringify({ sessionId, event, ctaId, utmSource, utmCampaign }) }).catch(() => {})
}

// Demo: no real number. Set VITE_WA_NUMBER (e.g. 9715XXXXXXXX) to the Dubai office in production.
const WA_NUMBER = import.meta.env.VITE_WA_NUMBER ?? ''

export function openWhatsApp(ctaId: string, message: string) {
  track('wa_click', ctaId)
  if (WA_NUMBER) window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`, '_blank')
  else alert(`Demo: this would open WhatsApp to the Dubai office with the message:\n\n${message}`)
}
