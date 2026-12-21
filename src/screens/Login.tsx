import { useEffect, useState } from 'react'
import type { Api, NomeLega } from '../types'
import { Icona } from '../ui'
import { Tilt, vibra } from '../feel'
import { CODICE_DEMO } from '../demo'
import { LINK_APK, NOME_APK, androidNelBrowser } from '../piattaforma'

const CHIAVE_CODICE = 'fanta2h-codice'

/** Il codice della classe arriva dal link (#c=ABC123) o da quanto salvato. */
function codiceIniziale(): string {
  const m = location.hash.match(/c=([A-Za-z0-9]+)/)
  if (m) {
    const c = m[1].toUpperCase()
    localStorage.setItem(CHIAVE_CODICE, c)
    return c
  }
  return localStorage.getItem(CHIAVE_CODICE) ?? ''
}

/** I primi PIN che uno proverebbe (li rifiuta anche il database). */
const pinFacile = (p: string) => /^(.)\1{3}$/.test(p) || ['1234', '4321', '0123', '2580', '1212', '1122'].includes(p)

type Passo = 'codice' | 'nome' | 'pin' | 'conferma'

export default function Login({ api, onEntrato }: { api: Api; onEntrato: () => void }) {
  const [codice, setCodice] = useState(codiceIniziale)
  const [nomi, setNomi] = useState<NomeLega[] | null>(null)
  const [passo, setPasso] = useState<Passo>(codice ? 'nome' : 'codice')
  const [scelto, setScelto] = useState<NomeLega | null>(null)
  const [pin, setPin] = useState('')
  const [primo, setPrimo] = useState('')
  const [errore, setErrore] = useState('')
  const [scuoti, setScuoti] = useState(0)
  const [attesa, setAttesa] = useState(false)
  const [cerca, setCerca] = useState('')

  async function caricaNomi(c: string) {
    setAttesa(true)
    setErrore('')
    try {
      const n = await api.nomi(c)
      if (!n.length) {
        setErrore('Codice non valido')
        setPasso('codice')
        setNomi(null)
      } else {
        localStorage.setItem(CHIAVE_CODICE, c)
        // il link con il codice resta nell'indirizzo: utile quando si aggiunge alla Home
        history.replaceState(null, '', `${location.pathname}#c=${c}`)
        setNomi(n)
        setPasso('nome')
      }
    } catch (e) {
      setErrore((e as Error).message)
      setPasso('codice')
    } finally {
      setAttesa(false)
    }
  }

  useEffect(() => {
    if (codice) caricaNomi(codice)
    const h = () => {
      const c = codiceIniziale()
      if (c) {
        setCodice(c)
        caricaNomi(c)
      }
    }
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])

  function sbaglio(m: string) {
    setErrore(m)
    setScuoti((x) => x + 1)
    setPin('')
    vibra.errore()
  }

  async function tasto(t: string) {
    if (attesa) return
    vibra.tocco()
    setErrore('')
    if (t === '⌫') return setPin((p) => p.slice(0, -1))
    const nuovo = (pin + t).slice(0, 4)
    setPin(nuovo)
    if (nuovo.length < 4 || !scelto) return

    if (passo === 'pin' && !scelto.registrato) {
      if (pinFacile(nuovo)) return sbaglio('Troppo facile da indovinare: scegline un altro')
      // primo accesso: chiedi di ripetere il PIN
      setPrimo(nuovo)
      setTimeout(() => {
        setPin('')
        setPasso('conferma')
      }, 150)
      return
    }
    if (passo === 'conferma' && nuovo !== primo) {
      sbaglio('I due PIN non coincidono, riprova')
      setPasso('pin')
      return
    }
    setAttesa(true)
    try {
      await api.entra(codice, scelto.id, nuovo, !scelto.registrato)
      vibra.successo()
      onEntrato()
    } catch (e) {
      sbaglio((e as Error).message)
      if (!scelto.registrato) setPasso('pin')
    } finally {
      setAttesa(false)
    }
  }

  const filtrati = (nomi ?? []).filter((n) => n.nome.toLowerCase().includes(cerca.trim().toLowerCase()))

  return (
    <div className="login">
      <div className="login-marchio">
        <Tilt className="login-icona" forza={1.4}>
          <img src={`${import.meta.env.BASE_URL}icons/icon-180.png`} alt="" width={84} height={84} />
        </Tilt>
        <h1>Fanta2H</h1>
      </div>

      {passo === 'codice' && (
        <div className="vetro scheda login-scheda">
          <h2>Codice della classe</h2>
          <p className="tenue">Lo trovi nel link d’invito.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const c = codice.trim().toUpperCase()
              if (c) caricaNomi(c)
            }}
          >
            <input
              className="campo campo-codice"
              value={codice}
              onChange={(e) => setCodice(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ABC123"
              maxLength={12}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
            />
            {errore && <p className="errore">{errore}</p>}
            <button className="bottone pieno" disabled={!codice || attesa}>
              {attesa ? 'Un attimo…' : 'Avanti'}
            </button>
          </form>
          {api.modo === 'demo' && <p className="tenue piccolo">Demo: il codice è {CODICE_DEMO}</p>}
        </div>
      )}

      {androidNelBrowser && passo !== 'pin' && passo !== 'conferma' && (
        <a className="link" href={LINK_APK} download={NOME_APK}>
          Hai Android? Scarica l’app
        </a>
      )}

      {passo === 'nome' && (
        <div className="login-nomi">
          <h2 className="login-domanda">Chi sei?</h2>
          {!nomi ? (
            <div className="rotella" />
          ) : (
            <>
              {nomi.length > 8 && (
                <label className="cerca vetro">
                  <Icona n="cerca" size={18} />
                  <input value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="Cerca il tuo nome" />
                </label>
              )}
              <div className="vetro lista">
                {filtrati.map((n) => (
                  <button
                    key={n.id}
                    className="riga"
                    onClick={() => {
                      vibra.scelta()
                      setScelto(n)
                      setPin('')
                      setErrore('')
                      setPasso('pin')
                    }}
                  >
                    <span className="avatar">{n.nome.slice(0, 1)}</span>
                    <span className="riga-testo">
                      <strong>{n.nome}</strong>
                      <small>{n.registrato ? 'Ha già il PIN' : 'Primo accesso'}</small>
                    </span>
                    <Icona n={n.registrato ? 'lucchetto' : 'avanti'} size={18} className="tenue" />
                  </button>
                ))}
                {!filtrati.length && <p className="tenue pad">Nessun nome trovato</p>}
              </div>
              <button className="link" onClick={() => setPasso('codice')}>
                Cambia classe
              </button>
            </>
          )}
        </div>
      )}

      {(passo === 'pin' || passo === 'conferma') && scelto && (
        <div className="login-pin">
          <button className="indietro" onClick={() => setPasso('nome')}>
            <Icona n="indietro" size={20} /> {scelto.nome}
          </button>
          <h2 className="login-domanda">
            {scelto.registrato ? 'Il tuo PIN' : passo === 'pin' ? 'Scegli un PIN' : 'Ripeti il PIN'}
          </h2>
          <p className="tenue">
            {scelto.registrato ? '4 cifre' : passo === 'pin' ? '4 cifre da ricordare: ti servirà per rientrare' : 'Per sicurezza'}
          </p>
          <div className={'pallini-pin' + (scuoti ? ' scuoti' : '')} key={scuoti}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i < pin.length ? 'pieno' : ''} />
            ))}
          </div>
          <p className="errore">{errore || ' '}</p>
          <div className="tastierino">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((t, i) =>
              t ? (
                <button key={i} className={t === '⌫' ? 'tasto-canc' : 'tasto vetro'} onClick={() => tasto(t)} aria-label={t === '⌫' ? 'Cancella' : t}>
                  {t}
                </button>
              ) : (
                <span key={i} />
              ),
            )}
          </div>
          {scelto.registrato && <p className="tenue piccolo">PIN dimenticato? Chiedi all’admin di resettarlo.</p>}
        </div>
      )}
    </div>
  )
}
