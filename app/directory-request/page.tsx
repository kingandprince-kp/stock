kingandprince-kp
stock
Repository navigation
Code
Issues
Pull requests
Actions
Projects
Wiki
Security and quality
Insights
Settings
stock/app/directory-request
/

in
develop/next-stock-checker

Edit

Preview
Indent mode

Indent size

Line wrap mode

Editing page.tsx file contents
1
2
3
4
5
6
7
8
9
10
11
12
13
14
15
16
17
18
19
20
"use client";
import {useEffect,useRef,useState} from 'react';
import Script from 'next/script';
type TS={render:(el:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void;reset:(id:string)=>void};
const origin='https://studio.kp-music-data.workers.dev',today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date());
const field:React.CSSProperties={display:'block',width:'100%',minWidth:0,maxWidth:'100%',boxSizing:'border-box',border:'1px solid #9b8c98',borderRadius:4,padding:8,fontFamily:'inherit',fontSize:13,fontWeight:400,color:'#373d44',background:'#fff',lineHeight:1.5};
export default function DirectoryRequest(){const [embedded,setEmbedded]=useState(false),[botError,setBotError]=useState(false),[kind,setKind]=useState('addition'),[source,setSource]=useState('stores'),[values,setValues]=useState<Record<string,string>>({prefecture:'',city:'',name:'',phone:'',chain:'',oricon:'unknown',billboard:'unknown',officialUrl:'',note:'',detail:'',evidence:''}),[loaded,setLoaded]=useState(false),[ready,setReady]=useState(false),[token,setToken]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[message,setMessage]=useState('');const root=useRef<HTMLDivElement>(null),widget=useRef<HTMLDivElement>(null),sending=useRef(false),widgetId=useRef('');const turnstile=()=> (window as unknown as {turnstile?:TS}).turnstile;const draftKey='directory-request:'+kind+':'+source;
 useEffect(()=>{const q=new URLSearchParams(location.search),k=q.get('kind')==='bug'?'bug':'addition',s=q.get('source')==='serial'?'serial':'stores';setKind(k);setSource(s);setEmbedded(k==='addition'&&q.get('embedded')==='1');try{const v=JSON.parse(sessionStorage.getItem('directory-request:'+k+':'+s)||'null');if(v&&typeof v==='object')setValues(old=>Object.fromEntries(Object.keys(old).map(key=>[key,typeof v[key]==='string'?v[key]:old[key]])));}catch{}setLoaded(true);},[]);
 useEffect(()=>{if(!loaded)return;const dirty=!done&&Object.entries(values).some(([k,v])=>['oricon','billboard'].includes(k)?v!=='unknown':!!v.trim());let saved=false;try{if(done||!dirty)sessionStorage.removeItem(draftKey);else sessionStorage.setItem(draftKey,JSON.stringify(values));saved=true;}catch{}parent.postMessage({type:'directory-form-state',dirty,busy,saved:saved||!dirty,clearDraft:done||!dirty,draft:dirty?values:null},origin);},[loaded,values,done,busy,draftKey]);
 useEffect(()=>{if(!root.current)return;const notify=()=>parent.postMessage({type:'directory-form-height',height:Math.ceil(root.current!.getBoundingClientRect().height)+8},origin);const observer=new ResizeObserver(notify);observer.observe(root.current);notify();return()=>observer.disconnect();},[]);
 useEffect(()=>{if(!ready||!widget.current||!turnstile()||!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)return;const id=turnstile()!.render(widget.current,{sitekey:process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,action:'directory-info',size:'compact',appearance:'interaction-only',callback:(t:string)=>{setToken(t);setBotError(false);},'expired-callback':()=>{setToken('');setBotError(true);},'error-callback':()=>{setToken('');setBotError(true);setMessage('Bot確認が完了しませんでした。再確認してください。');}});widgetId.current=id;return()=>turnstile()?.remove(id);},[ready]);
 const touched=useRef(false);
 useEffect(()=>{if(!loaded)return;const receive=(e:MessageEvent)=>{if(e.origin!==origin||e.source!==parent||e.data?.type!=='directory-request-draft-restore'||touched.current||done)return;try{if(sessionStorage.getItem(draftKey))return;}catch{}if(e.data.draft&&typeof e.data.draft==='object')setValues(old=>Object.fromEntries(Object.keys(old).map(k=>[k,typeof e.data.draft[k]==='string'?e.data.draft[k]:old[k]])));};window.addEventListener('message',receive);parent.postMessage({type:'directory-request-draft-request'},origin);return()=>window.removeEventListener('message',receive);},[loaded,draftKey,done]);
 const change=(k:string,v:string)=>{touched.current=true;setValues(old=>({...old,[k]:v}));};
 async function submit(e:React.FormEvent){e.preventDefault();if(sending.current||busy||done||!token)return;sending.current=true;parent.postMessage({type:'directory-form-state',busy:true,dirty:true,saved:false},origin);setBusy(true);try{let id=localStorage.getItem('directory-client-id');if(!id){id=crypto.randomUUID();localStorage.setItem('directory-client-id',id);}const r=await fetch('/api/directory-info',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,source,value:values,clientId:id,token})}),v=await r.json();if(!r.ok)throw Error(v.message||'送信できませんでした。');setDone(true);setMessage('情報提供ありがとうございます。\nいただいた情報は、店舗情報の更新に活用させていただきます。');parent.postMessage({type:'directory-form-complete',height:140},origin);}catch(e){setMessage(e instanceof Error?e.message:'送信できませんでした。');}finally{sending.current=false;setBusy(false);setToken('');if(widgetId.current)turnstile()?.reset(widgetId.current);}}
 return <div lang="ja" ref={root} style={{fontFamily:'Urbanist,Noto Sans JP,sans-serif',fontSize:13,lineHeight:1.5,color:'#373d44',padding:embedded?'8px 0 0':6,boxSizing:'border-box',width:'100%',background:'#fff'}}><style>{'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}label{display:block;font-size:12px;font-weight:500;color:#555b63}input,select{height:36px}textarea{height:50px;resize:vertical}input::placeholder,textarea::placeholder{font-size:11px;color:#737981;opacity:1}button{font:inherit;font-size:13px}.directory-addition-form{grid-template-columns:repeat(2,minmax(0,1fr))}.directory-addition-form>.full{grid-column:1/-1}.directory-addition-form label{min-width:0}.directory-addition-form>label{display:grid;gap:3px}@media(max-width:270px){.directory-addition-form{grid-template-columns:1fr}}'}</style><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={()=>setReady(true)}/>{!embedded&&<h2 style={{fontSize:14,fontWeight:600,margin:'0 0 8px'}}>{kind==='bug'?'不具合・要望':'未掲載店舗の追加リクエスト'}</h2>}{!done&&<form className={kind==='addition'?'directory-addition-form':undefined} style={{display:'grid',gap:8,minWidth:0}} onSubmit={submit}>{kind==='addition'?<><label><span>都道府県 <span style={{color:'#8b3653',fontWeight:600}}>(必須)</span></span><select required style={field} value={values.prefecture} onChange={e=>change('prefecture',e.target.value)}><option value="">選択してください</option>{'北海道 青森県 岩手県 秋田県 宮城県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ').map(p=><option key={p}>{p}</option>)}</select></label>{[['city','市区町村',true,100],['name','店舗名',true,150],['phone','店舗の電話番号',true,30],['chain','チェーン名',false,100]].map(([k,t,required,max])=><label className={k==='city'?undefined:'full'} key={String(k)}><span>{String(t)}{required?<> <span style={{color:'#8b3653',fontWeight:600}}>(必須)</span></>:' (任意)'}</span><input style={field} type={k==='phone'?'tel':'text'} required={Boolean(required)} maxLength={Number(max)} placeholder={k==='name'?'支店名・施設名を含む正式名称':k==='phone'?'店舗の公式電話番号を入力':String(t)+'を入力'} value={values[String(k)]} onChange={e=>change(String(k),e.target.value)}/>{k==='phone'&&<span style={{fontSize:11,fontWei
}



Use Control + Shift + m to toggle the tab key moving focus. Alternatively, use esc then tab to move to the next interactive element on the page.
