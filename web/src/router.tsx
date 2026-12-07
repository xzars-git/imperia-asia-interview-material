// A 30-line router: pathname + query from history, and a Link that skips the page reload.
import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'
import { PAGES } from './data/catalog'

const subs = new Set<() => void>()
const notify = () => subs.forEach(f => f())
addEventListener('popstate', notify)

export function useRoute() {
  const href = useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => location.pathname + location.search)
  const u = new URL(href, location.origin)
  return { path: u.pathname.replace(/\/+$/, '') || '/', query: u.searchParams }
}

export function navigate(to: string, { replace = false } = {}) {
  history[replace ? 'replaceState' : 'pushState'](null, '', to)
  notify()
  const hash = to.split('#')[1]
  if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' }))
  else if (!replace) scrollTo(0, 0)
}

export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  function go(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e)
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || !href.startsWith('/') || href.startsWith('/admin')) return
    e.preventDefault()
    navigate(href)
  }
  return <a href={href} onClick={go} {...rest} />
}

/** Sets the tab title and description for the current page. */
export function useMeta(path: string, title?: string, description?: string) {
  useEffect(() => {
    const m = PAGES[path]
    document.title = title ?? m?.title ?? 'Page not found · Jeffer Dates Drink UAE'
    document.querySelector('meta[name=description]')?.setAttribute('content', description ?? m?.description ?? '')
  }, [path, title, description])
}
