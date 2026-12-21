-- Fanta2H · schema del database (Supabase / Postgres)
-- Da incollare una volta in Supabase → SQL Editor → Run.
-- Poi incolla il file con i dati della classe (seed.private.sql, non è su GitHub).

create extension if not exists pgcrypto;

-- ───────────────────────── Tabelle ─────────────────────────

create table if not exists lega (
  id int primary key default 1 check (id = 1),
  nome text not null default 'Fanta2H',
  codice text not null default upper(substr(md5(random()::text), 1, 6)),
  budget int not null default 16 check (budget between 1 and 100),
  titolari int not null default 3 check (titolari between 1 and 8),
  voti_necessari int not null default 3 check (voti_necessari between 1 and 30),
  -- giornata di mercato: quel giorno si cambia anche la squadra della settimana in corso
  mercato date,
  -- una segnalazione vale da sola quando la confermano in voti_necessari (chi l'ha fatta + i 👍) e nessuno mette 👎
  approva_da_soli boolean not null default true
);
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

-- email tecnica usata per il login (nome + PIN): nessuno la legge direttamente
create table if not exists accessi (
  giocatore_id uuid primary key references giocatori on delete cascade,
  login_email text not null
);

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
  stato text not null default 'proposto' check (stato in ('proposto', 'valido', 'rifiutato'))
);

create table if not exists voti (
  evento_id uuid not null references eventi on delete cascade,
  giocatore_id uuid not null references giocatori on delete cascade,
  valore int not null check (valore in (1, -1)),
  primary key (evento_id, giocatore_id)
);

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

-- elenco dei nomi per la schermata "Chi sei?" (serve il codice della classe)
create or replace function nomi_lega(p_codice text)
returns table (id uuid, nome text, registrato boolean)
language sql stable security definer set search_path = public as $$
  select g.id, g.nome, exists (select 1 from accessi a where a.giocatore_id = g.id)
  from giocatori g
  where exists (select 1 from lega where codice = upper(trim(p_codice)))
  order by g.nome
$$;

create or replace function email_accesso(p_codice text, p_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select a.login_email from accessi a
  where a.giocatore_id = p_id
    and exists (select 1 from lega where codice = upper(trim(p_codice)))
$$;

-- collega l'account appena creato al nome scelto
create or replace function reclama(p_codice text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Accesso mancante'; end if;
  if not exists (select 1 from lega where codice = upper(trim(p_codice))) then
    raise exception 'Codice della classe sbagliato';
  end if;
  if exists (select 1 from accessi where giocatore_id = p_id) then
    raise exception 'Questo nome ha già un PIN';
  end if;
  update giocatori set user_id = auth.uid() where id = p_id and user_id is null;
  if not found then raise exception 'Nome non disponibile'; end if;
  insert into accessi (giocatore_id, login_email)
  values (p_id, (select email from auth.users where id = auth.uid()));
end $$;

-- l'admin "scollega" un nome (es. PIN dimenticato): la persona sceglie un PIN nuovo
create or replace function scollega(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not sono_admin() then raise exception 'Solo l''admin può farlo'; end if;
  delete from accessi where giocatore_id = p_id;
  update giocatori set user_id = null where id = p_id;
end $$;

grant execute on function nomi_lega(text), email_accesso(text, uuid) to anon, authenticated;
grant execute on function reclama(text, uuid), scollega(uuid) to authenticated;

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

grant execute on function imposta_foto(text) to authenticated;

-- ───────────────────────── Dispositivo ─────────────────────────

-- ognuno segna solo il proprio; si scrive solo quando cambia (ogni modifica avvisa le app di tutti)
create or replace function segna_dispositivo(p text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p not in ('android', 'iphone', 'web') then raise exception 'Dispositivo non valido'; end if;
  update giocatori set dispositivo = p where id = mio_id() and dispositivo is distinct from p;
end $$;

grant execute on function segna_dispositivo(text) to authenticated;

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
  if n <> l.titolari then raise exception 'Servono % titolari', l.titolari; end if;
  if (select count(distinct x) from unnest(new.titolari) x) <> n then raise exception 'Hai messo due volte lo stesso prof'; end if;
  if not (new.capitano = any (new.titolari)) then raise exception 'Il capitano deve essere un titolare'; end if;
  if new.riserva is not null and new.riserva = any (new.titolari) then raise exception 'La riserva non può essere anche titolare'; end if;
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

grant execute on function squadre_pronte() to authenticated;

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

revoke all on function riepilogo(date, jsonb) from public, anon;
grant execute on function riepilogo(date, jsonb) to authenticated;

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

-- accesso alle tabelle per chi ha fatto login (le policy sopra decidono cosa vede e cosa cambia)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on lega, giocatori, prof, regole, orario, formazioni, eventi, voti to authenticated;
revoke all on accessi from anon, authenticated;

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
end $$;
