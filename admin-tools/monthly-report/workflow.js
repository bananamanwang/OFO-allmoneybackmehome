(function(root){'use strict';
const C=root.MonthlyCore,clone=C.clone,equal=(a,b)=>JSON.stringify(a??'')===JSON.stringify(b??'');
const clientFields={name:'個案姓名',caseNo:'案號',cms:'CMS等級',welfare:'身分別'},serviceFields={code:'服務代碼',selfPay:'自費服務',description:'照顧組合',frequency:'服務頻率',quota:'核定次數',actual:'實際次數',note:'備註'};
function match(items,item,kind){let found=items.filter(x=>x.id===item.id);if(!found.length)found=items.filter(x=>kind==='service'?C.serviceKey(x)===C.serviceKey(item):item.caseNo?x.caseNo===item.caseNo:x.name===item.name);if(found.length>1)throw Error('有重複的個案或服務，請先核對後再比對。');return found[0];}
const semantic=s=>Object.fromEntries(Object.keys(serviceFields).map(k=>[k,s[k]??'']));
function changedClient(a,b){return !b||Object.keys(clientFields).some(k=>!equal(a[k],b[k]))||a.services.length!==b.services.length||a.services.some(s=>{const old=match(b.services,s,'service');return !old||!equal(semantic(s),semantic(old));});}
// Only the current session is inspected. This is not a stored employee roster or history.
function protect(working,candidate,snapshot){
 const caseNos=new Set();for(const c of working.clients){if(c.caseNo&&caseNos.has(c.caseNo))throw Error('目前案號重複，請先核對後再比對。');if(c.caseNo)caseNos.add(c.caseNo);const keys=new Set();for(const s of c.services){const key=C.serviceKey(s);if(keys.has(key))throw Error(c.name+' 的服務代碼與自費類型重複，請先核對後再比對。');keys.add(key);}}
 const result={candidate:clone(candidate),changes:[]},add=(name,title,detail,patch)=>result.changes.push({id:C.uid(),kind:'protection',name,title,detail,patch,choices:[['keep','保留目前修改'],['replace','採用匯入結果']]});
 if(working.name&&!equal(working.name,candidate.name))add('服務員','服務員姓名不同','目前：'+working.name+'；匯入：'+candidate.name,{kind:'reportField',key:'name',value:working.name});
 for(const w of working.clients){const dest=match(candidate.clients,w,'client'),base=snapshot&&match(snapshot.clients,w,'client');
  if(!dest){if(changedClient(w,base))add(w.name,'目前個案不在匯入結果','保留目前修改會將此個案及其服務保留。',{kind:'addClient',value:clone(w)});continue;}
  for(const [key,label]of Object.entries(clientFields))if((!base||!equal(w[key],base[key]))&&!equal(w[key],dest[key]))add(w.name,label+'曾修改','目前：'+(w[key]||'留白')+'；匯入：'+(dest[key]||'留白'),{kind:'clientField',cid:dest.id,key,value:w[key]});
  for(const s of w.services){const d=match(dest.services,s,'service'),b=base&&match(base.services,s,'service');
   if(!d){if(!b||!equal(semantic(s),semantic(b)))add(w.name,'目前服務不在匯入結果',C.serviceLabel(s)+'；保留目前修改會保留此項服務。',{kind:'addService',cid:dest.id,value:clone(s)});continue;}
   for(const [key,label]of Object.entries(serviceFields))if((!b||!equal(s[key],b[key]))&&!equal(s[key],d[key]))add(w.name,C.serviceLabel(s)+'｜'+label+'曾修改','目前：'+(typeof s[key]==='boolean'?(s[key]?'自費':'補助'):s[key]||'留白')+'；匯入：'+(typeof d[key]==='boolean'?(d[key]?'自費':'補助'):d[key]||'留白'),{kind:'serviceField',cid:dest.id,sid:d.id,key,value:s[key]});
  }
  if(base)for(const b of base.services)if(!match(w.services,b,'service')){const d=match(dest.services,b,'service');if(d)add(w.name,'此服務已手動刪除',C.serviceLabel(b)+'；保留目前修改會維持刪除。',{kind:'removeService',cid:dest.id,sid:d.id});}
 }
 if(snapshot)for(const b of snapshot.clients)if(!match(working.clients,b,'client')){const d=match(candidate.clients,b,'client');if(d)add(b.name,'此個案已手動刪除','保留目前修改會維持刪除。',{kind:'removeClient',cid:d.id});}
 return result;
}
function applyProtection(review,decisions){const next=clone(review.candidate);for(const x of review.changes){if(!x.choices.some(([value])=>value===decisions[x.id]))throw Error('尚有手動修改未確認。');if(decisions[x.id]!=='keep')continue;const p=x.patch,c=next.clients.find(c=>c.id===p.cid);if(p.kind==='reportField')next[p.key]=p.value;if(p.kind==='clientField')c[p.key]=p.value;if(p.kind==='serviceField')c.services.find(s=>s.id===p.sid)[p.key]=p.value;if(p.kind==='addClient')next.clients.push(clone(p.value));if(p.kind==='addService')c.services.push(clone(p.value));if(p.kind==='removeClient')next.clients=next.clients.filter(x=>x.id!==p.cid);if(p.kind==='removeService')c.services=c.services.filter(x=>x.id!==p.sid);}next.reviewed=false;return next;}
function category(x){return x.kind.startsWith('add')?'add':x.kind.startsWith('remove')?'remove':x.kind==='protection'?'protection':'other';}
function visible(changes,query='',filter='all',decisions={}){const q=query.trim().toLocaleLowerCase();return changes.filter(x=>(!q||(x.name+' '+x.detail+' '+x.title).toLocaleLowerCase().includes(q))&&(filter==='all'||filter==='undecided'&&!decisions[x.id]||category(x)===filter));}
function bulk(changes,decisions,mode){const result={...decisions};for(const x of changes){const value=mode==='accept'?(x.choices.some(([v])=>v==='add')?'add':x.choices.some(([v])=>v==='remove')?'remove':'replace'):x.choices.some(([v])=>v==='keep')?'keep':'skip';if(x.choices.some(([v])=>v===value))result[x.id]=value;}return result;}
root.MonthlyWorkflow={protect,applyProtection,visible,bulk,category};
})(typeof window==='undefined'?globalThis:window);
