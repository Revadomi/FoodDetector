-- Три типові порції (грами) для кожного класу: мала / середня / велика.
alter table public.foods
  add column if not exists portion_small_g  numeric,
  add column if not exists portion_medium_g numeric,
  add column if not exists portion_large_g  numeric;

alter table public.foods
  add constraint foods_portions_order_check check (
    portion_small_g is null
    or (portion_small_g > 0
        and portion_small_g < portion_medium_g
        and portion_medium_g < portion_large_g)
  );
