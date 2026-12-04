/* OFO shared navigation, accessibility, upload affordance and version guard. */
(()=>{"use strict";
 const script=document.currentScript,root=new URL("./",script.src),release=script.dataset.release||"20261204-243",page=script.dataset.page||"home";
 let dirty=false,interacted=false,departed=false,internalRefresh=false;
 const frame=window.parent!==window;
 const mark=()=>{dirty=true};
 // Static markup remains as fallback; this common definition is the live navigation source.
 const destinations=[["home","平台首頁",new URL("../",root)],["salary","算薪",new URL("../../excel-checker/",root)],["newcase","新案",new URL("../newcase/",root)],["billing","收費與收據",new URL("../#billing",root)],["monthly","月報表製作",new URL("../monthly-report/",root)]];
 function mountNavigation(){const nav=document.querySelector("body>.ofo-shared-nav");if(!nav)return;const links=destinations.map(([key,label,url])=>{const a=document.createElement("a");a.dataset.ofoPage=key;a.textContent=label;if(page==="home"&&(key==="home"||key==="billing")){a.dataset.route=key;a.href="#"+key}else{const dest=new URL(url.href);dest.searchParams.set("v",release);a.href=dest.href;}return a});nav.replaceChildren(...links);const logo=document.querySelector("body>.ofo-shared-brand .ofo-official-logo");if(logo)logo.src=new URL("../newcase/assets/ofo-official-logo.png",root).href}
 function active(){const nav=document.querySelector("body>.ofo-shared-nav");if(!nav)return;const key=page==="home"?(["#billing","#bank"].includes(location.hash)?"billing":"home"):["manual","hourly"].includes(page)?"salary":page;nav.querySelectorAll("[data-ofo-page]").forEach(a=>{if(a.dataset.ofoPage===key)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")})}
 // Jump to the visible action in its original workflow, including its instructions.
 const actionBar=document.createElement("div");
 actionBar.className="ofo-action-links";
 actionBar.setAttribute("aria-label","工具操作捷徑");
 if(!frame)document.querySelector("body>.ofo-shared-nav")?.after(actionBar);
 const shortcuts=[["匯入",/匯入|上傳|選擇.*檔案/],["清除",/清除本期資料|清除資料|一鍵清除|重新開始|清除檔案/],["匯出",/匯出|下載.*(?:Excel|月報表|文件|收據)|打包下載/i]];
 function updateShortcuts(){
  if(!actionBar.isConnected)return;
  const controls=[...document.querySelectorAll('main button,main input[type="file"],section button,section input[type="file"],button#clear')].filter(el=>el.getClientRects().length);
  for(const [label,pattern] of shortcuts){
   const target=controls.find(el=>label==="匯入"&&el.type==="file"||pattern.test(el.textContent.trim()));
   let link=[...actionBar.children].find(b=>b.textContent===label);
   if(!target){link?.remove();continue;}
   if(!link){link=document.createElement("button");link.type="button";link.textContent=label;actionBar.append(link);}
   link.onclick=()=>{target.scrollIntoView({block:"center"});target.focus({preventScroll:true});};
  }
 }
 function enhance(){updateShortcuts();for(const input of document.querySelectorAll('input[type="file"]')){if(input.dataset.ofoEnhanced||input.hidden||input.closest(".drop-zone,[hidden]")||getComputedStyle(input).display==="none")continue;input.dataset.ofoEnhanced="1";input.classList.add("ofo-shared-file");const note=document.createElement("span");note.className="ofo-shared-file-note";note.setAttribute("role","status");note.textContent="可選取檔案，或拖曳至此。";input.after(note);input.addEventListener("change",()=>{note.textContent=input.files.length?"已選擇："+Array.from(input.files,f=>f.name).join("、"):"尚未選擇檔案"});for(const type of ["dragenter","dragover"])input.addEventListener(type,e=>{e.preventDefault();if(!input.disabled)input.classList.add("ofo-drag")});input.addEventListener("dragleave",()=>input.classList.remove("ofo-drag"));input.addEventListener("drop",e=>{e.preventDefault();input.classList.remove("ofo-drag");if(input.disabled)return;const files=e.dataTransfer.files;if(!input.multiple&&files.length!==1){note.textContent="此欄位一次只能選擇一份檔案。";return}try{const dt=new DataTransfer();for(const f of files){const accept=input.accept.split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);if(accept.length&&!accept.some(s=>s.startsWith(".")?f.name.toLowerCase().endsWith(s):s.endsWith("/*")?f.type.startsWith(s.slice(0,-1)):f.type===s)){note.textContent="檔案「"+f.name+"」格式不符，請選擇 "+input.accept+"。";return}dt.items.add(f)}input.files=dt.files;mark();input.dispatchEvent(new Event("change",{bubbles:true}))}catch(err){note.textContent="請使用檔案選取按鈕。"}})}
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
 function warnOnExit(e){if(internalRefresh)return;if(hasWork()){e.preventDefault();e.returnValue=""}}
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
 // No update banners or periodic reload prompts while a session is open.
 // A stale clean entry may refresh once, before any user interaction, with an explicit release URL.
 (async()=>{try{const response=await fetch(new URL("release.json",root),{cache:"no-store"});if(!response.ok)return;const latest=await response.json();if(!latest.release||latest.release===release||interacted||hasWork())return;const u=new URL(location.href);if(u.searchParams.get("v")===latest.release)return;u.searchParams.set("v",latest.release);internalRefresh=true;location.replace(u.href)}catch(_){}})();
})();
