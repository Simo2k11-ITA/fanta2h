import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { avviaVibrazioneTocchi } from './feel'
import { applicaStile } from './stile'
import { segnaPiattaforma } from './piattaforma'

segnaPiattaforma()
applicaStile()
avviaVibrazioneTocchi()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
