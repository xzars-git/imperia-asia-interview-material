import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Layout } from './ui'
import { Page } from './pages'

// MUI only ships with the admin, which most visitors never open.
const Admin = lazy(() => import('./Admin'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.pathname.startsWith('/admin') ? <Suspense><Admin /></Suspense> : <Layout><Page /></Layout>}
  </StrictMode>,
)
