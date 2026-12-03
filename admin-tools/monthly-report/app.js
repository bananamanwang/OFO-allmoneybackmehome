(function(){'use strict';
const C=MonthlyCore,E=MonthlyExport,$=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit'}).format(new Date());
let state={schema:1,month:now,periods:[{month:now,reports:[C.report()]}],history:[]},workerId='',clientId='',view='edit',revision=0,pending=null,queue=[],busy=false,zoom='fit';
let staged={schedule:null,report:null},reading={schedule:false,report:false},stageSerial={schedule:0,report:0};
const period=()=>state.periods.find(x=>x.month===state.month),reports=()=>period().reports,current=()=>reports().find(r=>r.id===workerId)||reports()[0],selected=()=>current().clients.find(c=>c.id===clientId)||current().clients[0];
workerId=current().id;
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,4500);}
function ask(title,message,confirm=false){return new Promise(resolve=>{const d=$('message-dialog');$('message-title').textContent=title;$('message-body').textContent=message;$('message-cancel').hidden=!confirm;$('message-ok').textContent=confirm?'確認':'知道了';const finish=value=>{d.close();d.oncancel=null;resolve(value);};$('message-ok').onclick=()=>finish(true);$('message-cancel').onclick=()=>finish(false);d.oncancel=e=>{e.preventDefault();finish(false);};d.showModal();});}
function capture(r,reason){state.history.push({month:state.month,at:new Date().toISOString(),reason,report:C.clone(r)});}
function touch(){revision++;current().reviewed=false;$('reviewed').checked=false;}
function input(label,key,value,cid,sid='',options={}){const id='fld-'+cid+'-'+sid+'-'+key;return '<div class="field"><label for="'+id+'">'+label+' <span class="marker" hidden>!</span></label>'+(options.area?'<textarea':'<input')+' id="'+id+'" data-c="'+cid+'" data-s="'+sid+'" data-field="'+key+'" '+(options.list?'list="'+options.list+'" ':'')+(options.area?'>'+esc(value)+'</textarea>':'value="'+esc(value)+'" autocomplete="off">')+'<span class="field-warning" id="warning-'+id+'" hidden></span></div>';}
function renderEditor(){const r=current(),c=selected();$('worker-name').value=r.name;$('client-tabs').innerHTML=r.clients.map(x=>'<button class="'+(x.id===c?.id?'active':'')+'" data-action="client-select" data-id="'+x.id+'">'+esc(x.name||'未填姓名')+'</button>').join('');
 if(!c){$('editor').innerHTML='<div class="empty">尚未加入個案。可直接按「新增個案」，或匯入班表、月報表底稿。</div>';return;}
 clientId=c.id;$('editor').innerHTML='<div class="client-fields">'+input('個案姓名','name',c.name,c.id)+input('案號','caseNo',c.caseNo,c.id)+input('CMS等級','cms',c.cms,c.id)+input('身分別（保留原表代碼或文字）','welfare',c.welfare,c.id)+'</div><div id="services">'+c.services.map((s,i)=>'<div class="service-card"><div class="service-heading"><h3>服務項目 '+(i+1)+'</h3><button class="secondary small danger" data-action="service-remove" data-id="'+s.id+'">刪除本月項目</button></div><div class="service-fields">'+input('服務代碼','code',s.code,c.id,s.id,{list:'service-codes'})+input('照顧組合','description',s.description,c.id,s.id)+input('服務頻率','frequency',s.frequency,c.id,s.id,{list:'frequency-options'})+input('核定補助次數','quota',s.quota,c.id,s.id)+input('實際服務次數（可留白）','actual',s.actual,c.id,s.id)+input('備註','note',s.note,c.id,s.id)+'</div>'+(s.planned!==null?'<p class="planned-note">本月班表預估：<b>'+esc(s.planned)+'</b> 組。僅供核對，不代填核定或實際次數。</p>':'')+'</div>').join('')+'</div><div class="editor-actions"><button class="secondary" data-action="service-add">新增服務項目</button><button class="text-button danger" data-action="client-remove">刪除本月個案</button></div>';
}
function render(){const r=current();workerId=r.id;$('month').value=state.month;$('worker').innerHTML=reports().map(x=>'<option value="'+x.id+'">'+esc(x.name||'服務員未命名')+'</option>').join('');$('worker').value=r.id;renderEditor();$('edit-view').hidden=view!=='edit';$('preview-view').hidden=view!=='preview';$('page-title').textContent=view==='edit'?'填寫資料，即時產生月報表':'確認月報表，完成匯出';document.querySelectorAll('[data-action="view"]').forEach(x=>x.classList.toggle('active',x.dataset.view===view));$('reviewed').checked=!!r.reviewed;$('diff-count').textContent=pending?'('+pending.comparison.changes.length+')':'';
 const source=r.sources.at(-1);$('source-status').textContent=source?'最近匯入：'+source.fileName+'｜來源月份 '+C.labelMonth(source.month)+(source.month!==state.month?'。已作為本月底稿，請核對頻率及核定次數。':''):'尚未匯入，可直接新增個案與服務資料。';update();updateUploads();}
function update(){const r=current(),issues=C.issues(r,state.month);$('live-preview').innerHTML=E.paper(r,state.month);$('final-preview').innerHTML=E.paper(r,state.month);$('counts').textContent=C.labelMonth(state.month)+'｜'+reports().length+' 位服務員・目前 '+r.clients.length+' 位個案・'+r.clients.reduce((n,c)=>n+c.services.length,0)+' 列服務';$('review-status').textContent=issues.filter(x=>x.required).length?'有必須修正的欄位，請返回填寫。':issues.length?'尚有 '+issues.length+' 個欄位待核對；確認未提供時可留白。':'目前欄位完整，請核對資料後勾選確認。';updateWarnings(issues);fit();}
function updateWarnings(issues){
 $('worker-marker').hidden=!!current().name.trim();$('worker-name-warning').hidden=!!current().name.trim();$('worker-name-warning').textContent='請填服務員姓名。';$('worker-name').setAttribute('aria-invalid',String(!current().name.trim()));
 for(const field of $('editor').querySelectorAll('.field')){const el=field.querySelector('[data-field]'),label=field.querySelector('.marker'),hint=field.querySelector('.field-warning'),matches=issues.filter(x=>x.clientId===el.dataset.c&&(x.serviceId||'')===el.dataset.s&&x.key===el.dataset.field);label.hidden=hint.hidden=!matches.length;hint.textContent=matches.map(x=>x.message).join(' ');el.setAttribute('aria-describedby',hint.id);el.setAttribute('aria-invalid',String(matches.some(x=>x.required)));}
 for(const b of $('client-tabs').children)b.classList.toggle('has-warning',issues.some(x=>x.clientId===b.dataset.id));
}
function fit(){for(const id of ['live-preview','final-preview']){const box=$(id),paper=box.querySelector('.paper');if(!paper||box.hidden||!box.clientWidth)continue;const available=box.clientWidth-36;paper.style.zoom=id==='final-preview'&&zoom!=='fit'?String(+zoom/100):String(Math.min(1,Math.max(.15,available/1080)));}}
function switchMonth(month){if(!C.validMonth(month))throw Error('請選擇有效月份。');state.month=month;let p=period();if(!p){p={month,reports:[C.report()]};state.periods.push(p);}workerId=p.reports[0].id;clientId='';pending=null;queue=[];revision++;render();}
function openDifferences(){if(!pending){toast('請先上傳兩份檔案，再按「開始比對」。');return;}if(pending.revision!==revision){pending.comparison=C.pairSources([pending.incoming],[pending.baselineSource])[0].comparison;pending.decisions={};pending.revision=revision;}
 const p=pending;$('diff-title').textContent='發現 '+p.comparison.changes.length+' 項差異，請確認處理方式';$('diff-source').textContent=p.incoming.name+'｜月報表：'+p.baselineSource.fileName+'（'+C.labelMonth(p.baselineSource.month)+'）｜班表：'+p.incoming.fileName+'（'+C.labelMonth(p.incoming.month)+'）。確認後套用兩檔比對結果，原工作資料保留快照。';const counts={addClient:0,removeClient:0,addService:0,removeService:0};for(const x of p.comparison.changes)if(Object.hasOwn(counts,x.kind))counts[x.kind]++;$('diff-summary').textContent='新增個案 '+counts.addClient+'｜減少個案 '+counts.removeClient+'｜新增服務 '+counts.addService+'｜減少服務 '+counts.removeService;$('diff-list').innerHTML=p.comparison.changes.map(x=>'<div class="diff-card"><div><span class="diff-type">'+esc(x.title)+'</span><h3>'+esc(x.name)+'</h3></div><p>'+esc(x.detail)+'</p><div class="diff-options">'+x.choices.map(([v,label])=>'<button data-action="decision" data-id="'+x.id+'" data-value="'+v+'" aria-pressed="'+String(p.decisions[x.id]===v)+'" '+(v==='remove'?'class="danger"':'')+'>'+esc(label)+'</button>').join('')+'</div></div>').join('');updateDecisions();if(!$('diff-dialog').open)$('diff-dialog').showModal();}
function updateDecisions(){const p=pending,left=p.comparison.changes.filter(x=>!p.decisions[x.id]).length;$('pending-label').textContent='尚有 '+left+' 項待決定';$('diff-apply').disabled=left>0;}
function updateUploads(){
 for(const type of ['schedule','report']){const el=$(type+'-file-status'),items=staged[type];el.textContent=reading[type]?'正在讀取檔案…':items?items.length+' 位服務員已讀取：'+[...new Set(items.map(x=>x.fileName))].join('、'):'尚未上傳';}
 const ready=!!staged.schedule?.length&&!!staged.report?.length&&!reading.schedule&&!reading.report;
 $('compare-files').disabled=!ready||!!pending||queue.length>0||busy;
 $('pair-status').textContent=reading.schedule||reading.report?'正在讀取檔案，請稍候。':pending?'比對已完成，請確認新增／減少的處理方式。':ready?'兩份檔案已就緒，請按「開始比對」。':'請上傳本月班表與月報表底稿，兩份都完成後才開始比對。';
}
async function stageFiles(files,type){
 const serial=++stageSerial[type];staged[type]=null;reading[type]=true;
 if(pending||queue.length){pending=null;queue=[];$('diff-dialog').close();$('diff-count').textContent='';}
 updateUploads();
 try{if(!files.length)return;const incoming=[];for(const file of files){const entries=await C.read(file);if(entries.some(x=>x.type!==type))throw Error(file.name+' 不是'+(type==='schedule'?'月份班表':'月報表底稿')+'，請選擇正確檔案。');incoming.push(...entries);}if(serial!==stageSerial[type])return;staged[type]=incoming;}
 finally{if(serial===stageSerial[type]){reading[type]=false;updateUploads();}}
}
function commitPair(p){
 const old=reports().find(r=>p.incoming.employeeId&&r.employeeId===p.incoming.employeeId)||reports().find(r=>r.name===p.incoming.name);
 const updated=C.apply(p.baseline,p.comparison,p.decisions||{});if(old){capture(old,'兩檔比對套用前');updated.id=old.id;}
 state.history.push({month:p.baselineSource.month,at:new Date().toISOString(),reason:'上傳月報表底稿快照',report:C.report({name:p.baselineSource.name,clients:C.clone(p.baselineSource.clients)})});
 let index=old?reports().findIndex(r=>r.id===old.id):reports().findIndex(r=>!r.name&&!r.clients.length);
 if(index<0)reports().push(updated);else period().reports[index]=updated;
 workerId=updated.id;clientId='';revision++;
}
async function nextImport(){
 if(!queue.length){pending=null;render();toast('兩檔比對及套用完成。缺漏資料請於欄位旁核對。');return;}
 const pair=queue.shift();pending={...pair,decisions:{},revision};render();
 if(pair.comparison.changes.length){openDifferences();return;}
 commitPair(pending);pending=null;await nextImport();
}
async function startComparison(){
 if(reading.schedule||reading.report)throw Error('檔案仍在讀取，請稍候。');if(pending||queue.length)throw Error('請先完成或取消目前的差異處理。');
 const pairs=C.pairSources(staged.schedule,staged.report),month=pairs[0].incoming.month;
 if(month!==state.month){if(!await ask('切換月份','班表為 '+C.labelMonth(month)+'，目前為 '+C.labelMonth(state.month)+'。是否切換至班表月份進行比對？其他月份資料保留。',true))return;switchMonth(month);}
 busy=true;updateUploads();try{queue=pairs;await nextImport();}finally{busy=false;updateUploads();}
}
function download(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
const safeName=x=>x.replace(/[\\/:*?"<>|]/g,'_')||'未命名';
function exportReady(r){if(pending||queue.length)throw Error('請先完成差異處理，再匯出。');const required=C.issues(r,state.month).filter(x=>x.required);if(required.length){view='edit';workerId=r.id;if(required[0].clientId)clientId=required[0].clientId;render();throw Error(required[0].message);}if(!r.reviewed){view='preview';workerId=r.id;render();throw Error('請先勾選「我已核對」後再匯出。');}}
async function act(action,el){if(busy)return;try{switch(action){
 case 'view':view=el.dataset.view;render();break;
 case 'compare-files':await startComparison();break;
 case 'worker-remove':{const r=current();if(pending)throw Error('請先完成或取消差異處理。');if(await ask('移出本月服務員','將「'+(r.name||'未命名服務員')+'」移出本月，快照及其他月份資料保留。',true)){capture(r,'移出服務員前');period().reports=reports().filter(x=>x.id!==r.id);if(!reports().length)reports().push(C.report());workerId=reports()[0].id;clientId='';revision++;render();}break;}
 case 'worker-add':{const r=C.report();reports().push(r);workerId=r.id;clientId='';view='edit';touch();render();$('worker-name').focus();break;}
 case 'client-add':{const c=C.client({services:[C.service()]});current().clients.push(c);clientId=c.id;touch();render();$('editor').querySelector('input')?.focus();break;}
 case 'client-select':clientId=el.dataset.id;renderEditor();updateWarnings(C.issues(current(),state.month));break;
 case 'service-add':if(!selected())throw Error('請先新增個案。');selected().services.push(C.service());touch();render();break;
 case 'client-remove':{const c=selected();if(c&&await ask('刪除本月個案','將「'+(c.name||'未填姓名')+'」移出本月月報表。匯入前及刪除前快照保留於資料備份。',true)){capture(current(),'刪除本月個案前');current().clients=current().clients.filter(x=>x.id!==c.id);clientId='';touch();render();}break;}
 case 'service-remove':{const c=selected(),s=c.services.find(x=>x.id===el.dataset.id);if(await ask('刪除本月項目','移除 '+(s.code||'此服務項目')+'？刪除前快照會保留。',true)){capture(current(),'刪除本月服務前');c.services=c.services.filter(x=>x.id!==s.id);touch();render();}break;}
 case 'differences':openDifferences();break;
 case 'diff-close':$('diff-dialog').close();break;
 case 'diff-cancel':pending=null;queue=[];$('diff-dialog').close();render();toast('尚未套用的匯入已取消，已確認的資料保留。');break;
 case 'decision':pending.decisions[el.dataset.id]=el.dataset.value;for(const b of el.parentElement.children)b.setAttribute('aria-pressed',String(b===el));updateDecisions();break;
 case 'diff-apply':{if(pending.revision!==revision){openDifferences();toast('欄位已變更，請重新確認差異。');break;}commitPair(pending);pending=null;$('diff-dialog').close();await nextImport();break;}
 case 'save':download(JSON.stringify(state,null,2),'月報表資料備份_'+state.month+'.json','application/json');toast('已下載備份，含其他月份及歷史快照。');break;
 case 'load':if(pending)throw Error('請先完成差異處理，再載入備份。');$('backup-file').click();break;
 case 'xlsx':{const r=current();exportReady(r);busy=true;const bytes=await E.xlsx(r,state.month);download(bytes,safeName(r.name)+'_'+C.labelMonth(state.month)+'_月報表.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');break;}
 case 'all-xlsx':{const batch=reports().filter(r=>r.name||r.clients.length);if(!batch.length)throw Error('本月尚無月報表資料。');for(const r of batch)exportReady(r);busy=true;const zip=new JSZip();for(const [i,r]of batch.entries())zip.file((i+1)+'_'+safeName(r.name)+'_'+state.month+'_月報表.xlsx',await E.xlsx(r,state.month));download(await zip.generateAsync({type:'uint8array',compression:'DEFLATE'}),'月報表_'+state.month+'.zip','application/zip');break;}
 case 'print':exportReady(current());$('print-area').innerHTML=E.paper(current(),state.month);window.print();break;
 case 'demo':if((current().clients.length||current().name)&&!await ask('載入示範資料','目前資料會保留在快照，示範資料僅供操作測試。是否繼續？',true))break;capture(current(),'示範資料載入前');{const r=C.report({name:'示範服務員',clients:[C.client({name:'陳○華',caseNo:'DEMO001',cms:'6',welfare:'3',services:[C.service({code:'BA07',description:C.catalog.BA07,frequency:'每週六次',quota:'27'}),C.service({code:'BA13',description:C.catalog.BA13,frequency:'每週三次',quota:'14'})]}),C.client({name:'林○英',services:[C.service({code:'BA16-1',description:C.catalog['BA16-1'],planned:4})]})]});reports().push(r);workerId=r.id;clientId='';touch();render();}break;
 }}catch(e){if(!pending)queue=[];await ask('請核對',e.message||'處理失敗，原填寫內容仍保留。');}finally{busy=false;updateUploads();}}
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(el)act(el.dataset.action,el);});
document.addEventListener('input',e=>{const el=e.target;if(el.id==='worker-name'){current().name=el.value;touch();$('worker').selectedOptions[0].textContent=el.value||'服務員未命名';update();return;}if(!el.dataset.field)return;const c=current().clients.find(x=>x.id===el.dataset.c),target=el.dataset.s?c.services.find(x=>x.id===el.dataset.s):c;const previous=target[el.dataset.field];target[el.dataset.field]=el.value;if(el.dataset.field==='code'&&(!target.description||target.description===C.catalog[C.code(previous)])){target.description=C.catalog[C.code(el.value)]||'';const description=$('editor').querySelector('[data-s="'+el.dataset.s+'"][data-field="description"]');if(description)description.value=target.description;}touch();update();if(el.dataset.field==='name')$('client-tabs').querySelector('[data-id="'+c.id+'"]').textContent=c.name||'未填姓名';});
document.addEventListener('change',async e=>{const el=e.target;try{
 if(el.id==='schedule-files'||el.id==='report-files'){await stageFiles([...el.files],el.id==='schedule-files'?'schedule':'report');return;}
 if(el.id==='worker'){workerId=el.value;clientId='';render();return;}
 if(el.id==='month'){if(pending&&!await ask('切換月份','目前尚有差異未處理。切換將取消這次待處理的匯入，原月份資料保留。',true)){el.value=state.month;return;}switchMonth(el.value);return;}
 if(el.id==='zoom'){zoom=el.value;fit();return;}
 if(el.id==='reviewed'){if(el.checked&&C.issues(current(),state.month).some(x=>x.required)){el.checked=false;throw Error('仍有必須修正的欄位，請先返回填寫。');}current().reviewed=el.checked;return;}
 if(el.id==='backup-file'){const file=el.files[0];if(!file)return;if(file.size>15*1024*1024)throw Error('備份檔超過15MB。');const restored=C.normalize(JSON.parse(await file.text()));if((current().clients.length||current().name)&&!await ask('載入備份','將切換為備份中的月份資料，請先確認目前資料已下載保存。是否載入？',true))return;state=restored;staged={schedule:null,report:null};$('schedule-files').value='';$('report-files').value='';if(!period())state.periods.push({month:state.month,reports:[C.report()]});if(!reports().length)reports().push(C.report());workerId=reports()[0].id;clientId='';pending=null;queue=[];revision++;render();toast('已載入備份，請重新核對後匯出。');el.value='';return;}
 if(el.dataset.field==='code'){const c=current().clients.find(x=>x.id===el.dataset.c),s=c.services.find(x=>x.id===el.dataset.s);s.code=C.code(s.code);if(!s.description)s.description=C.catalog[s.code]||'';el.value=s.code;update();}
 }catch(err){busy=false;if(!pending)queue=[];await ask('檔案或欄位核對',err.message);el.value='';updateUploads();}});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='p'){e.preventDefault();act('print');}});
window.addEventListener('resize',fit);window.addEventListener('beforeunload',e=>{if(state.periods.some(p=>p.reports.some(r=>r.clients.length||r.name))){e.preventDefault();e.returnValue='';}});
$('service-codes').innerHTML=Object.entries(C.catalog).map(([code,name])=>'<option value="'+esc(code)+'">'+esc(name)+'</option>').join('');render();
})();

