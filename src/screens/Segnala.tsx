import { useMemo, useState } from 'react'
import { FREQUENZE, giaSegnalato, inClasse, quandoVale, sonoPresidente } from '../logic'
import { Icona, Pallino, Punti, Segmented, Sheet, useApp } from '../ui'
import { vibra } from '../feel'

export default function Segnala({ profIniziale, onClose }: { profIniziale?: string; onClose: () => void }) {
  const { d, api, esegui, toast } = useApp()
  const adesso = inClasse(d)
  const [profId, setProfId] = useState<string | null>(profIniziale ?? adesso?.prof[0]?.id ?? null)
  const [regolaId, setRegolaId] = useState<string | null>(null)
  const [tipo, setTipo] = useState<'bonus' | 'malus'>('bonus')
  const [cerca, setCerca] = useState('')
  const [nota, setNota] = useState('')
  const [invio, setInvio] = useState(false)

  const prof = d.prof.filter((p) => p.attivo)
  const inClasseIds = new Set(adesso?.prof.map((p) => p.id))
  const ordinati = [...prof].sort((a, b) => Number(inClasseIds.has(b.id)) - Number(inClasseIds.has(a.id)) || a.ordine - b.ordine)

  const regole = useMemo(() => {
    const q = cerca.trim().toLowerCase()
    return d.regole
      .filter((r) => r.attiva)
      .filter((r) => (q ? (r.nome + ' ' + r.descrizione).toLowerCase().includes(q) : tipo === 'bonus' ? r.punti > 0 : r.punti < 0))
      .sort((a, b) => (tipo === 'bonus' || q ? b.punti - a.punti : a.punti - b.punti))
  }, [d.regole, cerca, tipo])

  const regola = d.regole.find((r) => r.id === regolaId)
  const p = d.prof.find((x) => x.id === profId)
  const presidente = sonoPresidente(d)

  async function scegli(id: string) {
    if (!profId) return toast('Prima scegli il prof')
    const gia = giaSegnalato(d, profId, id)
    if (gia) {
      if (gia.stato === 'valido') return toast('Già segnalato e approvato')
      // il presidente approva quello già proposto; gli altri ci aggiungono il loro 👍
      const ok = presidente
        ? await esegui(() => api.decidi(gia.id, 'valido'), 'Era già segnalato: approvato ✓')
        : gia.autore === d.me.id
          ? (toast('L’hai già segnalato tu'), false)
          : await esegui(() => api.vota(gia.id, 1), 'Era già segnalato: hai aggiunto il tuo 👍')
      if (ok) onClose()
      return
    }
    vibra.scelta()
    setRegolaId(id)
  }

  async function invia() {
    if (!profId || !regolaId) return
    setInvio(true)
    const da = document.querySelector('.riepilogo')?.getBoundingClientRect()
    const ok = await esegui(
      () => api.segnala(profId, regolaId, nota.trim()),
      presidente ? 'Segnalato: vale subito ✓' : `Segnalato! Vale quando ${quandoVale(d)}`,
    )
    setInvio(false)
    if (ok) {
      if (da && regola && p) vola(da, p.colore, regola.punti)
      onClose()
    }
  }

  return (
    <Sheet
      titolo="Segnala"
      onClose={onClose}
      azione={
        <button className="bottone piccolo pieno" disabled={!regola || !p || invio} onClick={invia}>
          Invia
        </button>
      }
    >
      <p className="sopratitolo">Chi?</p>
      <div className="prof-scelta">
        {ordinati.map((x) => (
          <button
            key={x.id}
            className={'prof-chip' + (x.id === profId ? ' scelto' : '')}
            onClick={() => {
              if (x.id !== profId) vibra.tocco()
              setProfId(x.id)
            }}
          >
            <Pallino p={x} size={40} />
            <span>{x.alias}</span>
            {inClasseIds.has(x.id) && <small className="live">in classe</small>}
          </button>
        ))}
      </div>

      {regola && p ? (
        <div className="riepilogo vetro">
          <div className="riga">
            <Pallino p={p} size={40} />
            <span className="riga-testo">
              <strong>{regola.nome}</strong>
              <small>{p.alias}</small>
            </span>
            <Punti n={regola.punti} grande />
          </div>
          <input className="campo" placeholder="Nota (facoltativa)" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={140} />
          <div className="riepilogo-bottoni">
            <button
              className="bottone"
              onClick={() => {
                vibra.tocco()
                setRegolaId(null)
              }}
            >
              Cambia
            </button>
            <button className="bottone pieno" disabled={invio} onClick={invia}>
              {invio ? 'Invio…' : 'Invia segnalazione'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="sopratitolo">Cosa è successo?</p>
          <label className="cerca vetro">
            <Icona n="cerca" size={18} />
            <input value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="Cerca" />
          </label>
          {!cerca && (
            <Segmented
              value={tipo}
              onChange={setTipo}
              opzioni={[
                { v: 'bonus', label: 'Bonus 👍' },
                { v: 'malus', label: 'Malus 👎' },
              ]}
            />
          )}
          <div className="vetro lista">
            {regole.map((r) => {
              const gia = profId ? giaSegnalato(d, profId, r.id) : null
              return (
                <button key={r.id} className="riga" onClick={() => scegli(r.id)}>
                  <span className="riga-testo">
                    <strong>{r.nome}</strong>
                    <small className="a-capo">
                      {gia
                        ? gia.stato === 'valido'
                          ? 'Già segnalato e approvato'
                          : presidente
                            ? 'Già segnalato: tocca per approvarlo'
                            : 'Già segnalato: tocca per dare il tuo 👍'
                        : r.descrizione || FREQUENZE.find((f) => f.v === r.frequenza)?.label}
                    </small>
                  </span>
                  <Punti n={r.punti} />
                </button>
              )
            })}
            {!regole.length && <p className="tenue pad">Nessuna regola trovata</p>}
          </div>
        </>
      )}
    </Sheet>
  )
}

/** La segnalazione "vola" verso l'alto, dove compare tra gli eventi (come il biglietto in posto-bus). */
function vola(da: DOMRect, colore: string, punti: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const f = document.createElement('div')
  f.className = 'volo'
  f.textContent = punti > 0 ? `+${punti}` : String(punti)
  f.style.background = colore
  const w = 64
  Object.assign(f.style, { left: `${da.left + da.width / 2 - w / 2}px`, top: `${da.top + 20}px`, width: `${w}px`, height: `${w}px` })
  document.body.append(f)
  const dy = 90 - (da.top + 20)
  f.animate(
    [
      { transform: 'translate(0,0) scale(.6) rotate(0)', opacity: 0 },
      { transform: 'translate(0,-14px) scale(1.15) rotate(-6deg)', opacity: 1, offset: 0.2 },
      { transform: `translate(0,${dy}px) scale(.35) rotate(-20deg)`, opacity: 0 },
    ],
    { duration: 800, easing: 'cubic-bezier(.5,0,.3,1)' },
  ).onfinish = () => f.remove()
}
