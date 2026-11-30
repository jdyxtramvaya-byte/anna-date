-- Anna Date: database schema
create extension if not exists pgcrypto;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_invitation_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins where user_id = auth.uid()
  );
$$;

create table if not exists public.invitation_settings (
  setting_key text primary key,
  setting_value text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.invitation_options (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('time', 'place', 'mood')),
  label text not null check (char_length(label) between 1 and 100),
  description text not null default '',
  icon text not null default '✨',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (category, label)
);

create table if not exists public.invitation_responses (
  id uuid primary key default gen_random_uuid(),
  meeting_date date not null,
  meeting_time text not null,
  place text not null,
  mood text not null,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;
alter table public.invitation_settings enable row level security;
alter table public.invitation_options enable row level security;
alter table public.invitation_responses enable row level security;

drop policy if exists "Admins can view admins" on public.admins;
create policy "Admins can view admins" on public.admins
for select to authenticated using (public.is_invitation_admin());

drop policy if exists "Public can read invitation settings" on public.invitation_settings;
create policy "Public can read invitation settings" on public.invitation_settings
for select to anon, authenticated using (true);

drop policy if exists "Admins manage invitation settings" on public.invitation_settings;
create policy "Admins manage invitation settings" on public.invitation_settings
for all to authenticated using (public.is_invitation_admin())
with check (public.is_invitation_admin());

drop policy if exists "Public can read active options" on public.invitation_options;
create policy "Public can read active options" on public.invitation_options
for select to anon, authenticated using (is_active = true or public.is_invitation_admin());

drop policy if exists "Admins manage options" on public.invitation_options;
create policy "Admins manage options" on public.invitation_options
for all to authenticated using (public.is_invitation_admin())
with check (public.is_invitation_admin());

drop policy if exists "Public can submit response" on public.invitation_responses;
create policy "Public can submit response" on public.invitation_responses
for insert to anon, authenticated
with check (
  meeting_date >= current_date
  and char_length(meeting_time) between 1 and 100
  and char_length(place) between 1 and 200
  and char_length(mood) between 1 and 200
);

drop policy if exists "Admins can read responses" on public.invitation_responses;
create policy "Admins can read responses" on public.invitation_responses
for select to authenticated using (public.is_invitation_admin());

insert into public.invitation_settings (setting_key, setting_value) values
('eyebrow', 'личное приглашение'),
('opening_title', 'Солнышко, у меня к тебе один вопрос…'),
('opening_text', 'Я тут подумал, что нам определённо нужно ещё одно свидание. И, желательно, не последнее 😉'),
('question', 'Пойдёшь со мной?'),
('date_title', 'Когда увидимся?'),
('date_text', 'Дату выбираешь ты. Я подстроюсь и постараюсь освободить этот день.'),
('place_title', 'А место — мой секрет 🤫'),
('place_text', 'Я кое-что придумаю. От тебя требуется только выбрать, какой вариант тебе ближе.'),
('mood_title', 'Какое настроение берём с собой?'),
('mood_text', 'Можно выбрать сразу несколько. Или оставить всё на волю момента.'),
('final_title', 'Тогда это свидание — наше ❤️'),
('final_text', 'Родная, я не обещаю идеальный сценарий. Но обещаю своё внимание, хорошее настроение и желание сделать этот вечер особенным.'),
('final_extra', 'А самое приятное в этом плане — что рядом будешь ты.'),
('signature', 'С нетерпением жду встречи. ❤️'),
('is_open', 'true')
on conflict (setting_key) do nothing;

insert into public.invitation_options (category,label,description,icon,sort_order) values
('time','Днём','','☀️',1),
('time','Вечером','','🌙',2),
('time','После работы','','🕰️',3),
('time','Как получится','','✨',4),
('place','Сюрприз','Доверюсь твоему вкусу','🎁',1),
('place','Уютное место','Посидеть и поболтать','☕',2),
('place','Прогулка','А дальше решим по настроению','🌙',3),
('place','Выберем вместе','Главное — компания','✨',4),
('mood','Микс всего','Немного романтики, юмора и уюта','💫',1),
('mood','Больше романтики','Взгляды, объятия и поцелуи','❤️',2),
('mood','Больше веселья','Смеяться и дурачиться','😁',3),
('mood','Уютный вечер','Без спешки и планов','🕯️',4)
on conflict do nothing;
