import { createHash, createHmac } from "crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {validCdOptions} from "@/app/lib/directory-cd-options";
export const dynamic = "force-dynamic";
const fail=(message:string,status=400)=>NextResponse.json({message},{status});
export async function POST(request:Request){
 const secret=process.env.TURNSTILE_SECRET_KEY, key=process.env.SUPABASE_SERVICE_ROLE_KEY, url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 if(!secret||!key||!url)return fail("現在受付できません。",503);
 if(request.headers.get("origin")!=="https://kingandprince-stock.vercel.app")return fail("送信元が正しくありません。",403);
 try{
 const raw=await request.text();if(raw.length>10000)return fail("入力が長すぎます。");
 const b=JSON.parse(raw);
 const cdOptions=b.cdOptions??[];if(!validCdOptions(cdOptions)||(b.category!=="cd"&&cdOptions.length))return fail("CD取り扱い情報の選択をご確認ください。");
 const {storeId,category,detail,evidence,confirmedOn,workName,proposedBillboard,clientId,token}=b;
 const kind=b.kind||'info',source=b.source||'stores';if(!['info','addition','bug'].includes(kind)||!['stores','serial'].includes(source))return fail("入力をご確認ください。");
 if(kind!=='info'){const v=b.value;if(!v||typeof v!=='object'||JSON.stringify(v).length>8000)return fail("入力をご確認ください。");if(kind==='bug'&&(typeof v.detail!=='string'||!v.detail.trim()||v.detail.length>1000||typeof v.evidence!=='string'||v.evidence.length>1000))return fail("内容をご確認ください。");if(kind==='addition'&&(typeof v.phone!=='string'||v.phone.length>30||!/^0[0-9]{9,10}$/.test(v.phone.normalize('NFKC').replace(/[^0-9]/g,''))))return fail("店舗の公式電話番号をご確認ください。");if(kind==='addition'&&(typeof v.name!=='string'||!v.name.trim()||v.name.length>150||typeof v.prefecture!=='string'||!v.prefecture||typeof v.city!=='string'||!v.city.trim()||v.city.length>100||(v.address!=null&&(typeof v.address!=='string'||v.address.length>500))||typeof v.chain!=='string'||v.chain.length>100||!['target','not_target','unknown'].includes(v.oricon)||!['target','not_target','unknown'].includes(v.billboard)||typeof v.officialUrl!=='string'||v.officialUrl.length>2048||typeof v.note!=='string'||v.note.length>1000))return fail("店舗名・所在地・入力内容をご確認ください。");if(kind==='addition'&&v.officialUrl){try{const u=new URL(v.officialUrl);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return fail("公式サイトURLをご確認ください。");}catch{return fail("公式サイトURLをご確認ください。");}}}
 if(typeof clientId!=="string"||!/^[-a-f0-9]{36}$/.test(clientId)||typeof token!=="string"||!token||token.length>2048)return fail("入力項目とBot確認をご確認ください。");
 if(kind==='info'&&(!Number.isSafeInteger(storeId)||!["hours","cd","billboard","cutoff","other"].includes(category)||typeof detail!=="string"||(!detail.trim()&&!(category==="hours"&&b.operatingChange==="closed"))||detail.length>1000||typeof evidence!=="string"||!evidence.trim()||evidence.length>1000||typeof confirmedOn!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(confirmedOn)||typeof clientId!=="string"||!/^[-a-f0-9]{36}$/.test(clientId)||typeof token!=="string"||token.length>2048||!token))return fail("入力項目とBot確認をご確認ください。");
 if(workName!=null&&(typeof workName!=="string"||workName.length>200))return fail("作品名をご確認ください。");
 const ip=(request.headers.get("x-vercel-forwarded-for")||request.headers.get("x-forwarded-for")||"").split(",")[0].trim();
 if(!ip)return fail("送信元を確認できません。",403);
 const verify=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret,response:token,remoteip:ip}),signal:AbortSignal.timeout(8000)});
 const result=await verify.json();
 if(!verify.ok||result.success!==true||result.hostname!=="kingandprince-stock.vercel.app"||result.action!=="directory-info")return fail("Bot確認が完了していません。再度お試しください。",403);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const clientHash=createHash("sha256").update(clientId).digest("hex"),ipHash=createHmac("sha256",secret).update(ip).digest("hex");
 const {error}=kind==='info'?await db.rpc("directory_submit_v3",{p_store_id:storeId,p_category:category,p_cd_options:cdOptions,p_detail:detail,p_evidence:evidence,p_confirmed_on:confirmedOn,p_work_name:workName||null,p_proposed_billboard:proposedBillboard||null,p_client_hash:clientHash,p_ip_hash:ipHash,p_source:source,p_operating_change:category==="hours"?(b.operatingChange||"other"):null}):await db.rpc("directory_submit_request",{p_kind:kind,p_source:source,p_value:b.value,p_client_id:clientId,p_client_hash:clientHash,p_ip_hash:ipHash});
 if(error)return fail(error.message==="rate_limited"?"短時間の連続送信はできません。時間をおいてお試しください。":"店舗情報を受け付けられませんでした。入力と店舗の掲載状況をご確認ください。",error.message==="rate_limited"?429:400);
 return NextResponse.json({ok:true});
 }catch{return fail("送信できませんでした。時間をおいてお試しください。",503);}
}


