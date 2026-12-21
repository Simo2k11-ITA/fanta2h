# Fanta2H

Il fantaprof di classe: su iPhone si apre dal link e si aggiunge alla schermata Home; su Android c'è l'app da installare (`fanta2h.apk`). In entrambi i casi è lo stesso sito, quindi ogni modifica arriva subito a tutti.

- **Oggi**: i tuoi punti, chi è in classe adesso, gli eventi da approvare.
- **Squadra**: tocchi i prof (al massimo 16 crediti, anche meno), scegli il capitano ⭐, salvi.
  Di solito vale dal lunedì dopo; nella **giornata di mercato** (l'admin la apre nelle impostazioni della lega, "Mercato aperto oggi") si cambia anche la squadra della settimana in corso, fino alle 23:59.
- **Classifica**: settimana e generale.
- **＋**: segnali un evento in tre tocchi (prof → cosa è successo → invia). Le segnalazioni del **presidente** valgono subito; quelle degli altri quando le approva il presidente, oppure da sole quando le confermano in 3 (chi segnala + i 👍) senza nessun 👎. L'approvazione automatica si spegne, e il numero si cambia, nelle impostazioni della lega.
- **Riepilogo di fine giornata**: finite le lezioni, in Oggi compare "Com'è andata oggi?". Per ogni prof del giorno si toccano le cose successe; le risposte uguali dei compagni si sommano come conferme e l'evento finisce all'ora della lezione. Si può fare fino alla domenica per i giorni della settimana in corso (viene proposto l'ultimo giorno di scuola).
- Il **profilo** (in alto a destra): ognuno mette la sua **foto profilo** (tocca l'avatar); all'admin serve anche per invitare e per gestire regole, prof e giocatori (e togliere una foto non adatta).

Ogni compagno entra con **nome + PIN di 4 cifre** scelto al primo accesso. L'admin crea l'elenco dei nomi e può resettare un PIN dimenticato.

## Mettere online (una volta sola)

1. Crea un progetto gratuito su [supabase.com](https://supabase.com) (regione Europa).
2. **Authentication → Sign In / Providers → Email**: lascia attivo Email, **spegni "Confirm email"**.
3. **SQL Editor**: incolla ed esegui `supabase/schema.sql`. Poi esegui il file con i dati della tua classe (prof, regole, orario, nomi: il primo nome con `ruolo = 'presidente'`). Il file con i dati veri resta sul tuo computer: i file `*.private.sql` non vanno su GitHub.
4. **Project Settings → API**: copia *Project URL* e *anon public key*, poi:
   ```bash
   gh variable set VITE_SUPABASE_URL --body "https://xxxx.supabase.co"
   gh variable set VITE_SUPABASE_ANON_KEY --body "eyJ..."
   gh workflow run "Pubblica su GitHub Pages"
   ```
5. Il link da mandare è `https://<utente>.github.io/fanta2h/#c=CODICE` (il codice è in `select codice from lega;` e nell'app, nel profilo).

### Aggiornare un database già online

Se il database esisteva prima di una novità (es. la foto profilo, il budget a 16, l'approvazione solo del presidente, la giornata di mercato, il riepilogo di fine giornata con l'approvazione automatica, il dispositivo con cui entra ciascuno), riesegui `supabase/schema.sql` nello SQL Editor: si può rieseguire senza perdere dati. Crea la colonna `foto` e lo spazio *foto* in Storage. Finché non lo fai l'app funziona lo stesso, solo senza le novità (es. foto e riepilogo non compaiono).

## Sull'iPhone

Apri il link in **Safari** → tasto Condividi → **Aggiungi alla schermata Home**. Poi apri l'app dall'icona ed entra con nome e PIN.

## Su Android

Dal telefono Android apri il link: in basso c'è **Scarica l'app** (o il link diretto `https://<utente>.github.io/fanta2h/fanta2h.apk`). Aprila dai download e consenti l'installazione da quella fonte. Poi entra con nome e PIN come sempre.

L'app Android (cartella `android/`) è solo un guscio che apre il sito: le schermate, le regole e le novità arrivano dal sito, quindi **non serve reinstallarla** quando l'app cambia. Si riaggiorna da sola a ogni apertura (e dopo un'ora in background).
Il sito la riconosce (`src/piattaforma.ts`): nel profilo l'admin vede per ogni giocatore se è entrato da *App Android*, *App iPhone* o *Browser*.

Va ricostruita solo se cambia il guscio (icona, nome, permessi…):

1. Metti in `android/` la chiave `fanta2h.jks` e `firma.properties` (non sono su GitHub: tienile al sicuro, senza di loro gli aggiornamenti non si installano sopra l'app esistente).
2. Aumenta `versionCode` in `android/app/build.gradle` e `ULTIMA_VERSIONE_ANDROID` in `src/piattaforma.ts` (chi ha la versione vecchia vede "Aggiorna l'app").
3. `./android/costruisci.sh` (serve l'Android SDK) → scrive `public/fanta2h.apk`, poi pubblica.

Prima di pubblicare un APK nuovo: `cd android && ./gradlew testDebugUnitTest` apre l'app su un Android simulato (versioni da 7 a 17) e controlla che non si chiuda.

## Sicurezza

Il repo e la chiave *anon* sono pubblici: la protezione sta tutta nel database (`supabase/schema.sql`).

- **PIN**: li controlla la funzione `entra_pin`. Dopo 5 errori il nome si blocca per 15 minuti, poi 30, poi un'ora a ogni altro errore; "Resetta PIN" sblocca subito. In `accessi` c'è solo l'impronta; la password dell'account è casuale e cambia a ogni accesso.
- **Codice della classe**: dopo 30 codici sbagliati in un'ora quella connessione aspetta. Il presidente può cambiarlo da Impostazioni.
- **Iscrizioni**: quando sono entrati tutti conviene spegnerle (Impostazioni → Sicurezza).
- **Ruoli**: gli admin li nomina solo il presidente, e il presidente non si può togliere né resettare dall'app. Se dimentica il PIN, in SQL Editor (poi sceglie subito un PIN nuovo):
  ```sql
  delete from accessi where giocatore_id = (select id from giocatori where ruolo = 'presidente');
  update giocatori set user_id = null where ruolo = 'presidente';
  ```
- **Permessi**: ogni tabella concede solo le colonne che l'app usa. Una colonna o funzione nuova va aggiunta all'elenco dei permessi nello schema, se no l'app riceve "permission denied".
- **Sito**: la Content-Security-Policy è in `vite.config.ts`.
- **Mai su GitHub**: `*.private.sql`, `.env`, `fanta2h.jks`, `firma.properties`, la chiave `service_role`.

## Sviluppo

```bash
npm install
npm run dev
```

Senza `.env` l'app parte in **modalità demo** (solo su localhost) con dati inventati: codice `DEMO42`.
L'icona si rigenera con `python3 scripts/icona.py`.
