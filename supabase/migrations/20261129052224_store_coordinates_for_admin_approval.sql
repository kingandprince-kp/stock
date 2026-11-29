alter table public.stores
 add column if not exists latitude double precision,
 add column if not exists longitude double precision,
 add column if not exists coordinate_precision integer,
 add column if not exists coordinate_address text,
 add column if not exists coordinate_source text,
 add column if not exists coordinate_checked_at timestamptz,
 add column if not exists coordinate_error text;
create or replace function public.save_store_coordinates_admin(
 p_store_id bigint,p_address text,p_latitude double precision,p_longitude double precision,p_precision integer,p_error text
) returns void language plpgsql security definer set search_path=public as $$
declare s public.stores%rowtype;
begin
 if not public.is_inventory_admin() then raise exception '管理者権限がありません。'; end if;
 select * into s from public.stores where id=p_store_id for update;
 if not found then raise exception '店舗が見つかりません。'; end if;
 if s.store_type <> 'physical' then raise exception '実店舗の座標だけを登録できます。'; end if;
 if btrim(coalesce(s.address,'')) <> btrim(coalesce(p_address,'')) then raise exception '住所が更新されています。座標を再取得してください。'; end if;
 if p_error is null then
  if p_latitude is null or p_longitude is null or p_precision is null
    or not (p_latitude between 20 and 46 and p_longitude between 122 and 154)
    or p_precision not in (3,8) or nullif(btrim(p_address),'') is null then raise exception '有効な住所座標がありません。'; end if;
  update public.stores set latitude=p_latitude,longitude=p_longitude,coordinate_precision=p_precision,
    coordinate_address=btrim(p_address),coordinate_source='Geolonia Japanese Addresses v2',
    coordinate_checked_at=now(),coordinate_error=null where id=p_store_id;
 else
  if length(p_error)>500 then raise exception '座標取得エラーが長すぎます。'; end if;
  update public.stores set
    latitude=case when coordinate_address=btrim(p_address) then latitude else null end,
    longitude=case when coordinate_address=btrim(p_address) then longitude else null end,
    coordinate_precision=case when coordinate_address=btrim(p_address) then coordinate_precision else null end,
    coordinate_address=btrim(coalesce(p_address,'')),coordinate_error=p_error,
    coordinate_checked_at=now() where id=p_store_id;
 end if;
end;
$$;
revoke all on function public.save_store_coordinates_admin(bigint,text,double precision,double precision,integer,text) from public,anon;
grant execute on function public.save_store_coordinates_admin(bigint,text,double precision,double precision,integer,text) to authenticated;
