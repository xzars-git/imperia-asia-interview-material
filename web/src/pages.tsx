// Storefront pages. Plain React + Tailwind (no MUI here, so the shop loads fast on phones).
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { BUSINESS, CATEGORIES, EMIRATES, FAQ, SIZES, USES, aed, fromPrice, reviewsFor, type Product } from './data/catalog'
import { addLead, addToCart, openWhatsApp, placeOrder, priceCart, STATUSES, toggleWish, track, useProducts, useStore, viewed, type Order } from './store'
import { Link, navigate, useMeta, useRoute } from './router'
import { Bottle, Field, Heart, PackArt, PriceLine, ProductCard, Roll, Stars, Stepper, Totals, VariantPicker, css, rating, useMaghrib, useReveal, useUI } from './ui'
import { dubaiTime, nextMaghrib } from './maghrib'

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Page() {
  const { path } = useRoute()
  useEffect(() => track('view'), [])
  useReveal(path)
  if (path === '/') return <Home />
  if (path === '/shop') return <Shop />
  if (path.startsWith('/p/')) return <ProductPage slug={path.slice(3)} />
  if (path === '/checkout') return <Checkout />
  if (path === '/track') return <Track />
  if (path === '/wishlist') return <Wishlist />
  if (path === '/account') return <Account />
  if (path === '/resellers') return <Resellers />
  return <NotFound />
}

const Section = ({ id, title, children, className = '' }: { id?: string; title: string; children: React.ReactNode; className?: string }) => (
  <section id={id} aria-labelledby={`${id ?? title}-t`} className={`wrap scroll-mt-24 py-[64px] md:py-[104px] ${className}`}>
    <h2 id={`${id ?? title}-t`} className="d-xl settle m-0">{title}</h2>
    {children}
  </section>
)

// ================= Home =================
function Home() {
  useMeta('/')
  const products = useProducts()
  const featured = ['original', 'iftar-family-box', 'office-iftar-pack'].map(s => products.find(p => p.slug === s)).filter(Boolean) as Product[]
  return (
    <>
      <Hero best={products.find(p => p.slug === 'iftar-family-box')} />
      <section aria-label="Delivery and payment" className="border-b hair">
        <ul className="wrap m-0 grid list-none grid-cols-2 gap-x-6 gap-y-4 py-6 md:grid-cols-4">
          {[['Cash on delivery', 'or a card link on WhatsApp'], ['Delivery before Maghrib', 'same day in Dubai'], ['Made in Malaysia', 'by Imperia Asia'], ['350 ml bottles', 'chill and serve']].map(([a, b]) =>
            <li key={a} className="ui"><span className="font-semibold">{a}</span><br /><span className="meta">{b}</span></li>)}
        </ul>
      </section>

      <section aria-labelledby="cat-t" className="wrap py-[64px] md:py-[104px]">
        <h2 id="cat-t" className="ui m-0 text-dust">Shop by occasion</h2>
        <ul className="m-0 mt-6 list-none p-0">
          {CATEGORIES.map((c, i) => (
            <li key={c.id} className="settle border-t hair last:border-b" style={css({ '--i': i })}>
              <Link href={`/shop?cat=${c.id}`} className="cat-row grid grid-cols-[1fr_auto] items-baseline gap-4 py-5 no-underline md:grid-cols-[1fr_280px_auto]">
                <span className="d-xl">{c.name}</span>
                <span className="meta hidden md:block">{c.line}</span>
                <span className="ui">{products.filter(p => p.category === c.id).length} packs <span aria-hidden="true">↓</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Section id="shop" title="Most ordered" className="pt-0 md:pt-0">
        <div className="mt-10 grid gap-6 md:grid-cols-3">{featured.map((p, i) => <ProductCard key={p.slug} p={p} i={i} />)}</div>
        <Link href="/shop" className="btn btn-ghost mt-8">See all {products.length} packs</Link>
      </Section>

      <section aria-labelledby="offer-t" className="border-y hair bg-raised">
        <div className="wrap grid gap-8 py-[56px] md:grid-cols-12 md:py-[88px]">
          <h2 id="offer-t" className="d-xl settle m-0 md:col-span-5">Three codes for the first week of Ramadan</h2>
          <ul className="m-0 list-none p-0 md:col-span-7">
            {[['IFTAR10', '10% off any order'], ['FREESHIP', 'Free delivery to any emirate'], ['RAMADAN25', 'AED 25 off orders over AED 150']].map(([c, d], i) => (
              <li key={c} className="settle flex items-baseline justify-between gap-4 border-t hair py-5 last:border-b" style={css({ '--i': i })}>
                <span className="d-l text-amber">{c}</span><span className="text-dust">{d}</span>
              </li>
            ))}
            <li className="meta pt-3">Sample offers for the demo. Enter a code in the cart.</li>
          </ul>
        </div>
      </section>

      <figure className="relative m-0 flex min-h-[72vh] items-end overflow-hidden">
        <img src="/media/dates-1400.jpg" alt="A pile of glossy brown dates" width={1400} height={900} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: '50% 40%' }} />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(23,17,12,.92), rgba(23,17,12,.2) 55%, transparent)' }} />
        <figcaption className="wrap relative w-full pb-[56px] md:pb-[96px]">
          <p className="d-xl settle m-0 max-w-[12ch]">Real dates inside.</p>
          <p className="settle m-0 mt-5 max-w-[38ch] text-[19px] text-sand" style={css({ '--i': 1 })}>The taste every iftar table in the Gulf already knows, in a 350&nbsp;ml bottle. Nothing to mix. Chill it and pour.</p>
        </figcaption>
      </figure>

      <section id="how" aria-labelledby="how-t" className="wrap grid gap-10 py-[64px] md:grid-cols-12 md:py-[104px]">
        <h2 id="how-t" className="d-xl settle m-0 md:col-span-5">How ordering works</h2>
        <ol className="m-0 list-none p-0 md:col-span-7">
          {[['Fill your cart', 'Pick a pack, a size and a voucher if you have one.'], ['Choose a slot before Maghrib', 'Same day in Dubai when you order early enough.'], ['Pay at the door', 'Cash on delivery, or a card link on WhatsApp. Track it with your JD number.']].map(([t, d], i) => (
            <li key={t} className="settle grid grid-cols-[56px_1fr] gap-4 border-t hair py-6 last:border-b md:grid-cols-[88px_1fr]" style={css({ '--i': i })}>
              <span className="d-l text-amber" aria-hidden="true">{i + 1}</span>
              <div><h3 className="m-0 text-[21px] font-bold">{t}</h3><p className="m-0 mt-1 text-dust">{d}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="rs-t" className="border-y hair bg-raised">
        <div className="wrap flex flex-wrap items-end justify-between gap-6 py-[56px] md:py-[88px]">
          <div>
            <h2 id="rs-t" className="d-xl settle m-0 max-w-[14ch]">Run a grocery or a café?</h2>
            <p className="m-0 mt-4 max-w-[40ch] text-[18px] text-dust">Trade cartons from AED 239, a shelf card and a Ramadan marketing kit.</p>
          </div>
          <Link href="/resellers" className="btn btn-amber"><Roll>See trade prices</Roll></Link>
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-t" className="wrap scroll-mt-24 py-[64px] md:py-[104px]">
        <div className="mx-auto max-w-[760px]">
          <h2 id="faq-t" className="d-xl settle m-0 mb-8">Questions</h2>
          <div className="faq">
            {FAQ.map(([q, a]) => (
              <details key={q} className="border-t hair last:border-b">
                <summary><span className="q">{q}</span><span className="plus text-amber" aria-hidden="true">+</span></summary>
                <p className="m-0 max-w-[60ch] pb-5 text-dust">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

// Signature: scroll sinks the sun behind the dune and turns Asr into Maghrib (DESIGN.md).
function Hero({ best }: { best?: Product }) {
  const ref = useRef<HTMLElement>(null)
  const m = useMaghrib()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reduced()) return
    el.classList.add('is-scrub') // CSS holds the afternoon frame until GSAP arrives
    let ctx: { revert(): void } | undefined, dead = false
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ default: gsap }, { ScrollTrigger }]) => {
      if (dead) return
      gsap.registerPlugin(ScrollTrigger)
      ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true } })
        .fromTo('.sky-dusk', { opacity: 0 }, { opacity: 1, duration: 0.45 }, 0)
        .fromTo('.sky-night', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.5)
        .fromTo('.sun', { yPercent: -95 }, { yPercent: 70, duration: 0.85 }, 0)
        .fromTo('.hero-a', { color: '#2a1a10' }, { color: '#f1e3c8', duration: 0.25 }, 0.25)
        .fromTo('.hero-a-sub', { opacity: 1 }, { opacity: 0.0001, duration: 0.2 }, 0.45)
        .fromTo('.hero-b', { autoAlpha: 0, y: -28 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'expo.out' }, 0.72)
      }, el)
    })
    return () => { dead = true; ctx?.revert(); el.classList.remove('is-scrub') }
  }, [])
  const v = best?.variants[0]
  return (
    <section id="top" ref={ref} className="hero" aria-labelledby="hero-title">
      <div className="hero-stage">
        <div className="sky sky-day" /><div className="sky sky-dusk" /><div className="sky sky-night" />
        <div className="sun" aria-hidden="true" />
        <svg className="dune" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 140 C 240 60 420 70 640 120 S 1040 210 1220 140 S 1440 90 1440 90 V300 H0 Z" /></svg>
        <Bottle className="hero-bottle" />
        <div className="hero-a wrap">
          <p className="ui m-0 hero-a-sub">Asr in Dubai. Maghrib about {m.time}.</p>
          <h1 id="hero-title" className="d-mega m-0 mt-3 max-w-[9ch]">Dates, ready to drink.</h1>
          <p className="hero-a-sub m-0 mt-5 max-w-[30ch] text-[19px]">{best && v ? <>{best.name}: {v.bottles} bottles for {aed(v.price)}.</> : 'A date drink from Malaysia, for the UAE.'}</p>
        </div>
        <div className="hero-b wrap">
          <p className="d-xl m-0" style={{ color: '#f0913a' }}>Maghrib.</p>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            <p className="m-0 text-[19px] text-sand">Break your fast with a date.</p>
            <Link href="/shop" className="btn btn-amber"><Roll>Shop packs</Roll></Link>
          </div>
        </div>
      </div>
    </section>
  )
}

// ================= Shop =================
function Shop() {
  const { query } = useRoute()
  const all = useProducts()
  const cat = query.get('cat') ?? '', size = query.get('size') ?? '', use = query.get('use') ?? '', sort = query.get('sort') ?? '', q = query.get('q') ?? ''
  const c = CATEGORIES.find(x => x.id === cat)
  useMeta('/shop', c ? `${c.name} · Jeffer Dates Drink UAE` : undefined)
  const set = (k: string, v: string) => { const n = new URLSearchParams(query); if (v) n.set(k, v); else n.delete(k); navigate(`/shop${n.toString() ? `?${n}` : ''}`, { replace: true }) }
  const sz = SIZES.find(s => s.id === size)
  let list = all.filter(p =>
    (!cat || p.category === cat) && (!use || p.uses.includes(use)) && (!q || `${p.name} ${p.blurb} ${p.uses}`.toLowerCase().includes(q.toLowerCase())) &&
    (!sz || p.variants.some(v => v.bottles <= sz.max && v.bottles > (SIZES[SIZES.indexOf(sz) - 1]?.max ?? 0))))
  if (sort === 'low') list = [...list].sort((a, b) => fromPrice(a) - fromPrice(b))
  if (sort === 'high') list = [...list].sort((a, b) => fromPrice(b) - fromPrice(a))
  const filtered = cat || size || use || q

  return (
    <div className="wrap py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="meta"><Link href="/" className="uline">Home</Link> / {c ? <><Link href="/shop" className="uline">Shop</Link> / {c.name}</> : 'Shop'}</nav>
      <h1 className="d-xl m-0 mt-4">{c?.name ?? (q ? `Results for “${q}”` : 'All packs')}</h1>
      {c && <p className="m-0 mt-3 text-[18px] text-dust">{c.line}.</p>}

      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Category">
        <button className={`chip sink ${!cat ? 'on' : ''}`} aria-pressed={!cat} onClick={() => set('cat', '')}>All</button>
        {CATEGORIES.map(x => <button key={x.id} className={`chip sink ${cat === x.id ? 'on' : ''}`} aria-pressed={cat === x.id} onClick={() => set('cat', x.id)}>{x.name}</button>)}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3 border-b hair pb-6">
        <Field label="Pack size"><select className="inp" value={size} onChange={e => set('size', e.target.value)}><option value="">Any size</option>{SIZES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Use"><select className="inp" value={use} onChange={e => set('use', e.target.value)}><option value="">Any use</option>{USES.map(u => <option key={u}>{u}</option>)}</select></Field>
        <Field label="Sort"><select className="inp" value={sort} onChange={e => set('sort', e.target.value)}><option value="">Featured</option><option value="low">Price, low to high</option><option value="high">Price, high to low</option></select></Field>
        <p className="meta m-0 ml-auto" role="status">{list.length} {list.length === 1 ? 'pack' : 'packs'} · prices in AED</p>
      </div>

      {list.length ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{list.map((p, i) => <ProductCard key={p.slug} p={p} i={i % 3} />)}</div>
      ) : (
        <div className="py-16">
          <p className="d-l m-0">Nothing matches those filters.</p>
          <button className="btn btn-amber mt-6" onClick={() => navigate('/shop', { replace: true })}><Roll>Clear filters</Roll></button>
        </div>
      )}
      {filtered && list.length > 0 && <button className="btn btn-ghost mt-8" onClick={() => navigate('/shop', { replace: true })}>Clear filters</button>}
    </div>
  )
}

// ================= Product =================
function ProductPage({ slug }: { slug: string }) {
  const all = useProducts()
  const p = all.find(x => x.slug === slug)
  const { recent, wishlist } = useStore()
  const { openCart } = useUI()
  const m = useMaghrib()
  const [sku, setSku] = useState(p?.variants[0].sku ?? '')
  const [qty, setQ] = useState(1)
  const [img, setImg] = useState(0)
  useMeta(`/p/${slug}`, p ? `${p.name} · Jeffer Dates Drink UAE` : undefined, p?.blurb)
  useEffect(() => { if (p) { viewed(p.slug); track('product_view'); setSku(p.variants[0].sku); setQ(1); setImg(0) } }, [slug]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <NotFound />
  const v = p.variants.find(x => x.sku === sku) ?? p.variants[0]
  const r = rating(p.slug), wished = wishlist.includes(p.slug)
  const cat = CATEGORIES.find(c => c.id === p.category)!
  const related = all.filter(x => x.slug !== p.slug && (x.category === p.category || x.uses.some(u => p.uses.includes(u)))).slice(0, 3)
  const seen = recent.filter(s => s !== p.slug).map(s => all.find(x => x.slug === s)).filter(Boolean).slice(0, 3) as Product[]
  const views = [
    <PackArt key="a" bottles={v.bottles} className="h-full" />,
    <div key="b" className="tile-sky flex h-full items-end justify-center"><Bottle className="h-[86%]" /></div>,
    <img key="c" src="/media/dates-1400.jpg" alt="Dates, the main ingredient (placeholder photo)" className="h-full w-full object-cover" loading="lazy" />,
    <img key="d" src="/media/palms-1400.jpg" alt="Date palms (placeholder photo)" className="h-full w-full object-cover" loading="lazy" />,
  ]
  const labels = ['Pack', 'Bottle', 'Dates', 'Palms']
  const hoursLeft = (m.at.getTime() - Date.now()) / 36e5
  return (
    <div className="wrap py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="meta"><Link href="/" className="uline">Home</Link> / <Link href={`/shop?cat=${p.category}`} className="uline">{cat.name}</Link> / {p.name}</nav>
      <div className="mt-6 grid gap-10 md:grid-cols-12">
        <div className="md:col-span-7">
          <div className="relative h-[360px] overflow-hidden border hair md:h-[560px]" style={{ borderRadius: 4 }}>{views[img]}</div>
          <div className="mt-3 grid grid-cols-4 gap-3" role="group" aria-label="Images">
            {labels.map((l, i) => (
              <button key={l} className={`btn sink flex-col gap-1 border hair bg-raised p-2 text-sand ${i === img ? 'border-amber' : ''}`} style={{ borderRadius: 4, borderColor: i === img ? 'var(--color-amber)' : undefined }} aria-pressed={i === img} onClick={() => setImg(i)}>
                <span className="ui">{l}</span>
              </button>
            ))}
          </div>
          {img > 1 && <p className="meta mt-2">Placeholder photo. Replace with product photography.</p>}
        </div>

        <div className="md:col-span-5">
          {p.badge && <span className="ui bg-raised px-3 py-1" style={{ borderRadius: 4 }}>{p.badge}</span>}
          <h1 className="d-xl m-0 mt-4">{p.name}</h1>
          <div className="mt-3"><Stars value={r.avg} count={r.count} /></div>
          <p className="m-0 mt-5 text-[18px] text-dust">{p.blurb}</p>
          <div className="mt-6"><VariantPicker p={p} sku={v.sku} onPick={setSku} /></div>
          <div className="mt-6"><PriceLine v={v} big /></div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Stepper value={qty} label={p.name} onChange={n => setQ(Math.max(1, Math.min(50, n)))} />
            <button className="btn btn-amber flex-1" onClick={() => { addToCart(v.sku, qty); openCart() }}><Roll>{`Add to cart · ${aed(v.price * qty)}`}</Roll></button>
            <button className="btn icon sink border hair" aria-pressed={wished} aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'} onClick={() => toggleWish(p.slug)}><Heart filled={wished} /></button>
          </div>
          <button className="btn ui mt-3 bg-transparent p-0 text-dust uline" onClick={() => openWhatsApp(`Hi, I want to order ${qty} × ${p.name} (${v.bottles} bottles).`)}>Or order on WhatsApp</button>
          <div className="mt-6 border-y hair py-4">
            <p className="m-0">{hoursLeft > 3 ? <>Order in the next <b>{Math.floor(hoursLeft - 2)} h</b> for Dubai delivery before Maghrib today ({m.time}).</> : <>Order now for delivery before Maghrib tomorrow in Dubai.</>}</p>
            <p className="meta m-0 mt-1">Other emirates in 1 to 3 days. Free delivery over AED 100.</p>
          </div>
          <ul className="mt-4 pl-5 text-dust">{p.details.map(d => <li key={d}>{d}</li>)}</ul>
        </div>
      </div>

      <section aria-labelledby="rv-t" className="mt-[72px] grid gap-8 md:grid-cols-12">
        <div className="md:col-span-4">
          <h2 id="rv-t" className="d-l m-0">What buyers say</h2>
          <p className="meta m-0 mt-2">Sample reviews written for this demo.</p>
          <p className="d-xl m-0 mt-4">{r.avg.toFixed(1)}</p>
          <Stars value={r.avg} />
        </div>
        <ul className="m-0 list-none p-0 md:col-span-8">
          {reviewsFor(p.slug).map(x => (
            <li key={x.name} className="border-t hair py-5 last:border-b">
              <div className="flex items-center justify-between gap-3"><b>{x.name}, {x.place}</b><Stars value={x.stars} /></div>
              <p className="m-0 mt-2 text-dust">{x.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {related.length > 0 && <section aria-labelledby="rel-t" className="mt-[72px]"><h2 id="rel-t" className="d-l m-0">Goes well with</h2><div className="mt-6 grid gap-6 md:grid-cols-3">{related.map((x, i) => <ProductCard key={x.slug} p={x} i={i} />)}</div></section>}
      {seen.length > 0 && <section aria-labelledby="rec-t" className="mt-[72px]"><h2 id="rec-t" className="d-l m-0">Recently viewed</h2><div className="mt-6 grid gap-6 md:grid-cols-3">{seen.map((x, i) => <ProductCard key={x.slug} p={x} i={i} />)}</div></section>}
    </div>
  )
}

// ================= Checkout =================
const UAE_MOBILE = /^(?:\+?971|0)?5\d{8}$/
function slots(emirate: string) {
  const now = new Date(), today = nextMaghrib(now), tomorrow = nextMaghrib(new Date(today.getTime() + 36e5))
  const out: string[] = []
  if (emirate === 'Dubai' && today.getTime() - now.getTime() > 3 * 36e5 && today.getUTCDate() === new Date(now.getTime() + 4 * 36e5).getUTCDate()) out.push(`Today, before Maghrib (${dubaiTime(today)})`)
  if (emirate === 'Dubai' || emirate === 'Sharjah') out.push(`Tomorrow, before Maghrib (${dubaiTime(tomorrow)})`)
  out.push('In 2 to 3 days, before Maghrib')
  return out
}

function Checkout() {
  useMeta('/checkout')
  const s = useStore()
  const products = useProducts(true)
  const p = priceCart(s.cart, products, s.voucher)
  const [step, setStep] = useState(0)
  const [f, setF] = useState({ name: '', phone: '', emirate: 'Dubai', area: '', address: '', slot: '', payment: 'cod' as 'cod' | 'card' })
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setErr('') }
  const started = useRef(false)
  useEffect(() => { if (!started.current && p.items.length) { started.current = true; track('checkout_start') } }, [p.items.length])
  const opts = slots(f.emirate)
  const slot = opts.includes(f.slot) ? f.slot : opts[0]

  function next(e: FormEvent) {
    e.preventDefault()
    if (step === 0 && !UAE_MOBILE.test(f.phone.replace(/[\s-]/g, ''))) return setErr('Enter a UAE mobile number, for example +971 50 123 4567.')
    if (step < 2) return setStep(step + 1)
    const o = placeOrder({ ...f, slot })
    navigate(`/track?id=${o.id}&new=1`)
  }

  if (!p.items.length) return (
    <div className="wrap py-16">
      <h1 className="d-xl m-0">Checkout</h1>
      <p className="m-0 mt-4 text-[18px] text-dust">Your cart is empty.</p>
      <Link href="/shop" className="btn btn-amber mt-6"><Roll>Shop packs</Roll></Link>
    </div>
  )
  const steps = ['Your details', 'Delivery', 'Payment']
  return (
    <div className="wrap grid gap-10 py-10 md:grid-cols-12 md:py-14">
      <div className="md:col-span-7">
        <h1 className="d-xl m-0">Checkout</h1>
        <ol className="m-0 mt-6 flex list-none gap-2 p-0" aria-label="Steps">
          {steps.map((t, i) => (
            <li key={t} className="flex-1">
              <div className={`h-1 rounded-full ${i <= step ? 'bg-amber' : 'bg-raised'}`} />
              <span className={`ui mt-2 block ${i === step ? 'text-sand' : 'text-dust'}`} aria-current={i === step ? 'step' : undefined}>{i + 1}. {t}</span>
            </li>
          ))}
        </ol>
        <form onSubmit={next} className="mt-8 flex flex-col gap-4" noValidate={false}>
          {step === 0 && <>
            <Field label="Full name"><input className="inp" required value={f.name} onChange={set('name')} autoComplete="name" /></Field>
            <Field label="UAE mobile (WhatsApp)" hint="We send the delivery update here."><input className="inp" required value={f.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" placeholder="+971 50 123 4567" aria-invalid={!!err} /></Field>
          </>}
          {step === 1 && <>
            <Field label="Emirate"><select className="inp" value={f.emirate} onChange={set('emirate')}>{EMIRATES.map(x => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Area"><input className="inp" required value={f.area} onChange={set('area')} placeholder="For example: Al Barsha" /></Field>
            <Field label="Building, flat or villa"><input className="inp" required value={f.address} onChange={set('address')} autoComplete="street-address" /></Field>
            <fieldset className="m-0 border-0 p-0">
              <legend className="ui mb-2 text-dust">Delivery slot</legend>
              <div className="flex flex-col gap-2">
                {opts.map(o => <label key={o} className={`chip sink cursor-pointer justify-start ${slot === o ? 'on' : ''}`}><input type="radio" name="slot" className="sr-only" checked={slot === o} onChange={() => setF({ ...f, slot: o })} />{o}</label>)}
              </div>
            </fieldset>
          </>}
          {step === 2 && <>
            <fieldset className="m-0 border-0 p-0">
              <legend className="ui mb-2 text-dust">Payment</legend>
              <div className="flex flex-col gap-2">
                {([['cod', 'Cash on delivery'], ['card', 'Card link on WhatsApp']] as const).map(([k, t]) =>
                  <label key={k} className={`chip sink cursor-pointer justify-start ${f.payment === k ? 'on' : ''}`}><input type="radio" name="pay" className="sr-only" checked={f.payment === k} onChange={() => setF({ ...f, payment: k })} />{t}</label>)}
              </div>
            </fieldset>
            <div className="border hair p-4 text-[15px]" style={{ borderRadius: 4 }}>
              <p className="m-0"><b>{f.name}</b> · {f.phone}</p>
              <p className="m-0 text-dust">{f.address}, {f.area}, {f.emirate}</p>
              <p className="m-0 text-dust">{slot}</p>
            </div>
            <p className="meta m-0">This is a demo. Placing the order saves it in this browser only; nothing is charged or sent.</p>
          </>}
          <p className="ui m-0 text-[#ff9b8a]" role="alert">{err}</p>
          <div className="flex gap-3">
            {step > 0 && <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)}>Back</button>}
            <button className="btn btn-amber flex-1"><Roll>{step < 2 ? 'Continue' : `Place order · ${aed(p.total)}`}</Roll></button>
          </div>
        </form>
      </div>
      <aside aria-label="Order summary" className="h-fit border hair bg-raised p-6 md:sticky md:top-[84px] md:col-span-5" style={{ borderRadius: 4 }}>
        <h2 className="m-0 text-[20px] font-bold">Order summary</h2>
        <ul className="m-0 mt-4 list-none p-0">
          {p.items.map(i => <li key={i.sku} className="flex justify-between gap-3 border-b hair py-2"><span>{i.qty} × {i.name} <span className="meta">({i.bottles})</span></span><span>{aed(i.price * i.qty)}</span></li>)}
        </ul>
        <div className="mt-4"><Totals p={p} /></div>
        {s.voucher && <p className="meta m-0 mt-2">Voucher {s.voucher}{p.voucherOk ? ' applied' : ' not met yet'}.</p>}
      </aside>
    </div>
  )
}

// ================= Track =================
const STEPS: [Order['status'], string][] = [['PLACED', 'Order placed'], ['CONFIRMED', 'Confirmed on WhatsApp'], ['OUT_FOR_DELIVERY', 'Out for delivery'], ['DELIVERED', 'Delivered']]
function Track() {
  useMeta('/track')
  const { query } = useRoute()
  const { orders } = useStore()
  const [id, setId] = useState(query.get('id') ?? '')
  const o = orders.find(x => x.id === (query.get('id') ?? '').toUpperCase())
  const isNew = query.get('new') === '1'
  const at = o ? STATUSES.indexOf(o.status) : -1
  return (
    <div className="wrap py-10 md:py-14">
      <h1 className="d-xl m-0">{isNew && o ? 'Order received' : 'Track your order'}</h1>
      {isNew && o && <p className="m-0 mt-4 text-[18px] text-dust">Thank you, {o.name.split(' ')[0]}. Keep this number:</p>}
      <form className="mt-6 flex max-w-[480px] gap-2" onSubmit={e => { e.preventDefault(); navigate(`/track?id=${encodeURIComponent(id.trim().toUpperCase())}`, { replace: true }) }}>
        <input className="inp" value={id} onChange={e => setId(e.target.value)} placeholder="JD-XXXXXX" aria-label="Order number" />
        <button className="btn btn-amber"><Roll>Track</Roll></button>
      </form>
      {query.get('id') && !o && <p className="mt-4 text-[#ff9b8a]" role="alert">No order with that number on this device.</p>}
      {!query.get('id') && <p className="meta mt-4">Try a sample order: <Link href="/track?id=JD-S0001" className="sink inline-block py-1 underline">JD-S0001</Link>.</p>}
      {o && (
        <div className="mt-10 grid gap-10 md:grid-cols-12">
          <div className="md:col-span-7">
            <p className="d-l m-0 text-amber">{o.id}</p>
            {o.status === 'CANCELLED' ? <p className="m-0 mt-6 text-[18px]">This order was cancelled.</p> : (
              <ol className="m-0 mt-6 list-none p-0">
                {STEPS.map(([k, t], i) => (
                  <li key={k} className="grid grid-cols-[28px_1fr] gap-4 pb-6">
                    <span className={`mt-1 h-4 w-4 rounded-full border-2 ${i <= at ? 'border-amber bg-amber' : 'hair border-[var(--line)]'}`} aria-hidden="true" />
                    <div><p className={`m-0 font-bold ${i <= at ? '' : 'text-dust'}`}>{t}{i === at && <span className="sr-only"> (current step)</span>}</p>
                      {i === 0 && <p className="meta m-0">{new Date(o.created).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', dateStyle: 'medium', timeStyle: 'short' })} Dubai time</p>}
                      {i === 3 && <p className="meta m-0">{o.slot}</p>}</div>
                  </li>
                ))}
              </ol>
            )}
            <button className="btn btn-amber" onClick={() => openWhatsApp(`Hi, I placed order ${o.id}, total ${aed(o.total)}.`)}><Roll>Send to WhatsApp</Roll></button>
          </div>
          <aside className="h-fit border hair bg-raised p-6 md:col-span-5" style={{ borderRadius: 4 }} aria-label="Order details">
            <ul className="m-0 list-none p-0">{o.items.map(i => <li key={i.sku} className="flex justify-between border-b hair py-2"><span>{i.qty} × {i.name}</span><span>{aed(i.price * i.qty)}</span></li>)}</ul>
            <div className="mt-4"><Totals p={{ ...o, items: [], voucherOk: !!o.voucher, toFree: 0 }} /></div>
            <p className="meta m-0 mt-3">{o.payment === 'cod' ? 'Cash on delivery' : 'Card link on WhatsApp'} · {o.emirate}{o.voucher ? ` · ${o.voucher}` : ''}</p>
          </aside>
        </div>
      )}
    </div>
  )
}

// ================= Wishlist, account =================
function Wishlist() {
  useMeta('/wishlist')
  const { wishlist } = useStore()
  const list = useProducts().filter(p => wishlist.includes(p.slug))
  return (
    <div className="wrap py-10 md:py-14">
      <h1 className="d-xl m-0">Wishlist</h1>
      {list.length ? <div className="mt-8 grid gap-6 md:grid-cols-3">{list.map((p, i) => <ProductCard key={p.slug} p={p} i={i} />)}</div> : (
        <><p className="m-0 mt-4 text-[18px] text-dust">Nothing saved yet. Tap the heart on a pack to keep it here.</p><Link href="/shop" className="btn btn-amber mt-6"><Roll>Shop packs</Roll></Link></>
      )}
    </div>
  )
}

function Account() {
  useMeta('/account')
  const s = useStore()
  const mine = s.orders.filter(o => !o.id.startsWith('JD-S'))
  const last = mine[0]
  return (
    <div className="wrap py-10 md:py-14">
      <h1 className="d-xl m-0">Your account</h1>
      <p className="m-0 mt-4 max-w-[52ch] text-[18px] text-dust">There is no sign in for this demo. This page shows what this browser has saved.</p>
      <div className="mt-10 grid gap-10 md:grid-cols-12">
        <section aria-labelledby="ao-t" className="md:col-span-7">
          <h2 id="ao-t" className="d-l m-0">Orders</h2>
          {mine.length ? (
            <ul className="m-0 mt-4 list-none p-0">
              {mine.map(o => <li key={o.id} className="border-t hair py-4 last:border-b"><Link href={`/track?id=${o.id}`} className="uline font-bold">{o.id}</Link><span className="meta ml-3">{o.status.toLowerCase().replace(/_/g, ' ')} · {aed(o.total)}</span></li>)}
            </ul>
          ) : <p className="mt-4 text-dust">No orders on this device yet.</p>}
        </section>
        <section aria-labelledby="ad-t" className="md:col-span-5">
          <h2 id="ad-t" className="d-l m-0">Saved</h2>
          <p className="mt-4"><Link href="/wishlist" className="uline inline-block py-1">{s.wishlist.length} packs in your wishlist</Link></p>
          {last && <div className="mt-6 border hair p-4" style={{ borderRadius: 4 }}><p className="ui m-0 text-dust">Delivery details from your last order</p><p className="m-0 mt-2">{last.name}<br />{last.address}, {last.area}, {last.emirate}</p></div>}
        </section>
      </div>
    </div>
  )
}

// ================= Resellers =================
function Resellers() {
  useMeta('/resellers')
  const carton = useProducts(true).find(p => p.slug === 'reseller-carton')!
  const shelf = 750 // suggested shelf price per bottle, sample
  const empty = { name: '', phone: '', emirate: 'Dubai', business: BUSINESS[0] }
  const [f, setF] = useState(empty)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setErr('') }
  return (
    <div>
      <div className="wrap py-10 md:py-14">
        <h1 className="d-xl m-0 max-w-[12ch]">Sell it in your shop</h1>
        <p className="m-0 mt-5 max-w-[46ch] text-[19px] text-dust">Groceries, cafés and home sellers get trade prices, a shelf card and a Ramadan marketing kit. Our Dubai team replies on WhatsApp within one working day.</p>
        <table className="mt-10 w-full max-w-[760px] border-collapse text-left">
          <caption className="meta pb-3 text-left">Trade prices, VAT excluded. Sample numbers for the demo.</caption>
          <thead><tr className="ui text-dust">{['Carton', 'Trade price', 'Per bottle', 'Margin at AED 7.50'].map(h => <th key={h} scope="col" className="border-b hair py-3 font-medium">{h}</th>)}</tr></thead>
          <tbody>{carton.variants.map(v => { const per = v.price / v.bottles; return (
            <tr key={v.sku}><th scope="row" className="border-b hair py-3 font-bold">{v.bottles} bottles</th><td className="border-b hair">{aed(v.price)}</td><td className="border-b hair">{aed(Math.round(per))}</td><td className="border-b hair text-amber">{Math.round((1 - per / shelf) * 100)}%</td></tr>) })}</tbody>
        </table>
      </div>
      <section aria-labelledby="lf-t" className="border-y hair bg-raised">
        <div className="wrap grid gap-10 py-[56px] md:grid-cols-12 md:py-[88px]">
          <h2 id="lf-t" className="d-xl m-0 md:col-span-5">Get the price list</h2>
          <div className="md:col-span-7">
            {done ? <p className="text-[18px]" role="status">Thank you. Our Dubai sales team will message you on WhatsApp. (Demo: the lead is saved in the admin.)</p> : (
              <form className="grid gap-4 md:grid-cols-2" onSubmit={e => {
                e.preventDefault()
                if (!UAE_MOBILE.test(f.phone.replace(/[\s-]/g, ''))) return setErr('Enter a UAE mobile number, for example +971 50 123 4567.')
                addLead(f); setDone(true)
              }}>
                <Field label="Shop or your name"><input className="inp" required value={f.name} onChange={set('name')} /></Field>
                <Field label="UAE mobile (WhatsApp)"><input className="inp" required value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="+971 50 123 4567" /></Field>
                <Field label="Emirate"><select className="inp" value={f.emirate} onChange={set('emirate')}>{EMIRATES.map(x => <option key={x}>{x}</option>)}</select></Field>
                <Field label="Business type"><select className="inp" value={f.business} onChange={set('business')}>{BUSINESS.map(x => <option key={x}>{x}</option>)}</select></Field>
                <p className="ui m-0 text-[#ff9b8a] md:col-span-2" role="alert">{err}</p>
                <div className="md:col-span-2"><button className="btn btn-amber"><Roll>Send my interest</Roll></button><p className="meta mb-0 mt-3">We only use these details to contact you about selling Jeffer.</p></div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

// ================= 404 =================
export function NotFound() {
  useMeta('/404')
  return (
    <div className="wrap flex min-h-[70vh] flex-col justify-end pb-16">
      <p className="ui m-0 text-dust">404</p>
      <h1 className="d-mega m-0 mt-3 max-w-[10ch]">The sun set on this page.</h1>
      <p className="m-0 mt-6 text-[19px] text-dust">It doesn’t exist, or it moved.</p>
      <Link href="/shop" className="btn btn-amber mt-8 w-fit"><Roll>Back to the shop</Roll></Link>
    </div>
  )
}
