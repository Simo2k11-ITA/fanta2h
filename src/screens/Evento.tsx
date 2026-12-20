import type { Evento } from '../types'
import { chiApprova, eValido, quandoFa, sonoPresidente, voti, primoNome } from '../logic'
import { Icona, Pallino, Punti, useApp } from '../ui'
import { vibra } from '../feel'

export default function EventoCard({ e, contato }: { e: Evento; contato: boolean }) {
  const { d, api, esegui, chiedi } = useApp()
  const prof = d.prof.find((p) => p.id === e.prof_id)
  const regola = d.regole.find((r) => r.id === e.regola_id)
  const autore = d.giocatori.find((g) => g.id === e.autore)
  const { up, down } = voti(e, d.voti)
  const mio = d.voti.find((v) => v.evento_id === e.id && v.giocatore_id === d.me.id)?.valore ?? 0
  const valido = eValido(e)
  const presidente = sonoPresidente(d)
  const sonoAutore = e.autore === d.me.id
  const punti = regola?.punti ?? 0

  const stato =
    e.stato === 'rifiutato' ? 'rifiutato' : valido ? (contato ? 'valido' : 'doppione') : 'proposto'

  return (
    <article className={'evento vetro stato-' + stato}>
      <div className="evento-riga">
        <Pallino p={prof} size={40} />
        <div className="evento-testo">
          <strong>{regola?.nome ?? 'Regola eliminata'}</strong>
          <small>
            {prof?.alias ?? '—'} · {autore ? (sonoAutore ? 'tu' : primoNome(autore.nome)) : '—'} · {quandoFa(e.quando)}
          </small>
          {e.nota && <p className="nota">“{e.nota}”</p>}
        </div>
        <Punti n={punti} />
      </div>

      <div className="evento-piede">
        {stato === 'proposto' && presidente && (
          // il presidente decide da solo: dei compagni vede solo il parere
          <span className="etichetta">
            {up || down ? `Parere: ${up} 👍 · ${down} 👎` : 'Da approvare'}
          </span>
        )}
        {stato === 'proposto' && !presidente && (
          <>
            <button
              className={'voto' + (mio === 1 ? ' scelto su' : '')}
              disabled={sonoAutore}
              onClick={() => {
                if (mio === 1) vibra.tocco()
                else vibra.scelta()
                esegui(() => api.vota(e.id, mio === 1 ? 0 : 1))
              }}
              aria-label={`D’accordo (parere per ${chiApprova(d)})`}
            >
              <Icona n="pollice" size={17} fill={mio === 1} /> <span key={up} className="salta">{up}</span>
            </button>
            <button
              className={'voto giu' + (mio === -1 ? ' scelto' : '')}
              disabled={sonoAutore}
              onClick={() => {
                vibra.scelta()
                esegui(() => api.vota(e.id, mio === -1 ? 0 : -1))
              }}
              aria-label="Non è vero"
            >
              <Icona n="pollice" size={17} fill={mio === -1} /> <span key={down} className="salta">{down}</span>
            </button>
          </>
        )}
        {stato === 'valido' && <span className="etichetta verde timbro">✓ Vale</span>}
        {stato === 'doppione' && <span className="etichetta">Già contato in questo periodo</span>}
        {stato === 'rifiutato' && <span className="etichetta rossa">Rifiutato</span>}

        <span className="spazio" />

        {presidente && e.stato !== 'valido' && (
          <button className="mini verde" onClick={() => esegui(() => api.decidi(e.id, 'valido'), 'Evento approvato')} aria-label="Approva">
            <Icona n="check" size={17} />
          </button>
        )}
        {presidente && e.stato !== 'rifiutato' && (
          <button className="mini rossa" onClick={() => esegui(() => api.decidi(e.id, 'rifiutato'), 'Evento rifiutato')} aria-label="Rifiuta">
            <Icona n="chiudi" size={16} />
          </button>
        )}
        {(presidente || (sonoAutore && e.stato === 'proposto')) && (
          <button
            className="mini"
            aria-label="Elimina"
            onClick={async () => {
              if (await chiedi('Eliminare l’evento?', `${regola?.nome ?? ''} · ${prof?.alias ?? ''}`, 'Elimina', true))
                esegui(() => api.eliminaEvento(e.id), 'Eliminato')
            }}
          >
            <Icona n="cestino" size={16} />
          </button>
        )}
      </div>
    </article>
  )
}
