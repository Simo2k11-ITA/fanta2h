import { useEffect, useState } from 'react'
import type { Formazione } from '../types'
import { dataBreve, formazioneDi, settimanaProssima } from '../logic'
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
  const prossima = settimanaProssima()
  const salvata = formazioneDi(d, d.me.id, prossima)

  const [b, setB] = useState<Bozza>(() => daFormazione(salvata))
  useEffect(() => setB(daFormazione(salvata)), [salvata?.settimana, salvata?.titolari.join(), salvata?.riserva, salvata?.capitano])

  const N = d.lega.titolari
  const prof = d.prof.filter((p) => p.attivo || b.titolari.includes(p.id) || b.riserva === p.id)
  const costo = (id: string | null) => (id ? d.prof.find((p) => p.id === id)?.costo ?? 0 : 0)
  const speso = b.titolari.reduce((s, id) => s + costo(id), 0) + costo(b.riserva)

  function tocca(id: string) {
    if (b.titolari.includes(id)) {
      const t = b.titolari.filter((x) => x !== id)
      return setB({ ...b, titolari: t, capitano: b.capitano === id ? t[0] ?? null : b.capitano })
    }
    if (b.riserva === id) return setB({ ...b, riserva: null })
    if (speso + costo(id) > d.lega.budget) return toast(`Non bastano i crediti (${d.lega.budget - speso} rimasti)`)
    if (b.titolari.length < N) return setB({ ...b, titolari: [...b.titolari, id], capitano: b.capitano ?? id })
    if (!b.riserva) return setB({ ...b, riserva: id })
    toast('Squadra completa: togli prima qualcuno')
  }

  const completa = b.titolari.length === N && !!b.capitano
  const cambiata = !uguali(b, salvata)

  return (
    <>
      <Testa sopra={`Vale da lunedì ${dataBreve(prossima)}`} titolo="Squadra" />
      <p className="tenue piccolo sotto-titolo">Tocca i prof per schierarli. Si blocca domenica alle 23:59.</p>

      <section className="vetro scheda">
        <div className="crediti">
          <div className="crediti-barra">
            <span style={{ width: `${Math.min(100, (speso / d.lega.budget) * 100)}%` }} />
          </div>
          <small>
            <strong>{speso}</strong>/{d.lega.budget} crediti
          </small>
        </div>

        <div className="slot-griglia" style={{ gridTemplateColumns: `repeat(${Math.min(N + 1, 4)}, 1fr)` }}>
          {Array.from({ length: N }, (_, i) => b.titolari[i]).map((id, i) => {
            const p = d.prof.find((x) => x.id === id)
            return (
              <div key={i} className={'slot' + (p ? ' pieno' : '')}>
                {p ? (
                  <>
                    <button className="slot-tocca" onClick={() => tocca(p.id)} aria-label={`Togli ${p.alias}`}>
                      <Pallino p={p} size={44} />
                      <strong>{p.alias}</strong>
                      <small>{p.costo} cr</small>
                    </button>
                    <button
                      className={'stella' + (b.capitano === p.id ? ' on' : '')}
                      onClick={() => setB({ ...b, capitano: p.id })}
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
          <div className={'slot riserva' + (b.riserva ? ' pieno' : '')}>
            {b.riserva ? (
              <>
                <button className="slot-tocca" onClick={() => tocca(b.riserva!)}>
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
        <p className="tenue piccolo">⭐ = capitano, punti doppi · la riserva entra se un titolare fa zero eventi</p>

        <button
          className="bottone pieno largo"
          disabled={!completa || !cambiata}
          onClick={() =>
            esegui(
              () => api.salvaFormazione({ settimana: prossima, titolari: b.titolari, riserva: b.riserva, capitano: b.capitano! }),
              'Formazione salvata ✓',
            )
          }
        >
          {!completa ? `Scegli ${N - b.titolari.length} titolar${N - b.titolari.length === 1 ? 'e' : 'i'}` : cambiata ? 'Salva formazione' : 'Salvata ✓'}
        </button>
      </section>

      <Titolo>I prof</Titolo>
      <div className="prof-griglia">
        {prof.map((p) => {
          const tit = b.titolari.includes(p.id)
          const ris = b.riserva === p.id
          const troppo = !tit && !ris && speso + p.costo > d.lega.budget
          return (
            <button key={p.id} className={'figurina vetro' + (tit ? ' tit' : ris ? ' ris' : '') + (troppo ? ' caro' : '')} onClick={() => tocca(p.id)}>
              {(tit || ris) && <span className="figurina-badge">{tit ? (b.capitano === p.id ? '★' : 'T') : 'R'}</span>}
              <Pallino p={p} size={46} />
              <strong>{p.alias}</strong>
              <small>{p.soprannome || p.materia}</small>
              <span className="figurina-piede">
                <b>{p.costo} crediti</b>
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

function daFormazione(f: Formazione | null): Bozza {
  return f ? { titolari: [...f.titolari], riserva: f.riserva, capitano: f.capitano } : { titolari: [], riserva: null, capitano: null }
}
