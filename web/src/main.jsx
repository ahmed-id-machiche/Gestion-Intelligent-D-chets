import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './global.css'
import 'leaflet/dist/leaflet.css'
import App from './App.jsx'

import logo from './assets/monitor.svg?inline'

const favicon = document.createElement('link')
favicon.rel = 'icon'
favicon.href = logo
document.head.append(favicon)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
