// Stili dell'app: cambiano sfondo e colore principale (alcuni hanno un motivo a tema). Si sceglie nel profilo, resta salvato sul telefono.

export const STILI = [
  { v: 'vetro', nome: 'Vetro' },
  { v: 'pellicola', nome: 'Pellicola' },
  { v: 'tramonto', nome: 'Tramonto' },
  { v: 'menta', nome: 'Menta' },
  { v: 'musica', nome: 'Musica' },
  { v: 'cucina', nome: 'Cucina' },
  { v: 'calcio', nome: 'Calcio' },
  { v: 'spazio', nome: 'Spazio' },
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
  preparaMotivi()
}

// ───────── Sfondi a tema ─────────
// Sopra i colori sfumati, un motivo leggero di piccole icone (disegnate a tratto, viewBox 24×24).
// Il colore del tratto segue la modalità chiara/scura, quindi l'immagine si crea qui.

const ICONE: Record<string, string[]> = {
  musica: [
    '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    '<path d="M12 17V4c2 1.5 5 2 5 5"/><circle cx="9" cy="17" r="3"/>',
    '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  ],
  cucina: [
    '<path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3zm0 0v7"/>',
    '<path d="M17 21H7v-6.3A4 4 0 0 1 7.4 7a5 5 0 0 1 9.2 0 4 4 0 0 1 .4 7.7zM7 17h10"/>',
    '<path d="M12 3 3 20c6 2 12 2 18 0z"/><circle cx="12" cy="11" r="1.4"/><circle cx="9" cy="16" r="1.4"/><circle cx="15" cy="16.5" r="1.4"/>',
  ],
  calcio: [
    '<circle cx="12" cy="12" r="9"/><path d="m12 8 3.8 2.8-1.5 4.4H9.7l-1.5-4.4zM12 3v5M20.6 9.2l-4.8 1.6M17.3 19.3l-3-4.1M6.7 19.3l3-4.1M3.4 9.2l4.8 1.6"/>',
    '<path d="M2 20V6h20v14M2 6l3 3h14l3-3M5 9v11M19 9v11M5 13h14M5 17h14"/>',
    '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  ],
  spazio: [
    '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6-4.5-4.1 6-.7z"/>',
    '<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10.5" ry="3.5" transform="rotate(-20 12 12)"/>',
    '<path d="M12 2c4 3 5 8 3 14H9C7 10 8 5 12 2zM9 16l-3 4 3-1M15 16l3 4-3-1"/><circle cx="12" cy="9" r="1.8"/>',
  ],
  mare: [
    '<path d="M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
    '<path d="M3 12c3-4.5 9-4.5 13 0-4 4.5-10 4.5-13 0zM16 12l5-3.5v7z"/><circle cx="7.5" cy="11" r=".8"/>',
    '<path d="M12 3v15M12 3l7 12h-7M12 6 6 15h6M3 18h18l-2 3H5z"/>',
  ],
}

// posizione (x, y), grandezza e rotazione delle icone in una tessera 200×200
const POSTI = [
  [14, 16, 1.4, -14],
  [112, 30, 1.0, 16],
  [60, 92, 1.2, 8],
  [148, 112, 1.5, -22],
  [16, 150, 1.0, 20],
  [96, 158, 0.9, -6],
] as const

function motivo(nome: string, scuro: boolean) {
  const icone = ICONE[nome]
  const colore = scuro ? 'rgba(255,255,255,0.13)' : 'rgba(20,24,60,0.11)'
  const pezzi = POSTI.map(([x, y, k, r], i) => {
    const c = 12 * k
    return `<g transform="translate(${x} ${y}) rotate(${r} ${c} ${c}) scale(${k})">${icone[i % icone.length]}</g>`
  }).join('')
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" fill="none" stroke="${colore}" ` +
    `stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${pezzi}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

let motiviPronti = false
function preparaMotivi() {
  if (motiviPronti) return
  motiviPronti = true
  const mq = matchMedia('(prefers-color-scheme: dark)')
  const aggiorna = () => {
    for (const nome of Object.keys(ICONE)) {
      document.documentElement.style.setProperty('--motivo-' + nome, motivo(nome, mq.matches))
    }
  }
  aggiorna()
  mq.addEventListener?.('change', aggiorna)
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
