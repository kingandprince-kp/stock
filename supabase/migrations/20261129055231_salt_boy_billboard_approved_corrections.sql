create or replace function public.salt_boy_update_billboard_request_admin(p_request_id bigint,p_proposed_status text,p_detail text,p_evidence text)
returns void language plpgsql security definer set search_path=public as $$
declare r public.salt_boy_billboard_info_requests%rowtype;
begin
 if not public.is_inventory_admin() then raise exception '管理者権限がありません。';end if;
 if p_proposed_status is null or p_proposed_status not in ('target','not_target') or nullif(btrim(p_detail),'') is null or length(p_detail)>900 or nullif(btrim(p_evidence),'') is null or length(p_evidence)>1000 then raise exception '対象状況・提供内容・確認方法を入力してください。';end if;
 select * into r from public.salt_boy_billboard_info_requests where id=p_request_id for update;
 if not found or r.status not in ('pending','approved') then raise exception '未処理・承認済みのBillboard情報を選択してください。';end if;
 update public.salt_boy_billboard_info_requests set proposed_status=p_proposed_status,detail=btrim(p_detail),evidence=btrim(p_evidence) where id=p_request_id;
 if r.status='approved' then
  update public.stores set billboard_status=p_proposed_status,store_info_updated_at=now() where id=r.store_id;
  update public.salt_boy_billboard_info_requests set reviewed_at=now(),reviewed_by=auth.uid() where id=p_request_id;
 end if;
end;$$;
revoke all on function public.salt_boy_update_billboard_request_admin(bigint,text,text,text) from public,anon;
grant execute on function public.salt_boy_update_billboard_request_admin(bigint,text,text,text) to authenticated;
