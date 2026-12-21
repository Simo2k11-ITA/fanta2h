import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { avviaVibrazioneTocchi } from './feel'
import { applicaStile } from './stile'
import { segnaPiattaforma } from './piattaforma'

// dentro la pagina di un altro sito non si apre: qualcuno potrebbe farti toccare tasti senza che te ne accorga
if (window.top !== window.self) throw new Error('Fanta2H non si apre dentro altri siti')

segnaPiattaforma()
applicaStile()
avviaVibrazioneTocchi()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
