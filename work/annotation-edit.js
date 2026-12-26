// Editable PDF annotations and geometric shapes.
const polygonPath=(count,inner=0,turn=-Math.PI/2)=>{
 const n=inner?count*2:count,pts=[];
 for(let i=0;i<n;i++){let a=turn+i*Math.PI*2/n,r=inner&&i%2?inner:45;pts.push([50+r*Math.cos(a),50+r*Math.sin(a)])}
 return pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ')+' Z'
};
const shapeList=[
 ['circle','دائرة','Circle','M50 5 A45 45 0 1 1 50 95 A45 45 0 1 1 50 5 Z'],
 ['square','مربع','Square','M5 5 H95 V95 H5 Z'],
 ['rect','مستطيل','Rectangle','M4 18 H96 V82 H4 Z'],
 ['ellipse','بيضاوي','Ellipse','M50 16 A46 34 0 1 1 50 84 A46 34 0 1 1 50 16 Z'],
 ['triangle','مثلث','Triangle','M50 5 L95 94 H5 Z'],
 ['line','خط','Line','M5 5 L95 95'],
 ['arrow','سهم','Arrow','M5 36 H62 V14 L96 50 L62 86 V64 H5 Z'],
 ['double','سهم مزدوج','Double arrow','M4 50 L30 20 V36 H70 V20 L96 50 L70 80 V64 H30 V80 Z'],
 ['diamond','معين','Diamond','M50 4 L96 50 L50 96 L4 50 Z'],
 ['round','مستطيل مستدير','Rounded box','M17 15 H83 Q95 15 95 27 V73 Q95 85 83 85 H17 Q5 85 5 73 V27 Q5 15 17 15 Z'],
 ['pentagon','خماسي','Pentagon',polygonPath(5)],
 ['hexagon','سداسي','Hexagon',polygonPath(6,0,0)],
 ['octagon','ثماني','Octagon',polygonPath(8,0,Math.PI/8)],
 ['star','نجمة خماسية','5-point star',polygonPath(5,20)],
 ['star6','نجمة سداسية','6-point star',polygonPath(6,23)],
 ['star8','نجمة ثمانية','8-point star',polygonPath(8,25)],
 ['trapezoid','شبه منحرف','Trapezoid','M24 12 H76 L96 88 H4 Z'],
 ['para','متوازي أضلاع','Parallelogram','M25 14 H96 L75 86 H4 Z'],
 ['chevron','شيفرون','Chevron','M5 10 H53 L96 50 L53 90 H5 L46 50 Z'],
 ['cross','علامة زائد','Cross','M35 5 H65 V35 H95 V65 H65 V95 H35 V65 H5 V35 H35 Z'],
 ['callout','فقاعة كلام','Callout','M8 8 H92 Q96 8 96 14 V67 Q96 73 90 73 H49 L28 94 V73 H10 Q4 73 4 67 V14 Q4 8 8 8 Z'],
 ['heart','قلب','Heart','M50 91 C37 75 5 54 5 29 C5 4 36 1 50 22 C64 1 95 4 95 29 C95 54 63 75 50 91 Z']
];
const shapeDef=id=>shapeList.find(s=>s[0]===id)||shapeList[0];
let chosenShape='circle',shapeStroke='#8457e8',shapeFill='#cbb5ff',shapeFilled=false,shapeWeight=2.5;
function shapeMenu(){
 toolDialog(L('الأشكال الهندسية','Geometric shapes'),'<p>'+L('اختر شكلًا ثم اسحب على الصفحة لرسمه. يمكنك تعديله بعد الرسم بأداة التحديد.','Choose a shape, then drag on the page. Use Selection to adjust it later.')+'</p>'+
 '<div class="shapeGrid">'+shapeList.map(([id,ar,en,path],i)=>(i===0?'<div class="shapeDivider">'+L('الأشكال الأساسية','Basic shapes')+'</div>':i===10?'<div class="shapeDivider">'+L('أشكال إضافية','More shapes')+'</div>':'')+
 '<button class="shapeChoice '+(id===chosenShape?'selected':'')+'" data-shape="'+id+'"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="'+path+'"/></svg><span>'+L(ar,en)+'</span></button>').join('')+'</div>'+
 '<div class="shapeOptions"><label>'+L('لون الحدود','Outline')+' <input id="shapeStroke" type="color" value="'+shapeStroke+'"></label><label><input id="shapeFillOn" type="checkbox" '+(shapeFilled?'checked':'')+'> '+L('تعبئة','Fill')+'</label><input id="shapeFill" type="color" value="'+shapeFill+'"><label>'+L('السُمك','Weight')+' <input id="shapeWeight" type="range" min="1" max="8" step=".5" value="'+shapeWeight+'"></label></div>'+
 actions('<button class="primary" id="drawShape">'+L('رسم الشكل','Draw shape')+'</button>'));
 $('modal').querySelectorAll('[data-shape]').forEach(b=>b.onclick=()=>{chosenShape=b.dataset.shape;$('modal').querySelectorAll('[data-shape]').forEach(x=>x.classList.toggle('selected',x===b))});
 $('shapeStroke').oninput=e=>shapeStroke=e.target.value;$('shapeFill').oninput=e=>shapeFill=e.target.value;
 $('shapeFillOn').onchange=e=>shapeFilled=e.target.checked;$('shapeWeight').oninput=e=>shapeWeight=+e.target.value;
 $('drawShape').onclick=()=>{closeModal();setInk('shape');notify(L('اسحب لرسم الشكل. اضغط Shift لتثبيت النسب.','Drag to draw. Hold Shift to constrain proportions.'))};
}
function selectionMenu(){
 toolDialog(L('أداة التحديد','Selection tool'),'<div class="toolMenu"><button class="tool" id="selectObjects">'+ti('selection')+L('تحديد العناصر','Select objects')+'</button><button class="tool" id="selectArea">'+ti('selection')+L('تحديد منطقة','Select area')+'</button></div>'+
 '<p>'+L('انقر على تعليق لتحريكه، أو اسحب إطارًا لتحديد عدة عناصر. تحديد المنطقة ينقل الجزء المحدد من تعليقاتك فقط. اضغط مرتين على نص مضاف لتحريره.','Click an annotation to move it, or drag a box around several. Area selection moves the selected part of your annotations. Double-click added text to edit it.')+'</p>'+actions());
 for(const [id,mode] of [['selectObjects','select'],['selectArea','area']])$(id).onclick=()=>{closeModal();picked=null;setInk(mode);notify(L('اسحب للتحديد، ثم اسحب العناصر المحددة لتحريكها.','Drag to select, then drag the selection to move it.'))};
}
function drawShapeMark(ctx,m,w,h){
 const r=m.rect,x=r.x*w,y=r.y*h,b=r.w*w,t=r.h*h;if(b<=0||t<=0)return;
 if(m.shape==='line'){
  ctx.save();ctx.strokeStyle=m.color||'#8457e8';ctx.lineWidth=m.strokePixels||Math.max(1,w*(m.weight||2.5)/1000);ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(x+(m.flipX?b:0),y+(m.flipY?t:0));ctx.lineTo(x+(m.flipX?0:b),y+(m.flipY?0:t));ctx.stroke();ctx.restore();return
 }
 ctx.save();ctx.translate(x,y);ctx.scale(b/100,t/100);
 if(m.flipX){ctx.translate(100,0);ctx.scale(-1,1)}
 if(m.flipY){ctx.translate(0,100);ctx.scale(1,-1)}
 const path=new Path2D(shapeDef(m.shape)[3]);
 ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=m.weight||2.5;ctx.strokeStyle=m.color||'#8457e8';
 if(m.fill&&m.shape!=='line'){ctx.fillStyle=m.fill;ctx.fill(path)}ctx.stroke(path);ctx.restore();
}
function shapePng(m,vp){
 const c=document.createElement('canvas'),r=m.rect,scale=Math.min(3,2400/Math.max(r.w*vp.width,r.h*vp.height));
 c.width=Math.max(16,Math.ceil(r.w*vp.width*scale));c.height=Math.max(16,Math.ceil(r.h*vp.height*scale));
 drawShapeMark(c.getContext('2d'),{...m,strokePixels:Math.max(1,vp.width*scale*(m.weight||2.5)/1000),rect:{x:0,y:0,w:1,h:1}},c.width,c.height);return c.toDataURL('image/png');
}
const markImages=new Map();
function markImage(data){
 if(!markImages.has(data)){
  const img=new Image();img.onload=()=>redrawAll();img.src=data;markImages.set(data,img)
 }return markImages.get(data)
}
const baseMarkPainter=paintMark;
paintMark=(ctx,m,w,h)=>{
 if(m.type==='shape'){drawShapeMark(ctx,m,w,h);return}
 if(m.type==='image'){const im=markImage(m.data),r=m.rect;if(im.complete&&im.naturalWidth)ctx.drawImage(im,r.x*w,r.y*h,r.w*w,r.h*h);return}
 baseMarkPainter(ctx,m,w,h)
};
function copyMark(m){return {...m,...(m.rect?{rect:{...m.rect}}:{}),...(m.points?{points:m.points.map(p=>({...p}))}:{})}}
function copyMarks(a){return (a||[]).map(copyMark)}
function recordEdits(d){
 d.undoStates||=[];d.redoStates||=[];d.undoStates.push(copyMarks(d.edits));
 if(d.undoStates.length>40)d.undoStates.shift();d.redoStates=[];
}
let picked=null,selectionPanel=null,panelSerial=0;
const baseSetInk=setInk;
setInk=mode=>{if(!['select','area'].includes(mode))picked=null;document.body.dataset.editMode=mode||'';baseSetInk(mode);syncSelectionPanel()};
addMark=(d,m)=>{recordEdits(d);d.edits||=[];d.edits.push(m);refreshChrome();redrawAll()};
undoMark=redo=>{
 if(active?.kind!=='pdf')return;const d=active;d.undoStates||=[];d.redoStates||=[];
 const from=redo?d.redoStates:d.undoStates,to=redo?d.undoStates:d.redoStates;if(!from.length)return;
 to.push(copyMarks(d.edits));d.edits=from.pop();picked=null;syncSelectionPanel();refreshChrome();redrawAll()
};
function boundsOf(m){
 if(m.rect)return {...m.rect};
 if(m.points?.length){let xs=m.points.map(p=>p.x),ys=m.points.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}}
 return null
}
function unionBounds(items){
 const bs=items.map(boundsOf).filter(Boolean);if(!bs.length)return null;
 const x=Math.min(...bs.map(r=>r.x)),y=Math.min(...bs.map(r=>r.y));
 return {x,y,w:Math.max(...bs.map(r=>r.x+r.w))-x,h:Math.max(...bs.map(r=>r.y+r.h))-y}
}
function intersects(a,b){return a&&b&&a.x<=b.x+b.w&&a.x+a.w>=b.x&&a.y<=b.y+b.h&&a.y+a.h>=b.y}
function contains(a,b){return b.x>=a.x&&b.y>=a.y&&b.x+b.w<=a.x+a.w&&b.y+b.h<=a.y+a.h}
function hitMark(m,p,w,h){
 const b=boundsOf(m);if(!b)return false;const tol=8;
 if(m.type==='ink'){
  for(let i=1;i<m.points.length;i++){let a=m.points[i-1],z=m.points[i],dx=(z.x-a.x)*w,dy=(z.y-a.y)*h,px=(p.x-a.x)*w,py=(p.y-a.y)*h,t=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)));if(Math.hypot(px-t*dx,py-t*dy)<=tol)return true}
  return false
 }
 return p.x>=b.x-tol/w&&p.x<=b.x+b.w+tol/w&&p.y>=b.y-tol/h&&p.y<=b.y+b.h+tol/h
}
function pickedOn(d,n){return picked?.doc===d&&picked.page===n?picked.items.filter(m=>d.edits?.includes(m)):[]}
function handlesOf(b,w,h){
 if(!b)return [];const x=b.x*w,y=b.y*h,r=(b.x+b.w)*w,t=(b.y+b.h)*h;
 return [[x,y,'nw'],[(x+r)/2,y,'n'],[r,y,'ne'],[r,(y+t)/2,'e'],[r,t,'se'],[(x+r)/2,t,'s'],[x,t,'sw'],[x,(y+t)/2,'w']];
}
function paintSelection(c,d,n,marquee=null){
 const ctx=c.getContext('2d'),w=c.width,h=c.height,b=unionBounds(pickedOn(d,n));ctx.save();
 if(b){ctx.strokeStyle='#6ca8ff';ctx.lineWidth=2;ctx.setLineDash([6,4]);ctx.strokeRect(b.x*w,b.y*h,b.w*w,b.h*h);ctx.setLineDash([]);
  for(const [x,y] of handlesOf(b,w,h)){ctx.fillStyle='#fff';ctx.strokeStyle='#2766d1';ctx.lineWidth=2;ctx.fillRect(x-5,y-5,10,10);ctx.strokeRect(x-5,y-5,10,10)}
 }
 if(marquee){ctx.fillStyle='#4e95ff22';ctx.strokeStyle='#5598f7';ctx.lineWidth=2;ctx.setLineDash([7,4]);ctx.fillRect(marquee.x*w,marquee.y*h,marquee.w*w,marquee.h*h);ctx.strokeRect(marquee.x*w,marquee.y*h,marquee.w*w,marquee.h*h)}
 ctx.restore()
}
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
function drawRect(a,b,w,h,constrain){
 let x=b.x,y=b.y;
 if(constrain){let dx=(x-a.x)*w,dy=(y-a.y)*h,len=Math.min(Math.max(Math.abs(dx),Math.abs(dy)),dx<0?a.x*w:(1-a.x)*w,dy<0?a.y*h:(1-a.y)*h);
  x=a.x+(dx<0?-len:len)/w;y=a.y+(dy<0?-len:len)/h}
 return rectOf(a,{x,y})
}
function transformMark(target,original,from,to){
 const sx=to.w/Math.max(from.w,.00001),sy=to.h/Math.max(from.h,.00001);
 if(original.rect){let r=original.rect;target.rect={x:to.x+(r.x-from.x)*sx,y:to.y+(r.y-from.y)*sy,w:r.w*sx,h:r.h*sy}}
 if(original.points)target.points=original.points.map(p=>({x:to.x+(p.x-from.x)*sx,y:to.y+(p.y-from.y)*sy}));
}
function resizedBounds(b,handle,p,keep,w,h){
 let l=b.x,r=b.x+b.w,t=b.y,bt=b.y+b.h,minX=5/w,minY=5/h;
 if(handle.includes('w'))l=clamp(p.x,0,r-minX);
 if(handle.includes('e'))r=clamp(p.x,l+minX,1);
 if(handle.includes('n'))t=clamp(p.y,0,bt-minY);
 if(handle.includes('s'))bt=clamp(p.y,t+minY,1);
 if(keep&&handle.length===2&&b.w>0&&b.h>0){
  let nw=r-l,nh=bt-t,ratio=b.w/b.h;
  if(nw/nh>ratio)nw=nh*ratio;else nh=nw/ratio;
  if(handle.includes('w'))l=r-nw;else r=l+nw;
  if(handle.includes('n'))t=bt-nh;else bt=t+nh;
 }
 return {x:l,y:t,w:r-l,h:bt-t}
}
async function editAddedText(d,m){
 const text=await askText(m.note?L('تعديل الملاحظة','Edit note'):L('تعديل النص','Edit text'),m.text||'');
 if(!text||text===m.text||!d.edits.includes(m))return;
 const img=makeTextImage(text,!!m.note),p=await d.pdf.getPage(m.page),vp=p.getViewport({scale:1}),r=m.rect;
 const factor=(r.w*vp.width)/Math.max(1,m.textWidth||img.width);
 recordEdits(d);m.text=text;m.data=img.data;m.textWidth=img.width;m.textHeight=img.height;
 m.rect={x:r.x,y:r.y,w:Math.min(1-r.x,img.width*factor/vp.width),h:Math.min(1-r.y,img.height*factor/vp.height)};
 picked={doc:d,page:m.page,items:[m]};syncSelectionPanel();refreshChrome();redrawAll()
}
function selectItems(d,n,items){picked=items.length?{doc:d,page:n,items}:null;syncSelectionPanel()}
const baseDrawLayer=drawLayer;
drawLayer=async(el,d)=>{
 if(!['shape','select','area'].includes(inkTool))return baseDrawLayer(el,d);
 if(!el.isConnected||!el.clientWidth)return;
 let c=el.querySelector('canvas.inklayer');if(!c){c=document.createElement('canvas');c.className='inklayer';el.append(c)}
 const n=+el.dataset.n,ratio=Math.min(2,devicePixelRatio||1);
 c.width=Math.max(1,Math.round(el.clientWidth*ratio));c.height=Math.max(1,Math.round(el.clientHeight*ratio));
 const repaint=(live=null,box=null)=>{repaintCanvas(c,d,n,live);if(inkTool!=='shape')paintSelection(c,d,n,box)};
 repaint();let drag=null;
 const dims=()=>{let r=c.getBoundingClientRect();return [r.width,r.height]};
 const find=(p,w,h)=>[...(d.edits||[])].reverse().find(m=>m.page===n&&hitMark(m,p,w,h));
 c.onpointerdown=e=>{
  if(e.button!==0||d!==active)return;e.preventDefault();const p=pointIn(c,e),[w,h]=dims();c.setPointerCapture(e.pointerId);
  if(inkTool==='shape'){drag={kind:'shape',start:p,rect:rectOf(p,p)};return}
  const items=pickedOn(d,n),b=unionBounds(items);
  const handle=b&&handlesOf(b,w,h).find(([x,y])=>Math.hypot(p.x*w-x,p.y*h-y)<10);
  if(handle){drag={kind:'resize',start:p,b,handle:handle[2],items,original:items.map(copyMark),changed:false};return}
  const hit=find(p,w,h),inside=b&&p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h;
  if(e.shiftKey&&hit){const next=items.includes(hit)?items.filter(m=>m!==hit):[...items,hit];selectItems(d,n,next);repaint();return}
  if((inkTool==='area'&&inside)||(inkTool==='select'&&(hit||inside))){
   let next=inside&&(!hit||items.includes(hit))?items:[hit].filter(Boolean);
   selectItems(d,n,next);const bb=unionBounds(next);drag={kind:'move',start:p,b:bb,items:next,original:next.map(copyMark),changed:false};repaint();return
  }
  selectItems(d,n,[]);drag={kind:'box',start:p,rect:rectOf(p,p),area:inkTool==='area'};repaint()
 };
 c.onpointermove=e=>{
  if(!drag)return;let p=pointIn(c,e),[w,h]=dims(),q=drag;
  if(q.kind==='shape'){
   q.rect=drawRect(q.start,p,w,h,e.shiftKey||['circle','square'].includes(chosenShape));
   q.flipX=p.x<q.start.x;q.flipY=p.y<q.start.y;
   repaint({page:n,type:'shape',shape:chosenShape,rect:q.rect,flipX:q.flipX,flipY:q.flipY,color:shapeStroke,fill:shapeFilled?shapeFill:null,weight:shapeWeight});return
  }
  if(q.kind==='box'){q.rect=rectOf(q.start,p);repaint(null,q.rect);return}
  if(!q.b)return;
  if(!q.changed&&Math.hypot((p.x-q.start.x)*w,(p.y-q.start.y)*h)<3)return;
  if(!q.changed){recordEdits(d);q.changed=true}
  let next;
  if(q.kind==='move'){
   let dx=clamp(p.x-q.start.x,-q.b.x,1-q.b.x-q.b.w),dy=clamp(p.y-q.start.y,-q.b.y,1-q.b.y-q.b.h);
   next={...q.b,x:q.b.x+dx,y:q.b.y+dy}
  }else next=resizedBounds(q.b,q.handle,p,e.shiftKey,w,h);
  q.items.forEach((m,i)=>transformMark(m,q.original[i],q.b,next));repaint()
 };
 c.onpointerup=async e=>{
  if(!drag)return;const q=drag;drag=null;
  if(q.kind==='shape'){
   const r=q.rect;
   if(chosenShape==='line'){
    if(Math.max(r.w*el.clientWidth,r.h*el.clientHeight)<5){repaint();return}
    if(r.w<.018){r.x=clamp(r.x-.009,0,.982);r.w=.018}
    if(r.h<.018){r.y=clamp(r.y-.009,0,.982);r.h=.018}
   }else if(r.w*el.clientWidth<5||r.h*el.clientHeight<5){repaint();return}
   const m={page:n,type:'shape',shape:chosenShape,rect:r,flipX:q.flipX,flipY:q.flipY,color:shapeStroke,fill:shapeFilled?shapeFill:null,weight:shapeWeight};
   addMark(d,m);selectItems(d,n,[m]);setInk('select');return
  }
  if(q.kind==='box'){
   if(q.rect.w*el.clientWidth<4||q.rect.h*el.clientHeight<4){repaint();return}
   if(q.area){try{await selectArea(d,n,q.rect,el.clientWidth,el.clientHeight)}catch(err){notifyError(err)}}
   else selectItems(d,n,(d.edits||[]).filter(m=>m.page===n&&intersects(boundsOf(m),q.rect)));
   if(d===active){await redrawAll();refreshChrome()}return
  }
  if(q.changed){syncSelectionPanel();refreshChrome();redrawAll()}else repaint()
 };
 c.onpointercancel=()=>{
  if(drag?.changed){drag.items.forEach((m,i)=>Object.assign(m,drag.original[i]));d.undoStates?.pop();refreshChrome()}
  drag=null;repaint()
 };
 c.ondblclick=async e=>{
  if(inkTool!=='select')return;const p=pointIn(c,e),[w,h]=dims(),m=find(p,w,h);
  if(m&&typeof m.text==='string'){e.preventDefault();try{await editAddedText(d,m)}catch(err){notifyError(err)}}
 };
};
async function selectArea(d,n,region,screenW,screenH){
 const candidates=(d.edits||[]).filter(m=>m.page===n&&intersects(boundsOf(m),region));
 if(!candidates.length){selectItems(d,n,[]);return}
 const scale=Math.min(3,2600/Math.max(screenW,screenH)),pw=Math.max(1,Math.round(screenW*scale)),ph=Math.max(1,Math.round(screenH*scale));
 const replacements=new Map(),selected=[];
 const mk=(canvas,x,y)=>({page:n,type:'image',data:canvas.toDataURL('image/png'),rect:{x:x/pw,y:y/ph,w:canvas.width/pw,h:canvas.height/ph}});
 const hasPixels=c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<a.length;i+=4)if(a[i])return true;return false};
 for(const m of candidates){
  const b=boundsOf(m);if(contains(region,b)){selected.push(m);continue}
  if(m.type==='image'){const im=markImage(m.data);await im.decode()}
  const pad=m.type==='ink'?Math.max(5/pw,5/ph):0;
  const x0=clamp(Math.floor((b.x-pad)*pw),0,pw-1),y0=clamp(Math.floor((b.y-pad)*ph),0,ph-1);
  const x1=clamp(Math.ceil((b.x+b.w+pad)*pw),x0+1,pw),y1=clamp(Math.ceil((b.y+b.h+pad)*ph),y0+1,ph);
  const full=document.createElement('canvas');full.width=x1-x0;full.height=y1-y0;
  const ctx=full.getContext('2d',{willReadFrequently:true});ctx.translate(-x0,-y0);paintMark(ctx,m,pw,ph);ctx.setTransform(1,0,0,1,0,0);
  const ax=clamp(Math.floor(region.x*pw)-x0,0,full.width),ay=clamp(Math.floor(region.y*ph)-y0,0,full.height);
  const bx=clamp(Math.ceil((region.x+region.w)*pw)-x0,ax,full.width),by=clamp(Math.ceil((region.y+region.h)*ph)-y0,ay,full.height);
  if(bx<=ax||by<=ay)continue;
  const cut=document.createElement('canvas');cut.width=bx-ax;cut.height=by-ay;cut.getContext('2d').drawImage(full,ax,ay,cut.width,cut.height,0,0,cut.width,cut.height);
  if(!hasPixels(cut))continue;
  const part=mk(cut,x0+ax,y0+ay);selected.push(part);ctx.clearRect(ax,ay,bx-ax,by-ay);
  replacements.set(m,hasPixels(full)?mk(full,x0,y0):null)
 }
 if(!selected.length){selectItems(d,n,[]);return}
 if(replacements.size){
  recordEdits(d);const selectedSet=new Set(selected);
  d.edits=d.edits.flatMap(m=>replacements.has(m)?(replacements.get(m)?[replacements.get(m)]:[]):selectedSet.has(m)?[]:[m]);
  d.edits.push(...selected)
 }
 selectItems(d,n,selected)
}
document.addEventListener('keydown',e=>{
 if(active?.kind!=='pdf'||e.target.closest?.('input,textarea,select,[contenteditable]')||!$('modalback').hidden)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undoMark(e.shiftKey);return}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();undoMark(true);return}
 if((e.key==='Delete'||e.key==='Backspace')&&picked?.doc===active){
  e.preventDefault();deleteSelection()
 }
});
function deleteSelection(){
 if(!picked||picked.doc!==active)return;const d=active,remove=new Set(picked.items);recordEdits(d);d.edits=d.edits.filter(m=>!remove.has(m));picked=null;syncSelectionPanel();refreshChrome();redrawAll()
}
async function syncSelectionPanel(){
 if(!selectionPanel)return;const serial=++panelSerial,s=picked;
 if(!s||s.doc!==active||!['select','area'].includes(inkTool)){selectionPanel.hidden=true;return}
 const b=unionBounds(s.items);if(!b){selectionPanel.hidden=true;return}
 const page=await s.doc.pdf.getPage(s.page);if(serial!==panelSerial||picked!==s)return;
 const vp=page.getViewport({scale:1}),fmt=v=>Number(v.toFixed(2));
 selectionPanel.innerHTML='<span class="propertyTitle">'+L('التحديد · نقطة','Selection · pt')+'</span>'+
 [['x','س','X',b.x*vp.width],['y','ص','Y',b.y*vp.height],['w','العرض','Width',b.w*vp.width],['h','الطول','Height',b.h*vp.height]].map(([id,ar,en,v])=>'<label>'+L(ar,en)+' <input type="number" step=".1" id="selProp_'+id+'" value="'+fmt(v)+'"></label>').join('')+
 '<button class="tool" id="selApply">'+L('تطبيق','Apply')+'</button>'+
 (s.items.length===1&&typeof s.items[0].text==='string'?'<button class="tool" id="selEditText">'+L('تعديل النص','Edit text')+'</button>':'')+
 '<button class="tool" id="selDelete">'+L('حذف','Delete')+'</button>';
 selectionPanel.hidden=false;
 $('selApply').onclick=()=>{
  const val=id=>Number($('selProp_'+id).value),x=val('x')/vp.width,y=val('y')/vp.height,w=val('w')/vp.width,h=val('h')/vp.height;
  if(![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>1.00001||y+h>1.00001){notify(L('أدخل أبعادًا داخل حدود الصفحة.','Enter dimensions within the page.'));return}
  recordEdits(s.doc);const original=s.items.map(copyMark);s.items.forEach((m,i)=>transformMark(m,original[i],b,{x,y,w,h}));syncSelectionPanel();refreshChrome();redrawAll()
 };
 $('selDelete').onclick=deleteSelection;if($('selEditText'))$('selEditText').onclick=()=>editAddedText(s.doc,s.items[0]).catch(notifyError);
}
selectionPanel=document.createElement('div');selectionPanel.id='annotationProperties';selectionPanel.hidden=true;document.body.append(selectionPanel);
