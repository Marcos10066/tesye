-- OrçaToque: sem mensalidade (sem limite de envios) e exclusão da própria conta.

-- 1) promo_active() é o que libera envios ilimitados. Hoje depende da data de lançamento e
--    faria o limite de 5 voltar 15 dias depois. Passa a valer sempre.
create or replace function private.promo_active() returns boolean
language sql stable security definer set search_path = '' as $$ select true $$;
revoke all on function private.promo_active() from public, anon, authenticated;

-- 2) A pessoa apaga só a própria conta; empresa, catálogo e orçamentos caem em cascata.
create or replace function public.owner_delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.owner_delete_account() from public, anon, authenticated;
grant execute on function public.owner_delete_account() to authenticated;
