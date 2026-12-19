export const CD_OPTIONS=[
 ['available','CD取り扱いあり'],['anime_only','アニメ関連CDのみ取り扱い'],['kp_unavailable','KP関連商品の取り扱いなし'],['no_cd','CD全般の取り扱いなし'],['no_new_releases','新譜の取り扱いなし'],['reservation_only','予約販売のみ'],['order_only','取り寄せのみ'],['other','その他']
] as const;
export function validCdOptions(value:unknown):value is string[]{
 if(!Array.isArray(value)||value.length>8||value.some(x=>typeof x!=="string"||!CD_OPTIONS.some(([id])=>id===x))||new Set(value).size!==value.length)return false;
 return !value.includes('no_cd')||value.every(x=>x==='no_cd'||x==='other');
}
export function toggleCdOption(current:string[],id:string):string[]{
 if(current.includes(id))return current.filter(x=>x!==id);
 if(id==='no_cd')return [...current.filter(x=>x==='other'),id];
 return [...current.filter(x=>id==='other'||x!=='no_cd'),id];
}
export const cdOptionLabels=(ids:string[])=>CD_OPTIONS.filter(([id])=>ids.includes(id)).map(([,label])=>label);
