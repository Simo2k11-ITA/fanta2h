import { useEffect, useRef, useState } from 'react'
import type { Giocatore, Prof, Regola } from '../types'
import { FREQUENZE, chiApprova, mercatoAperto, oggi, quandoVale, segno, sonoAdmin } from '../logic'
import { Avatar, Icona, Interruttore, Pallino, Punti, Segmented, Sheet, Stepper, Titolo, useApp } from '../ui'
import { chiediGiro, fermaGiro, tre, vibra } from '../feel'
import { STILI, applicaStile, stileAttuale } from '../stile'
import { preparaFoto } from '../foto'
import { NOMI_DISPOSITIVO } from '../piattaforma'
import AppAndroid from './AppAndroid'

const COLORI = ['#0a84ff', '#5e5ce6', '#bf5af2', '#ff375f', '#ff6482', '#ff9f0a', '#ffd60a', '#30d158', '#64d2ff', '#ac8e68']
const RUOLI = { presidente: 'Presidente', admin: 'Admin', giocatore: 'Giocatore' }

export default function Lega({ onEsci }: { onEsci: () => void }) {
  const { d } = useApp()
  const admin = sonoAdmin(d)
  const [vista, setVista] = useState<'regole' | 'prof' | 'giocatori'>('regole')
  const [modRegola, setModRegola] = useState<Partial<Regola> | null>(null)
  const [modProf, setModProf] = useState<Partial<Prof> | null>(null)
  const [modGioc, setModGioc] = useState<Giocatore | null>(null)
  const [impostazioni, setImpostazioni] = useState(false)

  const bonus = d.regole.filter((r) => r.punti > 0)
  const malus = d.regole.filter((r) => r.punti < 0).sort((a, b) => a.punti - b.punti)

  return (
    <>
      <MioProfilo onEsci={onEsci} />

      <AppAndroid />

      <Titolo>Impostazioni</Titolo>

      <Effetto3D />

      <SceltaStile />

      {admin && <Invito />}

      <section className="vetro scheda regole-gioco">
        <p className="sopratitolo">Come si gioca</p>
        <ul>
          <li>
            Ogni settimana schieri <b>{d.lega.titolari} titolari + 1 riserva</b> spendendo <b>al massimo {d.lega.budget} crediti</b> (anche meno).
          </li>
          <li>
            Il <b>capitano</b> ⭐ fa punti doppi. La riserva entra se un titolare fa zero eventi e prende <b>metà dei punti</b> (senza decimali).
          </li>
          <li>
            Le segnalazioni di <b>{chiApprova(d)}</b> valgono subito. Quella di un altro vale quando {quandoVale(d)}.
          </li>
          {d.lega.approva_da_soli !== undefined && (
            <li>
              Finite le lezioni, in Oggi trovi il <b>riepilogo</b>: tocchi quello che è successo con ogni prof. Le risposte uguali si sommano.
            </li>
          )}
          <li>La formazione si blocca la domenica alle 23:59.</li>
          {mercatoAperto(d.lega) && (
            <li>
              <b>Oggi è giornata di mercato</b>: fino alle 23:59 puoi cambiare anche la squadra di questa settimana.
            </li>
          )}
        </ul>
        {admin && (
          <button className="bottone piccolo" onClick={() => setImpostazioni(true)}>
            <Icona n="matita" size={15} /> Modifica
          </button>
        )}
      </section>

      {admin && (
      <>
      <Segmented
        value={vista}
        onChange={setVista}
        opzioni={[
          { v: 'regole', label: 'Regole' },
          { v: 'prof', label: 'Prof' },
          { v: 'giocatori', label: 'Giocatori' },
        ]}
      />

      {vista === 'regole' && (
        <>
          <Titolo destra={admin && <AggiungiBtn onClick={() => setModRegola({ punti: 10, frequenza: 'giorno', attiva: true })} />}>
            Bonus
          </Titolo>
          <ListaRegole regole={bonus} admin={admin} onApri={setModRegola} />
          <Titolo>Malus</Titolo>
          <ListaRegole regole={malus} admin={admin} onApri={setModRegola} />
        </>
      )}

      {vista === 'prof' && (
        <>
          <Titolo
            destra={
              admin && (
                <AggiungiBtn onClick={() => setModProf({ costo: 2, colore: COLORI[d.prof.length % COLORI.length], attivo: true, ordine: d.prof.length + 1 })} />
              )
            }
          >
            {d.prof.length} prof
          </Titolo>
          <div className="vetro lista">
            {d.prof.map((p) => (
              <button key={p.id} className={'riga' + (p.attivo ? '' : ' spento')} disabled={!admin} onClick={() => setModProf(p)}>
                <Pallino p={p} size={38} />
                <span className="riga-testo">
                  <strong>{p.alias}</strong>
                  <small>
                    {[p.soprannome, p.materia].filter(Boolean).join(' · ')}
                    {!p.attivo && ' · non attivo'}
                  </small>
                </span>
                <span className="costo">{p.costo} cr</span>
              </button>
            ))}
          </div>
        </>
      )}

      {vista === 'giocatori' && <Giocatori admin={admin} onApri={setModGioc} />}
      </>
      )}

      {modRegola && <EditRegola r={modRegola} onClose={() => setModRegola(null)} />}
      {modProf && <EditProf p={modProf} onClose={() => setModProf(null)} />}
      {modGioc && <EditGiocatore g={modGioc} onClose={() => setModGioc(null)} />}
      {impostazioni && <EditLega onClose={() => setImpostazioni(false)} />}
    </>
  )
}

function MioProfilo({ onEsci }: { onEsci: () => void }) {
  const { d, api, esegui, chiedi } = useApp()
  const [carico, setCarico] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const scegli = () => input.current?.click()
  const cambia = async (file: File | undefined) => {
    if (!file) return
    setCarico(true)
    await esegui(async () => api.cambiaFoto(await preparaFoto(file)), 'Foto aggiornata')
    setCarico(false)
  }
  return (
    <section className="vetro scheda profilo">
      <button className={'foto-mia' + (carico ? ' carico' : '')} onClick={scegli} disabled={carico} aria-label="Cambia la tua foto profilo">
        <Avatar g={d.me} grande />
        <span className="foto-badge">
          <Icona n="foto" size={13} />
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          cambia(e.target.files?.[0])
          e.target.value = '' // così si può riscegliere la stessa foto
        }}
      />
      <span className="riga-testo">
        <strong>{d.me.nome}</strong>
        <small>{RUOLI[d.me.ruolo]}</small>
        <span className="foto-link">
          <button onClick={scegli} disabled={carico}>
            {carico ? 'Carico…' : d.me.foto ? 'Cambia foto' : 'Metti una foto'}
          </button>
          {d.me.foto && !carico && (
            <button
              className="rosso"
              onClick={async () => {
                if (await chiedi('Togliere la foto?', 'Al suo posto torneranno le tue iniziali.', 'Togli', true))
                  esegui(() => api.cambiaFoto(null), 'Foto tolta')
              }}
            >
              Togli
            </button>
          )}
        </span>
      </span>
      <button
        className="bottone piccolo"
        onClick={async () => (await chiedi('Uscire?', 'Per rientrare ti servirà il tuo PIN.', 'Esci')) && onEsci()}
      >
        Esci
      </button>
    </section>
  )
}

// Carosello degli stili: si scorre col dito e lo sfondo dell'app cambia subito, mentre scorri.
function SceltaStile() {
  const [stile, setStile] = useState(stileAttuale())
  const ref = useRef<HTMLDivElement>(null)
  const attuale = useRef(STILI.findIndex((x) => x.v === stile))

  // inclina e rimpicciolisce le carte lontane dal centro; dice quale carta è al centro
  const disponi = () => {
    const el = ref.current
    if (!el) return -1
    const centro = el.scrollLeft + el.clientWidth / 2
    let vicina = -1
    let minima = Infinity
    Array.from(el.children).forEach((c, i) => {
      const h = c as HTMLElement
      const d = (h.offsetLeft + h.offsetWidth / 2 - centro) / (h.offsetWidth + 14) // distanza, in carte
      const a = Math.min(1, Math.abs(d))
      h.style.setProperty('--k', String(1 - 0.2 * a))
      h.style.setProperty('--o', String(1 - 0.5 * Math.min(1, Math.abs(d) / 1.6)))
      h.style.setProperty('--giro', `${Math.max(-1, Math.min(1, d)) * 30}deg`)
      if (Math.abs(d) < minima) {
        minima = Math.abs(d)
        vicina = i
      }
    })
    return vicina
  }

  const vaiA = (i: number, liscio = true) => {
    const el = ref.current
    const h = el?.children[i] as HTMLElement | undefined
    if (!el || !h) return
    el.scrollTo({ left: h.offsetLeft + h.offsetWidth / 2 - el.clientWidth / 2, behavior: liscio ? 'smooth' : 'auto' })
  }

  useEffect(() => {
    vaiA(attuale.current, false)
    disponi()
    const ridisponi = () => disponi()
    addEventListener('resize', ridisponi)
    return () => removeEventListener('resize', ridisponi)
  }, [])

  const alloScorrere = () => {
    const i = disponi()
    if (i < 0 || i === attuale.current) return
    attuale.current = i
    const v = STILI[i].v
    vibra.scelta()
    applicaStile(v)
    setStile(v)
  }

  return (
    <section className="vetro scheda">
      <p className="sopratitolo">Stile · {STILI.find((x) => x.v === stile)?.nome}</p>
      <div className="carosello" ref={ref} onScroll={alloScorrere}>
        {STILI.map((x, i) => (
          <button key={x.v} className={'carta-stile' + (x.v === stile ? ' scelto' : '')} onClick={() => vaiA(i)}>
            <span className={'stile-anteprima anteprima-' + x.v} />
            {x.nome}
          </button>
        ))}
      </div>
      <div className="puntini-stile">
        {STILI.map((x, i) => (
          <button key={x.v} className={x.v === stile ? 'on' : ''} aria-label={x.nome} onClick={() => vaiA(i)} />
        ))}
      </div>
    </section>
  )
}

function Effetto3D() {
  const { toast } = useApp()
  const [on, setOn] = useState(tre.attivo())
  return (
    <div className="vetro lista">
      <div className="riga impostazione">
        <span className={'icona-impostazione' + (on ? ' accesa' : '')}>
          <Icona n="cubo" size={20} />
        </span>
        <span className="riga-testo">
          <strong>Effetto 3D</strong>
          <small>{on ? 'Le schede si inclinano col telefono e col dito' : 'Spento: le schede restano ferme'}</small>
        </span>
        <Interruttore
          on={on}
          onChange={async (v) => {
            setOn(v)
            tre.set(v)
            if (v) {
              const ok = await chiediGiro()
              toast(ok ? 'Effetto 3D attivo' : 'Senza il permesso movimento funziona solo col dito')
            } else {
              fermaGiro()
              toast('Effetto 3D spento')
            }
          }}
        />
      </div>
    </div>
  )
}

function AggiungiBtn({ onClick }: { onClick: () => void }) {
  return (
    <button className="bottone piccolo" onClick={onClick}>
      <Icona n="piu" size={15} /> Aggiungi
    </button>
  )
}

function ListaRegole({ regole, admin, onApri }: { regole: Regola[]; admin: boolean; onApri: (r: Regola) => void }) {
  return (
    <div className="vetro lista">
      {regole.map((r) => (
        <button key={r.id} className={'riga' + (r.attiva ? '' : ' spento')} disabled={!admin} onClick={() => onApri(r)}>
          <span className="riga-testo">
            <strong>{r.nome}</strong>
            <small>
              {r.descrizione ? r.descrizione + ' · ' : ''}
              {FREQUENZE.find((f) => f.v === r.frequenza)?.label}
              {!r.attiva && ' · spenta'}
            </small>
          </span>
          <Punti n={r.punti} />
        </button>
      ))}
    </div>
  )
}

function Invito() {
  const { d, toast } = useApp()
  const link = `${location.origin}${location.pathname}#c=${d.lega.codice}`
  async function condividi() {
    const testo = `Entra nel ${d.lega.nome}! Apri il link, scegli il tuo nome e un PIN:`
    if (window.Fanta2HAndroid) {
      window.Fanta2HAndroid.condividi(`${testo} ${link}`) // app Android: WhatsApp, Telegram…
    } else if (navigator.share) {
      try {
        await navigator.share({ title: d.lega.nome, text: testo, url: link })
      } catch {
        /* annullato */
      }
    } else {
      await navigator.clipboard?.writeText(`${testo} ${link}`)
      toast('Link copiato')
    }
  }
  return (
    <section className="vetro scheda invito">
      <div className="riga-testo">
        <p className="sopratitolo">Invita la classe</p>
        <strong className="codice">{d.lega.codice}</strong>
        <small className="tenue">Manda il link nel gruppo: ognuno sceglie il suo nome e un PIN.</small>
      </div>
      <button className="bottone pieno" onClick={condividi}>
        <Icona n="condividi" size={17} /> Condividi
      </button>
    </section>
  )
}

function Giocatori({ admin, onApri }: { admin: boolean; onApri: (g: Giocatore) => void }) {
  const { d, api, esegui } = useApp()
  const [nome, setNome] = useState('')
  const dentro = d.giocatori.filter((g) => g.user_id).length
  return (
    <>
      <Titolo>
        {d.giocatori.length} giocatori · {dentro} entrati
      </Titolo>
      {admin && (
        <form
          className="aggiungi vetro"
          onSubmit={async (e) => {
            e.preventDefault()
            if (nome.trim() && (await esegui(() => api.aggiungiGiocatore(nome), `${nome.trim()} aggiunto`))) setNome('')
          }}
        >
          <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome e cognome del compagno" maxLength={40} />
          <button className="bottone piccolo pieno" disabled={!nome.trim()}>
            Aggiungi
          </button>
        </form>
      )}
      <div className="vetro lista">
        {d.giocatori.map((g) => (
          <button key={g.id} className="riga" disabled={!admin} onClick={() => onApri(g)}>
            <Avatar g={g} />
            <span className="riga-testo">
              <strong>
                {g.nome}
                {g.id === d.me.id && ' (tu)'}
              </strong>
              <small>
                {g.ruolo !== 'giocatore' ? RUOLI[g.ruolo] + ' · ' : ''}
                {g.user_id ? 'Entrato' : 'Non ancora entrato'}
                {admin && g.user_id && g.dispositivo ? ' · ' + NOMI_DISPOSITIVO[g.dispositivo] : ''}
              </small>
            </span>
            {g.user_id ? <span className="pallino-stato on" /> : <span className="pallino-stato" />}
          </button>
        ))}
      </div>
    </>
  )
}

// ───────── Modifiche (solo admin) ─────────

function EditGiocatore({ g, onClose }: { g: Giocatore; onClose: () => void }) {
  const { d, api, esegui, chiedi } = useApp()
  const [nome, setNome] = useState(g.nome)
  const io = g.id === d.me.id
  const presidente = g.ruolo === 'presidente'
  // il presidente e gli altri admin li tocca solo il presidente (lo controlla anche il database)
  const posso = io || g.ruolo === 'giocatore' || d.me.ruolo === 'presidente'
  const fai = async (fn: () => Promise<unknown>, ok: string) => (await esegui(fn, ok)) && onClose()
  return (
    <Sheet
      titolo={g.nome}
      onClose={onClose}
      azione={
        <button className="bottone piccolo pieno" disabled={!posso || !nome.trim() || nome === g.nome} onClick={() => fai(() => api.modificaGiocatore(g.id, { nome: nome.trim() }), 'Nome cambiato')}>
          Salva
        </button>
      }
    >
      <label className="etichetta-campo">Nome</label>
      <input className="campo" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} />

      <div className="vetro lista azioni">
        {!presidente && d.me.ruolo === 'presidente' && (
          <button
            className="riga"
            onClick={() =>
              fai(() => api.modificaGiocatore(g.id, { ruolo: g.ruolo === 'admin' ? 'giocatore' : 'admin' }), g.ruolo === 'admin' ? 'Non è più admin' : 'Ora è admin')
            }
          >
            <span className="riga-testo">
              <strong>{g.ruolo === 'admin' ? 'Togli admin' : 'Rendi admin'}</strong>
              <small>Gli admin modificano regole, prof e giocatori</small>
            </span>
          </button>
        )}
        {posso && g.foto && !io && (
          <button
            className="riga"
            onClick={async () => {
              if (await chiedi('Togliere la foto?', `Al posto della foto di ${g.nome} torneranno le iniziali.`, 'Togli', true))
                fai(() => api.togliFoto(g.id), 'Foto tolta')
            }}
          >
            <span className="riga-testo">
              <strong>Togli foto profilo</strong>
              <small>Se non è adatta alla classe</small>
            </span>
          </button>
        )}
        {posso && g.user_id && !io && (
          <button
            className="riga"
            onClick={async () => {
              if (await chiedi('Resettare il PIN?', `${g.nome} potrà rientrare scegliendo un PIN nuovo.`, 'Resetta'))
                fai(() => api.scollega(g.id), 'PIN resettato')
            }}
          >
            <span className="riga-testo">
              <strong>Resetta PIN</strong>
              <small>Se l’ha dimenticato o ha cambiato telefono</small>
            </span>
          </button>
        )}
        {posso && !presidente && !io && (
          <button
            className="riga rossa"
            onClick={async () => {
              if (await chiedi('Togliere dalla lega?', `${g.nome} e le sue formazioni spariscono.`, 'Togli', true))
                fai(() => api.eliminaGiocatore(g.id), 'Tolto dalla lega')
            }}
          >
            <span className="riga-testo">
              <strong>Togli dalla lega</strong>
            </span>
          </button>
        )}
      </div>
    </Sheet>
  )
}

function EditRegola({ r, onClose }: { r: Partial<Regola>; onClose: () => void }) {
  const { api, esegui, chiedi } = useApp()
  const [x, setX] = useState<Partial<Regola>>(r)
  const valida = !!x.nome?.trim() && !!x.punti
  const salva = async () => (await esegui(() => api.salvaRegola({ ...x, nome: x.nome!.trim(), descrizione: (x.descrizione ?? '').trim() }), 'Regola salvata')) && onClose()
  return (
    <Sheet
      titolo={r.id ? 'Regola' : 'Nuova regola'}
      onClose={onClose}
      azione={
        <button className="bottone piccolo pieno" disabled={!valida} onClick={salva}>
          Salva
        </button>
      }
    >
      <label className="etichetta-campo">Cosa succede</label>
      <input className="campo" value={x.nome ?? ''} onChange={(e) => setX({ ...x, nome: e.target.value })} placeholder="Es. Dice “fluorescente”" maxLength={60} />
      <label className="etichetta-campo">Dettagli (facoltativo)</label>
      <input className="campo" value={x.descrizione ?? ''} onChange={(e) => setX({ ...x, descrizione: e.target.value })} placeholder="Es. solo in laboratorio" maxLength={100} />

      <div className="vetro lista">
        <div className="riga">
          <span className="riga-testo">
            <strong>Punti</strong>
            <small>{(x.punti ?? 0) > 0 ? 'Bonus' : 'Malus'}</small>
          </span>
          <Stepper value={x.punti ?? 0} onChange={(n) => setX({ ...x, punti: n === 0 ? ((x.punti ?? 0) > 0 ? -5 : 5) : n })} passo={5} min={-200} max={200} formato={segno} />
        </div>
        <div className="riga">
          <span className="riga-testo">
            <strong>Attiva</strong>
            <small>Spenta = non si può più segnalare</small>
          </span>
          <Interruttore on={x.attiva ?? true} onChange={(v) => setX({ ...x, attiva: v })} />
        </div>
      </div>

      <label className="etichetta-campo">Quante volte può valere per lo stesso prof</label>
      <div className="vetro lista">
        {FREQUENZE.map((f) => (
          <button key={f.v} className="riga" onClick={() => setX({ ...x, frequenza: f.v })}>
            <span className="riga-testo">
              <strong>{f.label}</strong>
            </span>
            {x.frequenza === f.v && <Icona n="check" size={18} className="accento" />}
          </button>
        ))}
      </div>

      {r.id && (
        <button
          className="bottone rosso largo"
          onClick={async () => {
            if (await chiedi('Eliminare la regola?', 'Spariscono anche gli eventi segnalati con questa regola e i loro punti. Se vuoi solo non usarla più, spegnila.', 'Elimina', true))
              (await esegui(() => api.eliminaRegola(r.id!), 'Regola eliminata')) && onClose()
          }}
        >
          Elimina regola
        </button>
      )}
    </Sheet>
  )
}

function EditProf({ p, onClose }: { p: Partial<Prof>; onClose: () => void }) {
  const { api, esegui, chiedi } = useApp()
  const [x, setX] = useState<Partial<Prof>>(p)
  const valida = !!x.alias?.trim()
  const salva = async () =>
    (await esegui(
      () => api.salvaProf({ ...x, alias: x.alias!.trim(), soprannome: (x.soprannome ?? '').trim(), materia: (x.materia ?? '').trim() }),
      'Prof salvato',
    )) && onClose()
  return (
    <Sheet
      titolo={p.id ? (p.alias ?? 'Prof') : 'Nuovo prof'}
      onClose={onClose}
      azione={
        <button className="bottone piccolo pieno" disabled={!valida} onClick={salva}>
          Salva
        </button>
      }
    >
      <div className="prof-anteprima">
        <Pallino p={{ ...(x as Prof), alias: x.alias || '?' }} size={64} />
      </div>
      <label className="etichetta-campo">Cognome</label>
      <input className="campo" value={x.alias ?? ''} onChange={(e) => setX({ ...x, alias: e.target.value })} placeholder="Es. Rossi" maxLength={30} />
      <label className="etichetta-campo">Soprannome</label>
      <input className="campo" value={x.soprannome ?? ''} onChange={(e) => setX({ ...x, soprannome: e.target.value })} placeholder="Es. Il Re delle Equazioni" maxLength={40} />
      <label className="etichetta-campo">Materia</label>
      <input className="campo" value={x.materia ?? ''} onChange={(e) => setX({ ...x, materia: e.target.value })} placeholder="Es. Matematica" maxLength={40} />

      <div className="vetro lista">
        <div className="riga">
          <span className="riga-testo">
            <strong>Costo</strong>
            <small>Crediti per schierarlo</small>
          </span>
          <Stepper value={x.costo ?? 1} onChange={(n) => setX({ ...x, costo: n })} min={1} max={10} />
        </div>
        <div className="riga">
          <span className="riga-testo">
            <strong>Attivo</strong>
            <small>Spento = non si può schierare né segnalare</small>
          </span>
          <Interruttore on={x.attivo ?? true} onChange={(v) => setX({ ...x, attivo: v })} />
        </div>
      </div>

      <label className="etichetta-campo">Colore</label>
      <div className="colori">
        {COLORI.map((c) => (
          <button key={c} className={'colore' + (x.colore === c ? ' scelto' : '')} style={{ background: c }} onClick={() => setX({ ...x, colore: c })} aria-label={c} />
        ))}
      </div>

      {p.id && (
        <button
          className="bottone rosso largo"
          onClick={async () => {
            if (await chiedi('Eliminare il prof?', 'Spariscono anche tutti i suoi eventi e i punti. Se è solo assente, spegnilo.', 'Elimina', true))
              (await esegui(() => api.eliminaProf(p.id!), 'Prof eliminato')) && onClose()
          }}
        >
          Elimina prof
        </button>
      )}
    </Sheet>
  )
}

function EditLega({ onClose }: { onClose: () => void }) {
  const { d, api, esegui, chiedi } = useApp()
  const [x, setX] = useState(d.lega)
  const mercato = mercatoAperto(x)
  const salva = async () =>
    (await esegui(
      () =>
        api.salvaLega({
          nome: x.nome.trim() || 'Fanta2H',
          budget: x.budget,
          titolari: x.titolari,
          // la colonna mercato si manda solo se è cambiata (un database non aggiornato non ce l'ha)
          ...(mercato !== mercatoAperto(d.lega) ? { mercato: x.mercato ?? null } : {}),
          ...(x.approva_da_soli !== d.lega.approva_da_soli ? { approva_da_soli: x.approva_da_soli } : {}),
          ...(x.iscrizioni !== d.lega.iscrizioni ? { iscrizioni: x.iscrizioni } : {}),
          ...(x.voti_necessari !== d.lega.voti_necessari ? { voti_necessari: x.voti_necessari } : {}),
        }),
      'Impostazioni salvate',
    )) && onClose()
  return (
    <Sheet
      titolo="Impostazioni"
      onClose={onClose}
      azione={
        <button className="bottone piccolo pieno" onClick={salva}>
          Salva
        </button>
      }
    >
      <label className="etichetta-campo">Nome della lega</label>
      <input className="campo" value={x.nome} onChange={(e) => setX({ ...x, nome: e.target.value })} maxLength={30} />
      <div className="vetro lista">
        <div className="riga">
          <span className="riga-testo">
            <strong>Crediti</strong>
            <small>Massimo per la formazione (si può spendere meno)</small>
          </span>
          <Stepper value={x.budget} onChange={(n) => setX({ ...x, budget: n })} min={1} max={100} />
        </div>
        <div className="riga">
          <span className="riga-testo">
            <strong>Titolari</strong>
            <small>Più 1 riserva</small>
          </span>
          <Stepper value={x.titolari} onChange={(n) => setX({ ...x, titolari: n })} min={1} max={8} />
        </div>
        <div className="riga">
          <span className="riga-testo">
            <strong>Mercato aperto oggi</strong>
            <small>Fino alle 23:59 tutti possono cambiare la squadra di questa settimana</small>
          </span>
          <Interruttore on={mercato} onChange={(v) => setX({ ...x, mercato: v ? oggi() : null })} />
        </div>
        {x.approva_da_soli !== undefined && (
          <div className="riga">
            <span className="riga-testo">
              <strong>Approvazione automatica</strong>
              <small>Se abbastanza compagni confermano e nessuno mette 👎, l’evento vale da solo</small>
            </span>
            <Interruttore on={x.approva_da_soli} onChange={(v) => setX({ ...x, approva_da_soli: v })} />
          </div>
        )}
        {x.approva_da_soli && (
          <div className="riga">
            <span className="riga-testo">
              <strong>Conferme necessarie</strong>
              <small>Contando anche chi l’ha segnalato</small>
            </span>
            <Stepper value={x.voti_necessari} onChange={(n) => setX({ ...x, voti_necessari: n })} min={2} max={30} />
          </div>
        )}
      </div>
      {x.iscrizioni !== undefined && (
        <>
          <label className="etichetta-campo">Sicurezza</label>
          <div className="vetro lista">
            <div className="riga">
              <span className="riga-testo">
                <strong>Iscrizioni aperte</strong>
                <small>Spegnile quando sono entrati tutti: nessuno potrà prendersi un nome libero. Riaprile se resetti un PIN</small>
              </span>
              <Interruttore on={x.iscrizioni} onChange={(v) => setX({ ...x, iscrizioni: v })} />
            </div>
            {d.me.ruolo === 'presidente' && (
              <button
                className="riga"
                onClick={async () => {
                  if (await chiedi('Cambiare il codice?', 'Il link d’invito di prima smette di funzionare. Chi è già dentro resta dentro; per rientrare dopo un’uscita servirà il link nuovo.', 'Cambia', true))
                    (await esegui(() => api.nuovoCodice(), 'Codice cambiato')) && onClose()
                }}
              >
                <span className="riga-testo">
                  <strong>Cambia codice della classe</strong>
                  <small>Se il link è finito a qualcuno di fuori</small>
                </span>
              </button>
            )}
          </div>
        </>
      )}
      <p className="tenue piccolo">
        Se cambi i titolari, chi ha già una formazione dovrà rifarla per la prossima settimana.
      </p>
    </Sheet>
  )
}
