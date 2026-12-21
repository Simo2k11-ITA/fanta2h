-- Fanta2H · schema del database (Supabase / Postgres)
-- Da incollare una volta in Supabase → SQL Editor → Run.
-- Poi incolla il file con i dati della classe (seed.private.sql, non è su GitHub).

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ───────────────────────── Tabelle ─────────────────────────

create table if not exists lega (
  id int primary key default 1 check (id = 1),
  nome text not null default 'Fanta2H',
  codice text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  budget int not null default 16 check (budget between 1 and 100),
  titolari int not null default 3 check (titolari between 1 and 8),
  voti_necessari int not null default 3 check (voti_necessari between 1 and 30),
  -- giornata di mercato: quel giorno si cambia anche la squadra della settimana in corso
  mercato date,
  -- una segnalazione vale da sola quando la confermano in voti_necessari (chi l'ha fatta + i 👍) e nessuno mette 👎
  approva_da_soli boolean not null default true,
  -- spento: nessun nome libero può scegliere un PIN (da spegnere quando sono entrati tutti)
  iscrizioni boolean not null default true
);
alter table lega add column if not exists iscrizioni boolean not null default true;
alter table lega add column if not exists mercato date;
alter table lega add column if not exists approva_da_soli boolean not null default true;

create table if not exists giocatori (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ruolo text not null default 'giocatore' check (ruolo in ('presidente', 'admin', 'giocatore')),
  user_id uuid unique references auth.users on delete set null,
  foto text,
  -- da dove è entrato l'ultima volta: 'android' (app .apk), 'iphone' (app sulla Home), 'web' (browser)
  dispositivo text,
  creato timestamptz not null default now()
);
-- per chi aveva già il database prima della foto profilo / del dispositivo
alter table giocatori add column if not exists foto text;
alter table giocatori add column if not exists dispositivo text;

-- PIN (solo l'impronta bcrypt) e tentativi sbagliati: nessuno legge questa tabella dall'app
create table if not exists accessi (
  giocatore_id uuid primary key references giocatori on delete cascade,
  login_email text not null,
  pin_hash text,
  errori int not null default 0,
  bloccato_fino timestamptz
);
alter table accessi add column if not exists pin_hash text;
alter table accessi add column if not exists errori int not null default 0;
alter table accessi add column if not exists bloccato_fino timestamptz;

-- codici della classe sbagliati, per connessione (impronta dell'indirizzo, si cancella dopo un giorno)
create table if not exists tentativi (
  chi text not null,
  quando timestamptz not null default now()
);
create index if not exists tentativi_chi on tentativi (chi, quando);

create table if not exists prof (
  id uuid primary key default gen_random_uuid(),
  alias text not null,
  soprannome text not null default '',
  materia text not null default '',
  costo int not null check (costo between 1 and 10),
  colore text not null default '#5b8def',
  attivo boolean not null default true,
  ordine int not null default 0
);

create table if not exists regole (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descrizione text not null default '',
  punti int not null check (punti <> 0),
  frequenza text not null default 'giorno' check (frequenza in ('lezione', 'giorno', 'settimana', 'illimitato')),
  attiva boolean not null default true
);

-- orario della classe: giorno 1 = lunedì … 6 = sabato, ora 1 = 8:00 … 6 = 13:00
create table if not exists orario (
  giorno int not null check (giorno between 1 and 6),
  ora int not null check (ora between 1 and 6),
  prof_ids uuid[] not null default '{}',
  primary key (giorno, ora)
);

-- una riga per settimana (il lunedì); vale finché non ne salvi una nuova
create table if not exists formazioni (
  giocatore_id uuid not null references giocatori on delete cascade,
  settimana date not null,
  titolari uuid[] not null,
  riserva uuid,
  capitano uuid not null,
  aggiornato timestamptz not null default now(),
  primary key (giocatore_id, settimana)
);

create table if not exists eventi (
  id uuid primary key default gen_random_uuid(),
  prof_id uuid not null references prof on delete cascade,
  regola_id uuid not null references regole on delete cascade,
  quando timestamptz not null default now(),
  autore uuid references giocatori on delete set null,
  nota text not null default '',
  stato text not null default 'proposto' check (stato in ('proposto', 'valido', 'rifiutato')),
  creato timestamptz not null default now()
);
alter table eventi add column if not exists creato timestamptz not null default now();
create index if not exists eventi_autore on eventi (autore, creato);

create table if not exists voti (
  evento_id uuid not null references eventi on delete cascade,
  giocatore_id uuid not null references giocatori on delete cascade,
  valore int not null check (valore in (1, -1)),
  primary key (evento_id, giocatore_id)
);

-- limiti ai testi e ai numeri: l'app li rispetta già, qui valgono anche per chi la aggira
do $$
declare v record;
begin
  for v in select * from (values
    ('lega', 'lega_limiti', 'length(nome) <= 60 and length(codice) between 6 and 12'),
    ('giocatori', 'giocatori_limiti', 'length(nome) between 1 and 60'),
    ('prof', 'prof_limiti', 'length(alias) <= 60 and length(soprannome) <= 80 and length(materia) <= 80 and colore ~ ''^#[0-9a-fA-F]{3,8}$'''),
    ('regole', 'regole_limiti', 'length(nome) <= 100 and length(descrizione) <= 200 and punti between -200 and 200'),
    ('eventi', 'eventi_limiti', 'length(nota) <= 140')
  ) as t (tabella, nome, regola) loop
    if not exists (select 1 from pg_constraint where conname = v.nome) then
      execute format('alter table %I add constraint %I check (%s)', v.tabella, v.nome, v.regola);
    end if;
  end loop;
end $$;

-- ───────────────────────── Funzioni di aiuto ─────────────────────────

create or replace function mio_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from giocatori where user_id = auth.uid()
$$;

create or replace function sono_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from giocatori where user_id = auth.uid() and ruolo in ('presidente', 'admin'))
$$;

-- il presidente (uno solo, non si cambia dall'app) approva e rifiuta le segnalazioni
create or replace function sono_presidente() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from giocatori where user_id = auth.uid() and ruolo = 'presidente')
$$;

create or replace function oggi_roma() returns date
language sql stable as $$
  select (now() at time zone 'Europe/Rome')::date
$$;

-- la settimana più vecchia per cui si può ancora salvare la squadra:
-- la prossima, oppure quella in corso se oggi è giornata di mercato
create or replace function settimana_aperta() returns date
language sql stable security definer set search_path = public as $$
  select case
    when (select mercato from lega where id = 1) = oggi_roma() then date_trunc('week', oggi_roma())::date
    else date_trunc('week', oggi_roma())::date + 7
  end
$$;

-- ───────────────────────── Login con nome + PIN ─────────────────────────

-- Il PIN ha solo 4 cifre: lo controlla il database, che conta gli errori e blocca.
-- La password vera dell'account è casuale, cambia a ogni accesso e nessuno la conosce,
-- quindi provare i PIN direttamente sul login di Supabase non serve a niente.

-- impronta della connessione di chi chiama (IPv6: tutta la rete /64, se no basta cambiare indirizzo)
create or replace function chi_chiama() returns text
language plpgsql stable set search_path = public, extensions as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  ip text := trim(coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), ''));
begin
  begin
    if family(ip::inet) = 6 then ip := network(set_masklen(ip::inet, 64))::text; end if;
  exception when others then null; -- indirizzo scritto in modo strano: si usa così com'è
  end;
  return encode(digest('fanta2h:' || ip, 'sha256'), 'hex');
end $$;

-- il codice della classe è giusto? Dopo 30 codici sbagliati in un'ora quella connessione aspetta.
-- Chi la usa non deve dare errore quando restituisce false: annullerebbe anche il conteggio.
create or replace function codice_ok(p_codice text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  io text := chi_chiama();
begin
  if (select count(*) from tentativi t where t.chi = io and t.quando > now() - interval '1 hour') >= 30 then
    raise exception 'Troppi tentativi con un codice sbagliato: riprova tra un''ora';
  end if;
  if exists (select 1 from lega where codice = upper(trim(p_codice))) then return true; end if;
  delete from tentativi where quando < now() - interval '1 day';
  insert into tentativi (chi) values (io);
  return false;
end $$;

create or replace function impronta_pin(p_id uuid, p_pin text) returns text
language sql immutable as $$ select 'fanta2h:' || p_pin || ':' || p_id::text $$;

-- elenco dei nomi per la schermata "Chi sei?" (serve il codice della classe)
create or replace function nomi_lega(p_codice text)
returns table (id uuid, nome text, registrato boolean)
language plpgsql volatile security definer set search_path = public as $$
begin
  if not codice_ok(p_codice) then return; end if;
  return query
    select g.id, g.nome, exists (select 1 from accessi a where a.giocatore_id = g.id)
    from giocatori g order by g.nome;
end $$;

-- PIN giusto: {email, password} validi per entrare adesso. Se no {errore}.
-- 5 PIN sbagliati: 15 minuti di attesa, poi 30, poi un'ora a ogni altro errore.
create or replace function entra_pin(p_codice text, p_id uuid, p_pin text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  a accessi;
  u uuid;
  mail text;
  segreta text;
begin
  if not codice_ok(p_codice) then return jsonb_build_object('errore', 'Codice della classe sbagliato'); end if;
  select * into a from accessi where giocatore_id = p_id for update; -- un tentativo alla volta
  if not found then return jsonb_build_object('errore', 'Questo nome non ha ancora un PIN'); end if;
  if a.bloccato_fino > now() then
    return jsonb_build_object('errore', format('Troppi PIN sbagliati: riprova tra %s minuti',
      ceil(extract(epoch from a.bloccato_fino - now()) / 60)::int));
  end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' or a.pin_hash is null
     or crypt(impronta_pin(p_id, p_pin), a.pin_hash) is distinct from a.pin_hash then
    update accessi set errori = a.errori + 1,
      bloccato_fino = case when a.errori + 1 >= 5
        then now() + interval '15 minutes' * power(2, least(a.errori + 1 - 5, 2)) end
    where giocatore_id = p_id;
    return jsonb_build_object('errore', 'PIN sbagliato');
  end if;

  select x.id, x.email into u, mail from giocatori g join auth.users x on x.id = g.user_id where g.id = p_id;
  if u is null then return jsonb_build_object('errore', 'Accesso non disponibile: chiedi all''admin di resettare il PIN'); end if;
  segreta := encode(gen_random_bytes(32), 'hex');
  update auth.users set encrypted_password = crypt(segreta, gen_salt('bf', 10)), updated_at = now() where id = u;
  update accessi set errori = 0, bloccato_fino = null where giocatore_id = p_id;
  return jsonb_build_object('email', mail, 'password', segreta);
end $$;

-- primo accesso: collega l'account appena creato al nome scelto. Restituisce l'errore, o null se è andata.
create or replace function attiva_pin(p_codice text, p_id uuid, p_pin text) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then return 'Accesso mancante'; end if;
  if not codice_ok(p_codice) then return 'Codice della classe sbagliato'; end if;
  if not (select iscrizioni from lega where id = 1) then
    return 'Le iscrizioni sono chiuse: chiedi all''admin di riaprirle';
  end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then return 'Il PIN deve avere 4 cifre'; end if;
  if p_pin ~ '^(.)\1{3}$' or p_pin in ('1234', '4321', '0123', '2580', '1212', '1122') then
    return 'PIN troppo facile: scegline un altro';
  end if;
  if mio_id() is not null then return 'Hai già un nome'; end if;
  if exists (select 1 from accessi where giocatore_id = p_id) then return 'Questo nome ha già un PIN'; end if;
  update giocatori set user_id = auth.uid() where id = p_id and user_id is null;
  if not found then return 'Nome non disponibile'; end if;
  insert into accessi (giocatore_id, login_email, pin_hash)
  values (p_id, (select email from auth.users where id = auth.uid()), crypt(impronta_pin(p_id, p_pin), gen_salt('bf', 10)));
  return null;
end $$;

-- le usava la versione vecchia dell'app: ora dicono solo di riaprirla
create or replace function email_accesso(p_codice text, p_id uuid) returns text
language plpgsql stable set search_path = public as $$
begin raise exception 'C''è una versione nuova: chiudi e riapri l''app'; end $$;
create or replace function reclama(p_codice text, p_id uuid) returns void
language plpgsql set search_path = public as $$
begin raise exception 'C''è una versione nuova: chiudi e riapri l''app'; end $$;

-- l'admin "scollega" un nome (es. PIN dimenticato): la persona sceglie un PIN nuovo.
-- Il presidente non si scollega dall'app: chi lo facesse potrebbe prendere il suo posto.
create or replace function scollega(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  r text := (select ruolo from giocatori where id = p_id);
begin
  if not sono_admin() then raise exception 'Solo l''admin può farlo'; end if;
  if r = 'presidente' then raise exception 'Il PIN del presidente non si resetta dall''app'; end if;
  if r = 'admin' and not sono_presidente() then raise exception 'Solo il presidente può farlo'; end if;
  delete from accessi where giocatore_id = p_id;
  update giocatori set user_id = null where id = p_id;
end $$;

-- codice nuovo se quello vecchio è finito in giro: chi è già dentro resta dentro
create or replace function nuovo_codice() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  c text := upper(encode(gen_random_bytes(5), 'hex'));
begin
  if not sono_presidente() then raise exception 'Solo il presidente può farlo'; end if;
  update lega set codice = c where id = 1;
  return c;
end $$;

-- chi modifica i giocatori dall'app: i ruoli li cambia solo il presidente, e il suo non si tocca.
-- (le funzioni qui sopra girano come proprietario del database e non passano da questi controlli)
create or replace function proteggi_giocatori() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if old.ruolo = 'presidente' then raise exception 'Il presidente non si può togliere'; end if;
    if old.ruolo = 'admin' and not sono_presidente() then raise exception 'Solo il presidente può farlo'; end if;
    return old;
  end if;
  if old.ruolo <> 'giocatore' and old.id is distinct from mio_id() and not sono_presidente() then
    raise exception 'Solo il presidente può farlo';
  end if;
  if new.ruolo <> old.ruolo and (not sono_presidente() or 'presidente' in (new.ruolo, old.ruolo)) then
    raise exception 'Solo il presidente nomina gli admin';
  end if;
  if new.foto is not null and new.foto is distinct from old.foto then raise exception 'Foto non valida'; end if;
  return new;
end $$;

drop trigger if exists giocatori_protetti on giocatori;
create trigger giocatori_protetti before update or delete on giocatori
for each row execute function proteggi_giocatori();

-- ───────────────────────── Foto profilo ─────────────────────────

-- ognuno cambia solo la propria foto: deve essere il file <suo id>.jpg nel bucket "foto"
create or replace function imposta_foto(p_url text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := mio_id();
begin
  if me is null then raise exception 'Accesso mancante'; end if;
  if p_url is not null and p_url !~ ('/storage/v1/object/public/foto/' || me::text || '\.jpg(\?v=[0-9]+)?$') then
    raise exception 'Foto non valida';
  end if;
  update giocatori set foto = p_url where id = me;
end $$;

-- ───────────────────────── Dispositivo ─────────────────────────

-- ognuno segna solo il proprio; si scrive solo quando cambia (ogni modifica avvisa le app di tutti)
create or replace function segna_dispositivo(p text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p not in ('android', 'iphone', 'web') then raise exception 'Dispositivo non valido'; end if;
  update giocatori set dispositivo = p where id = mio_id() and dispositivo is distinct from p;
end $$;

-- le foto stanno in Supabase Storage (bucket pubblico, solo JPEG piccoli: l'app le rimpicciolisce)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', true, 524288, array['image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "fanta2h foto: membri leggono" on storage.objects;
create policy "fanta2h foto: membri leggono" on storage.objects for select to authenticated
  using (bucket_id = 'foto' and public.mio_id() is not null);
drop policy if exists "fanta2h foto: carichi la tua" on storage.objects;
create policy "fanta2h foto: carichi la tua" on storage.objects for insert to authenticated
  with check (bucket_id = 'foto' and name = public.mio_id()::text || '.jpg');
drop policy if exists "fanta2h foto: cambi la tua" on storage.objects;
create policy "fanta2h foto: cambi la tua" on storage.objects for update to authenticated
  using (bucket_id = 'foto' and name = public.mio_id()::text || '.jpg')
  with check (bucket_id = 'foto' and name = public.mio_id()::text || '.jpg');
drop policy if exists "fanta2h foto: togli la tua (o l'admin)" on storage.objects;
create policy "fanta2h foto: togli la tua (o l'admin)" on storage.objects for delete to authenticated
  using (bucket_id = 'foto' and (name = public.mio_id()::text || '.jpg' or public.sono_admin()));

-- ───────────────────────── Controlli sulla formazione ─────────────────────────

create or replace function valida_formazione() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  l lega;
  tot int;
  n int := coalesce(array_length(new.titolari, 1), 0);
begin
  select * into l from lega where id = 1;
  if extract(isodow from new.settimana) <> 1 then raise exception 'La settimana deve iniziare di lunedì'; end if;
  if new.settimana > date_trunc('week', oggi_roma())::date + 7 then raise exception 'Si prepara solo la prossima settimana'; end if;
  if n <> l.titolari then raise exception 'Servono % titolari', l.titolari; end if;
  if (select count(distinct x) from unnest(new.titolari) x) <> n then raise exception 'Hai messo due volte lo stesso prof'; end if;
  if not (new.capitano = any (new.titolari)) then raise exception 'Il capitano deve essere un titolare'; end if;
  if new.riserva is not null and new.riserva = any (new.titolari) then raise exception 'La riserva non può essere anche titolare'; end if;
  if exists (select 1 from unnest(array_remove(new.titolari || new.riserva, null)) x where not exists (select 1 from prof where id = x)) then
    raise exception 'Un prof della squadra non esiste più';
  end if;
  select coalesce(sum(costo), 0) into tot from prof
   where id = any (array_remove(new.titolari || new.riserva, null));
  if tot > l.budget then raise exception 'Sfori il budget: % crediti su %', tot, l.budget; end if;
  new.aggiornato := now();
  return new;
end $$;

-- chi ha già fatto la squadra per la prossima settimana: solo il nome, i prof si vedono da lunedì
create or replace function squadre_pronte() returns setof uuid
language sql stable security definer set search_path = public as $$
  select distinct giocatore_id from formazioni where settimana > oggi_roma() and mio_id() is not null
$$;

drop trigger if exists formazione_valida on formazioni;
create trigger formazione_valida before insert or update on formazioni
for each row execute function valida_formazione();

-- ───────────────────────── Segnalazioni ─────────────────────────

-- quella del presidente vale subito; quelle degli altri restano proposte finché lui non le approva
-- (o finché non le confermano abbastanza compagni, vedi conferma_automatica)
create or replace function stato_segnalazione() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.stato := case when sono_presidente() then 'valido' else 'proposto' end;
  new.creato := now();
  if new.stato = 'proposto' and new.autore is not null
     and (select count(*) from eventi where autore = new.autore and creato > now() - interval '1 day') >= 100 then
    raise exception 'Troppe segnalazioni in un giorno: riprova domani';
  end if;
  return new;
end $$;

drop trigger if exists segnalazione_stato on eventi;
create trigger segnalazione_stato before insert on eventi
for each row execute function stato_segnalazione();

-- abbastanza conferme e nessun 👎: vale da sola. Con anche un solo 👎 decide il presidente.
create or replace function conferma_automatica() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  l lega;
  e eventi;
begin
  select * into l from lega where id = 1;
  if not l.approva_da_soli then return null; end if;
  -- blocca l'evento: due 👍 nello stesso istante si contano uno dopo l'altro
  select * into e from eventi where id = new.evento_id for no key update;
  if e.stato is distinct from 'proposto' then return null; end if;
  if exists (select 1 from voti where evento_id = e.id and valore = -1) then return null; end if;
  if (select count(*) from voti where evento_id = e.id and valore = 1)
     + (case when e.autore is null then 0 else 1 end) >= l.voti_necessari then
    update eventi set stato = 'valido' where id = e.id;
  end if;
  return null;
end $$;

drop trigger if exists voto_conferma on voti;
create trigger voto_conferma after insert or update on voti
for each row execute function conferma_automatica();

-- ───────────────────────── Riepilogo di fine giornata ─────────────────────────

-- p_voci: [{"prof": uuid, "regola": uuid}, …] = quello che è successo quel giorno.
-- Se qualcuno l'aveva già segnalato aggiunge un 👍 (il presidente lo approva), se no crea l'evento
-- all'ora della prima lezione di quel prof. Restituisce quante voci ha registrato.
create or replace function riepilogo(p_giorno date, p_voci jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare
  me uuid := mio_id();
  inizi constant time[] := array['8:00', '9:00', '9:55', '11:05', '12:00', '13:00']::time[]; -- come ORE in logic.ts
  v record;
  r regole;
  e eventi;
  prima_ora int;
  inizio timestamptz;
  fatte int := 0;
begin
  if me is null then raise exception 'Accesso mancante'; end if;
  if p_giorno is null or p_giorno > oggi_roma() or p_giorno < date_trunc('week', oggi_roma())::date then
    raise exception 'Il riepilogo si fa solo per i giorni di questa settimana';
  end if;
  if jsonb_typeof(p_voci) is distinct from 'array' or jsonb_array_length(p_voci) > 200 then
    raise exception 'Riepilogo non valido';
  end if;
  -- un riepilogo alla volta: due compagni che inviano insieme non creano doppioni
  perform pg_advisory_xact_lock(hashtext('fanta2h-riepilogo'));

  for v in select distinct (x ->> 'prof')::uuid as prof, (x ->> 'regola')::uuid as regola from jsonb_array_elements(p_voci) x loop
    select * into r from regole where id = v.regola and attiva;
    if not found then continue; end if;
    select min(ora) into prima_ora from orario
     where giorno = extract(isodow from p_giorno) and v.prof = any (prof_ids);
    if prima_ora is null then raise exception 'Quel giorno questo prof non c''era'; end if;
    inizio := (p_giorno + inizi[prima_ora]) at time zone 'Europe/Rome';
    if inizio > now() then raise exception 'La lezione non è ancora iniziata'; end if;

    -- lo stesso evento già segnalato: nella settimana per le regole settimanali, se no in quel giorno
    select * into e from eventi x
     where x.prof_id = v.prof and x.regola_id = v.regola
       and case when r.frequenza = 'settimana'
             then date_trunc('week', x.quando at time zone 'Europe/Rome') = date_trunc('week', p_giorno::timestamp)
             else (x.quando at time zone 'Europe/Rome')::date = p_giorno end
     order by array_position(array['valido', 'proposto', 'rifiutato'], x.stato), x.quando
     limit 1;

    if not found then
      insert into eventi (prof_id, regola_id, quando, autore) values (v.prof, v.regola, inizio, me);
    elsif e.stato = 'valido' then
      continue;
    elsif sono_presidente() then
      update eventi set stato = 'valido' where id = e.id;
    elsif e.stato = 'rifiutato' or e.autore = me then
      continue; -- l'ha già rifiutato il presidente, o l'avevi segnalato tu
    else
      insert into voti (evento_id, giocatore_id, valore) values (e.id, me, 1)
      on conflict (evento_id, giocatore_id) do update set valore = 1;
    end if;
    fatte := fatte + 1;
  end loop;
  return fatte;
end $$;

-- ───────────────────────── Sicurezza (Row Level Security) ─────────────────────────

alter table lega enable row level security;
alter table giocatori enable row level security;
alter table accessi enable row level security; -- nessuna policy: solo le funzioni sopra
alter table prof enable row level security;
alter table regole enable row level security;
alter table orario enable row level security;
alter table formazioni enable row level security;
alter table eventi enable row level security;
alter table voti enable row level security;

drop policy if exists "membri leggono" on lega;
create policy "membri leggono" on lega for select using (mio_id() is not null);
drop policy if exists "admin modifica" on lega;
create policy "admin modifica" on lega for update using (sono_admin()) with check (sono_admin());

drop policy if exists "membri leggono" on giocatori;
create policy "membri leggono" on giocatori for select using (mio_id() is not null);
drop policy if exists "admin gestisce" on giocatori;
create policy "admin gestisce" on giocatori for all using (sono_admin()) with check (sono_admin());

drop policy if exists "membri leggono" on prof;
create policy "membri leggono" on prof for select using (mio_id() is not null);
drop policy if exists "admin gestisce" on prof;
create policy "admin gestisce" on prof for all using (sono_admin()) with check (sono_admin());

drop policy if exists "membri leggono" on regole;
create policy "membri leggono" on regole for select using (mio_id() is not null);
drop policy if exists "admin gestisce" on regole;
create policy "admin gestisce" on regole for all using (sono_admin()) with check (sono_admin());

drop policy if exists "membri leggono" on orario;
create policy "membri leggono" on orario for select using (mio_id() is not null);
drop policy if exists "admin gestisce" on orario;
create policy "admin gestisce" on orario for all using (sono_admin()) with check (sono_admin());

-- la tua formazione la vedi sempre; quelle degli altri solo quando la settimana è iniziata
drop policy if exists "leggi formazioni" on formazioni;
create policy "leggi formazioni" on formazioni for select
  using (giocatore_id = mio_id() or (mio_id() is not null and settimana <= oggi_roma()));
drop policy if exists "scrivi la tua formazione futura" on formazioni;
create policy "scrivi la tua formazione futura" on formazioni for all
  using (giocatore_id = mio_id() and settimana >= settimana_aperta())
  with check (giocatore_id = mio_id() and settimana >= settimana_aperta());

drop policy if exists "membri leggono" on eventi;
create policy "membri leggono" on eventi for select using (mio_id() is not null);
drop policy if exists "membri segnalano" on eventi;
create policy "membri segnalano" on eventi for insert
  with check (autore = mio_id() and (stato = 'proposto' or sono_presidente()) and quando <= now() + interval '5 minutes');
drop policy if exists "admin decide" on eventi;
drop policy if exists "presidente decide" on eventi;
create policy "presidente decide" on eventi for update using (sono_presidente()) with check (sono_presidente());
drop policy if exists "togli evento" on eventi;
create policy "togli evento" on eventi for delete
  using (sono_presidente() or (autore = mio_id() and stato = 'proposto'));

drop policy if exists "membri leggono" on voti;
create policy "membri leggono" on voti for select using (mio_id() is not null);
drop policy if exists "voti tuoi" on voti;
create policy "voti tuoi" on voti for all
  using (giocatore_id = mio_id())
  with check (
    giocatore_id = mio_id()
    and not exists (select 1 from eventi e where e.id = evento_id and e.autore = mio_id())
  );

-- Permessi: si toglie tutto e si concede solo quello che l'app usa davvero, colonna per colonna.
-- Le policy sopra decidono poi su quali righe. Chi non ha fatto login non tocca nessuna tabella.
alter table tentativi enable row level security; -- nessuna policy
grant usage on schema public to anon, authenticated;
revoke all on lega, giocatori, accessi, tentativi, prof, regole, orario, formazioni, eventi, voti from public, anon, authenticated;
grant select on lega, giocatori, prof, regole, orario, formazioni, eventi, voti to authenticated;
grant update (nome, budget, titolari, voti_necessari, mercato, approva_da_soli, iscrizioni) on lega to authenticated;
grant insert (nome), update (nome, ruolo, foto), delete on giocatori to authenticated;
grant insert, update, delete on prof, regole, formazioni, voti to authenticated;
grant insert (prof_id, regola_id, nota, autore), update (stato), delete on eventi to authenticated;

revoke all on function
  mio_id(), sono_admin(), sono_presidente(), oggi_roma(), settimana_aperta(), chi_chiama(), codice_ok(text),
  impronta_pin(uuid, text), nomi_lega(text), entra_pin(text, uuid, text), attiva_pin(text, uuid, text),
  email_accesso(text, uuid), reclama(text, uuid), scollega(uuid), nuovo_codice(), proteggi_giocatori(),
  imposta_foto(text), segna_dispositivo(text), valida_formazione(), squadre_pronte(), stato_segnalazione(),
  conferma_automatica(), riepilogo(date, jsonb)
from public, anon, authenticated;
grant execute on function nomi_lega(text), entra_pin(text, uuid, text), email_accesso(text, uuid) to anon, authenticated;
grant execute on function
  mio_id(), sono_admin(), sono_presidente(), oggi_roma(), settimana_aperta(), -- servono alle policy
  attiva_pin(text, uuid, text), reclama(text, uuid), scollega(uuid), nuovo_codice(),
  imposta_foto(text), segna_dispositivo(text), squadre_pronte(), riepilogo(date, jsonb)
to authenticated;

-- ───────────────────────── Aggiornamenti in diretta ─────────────────────────

do $$
begin
  begin alter publication supabase_realtime add table eventi; exception when others then null; end;
  begin alter publication supabase_realtime add table voti; exception when others then null; end;
  begin alter publication supabase_realtime add table formazioni; exception when others then null; end;
  begin alter publication supabase_realtime add table giocatori; exception when others then null; end;
  begin alter publication supabase_realtime add table prof; exception when others then null; end;
  begin alter publication supabase_realtime add table regole; exception when others then null; end;
  begin alter publication supabase_realtime add table lega; exception when others then null; end;
end $$;

insert into lega (id) values (1) on conflict (id) do nothing;

-- ───────────────────────── Aggiornamenti dei database già online (una volta sola) ─────────────────────────

create table if not exists migrazioni (nome text primary key, fatta timestamptz not null default now());
alter table migrazioni enable row level security; -- nessuna policy: nessuno la legge dall'app
revoke all on migrazioni from anon, authenticated;

do $$
begin
  -- budget della squadra: da 14 a 16 crediti (se l'admin l'aveva cambiato a mano, resta il suo)
  if not exists (select 1 from migrazioni where nome = 'budget-16') then
    update lega set budget = 16 where budget = 14;
    insert into migrazioni (nome) values ('budget-16');
  end if;

  -- prima un evento valeva anche con i 👍 dei compagni: quelli che erano già validi così restano validi,
  -- d'ora in poi approva solo il presidente
  if not exists (select 1 from migrazioni where nome = 'approva-solo-presidente') then
    update eventi e set stato = 'valido'
    where e.stato = 'proposto'
      and (select count(*) from voti v where v.evento_id = e.id and v.valore = 1)
          >= (select voti_necessari from lega where id = 1)
      and (select count(*) from voti v where v.evento_id = e.id and v.valore = 1)
          > (select count(*) from voti v where v.evento_id = e.id and v.valore = -1);
    insert into migrazioni (nome) values ('approva-solo-presidente');
  end if;

  -- lunedì 21 dicembre 2026: giornata di mercato, si cambia anche la squadra della settimana in corso
  if not exists (select 1 from migrazioni where nome = 'mercato-2026-12-21') then
    update lega set mercato = date '2026-12-21' where id = 1;
    insert into migrazioni (nome) values ('mercato-2026-12-21');
  end if;

  -- PIN protetti: prima il PIN era dentro la password dell'account e si poteva provare all'infinito.
  -- L'impronta passa in accessi (i PIN restano gli stessi) e la password diventa casuale.
  if not exists (select 1 from migrazioni where nome = 'pin-protetti') then
    update accessi a set pin_hash = u.encrypted_password
    from giocatori g join auth.users u on u.id = g.user_id
    where g.id = a.giocatore_id and a.pin_hash is null;
    update auth.users u
    set encrypted_password = extensions.crypt(encode(extensions.gen_random_bytes(32), 'hex'), extensions.gen_salt('bf', 10))
    where exists (select 1 from giocatori g join accessi a on a.giocatore_id = g.id where g.user_id = u.id and a.pin_hash is not null);
    insert into migrazioni (nome) values ('pin-protetti');
  end if;
end $$;
