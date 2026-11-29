const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
function harness(file,props,reply,exportName='default'){
 const cells=[];let cursor=0,tree;const calls=[];
 const hooks={useState(initial){const i=cursor++;if(!(i in cells))cells[i]=initial;return[cells[i],v=>{cells[i]=typeof v==='function'?v(cells[i]):v;}];},useRef(initial){const i=cursor++;if(!(i in cells))cells[i]={current:initial};return cells[i];}};
 const jsx={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
 const mod={exports:{}};
 const code=ts.transpileModule(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 new Function('require','module','exports',code)(name=>{
  if(name==='react')return hooks;if(name==='react/jsx-runtime')return jsx;
  if(name==='@/app/lib/supabase')return{supabase:{rpc:async(name,args)=>{calls.push({name,args});return reply(name,args);}}};
  throw Error(name);
 },mod,mod.exports);
 function render(){cursor=0;tree=mod.exports[exportName](props);return tree;}
 function nodes(node,pred){if(node==null||typeof node!=='object')return[];if(Array.isArray(node))return node.flatMap(n=>nodes(n,pred));return[...(pred(node)?[node]:[]),...nodes(node.props?.children,pred)];}
 function text(node){if(node==null||typeof node==='boolean')return'';if(typeof node!=='object')return String(node);if(Array.isArray(node))return node.map(text).join('');return text(node.props?.children);}
 render();
 return{calls,render,get tree(){return tree;},find:pred=>nodes(tree,pred)[0],text,
 async flush(){await new Promise(r=>setImmediate(r));render();}};
}
test('Billboard contributions include an explicit status and use the SALT BOY review queue',async()=>{
 const storage=global.localStorage;global.localStorage={getItem:()=> 'test-browser-billboard-12345'};
 try{
 const h=harness('app/stockchecker/saltboy/support-forms.tsx',{store:{id:1226,billboard_status:'check_store'},online:false},()=>({error:null}), 'StoreContribution');
 h.find(n=>n.props.name==='category').props.onChange({target:{value:'Billboard集計'}});h.render();
 assert.ok(h.find(n=>n.props.name==='billboardStatus'));
 const send=h.find(n=>typeof n.type==='function'&&n.type.name==='SupportForm').props.send;
 const data=new FormData();data.set('category','Billboard集計');data.set('detail','対象外とのこと');data.set('evidence','店員さん確認');data.set('billboardStatus','not_target');
 await send(data);
 assert.equal(h.calls[0].name,'salt_boy_submit_billboard_info_request');
 assert.equal(h.calls[0].args.p_proposed_status,'not_target');
 assert.equal(h.calls[0].args.p_evidence,'店員さん確認');
 data.delete('billboardStatus');await assert.rejects(async()=>send(data),/対象・対象外/);
 data.set('category','初週集計の締め時間');data.set('detail','17時まで');await send(data);
 assert.equal(h.calls[1].name,'submit_store_info_request_v2');assert.equal(h.calls[1].args.p_request_type,'first_week_cutoff');
 data.set('category','その他');await send(data);assert.equal(h.calls[2].args.p_request_type,'other');
 }finally{if(storage===undefined)delete global.localStorage;else global.localStorage=storage;}
});
test('Billboard editor changes target status, detail and source before saving',async()=>{
 let refreshed=0;
 const h=harness('app/admin/billboard-requests.tsx',{requests:[{id:1,store_id:1226,proposed_status:'target',detail:'提供内容',evidence:'確認元',status:'pending',requested_at:'2026-11-29T05:00:00Z',reviewed_at:null,reviewed_by:null,source_store_info_id:null}],stores:[{id:1226,name:'検証店',chain_name:null}],processingId:null,onApprove:()=>{},onReject:()=>{},onDeleteProcessed:()=>{},onUpdated:async()=>{refreshed++;},formatDate:s=>s},()=>({error:null}));
 h.find(n=>n.type==='button'&&h.text(n)==='編集').props.onClick();h.render();
 h.find(n=>n.type==='select').props.onChange({target:{value:'not_target'}});h.render();
 assert.ok(h.find(n=>n.type==='select').props.children.some(n=>n.props.value==='not_target'));
 h.find(n=>n.type==='button'&&h.text(n)==='編集内容を保存').props.onClick();await h.flush();
 assert.equal(h.calls[0].name,'salt_boy_update_billboard_request_admin');assert.equal(h.calls[0].args.p_proposed_status,'not_target');assert.equal(refreshed,1);
});
test('cutoff editor loads current settings and submits date, time and source to the SALT BOY record',async()=>{
 let refreshed=0;
 const h=harness('app/admin/store-cutoff-action.tsx',{sourceType:'store_info',sourceId:60,onSaved:async()=>{refreshed++;}},name=>({error:null,data:name==='salt_boy_get_cutoff_source_admin'?{cutoff_date:'2026-11-29',detail:'17時まで',evidence:'店頭確認',record:null}:null}));
 h.tree.props.onToggle({currentTarget:{open:true}});await h.flush();
 assert.equal(h.find(n=>n.type==='input'&&n.props.type==='date').props.value,'2026-11-29');
 h.find(n=>n.type==='select').props.onChange({target:{value:'time'}});h.render();
 h.find(n=>n.type==='input'&&n.props.type==='time').props.onChange({target:{value:'17:00'}});h.render();
 h.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await h.flush();
 const call=h.calls.find(c=>c.name==='salt_boy_apply_store_cutoff_admin');
 assert.equal(call.args.p_source_id,60);assert.equal(call.args.p_value.cutoff_time,'17:00');assert.equal(call.args.p_value.cutoff_date,'2026-11-29');assert.equal(call.args.p_value.evidence,'店頭確認');assert.equal(refreshed,1);
});

test('approved Billboard entries expose a structured correction and apply action',async()=>{
 const h=harness('app/admin/billboard-requests.tsx',{requests:[{id:1,store_id:1226,proposed_status:'not_target',detail:'対象外',evidence:'店頭確認',status:'approved',requested_at:'2026-11-29T05:00:00Z',reviewed_at:'2026-11-29T05:10:00Z',reviewed_by:null,source_store_info_id:59}],stores:[{id:1226,name:'検証店',chain_name:null}],processingId:null,onApprove:()=>{},onReject:()=>{},onDeleteProcessed:()=>{},onUpdated:async()=>{},formatDate:s=>s},()=>({error:null}));
 h.find(n=>n.type==='button'&&h.text(n)==='編集・反映').props.onClick();h.render();
 h.find(n=>n.type==='select').props.onChange({target:{value:'target'}});h.render();
 h.find(n=>n.type==='button'&&h.text(n)==='保存して店舗に反映').props.onClick();await h.flush();
 assert.equal(h.calls[0].args.p_proposed_status,'target');
});
test('legacy Billboard input can be classified and applied without reposting',async()=>{
 const h=harness('app/admin/legacy-billboard-action.tsx',{sourceId:59,detail:'[SALT BOY・Billboard集計] 対象外とのこと',evidence:'店員さん確認',onSaved:async()=>{}},()=>({error:null}));
 h.find(n=>n.type==='select').props.onChange({target:{value:'not_target'}});h.render();
 h.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await h.flush();
 assert.equal(h.calls[0].name,'salt_boy_apply_legacy_billboard_admin');assert.equal(h.calls[0].args.p_source_id,59);assert.equal(h.calls[0].args.p_proposed_status,'not_target');
});
