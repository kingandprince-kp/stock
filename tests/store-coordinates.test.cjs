const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
function load(file,mocks){
 const mod={exports:{}};
 const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',code)(n=>{if(n in mocks)return mocks[n];throw Error(n);},mod,mod.exports);
 return mod.exports;
}
test('geocoding uses point precision rather than address normalization precision',async()=>{
 const helper=load('app/lib/store-geocoding.ts',{'@geolonia/normalize-japanese-addresses':{normalize:async()=>({pref:'大阪府',city:'堺市美原区',level:8,point:{lat:34.54202,lng:135.55838,level:3}})}});
 const point=await helper.geocodeStoreAddress('大阪府堺市美原区黒山22番1','大阪府','堺市');
 assert.deepEqual(point,{latitude:34.54202,longitude:135.55838,precision:3});
 await assert.rejects(()=>helper.geocodeStoreAddress('大阪府堺市美原区黒山22番1','東京都','堺市'),/一致しません/);
 await assert.rejects(()=>helper.geocodeStoreAddress('','大阪府','堺市'),/住所が未登録/);
 const low=load('app/lib/store-geocoding.ts',{'@geolonia/normalize-japanese-addresses':{normalize:async()=>({pref:'大阪府',city:'堺市',point:{lat:34.5,lng:135.5,level:2}})}});
 await assert.rejects(()=>low.geocodeStoreAddress('大阪府堺市','大阪府','堺市'),/町域・番地/);
});
test('coordinate API enforces admin authorization and saves actual store address and failures',async()=>{
 const oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://test.invalid';process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='test';
 let admin=true,type='physical',geoFailure=false,geoCount=0;let manualRecord={};const calls=[];
 const db={auth:{getUser:async()=>({data:{user:{id:'test'}},error:null})},
 rpc:async(name,args)=>{calls.push({name,args});return {data:name==='is_inventory_admin'?admin:null,error:null};},
 from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{id:1252,address:'大阪府堺市美原区黒山22番1',prefecture:'大阪府',city:'堺市',store_type:type,...manualRecord},error:null})})})})};
 const route=load('app/api/salt-boy/store-coordinates/route.ts',{'@supabase/supabase-js':{createClient:()=>db},'@/app/lib/store-geocoding':{geocodeStoreAddress:async()=>{geoCount++;if(geoFailure)throw Error('一時的な取得失敗');return {latitude:34.54202,longitude:135.55838,precision:3};}}});
 const request=(token,extra={})=>new Request('https://site.invalid/api/salt-boy/store-coordinates',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer test'}:{})},body:JSON.stringify({storeId:1252,address:'偽の住所',...extra})});
 try{
  assert.equal((await route.POST(request(false))).status,401);
  admin=false;assert.equal((await route.POST(request(true))).status,403);assert.equal(geoCount,0);
  admin=true;const success=await route.POST(request(true));assert.equal(success.status,200);
  assert.equal((await success.json()).precision,3);
  let saved=calls.filter(c=>c.name==='save_store_coordinates_admin').at(-1);
  assert.equal(saved.args.p_address,'大阪府堺市美原区黒山22番1');assert.equal(saved.args.p_latitude,34.54202);
  const beforeManual=geoCount;
  assert.equal((await route.POST(request(true,{latitude:34.5410071,longitude:135.5601934}))).status,200);
  assert.equal(geoCount,beforeManual);
  const manualCall=calls.filter(c=>c.name==='save_manual_store_coordinates_admin').at(-1);
  assert.equal(manualCall.args.p_latitude,34.5410071);
  assert.equal((await route.POST(request(true,{latitude:34.5}))).status,400);
  manualRecord={coordinate_manual:true,coordinate_address:'大阪府堺市美原区黒山22番1',latitude:34.5410071,longitude:135.5601934,coordinate_precision:8};
  assert.equal((await route.POST(request(true))).status,200);assert.equal(geoCount,beforeManual);
  manualRecord={};
  geoFailure=true;assert.equal((await route.POST(request(true))).status,422);
  saved=calls.filter(c=>c.name==='save_store_coordinates_admin').at(-1);
  assert.equal(saved.args.p_error,'一時的な取得失敗');assert.equal(saved.args.p_latitude,null);
  type='online';const count=geoCount;assert.equal((await route.POST(request(true))).status,400);assert.equal(geoCount,count);
 }finally{
  if(oldUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;
  if(oldKey===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=oldKey;
 }
});
test('store approval automatically geocodes physical shops; coordinate failure does not register twice',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../app/admin/page.tsx'),'utf8');
 const start=source.indexOf('  async function handleApproveRequest() {');
 const end=source.indexOf('  async function handleRejectRequest(',start);
 const func=source.slice(start,end);
 const requestEdit={requestId:20,storeType:'physical',prefecture:'大阪府',city:'堺市',name:'検証店舗',chainName:'HMV',address:'大阪府堺市美原区黒山22番1',phone:'',businessHours:'',officialUrl:'',onlineUrl:'',oriconTarget:true,billboardStatus:'target'};
 for(const fail of [false,true]){
  const calls=[],messages=[],errors=[],geos=[];
  const run=new Function('requestEdit','window','supabase','updateStoreCoordinates','setErrorMessage','setMessage','setRequestProcessingId','setRequestEdit','loadAdminData','parseManualCoordinates','return '+func)(
   requestEdit,{confirm:()=>true},{rpc:async(name)=>{calls.push(name);return {data:1252,error:null};}},
   async id=>{geos.push(id);if(fail)throw Error('取得失敗');return '座標を保存しました。';},
   s=>errors.push(s),s=>messages.push(s),()=>{},()=>{},async()=>{},()=>undefined);
  await run();assert.deepEqual(calls,['approve_store_request_admin']);assert.deepEqual(geos,[1252]);
  assert.ok(messages.some(s=>s.includes('店舗を正式登録しました')));
  if(fail)assert.ok(errors.some(s=>s.includes('店舗の登録は完了しましたが')));
 }
});

test('manual input accepts decimal degrees and rejects DMS or incomplete pairs',()=>{
 const {parseManualCoordinates}=load('app/admin/store-coordinates.ts',{'@/app/lib/supabase':{supabase:{}}});
 assert.deepEqual(parseManualCoordinates('34.5410071','135.5601934'),{latitude:34.5410071,longitude:135.5601934});
 assert.equal(parseManualCoordinates('',''),undefined);
 for(const pair of [['34.5',''],['34度32分27.63秒','135度33分36.7秒'],['135.5','34.5'],['NaN','135.5']])assert.throws(()=>parseManualCoordinates(...pair),/Degree形式/);
});

test('approval sends entered degree coordinates to the save API',async()=>{
 const {parseManualCoordinates}=load('app/admin/store-coordinates.ts',{'@/app/lib/supabase':{supabase:{}}});
 const src=fs.readFileSync(path.join(__dirname,'../app/admin/page.tsx'),'utf8');
 const func=src.slice(src.indexOf('  async function handleApproveRequest() {'),src.indexOf('  async function handleRejectRequest('));
 const edit={manualLatitude:'34.5410071',manualLongitude:'135.5601934',requestId:20,storeType:'physical',prefecture:'大阪府',city:'堺市',name:'検証店舗',chainName:'HMV',address:'大阪府堺市美原区黒山22番1',phone:'',businessHours:'',officialUrl:'',onlineUrl:'',oriconTarget:true,billboardStatus:'target'};
 const points=[];
 const run=new Function('requestEdit','window','supabase','updateStoreCoordinates','setErrorMessage','setMessage','setRequestProcessingId','setRequestEdit','loadAdminData','parseManualCoordinates','return '+func)(edit,{confirm:()=>true},{rpc:async()=>({data:1252,error:null})},async(id,point)=>{points.push({id,point});return '保存済み';},()=>{},()=>{},()=>{},()=>{},async()=>{},parseManualCoordinates);
 await run();assert.deepEqual(points,[{id:1252,point:{latitude:34.5410071,longitude:135.5601934}}]);
});
