create table public.foods (
  id uuid primary key default gen_random_uuid(),
  class_name text not null unique,
  display_name text not null,
  kcal_per_100g numeric not null,
  protein_g numeric not null,
  fat_g numeric not null,
  carbs_g numeric not null
);

alter table public.foods enable row level security;

create policy "Foods are readable by everyone"
  on public.foods
  for select
  to public
  using (true);

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  image_path text not null,
  class_name text not null,
  portion_grams numeric not null,
  total_kcal numeric not null,
  created_at timestamptz not null default now()
);

alter table public.meals enable row level security;

create policy "Users can read their own meals"
  on public.meals
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own meals"
  on public.meals
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own meals"
  on public.meals
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public)
values ('food-photos', 'food-photos', false)
on conflict (id) do nothing;

create policy "Users can read their own food photos"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'food-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Users can upload their own food photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'food-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Users can delete their own food photos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'food-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
