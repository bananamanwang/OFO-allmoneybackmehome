/* OFO shared navigation, accessibility, upload affordance and version guard. */
(()=>{"use strict";
 const script=document.currentScript,root=new URL("./",script.src),release=script.dataset.release||"20261217-301",page=script.dataset.page||"home";
 let dirty=false,interacted=false,departed=false,internalRefresh=false;
 const frame=window.parent!==window;
 const mark=()=>{dirty=true};
 // Static markup remains as fallback; this common definition is the live navigation source.
 const destinations=[["home","平台首頁",new URL("../",root)],["salary","算薪",new URL("../../excel-checker/",root)],["newcase","新案",new URL("../newcase/",root)],["billing","收費與收據",new URL("../#billing",root)],["monthly","月報表製作",new URL("../monthly-report/",root)],["statistics","居服服務人數回報總會",new URL("../case-statistics/",root)]];
 function mountNavigation(){const nav=document.querySelector("body>.ofo-shared-nav");if(!nav)return;const links=destinations.map(([key,label,url])=>{const a=document.createElement("a");a.dataset.ofoPage=key;a.textContent=label;if(page==="home"&&(key==="home"||key==="billing")){a.dataset.route=key;a.href="#"+key}else{const dest=new URL(url.href);dest.searchParams.set("v",release);a.href=dest.href;}return a});nav.replaceChildren(...links);const logo=document.querySelector("body>.ofo-shared-brand .ofo-official-logo");if(logo)logo.src=new URL("../newcase/assets/ofo-official-logo.png",root).href}
 function active(){const nav=document.querySelector("body>.ofo-shared-nav");if(!nav)return;const key=page==="home"?(["#billing","#bank"].includes(location.hash)?"billing":"home"):["manual","hourly"].includes(page)?"salary":page;nav.querySelectorAll("[data-ofo-page]").forEach(a=>{if(a.dataset.ofoPage===key)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")})}
 function enhance(){for(const input of document.querySelectorAll('input[type="file"]')){if(input.id==="files"&&page==="statistics")continue;if(input.dataset.ofoEnhanced||input.hidden||input.closest(".drop-zone,[hidden]")||getComputedStyle(input).display==="none")continue;input.dataset.ofoEnhanced="1";input.classList.add("ofo-shared-file");const note=document.createElement("span");note.className="ofo-shared-file-note";note.setAttribute("role","status");note.textContent="可選取檔案，或拖曳至此。";input.after(note);input.addEventListener("change",()=>{note.textContent=input.files.length?"已選擇："+Array.from(input.files,f=>f.name).join("、"):"尚未選擇檔案"});for(const type of ["dragenter","dragover"])input.addEventListener(type,e=>{e.preventDefault();if(!input.disabled)input.classList.add("ofo-drag")});input.addEventListener("dragleave",()=>input.classList.remove("ofo-drag"));input.addEventListener("drop",e=>{e.preventDefault();input.classList.remove("ofo-drag");if(input.disabled)return;const files=e.dataTransfer.files;if(!input.multiple&&files.length!==1){note.textContent="此欄位一次只能選擇一份檔案。";return}try{const dt=new DataTransfer();for(const f of files){const accept=input.accept.split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);if(accept.length&&!accept.some(s=>s.startsWith(".")?f.name.toLowerCase().endsWith(s):s.endsWith("/*")?f.type.startsWith(s.slice(0,-1)):f.type===s)){note.textContent="檔案格式不符，請重新選擇。";return}dt.items.add(f)}input.files=dt.files;mark();input.dispatchEvent(new Event("change",{bubbles:true}))}catch(err){note.textContent="請使用檔案選取按鈕。"}})}
 for(const b of document.querySelectorAll("button"))if(/^(?:🗑️\s*)?(?:一鍵清除資料|清除檔案|清除本期資料|清除本機印章|重新開始|清除資料)$/.test(b.textContent.trim()))b.classList.add("ofo-shared-clear");
 for(const id of ["status","reviewStatus","sourceFileStatus","registryFileStatus","wfReceiptStatus","wfDiffStatus","stampStatus","warnings","loader"]) {const el=document.getElementById(id);if(el&&!el.hasAttribute("role"))el.setAttribute("role","status")}
 }
 document.addEventListener("input",e=>{if(e.isTrusted&&e.target.matches("input,textarea,select")&&!/^stamp[12]$/.test(e.target.id))mark()},true);
 document.addEventListener("change",e=>{if(e.isTrusted&&e.target.matches("input,textarea,select")&&!/^stamp[12]$/.test(e.target.id))mark()},true);
 document.addEventListener("drop",e=>{if(e.dataTransfer?.files?.length)mark()},true);
 document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.id==="resetButton"&&page==="hourly")dirty=false;if(page==="newcase"&&b.matches('[data-action="demo"]'))mark();requestAnimationFrame(()=>{for(const input of document.querySelectorAll("input[data-ofo-enhanced]")){const n=input.nextElementSibling;if(n?.classList.contains("ofo-shared-file-note")&&!input.files.length)n.textContent="可選取檔案，或拖曳至此。"}})});
 // Exit prompts are native browser dialogs; never erase data before the user confirms.
 const activate=e=>{if(e.isTrusted)interacted=true};
 document.addEventListener("pointerdown",activate,true);document.addEventListener("keydown",activate,true);
 function hasWork(){if(dirty)return true;try{return Array.from(document.querySelectorAll("iframe")).some(f=>f.contentWindow.OFOShared?.isDirty())}catch(_){return false}}
 function warnOnExit(e){if(internalRefresh)return;if(interacted||hasWork()){e.preventDefault();e.returnValue=""}}
 if(!frame)window.addEventListener("beforeunload",warnOnExit);
 // Only clear OFO's explicitly temporary keys, not stamps, downloaded files or other apps' storage.
 function discardTemporary(){departed=true;dirty=false;interacted=false;try{for(let i=sessionStorage.length-1;i>=0;i--){const k=sessionStorage.key(i);if(k&&k.startsWith("ofo:temp:"))sessionStorage.removeItem(k)}}catch(_){}}
 window.addEventListener("pagehide",discardTemporary);
 // A page restored from the back/forward cache may still contain form state. Start a fresh document instead.
 window.addEventListener("pageshow",e=>{if(frame||!e.persisted&&!departed)return;internalRefresh=true;const u=new URL(location.href);u.searchParams.set("v",release);u.searchParams.set("fresh",String(Date.now()));location.replace(u.href)});
 window.OFOShared={isDirty:hasWork,markDirty:mark,clearDirty:()=>{dirty=false}};
 let pending=false;const observer=new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;enhance()})});
 observer.observe(document.body,{childList:true,subtree:true});enhance();mountNavigation();active();window.addEventListener("hashchange",active);
 if(frame)return;
 const toolbar=document.createElement('div');toolbar.className='ofo-session';
 const reset=document.createElement('button');reset.type='button';reset.textContent='清除本頁資料';
 reset.onclick=()=>{
 if(!confirm('將清除本頁所有輸入及未下載的工作，保留已儲存的印章。確定繼續？'))return;
 internalRefresh=true;discardTemporary();const url=new URL(location.href);url.searchParams.set('fresh',Date.now());location.replace(url.href);
 };
 toolbar.append(reset);document.querySelector('body>.ofo-shared-nav')?.after(toolbar);
 // No update banners or periodic reload prompts while a session is open.
 // A stale clean entry may refresh once, before any user interaction, with an explicit release URL.
 (async()=>{try{const response=await fetch(new URL("release.json",root),{cache:"no-store"});if(!response.ok)return;const latest=await response.json();if(!latest.release||latest.release===release||interacted||hasWork())return;const u=new URL(location.href);if(u.searchParams.get("v")===latest.release)return;u.searchParams.set("v",latest.release);internalRefresh=true;location.replace(u.href)}catch(_){}})();
})();

(()=>{
 const page=document.currentScript.dataset.page, by=id=>document.getElementById(id);
 const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
 const guide={
 home:'收費依序上傳原始明細、下載核對表、製作收據，再核對異動與銀行代收。請先保存需要的進度。',
 manual:'全家寶及交通填分鐘，團督和日照填小時。週六與假日用於分類，請勿再次加到總額。',
 salary:'先選期間，再上傳涵蓋每一天的服務紀錄。颱風假只調整期間應上時數，週檢查仍顯示原排定基準。',
 hourly:'上傳服務紀錄，確認每日超過八小時的部分及交通扣抵。',
 statistics:'清冊從 1 日起算。費用按核銷檔範圍統計，與人數截止日分列。',
 monthly:'單人可編輯底稿。多人請用批次核對，逐人確認差異後下載 ZIP。',
 newcase:'匯入照會、核對基本資料與簽約人、完成摘要，再逐份審閱文件。',
 billing:'核對應收與自費合計，再檢查排除名單、印章及實際列印張數。'};
 const box=make('details','');box.className='ofo-help';
 box.append(make('summary','操作說明與更新紀錄　V3.0.1 · 115.12.17'),make('p',guide[page]||''),make('small','12/17　月報表支援 .xlsx 與 .xlsm，匯出為不含巨集的 .xlsx。12/16　增加工時換算、收費核對、批次月報與統計匯出。12/15　改善半小時輸入。資料於本機處理，請妥善保管下載檔。'));
 const notice=make('div','');notice.setAttribute('role','status');notice.className='ofo-transfer';
 const anchor=document.querySelector('body>.ofo-shared-nav');
 (document.querySelector('body>header.ofo-shared-hero')||anchor)?.after(box,notice);
 const top=make('button','↑ 回頂端');top.className='ofo-up';top.type='button';top.hidden=true;top.onclick=()=>scrollTo({top:0,behavior:'smooth'});document.body.append(top);
 addEventListener('scroll',()=>top.hidden=scrollY<500,{passive:true});
 for(const ev of ['change','drop'])document.addEventListener(ev,e=>{
 const fs=Array.from(e.dataTransfer?.files||e.target.files||[]);
 if(!fs.length)return;
 notice.textContent='已選取 '+fs.length+' 份　'+fs.slice(0,4).map(f=>f.name).join('、')+'　請依下方讀取結果核對月份';
 },true);
 document.addEventListener('click',e=>{
 if(!e.target.closest('button:is(.ofo-shared-clear,#clear,#reset,#resetButton,#clearAllButton,[data-action="clear"])'))return;
 if((['statistics','hourly','monthly','home'].includes(page)||e.target.closest('#resetButton'))&&!confirm('確定清除目前資料？尚未下載的內容將不會保留。')){e.stopImmediatePropagation();e.preventDefault();return}
 notice.replaceChildren();
 },true);
 if(!['salary','manual'].includes(page))return;
 function salaryTools(){
 const field=by('requiredHours'),wrap=make('section','');wrap.className='ofo-tools';
 const days=make('select','');days.id='typhoonDays';days.setAttribute('aria-label','颱風假天數');
 const tip=make('span',''),copy=make('button','複製工時結果');copy.type='button';
 wrap.append('颱風假（依工作日基準重算） ',days,tip,copy);
 (by('workdaySummary')||by('requiredHint')).after(wrap);
 function update(field){
 if(!field?.matches('input[type=number]'))return;
 const hours=field.step==='0.01';
 let hint=by('unit-'+field.id);
 if(!hint){hint=make('small','');hint.id='unit-'+field.id;hint.className=hours?'ofo-hours':'ofo-minutes';field.after(hint)}
 const v=Number(field.value),minutes=v*(hours?60:1);
 hint.textContent=(hours?'小時':'分鐘')+(v?' ＝ '+Math.floor(minutes/60)+' 時 '+Number((minutes%60).toFixed(2))+' 分':'')+(!hours&&!Number.isInteger(v)?' · 請填整數分鐘':v>744&&hours?' · 請核對時數':'');
 }
 function reset(){
 const base=Number(field.dataset.autoValue||field.value);
 days.replaceChildren();for(let i=0;i<=Math.floor(base/8)&&i<=31;i++)days.add(new Option(i+' 天',i));
 days.onchange=()=>{field.value=base-Number(days.value)*8;field.dispatchEvent(new Event('input',{bubbles:true}));update(field);tip.textContent=' 已扣 '+Number(days.value)*8+' 小時 '};
 tip.textContent='';document.querySelectorAll('input[type=number]').forEach(update);
 }
 window.resetOfoHours=reset;reset();
 document.addEventListener('input',e=>{update(e.target);if(e.target===field&&(e.isTrusted||e.target.dataset.pasted)){delete field.dataset.pasted;days.selectedIndex=-1;tip.textContent=' 已手動調整 '}});
 document.addEventListener('change',e=>update(e.target));
 document.addEventListener('wheel',()=>{if(document.activeElement.matches('input[type=number]'))document.activeElement.blur()},{passive:true,capture:true});
 document.addEventListener('paste',e=>{
 const t=e.target;if(!t.matches('input[type=number]'))return;
 let raw=e.clipboardData.getData('text').normalize('NFKC').trim();
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(raw))return;
 e.preventDefault();t.value=raw.replaceAll(',','');if(t===field)t.dataset.pasted='1';t.dispatchEvent(new Event('input',{bubbles:true}));window.OFOShared.markDirty();
 });
 copy.onclick=async()=>{
 if((page==='salary'&&!by('resultsPanel').getClientRects().length)||by('periodError')?.innerText.trim()&&by('periodError').getClientRects().length){tip.textContent=' 請先完成報表計算 ';return}
 const mode=by('periodMode')||by('mode');
 const month=by('calendarMonth')||by('month'),year=by('calendarYear')||by('year');
 const range=by('rangeStart')||by('startDate'),end=by('rangeEnd')||by('endDate');
 const period=mode.selectedOptions[0].textContent.includes('四週')?range.value+' ～ '+(end.value||end.textContent):year.value+' 年 '+month.selectedOptions[0].textContent;
 const rows=[period,'應上工時 '+field.value+' 小時',...Object.entries({grandTotal:'總工時',periodWork:'總工時',transportTotal:'交通',weekdayOvertimeDisplay:'平日加班',weekdayOvertime:'平日加班',saturdayOvertime:'週六',saturdayTotal:'週六',holidayTotal:'國定假日',holidayOvertime:'國定假日',overtimeTotal:'總加班'}).filter(([k])=>by(k)).map(([k,v])=>v+' '+by(k).textContent)];
 try{await navigator.clipboard.writeText(rows.join('\n'));copy.textContent='已複製，按此再複製'}catch{prompt('請複製結果',rows.join(' / '))}
 };
 }
 addEventListener('load',salaryTools);
})();
