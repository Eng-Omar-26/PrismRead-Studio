// Embedded presentation editor and slideshow, shared by desktop and mobile.
let prismPptEditor=null,prismPptShow=null,prismPptOwner=null,pptLoadToken=0;
function disposePpt(){
 pptLoadToken++;
 if(prismPptShow){prismPptShow.viewer?.destroy();prismPptShow.root.remove();prismPptShow=null}
 if(prismPptEditor){
  if(prismPptOwner)prismPptOwner.presentation=prismPptEditor.document;
  prismPptEditor.destroy();prismPptEditor=null;prismPptOwner=null;
 }
}
async function showPresentationEditor(d){
 const token=++pptLoadToken,view=$('viewport');view.replaceChildren();
 const bar=bookNode('div','prismPptBar'),host=bookNode('div','prismPptHost');
 const status=bookNode('output','',bookLabels('جارٍ فتح العرض…','Opening presentation…'));
 status.dir='ltr';
 const home=bookButton(bookLabels('الصفحة الرئيسية','Home'),()=>selectDoc(null));
 const tools=bookButton(bookLabels('أدوات التحرير','Edit tools'),()=>{
  const toolbar=host.querySelector('.pptxjs-editor-toolbar');
  if(toolbar){toolbar.hidden=!toolbar.hidden;tools.setAttribute('aria-expanded',String(!toolbar.hidden))}
 });
 const save=bookButton(bookLabels('حفظ نسخة PPTX','Save PPTX copy'),async()=>{
  try{
   if(!prismPptEditor)return;
   const blob=prismPptEditor.exportPptx();
   await saveUpgradeBlob(blob,d.name.replace(/\.(pptx|pptm)$/i,'')+'-edited.pptx');
  }catch(e){notifyError(e)}
 });
 const present=bookButton(bookLabels('عرض الشرائح','Slide show'),()=>presentPpt(d));
 const prev=bookButton(bookLabels('السابق','Previous'),()=>{const ed=prismPptEditor;if(ed)ed.goToSlide(Math.max(0,ed.currentSlide-1))});
 const next=bookButton(bookLabels('التالي','Next'),()=>{const ed=prismPptEditor;if(ed)ed.goToSlide(Math.min(ed.document.slideCount-1,ed.currentSlide+1))});
 const continuous=bookButton(bookLabels('عرض متصل','Continuous view'),()=>readPpt(d));
 bar.append(home,tools,save,present,continuous,prev,status,next);view.append(bar,host);
 save.disabled=present.disabled=prev.disabled=next.disabled=true;
 try{
  if(!window.PPTXjs?.PptxEditor)throw Error('PPTX editor unavailable');
  const ed=new PPTXjs.PptxEditor(host,{dir:language()==='ar'?'rtl':'ltr',textDirection:'auto',thumbnails:true,toolbar:true});
  prismPptEditor=ed;prismPptOwner=d;
  // Thumbnail clones live outside the viewer. Give them the same slide styles,
  // including the presentation-specific font and shape rules.
  const thumbs=host.querySelector('.pptxjs-editor-thumbs');
  if(thumbs){thumbs.classList.add('pptxjs');thumbs.dataset.pptxjsId=ed.viewer.id}
  const toolbar=host.querySelector('.pptxjs-editor-toolbar');
  if(toolbar){
   const labels={'Undo (Ctrl+Z)':'تراجع','Redo (Ctrl+Y)':'إعادة','Add text box':'إضافة مربع نص',
    'Add shape':'إضافة شكل','Add picture':'إضافة صورة','Bold (Ctrl+B)':'عريض','Italic (Ctrl+I)':'مائل',
    'Underline (Ctrl+U)':'تسطير','Font size':'حجم الخط','Font size (pt)':'حجم الخط',
    'Text colour':'لون النص','Alignment':'المحاذاة','Fill colour':'لون التعبئة','No fill':'بلا تعبئة',
    'Bring to front':'إحضار للأمام','Send to back':'إرسال للخلف','Duplicate (Ctrl+D)':'تكرار العنصر',
    'Delete (Del)':'حذف العنصر','New slide':'شريحة جديدة','Duplicate slide':'تكرار الشريحة',
    'Move slide up':'نقل الشريحة لأعلى','Move slide down':'نقل الشريحة لأسفل',
    'Hide / show slide':'إخفاء أو إظهار الشريحة','Delete slide':'حذف الشريحة'};
   toolbar.querySelectorAll('[title]').forEach(el=>{
    const original=el.title;
    if(language()==='ar'&&labels[original]){el.title=labels[original];el.setAttribute('aria-label',labels[original])}
    if(original.startsWith('Download .'))el.hidden=true;
   });
   toolbar.hidden=innerWidth<700;tools.setAttribute('aria-expanded',String(!toolbar.hidden));
  }
  const update=()=>{const count=ed.document?.slideCount||0;status.textContent=(ed.currentSlide+1)+' / '+count;prev.disabled=ed.currentSlide<=0;next.disabled=ed.currentSlide>=count-1};
  ed.on('slidechange',update);ed.on('change',()=>{d.presentation=ed.document;update()});
  if(d.presentation)await ed.open(d.presentation);else await ed.load(d.file);
  if(token!==pptLoadToken||active!==d)return;
  d.presentation=ed.document;save.disabled=present.disabled=false;update();
 }catch(e){
  if(token!==pptLoadToken)return;
  disposePpt();host.replaceChildren(bookNode('p','',bookLabels('تعذر فتح العرض. ','Could not open presentation. ')+e.message));
 }
}
async function presentPpt(d){
 if(!prismPptEditor||prismPptShow)return;
 const root=bookNode('section','prismSlides');root.dir=language()==='ar'?'rtl':'ltr';
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
 const bar=bookNode('header','prismSlideBar'),scroll=bookNode('div','prismSlideScroll'),
  canvas=bookNode('div','prismPptZoomCanvas'),host=bookNode('div','prismShowHost'),count=bookNode('output','');
 canvas.append(host);scroll.append(canvas);
 count.dir='ltr';
 const viewer=new PPTXjs.PptxViewer(host,{mode:'slideshow',scale:'contain',keyboard:false,dir:root.dir,slideshow:{nav:false,transition:'fade'}});
 const zoom=prismPptZoom(scroll,canvas,true);
 prismPptShow={root,viewer};
 let nativeFullscreen=false,closed=false;
 const nativeToggle=()=>{
  if(window.PrismMobile?.postMessage)window.PrismMobile.postMessage({type:'presentationFullscreen',enabled:!nativeFullscreen});
  else window.chrome?.webview?.postMessage({type:'presentationFullscreen',enabled:!nativeFullscreen});
 };
 const fullscreen=async()=>{
  try{
   if(document.fullscreenElement){await document.exitFullscreen();return}
   if(nativeFullscreen){nativeToggle();nativeFullscreen=false;return}
   // Native window fullscreen keeps the navigation controls in the overlay.
   if(window.PrismMobile?.postMessage||window.chrome?.webview?.postMessage){nativeToggle();nativeFullscreen=true;return}
   if(root.requestFullscreen)await root.requestFullscreen();
  }catch(e){notifyError(e)}
 };
 const close=()=>{
  if(closed)return;closed=true;
  document.removeEventListener('keydown',key,true);
  if(document.fullscreenElement===root)document.exitFullscreen().catch(()=>{});
  if(nativeFullscreen){nativeToggle();nativeFullscreen=false}
  zoom.destroy();viewer.destroy();root.remove();prismPptShow=null;document.body.classList.remove('prismOverlayOpen');
 };
 const key=e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const actions={ArrowRight:()=>viewer.next(),ArrowDown:()=>viewer.next(),PageDown:()=>viewer.next(),
   ArrowLeft:()=>viewer.prev(),ArrowUp:()=>viewer.prev(),PageUp:()=>viewer.prev(),
   Home:()=>viewer.first(),End:()=>viewer.last(),Escape:close};
  if(actions[e.key]){e.preventDefault();e.stopImmediatePropagation();actions[e.key]()}
 };
 document.addEventListener('keydown',key,true);
 prismPptShow.close=close;
 const update=()=>{count.textContent=(viewer.currentIndex+1)+' / '+viewer.slideCount};
 bar.append(bookButton(bookLabels('إغلاق العرض','Exit show'),close),bookButton(bookLabels('السابق','Previous'),()=>viewer.prev()),count,
  bookButton(bookLabels('التالي','Next'),()=>viewer.next()),
  bookButton('−',()=>zoom.change(-.25)),bookButton('+',()=>zoom.change(.25)),
  bookButton(bookLabels('ملء الشاشة','Fullscreen'),fullscreen));
 root.append(bar,scroll);document.body.append(root);document.body.classList.add('prismOverlayOpen');
 viewer.on('slidechange',update);
 try{await viewer.load(prismPptEditor.exportPptx());viewer.goTo(prismPptEditor.currentSlide);update();root.tabIndex=-1;root.focus()}
 catch(e){close();notifyError(e)}
}
const renderOtherBeforePpt=renderOther;
renderOther=d=>{if(d.kind==='ppt'){showPresentationEditor(d);return}renderOtherBeforePpt(d)};
const selectDocBeforePpt=selectDoc;
selectDoc=d=>{
 if(bookSession)bookSession.close();
 if(prismPptRead)prismPptRead.close();
 if(prismPptEditor&&prismPptOwner!==d)disposePpt();
 selectDocBeforePpt(d);
};
if(typeof window.PrismBack==='function'){
 const backBeforePpt=window.PrismBack;
 window.PrismBack=()=>{if(prismPptShow){prismPptShow.close();return true}return backBeforePpt()};
}
const bookLaunch=bookButton('',()=>openInteractiveBook(active),'tool prismBookLaunch');
bookLaunch.hidden=true;document.querySelector('.topactions').append(bookLaunch);
const refreshBeforeBook=refreshChrome;
refreshChrome=()=>{
 refreshBeforeBook();
 bookLaunch.hidden=active?.kind!=='pdf';
 bookLaunch.textContent=bookLabels('كتاب تفاعلي','Interactive book');
 bookLaunch.title=bookLaunch.textContent;
};
refreshChrome();
