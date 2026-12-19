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
 if(!Number.isSafeInteger(storeId)||!["hours","cd","billboard","cutoff","other"].includes(category)||typeof detail!=="string"||!detail.trim()||detail.length>1000||typeof evidence!=="string"||!evidence.trim()||evidence.length>1000||typeof confirmedOn!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(confirmedOn)||typeof clientId!=="string"||!/^[-a-f0-9]{36}$/.test(clientId)||typeof token!=="string"||token.length>2048||!token)return fail("入力項目とBot確認をご確認ください。");
 if(workName!=null&&(typeof workName!=="string"||workName.length>200))return fail("作品名をご確認ください。");
 const ip=(request.headers.get("x-vercel-forwarded-for")||request.headers.get("x-forwarded-for")||"").split(",")[0].trim();
 if(!ip)return fail("送信元を確認できません。",403);
 const verify=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret,response:token,remoteip:ip}),signal:AbortSignal.timeout(8000)});
 const result=await verify.json();
 if(!verify.ok||result.success!==true||result.hostname!=="kingandprince-stock.vercel.app"||result.action!=="directory-info")return fail("Bot確認が完了していません。再度お試しください。",403);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error}=await db.rpc("directory_submit_with_options",{p_store_id:storeId,p_category:category,p_cd_options:cdOptions,p_detail:detail,p_evidence:evidence,p_confirmed_on:confirmedOn,p_work_name:workName||null,p_proposed_billboard:proposedBillboard||null,p_client_hash:createHash("sha256").update(clientId).digest("hex"),p_ip_hash:createHmac("sha256",secret).update(ip).digest("hex")});
 if(error)return fail(error.message==="rate_limited"?"短時間の連続送信はできません。時間をおいてお試しください。":"店舗情報を受け付けられませんでした。入力と店舗の掲載状況をご確認ください。",error.message==="rate_limited"?429:400);
 return NextResponse.json({ok:true});
 }catch{return fail("送信できませんでした。時間をおいてお試しください。",503);}
}
