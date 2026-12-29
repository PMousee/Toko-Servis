
-- ============================================================================
-- 8. STRICT AUTH GATE & CUSTOMER REGISTRATION RPC
-- ============================================================================

drop policy if exists "products_select_public" on public.products;
drop policy if exists "products_select_authenticated" on public.products;
create policy "products_select_authenticated" on public.products
  for select to authenticated
  using (true);

drop policy if exists "service_catalog_prices_select_public" on public.service_catalog_prices;
drop policy if exists "service_catalog_prices_select_authenticated" on public.service_catalog_prices;
create policy "service_catalog_prices_select_authenticated" on public.service_catalog_prices
  for select to authenticated
  using (is_active = true or (select private.is_staff()));

revoke execute on function public.get_public_queue_count() from public, anon;
grant execute on function public.get_public_queue_count() to authenticated;

revoke execute on function public.lookup_service_ticket(text) from public, anon;
grant execute on function public.lookup_service_ticket(text) to authenticated;

revoke execute on function public.respond_service_approval(text, text) from public, anon;
grant execute on function public.respond_service_approval(text, text) to authenticated;

revoke execute on function public.create_service_ticket(text, text, text, text, public.device_type, text, text, date, text, bigint, text, text) from public, anon;
grant execute on function public.create_service_ticket(text, text, text, text, public.device_type, text, text, date, text, bigint, text, text) to authenticated;

revoke execute on function public.create_online_order(bigint, integer, text, text, text, text) from public, anon;
grant execute on function public.create_online_order(bigint, integer, text, text, text, text) to authenticated;

create or replace function public.register_customer(
  p_full_name text,
  p_email text,
  p_password text,
  p_phone text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := trim(coalesce(p_full_name, ''));
  v_email text := lower(trim(coalesce(p_email, '')));
  v_phone text := trim(coalesce(p_phone, ''));
  v_user_id uuid := gen_random_uuid();
begin
  if length(v_name) < 2 then
    raise exception 'Nama lengkap minimal 2 karakter.';
  end if;
  if v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
    raise exception 'Format email tidak valid.';
  end if;
  if length(coalesce(p_password, '')) < 6 then
    raise exception 'Kata sandi minimal 6 karakter.';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Email sudah terdaftar.';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, confirmation_token, recovery_token,
    email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, is_sso_user, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id, 'authenticated', 'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(), '', '', '', '',
    '{"provider":"email","providers":["email"],"role":"pelanggan"}'::jsonb,
    jsonb_build_object('full_name', v_name, 'phone', v_phone),
    now(), now(), false, false
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(), v_user_id, v_user_id::text,
    jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
    'email', now(), now(), now()
  );

  return jsonb_build_object(
    'id', v_user_id,
    'full_name', v_name,
    'email', v_email,
    'phone', v_phone,
    'role', 'pelanggan'
  );
end;
$$;

grant execute on function public.register_customer(text, text, text, text) to anon, authenticated;
