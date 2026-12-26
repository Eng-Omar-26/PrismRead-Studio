const bridge=window.chrome?.webview;
const palettes=[
 ['purple','#b36cff','#7130b5','Amethyst','جمشت'],
 ['navy','#65a0ff','#2455a8','Sapphire','ياقوت أزرق'],
 ['ruby','#ff747e','#ad273d','Ruby','ياقوت أحمر'],
 ['gold','#efb746','#a76814','Gold','ذهبي'],
 ['emerald','#42d9a0','#138159','Emerald','زمردي'],
 ['bronze','#d79a6c','#955b36','Bronze','برونزي'],
 ['ivory','#cab48a','#8a7650','Ivory','عاجي'],
 ['cyan','#40d9e8','#127c96','Cyan','سماوي'],
 ['rose','#f08fc9','#9c397d','Rose','وردي'],
 ['graphite','#aebdce','#546679','Graphite','جرافيت']
];
const dictionary={
 'مساحة قراءة المستندات':'Document reading workspace','فتح ملف':'Open file','تبديل المظهر':'Change appearance','المساعدة':'Help','مستكشف الملفات':'File explorer','الملفات محلية وآمنة':'Files stay on your device','وضع محلي آمن':'Local workspace','تُفتح الملفات داخل جهازك':'Files open on this device','ستظهر ملفاتك المفتوحة هنا لتتنقل بينها بسهولة.':'Your open files will appear here.','الملفات المفتوحة':'Open files','الصفحات':'Pages','الصفحة الرئيسية':'Home','الصفحة السابقة':'Previous page','الصفحة التالية':'Next page','رقم الصفحة':'Page number','بحث داخل المستند':'Find in document','بحث Ctrl+F':'Find Ctrl+F','إغلاق البحث':'Close search','النتيجة السابقة':'Previous result','النتيجة التالية':'Next result','تصغير':'Zoom out','تكبير':'Zoom in','ملاءمة العرض':'Fit width','طباعة':'Print','جاهز لفتح ملف':'Ready to open a file','كل مستنداتك في مكان واحد':'All your documents in one place','افتح ملفات PDF وWord وExcel وصفحات HTML في مساحة قراءة واحدة. اسحب ملفاتك إلى هنا أو اخترها من جهازك.':'Read PDF, Word, Excel and HTML in one workspace. Drop files here or choose them from your device.','اختيار ملفات':'Choose files','أو اسحب الملفات وأفلتها في أي مكان':'Or drag and drop files anywhere','ابحث داخل المستند…':'Find in document…','إغلاق':'Close','دليل القارئ':'Reader guide','فتح ملفات':'Open files','البحث':'Find','تكبير / تصغير':'Zoom in / out','الصفحة التالية / السابقة':'Next / previous page','إغلاق التبويب':'Close tab','تم':'Done','تراخيص المكتبات':'Library licenses','إلغاء':'Cancel','ملف PDF محمي':'Password-protected PDF','كلمة المرور غير صحيحة. حاول مجددًا.':'Incorrect password. Try again.','أدخل كلمة المرور لفتح الملف.':'Enter the password to open this file.','جارٍ تجهيز الصفحات…':'Preparing pages…','الصفوف السابقة':'Previous rows','التالية':'Next','أعمدة سابقة':'Previous columns','أعمدة تالية':'Next columns','ورقة فارغة':'Empty sheet','لا توجد أوراق في المصنف.':'This workbook has no sheets.','لا نتائج':'No results','صفحات':'Pages','أوراق':'Sheets','صفحة':'Page','فتح':'Open','أفلت الملفات هنا لفتحها':'Drop files here to open','جارٍ تجهيز صفحات الطباعة…':'Preparing print pages…','صيغة غير مدعومة:':'Unsupported format:','تعذر فتح':'Could not open','تعذر تهيئة القارئ':'Could not initialize reader','تعذر عرض الصفحة':'Could not render page','تعذر تجهيز الطباعة':'Could not prepare printing','محلي':'Local','النص':'Text',
 'الإعدادات':'Settings','توزيع الواجهة':'Interface layout','الثيمات':'Themes','اللغة':'Language','حسب النظام':'System default','العربية':'Arabic','الإنجليزية':'English','زجاج بنفسجي':'Glass Workspace','استوديو ذهبي':'Studio Panels','لوحة الأدوات':'Command Deck','إغلاق الإعدادات':'Close settings','السابق':'Back','التالي في المتصفح':'Forward','إعادة التحميل':'Reload','الملفات':'Files','المظهر':'Appearance','عرض الملفات':'Show files','فتح الملف في المتصفح الداخلي':'Internal HTML browser','الصفحة السابقة في المتصفح':'Browser back'
};
Object.assign(dictionary,{
 'افتح الملفات من زر فتح ملف أو اسحبها إلى النافذة. تُقرأ الملفات محليًا داخل المتصفح.':'Open files with the Open file button or drag them into the window. Documents are read locally.',
 'يدعم PDF وDOCX وXLSX وXLS وODS وCSV وHTML والملفات النصية. ملفات Word القديمة بصيغة DOC تحتاج إلى تحويلها إلى DOCX أولًا. البحث في PDF يعتمد على وجود نص داخل الصفحة.':'Supports PDF, DOCX, XLSX, XLS, ODS, CSV, HTML and text files. Older DOC files must be converted to DOCX. PDF search requires text in the page.',
 'فتح الملف في المتصفح الداخلي…':'Opening in the internal browser…',
 'تبديل العربية والإنجليزية':'Switch Arabic and English',
 'زجاج بنفسجي':'Glass Workspace','استوديو ذهبي':'Studio Panels','لوحة الأدوات':'Command Deck'
});
const keys=Object.keys(dictionary).sort((a,b)=>b.length-a.length);
const originalText=new WeakMap(),originalAttrs=new WeakMap();
let prefs={layout:'A',theme:'purple',language:'system',layoutThemes:{A:'purple',B:'gold',C:'navy'}};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('prismread-prefs')||'{}'))}catch{}
prefs.layoutThemes||={A:'purple',B:'gold',C:'navy'};
let systemLang='en';try{systemLang=localStorage.getItem('prismread-system-language')||navigator.language||'en'}catch{}
function language(){return prefs.language==='system'?(/^ar/i.test(systemLang)?'ar':'en'):prefs.language}
function translate(s){if(language()==='ar')return s;let out=s;for(const k of keys)if(out.includes(k))out=out.split(k).join(dictionary[k]);return out}
function localize(root){
 if(root.nodeType===1&&['SCRIPT','STYLE','PRE','CODE'].includes(root.tagName))return;
 const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
 while(n=walk.nextNode()){if(n.parentElement?.closest('script,style,pre,code,.readerDoc,.pdfpage,.sheetwrap,#licenseText'))continue;let rec=originalText.get(n);if(!rec||n.data!==rec.last){rec={source:n.data,last:n.data};originalText.set(n,rec)}let val=translate(rec.source);if(n.data!==val)n.data=val;rec.last=val}
 if(root.nodeType===1){for(const el of [root,...root.querySelectorAll('[title],[placeholder],[aria-label]')]){let rec=originalAttrs.get(el)||{};for(const attr of ['title','placeholder','aria-label']){if(!el.hasAttribute(attr))continue;let v=el.getAttribute(attr);if(!rec[attr]||v!==rec[attr].last)rec[attr]={source:v,last:v};let t=translate(rec[attr].source);if(v!==t)el.setAttribute(attr,t);rec[attr].last=t}originalAttrs.set(el,rec)}}
}
function savePrefs(){try{localStorage.setItem('prismread-prefs',JSON.stringify(prefs))}catch{}}
function applyPrefs(){
 const p=palettes.find(x=>x[0]===prefs.theme)||palettes[0];
 document.body.dataset.layout=['A','B','C'].includes(prefs.layout)?prefs.layout:'A';
 document.body.style.setProperty('--accent',p[1]);document.body.style.setProperty('--accent2',p[2]);
 document.documentElement.lang=language();document.documentElement.dir=language()==='ar'?'rtl':'ltr';
 document.querySelectorAll('[data-palette]').forEach(b=>{b.classList.toggle('selected',b.dataset.palette===p[0]);b.setAttribute('aria-pressed',String(b.dataset.palette===p[0]))});
 localize(document.body);savePrefs();scheduleNativeBounds();
}
function chooseTheme(t){prefs.theme=t;prefs.layoutThemes[prefs.layout]=t;applyPrefs()}
function paletteButtons(){return palettes.map(([id,c,_,en,ar])=>`<button class="swatch ${prefs.theme===id?'selected':''}" data-palette="${id}" style="--sw:${c}" title="${language()==='ar'?ar:en}" aria-label="${language()==='ar'?ar:en}"></button>`).join('')}
function settings(){
 const labels=['زجاج بنفسجي','استوديو ذهبي','لوحة الأدوات'];
 modal(`<h2>الإعدادات</h2><h3>توزيع الواجهة</h3><div class="settingsgrid">${['A','B','C'].map((v,i)=>`<button class="layoutchoice ${prefs.layout===v?'selected':''}" data-layout-choice="${v}"><div class="miniLayout ${v.toLowerCase()}"><i></i><i></i><i></i></div><b>${v}</b> · ${labels[i]}</button>`).join('')}</div><h3>الثيمات</h3><div class="themechoices">${paletteButtons()}</div><div class="settingsrow"><label for="languageChoice">اللغة</label><select id="languageChoice"><option value="system">حسب النظام</option><option value="ar">العربية</option><option value="en">الإنجليزية</option></select></div><button class="primary" id="settingsDone">إغلاق الإعدادات</button>`);
 $('languageChoice').value=prefs.language;
 $('languageChoice').onchange=e=>{prefs.language=e.target.value;applyPrefs();settings()};
 $('settingsDone').onclick=closeModal;
 $('modal').querySelectorAll('[data-layout-choice]').forEach(b=>b.onclick=()=>{prefs.layoutThemes[prefs.layout]=prefs.theme;prefs.layout=b.dataset.layoutChoice;prefs.theme=prefs.layoutThemes[prefs.layout]||({A:'purple',B:'gold',C:'navy'}[prefs.layout]);document.body.classList.remove('showSide');applyPrefs();settings()});
 $('modal').querySelectorAll('[data-palette]').forEach(b=>b.onclick=()=>chooseTheme(b.dataset.palette));
 localize($('modal'));if(active?.nativePath)bridge?.postMessage({type:'htmlHide'});
}
$('settings').onclick=settings;$('theme').onclick=settings;
$('modal').addEventListener('click',e=>{if(e.target.closest('#settingsDone'))closeModal()});
const paletteFoot=document.querySelector('.footerpal');paletteFoot.innerHTML='<span>الثيمات</span>'+paletteButtons();
paletteFoot.onclick=e=>{let b=e.target.closest('[data-palette]');if(b)chooseTheme(b.dataset.palette)};
document.querySelector('.footlink').onclick=e=>{if(bridge){e.preventDefault();bridge.postMessage({type:'external'})}};
$('railFiles').onclick=()=>document.body.classList.toggle('showSide');$('railSettings').onclick=settings;
$('railSearch').onclick=()=>{if(active)showSearch()};
let boundsFrame=0;
function scheduleNativeBounds(){if(boundsFrame)return;boundsFrame=requestAnimationFrame(()=>{boundsFrame=0;syncNativeBounds()})}
function syncNativeBounds(){
 if(!bridge||!active?.nativePath||!$('modalback').hidden||$('nativeNav').hidden)return;
 const r=$('viewport').getBoundingClientRect();
 bridge.postMessage({type:'htmlShow',path:active.nativePath,rect:{x:r.x,y:r.y,w:r.width,h:r.height},dpi:window.devicePixelRatio||1});
}
window.showNativeHtml=d=>{
 $('viewport').innerHTML='<div class="message">فتح الملف في المتصفح الداخلي…</div>';
 $('nativeNav').hidden=false;$('nativeAddress').textContent=d.nativePath;scheduleNativeBounds();
};
for(const [id,cmd] of [['htmlBack','back'],['htmlForward','forward'],['htmlReload','reload']])$(id).onclick=()=>bridge?.postMessage({type:'htmlCommand',command:cmd,path:active?.nativePath});
const readerSearch=runSearch,readerStep=stepHit;
runSearch=async()=>{if(active?.nativePath&&bridge){bridge.postMessage({type:'htmlCommand',command:'find',path:active.nativePath,query:$('query').value.trim()});return}return readerSearch()};
stepHit=dir=>{if(active?.nativePath&&bridge){bridge.postMessage({type:'htmlCommand',command:'find',path:active.nativePath,query:$('query').value.trim(),backward:dir<0});return}return readerStep(dir)};
if(bridge){
 $('open').onclick=()=>bridge.postMessage({type:'pick'});
 pick=()=>bridge.postMessage({type:'pick'});
 bridge.addEventListener('message',async e=>{
  const m=e.data;if(!m||typeof m!=='object')return;
  if(m.type==='files'){
   const files=m.files.map(f=>{const data=Uint8Array.from(atob(f.data),c=>c.charCodeAt(0)),file=new File([data],f.name);if(f.path)Object.defineProperty(file,'__nativePath',{value:f.path});return file});
   await openFiles(files);
  }else if(m.type==='systemLanguage'){systemLang=m.language;try{localStorage.setItem('prismread-system-language',systemLang)}catch{}applyPrefs()}
  else if(m.type==='htmlState'&&active?.nativePath===m.path)$('nativeAddress').textContent=m.url;
  else if(m.type==='htmlFind'&&active?.nativePath===m.path)$('matches').textContent=m.found?'✓':($('query').value?translate('لا نتائج'):'');
  else if(m.type==='error')notify(m.message);
 });
 bridge.postMessage({type:'ready'});
}
window.addEventListener('resize',scheduleNativeBounds);
new ResizeObserver(scheduleNativeBounds).observe($('viewport'));
new MutationObserver(()=>{if($('modalback').hidden){if(active?.nativePath)scheduleNativeBounds()}else if(active?.nativePath)bridge?.postMessage({type:'htmlHide'})}).observe($('modalback'),{attributes:true,attributeFilter:['hidden']});
let locPending=false;
new MutationObserver(ms=>{if(locPending)return;locPending=true;queueMicrotask(()=>{locPending=false;for(const m of ms){if(m.type==='characterData'){if(m.target.parentElement)localize(m.target.parentElement)}else if(m.type==='childList'){for(const n of m.addedNodes){if(n.nodeType===1)localize(n);else if(n.nodeType===3&&n.parentElement)localize(n.parentElement)}}}})}).observe(document.body,{subtree:true,childList:true,characterData:true});
applyPrefs();
