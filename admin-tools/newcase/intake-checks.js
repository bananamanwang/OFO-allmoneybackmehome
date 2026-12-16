(function(root){'use strict';
const fields=['health','mental','economic','social'];
const patterns={health:/疾病|病史|患有|高血壓|糖尿病|治療|服藥|回診|行走|移位|跌倒|沐浴|洗澡|飲食|吞嚥|失禁|穿衣/,mental:/意識|認知|情緒|精神|理解|表達|記憶|視力|聽力|視覺|聽覺/,economic:/經濟|收入|支出|補助|年金|津貼|金錢|費用|自付/,social:/姪女|姪子|家屬|親友|鄰居|互動|探視|支持|照顧者/,family:/獨居|同住|配偶|夫妻|子女|案子|案女|案妻|案夫|離婚|婚姻|兄弟|姊妹|姐妹|姪女|姪子/,plan:/BA\d|GA\d|SC\d|服務|核定|計畫|每週|每月/};
function evidence(s,key){
 const re=patterns[key]||/./;const entries=[];
 for(const [label,text]of [['A 個管計畫目標',s._source?.goal],['照專計畫簡述',s._source?.plan],['計畫執行規劃',s._source?.execution],['其他備註',s._source?.other]]){
  if(!text)continue;const matches=text.split(/(?<=[。；])|\n/).map(x=>x.trim()).filter(x=>x&&re.test(x));
  if(matches.length)entries.push({label,text:matches.join('\n'),matched:true});
 }
 const sections=key==='mental'?['ca110FormC-body']:key==='health'?['ca110FormE-body','ca110FormF-body','ca110FormG-body','ca110FormH-body']:[];
 for(const id of sections){const rows=s._source?.assessment?.[id]||[];if(rows.length)entries.push({label:'照會評估欄位',text:rows.map(x=>x.label+'：'+x.value).join('\n'),matched:true});}
 if(!entries.length)for(const [label,text]of [['A 個管計畫目標',s._source?.goal],['照專計畫簡述',s._source?.plan]])if(text)entries.push({label:label+'（完整原文，尚無直接對應段落）',text,matched:false});
 return entries;
}
function origin(s,key){if(s.summaryEdits?.[key])return '人工修改';if(s.summaryMode==='gpt-prepared')return '匯入 GPT 摘要';if(s.summaryMode==='imported'||s.summaryMode==='ai')return '匯入摘要';return '原文規則摘錄';}
function issues(s){
 const out=[],add=(severity,path,label,message,step=2)=>out.push({severity,path,label,message,step});
 if(!s.client.name.trim())add('required','client.name','個案姓名','產生文件前必須填寫。');
 if(!s.signerChoice)add('required','signerChoice','契約簽約者','請指定本人、聯絡人或另外填寫，不以代理人自動代替。');
 const person=s.signerChoice==='client'?s.client:s.signerChoice?.startsWith('contact')?s.contacts[+s.signerChoice.slice(-1)-1]:s.signer;
 if(s.signerChoice&&!person?.name?.trim())add('required',s.signerChoice==='custom'?'signer.name':s.signerChoice==='client'?'client.name':'contacts.'+(+s.signerChoice.slice(-1)-1)+'.name','簽約者姓名','已指定的簽約者沒有姓名。');
 for(const [path,label]of [['caseNo','案號'],['supervisor','主責居督'],['worker','居服員'],['openDate','開案日期'],['dispatchDate','派案日期'],['signDate','合約簽約日'],['reviewDate','攜回審閱日'],['startDate','服務開始日']]){
  if(!s[path])add('optional',path,label,'目前留白，文件保留空白；不以照會日期代填。');
  else if(path.endsWith('Date')&&!root.IntakeCore.dateToISO(s[path]))add('required',path,label,'日期格式不正確，請重新選擇。');
 }
 for(const [path,label,value]of [['client.id','個案身分證字號',s.client.id],['client.address','居住／通訊地址',s.client.address],['contacts.0.name','主要聯絡人',s.contacts[0]?.name],['contacts.0.phone','主要聯絡人電話',s.contacts[0]?.phone]])if(!value)add('confirm',path,label,'照會或填寫資料未提供，請核對；確認未提供時可保留空白。');
 if(s.client.id&&!/^[A-Z][1289]\d{8}$/i.test(s.client.id.trim()))add('confirm','client.id','證件格式','請核對證件號碼，特殊證件請人工確認。');
 if(!s.majorDisease?.trim())add('optional','majorDisease','主要疾病','請核對原始病史，勿將家族史當作個案疾病。');
 if(s.client.birth&&s.openDate&&s.client.birth>s.openDate)add('confirm','client.birth','出生日期','出生日期晚於開案日，請核對。');
 if(s.startDate&&s.signDate&&s.startDate<s.signDate)add('confirm','startDate','服務開始日','早於合約簽約日，請確認是否正確。');
 if(s.reviewDate&&s.signDate&&s.reviewDate>s.signDate)add('confirm','reviewDate','攜回審閱日','晚於合約簽約日，請確認是否正確。');
 if(!s.services.some(x=>x.selected))add('confirm','contractType','核定服務','未選取核定服務，服務與費用相關欄位將留白。',3);
 try{for(const message of root.IntakeCore.validate(s)){if(out.some(x=>x.severity==='required'&&(x.message===message||message.includes(x.label))))continue;let path=/CMS|級數/.test(message)?'level':/福利|身分/.test(message)?'welfare':/契約種類/.test(message)?'contractType':'signerChoice';add('required',path,'需要修正',message,path==='contractType'?3:2);}}catch(e){add('required','contractType','服務與費用',e.message||'請核對契約種類及核定服務。',3);}
 return out.sort((a,b)=>['required','confirm','optional'].indexOf(a.severity)-['required','confirm','optional'].indexOf(b.severity));
}
root.IntakeChecks={fields,patterns,evidence,origin,issues};
})(typeof window==='undefined'?globalThis:window);
