// "Sensazione" dell'app: vibrazione (Taptic Engine) ed effetto 3D, come in posto-bus.
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

// ───────── Vibrazione ─────────
// iOS non ha navigator.vibrate: un interruttore nativo (input switch) creato e cliccato al volo
// fa scattare la Taptic Engine (Safari iOS 18+). Su Android si usa navigator.vibrate.

let ultimo = 0
export function haptic(ms = 10) {
  // due colpi nello stesso istante (tocco + azione) si sentirebbero come uno solo "sporco"
  const ora = performance.now()
  if (ora - ultimo < 35) return
  ultimo = ora
  if (typeof navigator.vibrate === 'function') {
    try {
      if (navigator.vibrate(ms)) return
    } catch {
      /* niente */
    }
  }
  try {
    const l = document.createElement('label')
    l.setAttribute('aria-hidden', 'true')
    l.style.display = 'none'
    const i = document.createElement('input')
    i.type = 'checkbox'
    i.setAttribute('switch', '')
    l.appendChild(i)
    document.head.appendChild(l)
    l.click()
    document.head.removeChild(l)
  } catch {
    /* niente */
  }
}

// Come in posto-bus: un interruttore nativo invisibile sopra il pulsante; toccandolo iOS vibra sempre.
// Però l'interruttore "trattiene" il dito (per far scorrere la levetta) e la pagina non scorre:
// quindi va solo sui comandi fissi, dove non si scorre mai.
const FISSI = '.tab, .fab, .dock-bottone, .sheet-presa .tondo'

function hz() {
  const i = document.createElement('input')
  i.type = 'checkbox'
  i.setAttribute('switch', '')
  i.className = 'hz'
  i.setAttribute('aria-hidden', 'true')
  i.tabIndex = -1
  i.addEventListener('change', () => {
    i.checked = false
  })
  return i
}
function armaPulsante(b: HTMLElement) {
  if (b.querySelector(':scope > .hz')) return
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative'
  b.append(hz())
}
/** Da chiamare una volta all'avvio. */
export function avviaVibrazioneTocchi() {
  const arma = (root: ParentNode) => root.querySelectorAll<HTMLElement>(FISSI).forEach(armaPulsante)
  arma(document)
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.target instanceof HTMLElement && m.target.matches(FISSI)) armaPulsante(m.target)
      m.addedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement)) return
        if (n.matches(FISSI)) armaPulsante(n)
        arma(n)
      })
    }
  }).observe(document.body, { childList: true, subtree: true })

  // tutti gli altri pulsanti: un colpetto quando il tocco diventa un click vero
  // (se il dito scorre, il click non arriva e la pagina scorre normalmente)
  document.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element | null)?.closest?.('button')
      if (b && !b.disabled && !b.querySelector(':scope > .hz')) haptic(8)
    },
    true,
  )
}

let timers: ReturnType<typeof setTimeout>[] = []
/** Una serie di colpetti: ogni numero è il momento (ms) di un colpo. */
export function hapticSerie(momenti: number[]) {
  timers.forEach(clearTimeout)
  timers = momenti.map((t) => setTimeout(() => haptic(t === momenti[momenti.length - 1] ? 30 : 10), t))
}

export const vibra = {
  tocco: () => haptic(8),
  scelta: () => haptic(12),
  successo: () => hapticSerie([0, 90]),
  errore: () => hapticSerie([0, 70, 140]),
  /** "cricchetto" come la stampa del biglietto: colpi fitti e un colpo finale */
  cricchetto: (n = 4, passo = 110) => hapticSerie([...Array.from({ length: n }, (_, i) => i * passo), n * passo + 60]),
}

// ───────── Effetto 3D ─────────

const CHIAVE_3D = 'fanta2h-3d'
let on3d = localStorage.getItem(CHIAVE_3D) !== '0'
const ridotto = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const tre = {
  attivo: () => on3d && !ridotto(),
  set: (on: boolean) => {
    on3d = on
    localStorage.setItem(CHIAVE_3D, on ? '1' : '0')
  },
}

export const serveConsenso = () =>
  typeof window.DeviceOrientationEvent !== 'undefined' &&
  typeof (DeviceOrientationEvent as unknown as { requestPermission?: unknown }).requestPermission === 'function'

const clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v))

// giroscopio condiviso da tutte le schede 3D
const giro = { x: 0, y: 0, attivo: false, base: null as null | { b: number; g: number }, permesso: !serveConsenso() }
function onOrient(e: DeviceOrientationEvent) {
  if (e.beta == null || e.gamma == null) return
  if (!giro.base) giro.base = { b: e.beta, g: e.gamma }
  // si ricentra piano se tieni il telefono fermo in una nuova posizione
  giro.base.b += (e.beta - giro.base.b) * 0.008
  giro.base.g += (e.gamma - giro.base.g) * 0.008
  giro.y = clamp(-(e.beta - giro.base.b) * 0.35, 9)
  giro.x = clamp((e.gamma - giro.base.g) * 0.35, 9)
}
function avviaGiro() {
  if (giro.attivo || !giro.permesso || !tre.attivo()) return
  giro.attivo = true
  giro.base = null
  window.addEventListener('deviceorientation', onOrient)
}
export function fermaGiro() {
  giro.attivo = false
  giro.x = giro.y = 0
  window.removeEventListener('deviceorientation', onOrient)
}
export const giroPronto = () => giro.permesso

/** iOS vuole il permesso, chiesto durante un tocco. */
export async function chiediGiro(): Promise<boolean> {
  if (!serveConsenso()) {
    giro.permesso = true
    avviaGiro()
    return true
  }
  try {
    const r = await (DeviceOrientationEvent as unknown as { requestPermission: () => Promise<string> }).requestPermission()
    giro.permesso = r === 'granted'
  } catch {
    giro.permesso = false
  }
  if (giro.permesso) avviaGiro()
  return giro.permesso
}

/**
 * Scheda che si inclina: segue il dito (affonda dal lato in cui premi)
 * e, con `giroscopio`, anche l'inclinazione dell'iPhone. Ha un riflesso di luce che si sposta.
 */
export function Tilt({
  children,
  className = '',
  style,
  giroscopio = false,
  forza = 1,
}: {
  children: ReactNode
  className?: string
  style?: CSSProperties
  giroscopio?: boolean
  forza?: number
}) {
  const el = useRef<HTMLDivElement>(null)
  const luce = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const n = el.current
    if (!n || ridotto()) return
    const T = { x: 0, y: 0, px: 0, py: 0, s: 1, cs: 1, dito: false, raf: 0, vivo: true }
    if (giroscopio) avviaGiro()

    const dito = (e: PointerEvent) => {
      const r = n.getBoundingClientRect()
      const nx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, 1)
      const ny = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, 1)
      T.px = nx * 12 * forza
      T.py = -ny * 10 * forza
    }
    const giu = (e: PointerEvent) => {
      if (!tre.attivo()) return
      T.dito = true
      T.s = 0.97
      n.classList.add('tilt-tocco')
      dito(e)
      parti()
    }
    const muovi = (e: PointerEvent) => T.dito && dito(e)
    const su = () => {
      T.dito = false
      T.px = T.py = 0
      T.s = 1
      n.classList.remove('tilt-tocco')
    }
    // senza sensori (computer): segue il puntatore sopra la scheda
    const sopra = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || T.dito) return
      const r = n.getBoundingClientRect()
      T.px = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, 1) * 6 * forza
      T.py = -clamp(((e.clientY - r.top) / r.height - 0.5) * 2, 1) * 5 * forza
      parti()
    }
    const via = () => {
      if (!T.dito) {
        T.px = T.py = 0
      }
    }

    function ciclo() {
      if (!tre.attivo()) {
        T.raf = 0
        n!.style.transform = ''
        return
      }
      const k = T.dito ? 0.22 : 0.12 // il dito risponde più in fretta
      const gx = (giroscopio && giro.attivo ? giro.x * forza : 0) + T.px
      const gy = (giroscopio && giro.attivo ? giro.y * forza : 0) + T.py
      T.x += (clamp(gx, 15) - T.x) * k
      T.y += (clamp(gy, 13) - T.y) * k
      T.cs += (T.s - T.cs) * 0.2
      n!.style.transform = `perspective(900px) rotateX(${T.y.toFixed(2)}deg) rotateY(${T.x.toFixed(2)}deg) scale(${T.cs.toFixed(3)})`
      if (luce.current) {
        luce.current.style.setProperty('--gx', `${50 + T.x * 4}%`)
        luce.current.style.setProperty('--gy', `${25 - T.y * 4}%`)
        luce.current.style.opacity = String(Math.min(1, (Math.abs(T.x) + Math.abs(T.y)) / 6))
      }
      const fermo = !T.dito && !(giroscopio && giro.attivo) && Math.abs(T.x) + Math.abs(T.y) < 0.05 && Math.abs(T.cs - 1) < 0.002
      if (fermo) {
        T.raf = 0
        n!.style.transform = ''
        return
      }
      T.raf = requestAnimationFrame(ciclo)
    }
    function parti() {
      if (!T.raf && T.vivo) T.raf = requestAnimationFrame(ciclo)
    }

    n.addEventListener('pointerdown', giu)
    n.addEventListener('pointermove', muovi)
    n.addEventListener('pointermove', sopra)
    n.addEventListener('pointerleave', via)
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) n.addEventListener(t, su)
    // il giroscopio fa girare il ciclo di continuo
    const giroT = giroscopio ? setInterval(() => giro.attivo && parti(), 500) : undefined
    if (giroscopio) parti()

    return () => {
      T.vivo = false
      cancelAnimationFrame(T.raf)
      clearInterval(giroT)
      n.removeEventListener('pointerdown', giu)
      n.removeEventListener('pointermove', muovi)
      n.removeEventListener('pointermove', sopra)
      n.removeEventListener('pointerleave', via)
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) n.removeEventListener(t, su)
    }
  }, [giroscopio, forza])

  return (
    <div ref={el} className={'tilt ' + className} style={style}>
      {children}
      <div ref={luce} className="tilt-luce" aria-hidden />
    </div>
  )
}

/** Numero che "conta" fino al valore nuovo. */
export function Conta({ n }: { n: number }) {
  const el = useRef<HTMLSpanElement>(null)
  const da = useRef(0)
  useEffect(() => {
    const s = el.current
    if (!s) return
    const inizio = da.current
    const t0 = performance.now()
    const durata = Math.min(900, 250 + Math.abs(n - inizio) * 8)
    let raf = 0
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / durata)
      const e = 1 - Math.pow(1 - p, 3)
      s.textContent = String(Math.round(inizio + (n - inizio) * e))
      if (p < 1) raf = requestAnimationFrame(passo)
      else da.current = n
    }
    raf = requestAnimationFrame(passo)
    return () => {
      cancelAnimationFrame(raf)
      da.current = n
    }
  }, [n])
  return <span ref={el}>{da.current}</span>
}
