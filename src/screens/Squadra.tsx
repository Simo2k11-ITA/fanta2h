import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Tilt, vibra } from '../feel'
import type { Formazione } from '../types'
import { dataBreve, formazioneDi, mercatoAperto, settimanaCorrente, settimanaDaSchierare } from '../logic'
import { Icona, Pallino, Testa, Titolo, useApp } from '../ui'

interface Bozza {
  titolari: string[]
  riserva: string | null
  capitano: string | null
}

const uguali = (a: Bozza, b: Formazione | null) =>
  !!b &&
  a.titolari.length === b.titolari.length &&
  a.titolari.every((t, i) => t === b.titolari[i]) &&
  a.riserva === b.riserva &&
  a.capitano === b.capitano

export default function Squadra() {
  const { d, api, esegui, toast } = useApp()
  // nel giorno di mercato si cambia la squadra della settimana in corso, se no si prepara la prossima
  const mercato = mercatoAperto(d.lega)
  const prossima = settimanaDaSchierare(d.lega)
  const salvata = formazioneDi(d, d.me.id, prossima)
  const inCampo = formazioneDi(d, d.me.id, settimanaCorrente())

  const [b, setB] = useState<Bozza>(() => daFormazione(salvata))
  useEffect(() => setB(daFormazione(salvata)), [salvata?.settimana, salvata?.titolari.join(), salvata?.riserva, salvata?.capitano])

  const N = d.lega.titolari
  const prof = d.prof.filter((p) => p.attivo || b.titolari.includes(p.id) || b.riserva === p.id)
  const costo = (id: string | null) => (id ? d.prof.find((p) => p.id === id)?.costo ?? 0 : 0)
  const speso = b.titolari.reduce((s, id) => s + costo(id), 0) + costo(b.riserva)

  const [timbro, setTimbro] = useState(0)
  const [salvo, setSalvo] = useState(false)

  function no(msg: string) {
    vibra.errore()
    toast(msg)
  }
  function tocca(id: string) {
    if (b.titolari.includes(id)) {
      vibra.tocco()
      const t = b.titolari.filter((x) => x !== id)
      return setB({ ...b, titolari: t, capitano: b.capitano === id ? t[0] ?? null : b.capitano })
    }
    if (b.riserva === id) {
      vibra.tocco()
      return setB({ ...b, riserva: null })
    }
    if (speso + costo(id) > d.lega.budget) return no(`Non bastano i crediti (${d.lega.budget - speso} rimasti)`)
    if (b.titolari.length < N) {
      vibra.scelta()
      return setB({ ...b, titolari: [...b.titolari, id], capitano: b.capitano ?? id })
    }
    if (!b.riserva) {
      vibra.scelta()
      return setB({ ...b, riserva: id })
    }
    no('Squadra completa: togli prima qualcuno')
  }

  async function salva() {
    if (!b.capitano) return
    setSalvo(true)
    const ok = await esegui(() =>
      api.salvaFormazione({ settimana: prossima, titolari: b.titolari, riserva: b.riserva, capitano: b.capitano! }),
    )
    setSalvo(false)
    if (ok) {
      // come la stampa del biglietto: un colpetto per ogni prof che si "timbra", poi quello finale
      vibra.cricchetto(N + (b.riserva ? 1 : 0), 120)
      setTimbro((x) => x + 1)
      toast('Formazione salvata ✓')
    }
  }

  const completa = b.titolari.length === N && !!b.capitano
  const cambiata = !uguali(b, salvata)

  return (
    <>
      <Testa sopra={mercato ? 'Mercato aperto oggi' : `Vale da lunedì ${dataBreve(prossima)}`} titolo="Squadra" />
      <p className="tenue piccolo sotto-titolo">
        Tocca i prof per schierarli: al massimo {d.lega.budget} crediti, puoi spenderne anche meno.{' '}
        {mercato ? 'Si blocca stasera alle 23:59.' : 'Si blocca domenica alle 23:59.'}
      </p>
      {mercato ? (
        <p className="vetro scheda piccolo avviso-squadra">
          <b>Oggi puoi cambiare la squadra</b>: quella che salvi vale già per questa settimana (da lunedì {dataBreve(prossima)},
          contando anche gli eventi di oggi) e resta finché non ne fai una nuova.
        </p>
      ) : !inCampo && (
        <p className="vetro scheda piccolo avviso-squadra">
          Questa settimana non hai una squadra in campo: quella che salvi conta da <b>lunedì {dataBreve(prossima)}</b>.
          Gli altri la vedranno in classifica da quel giorno.
        </p>
      )}

      <section className="vetro scheda">
        <div className="crediti">
          <div className="crediti-barra">
            <span style={{ width: `${Math.min(100, (speso / d.lega.budget) * 100)}%` }} />
          </div>
          <small>
            <strong>{speso}</strong>/{d.lega.budget} crediti
          </small>
        </div>

        <div
          key={timbro}
          className={'slot-griglia' + (timbro ? ' timbrata' : '')}
          style={{ gridTemplateColumns: `repeat(${Math.min(N + 1, 4)}, 1fr)` }}
        >
          {Array.from({ length: N }, (_, i) => b.titolari[i]).map((id, i) => {
            const p = d.prof.find((x) => x.id === id)
            return (
              <div key={i} className={'slot' + (p ? ' pieno' : '')} style={{ ['--i' as string]: i }}>
                {p ? (
                  <>
                    <button key={p.id} className="slot-tocca entra" onClick={() => tocca(p.id)} aria-label={`Togli ${p.alias}`}>
                      <Pallino p={p} size={44} />
                      <strong>{p.alias}</strong>
                      <small>{p.costo} cr</small>
                    </button>
                    <button
                      key={b.capitano === p.id ? 'on' : 'off'}
                      className={'stella' + (b.capitano === p.id ? ' on' : '')}
                      onClick={() => {
                        if (b.capitano !== p.id) vibra.scelta()
                        setB({ ...b, capitano: p.id })
                      }}
                      aria-label="Capitano"
                    >
                      <Icona n="stella" size={16} fill={b.capitano === p.id} />
                    </button>
                  </>
                ) : (
                  <span className="slot-vuoto">Titolare</span>
                )}
              </div>
            )
          })}
          <div className={'slot riserva' + (b.riserva ? ' pieno' : '')} style={{ ['--i' as string]: N }}>
            {b.riserva ? (
              <>
                <button key={b.riserva} className="slot-tocca entra" onClick={() => tocca(b.riserva!)}>
                  <Pallino p={d.prof.find((x) => x.id === b.riserva)} size={44} />
                  <strong>{d.prof.find((x) => x.id === b.riserva)?.alias}</strong>
                  <small>riserva</small>
                </button>
              </>
            ) : (
              <span className="slot-vuoto">Riserva</span>
            )}
          </div>
        </div>
        <p className="tenue piccolo">⭐ = capitano, punti doppi · la riserva entra se un titolare fa zero eventi e prende metà punti</p>

      </section>

      {/* barra che sale dal basso quando c'è qualcosa da salvare, come in posto-bus */}
      {createPortal(
        <div className={'dock vetro' + (cambiata ? ' on' : '')} aria-hidden={!cambiata}>
          <div className="dock-info">
            <small>{completa ? 'PRONTA' : 'MANCANO'}</small>
            <b>
              {completa ? (
                <>
                  {speso}
                  <em>/{d.lega.budget} crediti</em>
                </>
              ) : (
                <>
                  {N - b.titolari.length}
                  <em>titolar{N - b.titolari.length === 1 ? 'e' : 'i'}</em>
                </>
              )}
            </b>
          </div>
          <button className="dock-bottone" disabled={!completa || salvo} onClick={salva}>
            <Icona n="check" size={19} /> {salvo ? 'Salvo…' : 'Salva'}
          </button>
        </div>,
        document.body,
      )}

      <Titolo>I prof</Titolo>
      <div className="prof-griglia">
        {prof.map((p) => {
          const tit = b.titolari.includes(p.id)
          const ris = b.riserva === p.id
          const troppo = !tit && !ris && speso + p.costo > d.lega.budget
          return (
            <Tilt key={p.id} className="figurina-tilt" forza={0.9}>
            <button className={'figurina vetro' + (tit ? ' tit' : ris ? ' ris' : '') + (troppo ? ' caro' : '')} onClick={() => tocca(p.id)}>
              {(tit || ris) && <span className="figurina-badge">{tit ? (b.capitano === p.id ? '★' : 'T') : 'R'}</span>}
              <Pallino p={p} size={46} />
              <strong>{p.alias}</strong>
              <small>{p.soprannome || p.materia}</small>
              <span className="figurina-piede">
                <b>{p.costo} crediti</b>
              </span>
            </button>
            </Tilt>
          )
        })}
      </div>
      <div style={{ height: cambiata ? 84 : 0, transition: 'height .3s' }} />
    </>
  )
}

function daFormazione(f: Formazione | null): Bozza {
  return f ? { titolari: [...f.titolari], riserva: f.riserva, capitano: f.capitano } : { titolari: [], riserva: null, capitano: null }
}
