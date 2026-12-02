(function(root){
'use strict';
const CATALOG=[
['BA01','基本身體清潔',260,0,13,41],['BA02','基本日常照顧（30分鐘）',195,0,9,31],['BA03','測量生命徵象',35,0,1,5],['BA04','協助進食或管灌餵食',130,0,6,20],['BA05','餐食照顧',310,0,15,49],['BA07','協助沐浴及洗頭',325,0,16,52],['BA08','足部照護',500,0,25,80],['BA10','翻身拍背',155,0,7,24],['BA11','肢體關節活動',195,0,9,31],['BA12','協助上下樓梯',130,0,6,20],['BA13','陪同外出（30分鐘／組）',195,0,9,31],['BA14','陪同就醫（1.5小時）',685,0,34,109],['BA15-1','家務協助－自用',195,0,9,31],['BA15-2','家務協助－共用',195,97,101,112],['BA16-1','代購、代領、代送－自用',130,0,6,20],['BA16-2','代購、代領、代送－共用',130,65,68,75],['BA17a','人工氣道管內分泌物抽吸',75,0,3,12],['BA17b','口腔內分泌物抽吸',65,0,3,10],['BA17c','尿管及鼻胃管清潔與固定',50,0,2,8],['BA17d1','血糖機驗血糖',50,0,2,8],['BA17d2','甘油球通便',50,0,2,8],['BA17e','依指示置入藥盒',50,0,2,8],['BA18','安全看視（30分鐘）',200,0,10,32],['BA20','陪伴服務（30分鐘）',175,0,8,28],['BA22','巡視服務（3次／組）',130,0,6,20],['BA23','協助洗頭',200,0,10,32],['BA24','協助排泄',220,0,11,35]
].map(([code,name,price,low,middle,general])=>({code,name,price,low,middle,general,type:'home'})).concat([
{code:'GA09',name:'居家喘息服務',price:770,low:0,middle:38,general:123,type:'respite'},
{code:'SC09',name:'居家短照服務',price:770,low:0,middle:38,general:123,type:'respite'}]);
const LIMITS={2:10020,3:15460,4:18580,5:24100,6:28070,7:32090,8:36180};
const WELFARE={general:'一般戶',middle:'中低收入戶',low:'低收入戶',selfpay:'完全自費'};
const emptyPerson=()=>({name:'',id:'',regAddress:'',mailAddress:'',phone:'',mailSame:false,relation:''});
function initialState(){return {schema:1,type:'',client:emptyPerson(),sameSigner:null,signer:emptyPerson(),signerRelationType:'family',signerRelationText:'',serviceAddress:'',serviceAddressSame:true,contact1:emptyPerson(),contact2:emptyPerson(),contact1Source:'none',contact2Source:'none',reviewDate:'',signDate:'',startDate:'',attachmentDate:'',attachmentSame:true,level:'',welfare:'',payment:'',services:{},portraitSource:'signer',portraitConsent:'',privacyConsent:false,emergencyConsent:false};}
function normalize(s){
 const out=initialState();
 if(!s || s.schema!==1)throw new Error('這不是可使用的契約資料檔。');
 const str=(v,max=500)=>typeof v==='string'?v.slice(0,max):'';
 for(const k of ['type','signerRelationType','signerRelationText','serviceAddress','contact1Source','contact2Source','reviewDate','signDate','startDate','attachmentDate','level','welfare','payment','portraitSource','portraitConsent'])out[k]=str(s[k]);
 for(const k of ['serviceAddressSame','attachmentSame','privacyConsent','emergencyConsent'])out[k]=s[k]===true;
 out.sameSigner=s.sameSigner===true?true:s.sameSigner===false?false:null;
 for(const who of ['client','signer','contact1','contact2']){for(const k of Object.keys(emptyPerson()))out[who][k]=k==='mailSame'?s[who]?.[k]===true:str(s[who]?.[k]);}
 for(const item of CATALOG){const r=s.services?.[item.code];if(r&&typeof r==='object')out.services[item.code]={selected:r.selected===true,units:str(r.units,10),annualUnits:str(r.annualUnits,10),monthlyUnits:str(r.monthlyUnits,10),frequency:str(r.frequency,40),scope:str(r.scope,200),mode:r.mode==='selfpay'?'selfpay':'subsidy'};}
 if(!['','home','respite'].includes(out.type))throw new Error('資料檔的服務類型不正確。');
 if(!['',...Object.keys(WELFARE)].includes(out.welfare))throw new Error('資料檔的福利身分不正確。');
 if(!['',...Object.keys(LIMITS)].includes(out.level))throw new Error('資料檔的CMS級數不正確。');
 return out;
}
function person(p){return {...p,mailAddress:p.mailSame?p.regAddress:p.mailAddress};}
function people(s){const client=person(s.client),signer=s.sameSigner===true?client:person(s.signer);const c=k=>s[k+'Source']==='signer'?{...signer,relation:s.sameSigner?'本人':s.signerRelationText}:s[k+'Source']==='client'?{...client,relation:'本人'}:s[k+'Source']==='custom'?person(s[k]):emptyPerson();return {client,signer,contact1:c('contact1'),contact2:c('contact2')};}
function quantity(v){return typeof v==='number'?v:(v!==''&&v!==undefined?Number(v):null);}
function selected(s){return CATALOG.filter(i=>i.type===s.type&&s.services[i.code]?.selected);}
function calculate(s){
 let gross=0,copay=0,subsidyCopay=0,selfpayCopay=0,annualGross=0,annualCopay=0;const rows=[];const errors=[];
 for(const i of selected(s)){
  const r=s.services[i.code];const mode=s.welfare==='selfpay'?'selfpay':r.mode||'subsidy';
  const unitCopay=mode==='selfpay'?i.price:(Object.hasOwn(i,s.welfare)?i[s.welfare]:null);
  const q=quantity(s.type==='respite'?r.monthlyUnits:r.units);const aq=s.type==='respite'?quantity(r.annualUnits):null;
  for(const [v,label] of [[q,'本月組數'],[aq,'年組數']])if(v!==null&&(!Number.isInteger(v)||v<0||v>99999))errors.push(`${i.code} 的${label}須為0至99999的整數。`);
  if(unitCopay===null)errors.push('請先選擇福利身分，再計算服務費用。');
  if(q===null&&s.type==='home')errors.push(`${i.code} 請填本月計費組數；不計費請填0。`);
  if(s.type==='respite'&&aq===null)errors.push(`${i.code} 請填年組數，以帶入原契約的「次／年」欄位。`);
  if(s.type==='home'&&mode==='selfpay'&&['BA15-2','BA16-2'].includes(i.code))errors.push(`${i.code} 在原檔自費表沒有對應列，無法在保留原格式下套填；請取消該項或改用補助方案。`);
  const lineGross=q===null?null:q*i.price,lineCopay=q===null||unitCopay===null?null:q*unitCopay;
  gross+=lineGross||0;copay+=lineCopay||0;if(mode==='selfpay')selfpayCopay+=lineCopay||0;else subsidyCopay+=lineCopay||0;
  annualGross+=(aq||0)*i.price;annualCopay+=(aq||0)*(unitCopay||0);
  rows.push({...i,...r,mode,q,aq,unitCopay,gross:lineGross,copay:lineCopay,annualCopay:aq===null||unitCopay===null?null:aq*unitCopay});
 }
 return {gross,copay,subsidyCopay,selfpayCopay,annualGross,annualCopay,rows,errors:[...new Set(errors)]};
}
function dateParts(v){if(!v)return {year:'',month:'',day:''};const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);if(!m)throw new Error('日期格式不正確。');const d=new Date(v+'T12:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v||+m[1]<1912)throw new Error('請選擇民國元年以後的有效日期。');return {year:String(+m[1]-1911),month:String(+m[2]),day:String(+m[3])};}
function buildValues(s){
 const p=people(s),c=calculate(s),hasSub=c.rows.some(r=>r.mode==='subsidy'),hasSelf=c.rows.some(r=>r.mode==='selfpay');
 const signerRel=s.sameSigner===true?{self:true,family:false,other:false,relation:'',otherText:''}:{self:false,family:s.signerRelationType==='family',other:s.signerRelationType==='other',relation:s.signerRelationType==='family'?s.signerRelationText:'',otherText:s.signerRelationType==='other'?s.signerRelationText:''};
 const portraitPerson=s.portraitSource==='client'?p.client:p.signer;
 const portraitRel=s.portraitSource==='client'?{self:true,family:false,other:false,relation:'',otherText:''}:signerRel;
 const values={...p,signer:{...p.signer,...signerRel},clientUnlessSame:s.sameSigner===true?emptyPerson():p.client,sameSigner:s.sameSigner===true,serviceAddressSuffix:(s.serviceAddressSame?p.client.mailAddress:s.serviceAddress).replace(/^雲林縣/,''),reviewDate:dateParts(s.reviewDate),signDate:dateParts(s.signDate),startDate:dateParts(s.startDate),attachmentDate:dateParts(s.attachmentSame?s.signDate:s.attachmentDate),plan:{subsidy:hasSub||(!c.rows.length&&!!s.welfare&&s.welfare!=='selfpay'),selfpay:hasSelf||(!c.rows.length&&s.welfare==='selfpay')},payment:Object.fromEntries(['store','office','transfer','none'].map(k=>[k,s.payment===k])),welfare:Object.fromEntries(Object.keys(WELFARE).map(k=>[k,s.welfare===k])),level:Object.fromEntries(Object.keys(LIMITS).map(k=>[k,s.level===k])),levelValue:s.level,portrait:{...portraitPerson,...portraitRel,agree:s.portraitConsent==='agree',disagree:s.portraitConsent==='disagree'},privacyConsent:s.privacyConsent,emergencyConsent:s.emergencyConsent,indefinite:true,has:{},services:{},selfServices:{},annualRows:[],monthlyTotal:c.rows.some(r=>r.mode==='subsidy')?String(c.subsidyCopay):'',subsidyCopay:hasSub?String(c.subsidyCopay):'',selfpayCopay:hasSelf?String(c.selfpayCopay):'',monthlySubsidyCopay:'',monthlySelfpayCopay:''};
 for(const r of c.rows){
  values.has[r.code]=true;
  if(s.type==='home'){
   const dest=r.mode==='selfpay'?values.selfServices:values.services;
   dest[r.code]={units:r.q===null?'':String(r.q),gross:r.gross===null?'':String(r.gross),unitCopay:r.unitCopay===null?'':String(r.unitCopay),copay:r.copay===null?'':String(r.copay),frequency:r.frequency,scope:r.scope};
  }else{
   values.annualRows.push({label:r.code+'\n'+(r.code==='GA09'?'居家喘息':'居家短照'),price:String(r.price),unitCopay:r.unitCopay===null?'':String(r.unitCopay),units:r.aq===null?'':String(r.aq),copay:r.annualCopay===null?'':String(r.annualCopay),frequency:r.frequency});
  }
 }
 if(s.type==='respite')for(const mode of ['subsidy','selfpay']){const rr=c.rows.filter(r=>r.mode===mode);if(rr.length&&rr.every(r=>r.q!==null))values[mode==='subsidy'?'monthlySubsidyCopay':'monthlySelfpayCopay']=String(rr.reduce((sum,r)=>sum+(r.copay||0),0));}
 return {values,calculation:c};
}
function get(o,path){return path.split('.').reduce((v,k)=>v?.[k],o);}
async function generate(s,assets){
 const {values,calculation}=buildValues(s);if(calculation.errors.length)throw new Error(calculation.errors.join('\n'));
 const doc=await root.PDFLib.PDFDocument.load(assets.pdf,{updateMetadata:false});doc.registerFontkit(root.fontkit);
 const font=await doc.embedFont(assets.font,{subset:true});const supported=new Set(font.getCharacterSet());const drawn=[];const errors=[];
 for(const field of root.FIELD_MAP[s.type].fields){
  // Attachment 3 is only used when someone signs on the client's behalf.
  if(s.sameSigner===true&&s.type==='home'&&field.page===8)continue;
  const raw=get(values,field.key);if(raw===undefined||raw===null||raw===''||raw===false)continue;
  const page=doc.getPage(field.page),H=page.getHeight();
  if(field.type==='check'){
   if(raw!==true)continue;const {x,top,width,height}=field;
   page.drawLine({start:{x:x+.8,y:H-top-height*.55},end:{x:x+width*.42,y:H-top-height*.9},thickness:1,color:root.PDFLib.rgb(0,0,0)});
   page.drawLine({start:{x:x+width*.42,y:H-top-height*.9},end:{x:x+width-.5,y:H-top+.2},thickness:1,color:root.PDFLib.rgb(0,0,0)});drawn.push({...field,text:'✓'});continue;
  }
  let text=String(raw).replace(/[\r\t]/g,' ');const unknown=[...text].filter(ch=>ch!=='\n'&&!supported.has(ch.codePointAt(0)));
  if(unknown.length){errors.push(`第${field.page+1}頁：字型無法顯示「${[...new Set(unknown)].join('')}」，請更正或留白後手寫。`);continue;}
  let lines=text.split('\n');let size=field.size;
  const min=field.size<=8?6.5:8;
  const maxWidth=Math.max(...lines.map(line=>font.widthOfTextAtSize(line,size)));
  if(maxWidth>field.width)size*=field.width/maxWidth;
  if(size<min-.01){errors.push(`第${field.page+1}頁的「${labelFor(field.key)}」太長，請縮短內容或留白後手寫。`);continue;}
  if(lines.length*size*1.2>field.height+2){errors.push(`第${field.page+1}頁的「${labelFor(field.key)}」超過空格高度。`);continue;}
  lines.forEach((line,i)=>{const w=font.widthOfTextAtSize(line,size);const x=field.x+(field.align==='center'?(field.width-w)/2:field.align==='right'?field.width-w:0);page.drawText(line,{x,y:H-field.top-size*.9-i*size*1.2,size,font,color:root.PDFLib.rgb(0,0,0)});});
  drawn.push({...field,text,size});
 }
 if(errors.length)throw new Error([...new Set(errors)].join('\n'));
 const bytes=await doc.save({useObjectStreams:true,addDefaultPage:false});return {bytes,drawn,calculation};
}
function labelFor(k){if(k.endsWith('.frequency'))return '服務頻率';if(k.endsWith('.scope'))return '服務範圍';if(k.includes('Address'))return '地址';if(k.endsWith('.name'))return '姓名';if(k.endsWith('.phone'))return '電話';if(k.endsWith('.id'))return '身分證字號';if(k.includes('Date'))return '日期';if(k.includes('relation')||k.includes('otherText'))return '關係';return '填寫資料';}
root.ContractCore={CATALOG,LIMITS,WELFARE,initialState,normalize,people,selected,calculate,dateParts,buildValues,generate,get};
})(typeof window==='undefined'?globalThis:window);
