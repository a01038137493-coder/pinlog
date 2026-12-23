-- 28. 보안 강화 (2026-12-23, OWASP A01 접근 제어 · A02 암호 · A05 설정)
-- 전부 멱등 — 재실행 안전

-- 1) 권한 상승 차단: profiles 수정 정책은 "본인 행"만 확인하고 칸을 가리지 않아
--    일반 회원이 자기 role / is_admin 을 바꿔 관리자가 될 수 있었다.
--    API(authenticated·anon)로는 권한 칸을 절대 못 바꾸고, 부여는 SQL 로만 한다.
--    security invoker 여야 current_user 가 실제 호출 역할이 된다.
create or replace function public.guard_profile_privileges()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.role is distinct from 'student' or coalesce(new.is_admin, false) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.role is distinct from old.role or new.is_admin is distinct from old.is_admin then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if (new.status is distinct from old.status
      or new.management_level is distinct from old.management_level)
     and not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_profile_privileges on public.profiles;
create trigger trg_guard_profile_privileges before insert or update on public.profiles
  for each row execute function public.guard_profile_privileges();

-- 2) 외부에서 부를 이유가 없는 관리자 권한 함수의 실행 권한 회수
revoke execute on function public.refresh_demo_account() from public, anon, authenticated;
revoke execute on function public.admin_service_stats() from public, anon;
grant  execute on function public.admin_service_stats() to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_new_user_connect_key() from public, anon, authenticated;

-- 3) 연결 암호: 예측 가능한 random() → 암호용 난수, 10자 → 16자 (새 가입자부터, 기존 키는 그대로)
create or replace function public.handle_new_user_connect_key()
returns trigger security definer set search_path = public, extensions
language plpgsql as $$
declare
  chars text := 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  rnd bytea := extensions.gen_random_bytes(16);
  key text := '';
begin
  if new.email is null or new.email like '%@pinlog.app' then
    return new;
  end if;
  for i in 0..15 loop
    key := key || substr(chars, (get_byte(rnd, i) % length(chars)) + 1, 1);
  end loop;
  insert into public.connect_keys (user_id, password) values (new.id, key)
    on conflict (user_id) do nothing;
  update auth.users
     set encrypted_password = extensions.crypt(key, extensions.gen_salt('bf'))
   where id = new.id;
  return new;
end $$;

-- 4) 저장소 업로드 제한
update storage.buckets set file_size_limit = 26214400 where id = 'clips';
update storage.buckets set file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'] where id = 'avatars';

-- 5) 핀로그 클립 앱: 기기별 켜짐/꺼짐 상태
create table if not exists public.clip_devices (
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null check (length(device_id) between 8 and 64),
  name text not null check (length(name) between 1 and 60),
  platform text not null check (platform in ('mac','windows','ios','android')),
  enabled boolean not null default true,
  app_version text check (length(app_version) <= 20),
  last_seen timestamptz not null default now(),
  primary key (user_id, device_id)
);
alter table public.clip_devices enable row level security;
drop policy if exists clip_devices_own on public.clip_devices;
create policy clip_devices_own on public.clip_devices for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.clip_devices from anon;
-- 기기 시계가 틀려도 상태가 맞도록 서버 시각으로 기록
create or replace function public.clip_devices_touch()
returns trigger language plpgsql set search_path = public as $$
begin new.last_seen := now(); return new; end $$;
drop trigger if exists trg_clip_devices_touch on public.clip_devices;
create trigger trg_clip_devices_touch before insert or update on public.clip_devices
  for each row execute function public.clip_devices_touch();
