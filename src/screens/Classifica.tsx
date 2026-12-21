import { useMemo, useRef, useState } from 'react'
import {
  addGiorni, classificaGenerale, classificaSettimana, dataBreve, etichettaSettimana, eventiContati, formazioneDi,
  primaSettimana, primoNome, punteggio, rendimenti, settimanaCorrente, settimanaProssima, type Posto,
} from '../logic'
import { Avatar, Icona, Pallino, Punti, Segmented, Testa, Titolo, Vuoto, useApp } from '../ui'
import { vibra } from '../feel'
import Podio, { podioAperto } from './Podio'

const MEDAGLIE = ['🥇', '🥈', '🥉']

export default function Classifica() {
  const { d } = useApp()
  const [vista, setVista] = useState<'settimana' | 'generale'>('settimana')
  const corrente = settimanaCorrente()
  const [sett, setSett] = useState(corrente)
  const [aperto, setAperto] = useState<string | null>(null)
  // chi si sta richiudendo: resta un attimo, il tempo dell'animazione
  const [chiude, setChiude] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const tocca = (id: string) => {
    clearTimeout(timer.current)
    if (aperto === id) {
      setChiude(id)
      setAperto(null)
      timer.current = setTimeout(() => setChiude(null), 260)
    } else {
      setChiude(null)
      setAperto(id)
    }
  }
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

      {vista === 'settimana' && sett === corrente && podioAperto(d) && <Podio />}

      <div className="vetro lista">
        {righe.map((r, i) => {
          const io = r.id === d.me.id
          const su = vista === 'generale' && r.prima ? r.prima - (i + 1) : 0
          const fSett = vista === 'settimana' ? sett : corrente
          return (
            <div key={r.id} className={'classifica-voce' + (aperto === r.id ? ' aperta' : chiude === r.id ? ' aperta chiude' : '')}>
              <button className={'riga classifica-riga' + (io ? ' io' : '')} aria-expanded={aperto === r.id} onClick={() => {
                vibra.tocco()
                tocca(r.id)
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
              {(aperto === r.id || chiude === r.id) && (
                // si allarga dal nome verso il basso; dentro, i prof compaiono uno alla volta
                <div className="espandi">
                  <div>
                    <Dettaglio giocatore={r.id} settimana={fSett} contati={contati} />
                  </div>
                </div>
              )}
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

interface VoceSquadra {
  id: string
  ruolo: string
  punti?: number
  fuori?: boolean
}

/** La squadra di un giocatore, aperta sotto il suo nome in classifica: un prof per riga. */
function Dettaglio({ giocatore, settimana, contati }: { giocatore: string; settimana: string; contati: ReturnType<typeof eventiContati> }) {
  const { d } = useApp()
  const g = d.giocatori.find((x) => x.id === giocatore)
  const di = giocatore === d.me.id ? 'La tua squadra' : `La squadra di ${g ? primoNome(g.nome) : '—'}`
  const f = formazioneDi(d, giocatore, settimana)
  if (!f) {
    // la squadra salvata in settimana conta (e per gli altri si vede) solo dal lunedì dopo
    const prossima = settimanaProssima()
    const mia = giocatore === d.me.id ? formazioneDi(d, giocatore, prossima) : null
    if (mia)
      return (
        <ListaSquadra
          titolo={`${di} · conta da lunedì ${dataBreve(prossima)}`}
          voci={mia.titolari
            .map((id): VoceSquadra => ({ id, ruolo: id === mia.capitano ? 'Capitano ★' : 'Titolare' }))
            .concat(mia.riserva ? [{ id: mia.riserva, ruolo: 'Riserva' }] : [])}
        />
      )
    const pronta = settimana >= settimanaCorrente() && d.pronte.includes(giocatore)
    return (
      <div className="dettaglio">
        <p className="dettaglio-vuoto">
          {pronta
            ? `Ha già fatto la squadra: conta e si vede da lunedì ${dataBreve(prossima)}`
            : 'Nessuna squadra in questa settimana'}
        </p>
      </div>
    )
  }
  const { righe } = punteggio(f, rendimenti(contati, settimana))
  return (
    <ListaSquadra
      titolo={di}
      voci={righe.map((r) => ({
        id: r.prof_id,
        punti: r.punti,
        fuori: !r.gioca,
        ruolo:
          r.ruolo === 'riserva'
            ? r.gioca
              ? 'Riserva · entrata, metà punti'
              : 'Riserva · non entrata'
            : !r.gioca
              ? 'Titolare · a secco, entra la riserva'
              : r.capitano
                ? 'Capitano ★ · punti doppi'
                : 'Titolare',
      }))}
    />
  )
}

function ListaSquadra({ titolo, voci }: { titolo: string; voci: VoceSquadra[] }) {
  const { d } = useApp()
  return (
    <div className="dettaglio">
      <p className="dettaglio-titolo">{titolo}</p>
      <ul className="dettaglio-lista">
        {voci.map((v, k) => {
          const p = d.prof.find((x) => x.id === v.id)
          return (
            <li key={v.id} className={v.fuori ? 'spento' : ''} style={{ ['--k' as string]: k }}>
              <Pallino p={p} size={32} />
              <span className="riga-testo">
                <strong>{p?.alias ?? '—'}</strong>
                <small>{v.ruolo}</small>
              </span>
              {v.punti !== undefined && <Punti n={v.punti} />}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
