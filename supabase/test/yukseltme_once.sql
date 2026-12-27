-- 1.2 şemasında iki kişilik bir oda.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a','a@ornek.test'), ('00000000-0000-0000-0000-00000000000b','b@ornek.test');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
insert into public.kayitlar (tablo, id, veri, guncellendi) values ('ayarlar','ayar','{"ad":"Elif"}',1);
create temp table k as select public.oda_kur('Eski oda') ->> 'kod' kod;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$ begin if public.odaya_katil((select kod from k)) ->> 'tamam' is distinct from 'true' then raise exception 'katılamadı'; end if; end $$;
