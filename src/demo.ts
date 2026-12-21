// Modalità demo: tutto nel browser (localStorage), con dati INVENTATI.
// Serve solo per provare l'app in locale quando il database non è configurato.
import type { Api, Dati, Evento, Formazione, Giocatore, Lega, Prof, Regola, Slot, Voto } from './types'
import { addGiorni, confermato, eventoDelGiorno, inizioLezione, lunedi, oggi, oreDelProf, roma, settimanaCorrente, settimanaProssima } from './logic'

const CHIAVE = 'fanta2h-demo'
export const CODICE_DEMO = 'DEMO42'

interface Stato {
  lega: Lega
  giocatori: Giocatore[]
  pin: Record<string, string>
  prof: Prof[]
  regole: Regola[]
  orario: Slot[]
  formazioni: Formazione[]
  eventi: Evento[]
  voti: Voto[]
  me: string | null
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36)

function iniziale(): Stato {
  const prof: Prof[] = (
    [
      ['Rossi', 'Il Teorema', 'Matematica', 5, '#0a84ff'],
      ['Bianchi', 'La Poetessa', 'Italiano', 4, '#ff375f'],
      ['Verdi', 'Mister Date', 'Storia', 3, '#ff9f0a'],
      ['Neri', 'The Professor', 'Inglese', 3, '#5e5ce6'],
      ['Gallo', 'Provetta', 'Scienze', 3, '#30d158'],
      ['Conti', 'Lampadina', 'Fisica', 2, '#64d2ff'],
      ['Ferri', 'Bug Hunter', 'Informatica', 4, '#bf5af2'],
      ['Marino', 'Pennello', 'Arte', 3, '#ff6482'],
      ['Greco', 'Fischietto', 'Ed. Fisica', 2, '#ffd60a'],
      ['Costa', 'Zen', 'Religione', 1, '#ac8e68'],
    ] as const
  ).map(([alias, soprannome, materia, costo, colore], i) => ({
    id: uid(), alias, soprannome, materia, costo, colore, attivo: true, ordine: i + 1,
  }))

  const regole: Regola[] = (
    [
      ['Si va in gita', 60, 'settimana'], ['Guardiamo un film', 40, 'giorno'],
      ['Occhiali da sole', 35, 'giorno'], ['Parla della sua vita', 30, 'lezione'],
      ['Dice una parolaccia', 25, 'lezione'], ['Cita un trend o un meme', 25, 'lezione'],
      ['Annulla le interrogazioni', 25, 'giorno'], ['Assente: entriamo dopo', 20, 'giorno'],
      ['Cede l’ora per l’assemblea', 15, 'giorno'], ['Va in bagno', 10, 'lezione'],
      ['Apre la finestra', 10, 'lezione'], ['Fa l’appello', 5, 'lezione'],
      ['Sbaglia il cognome di un alunno', -10, 'lezione'], ['Esce per una chiamata', -10, 'lezione'],
      ['Interroga 4 o più persone', -10, 'giorno'], ['Parla male dei social', -15, 'lezione'],
      ['Critica gli outfit', -20, 'lezione'], ['Verifica a sorpresa', -30, 'settimana'],
      ['Nota di classe', -40, 'giorno'], ['Compiti corretti dopo 3+ settimane', -50, 'settimana'],
    ] as const
  ).map(([nome, punti, frequenza]) => ({ id: uid(), nome, descrizione: '', punti, frequenza, attiva: true }))

  const P = (i: number) => prof[i].id
  const griglia = [
    [8, 8, 7, 1, 1], [2, 1, 3, 0, 4], [2, 5, 6, 0, 4], [1, 9, 0, 2], [7, 0, 4, 3, 6], [0, 4, 3, 5],
  ]
  const orario: Slot[] = griglia.flatMap((ore, g) => ore.map((i, o) => ({ giorno: g + 1, ora: o + 1, prof_ids: [P(i)] })))

  const nomi = ['Alice Demo', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia', 'Marco']
  const giocatori: Giocatore[] = nomi.map((nome, i) => ({
    id: uid(), nome, ruolo: i === 0 ? 'presidente' : 'giocatore', user_id: null,
  }))

  // formazioni dalla settimana scorsa, così la classifica non è vuota
  const scorsa = addGiorni(settimanaCorrente(), -7)
  const combo = [[0, 2, 5, 9], [1, 3, 9, 5], [6, 4, 9, 8], [0, 5, 8, 9], [1, 2, 8, 9], [3, 4, 5, 9], [6, 2, 9, 8], [7, 4, 5, 9]]
  const formazioni: Formazione[] = giocatori.slice(1).map((g, i) => {
    const c = combo[i + 1]
    return { giocatore_id: g.id, settimana: scorsa, titolari: [P(c[0]), P(c[1]), P(c[2])], riserva: P(c[3]), capitano: P(c[0]) }
  })

  // qualche evento già successo (fino a oggi)
  const eventi: Evento[] = []
  const voti: Voto[] = []
  const inizio = new Date(scorsa + 'T00:00:00Z').getTime()
  const adesso = Date.now()
  let seme = 7
  const rnd = (n: number) => ((seme = (seme * 9301 + 49297) % 233280), Math.floor((seme / 233280) * n))
  for (let t = inizio + 8.5 * 3600e3; t < adesso; t += 5.5 * 3600e3) {
    const r = roma(new Date(t))
    if (r.wd > 6 || r.min < 8 * 60 || r.min > 13 * 60) continue
    const e: Evento = {
      id: uid(), prof_id: P(rnd(10)), regola_id: regole[rnd(regole.length)].id,
      quando: new Date(t).toISOString(), autore: giocatori[1 + rnd(7)].id, nota: '',
      stato: adesso - t > 2 * 86400e3 ? 'valido' : 'proposto',
    }
    eventi.push(e)
    if (e.stato === 'proposto') {
      for (const g of giocatori.slice(1, 1 + rnd(4))) if (g.id !== e.autore) voti.push({ evento_id: e.id, giocatore_id: g.id, valore: 1 })
    }
  }

  return {
    lega: { nome: 'Fanta2H demo', codice: CODICE_DEMO, budget: 16, titolari: 3, voti_necessari: 3, approva_da_soli: true, iscrizioni: true },
    giocatori, pin: {}, prof, regole, orario, formazioni, eventi, voti, me: null,
  }
}

export function creaDemo(): Api {
  let s: Stato
  try {
    s = JSON.parse(localStorage.getItem(CHIAVE) ?? '') as Stato
    if (!s?.lega) throw 0
    s.lega.approva_da_soli ??= true
    s.lega.iscrizioni ??= true
  } catch {
    s = iniziale()
  }
  const ascoltatori = new Set<() => void>()
  const salva = () => {
    localStorage.setItem(CHIAVE, JSON.stringify(s))
    setTimeout(() => ascoltatori.forEach((f) => f()), 0)
  }
  salva()
  const pausa = () => new Promise((r) => setTimeout(r, 120))
  const io = () => {
    const g = s.giocatori.find((x) => x.id === s.me)
    if (!g) throw new Error('Sessione scaduta')
    return g
  }
  const admin = () => {
    if (!['presidente', 'admin'].includes(io().ruolo)) throw new Error('Solo l’admin può farlo')
  }
  const confermaAutomatica = (evento_id: string) => {
    const e = s.eventi.find((x) => x.id === evento_id)
    if (e?.stato === 'proposto' && confermato(e, s.voti, s.lega)) e.stato = 'valido'
  }
  const codiceOk = (c: string) => c.trim().toUpperCase() === s.lega.codice

  return {
    modo: 'demo',
    async sessione() {
      return !!s.me && s.giocatori.some((g) => g.id === s.me)
    },
    async nomi(codice) {
      await pausa()
      if (!codiceOk(codice)) return []
      return s.giocatori
        .map((g) => ({ id: g.id, nome: g.nome, registrato: !!s.pin[g.id] }))
        .sort((a, b) => a.nome.localeCompare(b.nome))
    },
    async entra(codice, id, pin, nuovo) {
      await pausa()
      if (!codiceOk(codice)) throw new Error('Codice della classe sbagliato')
      if (nuovo) {
        if (!s.lega.iscrizioni) throw new Error('Le iscrizioni sono chiuse: chiedi all’admin di riaprirle')
        if (s.pin[id]) throw new Error('Questo nome ha già un PIN')
        s.pin[id] = pin
        const g = s.giocatori.find((x) => x.id === id)
        if (g) g.user_id = 'demo-' + id
      } else if (s.pin[id] !== pin) throw new Error('PIN sbagliato')
      s.me = id
      salva()
    },
    async esci() {
      s.me = null
      salva()
    },
    async carica(): Promise<Dati> {
      const me = io()
      const o = oggi()
      return structuredClone({
        lega: s.lega, giocatori: s.giocatori, prof: s.prof, regole: s.regole, orario: s.orario,
        formazioni: s.formazioni.filter((f) => f.giocatore_id === me.id || f.settimana <= o),
        eventi: [...s.eventi].sort((a, b) => b.quando.localeCompare(a.quando)), voti: s.voti, me,
        pronte: [...new Set(s.formazioni.filter((f) => f.settimana > o).map((f) => f.giocatore_id))],
      })
    },
    ascolta(cb) {
      ascoltatori.add(cb)
      return () => ascoltatori.delete(cb)
    },

    async salvaFormazione(f) {
      await pausa()
      const me = io()
      const aperta = s.lega.mercato === oggi() ? settimanaCorrente() : settimanaProssima()
      if (f.settimana < aperta) throw new Error('Questa settimana è già bloccata')
      if (lunedi(f.settimana) !== f.settimana) throw new Error('La settimana deve iniziare di lunedì')
      const costo = [...f.titolari, f.riserva].filter(Boolean).reduce((t, id) => t + (s.prof.find((p) => p.id === id)?.costo ?? 0), 0)
      if (costo > s.lega.budget) throw new Error(`Sfori il budget: ${costo} crediti su ${s.lega.budget}`)
      s.formazioni = s.formazioni.filter((x) => !(x.giocatore_id === me.id && x.settimana >= f.settimana))
      s.formazioni.push({ ...f, giocatore_id: me.id })
      salva()
    },
    async segnala(prof_id, regola_id, nota) {
      await pausa()
      const me = io()
      const stato = me.ruolo === 'presidente' ? 'valido' : 'proposto'
      s.eventi.push({ id: uid(), prof_id, regola_id, nota, autore: me.id, quando: new Date().toISOString(), stato })
      salva()
    },
    async vota(evento_id, valore) {
      const me = io()
      const e = s.eventi.find((x) => x.id === evento_id)
      if (e?.autore === me.id) throw new Error('Non puoi votare un evento tuo')
      s.voti = s.voti.filter((v) => !(v.evento_id === evento_id && v.giocatore_id === me.id))
      if (valore !== 0) s.voti.push({ evento_id, giocatore_id: me.id, valore })
      confermaAutomatica(evento_id)
      salva()
    },
    async riepilogo(giorno, voci) {
      await pausa()
      const me = io()
      const presidente = me.ruolo === 'presidente'
      for (const v of voci) {
        const e = eventoDelGiorno(s, giorno, v.prof, v.regola)
        if (!e) {
          const quando = inizioLezione(giorno, oreDelProf(s, giorno, v.prof)[0]).toISOString()
          s.eventi.push({ id: uid(), prof_id: v.prof, regola_id: v.regola, nota: '', autore: me.id, quando, stato: presidente ? 'valido' : 'proposto' })
        } else if (e.stato === 'valido') continue
        else if (presidente) e.stato = 'valido'
        else if (e.stato === 'proposto' && e.autore !== me.id) {
          s.voti = s.voti.filter((x) => !(x.evento_id === e.id && x.giocatore_id === me.id))
          s.voti.push({ evento_id: e.id, giocatore_id: me.id, valore: 1 })
          confermaAutomatica(e.id)
        }
      }
      salva()
    },
    async cambiaFoto(foto) {
      await pausa()
      const me = io()
      me.foto = foto ? await new Promise<string>((ok, ko) => {
        const r = new FileReader()
        r.onload = () => ok(r.result as string)
        r.onerror = () => ko(new Error('Non riesco a leggere la foto'))
        r.readAsDataURL(foto)
      }) : null
      salva()
    },
    async segnaDispositivo(d) {
      io().dispositivo = d
      salva()
    },
    async eliminaEvento(id) {
      const me = io()
      const e = s.eventi.find((x) => x.id === id)
      if (me.ruolo !== 'presidente' && !(e?.autore === me.id && e.stato === 'proposto')) throw new Error('Solo il presidente può farlo')
      s.eventi = s.eventi.filter((e) => e.id !== id)
      s.voti = s.voti.filter((v) => v.evento_id !== id)
      salva()
    },

    async decidi(evento_id, stato) {
      if (io().ruolo !== 'presidente') throw new Error('Solo il presidente approva le segnalazioni')
      const e = s.eventi.find((x) => x.id === evento_id)
      if (e) e.stato = stato
      salva()
    },
    async salvaLega(l) {
      admin()
      s.lega = { ...s.lega, ...l }
      salva()
    },
    async aggiungiGiocatore(nome) {
      admin()
      if (s.giocatori.some((g) => g.nome.toLowerCase() === nome.trim().toLowerCase())) throw new Error('C’è già un giocatore con questo nome')
      s.giocatori.push({ id: uid(), nome: nome.trim(), ruolo: 'giocatore', user_id: null })
      salva()
    },
    async modificaGiocatore(id, patch) {
      admin()
      s.giocatori = s.giocatori.map((g) => (g.id === id ? { ...g, ...patch } : g))
      salva()
    },
    async eliminaGiocatore(id) {
      admin()
      s.giocatori = s.giocatori.filter((g) => g.id !== id)
      s.formazioni = s.formazioni.filter((f) => f.giocatore_id !== id)
      salva()
    },
    async nuovoCodice() {
      s.lega = { ...s.lega, codice: Math.random().toString(16).slice(2, 12).toUpperCase() }
      salva()
    },
    async scollega(id) {
      admin()
      delete s.pin[id]
      s.giocatori = s.giocatori.map((g) => (g.id === id ? { ...g, user_id: null } : g))
      salva()
    },
    async togliFoto(id) {
      admin()
      s.giocatori = s.giocatori.map((g) => (g.id === id ? { ...g, foto: null } : g))
      salva()
    },
    async salvaProf(p) {
      admin()
      if (p.id) s.prof = s.prof.map((x) => (x.id === p.id ? { ...x, ...p } : x))
      else s.prof.push({ id: uid(), alias: '', soprannome: '', materia: '', costo: 1, colore: '#0a84ff', attivo: true, ordine: s.prof.length + 1, ...p })
      salva()
    },
    async eliminaProf(id) {
      admin()
      s.prof = s.prof.filter((p) => p.id !== id)
      s.eventi = s.eventi.filter((e) => e.prof_id !== id)
      salva()
    },
    async salvaRegola(r) {
      admin()
      if (r.id) s.regole = s.regole.map((x) => (x.id === r.id ? { ...x, ...r } : x))
      else s.regole.push({ id: uid(), nome: '', descrizione: '', punti: 10, frequenza: 'giorno', attiva: true, ...r })
      salva()
    },
    async eliminaRegola(id) {
      admin()
      s.regole = s.regole.filter((r) => r.id !== id)
      s.eventi = s.eventi.filter((e) => e.regola_id !== id)
      salva()
    },
  }
}
