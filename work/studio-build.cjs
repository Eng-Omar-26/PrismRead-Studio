const fs=require('fs'),path=require('path'),root=__dirname;
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let html=fs.readFileSync(path.join(root,'../outputs/Nadir Reader.html'),'utf8');
const logo='data:image/png;base64,'+fs.readFileSync(path.join(root,'logo-256.png')).toString('base64');
const icon=(id)=>'<svg class="ico"><use href="#i-'+id+'"/></svg>';
html=html.replaceAll('Nadir Reader','PrismRead Studio').replaceAll('NADIR READER','PRISMREAD STUDIO');
// Keep the WebView2-provided window.chrome object intact.
html=html.replace(/\bchrome\(/g,'refreshChrome(');
html=html.replace("const has=!!active;","document.body.dataset.docKind=active?.kind||'';const has=!!active;");
html=html.replace("extraFind.className='tool'","extraFind.className='tool extraFind'");
html=html.replace(/(<button class="ghosttop" id="theme"[^>]*>)[\s\S]*?(<\/button>)/,'$1<svg class="ico" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4 2 2 0 0 1 1-4h2a3 3 0 0 0 3-3 9 9 0 0 0-9-7z"/><path d="M7 10h.1M10 6h.1M15 7h.1"/></svg>$2');
html=html.replace(/<header class="top">[\s\S]*?<\/header>/, `<header class="top"><div class="brand"><div class="mark"><img src="${logo}" alt="OK"></div><div><div class="brandname">PrismRead Studio</div><small>مساحة قراءة المستندات</small></div></div><div class="topactions"><button class="ghosttop" id="theme" title="المظهر" aria-label="المظهر">${icon('fit')}</button><button class="ghosttop" id="settings" title="الإعدادات" aria-label="الإعدادات"><svg class="ico" viewBox="0 0 24 24"><path d="m10 3-.7 2.3-2 .9-2.1-1.1-2 3.4 1.8 1.7-.2 2.2-1.8 1.7 2 3.4 2.3-.8 1.9 1.1.8 2.2h4l.8-2.2 1.9-1.1 2.3.8 2-3.4-1.8-1.7-.2-2.2 1.8-1.7-2-3.4-2.1 1.1-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/></svg></button><button class="ghosttop" id="help" title="المساعدة" aria-label="المساعدة">${icon('help')}</button><button class="topbutton" id="open">${icon('open')}فتح ملف</button></div></header>`);
html=html.replace('<div class="workspace">',`<div class="workspace"><nav class="rail"><button class="tool" id="railFiles" title="عرض الملفات">${icon('open')}</button><button class="tool" id="railSearch" title="بحث داخل المستند">${icon('search')}</button><button class="tool" id="railSettings" title="الإعدادات">${icon('fit')}</button></nav>`);
html=html.replace('<div class="viewport" id="viewport">',`<div id="nativeNav" hidden><button class="tool" id="htmlBack" title="السابق">←</button><button class="tool" id="htmlForward" title="التالي في المتصفح">→</button><button class="tool" id="htmlReload" title="إعادة التحميل">↻</button><span class="address" id="nativeAddress"></span></div><div class="viewport" id="viewport">`);
html=html.replace('</main></div></div>',`</main></div><footer class="studiofooter"><div class="footerpal"></div><div class="credit"><span>Developed By Omar Kassim</span><a class="footlink" href="https://www.linkedin.com/in/omar-kassim-7b6672442/"><span class="linkedin">in</span>LinkedIn</a></div></footer></div>`);
html=html.replace('function selectDoc(d){','function selectDoc(d){window.chrome?.webview?.postMessage({type:"htmlHide"});if($("nativeNav"))$("nativeNav").hidden=true;');
html=html.replace('let d={id:++serial,name:file.name,kind,zoom:1,page:1,file};','let d={id:++serial,name:file.name,kind,zoom:1,page:1,file,nativePath:file.__nativePath||null};');
html=html.replace('function renderOther(d){','function renderOther(d){if(d.kind==="html"&&d.nativePath&&window.showNativeHtml){window.showNativeHtml(d);return}');
html=html.replace('function closeDoc(id){let i=', 'function closeDoc(id){let i=');
html=html.replace('docs.splice(i,1);if(d===active)', 'docs.splice(i,1);if(d.nativePath)window.chrome?.webview?.postMessage({type:"htmlClose",path:d.nativePath});if(d===active)');
html=html.replace("if(e==='pdf')return 'pdf';","if(['jpg','jpeg','png','ico'].includes(e))return 'image';if(e==='pdf')return 'pdf';");
html=html.replace("else if(kind==='doc')","else if(kind==='image'){d.frame=await imageFrame(file);d.frames=[d.frame]}\n else if(kind==='doc')");
html=html.replace("docs.splice(i,1);","docs.splice(i,1);");
html=html.replace('</head>','<style>'+read('studio.css')+'</style></head>');
html=html.replace('</body></html>','<script>'+read('studio.js')+'</script></body></html>');
if(fs.existsSync(path.join(root,'pdf-tools.js'))){
 const b64=p=>fs.readFileSync(path.join(root,p)).toString('base64');
 const assets={
  pdf:b64('pdf-lib/package/dist/pdf-lib.min.js'),
  tess:b64('tesseract/package/dist/tesseract.min.js'),
  worker:b64('tesseract/package/dist/worker.min.js'),
  core:b64('tesseract-core/package/tesseract-core-lstm.wasm.js'),
  eng:b64('eng/package/4.0.0_best_int/eng.traineddata.gz'),
  ara:b64('ara/package/4.0.0_best_int/ara.traineddata.gz'),
  zip:b64('jszip/package/dist/jszip.min.js')
 };
 html=html.replace("script-src 'unsafe-inline' blob:","script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:");
 html=html.replace("Math.min(1,Math.max(.35,($('viewport').clientWidth-48)/(base.width*4/3)))","Math.min(3,Math.max(.35,($('viewport').clientWidth-26)/(base.width*4/3)))");
 html=html.replace("scrollFrame=0;if(active?.kind!=='pdf'","scrollFrame=0;if(window.prismPdfView?.mode!=='vertical')return;if(active?.kind!=='pdf'");
 html=html.replace('</head>','<style>'+read('pdf-tools.css')+'</style></head>');
 html=html.replace('<div class="brand">','<div class="brand"><button class="ghosttop" id="hamburger" title="القائمة الجانبية" aria-label="القائمة الجانبية">☰</button>');
 html=html.replace('</body></html>','<script id="toolAssets" type="application/json">'+JSON.stringify(assets)+'</script><script>'+read('pdf-tools.js')+'</script></body></html>');
 html=html.replace('</head>','<style>'+read('extra-tools.css')+'</style></head>');
 html=html.replace('</body></html>','<script>'+read('extra-tools.js')+'</script></body></html>');
 html=html.replace('</head>','<style>'+read('annotation-edit.css')+'</style></head>');
 html=html.replace('</body></html>','<script>'+read('annotation-edit.js')+'</script></body></html>');
}
fs.writeFileSync(path.join(root,'studio.html'),html);
const pngs=[256,128,64,48,32,16].map(n=>[n,fs.readFileSync(path.join(root,'icon-'+n+'.png'))]);
const head=Buffer.alloc(6+16*pngs.length);head.writeUInt16LE(1,2);head.writeUInt16LE(pngs.length,4);let off=head.length;
pngs.forEach(([n,b],i)=>{let k=6+i*16;head[k]=n===256?0:n;head[k+1]=head[k];head.writeUInt16LE(1,k+4);head.writeUInt16LE(32,k+6);head.writeUInt32LE(b.length,k+8);head.writeUInt32LE(off,k+12);off+=b.length});
fs.writeFileSync(path.join(root,'studio.ico'),Buffer.concat([head,...pngs.map(x=>x[1])]));
console.log('Studio UI and icon built');
