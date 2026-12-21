import { useMemo, useState } from 'react'
import {
  GIORNI, ORE, classificaGenerale, classificaSettimana, dataBreve, eventiContati, inClasse,
  primoNome, quandoVale, sonoPresidente, profDelGiorno, roma, settimanaCorrente,
} from '../logic'
import { Icona, Pallino, Testa, Titolo, Vuoto, useApp } from '../ui'
import EventoCard from './Evento'
import { InvitoRiepilogo } from './Riepilogo'
import Podio, { podioAperto } from './Podio'
import { Conta, Tilt, chiediGiro, giroPronto, serveConsenso, tre, vibra } from '../feel'

const CHIAVE_COMPATTI = 'fanta2h-eventi-compatti'

export default function Oggi() {
  const { d, segnala } = useApp()
  const [quanti, setQuanti] = useState(15)
  const [compatti, setCompatti] = useState(() => localStorage.getItem(CHIAVE_COMPATTI) === '1')
  const cambiaCompatti = () => {
    vibra.tocco()
    localStorage.setItem(CHIAVE_COMPATTI, compatti ? '0' : '1')
    setCompatti(!compatti)
  }
  const [chiedi3d, setChiedi3d] = useState(() => tre.attivo() && serveConsenso() && !giroPronto())
  const r = roma()
  const contati = useMemo(() => eventiContati(d), [d])
  const idContati = useMemo(() => new Set(contati.map((c) => c.evento.id)), [contati])
  const sett = useMemo(() => classificaSettimana(d, settimanaCorrente(), contati), [d, contati])
  const gen = useMemo(() => classificaGenerale(d, contati), [d, contati])
  // a pari punti, stessa posizione: tutti a 0 = tutti primi
  const posto = (l: { id: string; punti: number }[]) => {
    const mio = l.find((p) => p.id === d.me.id)?.punti ?? 0
    return l.filter((p) => p.punti > mio).length
  }
  const pos = posto(sett)
  const posGen = posto(gen)
  const adesso = inClasse(d)
  const oggiProf = r.wd <= 6 ? [...profDelGiorno(d, r.wd)].map((id) => d.prof.find((p) => p.id === id)).filter(Boolean) : []

  const daConfermare = d.eventi.filter((e) => e.stato === 'proposto')
  const altri = d.eventi.filter((e) => !daConfermare.includes(e))

  return (
    <>
      <Testa sopra={`${GIORNI[r.wd]} ${dataBreve(r.data)}`} titolo={`Ciao, ${primoNome(d.me.nome)}`} />

      {podioAperto(d) && <Podio />}

      <Tilt className="vetro scheda eroe" giroscopio>
        <div>
          <p className="sopratitolo">
            Questa settimana
            {chiedi3d && (
              <button
                className="chip-3d"
                onClick={async () => {
                  vibra.scelta()
                  await chiediGiro()
                  setChiedi3d(false)
                }}
              >
                3D
              </button>
            )}
          </p>
          <div className="eroe-numero">
            <Conta n={sett.find((p) => p.id === d.me.id)?.punti ?? 0} />
            <small> pt</small>
          </div>
        </div>
        <div className="eroe-lato">
          <div>
            <strong>{pos + 1}°</strong>
            <small>della settimana</small>
          </div>
          <div>
            <strong>{posGen + 1}°</strong>
            <small>generale · {gen.find((p) => p.id === d.me.id)?.punti ?? 0} pt</small>
          </div>
        </div>
      </Tilt>

      <InvitoRiepilogo />

      {adesso ? (
        <section className="vetro scheda adesso">
          <p className="sopratitolo">
            <span className="punto-live" /> Adesso in classe · {ORE[adesso.ora - 1].label}
          </p>
          {adesso.prof.map((p) => (
            <div className="adesso-riga" key={p.id}>
              <Pallino p={p} size={46} />
              <div className="riga-testo">
                <strong>{p.alias}</strong>
                <small>{p.soprannome || p.materia}</small>
              </div>
              <button
                className="bottone piccolo pieno"
                onClick={() => {
                  vibra.scelta()
                  segnala(p.id)
                }}
              >
                Segnala
              </button>
            </div>
          ))}
        </section>
      ) : (
        oggiProf.length > 0 &&
        r.min < 14 * 60 && (
          <section className="vetro scheda">
            <p className="sopratitolo">Oggi in classe</p>
            <div className="chip-riga">
              {oggiProf.map((p) => (
                <span className="chip" key={p!.id}>
                  <Pallino p={p!} size={22} /> {p!.alias}
                </span>
              ))}
            </div>
          </section>
        )
      )}

      {daConfermare.length > 0 && (
        <>
          <Titolo>Da approvare · {daConfermare.length}</Titolo>
          <p className="tenue piccolo sotto-titolo">
            {sonoPresidente(d)
              ? 'Tocca ✓ per farlo valere o ✕ per rifiutarlo. 👍/👎 è il parere dei compagni.' + (d.lega.approva_da_soli ? ` Con ${d.lega.voti_necessari} conferme e nessun 👎 vale da solo.` : '')
              : `Una segnalazione vale quando ${quandoVale(d)}. Metti 👍 se è vero, 👎 se non lo è.`}
          </p>
          {daConfermare.map((e) => (
            <EventoCard key={e.id} e={e} contato={false} />
          ))}
        </>
      )}

      <Titolo
        destra={
          altri.length > 0 && (
            <button className="titolo-azione" onClick={cambiaCompatti} aria-expanded={!compatti}>
              {compatti ? 'Mostra' : 'Compatta'}
              <Icona n={compatti ? 'giu' : 'su'} size={15} />
            </button>
          )
        }
      >
        Ultimi eventi
      </Titolo>
      {altri.length === 0 ? (
        <Vuoto icona="orologio" titolo="Ancora niente" testo="Quando un prof combina qualcosa, tocca + e segnalalo." />
      ) : compatti ? (
        // compattati: una riga sola, con quanti sono e l'ultimo
        <button className="vetro scheda eventi-compatti" onClick={cambiaCompatti}>
          <span className="pila-pallini">
            {[...new Set(altri.map((e) => e.prof_id))].slice(0, 3).map((id) => (
              <Pallino key={id} p={d.prof.find((p) => p.id === id)} size={30} />
            ))}
          </span>
          <span className="riga-testo">
            <strong>
              {altri.length} event{altri.length === 1 ? 'o' : 'i'}
            </strong>
            <small>
              Ultimo: {d.prof.find((p) => p.id === altri[0].prof_id)?.alias} ·{' '}
              {d.regole.find((x) => x.id === altri[0].regola_id)?.nome}
            </small>
          </span>
          <Icona n="giu" size={18} className="tenue" />
        </button>
      ) : (
        <>
          {altri.slice(0, quanti).map((e) => (
            <EventoCard key={e.id} e={e} contato={idContati.has(e.id)} />
          ))}
          {altri.length > quanti && (
            <button className="bottone largo" onClick={() => setQuanti((q) => q + 30)}>
              Mostra altri
            </button>
          )}
        </>
      )}
      {!adesso && oggiProf.length === 0 && (
        <p className="tenue piccolo testo-centro">
          <Icona n="orologio" size={14} /> Fuori orario: segnala lo stesso col +
        </p>
      )}
    </>
  )
}
