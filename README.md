# Fanta2H

Il fantaprof di classe, fatto per iPhone: si apre dal link, si aggiunge alla schermata Home e sembra un'app.

- **Oggi**: i tuoi punti, chi è in classe adesso, gli eventi da approvare.
- **Squadra**: tocchi i prof (al massimo 16 crediti, anche meno), scegli il capitano ⭐, salvi.
  Di solito vale dal lunedì dopo; nella **giornata di mercato** (l'admin la apre nelle impostazioni della lega, "Mercato aperto oggi") si cambia anche la squadra della settimana in corso, fino alle 23:59.
- **Classifica**: settimana e generale.
- **＋**: segnali un evento in tre tocchi (prof → cosa è successo → invia). Le segnalazioni del **presidente** valgono subito; quelle degli altri valgono solo quando le approva il presidente (👍/👎 dei compagni sono solo un parere).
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

Se il database esisteva prima di una novità (es. la foto profilo, il budget a 16, l'approvazione solo del presidente, la giornata di mercato), riesegui `supabase/schema.sql` nello SQL Editor: si può rieseguire senza perdere dati. Crea la colonna `foto` e lo spazio *foto* in Storage. Finché non lo fai l'app funziona lo stesso, solo senza foto.

## Sull'iPhone

Apri il link in **Safari** → tasto Condividi → **Aggiungi alla schermata Home**. Poi apri l'app dall'icona ed entra con nome e PIN.

## Sviluppo

```bash
npm install
npm run dev
```

Senza `.env` l'app parte in **modalità demo** (solo su localhost) con dati inventati: codice `DEMO42`.
L'icona si rigenera con `python3 scripts/icona.py`.
