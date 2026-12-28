create extension if not exists pgcrypto with schema extensions;

do $$
begin
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'account_type'
  ) then
    create type public.account_type as enum ('driver', 'shop', 'mobile', 'parts', 'roadside');
  end if;
end
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text not null unique,
  full_name text,
  account_type public.account_type not null default 'driver',
  city text,
  avatar_path text,
  low_data_mode boolean not null default false,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if exists (
    select 1 from public.profiles
    where account_type::text not in ('driver', 'shop', 'mobile', 'parts')
  ) then
    raise exception 'Invalid account_type values found in public.profiles';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'account_type'
      and data_type in ('text', 'character varying')
  ) then
    alter table public.profiles
      alter column account_type type public.account_type
      using account_type::public.account_type;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'account_type'
      and data_type = 'USER-DEFINED'
      and udt_name <> 'account_type'
  ) then
    raise exception 'Unexpected account_type type in public.profiles';
  end if;
end
$$;

do $$
begin
  if to_regprocedure('public.profiles_guard_role_change()') is null then
    create function public.profiles_guard_role_change()
    returns trigger
    language plpgsql
    as $function$
    begin
      -- Trusted server-side operations have no end-user auth.uid(); retain their
      -- ability to provision profiles while protecting browser/mobile callers.
      if auth.uid() is not null
         and current_setting('app.allow_account_type_change', true) is distinct from 'on' then
        if tg_op = 'INSERT' and (
          new.account_type <> 'driver' or new.onboarding_completed
        ) then
          raise exception 'Role must be registered through set_my_account_type';
        end if;

        if tg_op = 'UPDATE' and (
          new.account_type is distinct from old.account_type or
          new.onboarding_completed is distinct from old.onboarding_completed
        ) then
          raise exception 'Role must be registered through set_my_account_type';
        end if;
      end if;
      return new;
    end
    $function$;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'profiles_guard_role_change'
      and tgrelid = 'public.profiles'::regclass
  ) then
    create trigger profiles_guard_role_change
    before insert or update on public.profiles
    for each row execute function public.profiles_guard_role_change();
  end if;
end
$$;

do $$
begin
  if to_regprocedure('public.set_my_account_type(account_type)') is null
     and to_regprocedure('public.set_my_account_type(text)') is null then
    create function public.set_my_account_type(p_account_type public.account_type)
    returns boolean
    language plpgsql
    security definer
    set search_path = public, extensions
    as $function$
    declare
      v_user_id uuid := auth.uid();
      v_phone text;
      v_profile_id uuid;
    begin
      if v_user_id is null then
        raise exception 'Not authenticated';
      end if;

      select phone into v_phone from auth.users where id = v_user_id;
      if v_phone is null then
        raise exception 'Phone not found';
      end if;

      perform set_config('app.allow_account_type_change', 'on', true);

      insert into public.profiles (id, phone, account_type, onboarding_completed)
      values (v_user_id, v_phone, p_account_type, true)
      on conflict (id) do update
        set account_type = excluded.account_type,
            onboarding_completed = true,
            updated_at = now()
        where coalesce(profiles.onboarding_completed, false) = false
        returning id into v_profile_id;

      if v_profile_id is null then
        raise exception 'Role already completed or profile could not be updated';
      end if;

      return true;
    end
    $function$;

    revoke all on function public.set_my_account_type(public.account_type) from public;
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute 'revoke all on function public.set_my_account_type(public.account_type) from anon';
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute 'grant execute on function public.set_my_account_type(public.account_type) to authenticated';
    end if;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_select_own'
  ) then
    create policy profiles_select_own on public.profiles
    for select using (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_insert_own'
  ) then
    create policy profiles_insert_own on public.profiles
    for insert with check (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_update_own'
  ) then
    create policy profiles_update_own on public.profiles
    for update using (auth.uid() = id) with check (auth.uid() = id);
  end if;
end
$$;

alter table public.profiles enable row level security;
