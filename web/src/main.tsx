import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CssBaseline, StyledEngineProvider, ThemeProvider, createTheme } from '@mui/material'
import './index.css'
import SalesPage from './SalesPage'
import Admin from './Admin'

const theme = createTheme({
  palette: {
    primary: { main: '#5b3420' },
    secondary: { main: '#c9933a', contrastText: '#fff' },
    success: { main: '#1f8f4e' },
    background: { default: '#fbf7f1' },
    text: { primary: '#2b1d14', secondary: '#6f5d50' },
  },
  shape: { borderRadius: 14 },
  typography: { fontFamily: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', button: { textTransform: 'none', fontWeight: 700 } },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StyledEngineProvider enableCssLayer>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {location.pathname.startsWith('/admin') ? <Admin /> : <SalesPage />}
      </ThemeProvider>
    </StyledEngineProvider>
  </StrictMode>,
)
