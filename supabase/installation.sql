-- Kamehameari : à coller une fois dans Supabase > SQL Editor, puis Run.
-- Peut être relancé sans risque : aucune progression n'est effacée.

-- 1. Une ligne de progression par compte ------------------------------------
create table if not exists public.progressions (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  donnees jsonb not null check (jsonb_typeof(donnees) = 'object' and pg_column_size(donnees) < 3000000),
  version integer not null default 1,
  maj timestamptz not null default now()
);

alter table public.progressions enable row level security;
revoke all on table public.progressions from anon, authenticated;
grant select on table public.progressions to authenticated;
grant insert (user_id, donnees) on table public.progressions to authenticated;
grant update (donnees) on table public.progressions to authenticated;

drop policy if exists "lire sa progression" on public.progressions;
create policy "lire sa progression" on public.progressions for select
  to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "créer sa progression" on public.progressions;
create policy "créer sa progression" on public.progressions for insert
  to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "modifier sa progression" on public.progressions;
create policy "modifier sa progression" on public.progressions for update
  to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- La version augmente à chaque écriture : deux appareils ne s'écrasent jamais.
create or replace function public.progressions_version() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.maj := now();
  return new;
end $$;
revoke execute on function public.progressions_version() from public, anon, authenticated;
drop trigger if exists progressions_version on public.progressions;
create trigger progressions_version before update on public.progressions
  for each row execute function public.progressions_version();

-- 2. Codes d'invitation : l'inscription est ouverte à tous, le livre seulement aux invités --
-- Changer un code dans la table garde les personnes déjà entrées ; supprimer la ligne leur retire l'accès.
create table if not exists public.invitations (
  code text primary key default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
    check (code ~ '^[A-Z0-9]{8,32}$'),
  cree timestamptz not null default now()
);
alter table public.invitations enable row level security;
-- aucune règle ni aucun droit : personne ne peut lire les codes depuis l'app
revoke all on table public.invitations from anon, authenticated;
grant select on table public.invitations to service_role;
insert into public.invitations (cree) select now() where not exists (select 1 from public.invitations);

-- La clé étrangère vérifie le code sans jamais le montrer.
create table if not exists public.acces (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  code text not null references public.invitations (code) on update cascade on delete cascade,
  cree timestamptz not null default now()
);
create index if not exists acces_code on public.acces (code);
alter table public.acces enable row level security;
revoke all on table public.acces from anon, authenticated;
grant select (user_id) on table public.acces to authenticated;
grant insert (user_id, code) on table public.acces to authenticated;
drop policy if exists "voir son accès" on public.acces;
create policy "voir son accès" on public.acces for select
  to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "entrer un code" on public.acces;
create policy "entrer un code" on public.acces for insert
  to authenticated with check ((select auth.uid()) = user_id);

-- 3. Le contenu du livre : espace privé, réservé aux invités ------------------
insert into storage.buckets (id, name, public) values ('contenu', 'contenu', false)
  on conflict (id) do update set public = false;

drop policy if exists "lire le contenu connecté" on storage.objects;
drop policy if exists "lire le contenu invité" on storage.objects;
create policy "lire le contenu invité" on storage.objects for select
  to authenticated using (
    bucket_id = 'contenu' and exists (select 1 from public.acces where user_id = (select auth.uid()))
  );
-- Aucune règle d'écriture : seul le script d'envoi, avec la clé secrète, peut déposer des fichiers.
