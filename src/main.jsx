import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './config/sandboxBootstrap.js'
import { FuelProvider } from './hooks/useFuelContext.jsx'
import { ThemeProvider } from './hooks/useTheme.jsx'
import { UIStyleProvider } from './hooks/useUIStyle.jsx'
import './index.css'
import '@zakisheriff/liquid-glass/styles.css'
import './i18n'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <UIStyleProvider>
        <FuelProvider>
          <HashRouter>
            <App />
          </HashRouter>
        </FuelProvider>
      </UIStyleProvider>
    </ThemeProvider>
  </StrictMode>,
)
