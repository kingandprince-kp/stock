const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
function load(relative,mocks={},cache=new Map()){
  const filename=path.resolve(__dirname,'..',relative);
  if(cache.has(filename))return cache.get(filename).exports;
  const mod={exports:{}};cache.set(filename,mod);
  const source=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function('require','module','exports',source)(name=>{
    if(name in mocks)return mocks[name];
    if(name.startsWith('.'))return load(path.relative(path.resolve(__dirname,'..'),path.resolve(path.dirname(filename),name+'.ts')),mocks,cache);
    return require(name);
  },mod,mod.exports);
  return mod.exports;
}
const {matchesStoreQuery}=load('app/stockchecker/saltboy/store-search.ts');
const {mergeDirectory}=load('app/stockchecker/saltboy/directory-model.ts');
const store=(id,name,extra={})=>({id,name,chain_name:'HMV',prefecture:'東京都',city:'豊島区',address:'東京都豊島区西池袋1-12-1',phone:null,business_hours:null,official_url:null,online_url:null,oricon_target:true,billboard_status:'target',...extra});
test('HMV Ikebukuro matches separated terms, alternate order, fullwidth and supplied aliases',()=>{
  const ike=store(77,'HMVエソラ池袋');
  for(const query of ['HMV 池袋','池袋 HMV','ＨＭＶ　池袋','hmv 池袋','HMV池袋','HMV池袋店','エソラ','池袋']){
    assert.equal(matchesStoreQuery(ike,query),true,query);
  }
  assert.equal(matchesStoreQuery(ike,'HMV 新宿'),false);
  assert.equal(matchesStoreQuery(ike,'   '),true);
  assert.equal(matchesStoreQuery(store(1252,'HMVららぽーと堺',{city:'堺市',prefecture:'大阪府'}),'HMV 堺'),true);
});
test('current DB fields and additions are published without duplicating IDs or reviving hidden shops',()=>{
  const ike=store(77,'HMVエソラ池袋');
  const old=store(214,'アニメイト水戸');
  const online=store(308,'Amazon',{prefecture:'オンライン'});
  const cache={stores:[ike,old,store(999,'DBにない旧店舗')],online_stores:[online]};
  const rows=[
    {...ike,is_active:true,store_type:'physical',phone:'03-3983-5501',business_hours:'更新後営業時間'},
    {...old,is_active:false,store_type:'physical'},
    {...online,is_active:true,store_type:'online'},
    {...store(1252,'HMVららぽーと堺',{prefecture:'大阪府',city:'堺市'}),is_active:true,store_type:'physical'}
  ];
  const result=mergeDirectory(cache,rows);
  assert.deepEqual(result.stores.map(s=>s.id),[77,1252]);
  assert.deepEqual(result.online_stores.map(s=>s.id),[308]);
  assert.equal(result.stores[0].phone,'03-3983-5501');
  assert.equal(result.stores[0].business_hours,'更新後営業時間');
  assert.equal(matchesStoreQuery(result.stores[1],'ららぽーと堺'),true);
  assert.equal('is_active' in result.stores[0],false);
  assert.equal('store_type' in result.stores[0],false);
});
test('existing coordinates survive, but address changes do not retain stale coordinates',()=>{
  const cached=store(77,'HMVエソラ池袋',{latitude:35.7,longitude:139.7});
  const row={...cached,is_active:true,store_type:'physical'};
  assert.equal(mergeDirectory({stores:[cached],online_stores:[]},[row]).stores[0].latitude,35.7);
  assert.equal(mergeDirectory({stores:[cached],online_stores:[]},[{...row,address:'移転先住所'}]).stores[0].latitude,null);
});
test('directory loader reads beyond 1,000 DB rows and works when the coordinate source is unavailable',async()=>{
  const rows=Array.from({length:1001},(_,i)=>({...store(i+1,'店舗'+i),is_active:true,store_type:'physical'}));
  const ranges=[];
  const db={from(table){assert.equal(table,'stores');return{select(columns){assert.equal(columns.includes('cd_handling_note'),false);return{order(){return{range:async(a,b)=>{ranges.push([a,b]);return{data:rows.slice(a,b+1),error:null};}};}};}};}};
  const data=load('app/stockchecker/saltboy/data.ts',{'@supabase/supabase-js':{createClient:()=>db}});
  const oldFetch=global.fetch;
  const oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://test.invalid';process.env.SUPABASE_SERVICE_ROLE_KEY='test';
  global.fetch=async()=>{throw Error('coordinate source unavailable');};
  try{
    const result=await data.loadDirectory();
    assert.equal(result.stores.length,1001);
    assert.deepEqual(ranges,[[0,999],[1000,1999]]);
    assert.equal(result.stores[1000].id,1001);
  }finally{
    global.fetch=oldFetch;
    if(oldUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;
    if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;
  }
});

test('new DB coordinates are used even without the old directory record',()=>{
 const row={...store(1252,'HMVららぽーと堺',{address:'大阪府堺市美原区黒山22番1'}),is_active:true,store_type:'physical',coordinate_address:'大阪府堺市美原区黒山22番1',latitude:34.5410071,longitude:135.5601934,coordinate_precision:8};
 const result=mergeDirectory({stores:[],online_stores:[]},[row]);
 assert.equal(result.stores[0].latitude,34.5410071);assert.equal(result.stores[0].longitude,135.5601934);
 assert.equal(mergeDirectory({stores:[],online_stores:[]},[{...row,address:'移転先'}]).stores[0].latitude,null);
});
