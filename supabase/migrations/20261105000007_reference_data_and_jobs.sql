-- Gaon Ki Sugandh — migration 7: reference data and scheduled jobs.

-- The storefront's category ids are a fixed set in code (src/types CategoryId, animated
-- icons per id). Names only: descriptions/claims shown in the UI must be owner-verified.
insert into public.categories (id, name, hindi_name, sort_order) values
  ('oils',       'Oils',                 'तेल',       1),
  ('atta',       'Atta & Flour',         'आटा',       2),
  ('dal',        'Dal & Pulses',         'दालें',      3),
  ('rice',       'Rice & Grains',        'चावल',      4),
  ('spices',     'Spices & Masalas',     'मसाले',     5),
  ('dairy',      'Ghee & Dairy',         'घी',        6),
  ('essentials', 'Healthy Essentials',   'ज़रूरी सामान', 7)
on conflict (id) do nothing;

-- Release unpaid reservations every 5 minutes (Supabase ships pg_cron; skipped elsewhere).
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron not available; schedule public.release_expired_reservations() externally';
    return;
  end if;
  create extension if not exists pg_cron;
  perform cron.schedule('gks-release-expired-reservations', '*/5 * * * *',
                        'select public.release_expired_reservations()');
end $$;
