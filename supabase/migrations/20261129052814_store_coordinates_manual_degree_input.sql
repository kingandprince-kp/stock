create or replace function public.save_manual_store_coordinates_admin(
 p_store_id bigint,p_address text,p_latitude double precision,p_longitude double precision
) returns void language plpgsql security definer set search_path=public as $$
declare s public.stores%rowtype;
begin
 if not public.is_inventory_admin() then raise exception '管理者権限がありません。'; end if;
 select * into s from public.stores where id=p_store_id for update;
 if not found then raise exception '店舗が見つかりません。'; end if;
 if s.store_type is distinct from 'physical' then raise exception '実店舗の座標だけを登録できます。'; end if;
 if nullif(btrim(p_address),'') is null or btrim(s.address) is distinct from btrim(p_address) then raise exception '住所が更新されています。内容を確認して保存してください。'; end if;
 if p_latitude is null or p_longitude is null or not(p_latitude between 20 and 46 and p_longitude between 122 and 154) then raise exception 'Degree形式の緯度・経度を確認してください。'; end if;
 update public.stores set latitude=p_latitude,longitude=p_longitude,coordinate_precision=8,
   coordinate_address=btrim(p_address),coordinate_source='管理者入力(Degree形式)',
   coordinate_checked_at=now(),coordinate_error=null,coordinate_manual=true where id=p_store_id;
end;
$$;
revoke all on function public.save_manual_store_coordinates_admin(bigint,text,double precision,double precision) from public,anon;
grant execute on function public.save_manual_store_coordinates_admin(bigint,text,double precision,double precision) to authenticated;
