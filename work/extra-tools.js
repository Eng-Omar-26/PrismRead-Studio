// Image scanning, conversion and document export.
typeName.image='Image';
const fileStem=n=>n.replace(/\.[^.]+$/,'');
function canvasAt(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}
function cloneCanvas(c){const o=canvasAt(c.width,c.height);o.getContext('2d').drawImage(c,0,0);return o}
function blobOf(c,type='image/png',quality=.94){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Image encoding failed')),type,quality))}
async function imageFrame(file){
 const url=URL.createObjectURL(file),im=new Image();
 try{im.src=url;await im.decode();if(im.naturalWidth*im.naturalHeight>40000000)throw Error('Image exceeds 40 megapixels');
 const c=canvasAt(im.naturalWidth,im.naturalHeight);c.getContext('2d').drawImage(im,0,0);return {name:file.name,base:c,filter:'original',history:[]}}
 finally{URL.revokeObjectURL(url)}
}
function rotateCanvas(c,angle){
 const r=angle*Math.PI/180,w=Math.abs(c.width*Math.cos(r))+Math.abs(c.height*Math.sin(r)),h=Math.abs(c.width*Math.sin(r))+Math.abs(c.height*Math.cos(r));
 const o=canvasAt(w,h),x=o.getContext('2d');x.fillStyle='white';x.fillRect(0,0,o.width,o.height);x.translate(o.width/2,o.height/2);x.rotate(r);x.drawImage(c,-c.width/2,-c.height/2);return o
}
function filterCanvas(base,mode){
 const c=cloneCanvas(base);if(mode==='original')return c;
 const ctx=c.getContext('2d',{willReadFrequently:true}),im=ctx.getImageData(0,0,c.width,c.height),a=im.data;
 const hist=new Uint32Array(256);let count=0;
 for(let i=0;i<a.length;i+=4){hist[Math.round(.299*a[i]+.587*a[i+1]+.114*a[i+2])]++;count++}
 let lo=0,hi=255,k=0;while(lo<254&&(k+=hist[lo])<count*.012)lo++;k=0;while(hi>1&&(k+=hist[hi])<count*.012)hi--;
 const clamp=v=>Math.max(0,Math.min(255,v));
 let illumination=null,grid=48;
 if(mode==='magic'||mode==='shadow'){
  const small=canvasAt(grid,grid),s=small.getContext('2d');s.drawImage(c,0,0,grid,grid);
  const data=s.getImageData(0,0,grid,grid).data,lum=new Float32Array(grid*grid);
  for(let i=0;i<lum.length;i++)lum[i]=.299*data[i*4]+.587*data[i*4+1]+.114*data[i*4+2];
  illumination=new Float32Array(lum.length);
  for(let y=0;y<grid;y++)for(let x=0;x<grid;x++){
   let sum=0,n=0;for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
    let xx=Math.max(0,Math.min(grid-1,x+dx)),yy=Math.max(0,Math.min(grid-1,y+dy));sum+=lum[yy*grid+xx];n++
   }illumination[y*grid+x]=sum/n
  }
 }
 for(let i=0;i<a.length;i+=4){
  let r=a[i],g=a[i+1],b=a[i+2],y=.299*r+.587*g+.114*b;
  if(mode==='gray'){r=g=b=y}
  else if(mode==='bw'){r=g=b=y<(lo+hi)/2?0:255}
  else if(mode==='light'){r+=24;g+=24;b+=24}
  else if(mode==='enhance'||mode==='magic'||mode==='shadow'){
   const level=v=>clamp((v-lo)*255/Math.max(20,hi-lo));
   const pos=i/4,px=pos%c.width,py=Math.floor(pos/c.width),gx=px/Math.max(1,c.width-1)*(grid-1),gy=py/Math.max(1,c.height-1)*(grid-1),ix=Math.floor(gx),iy=Math.floor(gy),jx=Math.min(grid-1,ix+1),jy=Math.min(grid-1,iy+1),fx=gx-ix,fy=gy-iy;
   const local=illumination?(illumination[iy*grid+ix]*(1-fx)+illumination[iy*grid+jx]*fx)*(1-fy)+(illumination[jy*grid+ix]*(1-fx)+illumination[jy*grid+jx]*fx)*fy:245;
   const gain=Math.min(2.7,245/Math.max(65,local));
   if(mode==='magic'){let v=clamp((y*gain-125)*1.2+133);r=g=b=v}
   else if(mode==='shadow'){r=clamp(r*gain);g=clamp(g*gain);b=clamp(b*gain)}
   else {r=level(r);g=level(g);b=level(b)}
  }
  a[i]=clamp(r);a[i+1]=clamp(g);a[i+2]=clamp(b)
 }
 ctx.putImageData(im,0,0);return c
}
function rememberFrame(f){f.history.push({base:f.base,filter:f.filter});if(f.history.length>12)f.history.shift()}
function solveLinear(m){
 const n=m.length;for(let j=0;j<n;j++){let p=j;for(let i=j+1;i<n;i++)if(Math.abs(m[i][j])>Math.abs(m[p][j]))p=i;
 if(Math.abs(m[p][j])<1e-9)throw Error('Invalid crop corners');[m[j],m[p]]=[m[p],m[j]];
 const v=m[j][j];for(let k=j;k<=n;k++)m[j][k]/=v;
 for(let i=0;i<n;i++)if(i!==j){const f=m[i][j];for(let k=j;k<=n;k++)m[i][k]-=f*m[j][k]}}
 return m.map(r=>r[n])
}
function perspectiveCrop(c,pts){
 const p=pts.map(q=>[q.x*(c.width-1),q.y*(c.height-1)]),dist=(a,b)=>Math.hypot(p[a][0]-p[b][0],p[a][1]-p[b][1]);
 let w=Math.max(2,Math.round(Math.max(dist(0,1),dist(3,2)))),h=Math.max(2,Math.round(Math.max(dist(0,3),dist(1,2))));
 const scale=Math.min(1,2400/Math.max(w,h));w=Math.max(2,Math.round(w*scale));h=Math.max(2,Math.round(h*scale));
 const uv=[[0,0],[1,0],[1,1],[0,1]],m=[];
 for(let i=0;i<4;i++){let [u,v]=uv[i],[x,y]=p[i];m.push([u,v,1,0,0,0,-u*x,-v*x,x],[0,0,0,u,v,1,-u*y,-v*y,y])}
 const a=solveLinear(m),src=c.getContext('2d').getImageData(0,0,c.width,c.height).data,o=canvasAt(w,h),ctx=o.getContext('2d'),out=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let u=x/(w-1),v=y/(h-1),z=a[6]*u+a[7]*v+1,sx=Math.max(0,Math.min(c.width-1,(a[0]*u+a[1]*v+a[2])/z)),sy=Math.max(0,Math.min(c.height-1,(a[3]*u+a[4]*v+a[5])/z));
  let x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(c.width-1,x0+1),y1=Math.min(c.height-1,y0+1),dx=sx-x0,dy=sy-y0,j=(y*w+x)*4;
  for(let t=0;t<4;t++)out.data[j+t]=(1-dy)*((1-dx)*src[(y0*c.width+x0)*4+t]+dx*src[(y0*c.width+x1)*4+t])+dy*((1-dx)*src[(y1*c.width+x0)*4+t]+dx*src[(y1*c.width+x1)*4+t])
 }ctx.putImageData(out,0,0);return o
}
let cropPoints=null;
const imageFilters=[['original','الأصلي','Original'],['magic','ماجيك','Magic'],['enhance','تحسين','Enhance'],['light','تفتيح','Lighten'],['bw','أبيض وأسود','B&W'],['gray','رمادي','Grayscale'],['shadow','تقليل الظلال','Reduce shadows']];
function imageWorkspace(d){
 const f=d.frames[d.frameIndex||0],v=$('viewport');v.innerHTML='';
 const box=document.createElement('div');box.className='extraWorkspace';v.append(box);
 const b=(id,ar,en)=>'<button class="tool" data-img="'+id+'">'+L(ar,en)+'</button>';
 box.innerHTML='<div class="imageTools">'+b('scan','مسح ضوئي','Scan device')+b('add','إضافة صور','Add images')+b('left','تدوير يسار','Rotate left')+b('right','تدوير يمين','Rotate right')+b('crop','اقتصاص','Crop')+b('undo','تراجع','Undo')+b('export','تصدير','Export')+'</div>'+
 '<div class="imageFilters">'+imageFilters.map(([id,ar,en])=>'<button class="tool '+(f.filter===id?'selected':'')+'" data-filter="'+id+'">'+L(ar,en)+'</button>').join('')+'</div>'+
 '<div class="imageStage"></div><div class="imageThumbs"></div><div class="imageActions"><label>'+L('ضبط الميل','Straighten')+' <input type="range" id="straightAngle" min="-15" max="15" step=".5" value="0"></label><button class="tool" id="straightApply">'+L('تطبيق','Apply')+'</button><label><input type="checkbox" id="allFilters"> '+L('تطبيق الفلتر على الكل','Apply filter to all')+'</label></div>';
 const stage=box.querySelector('.imageStage'),shown=filterCanvas(f.base,f.filter);
 if(cropPoints){
  const wrap=document.createElement('div');wrap.className='cropWrap';wrap.append(shown);stage.append(wrap);
  cropPoints.forEach((p,i)=>{const h=document.createElement('button');h.className='cropHandle';h.style.left=p.x*100+'%';h.style.top=p.y*100+'%';wrap.append(h);
   h.onpointerdown=e=>{e.preventDefault();h.setPointerCapture(e.pointerId)};h.onpointermove=e=>{if(!h.hasPointerCapture(e.pointerId))return;const r=shown.getBoundingClientRect();p.x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));p.y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));h.style.left=p.x*100+'%';h.style.top=p.y*100+'%'};
  });
  const apply=document.createElement('button');apply.className='primary';apply.textContent=L('تطبيق الاقتصاص','Apply crop');box.querySelector('.imageTools').append(apply);
  apply.onclick=()=>{try{const next=perspectiveCrop(f.base,cropPoints);rememberFrame(f);f.base=next;cropPoints=null;imageWorkspace(d)}catch(e){notifyError(e)}};
  const cancel=document.createElement('button');cancel.className='tool';cancel.textContent=L('إلغاء الاقتصاص','Cancel crop');box.querySelector('.imageTools').append(cancel);cancel.onclick=()=>{cropPoints=null;imageWorkspace(d)};
 }else stage.append(shown);
 const thumbs=box.querySelector('.imageThumbs');d.frames.forEach((fr,i)=>{const el=document.createElement('button');el.className=i===(d.frameIndex||0)?'selected':'';const im=new Image(),small=canvasAt(100,70);small.getContext('2d').drawImage(fr.base,0,0,100,70);im.src=small.toDataURL();el.append(im);el.onclick=()=>{d.frameIndex=i;cropPoints=null;imageWorkspace(d)};thumbs.append(el)});
 box.querySelectorAll('[data-filter]').forEach(el=>el.onclick=()=>{const targets=$('allFilters').checked?d.frames:[f];targets.forEach(t=>{rememberFrame(t);t.filter=el.dataset.filter});imageWorkspace(d)});
 box.querySelectorAll('[data-img]').forEach(el=>el.onclick=async()=>{switch(el.dataset.img){
  case 'scan':bridge?.postMessage({type:'scan'});break;
  case 'add':{const files=await chooseImages();for(const file of files)try{d.frames.push(await imageFrame(file))}catch(e){notifyError(e)}imageWorkspace(d);break}
  case 'left':case 'right':rememberFrame(f);f.base=rotateCanvas(f.base,el.dataset.img==='left'?-90:90);cropPoints=null;imageWorkspace(d);break;
  case 'crop':cropPoints=[{x:.04,y:.04},{x:.96,y:.04},{x:.96,y:.96},{x:.04,y:.96}];imageWorkspace(d);break;
  case 'undo':{const prev=f.history.pop();if(prev)Object.assign(f,prev);cropPoints=null;imageWorkspace(d);break}
  case 'export':imageExport(d);break;
 }});
 $('straightApply').onclick=()=>{const a=+$('straightAngle').value;if(a){rememberFrame(f);f.base=rotateCanvas(f.base,a);imageWorkspace(d)}};
}
function chooseImages(){return new Promise(resolve=>{const el=document.createElement('input');el.type='file';el.accept='.jpg,.jpeg,.png,.ico';el.multiple=true;el.onchange=()=>resolve([...el.files]);el.oncancel=()=>resolve([]);el.click()})}
const baseRenderOther=renderOther;
renderOther=d=>{if(d.kind==='image'){imageWorkspace(d);return}baseRenderOther(d)};
async function icoBytes(c){
 const sizes=[16,32,48,64,128,256],parts=[];
 for(const n of sizes){const o=canvasAt(n,n),ctx=o.getContext('2d'),s=Math.min(n/c.width,n/c.height),w=c.width*s,h=c.height*s;ctx.drawImage(c,(n-w)/2,(n-h)/2,w,h);parts.push(new Uint8Array(await (await blobOf(o)).arrayBuffer()))}
 const head=new Uint8Array(6+16*sizes.length),v=new DataView(head.buffer);v.setUint16(2,1,true);v.setUint16(4,sizes.length,true);let off=head.length;
 sizes.forEach((n,i)=>{let p=6+16*i;head[p]=head[p+1]=n===256?0:n;v.setUint16(p+4,1,true);v.setUint16(p+6,32,true);v.setUint32(p+8,parts[i].length,true);v.setUint32(p+12,off,true);off+=parts[i].length});
 const out=new Uint8Array(off);out.set(head);off=head.length;for(const part of parts){out.set(part,off);off+=part.length}return out
}
function imageExport(d){
 toolDialog(L('تصدير الصور','Export images'),'<p>'+L('اختر صيغة الصورة الحالية أو اجمع كل الصور في PDF.','Export the current image or combine all images into a PDF.')+'</p><div class="toolMenu">'+
 ['PNG','JPG','ICO','PDF'].map(t=>'<button class="tool" data-export="'+t+'">'+t+'</button>').join('')+'</div>'+actions());
 $('modal').querySelectorAll('[data-export]').forEach(b=>b.onclick=async()=>{try{
 const t=b.dataset.export,f=d.frames[d.frameIndex||0],c=filterCanvas(f.base,f.filter);let data;
 if(t==='ICO')data=await icoBytes(c);
 else if(t==='PDF'){await toolLib();const pdf=await PDFLib.PDFDocument.create();for(const fr of d.frames){const im=filterCanvas(fr.base,fr.filter),png=await pdf.embedPng(await (await blobOf(im)).arrayBuffer()),page=pdf.addPage([595,842]),s=Math.min(555/png.width,802/png.height);page.drawImage(png,{x:(595-png.width*s)/2,y:(842-png.height*s)/2,width:png.width*s,height:png.height*s})}data=await pdf.save()}
 else{let out=c;if(t==='JPG'){out=canvasAt(c.width,c.height);const x=out.getContext('2d');x.fillStyle='white';x.fillRect(0,0,out.width,out.height);x.drawImage(c,0,0)}data=new Uint8Array(await (await blobOf(out,t==='JPG'?'image/jpeg':'image/png')).arrayBuffer())}
 closeModal();saveBytes(data,fileStem(f.name)+'.'+t.toLowerCase())
 }catch(e){notifyError(e)}})
}
const xmlSafe=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
let zipReady=null;
async function docxZip(){if(!zipReady)zipReady=loadScript(toolAssets.zip);await zipReady;return new JSZip()}
async function pdfToWord(d,visual){
 const zip=await docxZip(),ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="word/document.xml"/></Relationships>');
 let body='',rels='';
 for(let n=1;n<=d.pdf.numPages;n++){
  if(n>1)body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  if(visual){
   const c=await composite(d,n,1.5),b=await blobOf(c),scale=Math.min(5943600/c.width,7924800/c.height),cx=Math.round(c.width*scale),cy=Math.round(c.height*scale);
   zip.file('word/media/page'+n+'.png',await b.arrayBuffer());rels+='<Relationship Id="rId'+n+'" Type="'+rel+'/image" Target="media/page'+n+'.png"/>';
   body+='<w:p><w:r><w:drawing><wp:inline><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+n+'" name="Page '+n+'"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+n+'" name="Page '+n+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId'+n+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  }else{
   const page=await d.pdf.getPage(n),content=await page.getTextContent();let line=[],lastY=null;
   const flush=()=>{if(!line.length)return;const s=line.join(' '),rtl=/[\u0600-\u06ff]/.test(s);body+='<w:p>'+(rtl?'<w:pPr><w:bidi/></w:pPr>':'')+'<w:r>'+(rtl?'<w:rPr><w:rtl/></w:rPr>':'')+'<w:t xml:space="preserve">'+xmlSafe(s)+'</w:t></w:r></w:p>';line=[]};
   for(const item of content.items){if(typeof item.str!=='string')continue;const y=item.transform?.[5];if(lastY!==null&&Math.abs(y-lastY)>3)flush();if(item.str)line.push(item.str);lastY=y;if(item.hasEOL)flush()}flush();
  }
 }
 const drawing=' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
 zip.file('word/document.xml','<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="'+ns+'" xmlns:r="'+rel+'"'+drawing+'><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr></w:body></w:document>');
 zip.file('word/_rels/document.xml.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels+'</Relationships>');
 return zip.generateAsync({type:'uint8array',compression:'DEFLATE'})
}
function wordExport(d){
 toolDialog(L('تحويل PDF إلى Word','PDF to Word'),'<p>'+L('النص القابل للتحرير قد يتغير تنسيقه. خيار صور الصفحات يحافظ على المظهر.','Editable text may reflow. Page images preserve the appearance.')+'</p><div class="toolMenu"><button class="tool" id="editableWord">'+L('نص قابل للتحرير','Editable text')+'</button><button class="tool" id="visualWord">'+L('صور الصفحات','Page images')+'</button></div>'+actions());
 for(const [id,visual] of [['editableWord',false],['visualWord',true]])$(id).onclick=async()=>{try{$(id).disabled=true;const bytes=await pdfToWord(d,visual);closeModal();saveBytes(bytes,fileStem(d.name)+'.docx')}catch(e){$(id).disabled=false;notifyError(e)}};
}
function mergePdfs(){
 let files=[];toolDialog(L('دمج ملفات PDF','Merge PDFs'),'<p>'+L('أضف الملفات ورتّبها بالأسهم.','Add files and arrange them with the arrows.')+'</p><div id="mergeList"></div>'+actions('<button class="tool" id="mergeAdd">'+L('إضافة ملفات','Add files')+'</button><button class="primary" id="mergeGo">'+L('دمج وحفظ','Merge and save')+'</button>'));
 if(active?.kind==='pdf')files.push(active.file);
 function draw(){$('mergeList').replaceChildren();files.forEach((f,i)=>{let row=document.createElement('div');row.className='mergeRow';let s=document.createElement('span');s.textContent=f.name;row.append(s);for(const [label,fn,disabled] of [['↑',()=>{[files[i-1],files[i]]=[files[i],files[i-1]]},i===0],['↓',()=>{[files[i+1],files[i]]=[files[i],files[i+1]]},i===files.length-1],['×',()=>files.splice(i,1),false]]){let b=document.createElement('button');b.className='tool';b.textContent=label;b.disabled=disabled;b.onclick=()=>{fn();draw()};row.append(b)}$('mergeList').append(row)})}
 draw();$('mergeAdd').onclick=async()=>{let el=document.createElement('input');el.type='file';el.accept='.pdf';el.multiple=true;el.onchange=()=>{files.push(...el.files);draw()};el.click()};
 $('mergeGo').onclick=async()=>{try{if(files.length<2){notify(L('أضف ملفين على الأقل','Add at least two files'));return}await toolLib();let out=await PDFLib.PDFDocument.create();for(const f of files){let p=active?.file===f&&active.edits?.length?await makePdf(active):await PDFLib.PDFDocument.load(await f.arrayBuffer());for(const page of await out.copyPages(p,p.getPageIndices()))out.addPage(page)}closeModal();saveBytes(await out.save(),'PrismRead-merged.pdf')}catch(e){notifyError(e)}};
}
function conversionHub(){
 const d=active;
 toolDialog(L('التحويل والأدوات','Convert and tools'),'<div class="toolMenu">'+
 (d?.kind==='pdf'?'<button class="tool" id="hubWord">PDF → Word</button><button class="tool" id="hubPdf">'+L('تصدير PDF','Export PDF')+'</button><button class="tool" id="hubPages">'+L('استخراج وترتيب الصفحات','Extract and organize pages')+'</button>':'')+
 (d?.kind==='doc'?'<button class="tool" id="hubDoc">Word → PDF</button>':'')+
 (d?.kind==='image'?'<button class="tool" id="hubImage">JPG / PNG / ICO / PDF</button>':'')+
 '<button class="tool" id="hubMerge">'+L('دمج PDF','Merge PDFs')+'</button><button class="tool" id="hubScan">'+L('مسح ضوئي','Scan device')+'</button><button class="tool" id="hubImages">'+L('فتح صور','Open images')+'</button><button class="tool" id="hubOpen">'+L('فتح ملف','Open file')+'</button></div>'+actions());
 const bind=(id,fn)=>{if($(id))$(id).onclick=()=>{closeModal();fn()}};
 bind('hubWord',()=>wordExport(d));bind('hubPdf',convertMenu);bind('hubPages',pageManager);bind('hubDoc',()=>{bridge?.postMessage({type:'wordToPdf',html:d.html,name:d.name});notify(L('جارٍ تجهيز PDF…','Preparing PDF…'))});
 bind('hubImage',()=>imageExport(d));bind('hubMerge',mergePdfs);bind('hubScan',()=>bridge?.postMessage({type:'scan'}));bind('hubImages',async()=>openFiles(await chooseImages()));bind('hubOpen',pick);
}
const oldConvertMenu=convertMenu;
convertMenu=()=>{
 oldConvertMenu();
 const menu=$('modal').querySelector('.toolMenu');
 menu.insertAdjacentHTML('beforeend','<button class="tool" id="pdfWord">PDF → Word</button><button class="tool" id="pdfMerge">'+L('دمج PDF','Merge PDFs')+'</button>');
 $('pdfWord').onclick=()=>wordExport(active);$('pdfMerge').onclick=mergePdfs;
};
bridge?.addEventListener('message',e=>{if(e.data?.type==='generatedFile')saveBytes(fromB64(e.data.data),e.data.name)});
const topActions=document.querySelector('.topactions'),hubButton=document.createElement('button');
hubButton.className='tool extraTop';hubButton.title=L('التحويل والأدوات','Convert and tools');hubButton.innerHTML=ti('convert')+'<span>'+L('الأدوات','Tools')+'</span>';hubButton.onclick=conversionHub;topActions.prepend(hubButton);
