// Shared storefront pieces: layout chrome, cart drawer, quick view, tour, product card, icons.
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CATEGORIES, FAQ, aed, fromPrice, reviewsFor, VOUCHERS, type Product } from './data/catalog'
import { addToCart, priceCart, setQty, toggleWish, update, useProducts, useStore } from './store'
import { Link, navigate, useRoute } from './router'
import { dubaiTime, nextMaghrib, untilText } from './maghrib'

export const css = (v: Record<string, string | number>) => v as CSSProperties

// ---- Small parts
export function Roll({ children }: { children: string }) {
  return <span className="roll"><span data-t={children}>{children}</span></span>
}
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="ui flex flex-col gap-1.5 text-dust">{label}{children}{hint && <span className="meta">{hint}</span>}</label>
}
export function Stars({ value, count }: { value: number; count?: number }) {
  return <span className="ui text-amber" aria-label={`${value.toFixed(1)} out of 5${count ? `, ${count} sample reviews` : ''}`}>
    {'★★★★★'.slice(0, Math.round(value))}<span className="text-dust">{'★★★★★'.slice(Math.round(value))}</span>
    {count !== undefined && <span className="meta ml-2">{value.toFixed(1)} · {count} sample reviews</span>}
  </span>
}
export const rating = (slug: string) => { const r = reviewsFor(slug); return { avg: r.reduce((s, x) => s + x.stars, 0) / r.length, count: r.length } }

export function useMaghrib() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30e3); return () => clearInterval(id) }, [])
  const t = nextMaghrib(now)
  return { time: dubaiTime(t), until: untilText(t, now), at: t }
}

// Adds .in when an element scrolls into view; content stays visible without JS or IntersectionObserver.
export function useReveal(key: string) {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    document.documentElement.classList.add('reveal-on')
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' })
    document.querySelectorAll('.settle:not(.in)').forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [key])
}

/** A native <dialog> driven by a boolean: focus trap, Escape and backdrop for free. */
export function Dialog({ open, onClose, className, label, children }: { open: boolean; onClose: () => void; className: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return (
    <dialog ref={ref} className={`store ${className}`} aria-label={label} onClose={onClose} onClick={e => e.target === ref.current && onClose()}>
      {open && children}
    </dialog>
  )
}

// ---- Layout context: open the cart or a quick view from anywhere.
const UI = createContext({ openCart: () => {}, quickView: (_: Product) => {} })
export const useUI = () => useContext(UI)

export function Layout({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState(false)
  const [qv, setQv] = useState<Product | null>(null)
  const { path } = useRoute()
  useEffect(() => { setCart(false); setQv(null) }, [path])
  const ui = useMemo(() => ({ openCart: () => setCart(true), quickView: setQv }), [])
  return (
    <UI.Provider value={ui}>
      <div className="store min-h-screen">
        <a href="#main" className="skip">Skip to content</a>
        <p className="ui m-0 border-b hair bg-raised py-2 text-center text-dust">Free delivery over AED 100 · Code <b className="text-sand">IFTAR10</b> takes 10% off · Sample offers</p>
        <Header />
        <Tour />
        <main id="main">{children}</main>
        <Footer />
        <CartDrawer open={cart} onClose={() => setCart(false)} />
        <Dialog open={!!qv} onClose={() => setQv(null)} className="modal" label={qv ? `Quick view: ${qv.name}` : 'Quick view'}>
          {qv && <QuickView p={qv} onClose={() => setQv(null)} />}
        </Dialog>
      </div>
    </UI.Provider>
  )
}

// ---- Header with mega menu, search, wishlist and cart.
function Header() {
  const s = useStore()
  const { openCart } = useUI()
  const { path } = useRoute()
  const m = useMaghrib()
  const [mega, setMega] = useState(false)
  const [menu, setMenu] = useState(false)
  const count = s.cart.reduce((a, l) => a + l.qty, 0)
  const products = useProducts()
  useEffect(() => { setMega(false); setMenu(false) }, [path])
  useEffect(() => {
    if (!mega) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMega(false)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [mega])
  const cur = (p: string) => (path === p ? 'page' : undefined)

  return (
    <header className="sticky top-0 z-30 border-b hair bg-night" style={{ height: 'var(--header)' }} onMouseLeave={() => setMega(false)}>
      <div className="wrap flex h-full items-center gap-5">
        <button className="btn icon md:hidden" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)}><MenuIcon /></button>
        <Link href="/" className="sink inline-block text-[18px] font-black tracking-[-0.02em] no-underline" style={{ fontStretch: '125%' }} aria-label="Jeffer, home">JEFFER</Link>
        <nav aria-label="Main" className="hidden items-center gap-5 md:flex">
          <button className="btn ui uline bg-transparent p-0 text-sand" aria-expanded={mega} aria-controls="mega" onClick={() => setMega(v => !v)} onMouseEnter={() => setMega(true)}>Shop</button>
          <Link href="/shop?cat=gifting" className="ui uline">Gifts</Link>
          <Link href="/resellers" className={`ui uline ${path === '/resellers' ? 'uline-on' : ''}`} aria-current={cur('/resellers')}>Resellers</Link>
          <Link href="/track" className={`ui uline ${path === '/track' ? 'uline-on' : ''}`} aria-current={cur('/track')}>Track order</Link>
        </nav>
        <p className="meta m-0 ml-auto hidden text-right xl:block">Maghrib in Dubai about <span className="text-sand">{m.time}</span> · in {m.until}</p>
        <div className="ml-auto hidden w-[260px] lg:block xl:ml-0"><Search /></div>
        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          <Link href="/wishlist" className="btn icon sink relative" aria-label={`Wishlist, ${s.wishlist.length} saved`}><Heart filled={false} />{s.wishlist.length > 0 && <span className="dot">{s.wishlist.length}</span>}</Link>
          <Link href="/account" className="btn icon sink hidden md:inline-flex" aria-label="Account"><UserIcon /></Link>
          <button className="btn icon sink relative" aria-label={`Cart, ${count} items`} onClick={openCart}><CartIcon />{count > 0 && <span key={count} className="dot bump">{count}</span>}</button>
        </div>
      </div>

      <div id="mega" hidden={!mega} className="mega absolute inset-x-0 top-full border-b hair bg-raised">
        <div className="wrap grid gap-8 py-8 md:grid-cols-5">
          {CATEGORIES.map(c => (
            <div key={c.id}>
              <Link href={`/shop?cat=${c.id}`} className="ui uline font-bold">{c.name}</Link>
              <p className="meta m-0 mt-1">{c.line}</p>
              <ul className="m-0 mt-3 list-none p-0">
                {products.filter(p => p.category === c.id).map(p => <li key={p.slug} className="py-1"><Link href={`/p/${p.slug}`} className="uline text-[15px] text-dust">{p.name}</Link></li>)}
              </ul>
            </div>
          ))}
          <Link href="/p/iftar-family-box" className="tile relative block overflow-hidden no-underline" style={{ borderRadius: 4 }}>
            <PackArt bottles={12} className="h-[150px]" />
            <span className="ui block bg-night px-3 py-2">Iftar Family Box · from AED 89</span>
          </Link>
        </div>
      </div>

      <Dialog open={menu} onClose={() => setMenu(false)} className="sheet left" label="Menu">
        <div className="flex items-center justify-between border-b hair px-5 py-3">
          <span className="font-black" style={{ fontStretch: '125%' }}>JEFFER</span>
          <button className="btn icon" aria-label="Close menu" onClick={() => setMenu(false)}>✕</button>
        </div>
        <div className="px-5 py-5"><Search /></div>
        <nav aria-label="Mobile" className="flex flex-col px-5">
          <Link href="/shop" className="d-l border-b hair py-3 no-underline">Shop all</Link>
          {CATEGORIES.map(c => <Link key={c.id} href={`/shop?cat=${c.id}`} className="border-b hair py-3 text-[19px] no-underline">{c.name}</Link>)}
          {[['/resellers', 'Resellers'], ['/track', 'Track order'], ['/wishlist', 'Wishlist'], ['/account', 'Account'], ['/#faq', 'Questions']].map(([h, t]) =>
            <Link key={h} href={h} className="border-b hair py-3 text-[19px] text-dust no-underline">{t}</Link>)}
        </nav>
        <p className="meta px-5">Maghrib in Dubai about {m.time} · in {m.until}</p>
      </Dialog>
    </header>
  )
}

/** Combobox: products and answers while you type; Enter searches the shop. */
function Search() {
  const products = useProducts()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const id = useId()
  const t = q.trim().toLowerCase()
  const hits = t.length < 2 ? [] : [
    ...products.filter(p => `${p.name} ${p.blurb} ${p.uses.join(' ')}`.toLowerCase().includes(t)).slice(0, 4).map(p => ({ label: p.name, sub: `from ${aed(fromPrice(p))}`, href: `/p/${p.slug}` })),
    ...FAQ.filter(([qq, a]) => `${qq} ${a}`.toLowerCase().includes(t)).slice(0, 2).map(([qq]) => ({ label: qq, sub: 'Answer', href: '/#faq' })),
  ]
  const go = (href: string) => { setOpen(false); setQ(''); navigate(href) }
  return (
    <form role="search" className="relative" onSubmit={e => { e.preventDefault(); const h = hits[active]; go(h ? h.href : `/shop?q=${encodeURIComponent(q)}`) }}>
      <input className="inp py-2" type="search" placeholder="Search packs, gifts, answers" aria-label="Search" value={q}
        role="combobox" aria-expanded={open && hits.length > 0} aria-controls={id} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        onChange={e => { setQ(e.target.value); setOpen(true); setActive(-1) }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(hits.length - 1, a + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(-1, a - 1)) }
          if (e.key === 'Escape') setOpen(false)
        }} />
      {open && hits.length > 0 && (
        <ul id={id} role="listbox" className="absolute inset-x-0 top-full z-40 m-0 mt-1 list-none border hair bg-raised p-1" style={{ borderRadius: 4 }}>
          {hits.map((h, i) => (
            <li key={h.label} id={`${id}-${i}`} role="option" aria-selected={i === active} onMouseDown={() => go(h.href)}
              className={`flex cursor-pointer justify-between gap-3 px-3 py-2 ${i === active ? 'bg-night' : ''}`} style={{ borderRadius: 4 }}>
              <span>{h.label}</span><span className="meta whitespace-nowrap">{h.sub}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}

// ---- Recruiter tour: what to click, in what order, to see the whole funnel.
function Tour() {
  const { tourOff } = useStore()
  const [open, setOpen] = useState(false)
  if (tourOff) return null
  const steps: [string, ReactNode][] = [
    ['Arrive from a campaign', <>Open the shop through the <a href="/?utm_source=instagram&utm_campaign=ramadan27">Instagram link</a> or the <a href="/?utm_source=google">Google link</a>.</>],
    ['Pick a pack', <>Filter the <Link href="/shop">shop</Link>, open a product and add a size to the cart.</>],
    ['Check out', <>Apply <b>IFTAR10</b> in the cart, then finish the three checkout steps.</>],
    ['Track it', <>The confirmation page shows your JD number. Tracking updates when the status changes.</>],
    ['See the numbers', <>Open the <a href="/admin">admin</a> (password <b>jeffer-demo</b>). Your order, its source and the funnel are there.</>],
  ]
  return (
    <div className="border-b hair bg-amber text-night">
      <div className="wrap flex items-center gap-4 py-2">
        <p className="ui m-0 flex-1"><b>Recruiter tour:</b> five steps, about two minutes, from an ad click to the admin funnel.</p>
        <button className="btn ui rounded-full bg-night px-4 py-1.5 text-sand" onClick={() => setOpen(true)}><Roll>Start</Roll></button>
        <button className="btn icon text-night" aria-label="Hide the tour" onClick={() => update(() => ({ tourOff: true }))}>✕</button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} className="modal" label="Recruiter tour">
        <div className="p-6 md:p-8">
          <div className="flex items-start justify-between gap-4"><h2 className="d-l m-0">Recruiter tour</h2><button className="btn icon" aria-label="Close" onClick={() => setOpen(false)}>✕</button></div>
          <ol className="m-0 mt-6 list-none p-0">
            {steps.map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[40px_1fr] gap-3 border-t hair py-4">
                <span className="d-l text-amber" aria-hidden="true">{i + 1}</span>
                <div><h3 className="m-0 text-[18px] font-bold">{t}</h3><p className="tour-copy m-0 mt-1 text-dust">{d}</p></div>
              </li>
            ))}
          </ol>
          <p className="meta m-0 mt-2">Everything is stored in this browser only. The admin also shows 30 days of sample traffic so the charts are not empty.</p>
        </div>
      </Dialog>
    </div>
  )
}

// ---- Cart drawer with vouchers and the free delivery bar.
function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const products = useProducts(true)
  const p = priceCart(s.cart, products, s.voucher)
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  function apply() {
    const c = code.trim().toUpperCase()
    const v = VOUCHERS[c]
    if (!v) return setErr('That code does not exist. Try IFTAR10.')
    if (v.min && p.subtotal < v.min) return setErr(`${c} needs an order over ${aed(v.min)}.`)
    setErr(''); setCode(''); update(() => ({ voucher: c }))
  }
  return (
    <Dialog open={open} onClose={onClose} className="sheet" label="Your cart">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b hair px-6 py-4">
          <h2 className="m-0 text-[22px] font-bold">Your cart</h2>
          <button className="btn icon" aria-label="Close cart" onClick={onClose}>✕</button>
        </div>
        {p.items.length === 0 ? (
          <div className="px-6 py-8">
            <p className="m-0 text-dust">Your cart is empty.</p>
            <Link href="/shop" className="btn btn-amber mt-5"><Roll>Shop packs</Roll></Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <div className="mb-5">
                <p className="ui m-0">{p.toFree ? <>Add <b>{aed(p.toFree)}</b> for free delivery</> : 'Free delivery unlocked'}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-night" aria-hidden="true">
                  <div className="h-full rounded-full bg-amber" style={{ width: `${Math.min(100, 100 - (p.toFree / 100))}%` }} />
                </div>
              </div>
              {p.items.map(i => (
                <div key={i.sku} className="enter flex items-center gap-3 border-b hair py-3">
                  <PackArt bottles={i.bottles} className="h-[64px] w-[64px] shrink-0" small />
                  <div className="min-w-0 flex-1">
                    <Link href={`/p/${i.slug}`} className="uline font-bold">{i.name}</Link>
                    <div className="meta">{i.bottles} bottles · {aed(i.price)}</div>
                  </div>
                  <Stepper value={i.qty} label={i.name} onChange={q => setQty(i.sku, q)} />
                </div>
              ))}
              <div className="mt-5">
                {s.voucher ? (
                  <p className="ui m-0 flex items-center justify-between">
                    <span><b className="text-amber">{s.voucher}</b> {VOUCHERS[s.voucher]?.label}{!p.voucherOk && ' (not met yet)'}</span>
                    <button className="btn ui bg-transparent p-0 text-dust uline" onClick={() => update(() => ({ voucher: null }))}>Remove</button>
                  </p>
                ) : (
                  <form className="flex gap-2" onSubmit={e => { e.preventDefault(); apply() }}>
                    <input className="inp" value={code} onChange={e => { setCode(e.target.value); setErr('') }} placeholder="Voucher code" aria-label="Voucher code" aria-invalid={!!err} aria-describedby="vc-err" />
                    <button className="btn btn-ghost">Apply</button>
                  </form>
                )}
                <p id="vc-err" className="ui m-0 mt-2 text-[#ff9b8a]" role="status">{err}</p>
              </div>
            </div>
            <div className="border-t hair px-6 py-5">
              <Totals p={p} />
              <Link href="/checkout" className="btn btn-amber mt-4 w-full"><Roll>{`Checkout · ${aed(p.total)}`}</Roll></Link>
              <p className="meta m-0 mt-2 text-center">Cash on delivery or a card link. No card details on this site.</p>
            </div>
          </>
        )}
      </div>
    </Dialog>
  )
}

export function Totals({ p }: { p: ReturnType<typeof priceCart> }) {
  const row = (a: string, b: string, cls = '') => <div className={`flex justify-between ${cls}`}><span>{a}</span><span>{b}</span></div>
  return (
    <div className="flex flex-col gap-1 text-[15px]">
      {row('Subtotal', aed(p.subtotal))}
      {p.discount > 0 && row('Voucher', `− ${aed(p.discount)}`, 'text-amber')}
      {row('Delivery', p.delivery ? aed(p.delivery) : 'Free')}
      {row('Total', aed(p.total), 'mt-1 text-[20px] font-bold')}
    </div>
  )
}

export function Stepper({ value, label, onChange }: { value: number; label: string; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center rounded-full border hair">
      <button className="btn icon h-9 w-9" aria-label={`Fewer ${label}`} onClick={() => onChange(value - 1)}>−</button>
      <span className="w-6 text-center font-bold" aria-live="polite">{value}</span>
      <button className="btn icon h-9 w-9" aria-label={`More ${label}`} onClick={() => onChange(value + 1)}>+</button>
    </div>
  )
}

// ---- Variant picker, used by quick view and the product page.
export function VariantPicker({ p, sku, onPick }: { p: Product; sku: string; onPick: (s: string) => void }) {
  if (p.variants.length < 2) return null
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="ui mb-2 text-dust">Pack size</legend>
      <div className="flex flex-wrap gap-2">
        {p.variants.map(v => (
          <label key={v.sku} className={`chip sink cursor-pointer ${v.sku === sku ? 'on' : ''}`}>
            <input type="radio" name={`size-${p.slug}`} value={v.sku} checked={v.sku === sku} onChange={() => onPick(v.sku)} className="sr-only" />
            {v.bottles} bottles · {aed(v.price)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function PriceLine({ v, big }: { v: Product['variants'][number]; big?: boolean }) {
  const off = v.was ? Math.round((1 - v.price / v.was) * 100) : 0
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-3">
        <span className={`d-price ${big ? 'text-[48px]' : 'text-[32px]'}`}>{aed(v.price)}</span>
        {v.was && <s className="meta">{aed(v.was)}</s>}
        {off > 0 && <span className="ui bg-amber px-2 py-0.5 font-bold text-night" style={{ borderRadius: 4 }}>Save {off}%</span>}
      </div>
      <p className="meta m-0 mt-1">{aed(Math.round(v.price / v.bottles))} a bottle · sample price</p>
    </div>
  )
}

function QuickView({ p, onClose }: { p: Product; onClose: () => void }) {
  const [sku, setSku] = useState(p.variants[0].sku)
  const v = p.variants.find(x => x.sku === sku)!
  const { openCart } = useUI()
  return (
    <div className="grid md:grid-cols-2">
      <PackArt bottles={v.bottles} className="h-[260px] md:h-full" />
      <div className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="d-l m-0">{p.name}</h2>
          <button className="btn icon" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <p className="m-0 text-dust">{p.blurb}</p>
        <VariantPicker p={p} sku={sku} onPick={setSku} />
        <PriceLine v={v} />
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-amber" onClick={() => { addToCart(sku); onClose(); openCart() }}><Roll>Add to cart</Roll></button>
          <Link href={`/p/${p.slug}`} className="btn btn-ghost">Full details</Link>
        </div>
      </div>
    </div>
  )
}

// ---- Product card: a small sunset; the sun and the bottles sink on hover.
export function ProductCard({ p, i = 0 }: { p: Product; i?: number }) {
  const { wishlist } = useStore()
  const { quickView, openCart } = useUI()
  const v = p.variants[0], single = p.variants.length === 1
  const wished = wishlist.includes(p.slug)
  const r = rating(p.slug)
  return (
    <article className="tile settle relative flex flex-col border hair bg-raised" style={css({ '--i': i, borderRadius: 4 })}>
      <Link href={`/p/${p.slug}`} tabIndex={-1} aria-hidden="true" className="block"><PackArt bottles={p.variants[p.variants.length - 1].bottles} className="h-[220px]" /></Link>
      {p.badge && <span className="ui absolute left-3 top-3 bg-night px-3 py-1" style={{ borderRadius: 4 }}>{p.badge}</span>}
      <button className="btn icon sink absolute right-2 top-2 bg-night/70" aria-pressed={wished} aria-label={`${wished ? 'Remove from' : 'Save to'} wishlist: ${p.name}`} onClick={() => toggleWish(p.slug)}><Heart filled={wished} /></button>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="m-0 text-[21px] font-bold"><Link href={`/p/${p.slug}`} className="uline">{p.name}</Link></h3>
        <Stars value={r.avg} />
        <p className="meta m-0 mt-2 flex-1">{p.variants.map(x => `${x.bottles}`).join(' / ')} bottles · {p.uses.join(', ')}</p>
        <div className="mt-4 flex items-baseline gap-2"><span className="meta">{single ? '' : 'from'}</span><span className="d-price text-[30px]">{aed(v.price)}</span>{single && v.was && <s className="meta">{aed(v.was)}</s>}</div>
        <div className="mt-4 flex gap-2">
          {single
            ? <button className="btn btn-amber flex-1" aria-label={`Add to cart: ${p.name}`} onClick={() => { addToCart(v.sku); openCart() }}><Roll>Add to cart</Roll></button>
            : <button className="btn btn-amber flex-1" aria-label={`Choose a size: ${p.name}`} onClick={() => quickView(p)}><Roll>Choose size</Roll></button>}
          {single && <button className="btn btn-ghost" aria-label={`Quick view: ${p.name}`} onClick={() => quickView(p)}>View</button>}
        </div>
      </div>
    </article>
  )
}

/** Pack illustration: a dusk sky, a sun and up to 3 bottles. Honest drawing, not a product photo. */
export function PackArt({ bottles, className = '', small }: { bottles: number; className?: string; small?: boolean }) {
  const n = small ? 1 : Math.min(3, Math.max(1, Math.ceil(bottles / 8)))
  return (
    <div className={`tile-sky relative overflow-hidden ${className}`} aria-hidden="true">
      <div className="tile-sun" style={small ? { width: 30 } : undefined} />
      <div className="absolute inset-x-0 bottom-0 h-[30%] bg-raised" style={{ clipPath: 'ellipse(75% 100% at 50% 100%)' }} />
      <div className="tile-bottles absolute inset-x-0 bottom-[6%] flex h-[70%] items-end justify-center">
        {Array.from({ length: n }, (_, k) => <Bottle key={k} className="h-full w-auto" />)}
      </div>
      {!small && <span className="meta absolute bottom-2 right-3 text-sand">{bottles} × 350 ml</span>}
    </div>
  )
}

// ---- Footer
function Footer() {
  return (
    <footer className="overflow-hidden border-t hair pt-14">
      <div className="wrap grid gap-8 text-[15px] md:grid-cols-12">
        <div className="md:col-span-4">
          <p className="m-0 max-w-[34ch] text-dust">A date drink from Malaysia, now in the UAE. Concept demo by Arsenius Purbandono, not affiliated with or endorsed by Imperia Asia. Prices, reviews and orders are samples.</p>
        </div>
        <nav aria-label="Shop links" className="flex flex-col gap-2 md:col-span-2">
          <span className="ui text-dust">Shop</span>
          {CATEGORIES.map(c => <Link key={c.id} href={`/shop?cat=${c.id}`} className="uline w-fit">{c.name}</Link>)}
        </nav>
        <nav aria-label="Help links" className="flex flex-col gap-2 md:col-span-2">
          <span className="ui text-dust">Help</span>
          <Link href="/track" className="uline w-fit">Track order</Link>
          <Link href="/#faq" className="uline w-fit">Questions</Link>
          <Link href="/account" className="uline w-fit">Account</Link>
          <a href="/admin" className="uline w-fit">Admin demo</a>
        </nav>
        <p className="meta m-0 md:col-span-4">Photos: “2019 Dates” by Michael Gaylard, CC BY 2.0, and a palm grove photo, both via Wikimedia Commons, used as placeholders. Maghrib times are calculated, not official.</p>
      </div>
      <p className="wordmark wrap m-0 mt-14 text-sand" aria-hidden="true">JEFFER</p>
    </footer>
  )
}

// ---- Icons
export function CartIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2" /><circle cx="9" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /></svg>
}
export function Heart({ filled }: { filled: boolean }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill={filled ? 'var(--color-amber)' : 'none'} stroke={filled ? 'var(--color-amber)' : 'currentColor'} strokeWidth="1.8" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
}
function UserIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
}
function MenuIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
}
export function Bottle({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg className={className} viewBox="0 0 220 340" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" x2="1"><stop offset="0" stopColor="#3d2215" /><stop offset=".5" stopColor="#7a4a2c" /><stop offset="1" stopColor="#3d2215" /></linearGradient></defs>
      <rect x="88" y="10" width="44" height="30" rx="6" fill="#c9933a" />
      <path d="M84 40h52v30c0 14 34 26 34 60v170c0 14-10 22-24 22H74c-14 0-24-8-24-22V130c0-34 34-46 34-60z" fill={`url(#${id})`} />
      <rect x="58" y="150" width="104" height="110" rx="6" fill="#f1e3c8" />
      <text x="110" y="190" textAnchor="middle" fontFamily="Archivo, system-ui" fontWeight="800" fontSize="18" fill="#17110c" style={{ fontStretch: '125%' }}>JEFFER</text>
      <text x="110" y="216" textAnchor="middle" fontFamily="Archivo, system-ui" fontWeight="700" fontSize="13" fill="#b4521f">DATES DRINK</text>
      <text x="110" y="244" textAnchor="middle" fontFamily="Archivo, system-ui" fontSize="12" fill="#5a4330">350 ml</text>
    </svg>
  )
}
