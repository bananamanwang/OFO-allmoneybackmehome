(function(){'use strict';
const C=MonthlyCore,E=MonthlyExport,W=MonthlyWorkflow,$=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit'}).format(new Date());
let state={month:now,report:C.report()},clientId='',view='edit',revision=0,pending=null,busy=false,zoom='fit',snapshot=null,snapshotMonth='',issueCursor='',pickerTarget=null;
let staged={schedule:null,report:null},reading={schedule:false,report:false},stageSerial={schedule:0,report:0};
const current=()=>state.report,selected=()=>current().clients.find(c=>c.id===clientId)||current().clients[0];
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,4500);}
function ask(title,message,confirm=false){return new Promise(resolve=>{const d=$('message-dialog');$('message-title').textContent=title;$('message-body').textContent=message;$('message-cancel').hidden=!confirm;$('message-ok').textContent=confirm?'確認':'知道了';const finish=value=>{d.close();d.oncancel=null;resolve(value);};$('message-ok').onclick=()=>finish(true);$('message-cancel').onclick=()=>finish(false);d.oncancel=e=>{e.preventDefault();finish(false);};d.showModal();});}
function touch(){window.OFOShared?.markDirty();revision++;current().reviewed=false;$('reviewed').checked=false;}
function input(label,key,value,cid,sid='',options={}){
 const id='fld-'+cid+'-'+sid+'-'+key,attrs=' id="'+id+'" data-c="'+cid+'" data-s="'+sid+'" data-field="'+key+'" ';
 let control;
 if(options.choices){const raw=String(value??'').trim();control='<select'+attrs+'><option value=""'+(!raw?' selected':'')+'>請選擇身分別</option>'+(raw&&!options.choices.includes(raw)?'<option value="'+esc(raw)+'" selected disabled>原檔：'+esc(raw)+'（請確認）</option>':'')+options.choices.map(x=>'<option value="'+esc(x)+'"'+(raw===x?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select>';}
 else control=(options.area?'<textarea':'<input')+attrs+(options.list?'list="'+options.list+'" ':'')+(options.area?'>'+esc(value)+'</textarea>':'value="'+esc(value)+'" autocomplete="off">');
 return '<div class="field"><label for="'+id+'">'+label+' <span class="marker" hidden>!</span></label>'+control+(options.picker?'<button class="secondary small code-picker" data-action="service-picker" data-id="'+options.picker+'">搜尋服務代碼／名稱</button>':'')+'<span class="field-warning" id="warning-'+id+'" hidden></span></div>';
}
function renderEditor(){const r=current(),c=selected();$('worker-name').value=r.name;$('client-tabs').innerHTML=r.clients.map(x=>'<button class="'+(x.id===c?.id?'active':'')+'" data-action="client-select" data-id="'+x.id+'">'+esc(x.name||'未填姓名')+'</button>').join('');
 if(!c){$('editor').innerHTML='<div class="empty">尚未加入個案。可直接按「新增個案」，或匯入班表、月報表底稿。</div>';return;}
 clientId=c.id;$('editor').innerHTML='<div class="client-fields">'+input('個案姓名','name',c.name,c.id)+input('案號','caseNo',c.caseNo,c.id)+input('CMS等級','cms',c.cms,c.id)+input('身分別','welfare',c.welfare,c.id,'',{choices:C.welfareOptions})+'</div><div id="services">'+c.services.map((s,i)=>'<div class="service-card"><div class="service-heading"><h3>服務項目 '+(i+1)+'</h3><button class="secondary small danger" data-action="service-remove" data-id="'+s.id+'">刪除本月項目</button></div><label class="check self-pay-option"><input type="checkbox" data-c="'+c.id+'" data-s="'+s.id+'" data-field="selfPay" '+(C.isSelfPay(s)?'checked ':'')+(/^ZA\d/.test(s.code)?'disabled ':'')+'>自費服務</label><div class="service-fields">'+input('服務代碼','code',s.code,c.id,s.id,{list:'service-codes',picker:s.id})+input('照顧組合','description',s.description,c.id,s.id)+input('服務頻率','frequency',s.frequency,c.id,s.id,{list:'frequency-options'})+input(C.isSelfPay(s)?'核定補助次數（自費可留白）':'核定補助次數','quota',s.quota,c.id,s.id)+input('實際服務次數（可留白）','actual',s.actual,c.id,s.id)+input('備註','note',s.note,c.id,s.id,{area:true})+'</div>'+(s.planned!==null?'<p class="planned-note">本月班表預估：<b>'+esc(s.planned)+'</b> 組。僅供核對，不代填核定或實際次數。</p>':'')+'</div>').join('')+'</div><div class="editor-actions"><button class="secondary" data-action="service-add">新增服務項目</button><button class="text-button danger" data-action="client-remove">刪除本月個案</button></div>';
}
function syncSelfPayControl(s){const toggle=$('editor').querySelector('[data-s="'+s.id+'"][data-field="selfPay"]'),quota=$('editor').querySelector('[data-s="'+s.id+'"][data-field="quota"]');if(toggle){toggle.checked=C.isSelfPay(s);toggle.disabled=/^ZA\d/.test(s.code);}if(quota)quota.closest('.field').querySelector('label').firstChild.textContent=(C.isSelfPay(s)?'核定補助次數（自費可留白）':'核定補助次數')+' ';}
function render(){const r=current();$('month').value=state.month;renderEditor();$('edit-view').hidden=view!=='edit';$('preview-view').hidden=view!=='preview';$('page-title').textContent=view==='edit'?'填寫資料，產生公版月報表':'確認公版月報表，完成匯出';document.querySelectorAll('[data-action="view"]').forEach(x=>x.classList.toggle('active',x.dataset.view===view));$('reviewed').checked=!!r.reviewed;$('diff-count').textContent=pending?'('+pending.comparison.changes.length+')':'';
 const source=r.sources.at(-1);$('source-status').textContent=source?'最近匯入：'+source.fileName+'｜來源月份 '+C.labelMonth(source.month)+(source.month!==state.month?'。已作為本月底稿，請核對頻率及核定次數。':''):'尚未匯入，可直接新增個案與服務資料。';update();updateUploads();}
function update(){const r=current(),issues=C.issues(r,state.month);$('live-preview').innerHTML=E.paper(r,state.month);const pages=E.pages(r,state.month);$('final-preview').innerHTML=pages.html;$('page-check').textContent='預計 '+pages.count+' 頁'+(pages.warnings.length?'｜'+pages.warnings.join('；'):'｜目前無過高列或個案跨頁提醒。');$('counts').textContent=C.labelMonth(state.month)+'｜目前 '+r.clients.length+' 位個案・'+r.clients.reduce((n,c)=>n+c.services.length,0)+' 列服務';$('review-status').textContent=issues.filter(x=>x.required).length?'有必須修正的欄位，請返回填寫。':issues.length?'尚有 '+issues.length+' 個欄位待核對；確認未提供時可留白。':'目前欄位完整，請核對資料後勾選確認。';updateWarnings(issues);fit();}
function updateWarnings(issues){
 $('issue-progress').textContent=issues.length?'共 '+issues.length+' 個待核對欄位':'';
 $('worker-marker').hidden=!!current().name.trim();$('worker-name-warning').hidden=!!current().name.trim();$('worker-name-warning').textContent='請填服務員姓名。';$('worker-name').setAttribute('aria-invalid',String(!current().name.trim()));
 for(const field of $('editor').querySelectorAll('.field')){const el=field.querySelector('[data-field]'),label=field.querySelector('.marker'),hint=field.querySelector('.field-warning'),matches=issues.filter(x=>x.clientId===el.dataset.c&&(x.serviceId||'')===el.dataset.s&&x.key===el.dataset.field);label.hidden=hint.hidden=!matches.length;hint.textContent=matches.map(x=>x.message).join(' ');el.setAttribute('aria-describedby',hint.id);el.setAttribute('aria-invalid',String(matches.some(x=>x.required)));}
 for(const b of $('client-tabs').children)b.classList.toggle('has-warning',issues.some(x=>x.clientId===b.dataset.id));
}
function fit(){for(const id of ['live-preview','final-preview']){const box=$(id);if(box.hidden||!box.clientWidth)continue;const available=box.clientWidth-36;for(const paper of box.querySelectorAll('.paper'))paper.style.zoom=id==='final-preview'&&zoom!=='fit'?String(+zoom/100):String(Math.min(1,Math.max(.15,available/1080)));}}
function switchMonth(month){if(!C.validMonth(month))throw Error('請選擇有效月份。');state.month=month;pending=null;$('diff-dialog').close();revision++;current().reviewed=false;render();}
function clearData(){resetBatch(true);
 for(const type of ['schedule','report']){stageSerial[type]++;reading[type]=false;staged[type]=null;$(type+'-files').value='';}
 pending=null;state={month:now,report:C.report()};clientId='';view='edit';zoom='fit';revision++;
 $('diff-dialog').close();$('diff-list').replaceChildren();$('diff-source').textContent='';$('diff-summary').textContent='';$('pending-label').textContent='';$('diff-apply').disabled=true;$('print-area').replaceChildren();snapshot=null;snapshotMonth='';issueCursor='';pickerTarget=null;$('service-dialog').close();$('import-panel').open=true;for(const type of ['schedule','report'])$(type+'-details').replaceChildren();$('zoom').value='fit';render();window.OFOShared?.clearDirty();toast('已清除資料，可直接重新匯入兩份新檔案。');
}
function openDifferences(){
 if(!pending){toast('請先上傳兩份檔案，再按「開始比對」。');return;}
 if(pending.revision!==revision){if(pending.mode==='protection'){const checked=W.protect(current(),pending.review.candidate,snapshotMonth===state.month?snapshot:null);pending.review=checked;pending.comparison={changes:checked.changes};}pending.decisions={};pending.revision=revision;}
 const p=pending;$('diff-title').textContent=p.mode==='protection'?'請確認 '+p.comparison.changes.length+' 項手動修改':'發現 '+p.comparison.changes.length+' 項差異，請確認處理方式';
 $('diff-source').textContent=p.mode==='protection'?'以下列出可能被匯入結果取代的本次修改。逐項選擇後才會更新月報表。':p.incoming.name+'｜月報表：'+p.baselineSource.fileName+'（'+C.labelMonth(p.baselineSource.month)+'）｜班表：'+p.incoming.fileName+'（'+C.labelMonth(p.incoming.month)+'）';
 const counts={add:0,remove:0,protection:0,other:0};for(const x of p.comparison.changes)counts[W.category(x)]++;$('diff-summary').textContent='新增 '+counts.add+'｜減少 '+counts.remove+'｜手動修改 '+counts.protection+'｜其他 '+counts.other;
 renderDifferences();if(!$('diff-dialog').open)$('diff-dialog').showModal();
}
function filteredChanges(){return pending?W.visible(pending.comparison.changes,$('diff-search').value,$('diff-filter').value,pending.decisions):[];}
function renderDifferences(){const p=pending,items=filteredChanges();$('diff-visible-count').textContent='顯示 '+items.length+'／'+p.comparison.changes.length+' 項';$('diff-list').innerHTML=items.length?items.map(x=>'<div class="diff-card '+esc(x.kind)+'"><div><span class="diff-type">'+esc(x.title)+'</span><h3>'+esc(x.name)+'</h3></div><p>'+esc(x.detail)+'</p><div class="diff-options">'+x.choices.map(([v,label])=>'<button data-action="decision" data-id="'+x.id+'" data-value="'+v+'" aria-pressed="'+String(p.decisions[x.id]===v)+'" '+(v==='remove'?'class="danger"':'')+'>'+esc(label)+'</button>').join('')+'</div></div>').join(''):'<p class="empty">目前篩選沒有差異。</p>';updateDecisions();}
function updateDecisions(){const p=pending,left=p.comparison.changes.filter(x=>!p.decisions[x.id]).length;$('pending-label').textContent='尚有 '+left+' 項待決定';$('diff-apply').disabled=left>0;}
function renderImportDetails(type){const item=staged[type]?.[0],box=$(type+'-details');box.innerHTML=item?'<label for="'+type+'-worker">辨識姓名（可修正）</label><input id="'+type+'-worker" data-source-name="'+type+'" value="'+esc(item.name)+'" autocomplete="off"><span class="field-warning" id="'+type+'-identity-warning" hidden></span><small>姓名來源：'+esc(item.nameSource||'班表姓名標籤')+'<br>來源月份：'+esc(C.labelMonth(item.month))+'｜'+item.clients.length+' 位個案、'+item.clients.reduce((n,c)=>n+c.services.length,0)+' 項服務</small>':'';}
function focusIssue(issue){if(!issue)return;view='edit';if(issue.clientId)clientId=issue.clientId;render();let el;if(issue.key==='month')el=$('month');else if(!issue.clientId)el=issue.key==='name'?$('worker-name'):document.querySelector('[data-action="client-add"]');else if(issue.key==='services')el=$('editor').querySelector('[data-action="service-add"]');else el=$('fld-'+issue.clientId+'-'+(issue.serviceId||'')+'-'+issue.key);if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.focus({preventScroll:true});}issueCursor=[issue.clientId,issue.serviceId,issue.key].join('|');}
function nextIssue(){const items=C.issues(current(),state.month);if(!items.length){toast('目前沒有待核對欄位。');return;}const at=items.findIndex(x=>[x.clientId,x.serviceId,x.key].join('|')===issueCursor);focusIssue(items[(at+1)%items.length]);}
function renderServicePicker(){const q=$('service-search').value.trim().toLowerCase();$('service-results').innerHTML=Object.entries(C.catalog).filter(([code,name])=>(code+' '+name).toLowerCase().includes(q)).map(([code,name])=>'<button class="secondary" data-action="service-pick" data-code="'+esc(code)+'">'+esc(code)+'｜'+esc(name)+'</button>').join('')||'<p>查無常用代碼，可關閉後在欄位自行輸入。</p>';}
function updateUploads(){
 for(const type of ['schedule','report']){const el=$(type+'-file-status'),items=staged[type];el.textContent=reading[type]?'正在讀取檔案…':items?'已讀取：'+[...new Set(items.map(x=>x.fileName))].join('、'):'尚未上傳';}
 const ready=!!staged.schedule?.length&&!!staged.report?.length&&!reading.schedule&&!reading.report;
 const namesMatch=ready&&staged.schedule[0].name.trim()&&staged.schedule[0].name.trim()===staged.report[0].name.trim();$('compare-files').disabled=!ready||!namesMatch||!!pending||busy;for(const type of ['schedule','report']){const item=staged[type]?.[0],el=$(type+'-worker'),hint=$(type+'-identity-warning');if(!el||!hint)continue;const other=staged[type==='schedule'?'report':'schedule']?.[0],problem=!item.name.trim()?'! 請填服務員姓名。':other?.name&&other.name.trim()!==item.name.trim()?'! 兩檔姓名不同，請核對後修正。':'';hint.textContent=problem;hint.hidden=!problem;el.setAttribute('aria-invalid',String(!!problem));}
 $('pair-status').textContent=reading.schedule||reading.report?'正在讀取檔案，請稍候。':pending?'比對已完成，請確認新增／減少的處理方式。':ready?(namesMatch?'兩份檔案已就緒，請按「開始比對」。':'請在各檔案下方核對服務員姓名，再開始比對。'):'請上傳本月班表與月報表底稿，兩份都完成後才開始比對。';
}
async function stageFiles(files,type){
 const serial=++stageSerial[type];staged[type]=null;reading[type]=true;renderImportDetails(type);
 if(pending){pending=null;$('diff-dialog').close();$('diff-count').textContent='';}
 updateUploads();
 try{if(!files.length)return;if(files.length!==1)throw Error('每次請選擇一份檔案。');const incoming=[];for(const file of files){const entries=await C.read(file);if(entries.some(x=>x.type!==type))throw Error(file.name+' 不是'+(type==='schedule'?'月份班表':'月報表底稿')+'，請選擇正確檔案。');incoming.push(...entries);}if(incoming.length!==1)throw Error('每次請上傳一位服務員的班表與月報表底稿。');if(serial!==stageSerial[type])return;staged[type]=incoming;renderImportDetails(type);}
 catch(error){if(serial===stageSerial[type])throw error;}
 finally{if(serial===stageSerial[type]){reading[type]=false;updateUploads();}}
}
function resetDiffFilters(){$('diff-search').value='';$('diff-filter').value='all';}
function commitFinal(report,raw,month){state.report=report;snapshot=C.clone(raw);snapshotMonth=month;state.month=month;clientId='';revision++;finishComparison();}
function commitPair(p){
 if(p.mode==='protection'){commitFinal(W.applyProtection(p.review,p.decisions),p.review.candidate,p.month);return;}
 const candidate=C.apply(p.baseline,p.comparison,p.decisions||{}),review=p.ignoreWorking?{candidate,changes:[]}:W.protect(current(),candidate,snapshotMonth===p.incoming.month?snapshot:null);
 if(review.changes.length){pending={mode:'protection',review,comparison:{changes:review.changes},month:p.incoming.month,decisions:{},revision};resetDiffFilters();openDifferences();return;}
 commitFinal(candidate,candidate,p.incoming.month);
}
function finishComparison(){pending=null;$('diff-dialog').close();$('import-panel').open=false;render();$('worker-name').scrollIntoView({behavior:'smooth',block:'start'});toast('比對已套用，上傳區已收合。缺漏資料請於欄位旁核對。');}
async function startComparison(){
 if(reading.schedule||reading.report)throw Error('檔案仍在讀取，請稍候。');if(pending)throw Error('請先完成或取消目前的差異處理。');
 const pairs=C.pairSources(staged.schedule,staged.report);if(pairs.length!==1)throw Error('每次請比對一位服務員的兩份檔案。');const pair=pairs[0];
 let ignoreWorking=false;const previousName=snapshot?.name||current().name,previousId=snapshot?.employeeId||current().employeeId||'';
 if((current().clients.length||current().name)&&(state.month!==pair.incoming.month||previousName&&previousName!==pair.incoming.name||previousId&&pair.incoming.employeeId&&previousId!==pair.incoming.employeeId)){
  if(!await ask('匯入不同服務員或月份','目前：'+(current().name||'未填姓名')+'／'+C.labelMonth(state.month)+'。匯入：'+pair.incoming.name+'／'+C.labelMonth(pair.incoming.month)+'。確認後將改為製作匯入的月報表，取代目前內容；請先下載需要保留的資料。',true))return;ignoreWorking=true;
 }
 pending={...pair,ignoreWorking,decisions:{},revision};resetDiffFilters();render();if(pair.comparison.changes.length)openDifferences();else commitPair(pending);
}
function download(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
const safeName=x=>x.replace(/[\\/:*?"<>|]/g,'_')||'未命名';
function exportReady(r){if(pending)throw Error('請先完成差異處理，再匯出。');const required=C.issues(r,state.month).filter(x=>x.required);if(required.length){view='edit';if(required[0].clientId)clientId=required[0].clientId;focusIssue(required[0]);toast(required[0].message);return false;}if(!r.reviewed){view='preview';render();$('reviewed').scrollIntoView({behavior:'smooth',block:'center'});$('reviewed').focus({preventScroll:true});toast('請先勾選「我已核對」後再匯出。');return false;}return true;}
async function act(action,el){if(busy)return;try{switch(action){
 case 'view':view=el.dataset.view;render();break;
 case 'compare-files':await startComparison();break;
 case 'clear':clearData();break;
 case 'next-issue':nextIssue();break;
 case 'service-picker':pickerTarget={cid:selected().id,sid:el.dataset.id};$('service-search').value='';renderServicePicker();$('service-dialog').showModal();$('service-search').focus();break;
 case 'service-picker-close':$('service-dialog').close();break;
 case 'service-pick':{const c=current().clients.find(x=>x.id===pickerTarget.cid),s=c.services.find(x=>x.id===pickerTarget.sid);s.code=el.dataset.code;s.description=C.catalog[s.code];if(/^ZA\d/.test(s.code))s.selfPay=true;touch();$('service-dialog').close();render();break;}
 case 'bulk-keep':case 'bulk-accept':{const items=filteredChanges(),mode=action==='bulk-keep'?'keep':'accept';if(!items.length)break;const removing=mode==='accept'?items.filter(x=>x.choices.some(([v])=>v==='remove')).length:0;if(await ask('整批設定差異選擇','將對目前篩選的 '+items.length+' 項差異設定「'+(mode==='keep'?'保留／略過':'採用匯入')+'」'+(removing?'，其中 '+removing+' 項會刪除本月個案或服務':'')+'。設定後仍需按「確認並更新月報表」才會套用。',true)){pending.decisions=W.bulk(items,pending.decisions,mode);renderDifferences();}break;}
 case 'client-add':{const c=C.client({services:[C.service()]});current().clients.push(c);clientId=c.id;touch();render();$('editor').querySelector('input')?.focus();break;}
 case 'client-select':clientId=el.dataset.id;renderEditor();updateWarnings(C.issues(current(),state.month));break;
 case 'service-add':if(!selected())throw Error('請先新增個案。');selected().services.push(C.service());touch();render();break;
 case 'client-remove':{const c=selected();if(c&&await ask('刪除本月個案','將「'+(c.name||'未填姓名')+'」移出本月月報表。原始上傳檔案不變。',true)){current().clients=current().clients.filter(x=>x.id!==c.id);clientId='';touch();render();}break;}
 case 'service-remove':{const c=selected(),s=c.services.find(x=>x.id===el.dataset.id);if(await ask('刪除本月項目','移除 '+(s.code||'此服務項目')+'？原始上傳檔案不變。',true)){c.services=c.services.filter(x=>x.id!==s.id);touch();render();}break;}
 case 'differences':openDifferences();break;
 case 'diff-close':$('diff-dialog').close();break;
 case 'diff-cancel':pending=null;$('diff-dialog').close();render();toast('尚未套用的匯入已取消，已確認的資料保留。');break;
 case 'decision':pending.decisions[el.dataset.id]=el.dataset.value;renderDifferences();break;
 case 'diff-apply':{if(pending.revision!==revision){openDifferences();toast('欄位已變更，請重新確認差異。');break;}commitPair(pending);break;}
 case 'xlsx':{const r=current();if(!exportReady(r))break;busy=true;const bytes=await E.xlsx(r,state.month);download(bytes,safeName(r.name)+'_'+C.labelMonth(state.month)+'_月報表.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');break;}
 case 'print':if(!exportReady(current()))break;$('print-area').innerHTML=E.pages(current(),state.month).html;window.print();break;
 case 'demo':if((current().clients.length||current().name)&&!await ask('載入示範資料','示範資料將取代目前填寫內容。是否繼續？',true))break;{const r=C.report({name:'示範服務員',clients:[C.client({name:'陳○華',caseNo:'DEMO001',cms:'6',welfare:'一般戶',services:[C.service({code:'BA07',description:C.catalog.BA07,frequency:'每週六次',quota:'27'}),C.service({code:'BA13',description:C.catalog.BA13,frequency:'每週三次',quota:'14'})]}),C.client({name:'林○英',services:[C.service({code:'BA16-1',description:C.catalog['BA16-1'],planned:4})]})]});state.report=r;snapshot=null;snapshotMonth='';clientId='';touch();render();}break;
 }}catch(e){await ask('請核對',e.message||'處理失敗，原填寫內容仍保留。');}finally{busy=false;updateUploads();}}
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(el)act(el.dataset.action,el);});
document.addEventListener('input',e=>{const el=e.target;if(el.id==='diff-search'){renderDifferences();return;}if(el.id==='service-search'){renderServicePicker();return;}if(el.dataset.sourceName){const type=el.dataset.sourceName;if(staged[type])staged[type][0].name=el.value.trim();if(pending){pending=null;$('diff-dialog').close();$('diff-count').textContent='';}updateUploads();return;}if(el.id==='worker-name'){current().name=el.value;touch();update();return;}if(!el.dataset.field||el.dataset.field==='selfPay')return;const c=current().clients.find(x=>x.id===el.dataset.c),target=el.dataset.s?c.services.find(x=>x.id===el.dataset.s):c;const previous=target[el.dataset.field];target[el.dataset.field]=el.value;if(el.dataset.field==='code'&&(!target.description||target.description===C.catalog[C.parseServiceCode(previous).code])){target.description=C.catalog[C.parseServiceCode(el.value).code]||'';const description=$('editor').querySelector('[data-s="'+el.dataset.s+'"][data-field="description"]');if(description)description.value=target.description;}if(el.dataset.field==='code'){const parsed=C.parseServiceCode(el.value);if(parsed.selfPay){target.code=parsed.code;target.selfPay=true;el.value=parsed.code;}syncSelfPayControl(target);}touch();update();if(el.dataset.field==='name')$('client-tabs').querySelector('[data-id="'+c.id+'"]').textContent=c.name||'未填姓名';});
document.addEventListener('change',async e=>{const el=e.target;try{
 if(el.id==='diff-filter'){renderDifferences();return;}
 if(el.id==='schedule-files'||el.id==='report-files'){await stageFiles([...el.files],el.id==='schedule-files'?'schedule':'report');return;}
 if(el.id==='month'){if(pending&&!await ask('切換月份','目前尚有差異未處理。切換將取消這次待處理的比對，現有欄位內容不變。',true)){el.value=state.month;return;}switchMonth(el.value);return;}
 if(el.id==='zoom'){zoom=el.value;fit();return;}
 if(el.id==='reviewed'){if(el.checked&&C.issues(current(),state.month).some(x=>x.required)){el.checked=false;focusIssue(C.issues(current(),state.month).find(x=>x.required));toast('請先修正此欄位，再勾選核對完成。');return;}current().reviewed=el.checked;return;}
 if(el.dataset.field==='selfPay'){const s=selected().services.find(x=>x.id===el.dataset.s);s.code=C.parseServiceCode(s.code).code;s.selfPay=el.checked;syncSelfPayControl(s);touch();update();return;}
 if(el.dataset.field==='welfare'){const c=current().clients.find(x=>x.id===el.dataset.c);if(c.welfare!==el.value){c.welfare=el.value;touch();update();}return;}
 if(el.dataset.field==='code'){const c=current().clients.find(x=>x.id===el.dataset.c),s=c.services.find(x=>x.id===el.dataset.s);const parsed=C.parseServiceCode(s.code);s.code=parsed.code;s.selfPay=parsed.selfPay||s.selfPay===true;if(!s.description)s.description=C.catalog[s.code]||'';el.value=s.code;syncSelfPayControl(s);touch();update();}
 }catch(err){busy=false;await ask('檔案或欄位核對',err.message);el.value='';updateUploads();}});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='p'){e.preventDefault();act('print');}});
window.addEventListener('resize',fit);

$('service-codes').innerHTML=Object.entries(C.catalog).map(([code,name])=>'<option value="'+esc(code)+'">'+esc(name)+'</option>').join('');render();
// Batch processing uses the same pairing, decisions, issue checks and workbook as the single editor.
const batch=document.createElement('details');
batch.id='batch-review';batch.className='paired-import';
batch.innerHTML='<summary>多人批次核對與 ZIP 下載</summary><p>選取同月份班表及對應底稿。批次與單人編輯區分開，需補填資料者請改用單人編輯。</p><label>班表 <input type="file" multiple accept=".xlsx,.xlsm"></label><label>月報表底稿 <input type="file" multiple accept=".xlsx,.xlsm"></label><button type="button">開始批次核對</button><div role="status"></div><section></section>';
$('import-panel').after(batch);
const inputs=[...batch.querySelectorAll('input')],batchStatus=batch.querySelector('div'),list=batch.querySelector('section');
let batchId=0;
function resetBatch(clear=false){batchId++;list.inert=false;list.replaceChildren();batchStatus.textContent='';if(clear)inputs.forEach(i=>i.value='')}
inputs.forEach(i=>i.onchange=()=>resetBatch());
batch.querySelector('button').onclick=async()=>{
 resetBatch();const run=batchId;
 try{
 const groups=[[],[]];
 for(const [i,input] of inputs.entries())for(const file of input.files){
 if(run!==batchId)return;batchStatus.textContent='讀取 '+file.name;const entries=await C.read(file);
 if(entries.some(x=>x.type!==(i?'report':'schedule')))throw Error(file.name+' 請依檔案類型放入「班表」或「月報表底稿」。');
 groups[i].push(...entries);
 }
 if(run!==batchId)return;
 const pairs=C.pairSources(...groups);
 const save=document.createElement('button');save.textContent='下載已核對的月報表 ZIP';save.disabled=true;
 const tasks=pairs.map(p=>{
 const section=document.createElement('details'),summary=document.createElement('summary'),preview=document.createElement('div'),info=document.createElement('p'),check=document.createElement('input'),label=document.createElement('label');
 check.type='checkbox';label.append(check,' 已核對此份月報表');
 summary.textContent=p.incoming.name+'　'+p.incoming.month+'　'+p.comparison.changes.length+' 項差異';
 section.append(summary);list.append(section);const choices={};
 const task={check,report:null,month:p.incoming.month};
 for(const change of p.comparison.changes){
 const l=document.createElement('label'),select=document.createElement('select');
 l.className='diff-card '+change.kind;l.textContent=change.name+' · '+change.title+'　'+change.detail;
 select.add(new Option('請選擇',''));for(const [value,text] of change.choices)select.add(new Option(text,value));
 select.onchange=()=>{choices[change.id]=select.value;refresh();ready()};l.append(select);section.append(l);
 }
 section.append(info,preview,label);preview.style.overflow='auto';preview.style.maxHeight='480px';
 function refresh(){
 check.checked=false;check.disabled=true;task.report=null;preview.replaceChildren();
 try{
 const r=C.apply(p.baseline,p.comparison,choices),issues=C.issues(r,task.month);
 info.textContent=issues.map(x=>x.message).join('、')||'未發現缺漏';
 preview.innerHTML=E.paper(r,task.month);task.report=r;check.disabled=issues.some(x=>x.required);
 }catch(e){info.textContent=e.message}
 }
 check.onchange=ready;refresh();return task;
 });
 let generating=false;
 function ready(){if(generating)return;const ok=tasks.filter(t=>t.report&&t.check.checked).length;save.disabled=!ok;batchStatus.textContent='已核對 '+ok+' / '+tasks.length+' 份。僅匯出已勾選資料。'}
 list.append(save);ready();
 save.onclick=async()=>{
 const selected=tasks.filter(t=>t.report&&t.check.checked);
 generating=true;list.inert=true;
 try{const zip=new JSZip();
 for(const [i,t] of selected.entries()){
 if(run!==batchId)return;batchStatus.textContent='產生報表 '+(i+1)+' / '+selected.length;
 zip.file((i+1)+'_'+safeName(t.report.name)+'_'+t.month+'_月報表.xlsx',await E.xlsx(t.report,t.month));
 }
 const bytes=await zip.generateAsync({type:'blob',compression:'DEFLATE'});
 if(run===batchId){download(bytes,selected[0].month+'_月報表.zip','application/zip');batchStatus.textContent='已匯出 '+selected.length+' 份，未勾選 '+(tasks.length-selected.length)+' 份'}
 }catch(e){if(run===batchId)batchStatus.textContent=e.message}finally{generating=false;if(run===batchId)list.inert=false}
 };
 }catch(e){if(run===batchId)batchStatus.textContent=e.message}
};
})();
