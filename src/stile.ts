// Stili dell'app: cambiano sfondo e colore principale (alcuni sono scene illustrate, vedi scene.ts). Si sceglie nel profilo, resta salvato sul telefono.
import { preparaScene } from './scene'

export const STILI = [
  { v: 'vetro', nome: 'Vetro' },
  { v: 'pellicola', nome: 'Pellicola' },
  { v: 'tramonto', nome: 'Tramonto' },
  { v: 'menta', nome: 'Menta' },
  { v: 'musica', nome: 'Musica' },
  { v: 'cucina', nome: 'Cucina' },
  { v: 'calcio', nome: 'Calcio' },
  { v: 'spazio', nome: 'Starship' },
  { v: 'mare', nome: 'Mare' },
] as const
export type Stile = (typeof STILI)[number]['v']

const CHIAVE = 'fanta2h-stile'

export function stileAttuale(): Stile {
  const s = localStorage.getItem(CHIAVE)
  return STILI.some((x) => x.v === s) ? (s as Stile) : 'vetro'
}

export function applicaStile(s: Stile = stileAttuale()) {
  localStorage.setItem(CHIAVE, s)
  document.documentElement.dataset.stile = s
  preparaSfondo() // serve anche per l'anteprima nel profilo
  preparaScene()
}

// ───────── Sfondo "Pellicola" ─────────
// Nero, con poche sfumature grigie leggere. Le sfumature non sono lisce: sono fatte di puntini
// (più la zona è chiara, più puntini accesi), come una foto sgranata. Il nero resta nero pieno.

// macchie di luce: posizione (0–1), raggio (rispetto al lato lungo), luminosità massima (0–255)
const LUCI = [
  { x: 0.1, y: 0.0, r: 0.55, l: 46 },
  { x: 1.0, y: 0.6, r: 0.38, l: 22 },
  { x: 0.25, y: 1.05, r: 0.42, l: 28 },
]

let fatto = false
function preparaSfondo() {
  if (fatto) return
  fatto = true
  // un puntino = un punto dello schermo (non un pixel fisico): resta visibile, non diventa "liscio"
  const w = Math.min(600, Math.round(screen.width || innerWidth))
  const h = Math.min(1300, Math.round(screen.height || innerHeight))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) return
  const img = ctx.createImageData(w, h)
  const d = img.data
  const lato = Math.max(w, h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let g = 0
      for (const L of LUCI) {
        const dx = (x - L.x * w) / (L.r * lato)
        const dy = (y - L.y * h) / (L.r * lato)
        const t = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy))
        g += L.l * t * t * (3 - 2 * t) // sfumatura morbida
      }
      // puntinato: ogni punto oscilla molto attorno al grigio della sfumatura
      const v = g * (0.25 + Math.random() * 1.5)
      const i = (y * w + x) * 4
      d[i] = d[i + 1] = d[i + 2] = Math.min(255, v)
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  c.toBlob((b) => {
    if (b) document.documentElement.style.setProperty('--sfondo-pellicola', `url(${URL.createObjectURL(b)})`)
  })
}
