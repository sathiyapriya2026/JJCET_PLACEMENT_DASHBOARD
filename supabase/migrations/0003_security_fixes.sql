-- KAN-11: let the server end all sessions of a user (e.g. after a password reset).
create or replace function public.revoke_user_sessions(uid uuid) returns void
language sql security definer set search_path = public, auth as
$$ delete from auth.sessions where user_id = uid $$;
revoke all on function public.revoke_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.revoke_user_sessions(uuid) to service_role;

-- KAN-14: failed-login log used for rate limiting (written by the service role only).
create table public.login_attempts (
  id bigint generated always as identity primary key,
  username text not null,
  ip text,
  created_at timestamptz not null default now()
);
create index login_attempts_username_idx on public.login_attempts (username, created_at desc);
create index login_attempts_ip_idx on public.login_attempts (ip, created_at desc);
alter table public.login_attempts enable row level security;  -- no policies: no client access
grant all on public.login_attempts to service_role;
grant usage, select on all sequences in schema public to service_role;
