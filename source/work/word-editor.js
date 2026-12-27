// Page-based Word editor. DOCX is kept locally and saved as an editable OOXML file.
const wordFonts=['Calibri','Arial','Times New Roman','Aptos','Cambria','Georgia','Verdana','Tahoma','Courier New','Trebuchet MS'];
let prismWordLibPromise,prismCanvasPromise;
async function wordLib(){
 return prismWordLibPromise||=(async()=>{await docxZip();await loadScript(prismWordAssets.docx);return window.docx})();
}
async function wordCanvas(){
 return prismCanvasPromise||=loadScript(prismWordAssets.canvas).then(()=>window.html2canvas);
}
function readPref(key,fallback){try{return localStorage.getItem(key)||fallback}catch{return fallback}}
function writePref(key,value){try{localStorage.setItem(key,String(value))}catch{}}
let prismPenWidth=Math.max(1,Math.min(32,Number(readPref('prism-pen-width','3'))||3));
const oldAnnotationMenu=annotationMenu;
annotationMenu=()=>{
 oldAnnotationMenu();
 const controls=$('modal').querySelector('.colorControls');if(!controls)return;
 const label=bookNode('label','prismPenWidth',bookLabels('سمك القلم','Pen width')+' ');
 const slider=document.createElement('input'),value=bookNode('output','',String(prismPenWidth));
 slider.type='range';slider.min=1;slider.max=32;slider.value=prismPenWidth;
 slider.setAttribute('aria-label',bookLabels('سمك القلم','Pen width'));
 slider.oninput=()=>{prismPenWidth=+slider.value;value.textContent=slider.value;writePref('prism-pen-width',prismPenWidth)};
 label.append(slider,value);controls.append(label);
};
const wordXml=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
const wordNS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const wordRel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const wordDraw=' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
function wordColor(v){
 if(!v)return '';
 if(/^#[\da-f]{6}$/i.test(v))return v.slice(1);
 const m=v.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
 return m?m.slice(1,4).map(x=>(+x).toString(16).padStart(2,'0')).join(''):'';
}
function wordImageXml(id,cx,cy){
 return '<w:r><w:drawing><wp:inline><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+id+'" name="Image '+id+'"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="Image '+id+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="prismImg'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
}
function wordSection(w,h,margin=720){
 return '<w:sectPr><w:pgSz w:w="'+Math.round(w*15)+'" w:h="'+Math.round(h*15)+'"/><w:pgMar w:top="'+margin+'" w:right="'+margin+'" w:bottom="'+margin+'" w:left="'+margin+'"/></w:sectPr>';
}
async function wordPackage(body,section,images=[],source=null){
 const zip=source?await (await docxZip(),JSZip.loadAsync(source)):await docxZip();
 const types='http://schemas.openxmlformats.org/package/2006/content-types',relsNS='http://schemas.openxmlformats.org/package/2006/relationships';
 if(!source){
  zip.file('[Content_Types].xml','<?xml version="1.0"?><Types xmlns="'+types+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels','<?xml version="1.0"?><Relationships xmlns="'+relsNS+'"><Relationship Id="rId1" Type="'+wordRel+'/officeDocument" Target="word/document.xml"/></Relationships>');
 }
 let rels=source&&zip.file('word/_rels/document.xml.rels')?await zip.file('word/_rels/document.xml.rels').async('string'):'<?xml version="1.0"?><Relationships xmlns="'+relsNS+'"></Relationships>';
 for(const img of images){
  zip.file('word/media/prism-edit-'+img.id+'.'+img.ext,img.bytes);
  rels=rels.replace('</Relationships>','<Relationship Id="prismImg'+img.id+'" Type="'+wordRel+'/image" Target="media/prism-edit-'+img.id+'.'+img.ext+'"/></Relationships>');
 }
 if(source&&images.length){
  let ct=await zip.file('[Content_Types].xml').async('string');
  for(const [ext,type] of [['png','image/png'],['jpeg','image/jpeg']])if(!new RegExp('Extension=["\\\']'+ext+'["\\\']','i').test(ct))ct=ct.replace('</Types>','<Default Extension="'+ext+'" ContentType="'+type+'"/></Types>');
  zip.file('[Content_Types].xml',ct);
 }
 zip.file('word/_rels/document.xml.rels',rels);
 zip.file('word/document.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="'+wordNS+'" xmlns:r="'+wordRel+'"'+wordDraw+'><w:body>'+body+section+'</w:body></w:document>');
 return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
async function wordImageBytes(img){
 const src=img.src||'';
 if(/^data:image\/(png|jpeg);base64,/i.test(src)){
  const m=src.match(/^data:image\/(png|jpeg);base64,(.*)$/is);return {ext:m[1].toLowerCase(),bytes:fromB64(m[2])};
 }
 if(!img.complete||!img.naturalWidth)return null;
 const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
 try{c.getContext('2d').drawImage(img,0,0);const b=await blobOf(c);return {ext:'png',bytes:new Uint8Array(await b.arrayBuffer())}}catch{return null}
}
async function serializeWordPages(session){
 const images=[],imageMap=new WeakMap();let imageId=0;
 // Allocate fresh relationship IDs when editing a previously saved PrismRead document.
 const sourceBytes=await session.doc.file.arrayBuffer(),sourceZip=await JSZip.loadAsync(sourceBytes);
 const oldRels=await sourceZip.file('word/_rels/document.xml.rels')?.async('string')||'';
 for(const match of oldRels.matchAll(/Id=["']prismImg(\d+)["']/g))imageId=Math.max(imageId,+match[1]);
 for(const img of session.pages.querySelectorAll('article img')){
  const data=await wordImageBytes(img);if(!data)continue;
  const id=++imageId,rect=img.getBoundingClientRect(),zoom=session.zoom||1;
  let w=(img.width||rect.width/zoom||img.naturalWidth||100),h=(img.height||rect.height/zoom||img.naturalHeight||100);
  const scale=Math.min(1,650/w);w*=scale;h*=scale;
  images.push({id,...data});imageMap.set(img,{id,cx:Math.round(w*9525),cy:Math.round(h*9525)});
 }
 function run(text,el){
  if(!text)return '';
  const s=getComputedStyle(el),family=(s.fontFamily||'Calibri').split(',')[0].replace(/['"]/g,'').trim();
  const size=Math.max(2,Math.min(800,Math.round(parseFloat(s.fontSize)*1.5)||22)),color=wordColor(s.color);
  const bg=wordColor(s.backgroundColor),decor=s.textDecorationLine||'';
  let prop='<w:rFonts w:ascii="'+wordXml(family)+'" w:hAnsi="'+wordXml(family)+'" w:cs="'+wordXml(family)+'"/><w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/>';
  if(+s.fontWeight>=600||s.fontWeight==='bold')prop+='<w:b/><w:bCs/>';
  if(s.fontStyle==='italic')prop+='<w:i/><w:iCs/>';
  if(decor.includes('underline')||el.closest('u'))prop+='<w:u w:val="single"/>';
  if(decor.includes('line-through')||el.closest('s,strike'))prop+='<w:strike/>';
  if(color)prop+='<w:color w:val="'+color+'"/>';
  if(bg&&bg!=='000000')prop+='<w:shd w:val="clear" w:fill="'+bg+'"/>';
  if(s.verticalAlign==='super'||s.verticalAlign==='sub')prop+='<w:vertAlign w:val="'+(s.verticalAlign==='super'?'superscript':'subscript')+'"/>';
  if(/[\u0600-\u06ff]/.test(text))prop+='<w:rtl/>';
  return '<w:r><w:rPr>'+prop+'</w:rPr><w:t xml:space="preserve">'+wordXml(text)+'</w:t></w:r>';
 }
 function inline(n){
  if(n.nodeType===3)return run(n.textContent,n.parentElement);
  if(n.nodeType!==1||n.hasAttribute('data-word-caret'))return '';
  if(n.tagName==='BR')return '<w:r><w:br/></w:r>';
  if(n.tagName==='IMG'){const im=imageMap.get(n);return im?wordImageXml(im.id,im.cx,im.cy):''}
  return Array.from(n.childNodes,inline).join('');
 }
 function para(el,bullet=''){
  const s=getComputedStyle(el),align=({center:'center',right:'right',justify:'both',left:'left',start:'left',end:'right'})[s.textAlign]||'left';
  const rtl=s.direction==='rtl'||/[\u0600-\u06ff]/.test(el.textContent)&&!/[A-Za-z]/.test(el.textContent);
  let props='<w:jc w:val="'+align+'"/>'+(rtl?'<w:bidi/>':'');
  const before=Math.max(0,Math.round(parseFloat(s.marginTop)*15)||0),after=Math.max(0,Math.round(parseFloat(s.marginBottom)*15)||0);
  props+='<w:spacing w:before="'+before+'" w:after="'+after+'"/>';
  return '<w:p><w:pPr>'+props+'</w:pPr>'+(bullet?run(bullet,el):'')+inline(el)+'</w:p>';
 }
 function block(n){
  if(n.nodeType===3)return n.textContent.trim()?'<w:p>'+run(n.textContent,n.parentElement)+'</w:p>':'';
  if(n.nodeType!==1||n.hasAttribute('data-word-caret'))return '';
  if(n.tagName==='TABLE'){
   const rows=Array.from(n.rows||[],r=>'<w:tr>'+Array.from(r.cells,c=>'<w:tc><w:tcPr/>'+Array.from(c.childNodes,block).join('')+(c.textContent?'':'<w:p/>')+'</w:tc>').join('')+'</w:tr>').join('');
   return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="888888"/>').join('')+'</w:tblBorders></w:tblPr>'+rows+'</w:tbl>';
  }
  if(n.tagName==='UL'||n.tagName==='OL')return Array.from(n.children,(li,i)=>para(li,n.tagName==='UL'?'• ':((i+1)+'. '))).join('');
  if(n.tagName==='IMG')return '<w:p>'+inline(n)+'</w:p>';
  if(['P','DIV','LI','H1','H2','H3','H4','H5','H6','BLOCKQUOTE'].includes(n.tagName))return para(n);
  return '<w:p>'+inline(n)+'</w:p>';
 }
 const sections=Array.from(session.pages.querySelectorAll('section.prismWord'));
 const body=sections.map(s=>Array.from(s.querySelector('article')?.childNodes||[],block).join('')||'<w:p/>').join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
 let sect=session.originalSect||wordSection(794,1123,900);
 return wordPackage(body,sect,images,sourceBytes);
}
function wordExtractSection(xml){
 try{
  const parsed=new DOMParser().parseFromString(xml,'application/xml');
  const nodes=parsed.getElementsByTagNameNS(wordNS,'sectPr');if(!nodes.length)return '';
  const el=nodes[nodes.length-1];return new XMLSerializer().serializeToString(el);
 }catch{return ''}
}
function wordPageBottom(section){
 const r=section.getBoundingClientRect(),s=getComputedStyle(section),ratio=r.width/(section.offsetWidth||r.width||1);
 const footer=section.querySelector(':scope > footer');
 return r.bottom-(parseFloat(s.paddingBottom)||0)*ratio-(footer?.getBoundingClientRect().height||0)-3*ratio;
}
function wordPreparePage(section){
 const article=section.querySelector(':scope > article');if(!article)return;
 article.contentEditable='true';article.spellcheck=true;article.setAttribute('role','textbox');article.setAttribute('aria-multiline','true');
 const h=parseFloat(getComputedStyle(section).minHeight)||1123;
 section.style.height=h+'px';section.style.minHeight=h+'px';section.style.overflow='hidden';
}
function wordNewPage(section,automatic=true){
 const next=section.cloneNode(false);next.dataset.wordAuto=automatic?'1':'0';
 for(const child of section.children){
  if(child.tagName==='ARTICLE'){const a=child.cloneNode(false);next.append(a)}
  else if(child.tagName==='HEADER'||child.tagName==='FOOTER')next.append(child.cloneNode(true));
 }
 section.after(next);wordPreparePage(next);return next;
}
function wordCaretMarker(pages){
 const selection=getSelection();if(!selection?.rangeCount||!selection.isCollapsed||!pages.contains(selection.anchorNode))return ()=>{};
 const r=selection.getRangeAt(0).cloneRange(),m=document.createElement('span');m.dataset.wordCaret='1';m.textContent='\u200b';
 r.insertNode(m);
 return ()=>{if(m.isConnected){const range=document.createRange();range.setStartBefore(m);range.collapse(true);selection.removeAllRanges();selection.addRange(range);m.remove()}};
}
function wordSplitPoint(el,limit){
 const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n,best=null;
 while(n=walker.nextNode()){
  if(!n.length)continue;
  let lo=0,hi=n.length,found=-1;
  while(lo<=hi){
   const mid=(lo+hi)>>1,r=document.createRange();r.setStart(n,mid);r.collapse(true);
   const box=r.getBoundingClientRect();
   if(box.bottom&&box.bottom<=limit){found=mid;lo=mid+1}else hi=mid-1;
  }
  if(found>=0)best={n,offset:found};
  if(found<n.length)break;
 }
 return best;
}
function wordReflow(session){
 const pages=session.pages,restore=wordCaretMarker(pages);
 try{
  let sections=Array.from(pages.querySelectorAll('section.prismWord'));
  for(let i=0;i<sections.length&&i<150;i++){
   const section=sections[i],article=section.querySelector(':scope > article');if(!article)continue;
   const limit=wordPageBottom(section);
   const overflow=Array.from(article.childNodes).find(n=>{
    const r=document.createRange();r.selectNode(n);return r.getBoundingClientRect().bottom>limit;
   });
   if(!overflow)continue;
   let point=overflow.nodeType===1?wordSplitPoint(overflow,limit):null;
   let range=document.createRange();
   if(point&&(point.offset>0||point.n.previousSibling)){range.setStart(point.n,point.offset)}
   else range.setStartBefore(overflow);
   // A single oversized image or table cannot be split safely.
   if(range.startContainer===article&&range.startOffset===0)continue;
   range.setEnd(article,article.childNodes.length);
   const tail=range.extractContents();if(!tail.childNodes.length)continue;
   let next=sections[i+1];
   if(!next||next.dataset.wordAuto!=='1'){next=wordNewPage(section,true);sections.splice(i+1,0,next)}
   next.querySelector(':scope > article').prepend(tail);
  }
 }finally{restore();session.updateCount()}
}
async function wordToPagePdf(session){
 const canvasLib=await wordCanvas();await toolLib();
 const pdf=await PDFLib.PDFDocument.create(),sections=Array.from(session.pages.querySelectorAll('section.prismWord'));
 if(!sections.length)throw Error('No Word pages');
 for(const section of sections){
  const w=section.offsetWidth,h=section.offsetHeight;
  const canvas=await canvasLib(section,{scale:Math.min(2,2200/Math.max(w,h)),backgroundColor:'#ffffff',useCORS:false,logging:false,
   width:w,height:h,windowWidth:Math.max(document.documentElement.clientWidth,w),scrollX:0,scrollY:0,
   onclone:(doc,el)=>{
    const pages=el.closest('.prismWordPages');if(pages)pages.style.zoom='1';
    // html2canvas uses the legacy RGB parser. Normalize modern CSS colors
    // in the cloned document without changing the editor's theme.
    const ctx=doc.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const rgb=value=>{ctx.clearRect(0,0,1,1);ctx.fillStyle='#000';ctx.fillStyle=value;ctx.fillRect(0,0,1,1);
     const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;return 'rgba('+r+','+g+','+b+','+(a/255)+')'};
    const nodes=[doc.documentElement,doc.body,...el.querySelectorAll('*'),el];
    for(let p=el.parentElement;p&&p!==doc.body;p=p.parentElement)nodes.push(p);
    for(const n of nodes){
     const s=doc.defaultView.getComputedStyle(n);
     for(const key of s){const v=s.getPropertyValue(key);
      if(/\b(?:color|oklch|oklab|lab|lch|hwb)\(/i.test(v))n.style.setProperty(key,v.replace(/\b(?:color|oklch|oklab|lab|lch|hwb)\([^)]*\)/gi,rgb),'important');
     }
    }
   }});
  const image=await pdf.embedPng(await (await blobOf(canvas)).arrayBuffer());
  const p=pdf.addPage([w*.75,h*.75]);p.drawImage(image,{x:0,y:0,width:w*.75,height:h*.75});
  canvas.width=canvas.height=1;await new Promise(r=>setTimeout(r,0));
 }
 return pdf.save();
}
function wordCommand(session,command,value=null){
 const selection=getSelection();
 if(session.range&&session.range.startContainer.isConnected){
  selection.removeAllRanges();selection.addRange(session.range);
 }else session.pages.querySelector('article')?.focus();
 document.execCommand(command,false,value);session.dirty=true;session.schedule();
}
async function renderWordEditor(d){
 const view=$('viewport');view.replaceChildren();
 if(d.wordSession){view.append(d.wordSession.root);return}
 const root=bookNode('div','prismWordEditor'),bar=bookNode('div','prismWordBar'),ribbon=bookNode('div','prismWordRibbon');
 const scroll=bookNode('div','prismWordScroll'),pages=bookNode('div','prismWordPages'),styles=bookNode('div','');styles.hidden=true;
 const status=bookNode('output','prismWordCount');status.dir='ltr';
 const pageSelect=document.createElement('select');pageSelect.setAttribute('aria-label',bookLabels('انتقل إلى الصفحة','Go to page'));
 const session={root,pages,scroll,doc:d,dirty:false,range:null,zoom:1,originalSect:'',timer:0};
 const currentPage=()=>{
  const all=Array.from(pages.querySelectorAll('section.prismWord'));if(!all.length)return 0;
  const top=scroll.getBoundingClientRect().top+Math.min(80,scroll.clientHeight*.15);
  let i=all.findIndex(s=>s.getBoundingClientRect().bottom>top);return i<0?all.length-1:i;
 };
 session.updateCount=()=>{let all=pages.querySelectorAll('section.prismWord');status.textContent=all.length+' '+bookLabels('صفحة','pages');
  if(pageSelect.options.length!==all.length){pageSelect.replaceChildren();for(let i=0;i<all.length;i++){
   const o=document.createElement('option');o.value=i;o.textContent=bookLabels('صفحة ','Page ')+(i+1);pageSelect.append(o);
  }}pageSelect.value=String(currentPage());
 };
 scroll.addEventListener('scroll',()=>{pageSelect.value=String(currentPage())},{passive:true});
 pageSelect.onchange=()=>{const section=pages.querySelectorAll('section.prismWord')[+pageSelect.value];if(section){
  const top=section.getBoundingClientRect().top-scroll.getBoundingClientRect().top+scroll.scrollTop-12;
  scroll.scrollTo({top,behavior:'smooth'});
 }};
 session.schedule=()=>{clearTimeout(session.timer);session.timer=setTimeout(()=>{if(root.isConnected)wordReflow(session)},180)};
 const save=async()=>{try{
  const bytes=session.dirty?await serializeWordPages(session):new Uint8Array(await d.file.arrayBuffer());
  await saveUpgradeBlob(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}),d.name.replace(/\.docx$/i,'')+'-edited.docx');
 }catch(e){notifyError(e)}};
 const exportPdf=async()=>{try{
  clearTimeout(session.timer);wordReflow(session);notify(bookLabels('جارٍ تصدير الصفحات…','Exporting pages…'));
  const bytes=await wordToPagePdf(session);await saveUpgradeBlob(new Blob([bytes],{type:'application/pdf'}),d.name.replace(/\.docx$/i,'')+'.pdf');
 }catch(e){notifyError(e)}};
 const saveBtn=bookButton(bookLabels('حفظ Word','Save Word'),save),pdfBtn=bookButton('PDF',exportPdf);
 const tools=bookButton(bookLabels('إخفاء الأدوات','Hide tools'),()=>{
  ribbon.hidden=!ribbon.hidden;tools.textContent=ribbon.hidden?bookLabels('أدوات التحرير','Edit tools'):bookLabels('إخفاء الأدوات','Hide tools');
 });
 const mobileTouch=typeof prismInstallWordTouch==='function';
 session.setZoom=z=>{session.zoom=Math.max(mobileTouch ? .25 : .5,Math.min(mobileTouch ? 3 : 2,z));pages.style.zoom=session.zoom;zoomLabel.textContent=Math.round(session.zoom*100)+'%'};
 const zoom=delta=>session.setZoom(mobileTouch?Math.round((session.zoom+delta)*100)/100:Math.round((session.zoom+delta)*10)/10);
 const zoomLabel=bookNode('output','','100%');
 bar.append(bookButton(bookLabels('الصفحة الرئيسية','Home'),()=>selectDoc(null)),saveBtn,pdfBtn,tools,
  bookButton('−',()=>zoom(-.1)),zoomLabel,bookButton('+',()=>zoom(.1)),pageSelect,status);
 const button=(label,cmd,value)=>{const b=bookButton(label,()=>wordCommand(session,cmd,value));b.onmousedown=e=>e.preventDefault();return b};
 const font=document.createElement('select');font.setAttribute('aria-label',bookLabels('نوع الخط','Font family'));
 for(const f of wordFonts){const o=document.createElement('option');o.value=f;o.textContent=f;font.append(o)}
 font.value='Calibri';font.onchange=()=>wordCommand(session,'fontName',font.value);
 const size=document.createElement('select');size.setAttribute('aria-label',bookLabels('حجم الخط','Font size'));
 for(const n of [8,9,10,11,12,14,16,18,20,22,24,26,28,32,36,48,60,72,96]){const o=document.createElement('option');o.value=n;o.textContent=n;size.append(o)}
 size.value='11';size.onchange=()=>{
  wordCommand(session,'fontSize','7');
  pages.querySelectorAll('font[size="7"]').forEach(el=>{const span=document.createElement('span');span.style.fontSize=size.value+'pt';span.append(...el.childNodes);el.replaceWith(span)});
 };
 const color=document.createElement('input');color.type='color';color.value='#222222';color.title=bookLabels('لون الخط','Text color');
 color.onchange=()=>wordCommand(session,'foreColor',color.value);
 const highlight=document.createElement('input');highlight.type='color';highlight.value='#ffff00';highlight.title=bookLabels('تمييز النص','Highlight');
 highlight.onchange=()=>wordCommand(session,'hiliteColor',highlight.value);
 const imageInput=document.createElement('input');imageInput.type='file';imageInput.accept='image/png,image/jpeg';imageInput.hidden=true;
 imageInput.onchange=async()=>{
  const f=imageInput.files[0];imageInput.value='';if(!f)return;
  if(f.size>8*1024*1024){notify(bookLabels('الصورة كبيرة جدًا','Image is too large'));return}
  const reader=new FileReader();reader.onload=()=>wordCommand(session,'insertImage',reader.result);reader.readAsDataURL(f);
 };
 root.append(imageInput);
 const paraStyle=document.createElement('select');paraStyle.setAttribute('aria-label',bookLabels('نمط الفقرة','Paragraph style'));
 for(const [val,ar,en] of [['p','عادي','Normal'],['h1','عنوان 1','Heading 1'],['h2','عنوان 2','Heading 2'],['h3','عنوان 3','Heading 3']]){
  const o=document.createElement('option');o.value=val;o.textContent=bookLabels(ar,en);paraStyle.append(o);
 }
 paraStyle.onchange=()=>wordCommand(session,'formatBlock',paraStyle.value);
 const group=(...nodes)=>{const g=bookNode('div','prismWordGroup');g.append(...nodes);ribbon.append(g)};
 group(paraStyle,font,size,button('B','bold'),button('I','italic'),button('U','underline'),button('S̶','strikeThrough'));
 group(color,highlight,button('x²','superscript'),button('x₂','subscript'),button(bookLabels('مسح التنسيق','Clear format'),'removeFormat'));
 group(button(bookLabels('يمين','Right'),'justifyRight'),button(bookLabels('وسط','Center'),'justifyCenter'),
  button(bookLabels('يسار','Left'),'justifyLeft'),button(bookLabels('ضبط','Justify'),'justifyFull'),
  button('•','insertUnorderedList'),button('1.','insertOrderedList'),button('⇤','outdent'),button('⇥','indent'));
 group(bookButton(bookLabels('إدراج صورة','Insert image'),()=>imageInput.click()),bookButton(bookLabels('إدراج جدول','Insert table'),()=>{
  wordCommand(session,'insertHTML','<table style="border-collapse:collapse;width:100%" border="1"><tbody><tr><td style="border:1px solid #888;padding:6px"><p><br></p></td><td style="border:1px solid #888;padding:6px"><p><br></p></td></tr><tr><td style="border:1px solid #888;padding:6px"><p><br></p></td><td style="border:1px solid #888;padding:6px"><p><br></p></td></tr></tbody></table><p><br></p>');
 }));
 group(button('↶','undo'),button('↷','redo'),bookButton(bookLabels('صفحة جديدة','Page break'),()=>{
  const sel=getSelection();if(session.range&&session.range.startContainer.isConnected){sel.removeAllRanges();sel.addRange(session.range)}
  const current=sel?.anchorNode?.parentElement?.closest('section.prismWord')||pages.querySelector('section.prismWord');
  if(!current)return;const next=wordNewPage(current,false),target=next.querySelector('article');
  if(sel?.rangeCount&&current.querySelector('article').contains(sel.anchorNode)){
   const r=sel.getRangeAt(0).cloneRange();r.collapse(true);r.setEnd(current.querySelector('article'),current.querySelector('article').childNodes.length);
   target.append(r.extractContents());
  }
  if(!target.childNodes.length)target.innerHTML='<p><br></p>';
  target.focus();session.dirty=true;session.updateCount();
 }));
 ribbon.querySelectorAll('button').forEach(b=>{b.onmousedown=e=>e.preventDefault()});
 scroll.append(pages);root.append(bar,ribbon,scroll,styles);view.append(root);d.wordSession=session;
 const removeTouch=typeof prismInstallWordTouch==='function'?prismInstallWordTouch(session,bar):null;
 const selectionChange=()=>{
  const sel=getSelection();if(sel?.rangeCount&&pages.contains(sel.anchorNode)){
   session.range=sel.getRangeAt(0).cloneRange();
   const el=sel.anchorNode.nodeType===1?sel.anchorNode:sel.anchorNode.parentElement;
   if(el){const css=getComputedStyle(el),family=css.fontFamily.split(',')[0].replace(/['"]/g,'').trim();
    if(wordFonts.includes(family))font.value=family;
    const pt=Math.round(parseFloat(css.fontSize)*.75);if(Array.from(size.options).some(o=>+o.value===pt))size.value=pt;
   }
  }
 };
 document.addEventListener('selectionchange',selectionChange);
 // Remove the global listener when the document is closed.
 session.cleanup=()=>{document.removeEventListener('selectionchange',selectionChange);clearTimeout(session.timer);removeTouch?.()};
 let composing=false;
 pages.addEventListener('compositionstart',()=>composing=true);
 pages.addEventListener('compositionend',()=>{composing=false;session.dirty=true;session.schedule()});
 pages.addEventListener('input',()=>{session.dirty=true;if(!composing)session.schedule()});
 pages.addEventListener('paste',e=>{
  e.preventDefault();const html=e.clipboardData.getData('text/html'),plain=e.clipboardData.getData('text/plain');
  document.execCommand(html?'insertHTML':'insertText',false,html?sanitize(html):plain);
 });
 pages.addEventListener('drop',e=>e.preventDefault());
 root.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save()}
  else if((e.ctrlKey||e.metaKey)&&['b','i','u'].includes(e.key.toLowerCase())){e.stopPropagation()}
 },true);
 try{
  const lib=await wordLib(),bytes=await d.file.arrayBuffer(),zip=await JSZip.loadAsync(bytes);
  const xml=await zip.file('word/document.xml')?.async('string');session.originalSect=wordExtractSection(xml||'');
  await lib.renderAsync(bytes,pages,styles,{className:'prismWord',inWrapper:true,breakPages:true,ignoreLastRenderedPageBreak:false,
   useBase64URL:true,renderAltChunks:false,renderComments:false,experimental:false});
  pages.querySelectorAll('section.prismWord').forEach(wordPreparePage);
  await Promise.all(Array.from(pages.querySelectorAll('img'),img=>img.complete?Promise.resolve():new Promise(r=>{img.onload=img.onerror=r})));
  if(document.fonts?.ready)await document.fonts.ready;
  wordReflow(session);
  const first=pages.querySelector('section.prismWord');
  if(first&&scroll.clientWidth&&first.offsetWidth>scroll.clientWidth-20){
   session.zoom=Math.max(.25,(scroll.clientWidth-20)/first.offsetWidth);
   pages.style.zoom=session.zoom;zoomLabel.textContent=Math.round(session.zoom*100)+'%';
  }
  session.updateCount();
 }catch(e){root.remove();delete d.wordSession;session.cleanup();notifyError(e);renderOtherBeforeWord(d)}
}
const renderOtherBeforeWord=renderOther;
renderOther=d=>{if(d.kind==='doc'){renderWordEditor(d);return}renderOtherBeforeWord(d)};
const closeDocBeforeWord=closeDoc;
closeDoc=id=>{const d=docs.find(x=>x.id===id);d?.wordSession?.cleanup();closeDocBeforeWord(id)};
