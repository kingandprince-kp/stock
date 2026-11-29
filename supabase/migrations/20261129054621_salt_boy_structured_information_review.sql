create or replace function public.salt_boy_update_billboard_request_admin(p_request_id bigint,p_proposed_status text,p_detail text,p_evidence text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_inventory_admin() then raise exception '管理者権限がありません。';end if;
 if p_proposed_status is null or p_proposed_status not in ('target','not_target') or nullif(btrim(p_detail),'') is null or length(p_detail)>900 or nullif(btrim(p_evidence),'') is null or length(p_evidence)>1000 then raise exception '対象状況・提供内容・確認方法を入力してください。';end if;
 update public.salt_boy_billboard_info_requests set proposed_status=p_proposed_status,detail=btrim(p_detail),evidence=btrim(p_evidence) where id=p_request_id and status='pending';
 if not found then raise exception '未処理のBillboard情報を選択してください。';end if;
end;$$;
revoke all on function public.salt_boy_update_billboard_request_admin(bigint,text,text,text) from public,anon;
grant execute on function public.salt_boy_update_billboard_request_admin(bigint,text,text,text) to authenticated;
create or replace function public.salt_boy_get_cutoff_source_admin(p_source_type text,p_source_id bigint)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_store bigint;v_detail text;v_evidence text;v_date timestamptz;v_marker text;v_record jsonb;v_cutoff date;
begin
 if not public.is_inventory_admin() then raise exception '管理者権限がありません。';end if;
 if p_source_type='store_info' then
  select store_id,detail,evidence,requested_at into v_store,v_detail,v_evidence,v_date from public.store_info_requests where id=p_source_id and detail like '[SALT BOY%';
  v_marker:='[SALT BOY 店舗情報提供 #'||p_source_id||']';
 elsif p_source_type='store_comment' then
  select store_id,body,null,created_at into v_store,v_detail,v_evidence,v_date from public.salt_boy_store_comments where id=p_source_id;
  v_marker:='[SALT BOY 店舗コメント #'||p_source_id||']';
 else raise exception '投稿の種類が不正です。';end if;
 if v_store is null then raise exception 'SALT BOYの投稿が見つかりません。';end if;
 if not exists(select 1 from public.stores where id=v_store and store_type='physical') then raise exception '実店舗の締め時間だけ登録できます。';end if;
 select to_jsonb(f) into v_record from public.salt_boy_first_week_info f where store_id=v_store and product_id is null and purchase_variant is null;
 select cutoff_date into v_cutoff from public.salt_boy_first_week_settings where id;
 return jsonb_build_object('store_id',v_store,'detail',v_detail,'evidence',v_evidence,'requested_at',v_date,'marker',v_marker,'record',v_record,'cutoff_date',v_cutoff);
end;$$;
revoke all on function public.salt_boy_get_cutoff_source_admin(text,bigint) from public,anon;
grant execute on function public.salt_boy_get_cutoff_source_admin(text,bigint) to authenticated;
create or replace function public.salt_boy_apply_store_cutoff_admin(p_source_type text,p_source_id bigint,p_value jsonb)
returns void language plpgsql security definer set search_path=public as $$
declare v_source jsonb;v_value jsonb;v_evidence text;v_note text;v_kind text;
begin
 if not public.is_inventory_admin() then raise exception '管理者権限がありません。';end if;
 v_source:=public.salt_boy_get_cutoff_source_admin(p_source_type,p_source_id);
 v_kind:=p_value->>'cutoff_kind';
 if nullif(p_value->>'cutoff_date','') is null or v_kind is null or v_kind not in ('closing','time') then raise exception '締切日と締め時間の区分を入力してください。';end if;
 if v_kind='time' and nullif(p_value->>'cutoff_time','') is null then raise exception '指定時刻を入力してください。';end if;
 if nullif(btrim(p_value->>'evidence'),'') is null or length(p_value->>'evidence')>850 or length(coalesce(p_value->>'note',''))>400 then raise exception '確認方法は850文字以内、補足は400文字以内で入力してください。';end if;
 v_evidence:=(v_source->>'marker')||chr(10)||btrim(p_value->>'evidence');
 v_note:=(v_source->>'marker')||case when nullif(btrim(p_value->>'note'),'') is not null then chr(10)||btrim(p_value->>'note') else '' end;
 v_value:=jsonb_build_object('store_id',v_source->'store_id','product_id',null,'purchase_variant',null,
  'cutoff_kind',v_kind,'cutoff_date',p_value->>'cutoff_date',
  'cutoff_time',case when v_kind='time' then nullif(p_value->>'cutoff_time','') end,
  'closing_time',case when v_kind='closing' then nullif(p_value->>'closing_time','') end,
  'closing_verified_date',case when v_kind='closing' and nullif(p_value->>'closing_time','') is not null then p_value->>'cutoff_date' end,
  'evidence',v_evidence,'note',v_note);
 perform public.salt_boy_save_first_week(v_value,false);
 if p_source_type='store_info' then
  update public.store_info_requests set request_type='first_week_cutoff',status='approved',reviewed_at=now(),reviewed_by=auth.uid(),updated_at=now() where id=p_source_id;
 end if;
end;$$;
revoke all on function public.salt_boy_apply_store_cutoff_admin(text,bigint,jsonb) from public,anon;
grant execute on function public.salt_boy_apply_store_cutoff_admin(text,bigint,jsonb) to authenticated;
create or replace function public.salt_boy_withdraw_store_cutoff_request_admin(p_request_id bigint)
returns void language plpgsql security definer set search_path=public as $$
declare v_source jsonb;
begin
 if not public.is_inventory_admin() then raise exception '管理者権限がありません。';end if;
 v_source:=public.salt_boy_get_cutoff_source_admin('store_info',p_request_id);
 if exists(select 1 from public.salt_boy_first_week_info where store_id=(v_source->>'store_id')::bigint and product_id is null and strpos(evidence,v_source->>'marker')=1) then
  perform public.salt_boy_save_first_week(jsonb_build_object('store_id',v_source->'store_id','product_id',null,'purchase_variant',null),true);
 end if;
 update public.store_info_requests set status='withdrawn',reviewed_at=now(),reviewed_by=auth.uid(),updated_at=now() where id=p_request_id;
end;$$;
revoke all on function public.salt_boy_withdraw_store_cutoff_request_admin(bigint) from public,anon;
grant execute on function public.salt_boy_withdraw_store_cutoff_request_admin(bigint) to authenticated;
