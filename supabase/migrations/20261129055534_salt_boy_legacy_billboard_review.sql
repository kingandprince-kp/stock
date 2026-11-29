create or replace function public.salt_boy_apply_legacy_billboard_admin(p_source_id bigint,p_proposed_status text,p_detail text,p_evidence text)
returns void language plpgsql security definer set search_path=public as $$
declare r public.store_info_requests%rowtype;v_id bigint;
begin
 if not public.is_inventory_admin() then raise exception '管理者権限がありません。';end if;
 select * into r from public.store_info_requests where id=p_source_id and detail like '[SALT BOY・Billboard集計]%' for update;
 if not found then raise exception 'SALT BOYのBillboard投稿が見つかりません。';end if;
 select id into v_id from public.salt_boy_billboard_info_requests where source_store_info_id=p_source_id for update;
 if v_id is null then
  insert into public.salt_boy_billboard_info_requests(store_id,proposed_status,detail,evidence,client_hash,requested_at,source_store_info_id)
  values(r.store_id,p_proposed_status,p_detail,p_evidence,r.client_hash,r.requested_at,r.id) returning id into v_id;
 end if;
 perform public.salt_boy_update_billboard_request_admin(v_id,p_proposed_status,p_detail,p_evidence);
 perform public.salt_boy_review_billboard_info_request_admin(v_id,true);
 update public.store_info_requests set status='approved',reviewed_at=now(),reviewed_by=auth.uid(),updated_at=now() where id=r.id;
end;$$;
revoke all on function public.salt_boy_apply_legacy_billboard_admin(bigint,text,text,text) from public,anon;
grant execute on function public.salt_boy_apply_legacy_billboard_admin(bigint,text,text,text) to authenticated;
