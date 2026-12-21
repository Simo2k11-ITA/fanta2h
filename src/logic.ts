import type { Dati, Evento, Formazione, Frequenza, Lega, Prof, Regola, Voto } from './types'

// ───────── Tempo (sempre ora di Roma) ─────────

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Rome',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export interface Roma {
  data: string // YYYY-MM-DD
  wd: number // 1 = lunedì … 7 = domenica
  min: number // minuti dalla mezzanotte
}

export function roma(d: Date = new Date()): Roma {
  const p: Record<string, string> = {}
  for (const x of fmt.formatToParts(d)) p[x.type] = x.value
  const data = `${p.year}-${p.month}-${p.day}`
  const wd = ((new Date(data + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1
  return { data, wd, min: Number(p.hour) * 60 + Number(p.minute) }
}

export function addGiorni(s: string, n: number): string {
  const d = new Date(s + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function lunedi(s: string): string {
  const wd = (new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7
  return addGiorni(s, -wd)
}

export const oggi = () => roma().data
export const settimanaCorrente = () => lunedi(oggi())
export const settimanaProssima = () => addGiorni(settimanaCorrente(), 7)

/** Oggi è giornata di mercato: la squadra si cambia anche per la settimana in corso (fino alle 23:59). */
export const mercatoAperto = (l: { mercato?: string | null }) => !!l.mercato && l.mercato === oggi()
/** La settimana per cui salvi la squadra adesso: quella in corso nel giorno di mercato, se no la prossima. */
export const settimanaDaSchierare = (l: { mercato?: string | null }) =>
  mercatoAperto(l) ? settimanaCorrente() : settimanaProssima()

const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']
export const GIORNI = ['', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']

export function dataBreve(s: string): string {
  const [, m, d] = s.split('-').map(Number)
  return `${d} ${MESI[m - 1]}`
}

export function etichettaSettimana(lun: string): string {
  return `${dataBreve(lun)} – ${dataBreve(addGiorni(lun, 6))}`
}

export function quandoFa(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 60000
  if (diff < 1) return 'adesso'
  if (diff < 60) return `${Math.floor(diff)} min fa`
  const r = roma(new Date(iso))
  const ora = `${Math.floor(r.min / 60)}:${String(r.min % 60).padStart(2, '0')}`
  const o = oggi()
  if (r.data === o) return `oggi ${ora}`
  if (r.data === addGiorni(o, -1)) return `ieri ${ora}`
  return `${dataBreve(r.data)} ${ora}`
}

// ───────── Orario delle lezioni ─────────

export const ORE = [
  { n: 1, inizio: 8 * 60, label: '8:00' },
  { n: 2, inizio: 9 * 60, label: '9:00' },
  { n: 3, inizio: 9 * 60 + 55, label: '9:55' },
  { n: 4, inizio: 11 * 60 + 5, label: '11:05' },
  { n: 5, inizio: 12 * 60, label: '12:00' },
  { n: 6, inizio: 13 * 60, label: '13:00' },
]
const FINE_GIORNATA = 14 * 60

export function oraDa(min: number): number | null {
  if (min < ORE[0].inizio || min >= FINE_GIORNATA) return null
  let n = 1
  for (const o of ORE) if (min >= o.inizio) n = o.n
  return n
}

/** I prof in classe adesso (dall'orario della 2H). */
export function inClasse(d: Dati, quando: Date = new Date()): { ora: number; prof: Prof[] } | null {
  const r = roma(quando)
  const ora = oraDa(r.min)
  if (!ora || r.wd > 6) return null
  const slot = d.orario.find((s) => s.giorno === r.wd && s.ora === ora)
  if (!slot || slot.prof_ids.length === 0) return null
  const prof = slot.prof_ids.map((id) => d.prof.find((p) => p.id === id)).filter(Boolean) as Prof[]
  return prof.length ? { ora, prof } : null
}

/** I prof che la classe ha in un certo giorno (1 = lun). */
export function profDelGiorno(d: Dati, giorno: number): Set<string> {
  return new Set(d.orario.filter((s) => s.giorno === giorno).flatMap((s) => s.prof_ids))
}

// ───────── Eventi e punti ─────────

export function voti(e: Evento, tutti: Voto[]) {
  let up = 0
  let down = 0
  for (const v of tutti) if (v.evento_id === e.id) v.valore === 1 ? up++ : down++
  return { up, down }
}

/** Un evento vale se l'ha approvato il presidente (le sue segnalazioni valgono subito) o l'hanno confermato abbastanza compagni. */
export function eValido(e: Evento): boolean {
  return e.stato === 'valido'
}

/** Chiave del "periodo" in cui una regola può valere una sola volta per prof. */
export function periodo(freq: Frequenza, quando: Date, id: string): string {
  const r = roma(quando)
  switch (freq) {
    case 'lezione':
      return `${r.data}#${oraDa(r.min) ?? 'h' + Math.floor(r.min / 60)}`
    case 'giorno':
      return r.data
    case 'settimana':
      return lunedi(r.data)
    default:
      return id
  }
}

export interface Contato {
  evento: Evento
  punti: number
  settimana: string
}

/** Gli eventi validi che contano davvero (rispettando la frequenza massima). */
export function eventiContati(d: Dati): Contato[] {
  const regole = new Map(d.regole.map((r) => [r.id, r]))
  const visti = new Set<string>()
  const out: Contato[] = []
  const validi = d.eventi
    .filter(eValido)
    .sort((a, b) => a.quando.localeCompare(b.quando))
  for (const e of validi) {
    const r = regole.get(e.regola_id)
    if (!r) continue
    const q = new Date(e.quando)
    const k = `${e.prof_id}|${e.regola_id}|${periodo(r.frequenza, q, e.id)}`
    if (visti.has(k)) continue
    visti.add(k)
    out.push({ evento: e, punti: r.punti, settimana: lunedi(roma(q).data) })
  }
  return out
}

export interface Rendimento {
  punti: number
  n: number
}

/** Punti di ogni prof in una settimana. */
export function rendimenti(contati: Contato[], settimana: string): Map<string, Rendimento> {
  const m = new Map<string, Rendimento>()
  for (const c of contati) {
    if (c.settimana !== settimana) continue
    const x = m.get(c.evento.prof_id) ?? { punti: 0, n: 0 }
    x.punti += c.punti
    x.n++
    m.set(c.evento.prof_id, x)
  }
  return m
}

/** La formazione valida in una settimana: l'ultima salvata fino a quella settimana. */
export function formazioneDi(d: Dati, giocatore: string, settimana: string): Formazione | null {
  let best: Formazione | null = null
  for (const f of d.formazioni) {
    if (f.giocatore_id !== giocatore || f.settimana > settimana) continue
    if (!best || f.settimana > best.settimana) best = f
  }
  return best
}

export interface Riga {
  prof_id: string
  punti: number // già moltiplicati per il capitano (×2) o dimezzati per la riserva
  base: number
  ruolo: 'titolare' | 'riserva'
  gioca: boolean
  capitano: boolean
}

/** Punti della riserva quando entra: la metà, senza decimali (25 → 12, −15 → −7). */
export const puntiRiserva = (base: number) => Math.trunc(base / 2) || 0

/** Punteggio di una formazione: capitano ×2, la riserva entra per il primo titolare a secco e prende metà punti. */
export function punteggio(f: Formazione | null, rend: Map<string, Rendimento>) {
  if (!f) return { totale: 0, righe: [] as Riga[] }
  const r = (id: string) => rend.get(id) ?? { punti: 0, n: 0 }
  let fuori: string | null = null
  if (f.riserva && r(f.riserva).n > 0) fuori = f.titolari.find((t) => r(t).n === 0) ?? null
  const righe: Riga[] = f.titolari.map((id) => {
    const gioca = id !== fuori
    const cap = id === f.capitano
    const base = r(id).punti
    return { prof_id: id, base, punti: gioca ? base * (cap ? 2 : 1) : 0, ruolo: 'titolare', gioca, capitano: cap }
  })
  if (f.riserva) {
    const base = r(f.riserva).punti
    righe.push({ prof_id: f.riserva, base, punti: fuori ? puntiRiserva(base) : 0, ruolo: 'riserva', gioca: !!fuori, capitano: false })
  }
  return { totale: righe.reduce((s, x) => s + x.punti, 0), righe }
}

export interface Posto {
  id: string
  nome: string
  punti: number
  prima: number // posizione la settimana scorsa (generale), 0 se non c'era
}

export function classificaSettimana(d: Dati, settimana: string, contati = eventiContati(d)): Posto[] {
  const rend = rendimenti(contati, settimana)
  return d.giocatori
    .map((g) => ({ id: g.id, nome: g.nome, punti: punteggio(formazioneDi(d, g.id, settimana), rend).totale, prima: 0 }))
    .sort((a, b) => b.punti - a.punti || a.nome.localeCompare(b.nome))
}

export function primaSettimana(d: Dati): string | null {
  let m: string | null = null
  for (const f of d.formazioni) if (!m || f.settimana < m) m = f.settimana
  return m
}

export function classificaGenerale(d: Dati, contati = eventiContati(d)): Posto[] {
  const fine = settimanaCorrente()
  const tot = new Map<string, number>()
  const primaTot = new Map<string, number>()
  const inizio = primaSettimana(d)
  if (inizio) {
    for (let w = inizio; w <= fine; w = addGiorni(w, 7)) {
      const rend = rendimenti(contati, w)
      for (const g of d.giocatori) {
        const p = punteggio(formazioneDi(d, g.id, w), rend).totale
        tot.set(g.id, (tot.get(g.id) ?? 0) + p)
        if (w < fine) primaTot.set(g.id, (primaTot.get(g.id) ?? 0) + p)
      }
    }
  }
  const ordina = (m: Map<string, number>) =>
    [...d.giocatori].sort((a, b) => (m.get(b.id) ?? 0) - (m.get(a.id) ?? 0) || a.nome.localeCompare(b.nome))
  const prima = new Map(ordina(primaTot).map((g, i) => [g.id, i + 1]))
  return ordina(tot).map((g) => ({
    id: g.id,
    nome: g.nome,
    punti: tot.get(g.id) ?? 0,
    prima: primaTot.size ? prima.get(g.id) ?? 0 : 0,
  }))
}

/** C'è già un evento uguale (stesso prof, regola e periodo) non rifiutato? */
export function giaSegnalato(d: Dati, prof_id: string, regola_id: string, quando = new Date()): Evento | null {
  const r = d.regole.find((x) => x.id === regola_id)
  if (!r || r.frequenza === 'illimitato') return null
  const k = periodo(r.frequenza, quando, '')
  return (
    d.eventi.find(
      (e) =>
        e.prof_id === prof_id &&
        e.regola_id === regola_id &&
        e.stato !== 'rifiutato' &&
        periodo(r.frequenza, new Date(e.quando), e.id) === k,
    ) ?? null
  )
}

export const sonoAdmin = (d: Dati) => d.me.ruolo === 'presidente' || d.me.ruolo === 'admin'
/** Il presidente approva e rifiuta le segnalazioni. */
export const sonoPresidente = (d: Dati) => d.me.ruolo === 'presidente'
/** Nome di chi approva, da mostrare nei testi. */
export function chiApprova(d: Dati): string {
  const p = d.giocatori.find((g) => g.ruolo === 'presidente')
  return p ? primoNome(p.nome) : 'il presidente'
}

/** Quante persone dicono che è successo: chi l'ha segnalato + i 👍. */
export const conferme = (e: Evento, tutti: Voto[]) => voti(e, tutti).up + (e.autore ? 1 : 0)

/** Abbastanza conferme e nessun 👎: vale senza aspettare il presidente (nel database: conferma_automatica). */
export function confermato(e: Evento, tutti: Voto[], l: Lega): boolean {
  return !!l.approva_da_soli && voti(e, tutti).down === 0 && conferme(e, tutti) >= l.voti_necessari
}

/** Come fa a valere la segnalazione di un giocatore: "la approva Anna" o "la confermate in 3". */
export function quandoVale(d: Dati): string {
  const chi = `la approva ${chiApprova(d)}`
  return d.lega.approva_da_soli ? `la confermate in ${d.lega.voti_necessari} (senza 👎) o ${chi}` : chi
}

// ───────── Riepilogo di fine giornata ─────────

/** Le ore di lezione di un prof in un certo giorno ('YYYY-MM-DD'), in ordine. */
export function oreDelProf(d: Pick<Dati, 'orario'>, giorno: string, prof_id: string): number[] {
  const wd = giornoSettimana(giorno)
  return d.orario.filter((s) => s.giorno === wd && s.prof_ids.includes(prof_id)).map((s) => s.ora).sort((a, b) => a - b)
}

const giornoSettimana = (s: string) => ((new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1

/** L'istante in cui inizia una lezione (ora di Roma, estiva o solare). */
export function inizioLezione(giorno: string, ora: number): Date {
  const min = ORE[ora - 1].inizio
  const utc = new Date(giorno + 'T00:00:00Z').getTime() + min * 60000
  return new Date(utc - (roma(new Date(utc)).min - min) * 60000)
}

/**
 * Il giorno di cui fare il riepilogo: oggi se le lezioni sono finite, se no l'ultimo giorno
 * di scuola di questa settimana (la settimana scorsa è chiusa). null = niente da riepilogare.
 */
export function giornoRiepilogo(d: Pick<Dati, 'orario'>, quando: Date = new Date()): string | null {
  const r = roma(quando)
  for (let wd = r.wd; wd >= 1; wd--) {
    const ultima = Math.max(0, ...d.orario.filter((s) => s.giorno === wd && s.prof_ids.length).map((s) => s.ora))
    if (!ultima) continue
    if (wd === r.wd && r.min < (ORE[ultima]?.inizio ?? FINE_GIORNATA)) continue
    return addGiorni(r.data, wd - r.wd)
  }
  return null
}

/** I prof di quel giorno, nell'ordine delle lezioni. */
export function profRiepilogo(d: Dati, giorno: string): { prof: Prof; ore: number[] }[] {
  return d.prof
    .filter((p) => p.attivo)
    .map((prof) => ({ prof, ore: oreDelProf(d, giorno, prof.id) }))
    .filter((x) => x.ore.length)
    .sort((a, b) => a.ore[0] - b.ore[0])
}

const PRIORITA = { valido: 0, proposto: 1, rifiutato: 2 }

/**
 * Lo stesso evento già segnalato quel giorno (o in quella settimana, per le regole settimanali).
 * Nel riepilogo una regola "a lezione" conta una volta sola al giorno: nessuno ricorda in quale delle due ore.
 */
export function eventoDelGiorno(d: Pick<Dati, 'eventi' | 'regole'>, giorno: string, prof_id: string, regola_id: string): Evento | null {
  const settimanale = d.regole.find((r) => r.id === regola_id)?.frequenza === 'settimana'
  const trovati = d.eventi.filter((e) => {
    if (e.prof_id !== prof_id || e.regola_id !== regola_id) return false
    const data = roma(new Date(e.quando)).data
    return settimanale ? lunedi(data) === lunedi(giorno) : data === giorno
  })
  return trovati.sort((a, b) => PRIORITA[a.stato] - PRIORITA[b.stato] || a.quando.localeCompare(b.quando))[0] ?? null
}

/** Le regole da proporre per un prof: prima quelle che gli capitano più spesso, poi le più comuni in generale. */
export function regolePerProf(d: Dati, prof_id: string): Regola[] {
  const sue = new Map<string, number>()
  const tutte = new Map<string, number>()
  for (const e of d.eventi) {
    if (e.stato === 'rifiutato') continue
    tutte.set(e.regola_id, (tutte.get(e.regola_id) ?? 0) + 1)
    if (e.prof_id === prof_id) sue.set(e.regola_id, (sue.get(e.regola_id) ?? 0) + 1)
  }
  const n = (m: Map<string, number>, r: Regola) => m.get(r.id) ?? 0
  return d.regole
    .filter((r) => r.attiva)
    .sort((a, b) => n(sue, b) - n(sue, a) || n(tutte, b) - n(tutte, a) || Math.abs(a.punti) - Math.abs(b.punti))
}

export const FREQUENZE: { v: Frequenza; label: string; breve: string }[] = [
  { v: 'lezione', label: '1 volta a lezione', breve: 'a lezione' },
  { v: 'giorno', label: '1 volta al giorno', breve: 'al giorno' },
  { v: 'settimana', label: '1 volta a settimana', breve: 'a settimana' },
  { v: 'illimitato', label: 'Senza limite', breve: 'sempre' },
]

export const segno = (n: number) => (n > 0 ? `+${n}` : `${n}`)

export const nomeProf = (p: Prof | undefined) => (p ? p.alias : '—')

export function iniziali(nome: string): string {
  const parti = nome.trim().split(/\s+/)
  return ((parti[0]?.[0] ?? '') + (parti.length > 1 ? parti[parti.length - 1][0] : '')).toUpperCase()
}

export function primoNome(nome: string): string {
  return nome.trim().split(/\s+/)[0]
}
