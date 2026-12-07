// After `vite build`: write one HTML file per route with its own title, description and static
// headline, plus 404.html and sitemap.xml. Vercel serves them as-is, so unknown URLs get a real 404.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const SITE = 'https://jeffer-uae.vercel.app'
const pages = JSON.parse(readFileSync('src/data/pages.json', 'utf8'))
const products = JSON.parse(readFileSync('src/data/products.json', 'utf8'))
const base = readFileSync('dist/index.html', 'utf8')
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

const routes = { ...pages }
for (const p of products) routes[`/p/${p.slug}`] = { title: `${p.name} · Jeffer Dates Drink UAE`, description: p.blurb, h1: p.name }

function render(path, m, status404 = false) {
  return base
    .replace(/<title>.*?<\/title>/, `<title>${esc(m.title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(m.description)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(m.title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(m.description)}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, status404 ? '$1' + SITE + '/' : `$1${SITE}${path}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${SITE}${path}`)
    .replace(/<main class="pre"><h1>.*?<\/h1><p>.*?<\/p><\/main>/, `<main class="pre"><h1>${esc(m.h1)}</h1><p>${esc(m.description)}</p></main>`)
}

for (const [path, m] of Object.entries(routes)) {
  if (path === '/') { writeFileSync('dist/index.html', render(path, m)); continue }
  mkdirSync(`dist${path.slice(0, path.lastIndexOf('/'))}`, { recursive: true })
  writeFileSync(`dist${path}.html`, render(path, m)) // cleanUrls on Vercel serves /shop from shop.html
}
writeFileSync('dist/404.html', render('/404', { title: 'Page not found · Jeffer Dates Drink UAE', description: 'This page does not exist.', h1: 'The sun set on this page.' }, true))

const listed = Object.keys(routes).filter(p => !['/admin', '/checkout', '/track', '/wishlist', '/account'].includes(p))
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${listed.map(p => `<url><loc>${SITE}${p}</loc></url>`).join('')}</urlset>\n`)
console.log(`pages: ${Object.keys(routes).length} routes + 404.html + sitemap.xml`)
