-- Existing hands used 20 cents. Older writers may still omit the blind.
begin;
alter table public.wicklow_results add column if not exists big_blind bigint check (big_blind > 0);

create or replace function public.wicklow_career(viewer uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
with mine as (
  select * from public.wicklow_results where user_id=viewer
), sessions as (
  select min(played_at) as started,max(played_at) as latest,count(*) as hands,
    sum(net) as net,coalesce(sum(net) filter(where mode='holdem'),0) as holdem,
    coalesce(sum(net) filter(where mode='plo'),0) as plo,
    count(*) filter(where mode='holdem') as holdem_hands,
    coalesce(sum(net::numeric / coalesce(big_blind,20)) filter(where mode='holdem'),0) as holdem_bb,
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

commit;
