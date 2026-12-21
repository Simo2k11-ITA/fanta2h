import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Api, Dati } from './types'
import { creaApi } from './api'
import { vibra } from './feel'
import { dispositivo } from './piattaforma'
import { AppCtx, Icona, Sheet, suIndietro, type Ctx, type Tab } from './ui'
import Login from './screens/Login'
import Oggi from './screens/Oggi'
import Squadra from './screens/Squadra'
import Classifica from './screens/Classifica'
import Lega from './screens/Lega'
import Segnala from './screens/Segnala'

export default function App() {
  const api = useMemo(creaApi, [])
  const [fase, setFase] = useState<'avvio' | 'login' | 'app'>('avvio')

  useEffect(() => {
    if (!api) return
    api.sessione().then((ok) => setFase(ok ? 'app' : 'login'))
  }, [api])

  if (!api) return <NonConfigurata />
  if (fase === 'avvio') return <Caricamento />
  if (fase === 'login') return <Login api={api} onEntrato={() => setFase('app')} />
  return <Principale api={api} onEsci={() => setFase('login')} />
}

function Caricamento() {
  return (
    <div className="centro">
      <div className="rotella" />
    </div>
  )
}

function NonConfigurata() {
  return (
    <div className="centro pad">
      <div className="vetro scheda testo-centro">
        <h2>Quasi pronta</h2>
        <p className="tenue">Manca il collegamento al database. Se sei l’admin, segui la guida nel README.</p>
      </div>
    </div>
  )
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'oggi', label: 'Oggi' },
  { id: 'squadra', label: 'Squadra' },
  { id: 'classifica', label: 'Classifica' },
]

interface Domanda {
  titolo: string
  testo: string
  bottone: string
  distruttivo: boolean
  risolvi: (ok: boolean) => void
}

function Principale({ api, onEsci }: { api: Api; onEsci: () => void }) {
  const [d, setD] = useState<Dati | null>(null)
  const [errore, setErrore] = useState('')
  const [tab, setTab] = useState<Tab>(() => {
    const t = sessionStorage.getItem('fanta2h-tab') as Tab
    return TABS.some((x) => x.id === t) ? t : 'oggi'
  })
  const [profilo, setProfilo] = useState(false)
  const [segnala, setSegnala] = useState<{ prof?: string } | null>(null)
  const [msg, setMsg] = useState<{ t: string; k: number } | null>(null)
  const [domanda, setDomanda] = useState<Domanda | null>(null)
  const [, setTick] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const ricarica = useCallback(async () => {
    try {
      setD(await api.carica())
      setErrore('')
    } catch (e) {
      const m = (e as Error).message
      if (m === 'Sessione scaduta') {
        await api.esci()
        onEsci()
      } else setErrore(m)
    }
  }, [api, onEsci])

  useEffect(() => {
    ricarica()
    const stop = api.ascolta(ricarica)
    const vis = () => document.visibilityState === 'visible' && ricarica()
    document.addEventListener('visibilitychange', vis)
    const t = setInterval(() => setTick((x) => x + 1), 60_000) // l'ora corrente cambia
    return () => {
      stop()
      document.removeEventListener('visibilitychange', vis)
      clearInterval(t)
    }
  }, [api, ricarica])

  useEffect(() => {
    sessionStorage.setItem('fanta2h-tab', tab)
    window.scrollTo({ top: 0 })
  }, [tab])

  const toast = useCallback((t: string) => {
    clearTimeout(timer.current)
    setMsg({ t, k: Date.now() })
    timer.current = setTimeout(() => setMsg(null), 2600)
  }, [])

  const esegui = useCallback(
    async (fn: () => Promise<unknown>, ok?: string) => {
      try {
        await fn()
        if (ok) {
          vibra.successo()
          toast(ok)
        }
        await ricarica()
        return true
      } catch (e) {
        vibra.errore()
        toast((e as Error).message || 'Qualcosa è andato storto')
        return false
      }
    },
    [ricarica, toast],
  )

  // con l'app Android, "indietro" sulla domanda aperta vale "Annulla"
  useEffect(() => {
    if (!domanda) return
    return suIndietro(() => {
      domanda.risolvi(false)
      setDomanda(null)
    })
  }, [domanda])

  // si ricorda da dove entri (app Android, app iPhone, browser): solo quando cambia
  const segnato = useRef(false)
  useEffect(() => {
    if (!d || segnato.current) return
    segnato.current = true
    if (d.me.dispositivo !== dispositivo) api.segnaDispositivo(dispositivo).catch(() => {})
  }, [d, api])

  const chiedi = useCallback(
    (titolo: string, testo: string, bottone: string, distruttivo = false) =>
      new Promise<boolean>((risolvi) => setDomanda({ titolo, testo, bottone, distruttivo, risolvi })),
    [],
  )

  if (!d)
    return (
      <div className="centro pad">
        {errore ? (
          <div className="vetro scheda testo-centro">
            <h2>Non riesco a caricare</h2>
            <p className="tenue">{errore}</p>
            <button className="bottone" onClick={ricarica}>
              Riprova
            </button>
          </div>
        ) : (
          <div className="rotella" />
        )}
      </div>
    )

  const ctx: Ctx = {
    d,
    api,
    ricarica,
    esegui,
    toast,
    chiedi,
    segnala: (prof) => setSegnala({ prof }),
    vai: setTab,
    profilo: () => setProfilo(true),
  }

  return (
    <AppCtx.Provider value={ctx}>
      {api.modo === 'demo' && <div className="demo-badge">DEMO · dati inventati</div>}
      <main className="pagina" key={tab}>
        {tab === 'oggi' && <Oggi />}
        {tab === 'squadra' && <Squadra />}
        {tab === 'classifica' && <Classifica />}
      </main>

      <nav className="tabbar">
        <BarraSchede tab={tab} onScegli={setTab} />
        <button
          className="fab"
          onClick={() => {
            vibra.scelta()
            setSegnala({})
          }}
          aria-label="Segnala un evento"
        >
          <Icona n="piu" size={30} />
        </button>
      </nav>

      {profilo && (
        <Sheet titolo="Profilo" onClose={() => setProfilo(false)}>
          <Lega
            onEsci={async () => {
              await api.esci()
              onEsci()
            }}
          />
        </Sheet>
      )}

      {segnala && <Segnala profIniziale={segnala.prof} onClose={() => setSegnala(null)} />}

      {msg && (
        <div className="toast vetro" key={msg.k}>
          {msg.t}
        </div>
      )}

      {domanda && (
        <div className="alert-fondo">
          <div className="alert vetro" role="alertdialog">
            <strong>{domanda.titolo}</strong>
            <p>{domanda.testo}</p>
            <div className="alert-bottoni">
              <button
                onClick={() => {
                  domanda.risolvi(false)
                  setDomanda(null)
                }}
              >
                Annulla
              </button>
              <button
                className={domanda.distruttivo ? 'rosso' : 'forte'}
                onClick={() => {
                  vibra.scelta()
                  domanda.risolvi(true)
                  setDomanda(null)
                }}
              >
                {domanda.bottone}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppCtx.Provider>
  )
}

// Barra delle schede come il "liquid glass" di iOS: si tocca una scheda, oppure si trascina
// la lente di vetro col dito fino alla scheda che vuoi (a ogni scheda attraversata un colpetto).
const BORDO = 4 // spazio tra la lente e il bordo della barra: uguale sopra, sotto e ai lati

function BarraSchede({ tab, onScegli }: { tab: Tab; onScegli: (t: Tab) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const gesto = useRef<{ x0: number; id: number; via: boolean; sotto: number } | null>(null)
  const appenaTrascinato = useRef(false)
  const [pos, setPos] = useState<number | null>(null) // dove sta la lente mentre la trascini (anche a metà)
  const i = Math.max(0, TABS.findIndex((t) => t.id === tab))
  const sotto = pos === null ? i : Math.round(pos)

  const posizione = (x: number) => {
    const r = ref.current!.getBoundingClientRect()
    const w = (r.width - 2 * BORDO) / TABS.length
    return Math.min(TABS.length - 1, Math.max(0, (x - r.left - BORDO - w / 2) / w))
  }
  const fine = (sceglie: boolean) => {
    const g = gesto.current
    gesto.current = null
    if (!g?.via) return
    appenaTrascinato.current = true // il "click" che segue il trascinamento non conta
    setTimeout(() => (appenaTrascinato.current = false), 120)
    setPos(null)
    if (sceglie && TABS[g.sotto].id !== tab) onScegli(TABS[g.sotto].id)
  }

  return (
    <div
      ref={ref}
      className={'tabbar-vetro vetro' + (pos !== null ? ' trascina' : '')}
      style={{ ['--n' as string]: TABS.length, ['--i' as string]: pos ?? i }}
      onPointerDown={(e) => {
        gesto.current = { x0: e.clientX, id: e.pointerId, via: false, sotto: i }
      }}
      onPointerMove={(e) => {
        const g = gesto.current
        if (!g || g.id !== e.pointerId) return
        if (!g.via) {
          if (Math.abs(e.clientX - g.x0) < 8) return
          g.via = true
          try {
            ref.current!.setPointerCapture(e.pointerId)
          } catch {
            /* niente */
          }
          vibra.tocco()
        }
        const p = posizione(e.clientX)
        if (Math.round(p) !== g.sotto) {
          g.sotto = Math.round(p)
          vibra.tocco()
        }
        setPos(p)
      }}
      onPointerUp={() => fine(true)}
      onPointerCancel={() => fine(false)}
    >
      <span className="tab-lente" />
      {TABS.map((t, k) => (
        <button
          key={t.id}
          className={'tab' + (k === sotto ? ' attivo' : '')}
          onClick={() => {
            if (appenaTrascinato.current) return
            if (tab !== t.id) vibra.tocco()
            onScegli(t.id)
          }}
        >
          <Icona n={t.id} size={24} fill={k === sotto} />
          <span>{t.label}</span>
        </button>
      ))}
    </div>
  )
}
