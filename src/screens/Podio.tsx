import { useEffect, useMemo, useState } from 'react'
import type { Dati } from '../types'
import { classificaSettimana, primoNome, roma, settimanaCorrente } from '../logic'
import { Avatar, useApp } from '../ui'
import { vibra } from '../feel'

// Il podio della settimana: appare quando finiscono le lezioni dell'ultimo giorno di scuola
// (di solito sabato o venerdì alle 14) e resta fino a domenica sera. Lunedì sparisce: si riparte.

export function podioAperto(d: Dati) {
  const r = roma()
  const giorni = d.orario.map((s) => s.giorno)
  const ultimo = giorni.length ? Math.max(...giorni) : 5
  return r.wd > ultimo || (r.wd === ultimo && r.min >= 14 * 60)
}

const CHIAVE = 'fanta2h-podio-festeggiato'
const COLORI = ['#ffd60a', '#ff9f0a', '#ff375f', '#30d158', '#0a84ff', '#bf5af2', '#64d2ff']

export default function Podio() {
  const { d } = useApp()
  const sett = settimanaCorrente()
  const lista = useMemo(() => classificaSettimana(d, sett), [d, sett])
  const top = lista.filter((p) => p.punti > 0).slice(0, 3)
  // la festa (coriandoli e vibrazione) solo la prima volta che lo vedi, ogni settimana
  const [festa] = useState(() => localStorage.getItem(CHIAVE) !== sett)
  useEffect(() => {
    if (!festa || !top.length) return
    localStorage.setItem(CHIAVE, sett)
    vibra.cricchetto(3, 120)
  }, [festa, sett, top.length])

  if (!top.length) return null
  const posto = (punti: number) => 1 + lista.filter((q) => q.punti > punti).length
  const pari = top.filter((p) => posto(p.punti) === 1)
  // a sinistra il secondo, al centro il primo, a destra il terzo
  const gradini = [top[1], top[0], top[2]]

  return (
    <section className="vetro scheda podio">
      {festa && (
        <div className="coriandoli" aria-hidden>
          {Array.from({ length: 36 }, (_, k) => (
            <i
              key={k}
              style={{
                left: `${(k * 37) % 100}%`,
                background: COLORI[k % COLORI.length],
                animationDelay: `${(k % 9) * 0.09}s`,
                ['--giro' as string]: `${(k % 2 ? 1 : -1) * (240 + ((k * 53) % 360))}deg`,
                ['--via' as string]: `${((k * 29) % 60) - 30}px`,
              }}
            />
          ))}
        </div>
      )}
      <p className="sopratitolo">Podio della settimana</p>
      <h2 className="podio-titolo">
        {pari.length > 1 ? 'Pari al primo posto!' : `Vince ${primoNome(top[0].nome)}!`}
      </h2>
      <div className="podio-gradini">
        {gradini.map((p, k) => {
          if (!p) return <div key={'vuoto' + k} className="gradino vuoto" />
          const n = posto(p.punti)
          const g = d.giocatori.find((x) => x.id === p.id) ?? p
          return (
            <div key={p.id} className={`gradino g${n}` + (p.id === d.me.id ? ' io' : '')}>
              {n === 1 && <span className="corona">👑</span>}
              <Avatar g={g} grande={n === 1} />
              <strong>{p.id === d.me.id ? 'Tu' : primoNome(p.nome)}</strong>
              <small>{p.punti} pt</small>
              <div className="blocco">
                <span>{n}</span>
              </div>
            </div>
          )
        })}
      </div>
      <p className="tenue piccolo testo-centro">Lunedì la classifica della settimana riparte da zero.</p>
    </section>
  )
}
