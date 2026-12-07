import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { CssBaseline, StyledEngineProvider, ThemeProvider, createTheme } from '@mui/material'
import './index.css'
import SalesPage, { NotFound } from './SalesPage'
const Admin = lazy(() => import('./Admin'))

const theme = createTheme({
  palette: {
    primary: { main: '#3a2214' },
    secondary: { main: '#187a42', contrastText: '#fff' },
    success: { main: '#187a42' },
    background: { default: '#fbf7f1' },
    text: { primary: '#3a2214', secondary: '#66513f' },
  },
  shape: { borderRadius: 12 },
  breakpoints: { values: { xs: 0, sm: 600, md: 735, lg: 1069, xl: 1441 } },
  typography: {
    fontFamily: '-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif',
    fontWeightBold: 600,
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    // Hover is the fastest thing on the page: 100ms on the standard curve.
    MuiButtonBase: { styleOverrides: { root: { transition: 'background-color 100ms cubic-bezier(0.4,0,0.6,1), color 100ms cubic-bezier(0.4,0,0.6,1)' } } },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StyledEngineProvider enableCssLayer>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {location.pathname.startsWith('/admin') ? <Suspense><Admin /></Suspense> : ['/', '/index.html'].includes(location.pathname) ? <SalesPage /> : <NotFound />}
      </ThemeProvider>
    </StyledEngineProvider>
  </StrictMode>,
)
