begin;
do $$
declare
 v_admin uuid;v_req bigint;v_cutoff bigint;v_other bigint;v_msg text;
 v_old_billboard text;v_old_cutoff text;v_comment_store bigint;
begin
 select md5(coalesce(jsonb_agg(to_jsonb(r) order by id)::text,'')) into v_old_billboard from public.billboard_info_requests r;
 select first_week_cutoff_note into v_old_cutoff from public.stores where id=77;
 update public.stores set billboard_status='check_store' where id=77;
 if not has_function_privilege('anon','public.salt_boy_submit_billboard_info_request(bigint,text,text,text,text)','EXECUTE') then raise exception 'TEST_FAILED_public_submit';end if;
 if has_table_privilege('anon','public.salt_boy_billboard_info_requests','SELECT') then raise exception 'TEST_FAILED_public_table_read';end if;
 if has_function_privilege('anon','public.salt_boy_review_billboard_info_request_admin(bigint,boolean)','EXECUTE') then raise exception 'TEST_FAILED_public_review';end if;
 v_req:=public.salt_boy_submit_billboard_info_request(77,'target','対象と確認','店頭確認','salt-billboard-regression-client');
 begin
  perform public.salt_boy_submit_billboard_info_request(77,'target','対象と確認','店頭確認','salt-billboard-regression-client');
  raise exception 'TEST_FAILED_duplicate';
 exception when others then get stacked diagnostics v_msg=message_text;if v_msg<>'この店舗への情報は送信済みです。時間をおいてお試しください。' then raise;end if;end;
 v_other:=public.salt_boy_submit_billboard_info_request(77,'target','別の確認','電話確認','salt-billboard-other-client');
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 begin
  perform public.salt_boy_review_billboard_info_request_admin(v_req,true);
  raise exception 'TEST_FAILED_nonadmin_review';
 exception when others then get stacked diagnostics v_msg=message_text;if v_msg<>'管理者権限がありません。' then raise;end if;end;
 select user_id into v_admin from public.admins limit 1;
 perform set_config('request.jwt.claim.sub',v_admin::text,true);
 perform public.salt_boy_update_billboard_request_admin(v_req,'not_target','対象外と訂正','店員さん確認');
 perform public.salt_boy_review_billboard_info_request_admin(v_req,true);
 if (select billboard_status from public.stores where id=77)<>'not_target' then raise exception 'TEST_FAILED_billboard_public_status';end if;
 if (select status from public.salt_boy_billboard_info_requests where id=v_other)<>'rejected' then raise exception 'TEST_FAILED_competing_salt_report';end if;
 perform public.salt_boy_review_billboard_info_request_admin(v_req,true);
 perform public.salt_boy_update_billboard_request_admin(v_req,'target','承認後に対象へ訂正','公式確認');
 if (select billboard_status from public.stores where id=77)<>'target' then raise exception 'TEST_FAILED_approved_correction';end if;
 perform public.submit_store_info_request_v2(77,'other',null,'[SALT BOY・Billboard集計] 旧フォームからの対象外情報','店頭確認','salt-legacy-billboard-test-client',null,null,null,null,null,null);
 select id into v_other from public.store_info_requests where client_hash=md5('salt-legacy-billboard-test-client') and store_id=77 order by id desc limit 1;
 perform public.salt_boy_apply_legacy_billboard_admin(v_other,'not_target','対象外とのこと','店頭確認');
 if (select billboard_status from public.stores where id=77)<>'not_target' then raise exception 'TEST_FAILED_legacy_review';end if;
 if not exists(select 1 from public.salt_boy_billboard_info_requests where source_store_info_id=v_other and status='approved') then raise exception 'TEST_FAILED_legacy_provenance';end if;
 if (select md5(coalesce(jsonb_agg(to_jsonb(r) order by id)::text,'')) from public.billboard_info_requests r) is distinct from v_old_billboard then raise exception 'TEST_FAILED_sohoney_billboard_changed';end if;
 perform public.submit_store_info_request_v2(77,'first_week_cutoff',null,'[SALT BOY・初週集計の締め時間] 17時まで','店頭確認','salt-cutoff-regression-client',null,null,null,null,null,null);
 select id into v_cutoff from public.store_info_requests where client_hash=md5('salt-cutoff-regression-client') and store_id=77 order by id desc limit 1;
 perform public.salt_boy_apply_store_cutoff_admin('store_info',v_cutoff,jsonb_build_object('cutoff_date','2026-11-29','cutoff_kind','time','cutoff_time','17:00','evidence','店頭で確認','note','検証'));
 if not exists(select 1 from public.salt_boy_first_week_info where store_id=77 and product_id is null and cutoff_date='2026-11-29' and cutoff_kind='time' and cutoff_time='17:00' and evidence like '%店舗情報提供 #%') then raise exception 'TEST_FAILED_firstweek_public_record';end if;
 if (select status from public.store_info_requests where id=v_cutoff)<>'approved' then raise exception 'TEST_FAILED_firstweek_approval';end if;
 if (select first_week_cutoff_note from public.stores where id=77) is distinct from v_old_cutoff then raise exception 'TEST_FAILED_sohoney_cutoff_changed';end if;
 perform public.salt_boy_withdraw_store_cutoff_request_admin(v_cutoff);
 if exists(select 1 from public.salt_boy_first_week_info where store_id=77 and product_id is null) then raise exception 'TEST_FAILED_firstweek_withdraw';end if;
 select store_id into v_comment_store from public.salt_boy_store_comments where id=37;
 if v_comment_store is null then raise exception 'TEST_FAILED_comment_source_missing';end if;
 perform public.salt_boy_apply_store_cutoff_admin('store_comment',37,jsonb_build_object('cutoff_date','2026-11-29','cutoff_kind','closing','closing_time','21:00','evidence','締切当日の閉店時刻を確認'));
 if not exists(select 1 from public.salt_boy_first_week_info where store_id=v_comment_store and product_id is null and cutoff_kind='closing' and closing_time='21:00' and closing_verified_date='2026-11-29' and evidence like '%店舗コメント #37%') then raise exception 'TEST_FAILED_comment_cutoff';end if;
end;
$$;
rollback;