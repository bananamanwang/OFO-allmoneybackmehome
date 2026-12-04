(function(root){'use strict';
const welfareOptions=['低收','中低收','一般戶','純自費'];
const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const catalog={'BA01':'基本身體清潔','BA02':'基本日常照顧','BA03':'測量生命徵象','BA04':'協助進食或管灌餵食','BA05-1':'餐食照顧','BA07':'協助沐浴與洗頭','BA08':'足部照護','BA10':'翻身拍背','BA11':'肢體關節活動','BA12':'協助上下樓梯','BA13':'陪同外出','BA14':'陪同就醫','BA15-1':'家務協助(自用)','BA15-2':'家務協助(共用)','BA16-1':'代購、代領、代送(自用)','BA16-2':'代購、代領、代送(共用)','BA17A':'人工氣道管內分泌物抽吸','BA17B':'口腔內分泌物抽吸','BA17C':'尿管及鼻胃管清潔與固定','BA17D1':'血糖機驗血糖','BA17D2':'甘油球通便','BA17E':'依指示置入藥盒','BA18':'安全看視','BA20':'陪伴服務','BA22':'巡視服務','BA23':'協助洗頭','BA24':'協助排泄','GA09':'居家喘息服務','SC09':'居家短照服務','ZA15-1':'(自費)家務協助'};
const str=x=>String(x??'').trim(),code=x=>str(x).toUpperCase(),uid=()=>root.crypto?.randomUUID?.()||'r'+Date.now().toString(36)+Math.random().toString(36).slice(2);
const clone=x=>JSON.parse(JSON.stringify(x)),validMonth=x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x)&&+x.slice(0,4)>=1912;
// Decode OOXML string escapes once; an escaped underscore protects literal _xHHHH_ text.
function decodeExcelText(value){return String(value??'').replace(/_x([0-9a-f]{4})_/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)));}
function encodeExcelText(value){return String(value??'').replace(/_(?=x[0-9a-f]{4}_)/gi,()=>'_x005F_').replace(/[\u0000-\u0008\u000b-\u001f]/g,x=>'_x'+x.charCodeAt(0).toString(16).padStart(4,'0')+'_');}
function parseServiceCode(value){const raw=code(value),mark='(?:[（(]\\s*自費\\s*[）)]|自費)',prefix=new RegExp('^'+mark+'\\s*'),suffix=new RegExp('\\s*'+mark+'$');const marked=prefix.test(raw)||suffix.test(raw),base=raw.replace(prefix,'').replace(suffix,'').trim();return {code:base,selfPay:marked||/^ZA\d/.test(base)};}
function isSelfPay(s){return s.selfPay===true||parseServiceCode(s.code).selfPay;}
function serviceKey(s){return parseServiceCode(s.code).code+'|'+(isSelfPay(s)?'self':'subsidy');}
function serviceLabel(s){return parseServiceCode(s.code).code+(isSelfPay(s)?'（自費）':'');}
function service(x={}){const parsed=parseServiceCode(x.code);return {id:uid(),code:'',description:'',frequency:'',quota:'',actual:'',note:'',planned:null,...x,code:parsed.code,selfPay:x.selfPay===true||parsed.selfPay};}
function client(x={}){return {id:uid(),name:'',caseNo:'',cms:'',welfare:'',services:[],...x};}
function report(x={}){return {id:uid(),name:'',employeeId:'',clients:[],sources:[],reviewed:false,...x};}
function parseMonth(text){let m=str(text).match(/(\d{2,4})年\s*(\d{1,2})月/);if(!m)return '';let y=+m[1];if(y<1912)y+=1911;const result=y+'-'+String(+m[2]).padStart(2,'0');return validMonth(result)?result:'';}
function labelMonth(month){return validMonth(month)?(+month.slice(0,4)-1911)+'年'+Number(month.slice(5))+'月':'';}
function schedule(cells,name,sheetName=""){
 const all=[...cells.values()].join('\n'),ym=all.match(/班表年月\s*[:：]\s*(\d{4})(\d{2})(?!\d)/);if(!ym)throw Error('班表缺少完整月份，請使用「月份預估班表」，不使用四週班表。');
 const month=ym[1]+'-'+ym[2];if(!validMonth(month))throw Error('班表月份不正確。');
 const worker=all.match(/員工姓名\s*[:：]\s*(.*?)\s+員工編號\s*[:：]/)?.[1]?.trim()||'';
 const employeeId=all.match(/員工編號\s*[:：]\s*([^\s]+)/)?.[1]||'',rows=new Map();
 for(const [ref,value]of cells){const m=ref.match(/^([A-Z]+)(\d+)$/);if(m){const row=+m[2];if(!rows.has(row))rows.set(row,[]);rows.get(row).push({ref,col:m[1],value});}}
 let dates=new Map();const visits=[],clients=[];
 for(const [row,entries]of [...rows].sort((a,b)=>a[0]-b[0])){
  const headers=entries.filter(x=>/^\s*\d{1,2}\/\d{1,2}\(星期[一二三四五六日]\)\s*$/.test(x.value));
  if(headers.length){dates=new Map();for(const h of headers){const [m,d]=h.value.match(/\d+/g).map(Number),date=ym[1]+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');if(date.slice(0,7)!==month||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date)throw Error('日期超出班表月份：'+h.ref);dates.set(h.col,date);}}
  for(const cell of entries){if(!/\d{1,2}:\d{2}[~～]\d{1,2}:\d{2}/.test(cell.value))continue;
   const m=cell.value.match(/^\s*(.+?)\((\d+)\)\s*(\d{1,2}:\d{2})[~～](\d{1,2}:\d{2})[^\n]*\n([\s\S]+)$/);if(!m||!dates.has(cell.col))throw Error('無法辨識服務紀錄：'+cell.ref+'，請確認姓名、日期與服務代碼。');
   const token=/((?:(?:[（(]\s*自費\s*[）)]|自費)\s*)?[A-Z]{2}\d+[A-Z\d]*(?:-\d+)?(?:\s*(?:[（(]\s*自費\s*[）)]|自費))?)\s*\[(\d+(?:\.\d+)?)\]/gi;
   const services=[...m[5].matchAll(token)].map(x=>({...parseServiceCode(x[1]),units:+x[2]}));
   const remainder=m[5].replace(token,'').trim();
   if(!services.length||remainder)throw Error('服務組數格式無法完整辨識：'+cell.ref+'。未匯入，請核對原檔。');
   const who=str(m[1]),date=dates.get(cell.col);visits.push({cell:cell.ref,date,name:who,minutes:+m[2],start:m[3],end:m[4],services});
   let c=clients.find(x=>x.name===who);if(!c){c=client({name:who});clients.push(c);}
   for(const item of services){let s=c.services.find(x=>serviceKey(x)===serviceKey(item));if(!s){s=service({code:item.code,selfPay:item.selfPay,description:catalog[item.code]||'',planned:0});c.services.push(s);}s.planned+=item.units;
    (s.locations ||= []).push(date+' '+sheetName+'!'+cell.ref);}
  }
 }
 if(!visits.length)throw Error('班表內沒有可辨識的服務紀錄。');
 const header=all.match(/總工時\s*[:：]\s*([\d,]+)\s*分鐘/),minutes=visits.reduce((n,x)=>n+x.minutes,0);if(header&&+header[1].replaceAll(',','')!==minutes)throw Error('服務紀錄分鐘合計與表頭總工時不符，請確認班表完整性。');
 return {type:'schedule',month,name:worker,nameSource:worker?'班表姓名標籤':'未辨識，請填寫服務員姓名',employeeId,clients,fileName:name,visitCount:visits.length,minutes};
}
function detectWorker(cells,headerRow,sheetName){
 const labels=/^(?:服務員(?:姓名)?|居服員(?:姓名)?|照顧服務員(?:姓名)?|員工姓名)\s*[:：]?\s*(.*)$/;
 const candidates=[];for(const [ref,value]of cells){const m=ref.match(/^([A-Z]+)(\d+)$/);if(!m||+m[2]>=headerRow)continue;const hit=str(value).match(labels);if(!hit)continue;let name=str(hit[1]);if(!name){let n=[...m[1]].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)+1,col='';for(;n;n=Math.floor((n-1)/26))col=String.fromCharCode(65+(n-1)%26)+col;name=str(cells.get(col+m[2]));}if(name)candidates.push(name);}
 const unique=[...new Set(candidates)];if(unique.length===1)return {name:unique[0],source:'姓名標籤'};if(unique.length>1)return {name:'',source:'姓名標籤有多個不同值，請確認'};
 const h=str(cells.get('H1'));if(h&&!/年|月報|工作表|sheet/i.test(h)&&!/^(?:服務員|居服員|員工姓名)[:：]?$/.test(h)&&h.length<=20&&!/\d/.test(h))return {name:h,source:'表頭 H1'};
 const sh=str(sheetName);if(sh&&!/^(工作表|sheet)\s*\d*$/i.test(sh)&&!/(月報|班表|範例|範本|模板|明細|統計)/.test(sh)&&sh.length<=10&&!/\d/.test(sh))return {name:sh,source:'工作表名稱（請核對）'};
 return {name:'',source:'未辨識，請填寫服務員姓名'};
}
function detectEmployeeId(cells,headerRow){
 const labels=/^(?:員工編號|服務員編號|居服員編號|照顧服務員編號)\s*[:：]?\s*(.*)$/;
 const found=new Set();for(const [ref,value]of cells){const m=ref.match(/^([A-Z]+)(\d+)$/);if(!m||+m[2]>=headerRow)continue;const hit=str(value).match(labels);if(!hit)continue;let id=str(hit[1]);if(!id){let n=[...m[1]].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)+1,col='';for(;n;n=Math.floor((n-1)/26))col=String.fromCharCode(65+(n-1)%26)+col;id=str(cells.get(col+m[2]));}if(id)found.add(id)}
 if(found.size>1)throw Error('月報表表頭員工編號有多個不同值，請核對。');return [...found][0]||'';
}
function monthly(cells,merges,fileName,sheetName){
 const clean=x=>str(x).replace(/[\s\u3000]/g,''),letters=n=>{let out='';for(;n;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out;},number=col=>[...col].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
 const aliases={caseNo:['編號','案號'],name:['補助對象','個案姓名'],cms:['CMS','CMS等級'],welfare:['身分','身分別'],code:['照顧編號','服務代碼'],description:['照顧組合','服務名稱'],frequency:['服務頻率'],quota:['核定補助次數','核定次數'],actual:['服務次數','實際服務次數'],note:['備註']};
 const rows=new Map();for(const [ref,value]of cells){const m=ref.match(/^([A-Z]+)(\d+)$/);if(!m)continue;const row=+m[2];if(!rows.has(row))rows.set(row,[]);rows.get(row).push({col:m[1],value});}
 let headerRow=0,columns={};
 for(const [row,entries]of [...rows].sort((a,b)=>a[0]-b[0])){if(row>30)break;const found={};for(const [key,labels]of Object.entries(aliases)){const matches=entries.filter(x=>labels.includes(clean(x.value)));if(matches.length>1)throw Error(sheetName+' 表頭重複，請核對「'+labels[0]+'」欄位。');if(matches.length)found[key]=matches[0].col;}if(found.name&&found.code){headerRow=row;columns=found;break;}}
 if(!headerRow)return null;
 let month='';for(const [row,entries]of rows){if(row>=headerRow)continue;for(const item of entries){const found=parseMonth(item.value);if(found){if(month&&month!==found)throw Error(sheetName+' 表頭包含不同月份，請核對。');month=found;}}}
 if(!month)throw Error(sheetName+' 月報表缺少可辨識的完整年月（例如115年11月），請核對表頭。');
 // Both supported legacy layouts have contiguous columns. Fill optional missing labels only for that layout.
 const nameColumn=number(columns.name),contiguous=number(columns.code)===nameColumn+3;
 const defaults={caseNo:-1,cms:1,welfare:2,description:4,frequency:5,quota:6,actual:7,note:8};
 if(contiguous)for(const [key,offset]of Object.entries(defaults))if(!columns[key]&&nameColumn+offset>0)columns[key]=letters(nameColumn+offset);
 let dataStart=headerRow+1;
 const below=rows.get(dataStart)||[],belowCode=parseServiceCode(cells.get(columns.code+dataStart)).code;
 if(!/^[A-Z]{2}\d{2}[A-Z\d]*(?:-\d+)?$/.test(belowCode)&&!str(cells.get(columns.name+dataStart))){
  let subheader=false;for(const [key,labels]of Object.entries(aliases)){const matches=below.filter(x=>labels.includes(clean(x.value)));if(matches.length>1)throw Error(sheetName+' 表頭重複，請核對「'+labels[0]+'」欄位。');if(matches.length){columns[key]=matches[0].col;subheader=true;}}
  if(subheader)dataStart++;
 }
 const value=(key,row)=>columns[key]?str(cells.get(columns[key]+row)):'';
 const mergedStart=(col,row)=>{for(const ref of merges){const m=ref.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);if(m&&m[1]===col&&m[3]===col&&row>=+m[2]&&row<=+m[4])return +m[2];}return row;};
 const worker=detectWorker(cells,headerRow,sheetName),name=worker.name,clients=[];let current=null;const rowMax=Math.max(...rows.keys());
 for(let row=dataStart;row<=rowMax;row++){
  const n=value('name',row),parsed=parseServiceCode(value('code',row)),serviceCode=parsed.code,selfPay=parsed.selfPay||value('frequency',row)==='自費';
  if(n){const rawCms=value('cms',row),cms=rawCms.match(/^(?:第\s*)?([1-8])\s*級?$/)?.[1]||rawCms;current=client({name:n,caseNo:value('caseNo',row),cms,welfare:value('welfare',row)});clients.push(current);}
  if(!serviceCode)continue;
  if(!/^[A-Z]{2}\d{2}[A-Z\d]*(?:-\d+)?$/.test(serviceCode))throw Error(sheetName+'!'+columns.code+row+' 服務代碼無法辨識，請核對原檔。');
  if(!current||(!n&&(mergedStart(columns.name,row)===row||value('name',mergedStart(columns.name,row))!==current.name)))throw Error(sheetName+'!'+columns.name+row+' 缺少個案姓名。');
  if(current.services.some(x=>serviceKey(x)===serviceKey({code:serviceCode,selfPay})))throw Error(current.name+' 重複列出 '+serviceLabel({code:serviceCode,selfPay})+'，請先核對月報表。');
  const noteRow=columns.note?mergedStart(columns.note,row):row;
  current.services.push(service({locations:[sheetName+'!'+columns.code+row],code:serviceCode,selfPay,description:value('description',row),frequency:value('frequency',row),quota:value('quota',row),actual:value('actual',row),note:value('note',noteRow)}));
 }
 if(!clients.length)throw Error('月報表沒有個案資料。');return {type:'report',month,name,nameSource:worker.source,employeeId:detectEmployeeId(cells,headerRow),clients,fileName,sheetName};
}
async function read(file){
 if(file.size>15*1024*1024)throw Error('單一檔案請小於15MB。');if(!/\.xlsx$/i.test(file.name))throw Error('請使用 .xlsx 檔案。');
 const zip=await root.JSZip.loadAsync(await file.arrayBuffer());if(Object.keys(zip.files).length>10000)throw Error('Excel 封裝過大。');
 async function xml(path){const entry=zip.file(path);if(!entry)throw Error('Excel 缺少 '+path);const text=await entry.async('string');if(text.length>12000000)throw Error('工作表過大。');const result=new DOMParser().parseFromString(text,'application/xml');if(result.getElementsByTagName('parsererror').length)throw Error('Excel XML 無法讀取。');return result;}
 const wb=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels'),relMap=new Map([...rels.getElementsByTagNameNS('*','Relationship')].map(x=>[x.getAttribute('Id'),x.getAttribute('Target')]));
 let strings=[];if(zip.file('xl/sharedStrings.xml'))strings=[...(await xml('xl/sharedStrings.xml')).getElementsByTagNameNS('*','si')].map(si=>decodeExcelText([...si.getElementsByTagNameNS('*','t')].map(x=>x.textContent).join('')));
 const results=[];
 for(const sh of wb.getElementsByTagNameNS('*','sheet')){if(sh.getAttribute('state')==='veryHidden')continue;const id=sh.getAttribute('r:id')||sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),target=relMap.get(id);if(!target)continue;const part=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');if(part.includes('..'))throw Error('不支援此工作表路徑。');
  const doc=await xml(part),cells=new Map(),merges=[...doc.getElementsByTagNameNS('*','mergeCell')].map(x=>x.getAttribute('ref'));
  for(const c of doc.getElementsByTagNameNS('*','c')){const t=c.getAttribute('t'),v=c.getElementsByTagNameNS('*','v')[0]?.textContent||'';let value=t==='s'?(strings[+v]||''):t==='inlineStr'?decodeExcelText([...c.getElementsByTagNameNS('*','t')].map(x=>x.textContent).join('')):t==='str'?decodeExcelText(v):v;if(value!=='')cells.set(c.getAttribute('r'),value);}
  if([...cells.values()].some(x=>/班表年月\s*[:：]/.test(x)))results.push(schedule(cells,file.name,decodeExcelText(sh.getAttribute("name"))));else{const r=monthly(cells,merges,file.name,decodeExcelText(sh.getAttribute('name')));if(r)results.push(r);}
 }
 if(!results.length)throw Error('找不到班表年月，或月報表的「個案姓名／補助對象」及「服務代碼／照顧編號」表頭。檢查工作表：'+[...wb.getElementsByTagNameNS('*','sheet')].map(sh=>sh.getAttribute('name')).join('、')+'。');return results;
}
function compare(target,incoming,month){
 const changes=[],updates=[],found=new Set(),names=new Set();
 for(const incomingClient of incoming.clients){
  if(names.has(incomingClient.name))throw Error('匯入檔有同名個案「'+incomingClient.name+'」，請分別核對案號後再匯入。');names.add(incomingClient.name);
  const matches=target.clients.filter(c=>incoming.type==='report'&&incomingClient.caseNo?c.caseNo===incomingClient.caseNo:c.name===incomingClient.name);
  if(matches.length>1)throw Error('現有資料有同名個案「'+incomingClient.name+'」，班表沒有案號，無法安全自動配對。請先分別核對。');
  const old=matches[0];if(!old){const added=clone(incomingClient);if(incoming.type==='report'&&incoming.month!==month)added.services.forEach(s=>s.actual='');changes.push({id:uid(),kind:'addClient',name:added.name,title:'新增個案',detail:added.services.map(serviceLabel).join('、'),data:added,choices:[['add','新增個案'],['skip','暫不新增']]});continue;}
  found.add(old.id);const codes=new Set();
  if(incoming.type==='report'){
   const values={};for(const key of ['name','caseNo','cms','welfare'])if(str(old[key])!==str(incomingClient[key]))values[key]=incomingClient[key];
   if(Object.keys(values).length)changes.push({id:uid(),kind:'metadata',clientId:old.id,name:old.name,title:'基本資料不同',detail:Object.keys(values).map(k=>({name:'姓名',caseNo:'案號',cms:'CMS',welfare:'身分別'}[k])+': '+(old[k]||'留白')+' → '+(values[k]||'留白')).join('；'),data:values,choices:[['replace','採用匯入資料'],['keep','保留原資料']]});
  }
  for(const inc of incomingClient.services){codes.add(serviceKey(inc));const oldService=old.services.find(x=>serviceKey(x)===serviceKey(inc));
   if(!oldService){const added=clone(inc);if(incoming.type==='report'&&incoming.month!==month)added.actual='';changes.push({id:uid(),kind:'addService',clientId:old.id,name:old.name,title:'新增服務項目',detail:serviceLabel(inc)+' '+inc.description,data:added,choices:[['add','新增 '+serviceLabel(inc)],['skip','保留原項目']]});continue;}
   if(incoming.type==='schedule'){
    if(oldService.planned!==null&&oldService.planned!==inc.planned)changes.push({id:uid(),kind:'planned',clientId:old.id,serviceId:oldService.id,name:old.name,title:'排班預估量不同',detail:serviceLabel(inc)+'：'+oldService.planned+' → '+inc.planned+' 組（不變更核定次數）',data:inc.planned,choices:[['replace','更新排班預估'],['keep','保留原預估']]});
    else updates.push({clientId:old.id,serviceId:oldService.id,planned:inc.planned});
   }else{
    const values={};for(const k of ['description','frequency','quota','note',...(incoming.month===month?['actual']:[])])if(str(oldService[k])!==str(inc[k]))values[k]=inc[k];
    if(Object.keys(values).length)changes.push({id:uid(),kind:'serviceData',clientId:old.id,serviceId:oldService.id,name:old.name,title:'服務資料不同',detail:serviceLabel(inc)+'：'+Object.keys(values).map(k=>({description:'照顧組合',frequency:'頻率',quota:'核定次數',actual:'服務次數',note:'備註'}[k])+': '+(oldService[k]||'留白')+' → '+(values[k]||'留白')).join('；'),data:values,choices:[['replace','採用匯入資料'],['keep','保留原資料']]});
   }
  }
  for(const s of old.services)if(!codes.has(serviceKey(s)))changes.push({id:uid(),kind:'removeService',clientId:old.id,serviceId:s.id,name:old.name,title:'匯入檔未列此服務',detail:serviceLabel(s)+' '+s.description,choices:[['keep','保留'],['remove','刪除本月項目']]});
 }
 for(const c of target.clients)if(!found.has(c.id))changes.push({id:uid(),kind:'removeClient',clientId:c.id,name:c.name,title:incoming.type==='schedule'?'本月未排班':'匯入月報未列此個案',detail:'刪除僅移出此次月報表，原始上傳檔案不變。',choices:[['keep','保留'],['remove','刪除本月']]});
 for(const change of changes){
  const old=target.clients.find(c=>c.id===change.clientId);
  const next=incoming.clients.find(c=>c.name===change.name);
  const previousService=old?.services.find(s=>s.id===change.serviceId);
  const code=previousService|| (change.kind==='addService'?change.data:null);
  const locations=c=>(c?.services||[]).filter(s=>!code||serviceKey(s)===serviceKey(code)).flatMap(s=>s.locations||[]);
  change.locations=[...new Set([...locations(old),...locations(next)])];
 }
 return {changes,updates,incoming};
}
function apply(target,comparison,decisions){
 const next=clone(target);for(const x of comparison.changes)if(!x.choices.some(c=>c[0]===decisions[x.id]))throw Error('尚有差異未決定。');
 for(const x of comparison.updates){const s=next.clients.find(c=>c.id===x.clientId)?.services.find(s=>s.id===x.serviceId);if(s)s.planned=x.planned;}
 for(const x of comparison.changes){const decision=decisions[x.id],c=next.clients.find(c=>c.id===x.clientId),s=c?.services.find(s=>s.id===x.serviceId);
  if(x.kind==='addClient'&&decision==='add')next.clients.push(clone(x.data));
  if(x.kind==='removeClient'&&decision==='remove')next.clients=next.clients.filter(c=>c.id!==x.clientId);
  if(x.kind==='addService'&&decision==='add')c.services.push(clone(x.data));
  if(x.kind==='removeService'&&decision==='remove')c.services=c.services.filter(s=>s.id!==x.serviceId);
  if(x.kind==='metadata'&&decision==='replace')Object.assign(c,x.data);
  if(x.kind==='serviceData'&&decision==='replace')Object.assign(s,x.data);
  if(x.kind==='planned'&&decision==='replace')s.planned=x.data;
 }
 next.reviewed=false;next.sources.push({type:comparison.incoming.type,fileName:comparison.incoming.fileName,month:comparison.incoming.month,at:new Date().toISOString()});return next;
}
function matchWorkers(schedules,bases){
 const getId=x=>str(x.employeeId),getName=x=>str(x.name);
 for(const [items,label] of [[schedules,'班表'],[bases,'月報表']]){
  const ids=new Set(),names=new Map();
  for(const item of items){const id=getId(item),name=getName(item);if(!name)throw Error(label+'服務員姓名缺漏，請核對檔案。');if(id&&ids.has(id))throw Error(label+'員工編號重複，請核對檔案。');if(id)ids.add(id);const group=names.get(name)||[];group.push(item);names.set(name,group);}
  for(const group of names.values())if(group.length>1&&group.some(x=>!getId(x)))throw Error(label+'有重複姓名且缺少員工編號，請核對檔案。');
 }
 const used=new Set(),pairs=[];
 for(const incoming of schedules){const id=getId(incoming),name=getName(incoming);
  let found=id?bases.filter(x=>getId(x)===id):[];
  if(found.length&&getName(found[0])!==name)throw Error('員工編號相同但姓名不同，請核對班表及月報表底稿。');
  if(!found.length)found=bases.filter(x=>getName(x)===name&&(!id||!getId(x)));
  if(found.length!==1||used.has(found[0]))throw Error('班表與月報表服務員無法配對（姓名與編號須唯一），請確認姓名與員工編號。');
  used.add(found[0]);pairs.push([incoming,found[0]]);
 }
 if(used.size!==bases.length)throw Error('部分月報表底稿未能配對班表。');
 return pairs;
}
function pairSources(schedules,bases){
 if(!Array.isArray(schedules)||!schedules.length||!Array.isArray(bases)||!bases.length)throw Error('請先上傳本月班表及月報表底稿，兩份都完成後再開始比對。');
 if(schedules.some(x=>x.type!=='schedule')||bases.some(x=>x.type!=='report'))throw Error('檔案類型不正確，請分別上傳班表與月報表。');
 const months=[...new Set(schedules.map(x=>x.month))];if(months.length!==1)throw Error('班表包含不同月份，請分批比對。');
 return matchWorkers(schedules,bases).map(([incoming,source])=>{if(source.month>incoming.month)throw Error(source.name+'的月報表月份晚於班表月份，請核對兩份檔案。');
  const baseline=report({name:str(incoming.name),employeeId:incoming.employeeId||source.employeeId||'',clients:clone(source.clients),sources:[{type:'report',fileName:source.fileName,month:source.month,at:new Date().toISOString()}]});
  if(source.month!==incoming.month)baseline.clients.forEach(c=>c.services.forEach(s=>s.actual=''));
  const comparison=compare(baseline,incoming,incoming.month);
  for(const change of comparison.changes){if(change.kind==='removeClient')change.title='減少個案（本月未排班）';if(change.kind==='removeService')change.title='減少服務項目（班表未列）';}
  return {incoming,baseline,baselineSource:source,comparison};
 });
}
function issues(r,month){const out=[],add=(clientId,serviceId,key,message,required=false)=>out.push({clientId,serviceId,key,message,required});
 if(!validMonth(month))add(null,null,'month','請選擇正確月份。',true);if(!str(r.name))add(null,null,'name','請填服務員姓名。',true);if(!r.clients.length)add(null,null,'clients','請新增個案。',true);
 const ids=new Set();for(const c of r.clients){if(!str(c.name))add(c.id,null,'name','請填個案姓名。',true);if(c.caseNo&&ids.has(c.caseNo))add(c.id,null,'caseNo','案號重複，請核對。',true);ids.add(c.caseNo);
  for(const [k,l]of [['caseNo','案號'],['cms','CMS等級'],['welfare','身分別']])if(!str(c[k]))add(c.id,null,k,l+'未填，請核對。');
  if(str(c.welfare)&&!welfareOptions.includes(str(c.welfare)))add(c.id,null,'welfare','原檔身分別「'+str(c.welfare)+'」尚未確認，請從選單選擇。');
  if(c.cms&&!/^[1-8]$/.test(str(c.cms)))add(c.id,null,'cms','CMS請填1至8級。',true);
  if(!c.services.length)add(c.id,null,'services','請新增服務項目，或移出本月個案。',true);const codes=new Set();
  for(const s of c.services){if(!/^[A-Z]{2}\d{2}[A-Z\d]*(?:-\d+)?$/.test(parseServiceCode(s.code).code))add(c.id,s.id,'code','請填正確服務代碼。',true);if(codes.has(serviceKey(s)))add(c.id,s.id,'code','同一個案的相同服務代碼與補助／自費類型重複，請合併或核對。',true);codes.add(serviceKey(s));
   for(const [k,l]of [['description','照顧組合'],['frequency','服務頻率'],['quota','核定次數']])if(!str(s[k])&&!(k==='quota'&&isSelfPay(s)))add(c.id,s.id,k,l+'未填，請核對。');
   for(const k of ['quota','actual'])if(str(s[k])!==''&&!(k==='quota'&&s[k]==='*')&&(!Number.isFinite(Number(s[k]))||Number(s[k])<0))add(c.id,s.id,k,'請填非負數'+(k==='quota'?'或原文標記 *。':'。'),true);
  }
 }return out;}
function normalize(value){if(value?.schema!==1||!Array.isArray(value.periods)||!validMonth(value.month))throw Error('不是月報表助手的資料備份。');
 const result={schema:1,month:value.month,periods:[],history:[]};for(const p of value.periods){if(!validMonth(p.month)||!Array.isArray(p.reports))throw Error('備份月份格式錯誤。');result.periods.push({month:p.month,reports:p.reports.map(r=>report({name:str(r.name),employeeId:str(r.employeeId),clients:(r.clients||[]).map(c=>client({name:str(c.name),caseNo:str(c.caseNo),cms:str(c.cms),welfare:str(c.welfare),services:(c.services||[]).map(s=>service({code:code(s.code),selfPay:s.selfPay===true,description:str(s.description),frequency:str(s.frequency),quota:str(s.quota),actual:str(s.actual),note:str(s.note),planned:Number.isFinite(s.planned)?s.planned:null}))})),sources:Array.isArray(r.sources)?r.sources.map(x=>({type:str(x.type),fileName:str(x.fileName),month:str(x.month),at:str(x.at)})):[]}))});}
 result.history=Array.isArray(value.history)?clone(value.history):[];return result;
}
root.MonthlyCore={NS,catalog,welfareOptions,decodeExcelText,encodeExcelText,parseServiceCode,isSelfPay,serviceKey,serviceLabel,str,code,uid,clone,validMonth,service,client,report,parseMonth,labelMonth,read,schedule,detectWorker,monthly,compare,apply,pairSources,issues,normalize};
})(typeof window==='undefined'?globalThis:window);



