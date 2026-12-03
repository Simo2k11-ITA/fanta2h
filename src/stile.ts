// Stili dell'app: cambiano sfondo e colore principale. Si sceglie nel profilo, resta salvato sul telefono.

export const STILI = [
  { v: 'vetro', nome: 'Vetro' },
  { v: 'pellicola', nome: 'Pellicola' },
  { v: 'tramonto', nome: 'Tramonto' },
  { v: 'menta', nome: 'Menta' },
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
  preparaGrana() // serve anche per l'anteprima nel profilo
}

// grana "a pixel" generata una volta: quadratini grigi casuali, ingranditi senza sfumare
let grana = false
function preparaGrana() {
  if (grana) return
  grana = true
  const n = 96
  const c = document.createElement('canvas')
  c.width = c.height = n
  const ctx = c.getContext('2d')
  if (!ctx) return
  const img = ctx.createImageData(n, n)
  for (let i = 0; i < n * n; i++) {
    const v = 128 + (Math.random() - 0.5) * 150
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  document.documentElement.style.setProperty('--grana', `url(${c.toDataURL()})`)
}
