-- Only the Next.js server holds the Supabase secret. No CV, transcript or recording columns.
create table if not exists public.nusa_private (
  id text primary key,
  payload text not null default '',
  expires_at timestamptz,
  counter integer not null default 0
);
alter table public.nusa_private enable row level security;
revoke all on public.nusa_private from anon,authenticated,public;
grant select,insert,delete,update on public.nusa_private to service_role;
create index if not exists nusa_expiry on public.nusa_private(expires_at);
create or replace function public.nusa_take(k text, ttl integer, ceiling integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare accepted integer;
begin
 if ttl<1 or ceiling<1 or k not like 'limit:%' then return false; end if;
 delete from public.nusa_private where expires_at < now();
 insert into public.nusa_private(id,expires_at,counter) values(k,now()+make_interval(secs=>ttl),1)
 on conflict(id) do update set counter=public.nusa_private.counter+1
 where public.nusa_private.counter<ceiling returning counter into accepted;
 return accepted is not null;
end; $$;
revoke execute on function public.nusa_take(text,integer,integer) from public,anon,authenticated;
grant execute on function public.nusa_take(text,integer,integer) to service_role;
