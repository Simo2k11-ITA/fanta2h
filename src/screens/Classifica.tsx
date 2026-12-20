import { useMemo, useState } from 'react'
import {
  addGiorni, classificaGenerale, classificaSettimana, dataBreve, etichettaSettimana, eventiContati, formazioneDi,
  primaSettimana, punteggio, rendimenti, settimanaCorrente, settimanaProssima, type Posto,
} from '../logic'
import { Avatar, Icona, Pallino, Punti, Segmented, Testa, Titolo, Vuoto, useApp } from '../ui'
import { vibra } from '../feel'

const MEDAGLIE = ['🥇', '🥈', '🥉']

export default function Classifica() {
  const { d } = useApp()
  const [vista, setVista] = useState<'settimana' | 'generale'>('settimana')
  const corrente = settimanaCorrente()
  const [sett, setSett] = useState(corrente)
  const [aperto, setAperto] = useState<string | null>(null)
  const contati = useMemo(() => eventiContati(d), [d])
  const inizio = primaSettimana(d) ?? corrente

  const righe: Posto[] = useMemo(
    () => (vista === 'settimana' ? classificaSettimana(d, sett, contati) : classificaGenerale(d, contati)),
    [d, vista, sett, contati],
  )
  const rendSett = useMemo(() => rendimenti(contati, sett), [contati, sett])
  const topProf = [...rendSett.entries()].sort((a, b) => b[1].punti - a[1].punti).slice(0, 10)

  return (
    <>
      <Testa sopra={d.lega.nome} titolo="Classifica" />

      <Segmented
        value={vista}
        onChange={setVista}
        opzioni={[
          { v: 'settimana', label: 'Settimana' },
          { v: 'generale', label: 'Generale' },
        ]}
      />

      {vista === 'settimana' && (
        <div className="naviga-sett">
          <button className="tondo" disabled={sett <= inizio} onClick={() => {
            vibra.tocco()
            setSett(addGiorni(sett, -7))
          }} aria-label="Settimana prima">
            <Icona n="indietro" size={18} />
          </button>
          <span>{sett === corrente ? 'Questa settimana' : etichettaSettimana(sett)}</span>
          <button className="tondo" disabled={sett >= corrente} onClick={() => {
            vibra.tocco()
            setSett(addGiorni(sett, 7))
          }} aria-label="Settimana dopo">
            <Icona n="avanti" size={18} />
          </button>
        </div>
      )}

      <div className="vetro lista">
        {righe.map((r, i) => {
          const io = r.id === d.me.id
          const su = vista === 'generale' && r.prima ? r.prima - (i + 1) : 0
          const fSett = vista === 'settimana' ? sett : corrente
          return (
            <div key={r.id}>
              <button className={'riga classifica-riga' + (io ? ' io' : '')} onClick={() => {
                vibra.tocco()
                setAperto(aperto === r.id ? null : r.id)
              }}>
                <span className={'posizione' + (i < 3 && r.punti > 0 ? ' medaglia' : '')}>{i < 3 && r.punti > 0 ? MEDAGLIE[i] : i + 1}</span>
                <Avatar g={d.giocatori.find((g) => g.id === r.id) ?? r} />
                <span className="riga-testo">
                  <strong>{io ? `${r.nome} (tu)` : r.nome}</strong>
                  {su !== 0 && (
                    <small className={su > 0 ? 'verde' : 'rosso'}>
                      <Icona n={su > 0 ? 'su' : 'giu'} size={12} /> {Math.abs(su)}
                    </small>
                  )}
                </span>
                <strong className="classifica-punti">{r.punti}</strong>
              </button>
              {aperto === r.id && <Dettaglio giocatore={r.id} settimana={fSett} contati={contati} />}
            </div>
          )
        })}
      </div>

      {vista === 'settimana' && (
        <>
          <Titolo>Prof più forti · {sett === corrente ? 'questa settimana' : etichettaSettimana(sett)}</Titolo>
          {topProf.length === 0 ? (
            <Vuoto icona="classifica" titolo="Nessun punto ancora" />
          ) : (
            <div className="vetro lista">
              {topProf.map(([id, x]) => {
                const p = d.prof.find((q) => q.id === id)
                return (
                  <div className="riga" key={id}>
                    <Pallino p={p} size={32} />
                    <span className="riga-testo">
                      <strong>{p?.alias}</strong>
                      <small>{x.n} event{x.n === 1 ? 'o' : 'i'}</small>
                    </span>
                    <Punti n={x.punti} />
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </>
  )
}

function Dettaglio({ giocatore, settimana, contati }: { giocatore: string; settimana: string; contati: ReturnType<typeof eventiContati> }) {
  const { d } = useApp()
  const f = formazioneDi(d, giocatore, settimana)
  if (!f) {
    // la squadra salvata in settimana conta (e per gli altri si vede) solo dal lunedì dopo
    const prossima = settimanaProssima()
    const mia = giocatore === d.me.id ? formazioneDi(d, giocatore, prossima) : null
    if (mia)
      return (
        <div className="dettaglio">
          <p className="tenue piccolo">La tua squadra conta da lunedì {dataBreve(prossima)}:</p>
          {mia.titolari.concat(mia.riserva ?? []).map((id) => {
            const p = d.prof.find((x) => x.id === id)
            return (
              <span key={id} className="chip">
                <Pallino p={p} size={20} /> {p?.alias}
                {mia.capitano === id && ' ★'}
                {mia.riserva === id && ' (R)'}
              </span>
            )
          })}
        </div>
      )
    const pronta = settimana >= settimanaCorrente() && d.pronte.includes(giocatore)
    return (
      <p className="dettaglio tenue">
        {pronta
          ? `Ha già fatto la squadra: conta e si vede da lunedì ${dataBreve(prossima)}`
          : 'Nessuna squadra in questa settimana'}
      </p>
    )
  }
  const { righe } = punteggio(f, rendimenti(contati, settimana))
  return (
    <div className="dettaglio">
      {righe.map((r) => {
        const p = d.prof.find((x) => x.id === r.prof_id)
        return (
          <span key={r.prof_id} className={'chip' + (r.gioca ? '' : ' spento')}>
            <Pallino p={p} size={20} /> {p?.alias}
            {r.capitano && ' ★'}
            {r.ruolo === 'riserva' && ' (R)'} <b>{r.punti}</b>
          </span>
        )
      })}
    </div>
  )
}
