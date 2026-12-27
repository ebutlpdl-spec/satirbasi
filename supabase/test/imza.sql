-- Deneme imzaları: rastgele anahtarlar ve bildirim servislerine giden gerçek jetonlar.
create temp table a as select g, (public.p256_carp(g)).* from (
  select 1::numeric g union all select 2 union all select 3 union all select 115792089210356248762697446949407573529996955224135760342422259061068512044368
  union all select 1 + public.bayt_sayi(extensions.gen_random_bytes(32)) % 115792089210356248762697446949407573529996955224135760342422259061068512044368 from generate_series(1, 60)) s;
select json_build_object('x', public.b64url(public.sayi_bayt(x)), 'y', public.b64url(public.sayi_bayt(y)), 'd', public.b64url(public.sayi_bayt(g)), 'metin', 'Işıklı yol ' || g, 'imza', public.es256(g, 'Işıklı yol ' || g)) from a;
select json_build_object('jeton', jeton, 'kaynak', kaynak, 'acik', public.b64url(acik)) from public.bildirim_jetonlari, public.bildirim_anahtari_gizli;
