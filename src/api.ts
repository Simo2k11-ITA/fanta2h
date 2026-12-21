import { createClient } from '@supabase/supabase-js'
import type { Api, Dati, Formazione, Giocatore, Lega, NomeLega, Prof, Regola, Slot, Evento, Voce, Voto } from './types'
import { creaDemo } from './demo'

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configurato = !!(URL && KEY)
/** Demo solo in locale e solo se il database non è configurato. */
export const demoPermessa = !configurato && ['localhost', '127.0.0.1'].includes(location.hostname)

export function creaApi(): Api | null {
  if (configurato) return creaSupabase(URL!, KEY!)
  if (demoPermessa) return creaDemo()
  return null
}

function traduci(msg: string): string {
  if (/Invalid login credentials/i.test(msg)) return 'Non sono riuscito a farti entrare: riprova'
  if (/giocatori_nome_key/.test(msg)) return 'C’è già un giocatore con questo nome'
  if (/row-level security|violates row level/i.test(msg)) return 'Non si può: permesso mancante o formazione già bloccata'
  if (/rate limit|too many/i.test(msg)) return 'Troppi tentativi: aspetta qualche minuto'
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Niente connessione'
  if (/signups not allowed/i.test(msg)) return 'Le registrazioni sono chiuse nelle impostazioni di Supabase'
  if (/email.*invalid|invalid.*email/i.test(msg)) return 'Supabase ha rifiutato l’email tecnica: avvisa l’admin'
  if (/Bucket not found|imposta_foto/i.test(msg)) return 'Le foto non sono ancora attive: l’admin deve rieseguire supabase/schema.sql'
  if (/too large|exceeded the maximum|mime type/i.test(msg)) return 'Questa foto non va bene: provane un’altra'
  return msg
}

function check<T extends { error: { message: string } | null }>(r: T): T {
  if (r.error) throw new Error(traduci(r.error.message))
  return r
}

/** Testo casuale non indovinabile (per l'email tecnica e la password provvisoria). */
function casuale(byte: number): string {
  return [...crypto.getRandomValues(new Uint8Array(byte))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function creaSupabase(url: string, key: string): Api {
  const sb = createClient(url, key, { auth: { persistSession: true, storageKey: 'fanta2h-auth' } })
  let mioId: string | null = null

  // se il database è di prima della foto profilo (colonna mancante) l'app funziona lo stesso
  // (e lo stesso per il dispositivo: si prova con meno colonne finché il database risponde)
  async function caricaGiocatori() {
    let r = await sb.from('giocatori').select('id,nome,ruolo,user_id,foto,dispositivo').order('nome')
    if (r.error && /dispositivo/.test(r.error.message))
      r = (await sb.from('giocatori').select('id,nome,ruolo,user_id,foto').order('nome')) as typeof r
    if (r.error && /foto/.test(r.error.message)) r = (await sb.from('giocatori').select('id,nome,ruolo,user_id').order('nome')) as typeof r
    return r
  }

  // idem per la giornata di mercato (colonna lega.mercato) e per l'approvazione automatica
  async function caricaLega() {
    let r = await sb.from('lega').select('nome,codice,budget,titolari,voti_necessari,mercato,approva_da_soli,iscrizioni').eq('id', 1).single()
    if (r.error && /iscrizioni/.test(r.error.message))
      r = (await sb.from('lega').select('nome,codice,budget,titolari,voti_necessari,mercato,approva_da_soli').eq('id', 1).single()) as typeof r
    if (r.error && /approva_da_soli/.test(r.error.message))
      r = (await sb.from('lega').select('nome,codice,budget,titolari,voti_necessari,mercato').eq('id', 1).single()) as typeof r
    if (r.error && /mercato/.test(r.error.message))
      return sb.from('lega').select('nome,codice,budget,titolari,voti_necessari').eq('id', 1).single()
    return r
  }

  async function utente() {
    const { data } = await sb.auth.getSession()
    return data.session?.user ?? null
  }

  return {
    modo: 'supabase',

    async sessione() {
      const u = await utente()
      if (!u) return false
      const r = await sb.from('giocatori').select('id').eq('user_id', u.id).maybeSingle()
      if (r.error) return true // offline: riproviamo dopo
      if (!r.data) {
        await sb.auth.signOut() // nome scollegato dall'admin
        return false
      }
      mioId = r.data.id
      return true
    },

    async nomi(codice) {
      const r = check(await sb.rpc('nomi_lega', { p_codice: codice }))
      return (r.data ?? []) as NomeLega[]
    },

    async entra(codice, id, pin, nuovo) {
      if (!nuovo) {
        // il PIN lo controlla il database (che blocca dopo troppi errori) e dà una password valida solo adesso
        const r = check(await sb.rpc('entra_pin', { p_codice: codice, p_id: id, p_pin: pin }))
        const a = r.data as { errore?: string; email?: string; password?: string }
        if (a.errore || !a.email || !a.password) throw new Error(a.errore ?? 'Non sono riuscito a farti entrare: riprova')
        const s = await sb.auth.signInWithPassword({ email: a.email, password: a.password })
        if (s.error) throw new Error(traduci(s.error.message))
        mioId = id
        return
      }
      const s = await sb.auth.signUp({ email: `g${casuale(16)}@fanta2h.app`, password: casuale(32) })
      if (s.error) throw new Error(traduci(s.error.message))
      if (!s.data.session) throw new Error('In Supabase va spenta la conferma email (Authentication → Email)')
      const r = await sb.rpc('attiva_pin', { p_codice: codice, p_id: id, p_pin: pin })
      const errore = r.error ? traduci(r.error.message) : (r.data as string | null)
      if (errore) {
        await sb.auth.signOut()
        throw new Error(errore)
      }
      mioId = id
    },

    async esci() {
      await sb.auth.signOut()
      mioId = null
    },

    async carica() {
      const u = await utente()
      const [lega, giocatori, prof, regole, orario, formazioni, eventi, voti, pronte] = await Promise.all([
        caricaLega(),
        caricaGiocatori(),
        sb.from('prof').select('*').order('ordine').order('alias'),
        sb.from('regole').select('*').order('punti', { ascending: false }),
        sb.from('orario').select('*'),
        sb.from('formazioni').select('giocatore_id,settimana,titolari,riserva,capitano'),
        sb.from('eventi').select('*').order('quando', { ascending: false }).limit(3000),
        sb.from('voti').select('*'),
        sb.rpc('squadre_pronte'), // se il database non è aggiornato dà errore: pazienza, lista vuota
      ])
      for (const r of [lega, giocatori, prof, regole, orario, formazioni, eventi, voti]) check(r)
      const gs = giocatori.data as Giocatore[]
      const me = gs.find((g) => g.user_id === u?.id)
      if (!me) throw new Error('Sessione scaduta')
      mioId = me.id
      return {
        lega: lega.data as Lega,
        giocatori: gs,
        prof: prof.data as Prof[],
        regole: regole.data as Regola[],
        orario: orario.data as Slot[],
        formazioni: formazioni.data as Formazione[],
        eventi: eventi.data as Evento[],
        voti: voti.data as Voto[],
        me,
        pronte: pronte.error ? [] : ((pronte.data ?? []) as string[]),
      } satisfies Dati
    },

    ascolta(cb) {
      let t: ReturnType<typeof setTimeout> | undefined
      const ch = sb
        .channel('fanta2h')
        .on('postgres_changes', { event: '*', schema: 'public' }, () => {
          clearTimeout(t)
          t = setTimeout(cb, 300)
        })
        .subscribe()
      return () => {
        clearTimeout(t)
        sb.removeChannel(ch)
      }
    },

    async salvaFormazione(f) {
      check(await sb.from('formazioni').upsert({ ...f, giocatore_id: mioId }))
      // quella appena salvata è la più recente: via eventuali squadre già fatte per le settimane dopo
      check(await sb.from('formazioni').delete().eq('giocatore_id', mioId).gt('settimana', f.settimana))
    },
    async segnala(prof_id, regola_id, nota) {
      check(await sb.from('eventi').insert({ prof_id, regola_id, nota, autore: mioId }))
    },
    async riepilogo(giorno: string, voci: Voce[]) {
      check(await sb.rpc('riepilogo', { p_giorno: giorno, p_voci: voci }))
    },
    async vota(evento_id, valore) {
      if (valore === 0) check(await sb.from('voti').delete().match({ evento_id, giocatore_id: mioId }))
      else check(await sb.from('voti').upsert({ evento_id, giocatore_id: mioId, valore }))
    },
    async eliminaEvento(id) {
      check(await sb.from('eventi').delete().eq('id', id))
    },
    async cambiaFoto(foto) {
      if (!mioId) throw new Error('Sessione scaduta')
      const file = `${mioId}.jpg`
      const bucket = sb.storage.from('foto')
      if (foto) {
        check(await bucket.upload(file, foto, { upsert: true, contentType: 'image/jpeg', cacheControl: '31536000' }))
        // ?v= cambia a ogni foto nuova, così nessuno vede quella vecchia dalla cache
        check(await sb.rpc('imposta_foto', { p_url: `${bucket.getPublicUrl(file).data.publicUrl}?v=${Date.now()}` }))
      } else {
        check(await sb.rpc('imposta_foto', { p_url: null }))
        await bucket.remove([file])
      }
    },

    async segnaDispositivo(d) {
      await sb.rpc('segna_dispositivo', { p: d }) // se il database è vecchio non importa
    },

    async decidi(evento_id, stato) {
      check(await sb.from('eventi').update({ stato }).eq('id', evento_id))
    },
    async salvaLega(l) {
      check(await sb.from('lega').update(l).eq('id', 1))
    },
    async nuovoCodice() {
      check(await sb.rpc('nuovo_codice'))
    },
    async aggiungiGiocatore(nome) {
      check(await sb.from('giocatori').insert({ nome: nome.trim() }))
    },
    async modificaGiocatore(id, patch) {
      check(await sb.from('giocatori').update(patch).eq('id', id))
    },
    async eliminaGiocatore(id) {
      check(await sb.from('giocatori').delete().eq('id', id))
    },
    async scollega(id) {
      check(await sb.rpc('scollega', { p_id: id }))
    },
    async togliFoto(id) {
      check(await sb.from('giocatori').update({ foto: null }).eq('id', id))
      await sb.storage.from('foto').remove([`${id}.jpg`])
    },
    async salvaProf(p) {
      const { id, ...resto } = p
      if (id) check(await sb.from('prof').update(resto).eq('id', id))
      else check(await sb.from('prof').insert(resto))
    },
    async eliminaProf(id) {
      check(await sb.from('prof').delete().eq('id', id))
    },
    async salvaRegola(r) {
      const { id, ...resto } = r
      if (id) check(await sb.from('regole').update(resto).eq('id', id))
      else check(await sb.from('regole').insert(resto))
    },
    async eliminaRegola(id) {
      check(await sb.from('regole').delete().eq('id', id))
    },
  }
}
