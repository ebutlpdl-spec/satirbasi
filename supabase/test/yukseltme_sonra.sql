-- 1.3'e geçince oda ve üyeler yerinde, ikinci oda kurulabiliyor.
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$ begin
  if public.odalarim() -> 'odalar' -> 0 ->> 'ad' is distinct from 'Eski oda' then raise exception 'BAŞARISIZ: oda kayboldu'; end if;
  if jsonb_array_length(public.odalarim() -> 'kisiler') <> 2 then raise exception 'BAŞARISIZ: üyeler kayboldu'; end if;
  if public.odam() ->> 'ad' is distinct from 'Eski oda' then raise exception 'BAŞARISIZ: eski sürüm odayı göremiyor'; end if;
  if public.oda_kur('Yeni oda') ->> 'id' is null then raise exception 'BAŞARISIZ: ikinci oda kurulamadı'; end if;
  if jsonb_array_length(public.odalarim() -> 'odalar') <> 2 then raise exception 'BAŞARISIZ: iki oda görünmüyor'; end if;
  raise notice 'tamam: 1.2 veritabanı kayıpsız yükseltildi';
end $$;
