-- Run once in a dedicated Supabase project's SQL editor.
-- Only the server's service role may access the following tables and functions.
begin;

create table public.wicklow_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text check (char_length(nickname) between 1 and 16),
  look jsonb
);

create table public.wicklow_rooms (
  code text primary key,
  revision bigint not null,
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.wicklow_results (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  hand_no integer not null,
  seat_id integer not null,
  played_at timestamptz not null,
  mode text not null check(mode in ('holdem','plo')),
  heads_up boolean not null,
  net bigint not null,
  vpip smallint not null,
  pfr smallint not null,
  three_chance smallint not null,
  three_bet smallint not null,
  aggressive integer not null,
  calls integer not null,
  showdown smallint not null,
  showdown_win smallint not null,
  scoop smallint not null,
  primary key (user_id,session_id,hand_no),
  unique(session_id,hand_no,seat_id)
);

alter table public.wicklow_profiles enable row level security;
alter table public.wicklow_rooms enable row level security;
alter table public.wicklow_results enable row level security;

revoke all on public.wicklow_profiles,public.wicklow_rooms,public.wicklow_results from public,anon,authenticated;
grant select,insert,update on public.wicklow_profiles,public.wicklow_rooms to service_role;
grant delete on public.wicklow_rooms to service_role;
grant select,insert on public.wicklow_results to service_role;

-- Persist the room and all newly finished hands together. A delayed retry
-- cannot roll back a newer snapshot or add the same earnings twice.
create function public.wicklow_save(room_code text,version_no bigint,room_state jsonb,results jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
  insert into public.wicklow_rooms as r(code,revision,snapshot)
    values(room_code,version_no,room_state)
    on conflict(code) do update set revision=excluded.revision,
      snapshot=excluded.snapshot,updated_at=now()
    where r.revision<excluded.revision;
  if not found then return; end if;
  insert into public.wicklow_results
    select * from jsonb_populate_recordset(null::public.wicklow_results,results)
    on conflict(user_id,session_id,hand_no) do nothing;
end
$$;

-- Return the viewer's session summaries and a private leaderboard covering
-- only opponents they've actually played. No opponent history or IDs leave SQL.
create function public.wicklow_career(viewer uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
with mine as (
  select * from public.wicklow_results where user_id=viewer
), sessions as (
  select min(played_at) as started,max(played_at) as latest,count(*) as hands,
    sum(net) as net,coalesce(sum(net) filter(where mode='holdem'),0) as holdem,
    coalesce(sum(net) filter(where mode='plo'),0) as plo,
    count(*) filter(where mode='holdem') as holdem_hands,
    sum(vpip) as vpip,sum(pfr) as pfr,sum(three_chance) as chances,sum(three_bet) as raises,
    sum(aggressive) as aggressive,sum(calls) as calls,sum(showdown) as showdowns,
    sum(showdown_win) as wins,sum(scoop) as scoops
  from mine group by session_id
), shared as (
  select r.user_id,count(*) as shared_hands,
    count(*) filter(where m.heads_up) as duels,
    count(*) filter(where m.heads_up and m.net>0) as victories,
    count(*) filter(where m.heads_up and m.net<0) as losses,
    coalesce(sum(m.net) filter(where m.heads_up),0) as versus
  from mine m join public.wicklow_results r using(session_id,hand_no)
  where r.user_id<>viewer group by r.user_id
), board as (
  select coalesce(p.nickname,'Player') as name,r.user_id=viewer as me,
    count(*) as hands,sum(r.net) as net,s.shared_hands,s.duels,s.victories,s.losses,s.versus
  from public.wicklow_results r
    left join shared s on s.user_id=r.user_id
    left join public.wicklow_profiles p on p.user_id=r.user_id
  where r.user_id=viewer or s.user_id is not null
  group by r.user_id,p.nickname,s.shared_hands,s.duels,s.victories,s.losses,s.versus
)
select jsonb_build_object(
  'sessions',coalesce((select jsonb_agg(s order by s.started,s.latest) from sessions s),'[]'::jsonb),
  'board',coalesce((select jsonb_agg(b order by b.net desc,b.hands desc,b.name) from board b),'[]'::jsonb)
)
$$;

revoke execute on function public.wicklow_save(text,bigint,jsonb,jsonb),public.wicklow_career(uuid) from public,anon,authenticated;
grant execute on function public.wicklow_save(text,bigint,jsonb,jsonb),public.wicklow_career(uuid) to service_role;

commit;
