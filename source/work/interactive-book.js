// PrismRead interactive book. All document processing stays on the device.
const bookLabels=(ar,en)=>language()==='ar'?ar:en;
const bookStore=new WeakMap();
let bookSession=null;
function bookKey(d){return 'prism-lesson:'+d.name+':'+d.file.size}
function bookLessons(d){
 if(!bookStore.has(d)){
  let v={};try{v=JSON.parse(localStorage.getItem(bookKey(d))||'{}')}catch{}
  bookStore.set(d,v);
 }
 return bookStore.get(d);
}
function storeLessons(d){try{localStorage.setItem(bookKey(d),JSON.stringify(bookLessons(d)))}catch{}}
async function saveUpgradeBlob(blob,name){
 if(typeof savePhoneBlob==='function')return savePhoneBlob(blob,name);
 saveBytes(new Uint8Array(await blob.arrayBuffer()),name);
}
function bookButton(text,fn,cls='prismAction'){
 const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.onclick=fn;return b;
}
function bookNode(tag,cls,text){const n=document.createElement(tag);n.className=cls||'';if(text!=null)n.textContent=text;return n}
function openInteractiveBook(d){
 if(d?.kind!=='pdf'||bookSession)return;
 const t=bookLabels,root=bookNode('section','prismBook');root.dir=language()==='ar'?'rtl':'ltr';
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',t('الكتاب التفاعلي','Interactive book'));
 const top=bookNode('header','prismBookBar'),title=bookNode('strong','prismBookTitle',d.name);
 const stage=bookNode('div','prismBookStage'),paper=bookNode('div','prismBookPaper');
 const side=bookNode('aside','prismBookSide'),bottom=bookNode('footer','prismBookBar');
 const content=bookNode('div','prismBookContent');content.append(stage,side);stage.append(paper);side.hidden=true;
 const counter=bookNode('output','prismBookCounter');counter.setAttribute('aria-live','polite');
 const slider=document.createElement('input');slider.type='range';slider.min=1;slider.max=d.pdf.numPages;slider.setAttribute('aria-label',t('الصفحة','Page'));
 let n=Math.max(1,d.page||1),zoom=1,rtl=language()==='ar',job=null,serial=0,closed=false,outline=null,resizeTimer=0,exporting=false;
 const session={root,close};bookSession=session;
 function close(){
  closed=true;serial++;try{job?.cancel()}catch{}clearTimeout(resizeTimer);
  window.removeEventListener('resize',resize);document.removeEventListener('keydown',key,true);
  root.remove();bookSession=null;document.body.classList.remove('prismOverlayOpen');
 }
 function go(p){n=Math.max(1,Math.min(d.pdf.numPages,Math.round(p)));zoom=1;render()}
 const prev=bookButton(t('السابق','Previous'),()=>go(n-1));
 const next=bookButton(t('التالي','Next'),()=>go(n+1));
 function key(e){
  if(e.target.closest('input,textarea,select,dialog')||root.querySelector('.prismQuizEditor'))return;
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(n+((e.key==='ArrowRight')!==rtl?1:-1))}
  else if(e.key==='Home'){e.preventDefault();go(1)}
  else if(e.key==='End'){e.preventDefault();go(d.pdf.numPages)}
 }
 async function render(){
  const token=++serial;try{job?.cancel()}catch{}job=null;
  counter.textContent=n+' / '+d.pdf.numPages;slider.value=n;prev.disabled=n===1;next.disabled=n===d.pdf.numPages;
  paper.replaceChildren(bookNode('div','prismBookLoading',t('جارٍ تجهيز الصفحة…','Preparing page…')));
  try{
   const page=await d.pdf.getPage(n);if(closed||token!==serial)return;
   const base=page.getViewport({scale:1}),r=stage.getBoundingClientRect();
   const fit=Math.max(.1,Math.min((r.width-28)/base.width,(r.height-28)/base.height));
   const cssScale=fit*zoom,scale=Math.min(cssScale*(devicePixelRatio||1),Math.sqrt(6000000/(base.width*base.height)));
   const vp=page.getViewport({scale}),c=document.createElement('canvas');
   c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
   const task=page.render({canvasContext:c.getContext('2d'),viewport:vp});job=task;await task.promise;
   if(closed||token!==serial)return;
   const sheet=bookNode('div','prismBookSheet');sheet.style.width=base.width*cssScale+'px';sheet.style.height=base.height*cssScale+'px';
   c.setAttribute('aria-label',t('صفحة ','Page ')+n);sheet.append(c);paper.replaceChildren(sheet);
   paper.classList.remove('prismTurn');void paper.offsetWidth;paper.classList.add('prismTurn');
   const lesson=bookLessons(d)[n];if(lesson?.question)showQuiz(sheet,lesson);
   // Preserve internal PDF navigation links on the rendered page.
   const annotations=await page.getAnnotations({intent:'display'});if(closed||token!==serial)return;
   const norm=page.getViewport({scale:1});
   for(const a of annotations){
    if(a.subtype!=='Link'||!a.dest||!a.rect)continue;
    const box=norm.convertToViewportRectangle(a.rect),x=Math.min(box[0],box[2]),y=Math.min(box[1],box[3]);
    const link=bookButton(t('انتقال','Go to page'),async()=>{
     try{const dest=typeof a.dest==='string'?await d.pdf.getDestination(a.dest):a.dest;
      const idx=typeof dest?.[0]==='number'?dest[0]:await d.pdf.getPageIndex(dest[0]);go(idx+1);
     }catch{}
    },'prismPdfLink');
    Object.assign(link.style,{left:x/base.width*100+'%',top:y/base.height*100+'%',width:Math.abs(box[2]-box[0])/base.width*100+'%',height:Math.abs(box[3]-box[1])/base.height*100+'%'});
    sheet.append(link);
   }
  }catch(e){if(!closed&&token===serial&&e?.name!=='RenderingCancelledException')paper.replaceChildren(bookNode('p','',e.message))}
 }
 function showQuiz(sheet,lesson){
  const q=bookNode('div','prismQuiz');q.append(bookNode('strong','',lesson.question));
  const result=bookNode('p','');result.setAttribute('aria-live','polite');
  lesson.answers.forEach((a,i)=>q.append(bookButton(a,()=>{
   result.textContent=(i===lesson.correct?t('إجابة صحيحة! ','Correct! '):t('حاول مرة أخرى. ','Try again. '))+(i===lesson.correct?(lesson.explanation||''):'');
  })));
  q.append(result);root.append(q);q.append(bookButton(t('إغلاق السؤال','Close question'),()=>q.remove()));
 }
 function editQuiz(){
  const old=bookLessons(d)[n]||{},form=bookNode('form','prismQuizEditor');
  form.append(bookNode('h3','',t('نشاط الصفحة ','Page activity ')+n));
  const field=(label,value,multi=false)=>{
   const l=bookNode('label','',label),i=document.createElement(multi?'textarea':'input');i.value=value||'';l.append(i);form.append(l);return i;
  };
  const question=field(t('السؤال','Question'),old.question,true);question.required=true;
  const answers=Array.from({length:4},(_,i)=>field(t('الإجابة ','Answer ')+(i+1),old.answers?.[i]));
  answers[0].required=answers[1].required=true;
  const label=bookNode('label','',t('الإجابة الصحيحة','Correct answer')),correct=document.createElement('select');
  for(let i=0;i<4;i++){const o=document.createElement('option');o.value=i;o.textContent=String(i+1);correct.append(o)}
  correct.value=old.correct||0;label.append(correct);form.append(label);
  const explanation=field(t('تفسير الإجابة','Explanation'),old.explanation,true);
  const error=bookNode('p','prismError');form.append(error);
  const submit=bookNode('button','prismAction',t('حفظ النشاط','Save activity'));submit.type='submit';form.append(submit);
  form.append(bookButton(t('إلغاء','Cancel'),()=>form.remove()));
  if(old.question)form.append(bookButton(t('حذف النشاط','Remove activity'),()=>{delete bookLessons(d)[n];storeLessons(d);form.remove();root.querySelectorAll('.prismQuiz').forEach(x=>x.remove());render()}));
  form.onsubmit=e=>{
   e.preventDefault();const a=answers.map(x=>x.value.trim()),idx=+correct.value;
   if(!a[idx]){error.textContent=t('اختر إجابة مكتوبة.','Choose a filled answer.');return}
   const kept=a.map((v,i)=>({v,i})).filter(x=>x.v);
   bookLessons(d)[n]={question:question.value.trim(),answers:kept.map(x=>x.v),correct:kept.findIndex(x=>x.i===idx),explanation:explanation.value.trim()};
   storeLessons(d);form.remove();render();
  };
  root.querySelectorAll('.prismQuiz').forEach(x=>x.remove());root.append(form);question.focus();
 }
 async function contents(){
  side.hidden=!side.hidden;if(side.hidden)return;
  side.replaceChildren(bookNode('h3','',t('المحتويات','Contents')));
  if(outline===null){try{outline=await d.pdf.getOutline()||[]}catch{outline=[]}}
  async function add(items,depth=0){
   for(const item of items){
    const b=bookButton(item.title||'',async()=>{
     try{const dest=typeof item.dest==='string'?await d.pdf.getDestination(item.dest):item.dest;
      const idx=typeof dest?.[0]==='number'?dest[0]:await d.pdf.getPageIndex(dest[0]);go(idx+1);side.hidden=true;
     }catch{}
    });b.style.paddingInlineStart=(10+depth*12)+'px';side.append(b);if(item.items?.length)await add(item.items,depth+1);
   }
  }
  await add(outline);
  side.append(bookNode('h4','',t('الصفحات','Pages')));
  for(let i=1;i<=d.pdf.numPages;i++)side.append(bookButton(t('صفحة ','Page ')+i,()=>{go(i);side.hidden=true}));
 }
 async function exportBook(){
  if(exporting)return;exporting=true;const progress=bookNode('div','prismExport');
  const status=bookNode('strong','');let cancel=false;progress.append(status,bookButton(t('إلغاء','Cancel'),()=>{cancel=true}));root.append(progress);
  try{
   const pages=[];
   for(let i=1;i<=d.pdf.numPages;i++){
    if(cancel||closed)throw Error(t('أُلغي التصدير','Export cancelled'));
    status.textContent=t('تجهيز الصفحة ','Preparing page ')+i+' / '+d.pdf.numPages;
    const p=await d.pdf.getPage(i),base=p.getViewport({scale:1});
    const vp=p.getViewport({scale:Math.min(2,1800/Math.max(base.width,base.height))});
    const c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
    await p.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
    pages.push({image:c.toDataURL('image/jpeg',.92),lesson:bookLessons(d)[i]||null});c.width=c.height=1;
    await new Promise(r=>setTimeout(r,0));
   }
   const payload=JSON.stringify({title:d.name,pages,rtl,arabic:language()==='ar'}).replace(/</g,'\\u003c');
   const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PrismRead Interactive Book</title><style>'+standaloneBookCss+'</style></head><body><main id="reader"></main><script>('+standaloneBookApp.toString()+')('+payload+')</script></body></html>';
   await saveUpgradeBlob(new Blob([html],{type:'text/html;charset=utf-8'}),d.name.replace(/\.pdf$/i,'')+'-Interactive-Book.html');
  }catch(e){if(!closed)status.textContent=e.message}
  finally{exporting=false;setTimeout(()=>progress.remove(),1200)}
 }
 top.append(title,bookButton(t('المحتويات','Contents'),contents),
  bookButton(t('إضافة سؤال','Edit question'),editQuiz),
  bookButton(t('اتجاه القراءة','Reading direction'),()=>{rtl=!rtl;root.dir=rtl?'rtl':'ltr'}),
  bookButton(t('تصدير الكتاب','Export book'),exportBook),
  bookButton(t('إغلاق','Close'),close));
 bottom.append(prev,slider,counter,next,bookButton('−',()=>{zoom=Math.max(1,zoom/1.3);render()}),
  bookButton('+',()=>{zoom=Math.min(4,zoom*1.3);render()}));
 slider.oninput=()=>go(+slider.value);
 let touch=null;stage.addEventListener('touchstart',e=>{if(zoom===1&&e.touches.length===1)touch=e.touches[0].clientX},{passive:true});
 stage.addEventListener('touchend',e=>{if(touch===null)return;const dx=e.changedTouches[0].clientX-touch;touch=null;if(Math.abs(dx)>65)go(n+((dx<0)!==rtl?1:-1))},{passive:true});
 function resize(){clearTimeout(resizeTimer);resizeTimer=setTimeout(render,150)}
 root.append(top,content,bottom);document.body.append(root);document.body.classList.add('prismOverlayOpen');
 document.addEventListener('keydown',key,true);window.addEventListener('resize',resize);render();
}
const standaloneBookCss='*{box-sizing:border-box}body{margin:0;background:#151329;color:#f4edff;font:16px system-ui}main{height:100dvh;display:flex;flex-direction:column}header,footer{display:flex;align-items:center;justify-content:center;gap:12px;padding:12px;flex-wrap:wrap;background:#282040}article{flex:1;min-height:0;display:grid;place-items:center;overflow:auto;padding:12px}img{max-width:100%;max-height:100%;object-fit:contain;box-shadow:0 8px 30px #0008}button{background:#45336b;color:white;border:1px solid #7966a3;border-radius:10px;padding:9px 14px;cursor:pointer}button:disabled{opacity:.4}aside{position:fixed;inset:15% 8%;margin:auto;max-width:480px;height:fit-content;max-height:75%;overflow:auto;background:#30264b;padding:20px;border-radius:16px;box-shadow:0 0 0 100vmax #0008}aside button{display:block;width:100%;margin:8px 0}input{max-width:40vw}';
function standaloneBookApp(data){
 const ar=data.arabic,t=(a,b)=>ar?a:b,root=document.getElementById('reader');root.dir=data.rtl?'rtl':'ltr';
 let n=0,rtl=data.rtl;
 const node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
 const btn=(text,fn)=>{const e=node('button',text);e.onclick=fn;return e};
 const header=node('header'),article=node('article'),footer=node('footer'),img=node('img'),count=node('span'),range=node('input');
 range.type='range';range.min=0;range.max=data.pages.length-1;article.append(img);
 const prev=btn(t('السابق','Previous'),()=>go(n-1)),next=btn(t('التالي','Next'),()=>go(n+1));
 function go(i){n=Math.max(0,Math.min(data.pages.length-1,i));img.src=data.pages[n].image;img.alt=t('صفحة ','Page ')+(n+1);count.textContent=(n+1)+' / '+data.pages.length;range.value=n;prev.disabled=!n;next.disabled=n===data.pages.length-1;root.querySelector('aside')?.remove()}
 header.append(node('strong',data.title),btn(t('السؤال','Question'),()=>{
  const l=data.pages[n].lesson;if(!l){count.textContent=t('لا يوجد سؤال لهذه الصفحة','No question on this page');return}
  const a=node('aside'),result=node('p');a.append(node('h3',l.question));
  l.answers.forEach((s,i)=>a.append(btn(s,()=>{result.textContent=i===l.correct?t('صحيح! ','Correct! ')+(l.explanation||''):t('حاول مرة أخرى','Try again')})));
  a.append(result,btn(t('إغلاق','Close'),()=>a.remove()));root.append(a);
 }),btn(t('اتجاه القراءة','Reading direction'),()=>{rtl=!rtl;root.dir=rtl?'rtl':'ltr'}));
 range.oninput=()=>go(+range.value);footer.append(prev,range,count,next);root.append(header,article,footer);
 document.addEventListener('keydown',e=>{if(e.key==='ArrowRight')go(n+(rtl?-1:1));if(e.key==='ArrowLeft')go(n+(rtl?1:-1));if(e.key==='Escape')root.querySelector('aside')?.remove()});
 let x=null;article.addEventListener('touchstart',e=>x=e.touches[0].clientX,{passive:true});
 article.addEventListener('touchend',e=>{if(x!==null){const dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>60)go(n+((dx<0)!==rtl?1:-1));x=null}},{passive:true});go(0);
}
