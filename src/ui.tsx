import { createContext, useContext, useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Api, Dati, Giocatore, Prof } from './types'
import { iniziali } from './logic'
import { vibra } from './feel'

// ───────── Contesto dell'app ─────────

export interface Ctx {
  d: Dati
  api: Api
  ricarica: () => Promise<void>
  /** Esegue un'azione, mostra l'errore se va male e ricarica i dati. */
  esegui: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>
  toast: (msg: string) => void
  chiedi: (titolo: string, testo: string, bottone: string, distruttivo?: boolean) => Promise<boolean>
  segnala: (profId?: string) => void
  vai: (tab: Tab) => void
  profilo: () => void
}
export type Tab = 'oggi' | 'squadra' | 'classifica'

export const AppCtx = createContext<Ctx>(null as unknown as Ctx)
export const useApp = () => useContext(AppCtx)

// ───────── Icone (stile SF Symbols, tratto) ─────────

const P: Record<string, ReactNode> = {
  oggi: <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  squadra: (
    <>
      <path d="M8.5 4 4 6.5l1.6 3.6L7.5 9.3V20h9V9.3l1.9.8L20 6.5 15.5 4c-.4 1.6-1.9 2.6-3.5 2.6S8.9 5.6 8.5 4z" />
    </>
  ),
  classifica: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
      {/* base e manici: sempre linee, anche nell'icona piena */}
      <path d="M8 21h8M12 15v6M7 6H4.5v1.5A3 3 0 0 0 7.4 10.5M17 6h2.5v1.5a3 3 0 0 1-2.9 3" fill="none" strokeWidth={1.9} />
    </>
  ),
  lega: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5" />
    </>
  ),
  piu: <path d="M12 5v14M5 12h14" />,
  chiudi: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  avanti: <path d="m9 5 7 7-7 7" />,
  cubo: (
    <>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </>
  ),
  scarica: <path d="M12 3v12M7.5 10.5 12 15l4.5-4.5M5 20h14" />,
  indietro: <path d="m15 5-7 7 7 7" />,
  su: <path d="M7 14l5-5 5 5" />,
  giu: <path d="M7 10l5 5 5-5" />,
  stella: <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.8z" />,
  pollice: <path d="M7 11v9H4v-9zM7 11l4-7c1.4 0 2.3 1.1 2 2.5L12.5 10H18a2 2 0 0 1 2 2.3l-1.1 6A2 2 0 0 1 17 20H7" />,
  condividi: <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />,
  cestino: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  lucchetto: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />,
  cerca: <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20" />,
  orologio: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2" />,
  persona: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1-3.6 4-5.5 7.5-5.5s6.5 1.9 7.5 5.5" />,
  esci: <path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" />,
  matita: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  foto: (
    <>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
}

export function Icona({ n, size = 22, fill = false, className = '' }: { n: keyof typeof P | string; size?: number; fill?: boolean; className?: string }) {
  return (
    <svg
      className={'icona ' + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={fill ? 1.2 : 1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {P[n]}
    </svg>
  )
}

// ───────── Pezzi riutilizzabili ─────────

export function Sheet({ titolo, onClose, children, azione }: { titolo: string; onClose: () => void; children: ReactNode; azione?: ReactNode }) {
  const [esce, setEsce] = useState(false)
  const foglio = useRef<HTMLDivElement>(null)
  const trascina = useRef<{ y0: number; dy: number; t0: number } | null>(null)
  const chiudi = () => {
    setEsce(true)
    setTimeout(onClose, 220)
  }
  // trascina giù dalla maniglia o dal titolo per chiudere, come su iOS
  const giu = (e: PE) => {
    if ((e.target as HTMLElement).closest('button')) return
    trascina.current = { y0: e.clientY, dy: 0, t0: performance.now() }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    if (foglio.current) foglio.current.style.transition = 'none'
  }
  const muovi = (e: PE) => {
    const t = trascina.current
    if (!t || !foglio.current) return
    t.dy = Math.max(0, e.clientY - t.y0)
    foglio.current.style.transform = `translateY(${t.dy}px)`
  }
  const su = () => {
    const t = trascina.current
    trascina.current = null
    if (!t || !foglio.current) return
    const veloce = t.dy / Math.max(1, performance.now() - t.t0) > 0.6
    if (t.dy > 110 || (veloce && t.dy > 30)) {
      vibra.tocco()
      chiudi()
    } else {
      foglio.current.style.transition = 'transform .35s cubic-bezier(.2,1.3,.4,1)'
      foglio.current.style.transform = ''
    }
  }
  useEffect(() => {
    vibra.tocco()
    const h = (e: KeyboardEvent) => e.key === 'Escape' && chiudi()
    window.addEventListener('keydown', h)
    const togli = suIndietro(chiudi)
    aperti++
    document.body.classList.add('bloccato')
    return () => {
      window.removeEventListener('keydown', h)
      togli()
      if (--aperti === 0) document.body.classList.remove('bloccato')
    }
  }, [])
  return createPortal(
    <div className={'sheet-fondo' + (esce ? ' esce' : '')} onClick={chiudi}>
      <div ref={foglio} className="sheet vetro" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={titolo}>
        <div className="sheet-presa" onPointerDown={giu} onPointerMove={muovi} onPointerUp={su} onPointerCancel={su}>
        <div className="maniglia" />
        <header className="sheet-testa">
          <button className="tondo" onClick={chiudi} aria-label="Chiudi">
            <Icona n="chiudi" size={18} />
          </button>
          <h2>{titolo}</h2>
          <div className="sheet-azione">{azione}</div>
        </header>
        </div>
        <div className="sheet-corpo">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
let aperti = 0

// Tasto "indietro" di Android (app .apk): chiude l'ultima cosa aperta (foglio, domanda…).
const chiusure: (() => void)[] = []
/** Registra cosa fare con "indietro" finché è aperto; restituisce la funzione per toglierlo. */
export function suIndietro(fn: () => void) {
  chiusure.push(fn)
  return () => {
    const i = chiusure.lastIndexOf(fn)
    if (i >= 0) chiusure.splice(i, 1)
  }
}
window.fanta2hIndietro = () => {
  const fn = chiusure.pop()
  fn?.()
  return !!fn
}

/** Intestazione delle pagine, con il tuo profilo in alto a destra. */
export function Testa({ sopra, titolo }: { sopra: ReactNode; titolo: ReactNode }) {
  const { d, profilo } = useApp()
  return (
    <header className="testa">
      <div>
        <p className="sopratitolo">{sopra}</p>
        <h1>{titolo}</h1>
      </div>
      <button className="avatar profilo-btn" onClick={profilo} aria-label="Profilo e lega">
        <FotoOIniziali g={d.me} />
      </button>
    </header>
  )
}

/** Contenuto di un avatar: la foto profilo se c'è, se no le iniziali. */
export function FotoOIniziali({ g }: { g: Pick<Giocatore, 'nome' | 'foto'> }) {
  const [rotta, setRotta] = useState<string | null>(null)
  if (g.foto && g.foto !== rotta) return <img src={g.foto} alt="" loading="lazy" decoding="async" onError={() => setRotta(g.foto ?? null)} />
  return <>{iniziali(g.nome)}</>
}

export function Avatar({ g, grande = false }: { g: Pick<Giocatore, 'nome' | 'foto'>; grande?: boolean }) {
  return (
    <span className={'avatar' + (grande ? ' grande' : '') + (g.foto ? ' con-foto' : '')}>
      <FotoOIniziali g={g} />
    </span>
  )
}

export function Segmented<T extends string>({ value, onChange, opzioni }: { value: T; onChange: (v: T) => void; opzioni: { v: T; label: string }[] }) {
  const i = Math.max(0, opzioni.findIndex((o) => o.v === value))
  return (
    <div className="segmented" style={{ ['--n' as string]: opzioni.length, ['--i' as string]: i }}>
      <span className="segmented-pillola" />
      {opzioni.map((o) => (
        <button
          key={o.v}
          className={o.v === value ? 'attivo' : ''}
          onClick={() => {
            if (o.v !== value) vibra.tocco()
            onChange(o.v)
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Stepper({ value, onChange, min = -999, max = 999, passo = 1, formato }: { value: number; onChange: (n: number) => void; min?: number; max?: number; passo?: number; formato?: (n: number) => string }) {
  const set = (n: number) => {
    vibra.tocco()
    onChange(Math.min(max, Math.max(min, n)))
  }
  return (
    <div className="stepper">
      <button onClick={() => set(value - passo)} disabled={value - passo < min} aria-label="Meno">
        −
      </button>
      <span>{formato ? formato(value) : value}</span>
      <button onClick={() => set(value + passo)} disabled={value + passo > max} aria-label="Più">
        +
      </button>
    </div>
  )
}

// Safari (iPhone) ha l'interruttore nativo <input switch>, con la sua vibrazione; gli altri browser
// (Android) mostrerebbero una vecchia casella: lì lo disegniamo noi, nello stesso stile.
const switchNativo = typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype

export function Interruttore({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <input
      type="checkbox"
      role="switch"
      className={'interruttore' + (switchNativo ? '' : ' disegnato')}
      checked={on}
      onChange={(e) => {
        if (!switchNativo) vibra.scelta()
        onChange(e.target.checked)
      }}
      {...({ switch: '' } as Record<string, string>)}
    />
  )
}

export function Pallino({ p, size = 36 }: { p: Prof | undefined; size?: number }) {
  return (
    <span className="pallino" style={{ width: size, height: size, background: p?.colore ?? '#8e8e93', fontSize: size * 0.4 }}>
      {(p?.alias ?? '?').slice(0, 2)}
    </span>
  )
}

export function Punti({ n, grande = false }: { n: number; grande?: boolean }) {
  return <span className={'punti ' + (n > 0 ? 'pos' : n < 0 ? 'neg' : 'zero') + (grande ? ' grande' : '')}>{n > 0 ? `+${n}` : n}</span>
}

export function Vuoto({ icona, titolo, testo }: { icona: string; titolo: string; testo?: string }) {
  return (
    <div className="vuoto">
      <Icona n={icona} size={34} />
      <strong>{titolo}</strong>
      {testo && <p>{testo}</p>}
    </div>
  )
}

export function Titolo({ children, destra }: { children: ReactNode; destra?: ReactNode }) {
  return (
    <div className="titolo-sezione">
      <h3>{children}</h3>
      {destra}
    </div>
  )
}
