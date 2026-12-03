"use strict";
const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`;
const utcDate=value=>new Date(`${value}T00:00:00Z`);
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={files:[],loadId:0};
const hourText=min=>`${(min/60).toFixed(2)} 小時`;
const amount=min=>`${hourText(min)}<span class="minutes">${min} 分鐘</span>`;

function summarize(records){
  let work=0,transport=0,over=0;
  const days=records.map(r=>{const total=r.work+r.transport,excess=Math.max(total-480,0);work+=r.work;transport+=r.transport;over+=excess;return {...r,total,excess};});
  return {work,transport,over,total:work+transport,adjustedTransport:transport-over,adjustedTotal:work+transport-over,days};
}
function status(text,error=false){$('status').textContent=text;$('status').classList.remove('hidden');$('status').classList.toggle('error',error);}
function reset(){state.loadId++;state.files=[];$('fileInput').value='';['resultsPanel','fileTableWrap','status'].forEach(id=>$(id).classList.add('hidden'));}
async function loadFiles(fileList){
  const id=++state.loadId,files=[...fileList];state.files=[];['resultsPanel','fileTableWrap'].forEach(key=>$(key).classList.add('hidden'));
  if(!files.length)return;
  if(files.some(f=>!f.name.toLowerCase().endsWith('.xlsx'))){$('fileInput').value='';return status('請只匯入 .xlsx 格式的服務紀錄總表。',true);}
  if(typeof JSZip==='undefined'){ $('fileInput').value='';return status('Excel 解析元件載入失敗，請重新整理頁面。',true);}
  status(`正在解析 ${files.length} 個檔案…`);
  const parsed=[];
  for(const f of files){try{parsed.push(await parseWorkbook(f));}catch(e){parsed.push({name:f.name,error:e.message||'無法解析'});}if(id!==state.loadId)return;}
  state.files=parsed;renderFiles();calculate();
}
function renderFiles(){
  $('fileTableWrap').classList.toggle('hidden',!state.files.length);
  $('fileTableBody').innerHTML=state.files.map((f,i)=>`<tr><td>${esc(f.name)}</td>${f.error?`<td colspan="4" class="check-bad">${esc(f.error)}</td>`:`<td>${esc(f.employee)}<br>${esc(f.employeeId)}</td><td>${esc(f.reportStart)} ～ ${esc(f.reportEnd)}</td><td>${hourText(f.sumWork)}<br>${f.sumWork} 分鐘</td><td>${hourText(f.sumTransport)}<br>${f.sumTransport} 分鐘</td>`}<td><span class="${!f.error&&f.reconciled?'check-ok':'check-bad'}">${f.error?'解析失敗':f.reconciled?'表頭與每日加總吻合':'表頭與每日加總有差異'}</span><br><button type="button" class="file-remove" data-remove="${i}">移除</button></td></tr>`).join('');
  $('fileTableBody').querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',()=>{state.files.splice(Number(b.dataset.remove),1);$('fileInput').value='';renderFiles();calculate();}));
}
function calculate(){
  $('resultsPanel').classList.add('hidden');
  if(!state.files.length){$('status').classList.add('hidden');return;}
  if(state.files.some(f=>f.error))return status('有檔案解析失敗，已停止計算。請移除或修正失敗的檔案。',true);
  const people=new Set(state.files.map(f=>`${f.employee}|${f.employeeId}`));
  if(people.size>1)return status('不同員工的檔案不可合併計算。請分別匯入。',true);
  const map=new Map(),warnings=[];
  for(const f of state.files){
    if(!f.reconciled)warnings.push(`${f.name}：表頭與每日加總不一致，本次依每日資料計算。工時差 ${f.sumWork-f.headerWork} 分鐘、交通差 ${f.sumTransport-f.headerTransport} 分鐘。`);
    if(f.metadataWarnings?.length)warnings.push(`${f.name}：${f.metadataWarnings.join('、')}。`);
    for(const r of f.records){
      if(!Number.isFinite(r.work)||!Number.isFinite(r.transport)||r.work<0||r.transport<0)return status(`日期 ${r.date} 有無效時數，已停止計算。`,true);
      if(map.has(r.date))return status(`日期 ${r.date} 重複出現，已停止計算。請移除重複或重疊期間的檔案，避免重複加總。`,true);
      map.set(r.date,r);
    }
  }
  const records=[...map.values()].sort((a,b)=>a.date.localeCompare(b.date));
  if(!records.length)return status('找不到可計算的每日資料。',true);
  const result=summarize(records),excess=result.days.filter(r=>r.excess>0);
  if(result.adjustedTransport<0)warnings.unshift('⚠ 交通時數扣除後為負數：本期超時 '+result.over+' 分鐘，大於原始交通 '+result.transport+' 分鐘。請人工核對原始班表及工時，確認後才使用本結果。計算公式維持不變。');
  $('warnings').classList.toggle('ofo-shared-warning',result.adjustedTransport<0);
  $('periodLabel').textContent=`${state.files[0].employee}｜${records[0].date} ～ ${records.at(-1).date}｜${records.length} 天資料`;
  for(const [id,value] of Object.entries({rawWork:result.work,rawTransport:result.transport,rawTotal:result.total,finalWork:result.work,finalTransport:result.adjustedTransport,overTotal:result.over}))$(id).innerHTML=amount(value);
  $('finalTransport').classList.toggle('over-value',result.adjustedTransport<0);
  $('finalTotal').textContent=hourText(result.adjustedTotal);
  $('deductionNote').textContent=`${result.transport} 分鐘－${result.over} 分鐘＝${result.adjustedTransport} 分鐘`;
  $('overDays').textContent=excess.length?`共 ${excess.length} 天超過 8 小時`:'所有日期皆未超過 8 小時';
  $('warnings').textContent=warnings.join('\n');$('warnings').classList.toggle('hidden',!warnings.length);
  $('overBody').innerHTML=excess.length?excess.map(r=>`<tr><td>${r.date}</td><td>${hourText(r.work)}</td><td>${hourText(r.transport)}</td><td>${hourText(r.total)}</td><td class="over-value">${r.excess} 分鐘</td><td class="over-value">${hourText(r.excess)}</td></tr>`).join(''):'<tr><td colspan="6" class="empty check-ok">沒有超過 8 小時的日期</td></tr>';
  $('dailyBody').innerHTML=result.days.map(r=>`<tr><td>${r.date}</td><td>${r.work} 分鐘／${hourText(r.work)}</td><td>${r.transport} 分鐘／${hourText(r.transport)}</td><td>${r.total} 分鐘／${hourText(r.total)}</td><td class="${r.excess?'over-value':'check-ok'}">${r.excess?`超過 ${r.excess} 分鐘／${hourText(r.excess)}`:'未超過 8 小時'}</td></tr>`).join('');
  status(result.adjustedTransport<0?'已完成驗算，但交通時數為負數，請人工核對後使用。':`已完成 ${state.files.length} 份檔案、${records.length} 天資料的驗算。`,result.adjustedTransport<0);
  $('resultsPanel').classList.remove('hidden');
}
function init(){
  $('fileInput').addEventListener('change',e=>loadFiles(e.target.files));$('resetButton').addEventListener('click',reset);
  const zone=$('dropZone');['dragenter','dragover'].forEach(type=>zone.addEventListener(type,e=>{e.preventDefault();zone.classList.add('drag');}));['dragleave','drop'].forEach(type=>zone.addEventListener(type,e=>{e.preventDefault();zone.classList.remove('drag');}));zone.addEventListener('drop',e=>loadFiles(e.dataTransfer.files));
}
init();
