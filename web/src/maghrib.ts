// Sunset (Maghrib) for Dubai, from the NOAA solar equations. Accurate to about a minute,
// which is why the page says "about" and points people to their local mosque time.
const LAT = 25.2048, LON = 55.2708, rad = Math.PI / 180

// Minutes after 00:00 UTC when the sun sets on the given UTC calendar day.
export function sunsetUtcMinutes(y: number, m: number, d: number, lat = LAT, lon = LON) {
  const doy = (Date.UTC(y, m, d) - Date.UTC(y, 0, 0)) / 864e5
  const g = (2 * Math.PI / 365) * (doy - 1)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl)) / rad
  return 720 - 4 * (lon - ha) - eq
}

// The next Maghrib in Dubai after `now`.
export function nextMaghrib(now = new Date()) {
  const dubai = new Date(now.getTime() + 4 * 3600e3) // Dubai is UTC+4, no daylight saving
  for (let add = 0; add < 2; add++) {
    const y = dubai.getUTCFullYear(), m = dubai.getUTCMonth(), d = dubai.getUTCDate() + add
    const t = new Date(Date.UTC(y, m, d) + sunsetUtcMinutes(y, m, d) * 60e3)
    if (t > now) return t
  }
  throw new Error('unreachable')
}

export const dubaiTime = (t: Date) => t.toLocaleTimeString('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', minute: '2-digit' })

export function untilText(t: Date, now = new Date()) {
  const mins = Math.max(0, Math.round((t.getTime() - now.getTime()) / 60e3))
  const h = Math.floor(mins / 60), m = mins % 60
  return h ? `${h} h ${m} min` : `${m} min`
}
