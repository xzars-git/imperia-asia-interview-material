// All shop content in one place. Everything here is sample data for a concept demo.
import products from './products.json'
import pages from './pages.json'

export type Variant = { sku: string; bottles: number; price: number; was: number | null } // prices in fils (AED × 100)
export type Product = {
  slug: string; name: string; category: CategoryId; badge: string | null; uses: string[]
  blurb: string; details: string[]; variants: Variant[]; active?: boolean
}
export type CategoryId = 'iftar' | 'gifting' | 'office' | 'wholesale'

export const PRODUCTS = products as Product[]
export const PAGES = pages as Record<string, { title: string; description: string; h1: string }>

export const CATEGORIES: { id: CategoryId; name: string; line: string }[] = [
  { id: 'iftar', name: 'Iftar packs', line: 'For the fridge at home' },
  { id: 'gifting', name: 'Gifts', line: 'For Ramadan visits and Eid' },
  { id: 'office', name: 'Office and events', line: 'For a team iftar' },
  { id: 'wholesale', name: 'Reseller cartons', line: 'For your shelf' },
]
export const USES = ['Iftar at home', 'Gifting', 'Office', 'Events', 'Resale']
export const SIZES = [{ id: 's', name: 'Up to 6 bottles', max: 6 }, { id: 'm', name: '12 to 24 bottles', max: 24 }, { id: 'l', name: '48 bottles or more', max: Infinity }]

// Sample reviews, labelled "sample" wherever they are shown.
export const REVIEWS: Record<string, { name: string; place: string; stars: number; text: string }[]> = {
  original: [
    { name: 'Aisha', place: 'Al Barsha', stars: 5, text: 'Tastes like the dates my grandmother served, but cold. The kids ask for it at iftar.' },
    { name: 'Rashid', place: 'Sharjah', stars: 4, text: 'Sweet but not too sweet. I keep a box at the office for the late shift.' },
    { name: 'Meera', place: 'JLT', stars: 5, text: 'Ordered at noon, it was at the door well before Maghrib.' },
  ],
  'iftar-family-box': [
    { name: 'Fatima', place: 'Mirdif', stars: 5, text: 'The sleeve looks good enough to bring to my in-laws.' },
    { name: 'Yousef', place: 'Ajman', stars: 4, text: 'Twelve bottles lasted us exactly a week of iftars.' },
    { name: 'Hana', place: 'Abu Dhabi', stars: 5, text: 'Delivery took two days to Abu Dhabi, well packed.' },
  ],
}
export const reviewsFor = (slug: string) => REVIEWS[slug] ?? REVIEWS.original

export const VOUCHERS: Record<string, { label: string; percent?: number; off?: number; min?: number; freeShip?: boolean }> = {
  IFTAR10: { label: '10% off your order', percent: 10 },
  FREESHIP: { label: 'Free delivery', freeShip: true },
  RAMADAN25: { label: 'AED 25 off orders over AED 150', off: 2500, min: 15000 },
}
export const FREE_DELIVERY_FROM = 10000
export const DELIVERY_FEE = 1500

export const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain']
export const BUSINESS = ['Grocery / supermarket', 'Café / restaurant', 'Online / home seller', 'Other']

export const FAQ: [string, string][] = [
  ['How fast is delivery?', 'Same or next day in Dubai, and 1 to 3 days for the other emirates. Pick a slot before Maghrib at checkout.'],
  ['How do I pay?', 'Cash on delivery, or a card link we send on WhatsApp.'],
  ['Which voucher codes work?', 'Try IFTAR10 for 10% off, FREESHIP for free delivery, or RAMADAN25 on orders over AED 150.'],
  ['Can I change my order?', 'Yes. Reply on WhatsApp with your order number before it is delivered.'],
  ['Is the Maghrib time on this page official?', 'It is calculated from the sun’s position for Dubai and can differ by a minute or two. Follow your local mosque for prayer and iftar times.'],
  ['Where is it made?', 'In Malaysia, by Imperia Asia International.'],
]

export const aed = (fils: number) => `AED ${(fils / 100).toLocaleString('en-AE', { maximumFractionDigits: 2 })}`
export const fromPrice = (p: Product) => Math.min(...p.variants.map(v => v.price))
export const findVariant = (products: Product[], sku: string) => {
  for (const p of products) { const v = p.variants.find(x => x.sku === sku); if (v) return { p, v } }
}
