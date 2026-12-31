import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './styles/base.css'
import './styles/shell.css'
import './styles/sidebar.css'
import './styles/board.css'
import './styles/pages.css'
import './styles/crm.css'
import './styles/tickets.css'
import './styles/planning.css'
import './styles/overview.css'
import './styles/gantt-export.css'
import './styles/signals.css'
import './styles/overlays.css'
import './styles/auth.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
