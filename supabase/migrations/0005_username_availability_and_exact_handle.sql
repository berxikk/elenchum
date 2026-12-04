-- ============================================================================
-- 0005_username_availability_and_exact_handle.sql
-- Tam kullanıcı adı kaydı ve benzersizlik kontrolü RPC'si
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_username text;
  fallback_username text;
begin
  requested_username := lower(
    regexp_replace(
      coalesce(new.raw_user_meta_data ->> 'username', ''),
      '[^a-zA-Z0-9_]',
      '',
      'g'
    )
  );

  if char_length(requested_username) between 3 and 24 then
    insert into public.profiles (id, username, display_name)
    values (
      new.id,
      requested_username,
      coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), requested_username)
    );
  else
    fallback_username := 'u_' || substr(replace(new.id::text, '-', ''), 1, 10);
    insert into public.profiles (id, username, display_name)
    values (
      new.id,
      fallback_username,
      coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), fallback_username)
    );
  end if;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.is_username_available(p_username text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := lower(trim(coalesce(p_username, '')));
begin
  if v_clean !~ '^[a-z0-9_]{3,24}$' then
    return false;
  end if;

  return not exists (
    select 1
    from public.profiles
    where lower(username) = v_clean
  );
end;
$$;

grant execute on function public.is_username_available(text) to anon, authenticated;
