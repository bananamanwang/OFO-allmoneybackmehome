'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const pages=[['admin-tools/','home'],['excel-checker/','salary'],['excel-checker/hourly/','salary'],['index.html','salary'],['admin-tools/newcase/','newcase'],['admin-tools/newcase/intake.html','newcase'],['admin-tools/receipts/','billing'],['admin-tools/monthly-report/','monthly']];
 const errors=[];let desktopNavTop=null;const base='http://127.0.0.1:8123/';
 for(const [url,key] of pages){const page=await browser.newPage({viewport:{width:1280,height:900}});page.on('pageerror',e=>errors.push(url+': '+e.message));await page.goto(base+url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.OFOShared&&document.querySelector('body>.ofo-shared-nav'));const nav=page.locator('body>.ofo-shared-nav');assert.deepEqual(await nav.locator('a').evaluateAll(links=>links.map(a=>a.dataset.ofoPage)),['home','salary','newcase','billing','monthly','statistics'],url);assert.equal(await nav.locator('[aria-current="page"]').getAttribute('data-ofo-page'),key,url);assert.equal(await nav.evaluate(el=>getComputedStyle(el).position),'sticky',url);await page.waitForFunction(()=>document.querySelector('body>.ofo-shared-brand img').naturalWidth>0);const order=await page.evaluate(()=>{const b=document.querySelector('body>.ofo-shared-brand'),n=document.querySelector('body>.ofo-shared-nav'),h=document.querySelector('body>header.ofo-shared-hero');return {brand:b.getBoundingClientRect().bottom,nav:n.getBoundingClientRect().top,navBottom:n.getBoundingClientRect().bottom,hero:h?.getBoundingClientRect().top,ordered:!!h&&!!(b.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(n.compareDocumentPosition(h)&Node.DOCUMENT_POSITION_FOLLOWING)}});assert(order.ordered,url+' chrome order');assert(order.nav>=order.brand-1&&order.hero>=order.navBottom-1,url+' chrome visual order');if(desktopNavTop===null)desktopNavTop=order.nav;assert(Math.abs(order.nav-desktopNavTop)<=3,url+' desktop navigation position '+order.nav+' vs '+desktopNavTop);await page.setViewportSize({width:390,height:844});assert(await nav.isVisible(),url+' mobile nav');assert(await page.locator('body>.ofo-shared-brand img').isVisible(),url+' mobile logo');if(url==='admin-tools/'){await nav.locator('[data-ofo-page="billing"]').click();await page.waitForFunction(()=>document.querySelector('[data-ofo-page="billing"]').getAttribute('aria-current')==='page');assert.equal(await page.locator('#workflowSteps button').count(),5);assert.match(await page.locator('#wfGo3').innerText(),/收據製作/);assert.match(await page.locator('#wfGo5').innerText(),/銀行代收/);}
 await page.close();console.log('Browser layout PASS:',url);}
 // Confirm that cancellation preserves work and confirmed navigation clears only temporary keys.
 const life=await browser.newPage();await life.goto(base+'admin-tools/monthly-report/?v=20261217-301');await life.waitForFunction(()=>window.OFOShared);
 await life.locator('#month').click();await life.evaluate(()=>{window.OFOShared.markDirty();sessionStorage.setItem('ofo:temp:exit-test','temporary');localStorage.setItem('ofo:exit-test-persistent','keep');});
 assert.equal(await life.locator('.ofo-shared-version').count(),0,'no repeated update banner');
 let dismissed=false;life.once('dialog',async d=>{assert.equal(d.type(),'beforeunload');dismissed=true;await d.dismiss()});
 await life.reload({timeout:5000}).catch(()=>{});assert(dismissed,'exit dialog displayed');assert(await life.evaluate(()=>OFOShared.isDirty()&&sessionStorage.getItem('ofo:temp:exit-test')==='temporary'),'cancel preserves work');
 let accepted=false;life.once('dialog',async d=>{assert.equal(d.type(),'beforeunload');accepted=true;await d.accept()});await life.goto(base+'admin-tools/?v=20261217-301');await life.waitForFunction(()=>window.OFOShared);
 assert(accepted,'exit confirmed');assert(await life.evaluate(()=>sessionStorage.getItem('ofo:temp:exit-test')===null&&localStorage.getItem('ofo:exit-test-persistent')==='keep'&&!OFOShared.isDirty()),'confirmed departure clears temp only');
 await life.evaluate(()=>localStorage.removeItem('ofo:exit-test-persistent'));await life.close();console.log('PASS: exit confirmation, cancel preserves work, confirm clears temp, persistent settings preserved, no update banner.');

 // Decimal typing: real keyboard entry, not just programmatic filling.
 for(const [url,ids,reader] of [['index.html',['requiredHours','groupSupHours','daycareHours'],'getVal'],['excel-checker/',['requiredHours','supervisionHours','daycareHours'],'numberValue']]){
  const salary=await browser.newPage();await salary.goto(base+url,{waitUntil:'domcontentloaded'});await salary.waitForFunction(()=>window.OFOShared);
  const days=salary.locator('#typhoonDays');await days.waitFor();
  const baseHours=Number(await salary.locator('#requiredHours').inputValue());await days.selectOption('1');
  assert.equal(Number(await salary.locator('#requiredHours').inputValue()),baseHours-8);
  await days.selectOption('0');assert.equal(Number(await salary.locator('#requiredHours').inputValue()),baseHours);
  for(const id of ids){const field=salary.locator('#'+id);for(const value of ['11.5','0.5','2.25']){await field.fill('');await field.pressSequentially(value);assert.equal(await field.inputValue(),value,url+' '+id+' typed decimal');await field.press('Tab');assert.equal(await salary.evaluate(({id,reader})=>window[reader](id),{id,reader}),Number(value),url+' '+id+' calculated decimal');}}
  await salary.close();console.log('PASS: decimal keyboard entry and numeric calculation '+url);
 }
 const batchPage=await browser.newPage();
 await batchPage.goto(base+'admin-tools/monthly-report/');
 const panel=batchPage.locator('#batch-review');
 await panel.locator('summary').first().click();
 await batchPage.evaluate(async()=>{
  const C=MonthlyCore,books=[],plans=[];
  for(const [i,name] of ['測試甲','測試乙'].entries()){
   const client='模擬'+name;
   const report=C.report({name,clients:[C.client({name:client,caseNo:'T'+i,cms:'4',welfare:'一般戶',services:[C.service({code:'BA01',description:'基本身體清潔',frequency:'每週一',quota:'4'})]})]});
   const bytes=await MonthlyExport.xlsx(report,'2026-12');
   books.unshift(new File([bytes],name+'.xlsx'));
   const z=await JSZip.loadAsync(bytes);
   const values=['班表年月：202612','員工姓名：'+name+' 員工編號：T'+i,'12/01(星期二)',client+'(30) 09:00~09:30\nBA01[1]'];
   z.file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+C.NS+'"><sheetData>'+values.map((s,n)=>'<row r="'+(n+1)+'"><c r="A'+(n+1)+'" t="inlineStr"><is><t>'+s+'</t></is></c></row>').join('')+'</sheetData></worksheet>');
   plans.push(new File([await z.generateAsync({type:'uint8array'})],name+(i?'.xlsm':'.xlsx')));
  }
  for(const [index,input] of [...document.querySelectorAll('#batch-review input[type=file]')].entries()){
   const dt=new DataTransfer();for(const file of index?books:plans)dt.items.add(file);
   input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));
  }
 });
 await panel.getByText('開始批次核對').click();
 await batchPage.waitForFunction(()=>document.querySelector('#batch-review section button')||!document.querySelector('#batch-review > div[role=status]').textContent.startsWith('讀取 '));
 const toggles=panel.locator('section input[type=checkbox]');
 assert.equal(await toggles.count(),2,await panel.innerText());
 const save=panel.locator('section button');assert(await save.isDisabled());
 for(let i=0;i<2;i++){await panel.locator('section details summary').nth(i).click();await toggles.nth(i).check({timeout:3000})}
 const zipEvent=batchPage.waitForEvent('download',{timeout:10000});await save.click();
 const downloaded=await zipEvent;
 const Zip=require('../excel-checker/assets/jszip.min.js');
 const archive=await Zip.loadAsync(require('node:fs').readFileSync(await downloaded.path()));
 const names=Object.keys(archive.files);assert.equal(names.length,2);
 for(const name of ['測試甲','測試乙']){
  const member=archive.file(names.find(n=>n.includes(name)));
  const book=await Zip.loadAsync(await member.async('nodebuffer'));
  assert((await book.file('xl/worksheets/sheet1.xml').async('string')).includes('模擬'+name));
 }
 await batchPage.close();console.log('PASS: monthly batch pairing, review gate and ZIP workbook contents');
 const receipts=await browser.newPage();
 await receipts.goto(base+'admin-tools/receipts/');
 const check=await receipts.evaluate(()=>{
   state={errors:[],cases:[{no:1,name:'甲',copay:100,self:200,total:300,items:[{sub:1,extra:1}]},{no:2,name:'乙',copay:0,self:1200,total:1200,items:[{sub:0,extra:2}]},{no:3,name:'丙',total:0,copay:0,self:0,items:[]}]};
   render();const all=document.querySelector('#selfTotal').textContent;
   document.querySelector('#exclude').value='1';toggle();
   return [all,document.querySelector('#receiptAudit').textContent,[250,251,1000,1001].map(total=>tier({total}))];
 });
 assert.match(check[0],/1,400/);assert.match(check[1],/預計列印 2 張.*排除 1 張.*1,200/);assert.deepEqual(check[2],[0,1,1,2]);
 await receipts.close();
 const meeting=await browser.newPage();await meeting.goto(base+'admin-tools/case-statistics/');
 const resultText=await meeting.evaluate(()=>{
  const id='Z'+'0'.repeat(9);
  const c=roster([{B:'2026-12-01 ~ 2026-12-02'},{C:'1',D:'測試',H:id,IH:'林內',I:'2026/12/01'}]);
  const s=services([[{C:'2026',E:'12'},{H:'1',I:'2',J:'3'},{C:'1',B:'測試',D:'BA01',G:'1',H:'1'},{B:id},{E:'居服員',H:'測試員',J:'未來服務員'}]]);
  document.querySelectorAll('[data-claim]').forEach(input=>input.checked=input.dataset.claim==='BA');
  show(c,s);showClaims({c,s,'claim-BA':{caseId:'demo',month:202612,items:[{G:'BA01',R:1250,B:id}]},'claimA-BA':{caseId:'demo',items:[]}});
  return document.querySelector('#claim-results').textContent;
 });
 assert.match(resultText,/1250\.00/);assert.match(resultText,/測試員/);assert(!resultText.includes('未來服務員'));
 const file=meeting.waitForEvent('download',{timeout:10000});await meeting.getByText('下載會議統計 Excel').click();assert.equal((await file).suggestedFilename(),'居服會議統計_20261202.xlsx');await meeting.close();
 console.log('PASS: receipt sum, print exclusion, stamp thresholds, town average, worker cutoff and Excel download');
 // Newcase: test the actual DOCX templates and both PDF contract variants with synthetic data.
 const intake=await browser.newPage();await intake.goto(base+'admin-tools/newcase/');await intake.waitForFunction(()=>window.IntakeDocuments&&window.OFOShared);
 await intake.locator('[data-action="demo"]').click();await intake.locator('[data-path="district"]').waitFor();
 await intake.locator('[data-path="district"]').selectOption('西螺');await intake.locator('[data-path="signerChoice"]').selectOption('client');await intake.locator('[data-action="next"]').click();
 await intake.locator('[data-path="majorDisease"]').waitFor();assert.equal(await intake.locator('[data-path="summaries.family"],[data-path="summaries.plan"]').count(),0);
 assert.equal(await intake.locator('[data-path="portraitConsent"]').inputValue(),'agree');assert(await intake.locator('[data-path="privacyConsent"]').isChecked());
 await intake.locator('[data-path="majorDisease"]').fill('測試病史：高血壓、糖尿病');
 const result=await intake.evaluate(async()=>{
  const s=IntakeCore.empty();s.client.name='測試個案';s.signerChoice='client';s.majorDisease='高血壓、糖尿病';s.summaries.family='不應輸出';s.summaries.plan='不應輸出';
  const xml=async(k)=>{const out=await IntakeDocuments.word(k,s);return (await JSZip.loadAsync(out.bytes)).file('word/document.xml').async('string')};
  const districts=[];for(const d of ['西螺','斗六','']){s.district=d;const body=await xml('basic');districts.push(body.includes('雲林縣'+(d||'　　')+'區個案基本資料表')&&!body.includes('不應輸出'))}
  const dispatch=(await xml('dispatch')).includes('主要疾病：高血壓、糖尿病');
  const fontZip=await JSZip.loadAsync(await (await fetch('assets/fill-font-final.zip')).arrayBuffer());const font=await fontZip.file('fill-font-final.ttf').async('uint8array');
  const pdfs=[];for(const type of ['home','respite']){s.contractType=type;const pdf=new Uint8Array(await (await fetch('assets/'+type+'.pdf')).arrayBuffer());const contract=IntakeCore.contractState(s);const out=await ContractCore.generate(contract,{pdf,font});const count=(await PDFLib.PDFDocument.load(out.bytes)).getPageCount();pdfs.push({type,count,agree:out.drawn.some(x=>x.key==='portrait.agree'&&x.page===(type==='home'?6:8)),privacy:out.drawn.some(x=>x.key==='privacyConsent'&&x.page===(type==='home'?7:9)),disagree:out.drawn.some(x=>x.key==='portrait.disagree')});}
  return {districts,dispatch,pdfs};
 });assert.deepEqual(result.districts,[true,true,true]);assert(result.dispatch);assert.deepEqual(result.pdfs,[{type:'home',count:14,agree:true,privacy:true,disagree:false},{type:'respite',count:10,agree:true,privacy:true,disagree:false}]);await intake.close();console.log('PASS: newcase UI fields, Word district and disease, family/plan blank, home 14/respite 10-page PDF consent checkmarks.');
 assert.deepEqual(errors,[]);console.log('PASS: desktop/mobile navigation, consistent header order and position, local official logo, workflow order and no uncaught page exceptions.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
