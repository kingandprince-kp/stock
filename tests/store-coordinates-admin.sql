begin;
do $$
declare
 v_admin uuid;
 v_message text;
 v_address text;
 v_point jsonb;
begin
 if has_function_privilege('anon','public.save_store_coordinates_admin(bigint,text,double precision,double precision,integer,text)','EXECUTE') then raise exception 'TEST_FAILED_anon_write'; end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 begin
  perform public.save_store_coordinates_admin(1252,'x',34.5,135.5,8,null);
  raise exception 'TEST_FAILED_non_admin';
 exception when others then get stacked diagnostics v_message=message_text;if v_message<>'管理者権限がありません。' then raise; end if;end;
 select user_id into v_admin from public.admins limit 1;
 perform set_config('request.jwt.claim.sub',v_admin::text,true);
 select address into v_address from public.stores where id=1252;
 select jsonb_build_array(latitude,longitude,coordinate_source) into v_point from public.stores where id=1252;
 perform public.save_store_coordinates_admin(1252,v_address,34.54202,135.55838,3,null);
 if (select jsonb_build_array(latitude,longitude,coordinate_source) from public.stores where id=1252) is distinct from v_point then raise exception 'TEST_FAILED_manual_overwritten'; end if;
 update public.stores set coordinate_manual=false where id=1252;
 perform public.save_store_coordinates_admin(1252,v_address,34.54202,135.55838,3,null);
 if not exists(select 1 from public.stores where id=1252 and latitude=34.54202 and coordinate_precision=3 and coordinate_error is null) then raise exception 'TEST_FAILED_save'; end if;
 perform public.save_store_coordinates_admin(1252,v_address,null,null,null,'一時的な取得失敗');
 if not exists(select 1 from public.stores where id=1252 and latitude=34.54202 and coordinate_error='一時的な取得失敗') then raise exception 'TEST_FAILED_valid_point_lost'; end if;
 begin
  perform public.save_store_coordinates_admin(1252,'更新前の住所',34.5,135.5,8,null);
  raise exception 'TEST_FAILED_stale_address';
 exception when others then get stacked diagnostics v_message=message_text;if v_message<>'住所が更新されています。座標を再取得してください。' then raise; end if;end;
 begin
  perform public.save_store_coordinates_admin(1252,v_address,0,0,2,null);
  raise exception 'TEST_FAILED_bad_point';
 exception when others then get stacked diagnostics v_message=message_text;if v_message<>'有効な住所座標がありません。' then raise; end if;end;
 update public.stores set address='大阪府堺市美原区変更後の住所' where id=1252;
 perform public.save_store_coordinates_admin(1252,'大阪府堺市美原区変更後の住所',null,null,null,'取得失敗');
 if (select latitude from public.stores where id=1252) is not null then raise exception 'TEST_FAILED_stale_point_retained'; end if;
end;
$$;
rollback;
\nbegin;
do $$
declare v_admin uuid;v_address text;v_message text;
begin
 select user_id into v_admin from public.admins limit 1;
 perform set_config('request.jwt.claim.sub',v_admin::text,true);
 select address into v_address from public.stores where id=1252;
 perform public.save_manual_store_coordinates_admin(1252,v_address,34.5410071,135.5601934);
 if not exists(select 1 from public.stores where id=1252 and coordinate_manual and latitude=34.5410071 and longitude=135.5601934 and coordinate_source='管理者入力(Degree形式)') then raise exception 'TEST_FAILED_manual_save';end if;
 perform public.save_store_coordinates_admin(1252,v_address,34.54202,135.55838,3,null);
 if not exists(select 1 from public.stores where id=1252 and coordinate_manual and latitude=34.5410071) then raise exception 'TEST_FAILED_manual_degraded';end if;
 begin
  perform public.save_manual_store_coordinates_admin(1252,v_address,135.5,34.5);
  raise exception 'TEST_FAILED_swapped_coordinates';
 exception when others then get stacked diagnostics v_message=message_text;if v_message<>'Degree形式の緯度・経度を確認してください。' then raise;end if;end;
 if has_function_privilege('anon','public.save_manual_store_coordinates_admin(bigint,text,double precision,double precision)','EXECUTE') then raise exception 'TEST_FAILED_anon_manual';end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 begin
  perform public.save_manual_store_coordinates_admin(1252,v_address,34.5,135.5);
  raise exception 'TEST_FAILED_nonadmin_manual';
 exception when others then get stacked diagnostics v_message=message_text;if v_message<>'管理者権限がありません。' then raise;end if;end;
end;
$$;
rollback;