import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { avviaVibrazioneTocchi } from './feel'
import { applicaStile } from './stile'

applicaStile()
avviaVibrazioneTocchi()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
