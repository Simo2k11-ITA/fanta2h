import { useMemo, useRef, useState, type TouchEvent } from 'react'
import { GIORNI, ORE, conferme, eventoDelGiorno, giornoRiepilogo, oggi, profRiepilogo, regolePerProf, roma, sonoPresidente } from '../logic'
import { Icona, Pallino, Punti, Sheet, useApp } from '../ui'
import { vibra } from '../feel'

const QUANTE = 8

/** In "Oggi", a lezioni finite: l'invito a fare il riepilogo. Sparisce quando l'hai fatto. */
export function InvitoRiepilogo() {
  const { d } = useApp()
  const chiave = `fanta2h-riepilogo-${d.me.id}`
  const [fatto, setFatto] = useState(() => localStorage.getItem(chiave) ?? '')
  // il giorno resta quello dell'apertura, anche se intanto scatta la mezzanotte
  const [aperto, setAperto] = useState<string | null>(null)
  // senza questa colonna il database non è aggiornato: il riepilogo non funzionerebbe
  const giorno = d.lega.approva_da_soli === undefined ? null : giornoRiepilogo(d)
  const prof = useMemo(() => (giorno ? profRiepilogo(d, giorno) : []), [d, giorno])

  return (
    <>
      {giorno && giorno > fatto && prof.length > 0 && (
        <section className="vetro scheda invito-riepilogo">
          <span className="riga-testo">
            <strong>{titolo(giorno)}</strong>
            <small>
              {prof.length} prof: tocca quello che è successo, bastano pochi secondi
            </small>
          </span>
          <button
            className="bottone piccolo pieno"
            onClick={() => {
              vibra.scelta()
              setAperto(giorno)
            }}
          >
            Inizia
          </button>
        </section>
      )}
      {aperto && (
        <Riepilogo
          giorno={aperto}
          onFatto={() => {
            localStorage.setItem(chiave, aperto)
            setFatto(aperto)
          }}
          onClose={() => setAperto(null)}
        />
      )}
    </>
  )
}

function titolo(giorno: string) {
  if (giorno === oggi()) return 'Com’è andata oggi?'
  return `Com’è andata ${GIORNI[roma(new Date(giorno + 'T12:00:00Z')).wd].toLowerCase()}?`
}

function Riepilogo({ giorno, onFatto, onClose }: { giorno: string; onFatto: () => void; onClose: () => void }) {
  const { d, api, esegui, toast } = useApp()
  const presidente = sonoPresidente(d)
  // l'elenco non cambia mentre rispondi, anche se intanto arrivano le risposte degli altri
  const [passi] = useState(() =>
    profRiepilogo(d, giorno).map((x) => {
      const regole = regolePerProf(d, x.prof.id)
      const detta = (id: string) => ['proposto', 'valido'].includes(eventoDelGiorno(d, giorno, x.prof.id, id)?.stato ?? '')
      const dette = regole.filter((r) => detta(r.id))
      return { ...x, regole: [...dette, ...regole.filter((r) => !dette.includes(r))], minime: Math.max(QUANTE, dette.length) }
    }),
  )
  const [i, setI] = useState(0)
  const [scelte, setScelte] = useState<Set<string>>(new Set())
  const [tutte, setTutte] = useState(false)
  const [invio, setInvio] = useState(false)
  const corpo = useRef<HTMLDivElement>(null)
  const tocco = useRef<{ x: number; y: number } | null>(null)

  const { prof, ore, regole, minime } = passi[i]
  const ultimo = i === passi.length - 1

  const vai = (n: number) => {
    if (n < 0 || n >= passi.length) return
    vibra.tocco()
    setI(n)
    setTutte(false)
    corpo.current?.closest('.sheet-corpo')?.scrollTo({ top: 0 })
  }

  const cambia = (k: string) => {
    vibra.tocco()
    const s = new Set(scelte)
    if (!s.delete(k)) s.add(k)
    setScelte(s)
  }

  async function invia() {
    const voci = [...scelte].map((k) => {
      const [p, regola] = k.split('|')
      return { prof: p, regola }
    })
    if (!voci.length) {
      toast('Riepilogo fatto ✓')
      onFatto()
      return onClose()
    }
    setInvio(true)
    const ok = await esegui(() => api.riepilogo(giorno, voci), 'Riepilogo inviato ✓')
    setInvio(false)
    if (ok) {
      onFatto()
      onClose()
    }
  }

  // si passa da un prof all'altro anche scorrendo col dito
  const fine = (e: TouchEvent) => {
    const t = tocco.current
    tocco.current = null
    if (!t) return
    const dx = e.changedTouches[0].clientX - t.x
    const dy = e.changedTouches[0].clientY - t.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) vai(i + (dx < 0 ? 1 : -1))
  }

  return (
    <Sheet titolo={titolo(giorno)} onClose={onClose}>
      <div className="riepilogo-passi" role="img" aria-label={`Prof ${i + 1} di ${passi.length}`}>
        {passi.map((x, n) => (
          <span key={x.prof.id} className={n <= i ? 'fatto' : ''} />
        ))}
      </div>

      <div
        key={prof.id}
        ref={corpo}
        className="riepilogo-prof"
        onTouchStart={(e) => (tocco.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={fine}
      >
        <div className="riepilogo-chi">
          <Pallino p={prof} size={52} />
          <span className="riga-testo">
            <strong>{prof.alias}</strong>
            <small>{[prof.materia, ore.map((o) => ORE[o - 1].label).join(' e ')].filter(Boolean).join(' · ')}</small>
          </span>
        </div>

        <div className="vetro lista">
          {(tutte ? regole : regole.slice(0, minime)).map((r) => {
            const k = `${prof.id}|${r.id}`
            const e = eventoDelGiorno(d, giorno, prof.id, r.id)
            const mia = !!e && e.stato === 'proposto' && !presidente &&
              (e.autore === d.me.id || d.voti.some((v) => v.evento_id === e.id && v.giocatore_id === d.me.id && v.valore === 1))
            const chiusa = e?.stato === 'valido' || mia || (e?.stato === 'rifiutato' && !presidente)
            const n = e ? conferme(e, d.voti) : 0
            return (
              <button
                key={r.id}
                className="riga"
                role="checkbox"
                aria-checked={chiusa ? e?.stato !== 'rifiutato' : scelte.has(k)}
                disabled={chiusa}
                onClick={() => cambia(k)}
              >
                <span className="spunta">
                  <Icona n="check" size={15} />
                </span>
                <span className="riga-testo">
                  <strong>{r.nome}</strong>
                  {e?.stato === 'valido' ? (
                    <small>Vale già ✓</small>
                  ) : e?.stato === 'rifiutato' ? (
                    <small>Già rifiutato</small>
                  ) : mia ? (
                    <small>L’hai già detto tu</small>
                  ) : e ? (
                    <small>{n === 1 ? 'L’ha detto un compagno' : `L’hanno detto in ${n}`}</small>
                  ) : (
                    r.descrizione && <small className="a-capo">{r.descrizione}</small>
                  )}
                </span>
                <Punti n={r.punti} />
              </button>
            )
          })}
          {!tutte && regole.length > minime && (
            <button
              className="riga"
              onClick={() => {
                vibra.tocco()
                setTutte(true)
              }}
            >
              <span className="riga-testo">
                <strong>Altro…</strong>
                <small>Mostra tutte le {regole.length} regole</small>
              </span>
              <Icona n="giu" size={18} className="tenue" />
            </button>
          )}
        </div>
      </div>

      <div className="riepilogo-piede">
        {i > 0 && (
          <button className="bottone" disabled={invio} onClick={() => vai(i - 1)}>
            Indietro
          </button>
        )}
        <button className="bottone pieno" disabled={invio} onClick={() => (ultimo ? invia() : vai(i + 1))}>
          {ultimo
            ? invio ? 'Invio…' : scelte.size ? `Invia (${scelte.size})` : 'Niente da segnalare'
            : regole.some((r) => scelte.has(`${prof.id}|${r.id}`)) ? 'Avanti' : 'Niente, avanti'}
        </button>
      </div>
    </Sheet>
  )
}
