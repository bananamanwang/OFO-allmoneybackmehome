(function(root){'use strict';
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const px=v=>parseFloat(v)||0;
let fontData;
function stage(){const el=document.createElement('div');el.className='document-layout-stage';el.setAttribute('aria-hidden','true');document.body.append(el);return el;}
function splitBlock(node,offset){
 const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);let text,total=0,point=null;
 while((text=walker.nextNode())){if(total+text.length>=offset){point=[text,offset-total];break;}total+=text.length;}
 if(!point)return [node.cloneNode(true),null];
 const before=document.createRange();before.selectNodeContents(node);before.setEnd(...point);
 const after=document.createRange();after.selectNodeContents(node);after.setStart(...point);
 const head=node.cloneNode(false),tail=node.cloneNode(false);head.append(before.cloneContents());tail.append(after.cloneContents());
 return [head,tail];
}
function safeOffset(text,n){return n>0&&n<text.length&&/[\uD800-\uDBFF]/.test(text[n-1])&&/[\uDC00-\uDFFF]/.test(text[n])?n-1:n;}
function fitPrefix(node,parent,fits){
 const text=node.textContent||'';let low=0,high=text.length,best=0;
 while(low<=high){const mid=Math.floor((low+high)/2),[head]=splitBlock(node,safeOffset(text,mid));parent.append(head);const okay=fits();head.remove();if(okay){best=mid;low=mid+1;}else high=mid-1;}
 best=safeOffset(text,best);return best>0?splitBlock(node,best):[null,node];
}
async function paginate(wrapper,onProgress){
 const originals=[...wrapper.querySelectorAll(':scope > section.docx')],pages=[];
 for(let sectionIndex=0;sectionIndex<originals.length;sectionIndex++){
  const original=originals[sectionIndex],originalArticle=original.querySelector(':scope > article');if(!originalArticle){pages.push(original);continue;}
  const cs=getComputedStyle(original),width=original.offsetWidth,height=px(cs.minHeight)||original.offsetHeight,paddingBottom=px(cs.paddingBottom);
  const content=[...originalArticle.children].map(x=>x.cloneNode(true));
  let page,article;const create=()=>{page=original.cloneNode(true);page.style.width=width+'px';page.style.height=height+'px';page.style.minHeight='0';page.style.maxHeight='none';page.style.flex='none';page.style.display='block';page.dataset.width=width;page.dataset.height=height;article=page.querySelector(':scope > article');article.replaceChildren();article.style.height='auto';article.style.minHeight='0';article.style.maxHeight='none';article.style.overflow='visible';wrapper.insertBefore(page,original);pages.push(page);return page;};
  create();const fits=()=>article.getBoundingClientRect().bottom<=page.getBoundingClientRect().top+height-paddingBottom+.5;
  const hasContent=()=>!!article.children.length;
  const placeBlock=async node=>{
   article.append(node);if(fits())return;node.remove();
   if(hasContent()){create();article.append(node);if(fits())return;node.remove();}
   let rest=node,guard=0;
   while(rest){if(++guard>10000)throw new Error('文件分頁失敗，請下載 Word 核對。');
    const [head,tail]=fitPrefix(rest,article,fits);
    if(!head){if(!rest.textContent?.length){article.append(rest);break;}throw new Error('文件內容無法放入原紙張尺寸，請檢查表格或下載 Word。');}
    article.append(head);rest=tail?.textContent?.length?tail:null;if(rest)create();
   }
  };
  for(const node of content){
   if(node.tagName!=='TABLE'){await placeBlock(node);continue;}
   const rows=[...node.querySelectorAll(':scope > tr,:scope > tbody > tr,:scope > thead > tr,:scope > tfoot > tr')];
   let table,body;const tableForPage=()=>{table=node.cloneNode(true);for(const row of [...table.querySelectorAll('tr')])row.remove();table.style.height='auto';table.style.minHeight='0';table.style.breakInside='auto';body=table.querySelector('tbody')||table;article.append(table);};tableForPage();
   for(const row of rows){
    body.append(row);if(fits())continue;row.remove();if(!body.querySelector('tr'))table.remove();
    // Prefer an intact row on the next page, preserving the original table grid.
    if(hasContent()){
     const previous={page,article,table,body};create();tableForPage();body.append(row);if(fits())continue;row.remove();
     // A row taller than a full sheet starts in the available space on this sheet.
     // Keeping that space prevents a table heading from being stranded by itself.
     page.remove();pages.pop();({page,article,table,body}=previous);if(!table.isConnected)tableForPage();
    }
    else if(!table.isConnected)tableForPage();
    const sourceCells=[...row.children];let queues=sourceCells.map(c=>[...c.childNodes].map(x=>x.cloneNode(true))),guard=0;
    while(queues.some(q=>q.length)){
     if(++guard>10000)throw new Error('長篇表格分頁失敗，請下載 Word 核對。');
     const fragment=row.cloneNode(false);fragment.removeAttribute('height');fragment.style.height='auto';fragment.style.minHeight='0';
     const cells=sourceCells.map(c=>{const x=c.cloneNode(false);x.removeAttribute('height');x.style.height='auto';x.style.minHeight='0';x.style.overflow='visible';fragment.append(x);return x;});body.append(fragment);
     let taken=0;
     for(let i=0;i<cells.length;i++){
      while(queues[i].length){const block=queues[i][0];cells[i].append(block);if(fits()){
       const next=queues[i][1],heading=block.textContent?.trim();
       if(next?.nodeType===Node.ELEMENT_NODE&&heading.length<80&&/^(?:[一二三四五六七八九十]+、|（[一二三四五六七八九十]+）)/.test(heading)){
        const [start]=splitBlock(next,Math.min(40,next.textContent.length));cells[i].append(start);const paired=fits();start.remove();if(!paired){block.remove();break;}
       }
       queues[i].shift();taken++;continue;
      }block.remove();
       if(block.nodeType!==Node.ELEMENT_NODE){if(!block.textContent?.trim()){queues[i].shift();continue;}const p=document.createElement('p');p.append(block.cloneNode(true));queues[i][0]=p;continue;}
       const [head,tail]=fitPrefix(block,cells[i],fits);if(head){cells[i].append(head);queues[i].shift();if(tail?.textContent?.length)queues[i].unshift(tail);taken++;}break;
      }
     }
     if(!taken){fragment.remove();if(!body.querySelector('tr'))table.remove();if(!hasContent())throw new Error('有無法分頁的文件區塊，請下載 Word 核對。');}
     if(queues.some(q=>q.length)){create();tableForPage();}
    }
   }
  }
  original.remove();onProgress?.(`已完成 ${pages.length} 頁排版`);await frame();
 }
 pages.forEach((p,i)=>{p.dataset.page=String(i+1);p.style.overflow='hidden';p.style.boxShadow='none';});return pages;
}
async function render(bytes,target,onProgress){
 const host=stage();try{
  onProgress?.('正在載入文件與字型…');
  await root.docx.renderAsync(bytes,host,undefined,{className:'docx',inWrapper:true,ignoreWidth:false,ignoreHeight:false,breakPages:true,renderHeaders:true,renderFooters:true,renderFootnotes:true,useBase64URL:true});
  // Loading the font explicitly prevents page measurements from using a temporary fallback.
  await document.fonts.load('14pt "標楷體"');await document.fonts.ready;await frame();
  const wrapper=host.querySelector('.docx-wrapper');wrapper.style.zoom='1';wrapper.style.padding='0';wrapper.style.width='max-content';
  for(const image of wrapper.querySelectorAll('img'))if(!image.complete)await new Promise(resolve=>{image.onload=resolve;image.onerror=resolve;});
  const pages=await paginate(wrapper,onProgress);target.replaceChildren(...host.childNodes);return pages;
 }finally{host.remove();}
}
async function fontUrl(){if(!fontData)fontData=fetch('assets/document-font.woff').then(r=>{if(!r.ok)throw new Error('無法載入列印字型');return r.blob();}).then(blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);})).catch(e=>{fontData=null;throw e;});return fontData;}
function styledClone(node){
 const clone=node.cloneNode(false);if(node.nodeType!==Node.ELEMENT_NODE)return clone;
 const style=getComputedStyle(node);let css='';for(const name of style)if(!['animation','transition'].includes(name))css+=name+':'+style.getPropertyValue(name)+';';clone.setAttribute('style',css);
 for(const child of node.childNodes)clone.append(styledClone(child));return clone;
}
async function pdf(pages,onProgress){
 const document=await root.PDFLib.PDFDocument.create(),font=await fontUrl();
 for(let i=0;i<pages.length;i++){
  onProgress?.(`正在產生列印 PDF：${i+1}／${pages.length} 頁`);await frame();
  const page=pages[i],width=+page.dataset.width,height=+page.dataset.height,measure=stage(),wrap=root.document.createElement('div');wrap.className='docx-wrapper';measure.append(wrap);const source=page.cloneNode(true);source.style.display='block';source.style.visibility='visible';wrap.append(source);const copy=styledClone(source);measure.remove();
  copy.style.display='block';copy.style.margin='0';copy.style.zoom='1';copy.style.transform='none';copy.style.width=width+'px';copy.style.height=height+'px';copy.style.boxShadow='none';copy.style.background='white';
  const markup=new XMLSerializer().serializeToString(copy),fontCss=`@font-face{font-family:"標楷體";src:local("DFKai-SB"),local("標楷體"),url("${font}") format("woff")}`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>${fontCss}</style>${markup}</div></foreignObject></svg>`;
  const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await image.decode();
  const canvas=root.document.createElement('canvas');canvas.width=Math.ceil(width*3);canvas.height=Math.ceil(height*3);const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const png=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?b.arrayBuffer().then(resolve,reject):reject(new Error('列印 PDF 影像產生失敗')),'image/png'));
  const embedded=await document.embedPng(png),sheet=document.addPage([width*.75,height*.75]);sheet.drawImage(embedded,{x:0,y:0,width:width*.75,height:height*.75});canvas.width=canvas.height=1;
 }
 return document.save();
}
root.IntakeLayout={render,paginate,pdf};
})(window);
