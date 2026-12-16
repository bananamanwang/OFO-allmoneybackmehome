(function(root){'use strict';
// A null summary limit preserves the full user-entered or imported text.
const LIMITS={health:null,mental:null,economic:null,social:null,family:null,resources:160,home:180,plan:null,cautions:260};
const LABELS={health:'生理狀況',mental:'心理與認知',economic:'經濟狀況',social:'人際與社交',family:'家系資料',resources:'生態資源',home:'案家環境與地址',plan:'處遇計畫',cautions:'派案注意事項'};
const clean=v=>String(v||'').replace(/[\s\u00a0]+/g,' ').trim();
const stripCode=v=>clean(v).replace(/^\d+[.、]\s*/,'');
const short=(v,n)=>{v=clean(v);if(v.length<=n)return v;const z=v.slice(0,n-1),stop=Math.max(z.lastIndexOf('。'),z.lastIndexOf('；'));return (stop>n*.55?z.slice(0,stop):z)+'。';};
function empty(){return {schema:2,fileName:'',client:{name:'',id:'',sex:'',birth:'',age:'',phone:'',regAddress:'',address:'',education:'',marriage:'',languages:[],living:'',religion:'',housing:'',disabilityClass:'',disabilityLevel:'',disabilityNew:false},contacts:[{name:'',relation:'',id:'',phone:'',address:'',note:''},{name:'',relation:'',id:'',phone:'',address:'',note:''},{name:'',relation:'',id:'',phone:'',address:'',note:''}],welfare:'',level:'',sourceWelfare:'',caseNo:'',district:'',majorDisease:'',portraitConsent:'agree',privacyConsent:true,openDate:'',signDate:'',reviewDate:'',startDate:'',dispatchDate:'',supervisor:'',worker:'',caseManager:'',caseManagerPhone:'',referralDate:'',signerChoice:'',signer:{name:'',id:'',phone:'',address:'',relation:''},services:[],contractType:'home',payment:'',summaries:Object.fromEntries(Object.keys(LIMITS).map(k=>[k,''])),sources:{},conflicts:[],notes:[],summaryMode:'extractive',summaryEdits:{},review:{opened:{},checked:{},final:false,conflicts:false},_source:{plan:'',goal:'',execution:'',other:'',assessment:{},provenance:{}}};}
function text(node){if(!node)return '';const copy=node.cloneNode(true);for(const el of copy.querySelectorAll('script,style,input,button,.text-primary,.text-required > script,[style*="display: none"],[style*="display:none"],.print-hide'))el.remove();return clean(copy.textContent);}
function cells(scope){const rows=[];if(!scope)return rows;for(const tr of scope.querySelectorAll('tr')){const cc=[...tr.children].filter(x=>x.tagName==='TH'||x.tagName==='TD');for(let i=0;i<cc.length-1;i++)if(cc[i].tagName==='TH'&&cc[i+1].tagName==='TD')rows.push([text(cc[i]).replace(/[＊※]/g,'').trim(),text(cc[i+1]),cc[i+1]]);}return rows;}
function lookup(scope,label,exact=false){const row=cells(scope).find(([k])=>exact?k===label:k.startsWith(label));return row?row[1]:'';}
function selectedLabels(scope,label){const row=cells(scope).find(([k])=>k.startsWith(label));if(!row)return [];return [...row[2].querySelectorAll('label')].filter(l=>l.querySelector('img[data-source-img*="checkbox_checked"],img[data-source-img*="radio_checked"],input[checked]')).map(l=>stripCode(text(l)));}
function dateToISO(v){const m=String(v||'').normalize('NFKC').replace(/[年月.]/g,'/').match(/(\d{2,4})[\/-](\d{1,2})[\/-](\d{1,2})/);if(!m)return '';let y=+m[1];if(y<1911)y+=1911;const iso=`${y}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;const d=new Date(iso+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===iso?iso:'';}
function rocDot(v){const iso=dateToISO(v);if(!iso)return '';const [y,m,d]=iso.split('-');return `${String(+y-1911).padStart(3,'0')}.${m}.${d}`;}
function roc(v){if(!v)return '';const iso=dateToISO(v);if(!iso)return '';const [y,m,d]=iso.split('-');return `${+y-1911}年${+m}月${+d}日`;}
function parse(html,fileName=''){if(html.length>6e6)throw new Error('照會檔過大，請使用系統下載的 HTML 檔。');
 // Keep image filenames solely as checked-state metadata. Prevent remote resource loads.
 html=html.replace(/\bsrc\s*=/gi,'data-source-img=').replace(/\b(srcset|href)\s*=/gi,'data-inert-link=');
 const doc=new DOMParser().parseFromString(html,'text/html');for(const x of doc.querySelectorAll('script,style,iframe,object,embed,link,base,meta[http-equiv]'))x.remove();
 const s=empty();s.fileName=fileName;const sec=id=>doc.getElementById(id),basic=sec('ca100Form3-body')||doc,agent=sec('ca100Form4-body'),contact=sec('ca100Form5-body'),a=sec('ca110FormA-body')||doc;
 const set=(path,value,source)=>{const ks=path.split('.');let p=s;for(const k of ks.slice(0,-1))p=p[k];p[ks.at(-1)]=value;s._source.provenance[path]=source;};
 const spec=[['name','個案姓名'],['id','個案身分證'],['sex','性別'],['phone','個案電話'],['regAddress','戶籍地址'],['address','居住(通訊)地址'],['living','目前居住狀況'],['disabilityLevel','障礙程度']];
 for(const [k,l]of spec){let v=lookup(basic,l);if(k==='id')v=v.match(/[A-Z][12A-D89]\d{8}/i)?.[0]||v.split(' ')[0];set('client.'+k,v,'需要服務者基本資料／'+l);}
 set('client.birth',dateToISO(lookup(basic,'個案生日')),'需要服務者基本資料／個案生日');
 set('client.education',stripCode(lookup(a,'A2.個案教育程度')).split(' A2a.')[0],'評估結果 A2');set('client.marriage',stripCode(lookup(a,'A1.個案婚姻狀況')),'評估結果 A1');
 set('client.age',lookup(a,'A4.年齡').match(/\d+/)?.[0]||'','評估結果 A4（照會原載年齡）');
 s.client.languages=selectedLabels(basic,'常用語言').map(x=>x==='台語'?'閩南語':x);s.client.disabilityNew=/新制/.test(lookup(basic,'障礙類別'));
 const cn={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,'十一':11};const dm=lookup(basic,'障礙類別').match(/(?:第|新制)([一二三四五六七八九十\d]+)類/);s.client.disabilityClass=dm?String(cn[dm[1]]||dm[1]):'';
 s.sourceWelfare=lookup(basic,'長照福利身份');const full=text(doc.body);s.welfare=/第三類/.test(s.sourceWelfare)?'general':/第二類/.test(s.sourceWelfare)?'middle':/第一類/.test(s.sourceWelfare)?'low':'';
 s.level=full.match(/CMS等級\s*第\s*([2-8])\s*級/)?.[1]||full.match(/CMS(?:為|[:：]?)第\s*([2-8])\s*級/)?.[1]||'';
 const sectionPlan=sec('ca110FormInfoCmt-body');s._source.plan=lookup(sectionPlan,'計畫簡述');
 const goals=[...doc.querySelectorAll('th')].filter(t=>/^[＊*※\s]*計畫目標/.test(text(t)));s._source.goal=goals.map(t=>text(t.nextElementSibling)).filter(Boolean).sort((x,y)=>y.length-x.length)[0]||'';
 s._source.execution=lookup(doc,'計畫執行規劃');s._source.other=lookup(doc,'其他備註');
 for(const [n,source,prefix]of [[0,contact,'聯絡人'],[1,agent,'代理人']])if(source){const p=s.contacts[n];p.name=lookup(source,prefix+'姓名');p.phone=lookup(source,prefix+'手機')||lookup(source,prefix+'電話(H)');p.address=lookup(source,prefix+'地址');p.relation=lookup(source,'其他關係說明')||lookup(source,prefix+'與需要服務者關係或身分');p.id=lookup(source,prefix+'身分證');p.note=n===0?'主要聯絡人':'申請代理人';}
 if(s.contacts[1].name&&s.contacts[1].name===s.contacts[0].name){s.contacts[0].id=s.contacts[1].id;s.contacts[1]={name:'',relation:'',id:'',phone:'',address:'',note:''};}
 const extraPhone=lookup(agent,'代理人電話(H)');if(/姪女|侄女/.test(extraPhone)&&/09\d{8}/.test(extraPhone)&&extraPhone.match(/09\d{8}/)[0]!==s.contacts[0].phone){s.contacts[1]={name:'',relation:'姪女',id:'',phone:extraPhone.match(/09\d{8}/)[0],address:'',note:'照會未載姓名'};}
 s.referralDate=dateToISO(lookup(doc,'照會日期'));s.caseManager=lookup(doc,'A個管姓名');s.caseManagerPhone=lookup(doc,'聯絡電話',true);
 for(const sect of ['ca110FormC-body','ca110FormE-body','ca110FormF-body','ca110FormG-body','ca110FormH-body','ca110FormB-body'])s._source.assessment[sect]=cells(sec(sect)).map(([label,value])=>({label,value})).filter(x=>x.value);
 // Read only priced service rows. A checked request or recommendation alone is not a confirmed service.
 const map=new Map();for(const tr of doc.querySelectorAll('tr')){const td=[...tr.children].filter(x=>x.tagName==='TD');if(td.length<5||td.length>8)continue;const tx=td.map(text);const i=tx.findIndex(x=>/^(?:BA|GA|SC)\d{2}/.test(x));if(i<0||i+3>=tx.length)continue;const m=tx[i].match(/^((?:BA|GA|SC)\d{2}[a-z]?\d?(?:-\d)?)\s*\[([^\]]+)\]/);const price=Number(tx[i+1].replace(/[^\d.]/g,'')),units=Number(tx[i+2].replace(/[^\d.]/g,'')),total=Number(tx[i+3].replace(/[^\d.]/g,''));if(!m||!Number.isFinite(price)||!Number.isInteger(units)||units<0||Math.abs(price*units-total)>.5)continue;map.set(m[1],{code:m[1],name:m[2],price,units:String(units),frequency:'',detail:'',selected:true});}
 const narrative=s._source.goal+'\n'+s._source.plan;for(const row of map.values()){
  const esc=row.code.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const re=new RegExp(esc+'[^\\n]*?(?:[＊*×]\\s*\\d+\\s*(?:單位|組))?\\s*[（(]([^\\n）)]+)[）)]','g');let matches=[...narrative.matchAll(re)];const serviceLine=narrative.split('\n').find(x=>x.includes(row.code)&&/[＊*×]\s*\d+/.test(x));const direct=serviceLine?.match(/\]\s*[*＊×]\s*\d+\s*(?:單位|組)\s*[（(]([^）)]+)/)?.[1];const freq=direct||matches.map(x=>x[1]).find(x=>/每[週周月]/.test(x))||narrative.match(/每[週周][\d一二三四五六七]+天[^。\n)]*/)?.[0]||'';row.detail=short(freq,130);row.frequency=freq.match(/每[週周][\d一二三四五六七]+(?:天|次)/)?.[0]?.replace('周','週')||short(freq,12);
 }
 s.services=[...map.values()];if(s.services.length&&s.services.every(x=>/^(GA|SC)/.test(x.code)))s.contractType='respite';
 if(!s.client.name||!s.client.id)throw new Error('未找到個案姓名或身分證欄位。請確認上傳的是完整「服務提供單位照會單」HTML。');
 s.conflicts=detectConflicts(s);s.summaries=draftSummaries(s);s.majorDisease=medicalHistory(s);s.notes=['申請代理人不等於已同意簽約者，請由操作者指定。','開案、簽約、開始服務與派案日期不以照會日期代填。'];return s;
}
function detectConflicts(s){const out=[],p=s._source.plan,g=s._source.goal;
 if(/(?:沐浴|洗澡)[^。；\n]{0,15}(?:需他人協助|需.*協助)/.test(p)&&/可自行[^。；\n]{0,18}沐浴/.test(g))out.push({key:'bathing',title:'沐浴及穿衣能力記載不同',detail:'照專摘要記載需協助；A個管計畫記載可自行完成。請核對現況。'});
 if(/無大、小便失禁|無大小便失禁/.test(p)&&/大小便偶有失禁/.test(g))out.push({key:'continence',title:'失禁情形記載不同',detail:'照專摘要記載無失禁；A個管計畫記載偶有失禁。'});
 if(/無主要照顧者/.test(p)&&/為主要照顧者/.test(g))out.push({key:'caregiver',title:'主要照顧者記載不同',detail:'照專摘要記載無主要照顧者；A個管計畫另記載有主要照顧者。'});
 
 if(s.client.birth&&s.client.age&&s.referralDate){const b=new Date(s.client.birth),r=new Date(s.referralDate);let age=r.getFullYear()-b.getFullYear();if(r.getMonth()<b.getMonth()||(r.getMonth()===b.getMonth()&&r.getDate()<b.getDate()))age--;if(age!==Number(s.client.age))out.push({key:'age',title:'原載年齡與生日換算不同',detail:`照會記載${s.client.age}歲，依生日於照會日換算為${age}歲。保留生日，年齡請確認。`});}
 if(s.contacts[0].phone&&s.client.phone===s.contacts[0].phone)out.push({key:'phone',title:'個案電話與聯絡人手機相同',detail:'兩個欄位使用相同號碼，請確認該號碼的實際聯絡對象。'});
 return out;
}
function lookupAssessment(s,sect,prefix){return s._source.assessment[sect]?.find(x=>x.label.startsWith(prefix))?.value||'';}
function narrativeSentences(s){return (s._source.goal||s._source.plan||'').split(/[。\n]/).map(clean).filter(x=>x.length>8&&!/^\d+[.、]/.test(x));}
function draftSummaries(s){
 const ss=narrativeSentences(s),get=re=>ss.filter(x=>re.test(x)).slice(0,2).join('。');
 return {health:get(/疾病|病史|患有|高血壓|糖尿病|治療|服藥|回診|行走|移位|跌倒|沐浴|洗澡|吞嚥|失禁/),mental:get(/意識|認知|情緒|精神|理解|表達|記憶|視力|聽力/)||clean(lookupAssessment(s,'ca110FormC-body','C1.')+'；'+lookupAssessment(s,'ca110FormC-body','C4.')).replace(/^；|；$/g,''),economic:get(/收入|支出|經濟|補助|年金|津貼/)||'照會未載具體收入、支出，待補充。',social:get(/姪女|姪子|家屬|親友|鄰居|探視|互動/),family:'',resources:'',home:'',plan:'',cautions:''};
}

function invalidate(s){s.review={opened:{},checked:{},final:false,conflicts:false};}
function approved(s){return ['cover','basic','dispatch','contract'].every(k=>s.review.opened[k]&&s.review.checked[k])&&s.review.final&&(!s.conflicts.length||s.review.conflicts);}
function mark(v,yes){return yes?'■':'□';}
function medicalHistory(s){
 const sources=[s._source.goal,s._source.plan].filter(Boolean);
 for(const source of sources){
  const sentences=source.split(/[。；;\n]/);
  for(const sentence of sentences){
   // Restrict extraction to the client's explicit history, not family history or recommendations.
   const match=sentence.match(/(?:個案|案主|本人)(?:過去|既往|曾|目前)?(?:確診為|診斷為|患有|罹患|有)([^。；]+?)(?:等疾病|病史|，目前|，固定|，定期)/)||sentence.match(/(?:個案|案主|本人)(?:之|的)?(?:主要疾病|過去病史|既往病史|病史)[:：]([^。；]+)/);
   if(!match)continue;
   const value=clean(match[1]).replace(/，(?:無|沒有|否認|未患).*$/,'').replace(/^[、，\s]+|[、，\s]+$/g,'');
   if(!value||/^無|^沒有|疑似|懷疑|待排除|否認|未患|家族|父親|母親/.test(value))continue;
   return value;
  }
 }
 return '';
}
function tokens(s){const c=s.client,opts=(arr,val)=>arr.map(x=>mark('',Array.isArray(val)?val.includes(x):val===x)+x).join(' '),checks=s.services.filter(x=>x.selected);const diseaseText=s.summaries.health||s._source.goal||s._source.plan,diseases=['糖尿病','高血壓','心臟病','洗腎','中風','失智'];
 const t={NAME:c.name,ID:c.id,SEX:c.sex,PHONE:c.phone,REG_ADDRESS:c.regAddress,ADDRESS:c.address,BIRTH_DATE:roc(c.birth),CASE_NO:s.caseNo,OPEN_DATE:roc(s.openDate),COVER_OPEN_DATE:rocDot(s.openDate),DISPATCH_DATE:roc(s.dispatchDate),TYPE_HOME:mark('',s.contractType==='home'),TYPE_RESPITE:mark('',s.contractType==='respite'),SUPERVISOR:s.supervisor,WORKER:s.worker,LEVEL:s.level,EDU:opts(['不識字','識字','小學','國中','高中職','大專','研究所以上'],c.education),MARRIAGE:opts(['未婚','已婚','離婚','分居','同居','喪偶'],c.marriage),LANGUAGE:opts(['國語','閩南語','客家語','其他'],c.languages),RELIGION:opts(['佛教','道教','基督教','天主教','其他'],c.religion),LIVING:opts(['獨居','與配偶同住','與子女同住','與親戚同住','與朋友同住','其他'],c.living),HOUSING:opts(['自有','租屋','祖厝（共業）','違建','借住','其他'],c.housing),DISABILITY:`${mark('',!!c.disabilityClass)}身心障礙手冊：${mark('',c.disabilityNew)}新制，第 ${c.disabilityClass||'　'} 類 ${c.disabilityLevel||'輕/中/重/極重度'}；`,CMS:`${mark('',!!s.level)}CMS等級：第 ${s.level||'　'} 級`,AGE_GROUP:`身分別：${mark('',Number(c.age)>=50)}長照個案(50歲以上)　${mark('',c.age!==''&&Number(c.age)<50)}身心障礙者(49歲以下)`,DISPATCH_WELFARE:`障礙類別/程度：第${c.disabilityClass||'　'}類／${c.disabilityLevel||'　'}　身分別：${opts(['一般戶','中低收入戶','低收入戶'],({general:'一般戶',middle:'中低收入戶',low:'低收入戶'})[s.welfare])}`,DISEASES:'主要疾病：'+(typeof s.majorDisease==='string'?s.majorDisease:medicalHistory(s)),DISTRICT:['西螺','斗六'].includes(s.district)?s.district:'　　',SERVICE_TEXT:checks.map(x=>`${x.code} ${x.name}：${x.detail||x.frequency||'依核定計畫'}；${x.units}組／${/^(GA|SC)/.test(x.code)?'年':'月'}。`).join('\n')};
 const optionGroups={EDU:['不識字','識字','小學','國中','高中職','大專','研究所以上'],MARRIAGE:['未婚','已婚','離婚','分居','同居','喪偶'],LANGUAGE:['國語','閩南語','客家語','其他'],RELIGION:['佛教','道教','基督教','天主教','其他'],LIVING:['獨居','與配偶同住','與子女同住','與親戚同住','與朋友同住','其他'],HOUSING:['自有','租屋','祖厝（共業）','違建','借住','其他']};const optionValues={EDU:c.education,MARRIAGE:c.marriage,LANGUAGE:c.languages,RELIGION:c.religion,LIVING:c.living,HOUSING:c.housing};for(const [k,arr]of Object.entries(optionGroups))arr.forEach((x,i)=>t[k+'_CHECK'+i]=mark('',Array.isArray(optionValues[k])?optionValues[k].includes(x):optionValues[k]===x));
 for(const [k,v]of Object.entries(s.summaries))t[k.toUpperCase()==='HOME'?'HOME_NOTE':k.toUpperCase()]=v;
 for(let i=0;i<3;i++)for(const [a,b]of [['REL','relation'],['NAME','name'],['PHONE','phone'],['ADDRESS','address'],['NOTE','note']])t[`CONTACT${i+1}_${a}`]=s.contacts[i]?.[b]||'';
 t.BASIC_BIRTH_DATE=t.BIRTH_DATE||'　年　月　日';
 t.RESOURCES='';t.HOME_NOTE='';t.CAUTIONS='';t.FAMILY='';t.PLAN='';
 return t;
}
function contractState(s){const out=root.ContractCore.initialState();out.type=s.contractType;out.client={name:s.client.name,id:s.client.id,phone:s.client.phone,regAddress:s.client.regAddress,mailAddress:s.client.address,mailSame:false};out.level=s.level;out.welfare=s.welfare;out.signDate=s.signDate;out.reviewDate=s.reviewDate;out.startDate=s.startDate;out.payment=s.payment;out.portraitConsent=['agree','disagree',''].includes(s.portraitConsent)?s.portraitConsent:'agree';out.privacyConsent=s.privacyConsent!==false;
 const p=s.signerChoice==='client'?s.client:s.signerChoice.startsWith('contact')?s.contacts[Number(s.signerChoice.slice(-1))-1]:s.signer;
 out.sameSigner=s.signerChoice==='client';out.signer={name:p?.name||'',id:p?.id||'',phone:p?.phone||'',regAddress:p?.address||'',mailAddress:p?.address||'',mailSame:false};out.signerRelationText=p?.relation||'';out.signerRelationType='family';
 for(let i=0;i<2;i++){const p=s.contacts[i];out['contact'+(i+1)+'Source']=p?.name||p?.phone?'custom':'none';out['contact'+(i+1)]={name:p?.name||'',id:p?.id||'',phone:p?.phone||'',regAddress:p?.address||'',mailAddress:p?.address||'',mailSame:true,relation:p?.relation||''};}
 out.services={};for(const r of s.services.filter(x=>x.selected)){const known=root.ContractCore.CATALOG.find(x=>x.code===r.code);if(known&&known.type!==s.contractType)throw new Error(`${r.code} 與所選契約種類不符，請核對居家或喘息服務。`);if(!known)throw new Error(`${r.code} 未列在原契約附表，請先取消該項或更新正式範本。`);if(Number(r.price)!==known.price)throw new Error(`${r.code} 照會單價 ${r.price} 與原契約單價 ${known.price} 不同，請核對正式費率與範本。`);out.services[r.code]={selected:true,units:r.units,annualUnits:r.units,monthlyUnits:'',frequency:r.frequency,mode:s.welfare==='selfpay'?'selfpay':'subsidy',scope:r.scope||''};}
 return out;
}
function validate(s){const e=[];if(!s.client.name)e.push('請填個案姓名。');if(!s.signerChoice)e.push('請指定契約簽約者；照會代理人不會自動視為簽約者。');const cs=contractState(s);if(s.signerChoice&&!cs.sameSigner&&!cs.signer.name)e.push('所選簽約者沒有姓名，請補填或另選對象。');e.push(...root.ContractCore.calculate(cs).errors);return e;}
function deidentified(s){let raw=JSON.stringify({plan:s._source.plan,goal:s._source.goal,execution:s._source.execution,conflicts:s.conflicts.map(x=>x.detail),services:s.services.map(x=>({code:x.code,name:x.name,units:x.units,frequency:x.frequency}))});
 const secrets=[s.client.name,s.client.id,s.client.regAddress,s.client.address,s.caseManager,...s.contacts.flatMap(x=>[x.name,x.id,x.address])].filter(x=>x&&x.length>1).sort((a,b)=>b.length-a.length);for(const x of secrets)raw=raw.split(x).join('[已隱去]');return raw.replace(/[A-Z][12A-D89]\d{8}/gi,'[證號已隱去]').replace(/09\d{8}|0\d[-\s]?\d{6,8}/g,'[電話已隱去]');}
function normalize(o){if(!o||o.schema!==2)throw new Error('不是此網站的填寫資料檔。');const s=empty();const str=(v,n=1000)=>typeof v==='string'?v.slice(0,n):'';for(const k of Object.keys(s.client)){s.client[k]=k==='languages'?Array.isArray(o.client?.languages)?o.client.languages.filter(x=>typeof x==='string').slice(0,8):[]:k==='disabilityNew'?o.client?.[k]===true:str(o.client?.[k]);}for(let i=0;i<3;i++)for(const k of Object.keys(s.contacts[i]))s.contacts[i][k]=str(o.contacts?.[i]?.[k]);for(const k of ['fileName','welfare','level','sourceWelfare','caseNo','openDate','signDate','reviewDate','startDate','dispatchDate','supervisor','worker','caseManager','caseManagerPhone','referralDate','signerChoice','contractType','payment','summaryMode'])s[k]=str(o[k]);for(const k of Object.keys(s.signer))s.signer[k]=str(o.signer?.[k]);for(const k of Object.keys(LIMITS))s.summaries[k]=LIMITS[k]===null?(typeof o.summaries?.[k]==='string'?o.summaries[k]:''):str(o.summaries?.[k],1000);s.services=Array.isArray(o.services)?o.services.slice(0,45).map(x=>({code:str(x.code,20),name:str(x.name,100),price:Number(x.price),units:str(String(x.units??''),6),frequency:str(x.frequency,30),detail:str(x.detail,300),scope:str(x.scope,100),selected:x.selected===true})):[];for(const k of ['plan','goal','execution','other'])s._source[k]=str(o._source?.[k],15000);s.district=['西螺','斗六'].includes(o.district)?o.district:'';s.majorDisease=typeof o.majorDisease==='string'?o.majorDisease:medicalHistory(s);s.portraitConsent=['agree','disagree',''].includes(o.portraitConsent)?o.portraitConsent:'agree';s.privacyConsent=o.privacyConsent!==false;s.summaries.family='';s.summaries.plan='';s.conflicts=Array.isArray(o.conflicts)?o.conflicts.slice(0,15).map(x=>({key:str(x.key,30),title:str(x.title,100),detail:str(x.detail,400)})):[];s.summaryEdits=Object.fromEntries(Object.keys(LABELS).filter(k=>o.summaryEdits?.[k]===true).map(k=>[k,true]));if(!['extractive','gpt-prepared'].includes(s.summaryMode))s.summaryMode='imported';if(!['home','respite'].includes(s.contractType))s.contractType='home';invalidate(s);return s;}
function importSummary(s,o){if(!o||typeof o!=='object')throw new Error('摘要格式不正確。');const out={};for(const [k,n]of Object.entries(LIMITS)){if(['family','plan'].includes(k)){out[k]='';continue;}if(typeof o[k]!=='string')throw new Error('摘要缺少 '+LABELS[k]);if(n!==null&&o[k].length>n)throw new Error(LABELS[k]+'太長，請重新精簡。');out[k]=o[k];}s.summaries=out;s.summaryMode='ai';s.summaryEdits={};invalidate(s);}
root.IntakeCore={empty,parse,normalize,clean,short,roc,dateToISO,draftSummaries,LIMITS,LABELS,tokens,contractState,validate,invalidate,approved,medicalHistory,deidentified,importSummary};
})(typeof window==='undefined'?globalThis:window);
