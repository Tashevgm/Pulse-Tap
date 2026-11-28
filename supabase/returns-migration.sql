-- Additive returns storage. Run once in the linked project's SQL editor.
begin;

create table if not exists public.return_requests (
  id uuid primary key default gen_random_uuid(),
  client_request_id uuid not null unique,
  request_hash text not null,
  reference text not null unique,
  order_id uuid references public.checkout_orders(id) on delete set null,
  submission jsonb not null,
  status text not null default 'new' check (status in ('new','reviewing','awaiting_return','received','refunded','replaced','closed')),
  tracking_number text not null default '',
  refund jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists return_requests_order_idx on public.return_requests(order_id);
create index if not exists return_requests_created_idx on public.return_requests(created_at desc);
create index if not exists return_requests_status_created_idx on public.return_requests(status, created_at desc);

create table if not exists public.return_request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.return_requests(id) on delete cascade,
  actor_id uuid,
  status text not null,
  private_note text not null default '',
  customer_message text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists return_events_request_idx on public.return_request_events(request_id, created_at);

create table if not exists public.return_email_outbox (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.return_requests(id) on delete cascade,
  message_key text not null unique,
  kind text not null check(kind in ('owner','receipt','update')),
  payload jsonb not null,
  state text not null default 'pending' check(state in ('pending','sending','sent','failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  lease_id uuid,
  claimed_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists return_email_due_idx on public.return_email_outbox(state, next_attempt_at);
create index if not exists return_email_request_idx on public.return_email_outbox(request_id);

alter table public.return_requests enable row level security;
alter table public.return_request_events enable row level security;
alter table public.return_email_outbox enable row level security;
revoke all on public.return_requests, public.return_request_events, public.return_email_outbox from public, anon, authenticated;
grant select, insert, update, delete on public.return_requests, public.return_request_events, public.return_email_outbox to service_role;

create or replace function public.create_return_request(p_client_id uuid, p_hash text, p_submission jsonb, p_order_id uuid default null)
returns public.return_requests language plpgsql set search_path = public, pg_temp as $$
declare r public.return_requests; new_id uuid := gen_random_uuid();
begin
  -- An advisory lock also serialises concurrent first submissions with this key.
  perform pg_advisory_xact_lock(hashtextextended(p_client_id::text, 0));
  select * into r from public.return_requests where client_request_id = p_client_id;
  if found then
    if r.request_hash <> p_hash then raise exception 'RETURN_ID_CONFLICT'; end if;
    return r;
  end if;
  insert into public.return_requests(id, client_request_id, request_hash, reference, submission, order_id)
  values(new_id, p_client_id, p_hash, 'PT-RET-' || upper(substr(replace(new_id::text, '-', ''), 1, 12)), p_submission, p_order_id)
  returning * into r;
  insert into public.return_request_events(request_id, status) values(r.id, 'new');
  insert into public.return_email_outbox(request_id, message_key, kind, payload)
  select r.id, r.id::text || '/' || k, k, jsonb_build_object('submission', r.submission, 'reference', r.reference)
  from unnest(array['owner','receipt']) k;
  return r;
end $$;

create or replace function public.claim_return_email(p_id uuid)
returns setof public.return_email_outbox language sql set search_path = public, pg_temp as $$
  update public.return_email_outbox set state = 'sending', attempts = attempts + 1, lease_id = gen_random_uuid(), claimed_at = now()
  where id = p_id and attempts < 8 and next_attempt_at <= now()
    and (state in ('pending','failed') or (state = 'sending' and claimed_at < now() - interval '5 minutes'))
  returning *;
$$;

create or replace function public.update_return_request(
  p_id uuid, p_version integer, p_actor uuid, p_status text, p_tracking text,
  p_note text, p_message text, p_notify boolean, p_order_id uuid, p_refund jsonb
) returns public.return_requests language plpgsql set search_path = public, pg_temp as $$
declare r public.return_requests;
begin
  select * into r from public.return_requests where id = p_id for update;
  if not found then raise exception 'RETURN_NOT_FOUND'; end if;
  if r.version <> p_version then raise exception 'RETURN_VERSION_CONFLICT'; end if;
  if p_status = 'refunded' and (p_refund is null or p_refund->>'status' <> 'succeeded') then
    raise exception 'VERIFIED_REFUND_REQUIRED';
  end if;
  -- Once linked, a request cannot silently move to a different order.
  if r.order_id is not null and p_order_id is distinct from r.order_id then raise exception 'RETURN_ORDER_CONFLICT'; end if;
  update public.return_requests set status = p_status, tracking_number = p_tracking,
    order_id = p_order_id, refund = coalesce(p_refund, refund), version = version + 1, updated_at = now()
  where id = p_id returning * into r;
  insert into public.return_request_events(request_id, actor_id, status, private_note, customer_message)
  values(r.id, p_actor, p_status, p_note, case when p_notify then p_message else '' end);
  if p_notify then
    insert into public.return_email_outbox(request_id, message_key, kind, payload)
    values(r.id, r.id::text || '/update/' || r.version, 'update', jsonb_build_object(
      'to', r.submission->>'email', 'reference', r.reference, 'status', r.status,
      'message', p_message, 'tracking', r.tracking_number, 'refund', r.refund));
  end if;
  return r;
end $$;

-- Only trusted server code may invoke these functions. None use SECURITY DEFINER.
revoke all on function public.create_return_request(uuid,text,jsonb,uuid) from public, anon, authenticated;
revoke all on function public.claim_return_email(uuid) from public, anon, authenticated;
revoke all on function public.update_return_request(uuid,integer,uuid,text,text,text,text,boolean,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.create_return_request(uuid,text,jsonb,uuid) to service_role;
grant execute on function public.claim_return_email(uuid) to service_role;
grant execute on function public.update_return_request(uuid,integer,uuid,text,text,text,text,boolean,uuid,jsonb) to service_role;
commit;
