import type { Dispositivo } from './piattaforma'
export type Ruolo = 'presidente' | 'admin' | 'giocatore'
export type Frequenza = 'lezione' | 'giorno' | 'settimana' | 'illimitato'
export type StatoEvento = 'proposto' | 'valido' | 'rifiutato'

export interface Lega {
  nome: string
  codice: string
  budget: number
  titolari: number
  voti_necessari: number
  /** Giornata di mercato ('YYYY-MM-DD'): in quel giorno si cambia anche la squadra della settimana in corso. */
  mercato?: string | null
  /** Vale da sola con `voti_necessari` conferme e nessun 👎. Manca se il database non è aggiornato (e allora niente riepilogo). */
  approva_da_soli?: boolean
  /** Spento: i nomi liberi non possono scegliere un PIN. Manca se il database non è aggiornato. */
  iscrizioni?: boolean
}

export interface Giocatore {
  id: string
  nome: string
  ruolo: Ruolo
  user_id: string | null
  /** URL della foto profilo, se l'ha messa */
  foto?: string | null
  /** Da dove è entrato l'ultima volta: app Android, app iPhone o browser */
  dispositivo?: Dispositivo | null
}

export interface Prof {
  id: string
  alias: string
  soprannome: string
  materia: string
  costo: number
  colore: string
  attivo: boolean
  ordine: number
}

export interface Regola {
  id: string
  nome: string
  descrizione: string
  punti: number
  frequenza: Frequenza
  attiva: boolean
}

export interface Slot {
  giorno: number
  ora: number
  prof_ids: string[]
}

export interface Formazione {
  giocatore_id: string
  settimana: string // lunedì, 'YYYY-MM-DD'
  titolari: string[]
  riserva: string | null
  capitano: string
}

export interface Evento {
  id: string
  prof_id: string
  regola_id: string
  quando: string // ISO
  autore: string | null
  nota: string
  stato: StatoEvento
}

/** Una cosa successa, nel riepilogo di fine giornata. */
export interface Voce {
  prof: string
  regola: string
}

export interface Voto {
  evento_id: string
  giocatore_id: string
  valore: 1 | -1
}

export interface Dati {
  lega: Lega
  giocatori: Giocatore[]
  prof: Prof[]
  regole: Regola[]
  orario: Slot[]
  formazioni: Formazione[]
  eventi: Evento[]
  voti: Voto[]
  me: Giocatore
  /** Chi ha già fatto la squadra per la prossima settimana (i prof degli altri si vedono da lunedì). */
  pronte: string[]
}

export interface NomeLega {
  id: string
  nome: string
  registrato: boolean
}

export interface Api {
  modo: 'demo' | 'supabase'
  sessione(): Promise<boolean>
  nomi(codice: string): Promise<NomeLega[]>
  entra(codice: string, id: string, pin: string, nuovo: boolean): Promise<void>
  esci(): Promise<void>
  carica(): Promise<Dati>
  ascolta(cb: () => void): () => void

  salvaFormazione(f: Omit<Formazione, 'giocatore_id'>): Promise<void>
  segnala(prof_id: string, regola_id: string, nota: string): Promise<void>
  /** Riepilogo di fine giornata: crea gli eventi o conferma quelli già segnalati dai compagni. */
  riepilogo(giorno: string, voci: Voce[]): Promise<void>
  vota(evento_id: string, valore: 1 | -1 | 0): Promise<void>
  eliminaEvento(id: string): Promise<void>
  /** La tua foto profilo (JPEG già rimpicciolito); null per toglierla. */
  cambiaFoto(foto: Blob | null): Promise<void>
  /** Ricorda da dove stai usando l'app (app Android, app iPhone, browser). */
  segnaDispositivo(d: Dispositivo): Promise<void>

  // solo admin
  decidi(evento_id: string, stato: StatoEvento): Promise<void>
  salvaLega(l: Partial<Lega>): Promise<void>
  /** Solo il presidente: il link d'invito vecchio smette di funzionare. */
  nuovoCodice(): Promise<void>
  aggiungiGiocatore(nome: string): Promise<void>
  modificaGiocatore(id: string, patch: Partial<Pick<Giocatore, 'nome' | 'ruolo'>>): Promise<void>
  eliminaGiocatore(id: string): Promise<void>
  scollega(id: string): Promise<void>
  togliFoto(id: string): Promise<void>
  salvaProf(p: Partial<Prof>): Promise<void>
  eliminaProf(id: string): Promise<void>
  salvaRegola(r: Partial<Regola>): Promise<void>
  eliminaRegola(id: string): Promise<void>
}
