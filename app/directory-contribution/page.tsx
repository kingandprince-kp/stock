"use client";
import { useEffect,useRef,useState } from "react";
import Script from "next/script";
type Turnstile={render:(el:HTMLElement,options:Record<string,unknown>)=>string;reset:(id:string)=>void;remove:(id:string)=>void};
const origin="https://studio.kp-music-data.workers.dev";
const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Tokyo"}).format(new Date());
export default function DirectoryContribution(){
 const [botError,setBotError]=useState(false);
 const [storeId,setStoreId]=useState(0),[billboard,setBillboard]=useState(false),[category,setCategory]=useState("hours"),[detail,setDetail]=useState(""),[evidence,setEvidence]=useState(""),[confirmedOn,setConfirmedOn]=useState(today),[workName,setWorkName]=useState(""),[proposedBillboard,setProposedBillboard]=useState("target"),[token,setToken]=useState(""),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[done,setDone]=useState(false);
 const widget=useRef<HTMLDivElement>(null),root=useRef<HTMLDivElement>(null),widgetId=useRef("");
 const ts=()=> (window as unknown as {turnstile?:Turnstile}).turnstile;
 useEffect(()=>{const q=new URLSearchParams(location.search);setStoreId(Number(q.get("store")));setBillboard(q.get("billboard")==="1");if(q.get("category")==="cd")setCategory("cd"); const el=root.current;if(!el)return;const notify=()=>parent.postMessage({type:"directory-form-height",height:Math.ceil(el.getBoundingClientRect().height)+4},origin);const ro=new ResizeObserver(notify);ro.observe(el);notify();return()=>ro.disconnect();},[]);
 useEffect(()=>{if(!ready||!widget.current||!ts()||!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)return;const id=ts()!.render(widget.current,{sitekey:process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,action:"directory-info",size:"compact",callback:(t:string)=>{setToken(t);setBotError(false);},"expired-callback":()=>{setToken("");setBotError(true);},"error-callback":()=>{setToken("");setBotError(true);}});widgetId.current=id;return()=>{ts()?.remove(id);widgetId.current="";};},[ready]);
 const client=useRef("");
 async function submit(e:React.FormEvent){e.preventDefault();if(busy||!token||!storeId)return;setBusy(true);setMessage("");try{if(!client.current){client.current=crypto.randomUUID();try{const saved=localStorage.getItem("directory-client-id");if(saved)client.current=saved;else localStorage.setItem("directory-client-id",client.current);}catch{}}const res=await fetch("/api/directory-info",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({storeId,category,detail,evidence,confirmedOn,workName,proposedBillboard,clientId:client.current,token})});const result=await res.json();if(!res.ok)throw Error(result.message);setDone(true);setMessage("情報提供ありがとうございます。管理者が確認後、必要な情報を反映します。");}catch(e){setMessage(e instanceof Error?e.message:"送信できませんでした。");}finally{setBusy(false);setToken("");if(widgetId.current)ts()?.reset(widgetId.current);}}
 return <div ref={root} style={{fontFamily:"Noto Sans JP, sans-serif",fontSize:13,lineHeight:1.6,color:"#373d44",background:"#fff",padding:6,boxSizing:"border-box",overflowWrap:"anywhere"}}>
 <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={()=>setReady(true)}/>
 {!done&&<form onSubmit={submit} style={{display:"grid",gap:8}}>
 <label>情報の種類<select style={field} value={category} onChange={e=>setCategory(e.target.value)}><option value="hours">営業時間・営業状況</option><option value="cd">CD取り扱い情報</option>{billboard&&<option value="billboard">Billboard対象情報</option>}<option value="cutoff">初週集計の締め時間</option><option value="other">その他の店舗情報</option></select></label>
 {category==="billboard"&&<label>集計対象<select style={field} value={proposedBillboard} onChange={e=>setProposedBillboard(e.target.value)}><option value="target">対象</option><option value="not_target">対象外</option></select></label>}
 {category==="cutoff"&&<label>対象作品(任意)<input style={field} value={workName} maxLength={200} onChange={e=>setWorkName(e.target.value)}/></label>}
 <label>提供する内容<textarea style={field} rows={3} required maxLength={1000} value={detail} onChange={e=>setDetail(e.target.value)}/></label>
 <label>確認方法・ソース(必須)<textarea style={field} rows={2} required maxLength={1000} value={evidence} onChange={e=>setEvidence(e.target.value)}/></label>
 <label>確認日<input style={field} required type="date" max={today()} value={confirmedOn} onChange={e=>setConfirmedOn(e.target.value)}/></label>
 <div ref={widget} style={{width:"100%",minWidth:0}}/><div role="status" style={{fontSize:12,color:"#594B2C"}}>{token?"Bot確認済み":botError?"Bot確認が完了しませんでした。再確認してください。":"Bot確認が完了すると送信できます。"}{botError&&<button type="button" style={{display:"block",textDecoration:"underline",color:"#345B80"}} onClick={()=>{setBotError(false);setToken("");if(widgetId.current)ts()?.reset(widgetId.current);}}>Bot確認を再試行</button>}</div><button disabled={busy||!token||!storeId} style={{border:"1px solid #a36f8c",borderRadius:6,padding:8,background:"#f6e7ef",color:"#513348",fontWeight:600,opacity:busy||!token?0.6:1}}>{busy?"送信中…":"送信"}</button>
 </form>}<p role="status">{message}</p></div>
}
const field:React.CSSProperties={width:"100%",maxWidth:"100%",minWidth:0,display:"block",boxSizing:"border-box",border:"1px solid #b9aab6",borderRadius:5,padding:6,font:"inherit",background:"white",color:"#373d44"};
