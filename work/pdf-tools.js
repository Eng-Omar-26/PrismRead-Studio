// PDF tools, view preferences and the settings workspace.
const L=(ar,en)=>language()==='ar'?ar:en;
const toolPaths={
 annotate:'M4 20h16M6 16l2-6L17 3l4 4-8 9-7 2z',
 text:'M4 5h16M12 5v15M8 20h8',
 pages:'M5 3h10l4 4v14H5zM15 3v5h4M8 12h8M8 16h8',
 sign:'M3 18c5-1 5-10 8-12 4-3 3 5-1 9-3 3 0 5 3 2 4-5 4 3 8-2M3 21h18',
 convert:'M4 7h14l-4-4M20 17H6l4 4M18 7l-4 4M6 17l4-4',
 ocr:'M3 8V3h5M16 3h5v5M3 16v5h5M16 21h5v-5M7 15l3-7 3 7M8 13h4M16 9v6',
 lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 save:'M4 3h14l3 3v15H3V3zM7 3v6h10V3M7 21v-8h10v8',
 undo:'M9 5 3 11l6 5M3 11h11a6 6 0 0 1 6 6v3',
 redo:'m15 5 6 6-6 5M21 11H10a6 6 0 0 0-6 6v3',
 fit:'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5',
 fullscreen:'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5M3 3l6 6M21 21l-6-6',
 highlight:'M4 17l10-12 5 4-10 11H4zM3 22h14',
 ink:'M4 19c2-8 4-13 7-13 4 0-1 10 3 10 2 0 4-5 6-5',
 note:'M4 4h16v13H9l-5 4zM8 9h8M8 13h6'
 ,shapes:'M3 4h9v9H3zM16 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM8 16l5 6H3z'
 ,selection:'M3 3h5m3 0h4m3 0h3v5m0 3v4m0 3v3h-5m-3 0H9m-3 0H3v-5m0-3V9m0-3V3'
};
const ti=n=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${toolPaths[n]||toolPaths.pages}"/></svg>`;
const btn=(id,icon,ar,en)=>`<button class="rbtn" data-tool="${id}">${ti(icon)}<span>${L(ar,en)}</span></button>`;
let inkTool=null,signatureImage=null,toolLibPromise=null,settingsTab='general',penColor='#3469d8',highlightColor='#ffd023';
function colorParts(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)}
function markColor(m){return m.color||(m.type==='ink'? '#3469d8':'#ffd023')}
window.prismPdfView={mode:prefs.pdfMode||'vertical'};
const toolAssets=JSON.parse($('toolAssets').textContent);
function toolLib(){return toolLibPromise||=(loadScript(toolAssets.pdf))}
function toolDialog(title,body,cls='toolDialog'){
 modal(`<h2>${title}</h2>${body}`);$('modal').className='modal '+cls;
}
const oldCloseModal=closeModal;
closeModal=()=>{$('modal').className='modal';oldCloseModal()};
function actions(html=''){return `<div class="dialogActions">${html}<button class="tool" data-dismiss>${L('إغلاق','Close')}</button></div>`}
$('modal').addEventListener('click',e=>{if(e.target.closest('[data-dismiss]'))closeModal()});
function notifyError(e){notify(L('تعذر تنفيذ العملية: ','Operation failed: ')+(e?.message||String(e)))}
function saveBytes(data,name){
 let a=data instanceof Uint8Array?data:new Uint8Array(data),s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));
 bridge.postMessage({type:'saveFile',name,data:btoa(s)});
}
function toB64(a){let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)}
function fromB64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
bridge?.addEventListener('message',e=>{
 const m=e.data;if(m?.type==='saved')notify(L('تم الحفظ: ','Saved: ')+m.name);
 if(m?.type==='securityResult')saveBytes(fromB64(m.data),m.name);
});
const stem=()=>active?.name.replace(/\.pdf$/i,'')||'Document';
const ribbon=document.createElement('div');ribbon.id='pdfRibbon';$('tabs').after(ribbon);
const bottom=document.createElement('div');bottom.id='pdfBottom';$('viewport').after(bottom);
const fitPage=document.createElement('button');fitPage.className='tool pdfOnlyTool';fitPage.title=L('ملاءمة الصفحة','Fit page');fitPage.innerHTML=ti('fit');$('viewtools').append(fitPage);
const fullBtn=document.createElement('button');fullBtn.className='tool';fullBtn.title='Full screen · F11';fullBtn.innerHTML=ti('fullscreen');fullBtn.onclick=()=>bridge?.postMessage({type:'fullscreen'});$('viewtools').append(fullBtn);
const bookmarkBtn=document.createElement('button');bookmarkBtn.className='tool pdfOnlyTool';bookmarkBtn.title=L('إشارة مرجعية للصفحة','Bookmark page');bookmarkBtn.innerHTML='☆';$('viewtools').append(bookmarkBtn);
document.querySelector('.credit').insertAdjacentHTML('afterbegin','<span>© '+new Date().getFullYear()+' Omar Kassim</span>');
let savedMarks={};try{savedMarks=JSON.parse(localStorage.getItem('prism-bookmarks')||'{}')}catch{}
const markKey=d=>d.name+':'+d.file.size;
function bookmarks(d){return savedMarks[markKey(d)]||[]}
function syncBookmark(){
 const yes=active?.kind==='pdf'&&bookmarks(active).includes(active.page);bookmarkBtn.textContent=yes?'★':'☆';bookmarkBtn.classList.toggle('on',!!yes);
}
bookmarkBtn.onclick=()=>{
 if(active?.kind!=='pdf')return;const k=markKey(active),a=[...bookmarks(active)],i=a.indexOf(active.page);
 if(i>=0)a.splice(i,1);else a.push(active.page);savedMarks[k]=a.sort((x,y)=>x-y);
 try{localStorage.setItem('prism-bookmarks',JSON.stringify(savedMarks))}catch{}refreshChrome();
};
$('viewport').addEventListener('scroll',()=>requestAnimationFrame(syncBookmark));
function sidePdfTools(){
 if(active?.kind!=='pdf')return;const d=active,side=$('sidecontent'),view=d.sideView||'pages';
 const bar=document.createElement('div');bar.className='sidePdfTools';
 bar.innerHTML=[['pages','صفحات','Pages'],['marks','إشارات','Marks'],['outline','فهرس','Outline']].map(([id,ar,en])=>`<button class="tool ${id===view?'on':''}" data-side-view="${id}">${L(ar,en)}</button>`).join('');
 side.prepend(bar);
 bar.onclick=e=>{let b=e.target.closest('[data-side-view]');if(b){d.sideView=b.dataset.sideView;refreshChrome()}};
 if(view==='pages')return;
 for(const el of side.querySelectorAll('[data-page]'))el.hidden=true;
 const list=document.createElement('div');list.className='sideExtraList';bar.after(list);
 if(view==='marks'){
  list.innerHTML=bookmarks(d).map(n=>`<button class="sideitem" data-jump="${n}">${L('صفحة','Page')} ${n}</button>`).join('')||`<div class="emptySide">${L('لا توجد إشارات بعد.','No bookmarks yet.')}</div>`;
  list.onclick=e=>{let b=e.target.closest('[data-jump]');if(b)goPage(+b.dataset.jump)};
 }else{
  list.textContent=L('جارٍ تحميل الفهرس…','Loading outline…');
  d.outlinePromise||=d.pdf.getOutline().catch(()=>null);
  d.outlinePromise.then(async outline=>{
   if(!list.isConnected)return;list.replaceChildren();
   async function add(items,depth){for(const item of items||[]){
    if(!list.isConnected)return;let dest=item.dest;
    if(typeof dest==='string')try{dest=await d.pdf.getDestination(dest)}catch{}
    let n=0;if(Array.isArray(dest))try{n=typeof dest[0]==='number'?dest[0]+1:(await d.pdf.getPageIndex(dest[0]))+1}catch{}
    if(n){let b=document.createElement('button');b.className='sideitem';b.style.paddingInlineStart=8+Math.min(depth,5)*10+'px';b.textContent=item.title||String(n);b.onclick=()=>goPage(n);list.append(b)}
    await add(item.items,depth+1);
   }}
   await add(outline,0);if(!list.children.length)list.textContent=L('لا يوجد فهرس في الملف.','No outline in this file.');
  });
 }
}
function updateRibbon(){
 const toolsHost=active?.kind==='pdf'?bottom:$('toolbar');
 if($('pagetools').parentElement!==toolsHost)toolsHost.append($('pagetools'),$('viewtools'));
 if(active?.kind!=='pdf'){ribbon.innerHTML='';return}
 ribbon.innerHTML=btn('annotate','annotate','تعليقات','Annotate')+btn('shapes','shapes','أشكال','Shapes')+btn('selection','selection','تحديد','Selection')+btn('text','text','إضافة نص','Add text')+btn('pages','pages','الصفحات','Pages')+btn('sign','sign','توقيع','Sign')+btn('convert','convert','تحويل','Convert')+btn('ocr','ocr','OCR','OCR')+btn('protect','lock','حماية','Protect')+'<i class="toolsep"></i>'+btn('undo','undo','تراجع','Undo')+btn('redo','redo','إعادة','Redo')+btn('save','save','حفظ نسخة','Save copy')+btn('more','pages','المزيد','More');
 ribbon.querySelectorAll('[data-tool]').forEach(b=>{if(!b.title)b.title=b.querySelector('span')?.textContent||''});
 sizeRibbon();
 ribbon.querySelectorAll('[data-tool]').forEach(b=>{b.classList.toggle('on',b.dataset.tool===inkTool||(b.dataset.tool==='selection'&&['select','area'].includes(inkTool)));if(b.dataset.tool==='undo')b.disabled=!active.undoStates?.length;if(b.dataset.tool==='redo')b.disabled=!active.redoStates?.length});
}
function sizeRibbon(){
 const w=$('tabs').clientWidth;
 ribbon.classList.toggle('compactRibbon',w<920);ribbon.classList.toggle('tinyRibbon',w<590);
}
new ResizeObserver(sizeRibbon).observe($('tabs'));
const baseRefresh=refreshChrome;refreshChrome=()=>{baseRefresh();updateRibbon();syncBookmark();sidePdfTools()};
const baseSelect=selectDoc;selectDoc=d=>{setInk(null);baseSelect(d);updateRibbon()};
const baseRender=renderPDF;renderPDF=async(d,p)=>{const first=!d.sized;await baseRender(d,p);if(first)d.fitMode=prefs.defaultFit||'width';if(d===active){applyPdfMode();await redrawAll();if(first&&d.fitMode==='page')setTimeout(()=>refit(true),0)}};
const basePaint=paintPage;paintPage=async(el,d,v,s)=>{await basePaint(el,d,v,s);if(el.isConnected&&el.dataset.paint==='done')await drawLayer(el,d)};
const baseGo=goPage;goPage=n=>{if(active?.kind==='pdf'&&window.prismPdfView.mode==='single'){active.page=Math.max(1,Math.min(active.pdf.numPages,Math.round(n)||1));applyPdfMode()}baseGo(n)};
const baseScroll=scrollToPage;
scrollToPage=n=>{
 if(window.prismPdfView.mode==='horizontal'){const el=pageNodes[n-1],v=$('viewport');if(el)v.scrollLeft+=el.getBoundingClientRect().left-v.getBoundingClientRect().left-12}
 else if(window.prismPdfView.mode!=='single')baseScroll(n);
};
function applyPdfMode(){
 const mode=prefs.pdfMode||'vertical';window.prismPdfView.mode=mode;document.body.dataset.pdfMode=mode;
 pageNodes.forEach((el,i)=>el.classList.toggle('currentPage',i+1===(active?.page||1)));
}
let horizontalFrame=0;
$('viewport').addEventListener('scroll',()=>{if(window.prismPdfView.mode!=='horizontal'||active?.kind!=='pdf'||horizontalFrame)return;horizontalFrame=requestAnimationFrame(()=>{
 horizontalFrame=0;const left=$('viewport').getBoundingClientRect().left;let best=1,dist=Infinity;
 pageNodes.forEach((el,i)=>{let r=el.getBoundingClientRect(),x=Math.abs(r.left-left-12);if(x<dist){dist=x;best=i+1}});
 if(active&&best!==active.page){active.page=best;$('pageno').value=best;applyPdfMode();for(const b of $('sidecontent').querySelectorAll('[data-page]'))b.classList.toggle('active',+b.dataset.page===best)}
})});
function refit(page=false){
 if(active?.kind!=='pdf')return;const d=active;d.pdf.getPage(d.page).then(p=>{
  if(d!==active)return;const b=p.getViewport({scale:1}),v=$('viewport'),w=(v.clientWidth-26)/b.width,h=(v.clientHeight-26)/b.height;
  d.zoom=Math.max(.2,Math.min(4,(page?Math.min(w,h):w)/(4/3)));d.fitMode=page?'page':'width';refreshChrome();renderPDF(d);
 });
}
$('fit').onclick=()=>refit(false);fitPage.onclick=()=>refit(true);
const baseZoom=changeZoom;changeZoom=z=>{if(active)active.fitMode=null;baseZoom(z)};
// The original buttons reference changeZoom dynamically.
let resizeTimer;
function resizeReader(){clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(active?.kind==='pdf'&&active.fitMode)refit(active.fitMode==='page')},220)}
window.addEventListener('resize',resizeReader);
try{const side=localStorage.getItem('prism-side');document.body.classList.toggle('sideCollapsed',side===null||side==='closed')}catch{document.body.classList.add('sideCollapsed')}
$('hamburger').onclick=()=>{
 if(prefs.layout==='C'){document.body.classList.remove('sideCollapsed');document.body.classList.toggle('showSide')}
 else document.body.classList.toggle('sideCollapsed');
 try{localStorage.setItem('prism-side',document.body.classList.contains('sideCollapsed')?'closed':'open')}catch{}resizeReader();
};
document.addEventListener('keydown',e=>{
 if(e.key==='F11'&&bridge){e.preventDefault();bridge.postMessage({type:'fullscreen'})}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&active?.kind==='pdf'){e.preventDefault();exportCopy().catch(notifyError)}
 if(e.key==='Escape'&&inkTool&&$('modalback').hidden)setInk(null);
});
function setInk(mode){
 inkTool=mode;document.body.classList.toggle('inking',!!mode);
 if(!mode&&active?.kind==='pdf')notifyQuiet();
 updateRibbon();redrawAll();
}
function notifyQuiet(){}
function pointIn(canvas,e){
 const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};
}
function rectOf(a,b){return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y)}}
function paintMark(ctx,m,w,h){
 ctx.save();
 if(m.type==='highlight'){let r=m.rect;ctx.fillStyle='rgba('+colorParts(markColor(m)).map(v=>Math.round(v*255)).join(',')+',.36)';ctx.fillRect(r.x*w,r.y*h,r.w*w,r.h*h)}
 else if(m.type==='ink'){ctx.strokeStyle=markColor(m);ctx.lineWidth=Math.max(2,w/300);ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();m.points.forEach((p,i)=>i?ctx.lineTo(p.x*w,p.y*h):ctx.moveTo(p.x*w,p.y*h));ctx.stroke()}
 else if(m.type==='image'){let r=m.rect,img=new Image();img.onload=()=>ctx.drawImage(img,r.x*w,r.y*h,r.w*w,r.h*h);img.src=m.data}
 ctx.restore();
}
function repaintCanvas(c,d,n,live){
 const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
 for(const m of d.edits||[])if(m.page===n)paintMark(ctx,m,c.width,c.height);
 if(live)paintMark(ctx,live,c.width,c.height);
}
async function drawLayer(el,d){
 if(!el.isConnected||d.kind!=='pdf'||!el.clientWidth)return;
 let c=el.querySelector('canvas.inklayer');if(!c){c=document.createElement('canvas');c.className='inklayer';el.append(c)}
 const n=+el.dataset.n,ratio=Math.min(2,devicePixelRatio||1);
 c.width=Math.max(1,Math.round(el.clientWidth*ratio));c.height=Math.max(1,Math.round(el.clientHeight*ratio));
 repaintCanvas(c,d,n);
 let live=null,start=null;
 c.onpointerdown=async e=>{
  if(!inkTool||d!==active)return;e.preventDefault();let p=pointIn(c,e),mode=inkTool;
  if(mode==='text'||mode==='note'){
   const text=await askText(mode==='note'?L('ملاحظة','Note'):L('إضافة نص','Add text'));if(!text||d!==active)return;
   const page=await d.pdf.getPage(n),base=page.getViewport({scale:1});const img=makeTextImage(text,mode==='note');
   let rw=Math.min(1-p.x,img.width/base.width),rh=Math.min(1-p.y,img.height/base.height);
   if(rw>.01&&rh>.01){
    const m={page:n,type:'image',text,note:mode==='note',textWidth:img.width,textHeight:img.height,data:img.data,rect:{x:p.x,y:p.y,w:rw,h:rh}};
    addMark(d,m);selectItems(d,n,[m]);setInk('select');notify(L('اسحب النص لتحريكه أو اضغط مرتين لتعديله.','Drag to move the text or double-click to edit it.'));
   }else setInk(null);return
  }
  if(mode==='sign'&&signatureImage){
   const page=await d.pdf.getPage(n),base=page.getViewport({scale:1});let rw=Math.min(150/base.width,1-p.x),rh=Math.min((150*signatureImage.ratio)/base.height,1-p.y);
   addMark(d,{page:n,type:'image',data:signatureImage.data,rect:{x:p.x,y:p.y,w:rw,h:rh}});setInk(null);return
  }
  c.setPointerCapture(e.pointerId);start=p;
  live=mode==='highlight'?{page:n,type:'highlight',color:highlightColor,rect:rectOf(p,p)}:{page:n,type:'ink',color:penColor,points:[p]};
 };
 c.onpointermove=e=>{if(!live||!start)return;let p=pointIn(c,e);if(live.type==='highlight')live.rect=rectOf(start,p);else live.points.push(p);repaintCanvas(c,d,n,live)};
 c.onpointerup=c.onpointercancel=e=>{if(!live)return;const mark=live;live=null;start=null;if(mark.type==='ink'?mark.points.length>1:mark.rect.w>.002&&mark.rect.h>.002)addMark(d,mark);else repaintCanvas(c,d,n)};
}
async function redrawAll(){if(active?.kind!=='pdf')return;for(const el of pageNodes)if(el.dataset.paint==='done')await drawLayer(el,active)}
function addMark(d,m){d.edits||=[];d.edits.push(m);d.redo=[];refreshChrome();redrawAll()}
function makeTextImage(text,note){
 const c=document.createElement('canvas'),ctx=c.getContext('2d'),size=16,scale=3;
 ctx.font=`${size}px "Segoe UI", Tahoma, Arial`;const lines=text.split('\n').slice(0,12),width=Math.min(420,Math.max(30,...lines.map(t=>ctx.measureText(t).width)))+12,height=lines.length*22+10;
 c.width=width*scale;c.height=height*scale;ctx.scale(scale,scale);ctx.font=`${size}px "Segoe UI", Tahoma, Arial`;ctx.textBaseline='top';
 if(note){ctx.fillStyle='#fff0a8';ctx.fillRect(0,0,width,height)}
 ctx.fillStyle=note?'#44320a':'#2455aa';ctx.direction=/[\u0600-\u06ff]/.test(text)?'rtl':'ltr';ctx.textAlign=ctx.direction==='rtl'?'right':'left';
 lines.forEach((t,i)=>ctx.fillText(t,ctx.direction==='rtl'?width-6:6,5+i*22,width-12));
 return {data:c.toDataURL('image/png'),width,height};
}
function askText(title,initial=''){
 return new Promise(resolve=>{
  toolDialog(title,`<textarea id="toolText" placeholder="${L('اكتب هنا','Type here')}"></textarea>`+actions(`<button class="primary" id="textApply">${L('إضافة','Add')}</button>`));
  $('toolText').value=initial;$('toolText').focus();$('textApply').onclick=()=>{const t=$('toolText').value.trim();closeModal();resolve(t)};
  $('modal').querySelector('[data-dismiss]').onclick=()=>{closeModal();resolve(null)};
  const watch=new MutationObserver(()=>{if($('modalback').hidden){watch.disconnect();resolve(null)}});watch.observe($('modalback'),{attributes:true,attributeFilter:['hidden']});
 });
}
function annotationMenu(){
 toolDialog(L('أدوات التعليق','Annotation tools'),`<div class="toolMenu">
 <button class="tool" data-ink="highlight">${ti('highlight')}${L('تمييز منطقة','Highlight area')}</button>
 <button class="tool" data-ink="ink">${ti('ink')}${L('قلم حر','Freehand pen')}</button>
 <button class="tool" data-ink="note">${ti('note')}${L('ملاحظة','Note')}</button>
 <button class="tool" data-ink="text">${ti('text')}${L('إضافة نص','Add text')}</button></div>
 <div class="toolMenu"><button class="tool" id="annotationShapes">${ti('shapes')}${L('أشكال هندسية','Geometric shapes')}</button><button class="tool" id="annotationSelect">${ti('selection')}${L('تحديد وتحريك','Select and move')}</button></div>
 <div class="colorControls"><label>${L('لون القلم','Pen color')} <input id="penColor" type="color" value="${penColor}"></label><label>${L('لون الهايلايتر','Highlighter color')} <input id="highColor" type="color" value="${highlightColor}"></label></div>
 <p>${L('اختر أداة ثم اسحب أو انقر على الصفحة. احفظ نسخة لتثبيت التعليقات.','Choose a tool, then drag or click on the page. Save a copy to keep your changes.')}</p>`+actions());
 $('penColor').oninput=e=>penColor=e.target.value;$('highColor').oninput=e=>highlightColor=e.target.value;
 $('annotationShapes').onclick=()=>shapeMenu();$('annotationSelect').onclick=()=>selectionMenu();
 $('modal').querySelectorAll('[data-ink]').forEach(b=>b.onclick=()=>{closeModal();setInk(b.dataset.ink);notify(L('استخدم الأداة على الصفحة. Esc للإلغاء.','Use the tool on the page. Press Esc to cancel.'))});
}
function signaturePad(){
 toolDialog(L('إنشاء توقيع مرسوم','Draw a signature'),`<p>${L('ارسم توقيعك داخل المساحة ثم اختر استخدام التوقيع.','Draw your signature, then select Use signature.')}</p><canvas id="signpad" class="signpad" width="900" height="320"></canvas>`+actions(`<button class="tool" id="clearSign">${L('مسح','Clear')}</button><button class="primary" id="useSign">${L('استخدام التوقيع','Use signature')}</button>`));
 const c=$('signpad'),ctx=c.getContext('2d');let down=false,marked=false;
 function xy(e){let r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]}
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);down=true;let [x,y]=xy(e);ctx.beginPath();ctx.moveTo(x,y);ctx.strokeStyle='#214998';ctx.lineWidth=4;ctx.lineCap='round'};
 c.onpointermove=e=>{if(!down)return;let [x,y]=xy(e);ctx.lineTo(x,y);ctx.stroke();marked=true};
 c.onpointerup=c.onpointercancel=()=>down=false;
 $('clearSign').onclick=()=>{ctx.clearRect(0,0,c.width,c.height);marked=false};
 $('useSign').onclick=()=>{if(!marked){notify(L('ارسم التوقيع أولًا','Draw a signature first'));return}signatureImage={data:c.toDataURL('image/png'),ratio:c.height/c.width};closeModal();setInk('sign');notify(L('انقر موضع التوقيع على الصفحة','Click where you want the signature'))};
}
function undoMark(redo){
 if(active?.kind!=='pdf')return;let a=active;a.edits||=[];a.redo||=[];let from=redo?a.redo:a.edits,to=redo?a.edits:a.redo;if(from.length)to.push(from.pop());refreshChrome();redrawAll();
}
function placeImage(page,img,vp,r){
 const bl=vp.convertToPdfPoint(r.x*vp.width,(r.y+r.h)*vp.height);
 const br=vp.convertToPdfPoint((r.x+r.w)*vp.width,(r.y+r.h)*vp.height);
 const tl=vp.convertToPdfPoint(r.x*vp.width,r.y*vp.height);
 const width=Math.hypot(br[0]-bl[0],br[1]-bl[1]),height=Math.hypot(tl[0]-bl[0],tl[1]-bl[1]);
 const angle=Math.atan2(br[1]-bl[1],br[0]-bl[0])*180/Math.PI;
 page.drawImage(img,{x:bl[0],y:bl[1],width,height,rotate:PDFLib.degrees(angle)});
}
async function makePdf(d){
 await toolLib();const bytes=await d.file.arrayBuffer();
 let out;
 try{out=await PDFLib.PDFDocument.load(bytes)}catch(e){throw Error(L('لا يمكن تعديل ملف محمي أو غير مدعوم. جرّب فك الحماية أولًا.','This PDF cannot be edited. Unlock it first if it is protected.'))}
 for(const m of d.edits||[]){
  const page=out.getPage(m.page-1),p=await d.pdf.getPage(m.page),vp=p.getViewport({scale:1});
  if(m.type==='shape'){const img=await out.embedPng(shapePng(m,vp));placeImage(page,img,vp,m.rect)}
  else if(m.type==='image'){const img=await out.embedPng(m.data);placeImage(page,img,vp,m.rect)}
  else if(m.type==='ink'){
   for(let i=1;i<m.points.length;i++){let a=m.points[i-1],b=m.points[i],p1=vp.convertToPdfPoint(a.x*vp.width,a.y*vp.height),p2=vp.convertToPdfPoint(b.x*vp.width,b.y*vp.height);
    page.drawLine({start:{x:p1[0],y:p1[1]},end:{x:p2[0],y:p2[1]},thickness:2,color:PDFLib.rgb(...colorParts(markColor(m)))})}
  }else if(m.type==='highlight'){
   let r=m.rect,bl=vp.convertToPdfPoint(r.x*vp.width,(r.y+r.h)*vp.height),br=vp.convertToPdfPoint((r.x+r.w)*vp.width,(r.y+r.h)*vp.height),tl=vp.convertToPdfPoint(r.x*vp.width,r.y*vp.height);
   page.drawRectangle({x:bl[0],y:bl[1],width:Math.hypot(br[0]-bl[0],br[1]-bl[1]),height:Math.hypot(tl[0]-bl[0],tl[1]-bl[1]),rotate:PDFLib.degrees(Math.atan2(br[1]-bl[1],br[0]-bl[0])*180/Math.PI),color:PDFLib.rgb(...colorParts(markColor(m))),opacity:.36});
  }
 }
 return out;
}
async function exportCopy(){
 if(active?.kind!=='pdf')return;const d=active;notify(L('جارٍ تجهيز النسخة…','Preparing copy…'));
 const out=await makePdf(d);saveBytes(await out.save(),d.name.replace(/\.pdf$/i,'')+'-copy.pdf');
}
function choosePdf(){
 return new Promise(resolve=>{let el=document.createElement('input');el.type='file';el.accept='.pdf,application/pdf';el.onchange=()=>resolve(el.files[0]||null);el.oncancel=()=>resolve(null);el.click()});
}
function pageManager(){
 const d=active;if(d?.kind!=='pdf')return;
 const rows=Array.from({length:d.pdf.numPages},(_,i)=>({index:i,keep:true,rotation:0})),extra=[];
 toolDialog(L('تنظيم الصفحات','Organize pages'),`<p>${L('حدد الصفحات المطلوبة، وغيّر ترتيبها أو اتجاهها. يمكن إضافة ملف PDF آخر في نهاية النسخة.','Select pages, reorder or rotate them. You can append another PDF to the copy.')}</p><div class="pageList" id="pageList"></div><div id="extraList"></div>`+actions(`<button class="tool" id="appendPdf">${L('إضافة PDF','Append PDF')}</button><button class="primary" id="organizeSave">${L('حفظ الصفحات المحددة','Save selected pages')}</button>`));
 function draw(){
  $('pageList').innerHTML=rows.map((r,i)=>`<div class="pageRow"><input type="checkbox" data-keep="${i}" ${r.keep?'checked':''} aria-label="${L('تضمين الصفحة','Include page')}"><span>${L('صفحة','Page')} ${r.index+1} · ${r.rotation}°</span><button class="tool" data-act="rotate" data-i="${i}" title="${L('تدوير','Rotate')}">↻</button><button class="tool" data-act="up" data-i="${i}" ${i===0?'disabled':''}>↑</button><button class="tool" data-act="down" data-i="${i}" ${i===rows.length-1?'disabled':''}>↓</button></div>`).join('');
  $('extraList').textContent=extra.length?L('ملفات مضافة · ','Files appended · ')+extra.length:'';
 }
 draw();$('pageList').onchange=e=>{if(e.target.dataset.keep!==undefined)rows[+e.target.dataset.keep].keep=e.target.checked};
 $('pageList').onclick=e=>{let b=e.target.closest('[data-act]');if(!b)return;let i=+b.dataset.i,a=b.dataset.act;if(a==='rotate')rows[i].rotation=(rows[i].rotation+90)%360;else{let j=i+(a==='up'?-1:1);if(j>=0&&j<rows.length)[rows[i],rows[j]]=[rows[j],rows[i]]}draw()};
 $('appendPdf').onclick=async()=>{let f=await choosePdf();if(f){extra.push(f);draw()}};
 $('organizeSave').onclick=async()=>{try{
  const selected=rows.filter(r=>r.keep);if(!selected.length&&!extra.length){notify(L('اختر صفحة واحدة على الأقل','Select at least one page'));return}
  const src=await makePdf(d),out=await PDFLib.PDFDocument.create(),copies=await out.copyPages(src,selected.map(r=>r.index));
  copies.forEach((p,i)=>{p.setRotation(PDFLib.degrees((p.getRotation().angle+selected[i].rotation)%360));out.addPage(p)});
  for(const f of extra){let other=await PDFLib.PDFDocument.load(await f.arrayBuffer());for(const p of await out.copyPages(other,other.getPageIndices()))out.addPage(p)}
  closeModal();saveBytes(await out.save(),d.name.replace(/\.pdf$/i,'')+'-organized.pdf');
 }catch(e){notifyError(e)}};
}
async function composite(d,n,scale=2){
 const p=await d.pdf.getPage(n),vp=p.getViewport({scale}),c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
 if(c.width*c.height>24000000)throw Error(L('الصفحة كبيرة جدًا للتحويل بهذه الدقة','Page is too large at this resolution'));
 const ctx=c.getContext('2d');await p.render({canvasContext:ctx,viewport:vp}).promise;
 for(const m of d.edits||[])if(m.page===n){
  if(m.type==='image'){let im=new Image();im.src=m.data;await im.decode();let r=m.rect;ctx.drawImage(im,r.x*c.width,r.y*c.height,r.w*c.width,r.h*c.height)}
  else paintMark(ctx,m,c.width,c.height);
 }
 return c;
}
const originalPrint=$('print').onclick;
$('print').onclick=async()=>{
 if(active?.kind!=='pdf'||!active.edits?.length)return originalPrint();
 const d=active,root=document.createElement('div');root.id='printroot';document.body.append(root);
 try{
  notify(L('جارٍ تجهيز صفحات الطباعة…','Preparing print pages…'));
  for(let n=1;n<=d.pdf.numPages;n++){const c=await composite(d,n,1.5),im=document.createElement('img');im.src=c.toDataURL('image/png');im.style.cssText='display:block;max-width:100%;max-height:98vh;margin:auto;break-after:page';root.append(im);c.width=c.height=1}
  await Promise.all([...root.querySelectorAll('img')].map(im=>im.decode()));$('toast').hidden=true;document.body.classList.add('printing');window.print();
 }catch(e){root.remove();document.body.classList.remove('printing');notifyError(e)}
};
function convertMenu(){
 toolDialog(L('تحويل PDF','Convert PDF'),`<div class="toolMenu"><button class="tool" id="toPng">${L('الصفحة الحالية إلى PNG','Current page to PNG')}</button><button class="tool" id="toText">${L('نص المستند إلى TXT','Document text to TXT')}</button></div>`+actions());
 $('toPng').onclick=async()=>{try{const d=active,n=d.page,c=await composite(d,n,2),blob=await new Promise(r=>c.toBlob(r,'image/png'));closeModal();saveBytes(new Uint8Array(await blob.arrayBuffer()),stem()+'-p'+n+'.png')}catch(e){notifyError(e)}};
 $('toText').onclick=async()=>{try{const d=active,parts=[];for(let n=1;n<=d.pdf.numPages;n++){let p=await d.pdf.getPage(n),t=await p.getTextContent();parts.push(t.items.map(x=>x.str||'').join(' '))}closeModal();saveBytes(new TextEncoder().encode(parts.join('\n\n')),stem()+'.txt')}catch(e){notifyError(e)}};
}
function protectionMenu(){
 toolDialog(L('حماية PDF','PDF protection'),`<p>${L('التشفير يستخدم كلمة مرور لفتح الملف. احفظ كلمة المرور في مكان آمن.','Encryption requires a password to open the file. Keep the password somewhere safe.')}</p>
 <div class="settingsrow"><label>${L('العملية','Operation')}</label><select id="secMode"><option value="lock">${L('تشفير','Encrypt')}</option><option value="unlock">${L('فك التشفير','Decrypt')}</option></select></div>
 <input id="secPass" type="password" autocomplete="new-password" placeholder="${L('كلمة المرور','Password')}">
 <input id="secConfirm" type="password" autocomplete="new-password" placeholder="${L('تأكيد كلمة المرور','Confirm password')}">`+actions(`<button class="primary" id="secApply">${L('إنشاء نسخة','Create copy')}</button>`));
 $('secMode').onchange=()=>$('secConfirm').hidden=$('secMode').value==='unlock';
 $('secApply').onclick=async()=>{try{
  let mode=$('secMode').value,password=$('secPass').value;if(!password||(mode==='lock'&&password!==$('secConfirm').value)){notify(L('تحقق من كلمة المرور وتأكيدها','Check the password and confirmation'));return}
  const d=active,bytes=d.edits?.length?await (await makePdf(d)).save():new Uint8Array(await d.file.arrayBuffer());
  bridge.postMessage({type:'pdfSecurity',mode,password,data:toB64(bytes),name:stem()+(mode==='lock'?'-protected':'-unlocked')+'.pdf'});closeModal();notify(L('جارٍ تجهيز الملف…','Preparing file…'));
 }catch(e){notifyError(e)}};
}
let tessPromise=null;
async function getTesseract(){
 if(!tessPromise)tessPromise=loadScript(toolAssets.tess).then(()=>Tesseract);
 return tessPromise;
}
async function ocrPage(){
 const d=active;if(d?.kind!=='pdf')return;const n=d.page;
 toolDialog(L('التعرف على النص OCR','Text recognition · OCR'),`<p>${L('استخراج النص من الصفحة الحالية محليًا.','Recognize text on the current page locally.')}</p>
 <div class="settingsrow"><label>${L('لغة المستند','Document language')}</label><select id="ocrLang"><option value="eng+ara">${L('عربي وإنجليزي','Arabic + English')}</option><option value="ara">${L('عربي','Arabic')}</option><option value="eng">${L('إنجليزي','English')}</option></select></div>
 <div id="ocrStatus"></div><textarea id="ocrText" hidden></textarea>`+actions(`<button class="primary" id="ocrRun">${L('بدء التعرف','Recognize')}</button><button class="tool" id="ocrSave" hidden>${L('حفظ TXT','Save TXT')}</button>`));
 let worker=null,workerURL=null,coreURL=null,cancelled=false;
 const watch=new MutationObserver(()=>{if($('modalback').hidden){cancelled=true;watch.disconnect();worker?.terminate();if(workerURL)URL.revokeObjectURL(workerURL);if(coreURL)URL.revokeObjectURL(coreURL)}});
 watch.observe($('modalback'),{attributes:true,attributeFilter:['hidden']});
 $('ocrRun').onclick=async()=>{try{
  $('ocrRun').disabled=true;$('ocrStatus').textContent=L('جارٍ التحضير…','Preparing…');
  const T=await getTesseract(),canvas=await composite(d,n,2.5);if(cancelled)return;
  coreURL=blobURL(toolAssets.core,'text/javascript');
  const models=JSON.stringify({eng:toolAssets.eng,ara:toolAssets.ara});
  const pre=`const __prismModels=${models};const __prismFetch=self.fetch.bind(self);self.fetch=(url,...args)=>{const m=String(url).match(/\\/(eng|ara)\\.traineddata\\.gz(?:$|[?#])/);if(m)return Promise.resolve(new Response(Uint8Array.from(atob(__prismModels[m[1]]),c=>c.charCodeAt(0))));return __prismFetch(url,...args)};\n`;
  workerURL=URL.createObjectURL(new Blob([pre,fromB64(toolAssets.worker)],{type:'text/javascript'}));
  worker=await T.createWorker($('ocrLang').value,1,{workerPath:workerURL,workerBlobURL:false,corePath:coreURL+'#core.js',langPath:'https://prismread.local/ocr',cacheMethod:'none',
   logger:m=>{if(!cancelled&&$('ocrStatus'))$('ocrStatus').textContent=m.status+' · '+Math.round((m.progress||0)*100)+'%'}});
  if(cancelled){await worker.terminate();return}
  const result=await worker.recognize(canvas);if(cancelled)return;
  $('ocrText').hidden=false;$('ocrText').value=result.data.text;$('ocrStatus').textContent=L('اكتمل التعرف','Recognition complete');$('ocrSave').hidden=false;
  $('ocrSave').onclick=()=>saveBytes(new TextEncoder().encode($('ocrText').value),stem()+'-ocr-p'+n+'.txt');
 }catch(e){if(!cancelled){notifyError(e);$('ocrStatus').textContent=e.message||String(e)}}finally{if(worker){try{await worker.terminate()}catch{}worker=null}if(workerURL)URL.revokeObjectURL(workerURL);if(coreURL)URL.revokeObjectURL(coreURL);if(!cancelled)$('ocrRun').disabled=false}};
}
ribbon.onclick=e=>{
 const b=e.target.closest('[data-tool]');if(!b||b.disabled||active?.kind!=='pdf')return;
 switch(b.dataset.tool){
  case 'annotate':annotationMenu();break;
  case 'shapes':shapeMenu();break;case 'selection':selectionMenu();break;
  case 'text':setInk(inkTool==='text'?null:'text');notify(L('انقر على الصفحة لإضافة نص','Click the page to add text'));break;
  case 'pages':pageManager();break;case 'sign':signaturePad();break;
  case 'convert':convertMenu();break;case 'ocr':ocrPage();break;case 'protect':protectionMenu();break;
  case 'undo':undoMark(false);break;case 'redo':undoMark(true);break;
  case 'save':exportCopy().catch(notifyError);break;
  case 'more':{
   const hidden=[...ribbon.querySelectorAll('[data-tool]')].filter(x=>x.dataset.tool!=='more'&&getComputedStyle(x).display==='none');
   toolDialog(L('المزيد من الأدوات','More tools'),'<div class="toolMenu">'+hidden.map(x=>`<button class="tool" data-open-tool="${x.dataset.tool}">${esc(x.title)}</button>`).join('')+'</div>'+actions());
   $('modal').querySelectorAll('[data-open-tool]').forEach(x=>x.onclick=()=>{let id=x.dataset.openTool;closeModal();ribbon.querySelector('[data-tool="'+id+'"]')?.click()});break
  }
 }
};
function settingsContent(){
 const tabs=[['general','عام','General'],['support','الدعم','Support'],['about','حول البرنامج','About'],['terms','شروط الاستخدام','Terms'],['privacy','سياسة الخصوصية','Privacy']];
 let body='';
 if(settingsTab==='general'){
  body=`<h3>${L('توزيع الواجهة','Interface layout')}</h3><div class="settingsgrid">${[['A','مساحة زجاجية','Glass Workspace'],['B','ألواح الاستوديو','Studio Panels'],['C','لوحة الأدوات','Command Deck']].map(([id,ar,en])=>`<button class="layoutchoice ${prefs.layout===id?'selected':''}" data-layout-choice="${id}"><div class="miniLayout ${id.toLowerCase()}"><i></i><i></i><i></i></div>${id} · ${L(ar,en)}</button>`).join('')}</div>
  <h3>${L('الثيمات','Themes')}</h3><div class="themechoices">${paletteButtons()}</div>
  <div class="settingLine"><label>${L('لغة الواجهة','Interface language')}</label><select id="langSetting"><option value="system">${L('حسب النظام','System default')}</option><option value="ar">العربية</option><option value="en">English</option></select></div>
  <div class="settingLine"><label>${L('عرض صفحات PDF','PDF page layout')}</label><select id="modeSetting"><option value="vertical">${L('تمرير رأسي','Vertical scrolling')}</option><option value="horizontal">${L('تمرير أفقي','Horizontal scrolling')}</option><option value="single">${L('صفحة واحدة','Single page')}</option></select></div>
  <div class="settingLine"><label>${L('خلفية عرض PDF','PDF canvas background')}</label><select id="bgSetting"><option value="theme">${L('حسب الثيم','Theme')}</option><option value="light">${L('رمادي فاتح','Light gray')}</option><option value="gray">${L('رمادي','Gray')}</option><option value="black">${L('داكن','Dark')}</option></select></div>
  <div class="settingLine"><label>${L('ملاءمة العرض الافتراضية','Default fit')}</label><select id="fitSetting"><option value="width">${L('عرض الصفحة','Page width')}</option><option value="page">${L('الصفحة كاملة','Whole page')}</option></select></div>
  <div class="settingLine"><label>${L('القائمة الجانبية','Sidebar')}</label><select id="sideSetting"><option value="open">${L('مفتوحة','Open')}</option><option value="closed">${L('مطوية','Collapsed')}</option></select></div>`;
 }else if(settingsTab==='about'){
  body=`<div class="policyText"><h2>PrismRead Studio</h2><p>Version 1.3.1</p><p>© ${new Date().getFullYear()} Omar Kassim. ${L('جميع الحقوق محفوظة.','All rights reserved.')}</p><p>Developed By Omar Kassim</p><p>${L('يتضمن البرنامج مكونات مفتوحة المصدر مثل PDF.js وpdf-lib وTesseract.js وqpdf.','Includes open-source components including PDF.js, pdf-lib, Tesseract.js and qpdf.')}</p><button class="tool" id="licensesOpen">${L('عرض التراخيص','View licenses')}</button></div>`;
 }else if(settingsTab==='privacy'){
  body=`<div class="policyText"><h3>${L('سياسة الخصوصية','Privacy policy')}</h3><p>${L('تُعرض المستندات وتُعالج أدوات PDF وOCR محليًا على جهازك. لا يرسل البرنامج محتوى المستندات إلى خدمة معالجة سحابية.','Documents, PDF tools and OCR run locally on your device. The app does not send document contents to a cloud processing service.')}</p><p>${L('تُحفظ تفضيلات الواجهة وبيانات WebView2 في مجلد PrismRead Data أو مجلد بيانات المستخدم عند تعذر الكتابة. قد تتصل صفحات HTML التي تفتحها بالإنترنت وفقًا لمحتواها. رابط LinkedIn يفتح موقعًا خارجيًا.','Preferences and WebView2 data are stored in PrismRead Data, or in user application data if that folder is not writable. HTML pages you open may access the internet. LinkedIn opens an external site.')}</p><p>${L('قد يعالج محرك WebView2 بيانات تشغيل وفق سياسات Microsoft.','The WebView2 runtime may process diagnostic data under Microsoft policies.')}</p></div>`;
 }else if(settingsTab==='terms'){
  body=`<div class="policyText"><h3>${L('شروط الاستخدام','Terms of use')}</h3><p>${L('استخدم البرنامج لمعالجة الملفات التي تملك حق استخدامها. راجع النسخ المصدّرة قبل الاعتماد عليها، واحتفظ بنسخة من الملفات الأصلية.','Use the app only with files you have permission to process. Review exported copies before relying on them and keep your originals.')}</p><p>${L('تُقدّم أدوات القراءة والتحويل والتعرف على النص كما هي. قد تختلف النتائج بحسب الملف وجودته. تخضع المكونات الخارجية لتراخيصها.','Reading, conversion and OCR tools are provided as is. Results depend on the file and its quality. Third-party components remain subject to their licenses.')}</p></div>`;
 }else{
  body=`<div class="policyText"><h3>${L('الدعم','Support')}</h3><p>${L('استخدم رابط LinkedIn للتواصل مع المطور.','Use LinkedIn to contact the developer.')}</p><button class="tool" id="supportLink">LinkedIn ↗</button><p>${L('لحفظ التعليقات والتوقيع، اختر حفظ نسخة. أدوات التعليق ترسم على النسخة المصدرة.','Use Save copy to keep annotations and drawn signatures. Marks are flattened into the exported PDF.')}</p></div>`;
 }
 toolDialog(L('الإعدادات','Settings'),`<div class="settingsTabs">${tabs.map(([id,ar,en])=>`<button data-settings-tab="${id}" class="${settingsTab===id?'on':''}">${L(ar,en)}</button>`).join('')}</div>${body}`+actions(), 'settingsWindow');
 $('modal').querySelectorAll('[data-settings-tab]').forEach(b=>b.onclick=()=>{settingsTab=b.dataset.settingsTab;settingsContent()});
 if(settingsTab==='general'){
  $('langSetting').value=prefs.language;$('modeSetting').value=prefs.pdfMode||'vertical';$('sideSetting').value=(prefs.layout==='C'?!document.body.classList.contains('showSide'):document.body.classList.contains('sideCollapsed'))?'closed':'open';
  $('bgSetting').value=prefs.pdfBackground||'theme';$('fitSetting').value=prefs.defaultFit||'width';
  $('bgSetting').onchange=e=>{prefs.pdfBackground=e.target.value;document.body.dataset.pdfBg=prefs.pdfBackground;savePrefs()};
  $('fitSetting').onchange=e=>{prefs.defaultFit=e.target.value;savePrefs()};
  $('langSetting').onchange=e=>{prefs.language=e.target.value;applyPrefs();settingsContent()};
  $('modeSetting').onchange=e=>{prefs.pdfMode=e.target.value;savePrefs();applyPdfMode();if(active?.kind==='pdf')goPage(active.page)};
  $('sideSetting').onchange=e=>{if(prefs.layout==='C'){document.body.classList.remove('sideCollapsed');document.body.classList.toggle('showSide',e.target.value==='open')}else document.body.classList.toggle('sideCollapsed',e.target.value==='closed');try{localStorage.setItem('prism-side',e.target.value)}catch{}resizeReader()};
  $('modal').querySelectorAll('[data-layout-choice]').forEach(b=>b.onclick=()=>{prefs.layoutThemes[prefs.layout]=prefs.theme;prefs.layout=b.dataset.layoutChoice;prefs.theme=prefs.layoutThemes[prefs.layout]||({A:'purple',B:'gold',C:'navy'}[prefs.layout]);document.body.classList.remove('showSide');applyPrefs();settingsContent();resizeReader()});
  $('modal').querySelectorAll('[data-palette]').forEach(b=>b.onclick=()=>chooseTheme(b.dataset.palette));
 }
 if($('supportLink'))$('supportLink').onclick=()=>bridge?.postMessage({type:'external'});
 if($('licensesOpen'))$('licensesOpen').onclick=()=>{toolDialog(L('التراخيص','Licenses'),'<p>PDF.js · Apache 2.0<br>pdf-lib · MIT<br>Tesseract.js and Tesseract.js Core · Apache 2.0<br>qpdf · Apache 2.0<br>Mammoth · BSD-2-Clause<br>DOMPurify · Apache 2.0 / MPL 2.0<br>SheetJS Community Edition · Apache 2.0</p><pre style="white-space:pre-wrap">'+esc(JSON.parse($('licenses').textContent))+'</pre>'+actions())};
 if(active?.nativePath)bridge?.postMessage({type:'htmlHide'});
}
settings=()=>{settingsTab='general';settingsContent()};
$('settings').onclick=settings;$('theme').onclick=settings;$('railSettings').onclick=settings;
document.body.dataset.pdfBg=prefs.pdfBackground||'theme';
applyPdfMode();updateRibbon();
