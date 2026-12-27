// Touch-friendly presentation reading and zoom controls.
let prismPptRead=null;
function prismPptZoom(scroll,canvas,fit=true){
 let zoom=1,start=null;
 const apply=(z,x=scroll.clientWidth/2,y=scroll.clientHeight/2)=>{
  const old=zoom;zoom=Math.max(1,Math.min(4,Math.round(z*100)/100));
  const px=(scroll.scrollLeft+x)/old,py=(scroll.scrollTop+y)/old;
  canvas.style.width=zoom*100+'%';if(fit)canvas.style.height=zoom*100+'%';
  scroll.scrollLeft=px*zoom-x;scroll.scrollTop=py*zoom-y;
  return zoom;
 };
 const distance=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 const center=t=>{const r=scroll.getBoundingClientRect();return [(t[0].clientX+t[1].clientX)/2-r.left,(t[0].clientY+t[1].clientY)/2-r.top]};
 const down=e=>{if(e.touches.length===2){const [x,y]=center(e.touches);start={distance:distance(e.touches),zoom,x,y};e.preventDefault()}};
 const move=e=>{if(start&&e.touches.length===2){e.preventDefault();apply(start.zoom*distance(e.touches)/Math.max(1,start.distance),start.x,start.y)}};
 const up=()=>{start=null};
 const dbl=e=>{const r=scroll.getBoundingClientRect();apply(zoom>1?1:2,e.clientX-r.left,e.clientY-r.top)};
 scroll.addEventListener('touchstart',down,{passive:false});scroll.addEventListener('touchmove',move,{passive:false});
 scroll.addEventListener('touchend',up);scroll.addEventListener('touchcancel',up);scroll.addEventListener('dblclick',dbl);
 return {change:delta=>apply(zoom+delta),reset:()=>apply(1),destroy:()=>{
  scroll.removeEventListener('touchstart',down);scroll.removeEventListener('touchmove',move);
  scroll.removeEventListener('touchend',up);scroll.removeEventListener('touchcancel',up);scroll.removeEventListener('dblclick',dbl);
 }};
}
function prismNativeFullscreen(){
 let on=false;
 const send=enabled=>{
  if(window.PrismMobile?.postMessage)window.PrismMobile.postMessage({type:'presentationFullscreen',enabled});
  else window.chrome?.webview?.postMessage({type:'presentationFullscreen',enabled});
 };
 return {toggle:()=>{on=!on;send(on)},restore:()=>{if(on){send(false);on=false}}};
}
async function readPpt(d){
 if(!prismPptEditor||prismPptRead)return;
 const root=bookNode('section','prismSlides prismReadSlides'),bar=bookNode('header','prismSlideBar');
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
 const scroll=bookNode('div','prismSlideScroll'),canvas=bookNode('div','prismPptZoomCanvas'),host=bookNode('div','prismListHost');
 canvas.append(host);scroll.append(canvas);root.append(bar,scroll);document.body.append(root);
 const viewer=new PPTXjs.PptxViewer(host,{mode:'list',scale:'fit',keyboard:false,dir:language()==='ar'?'rtl':'ltr'});
 const zoom=prismPptZoom(scroll,canvas,false),full=prismNativeFullscreen();
 const close=()=>{
  document.removeEventListener('keydown',key,true);full.restore();zoom.destroy();viewer.destroy();root.remove();
  prismPptRead=null;document.body.classList.remove('prismOverlayOpen');
 };
 const key=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return}
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(['ArrowDown','ArrowRight','PageDown','ArrowUp','ArrowLeft','PageUp'].includes(e.key)){
   e.preventDefault();e.stopImmediatePropagation();
   const sign=['ArrowDown','ArrowRight','PageDown'].includes(e.key)?1:-1;
   scroll.scrollBy({top:sign*scroll.clientHeight*.85,behavior:'smooth'});
  }
 };
 document.addEventListener('keydown',key,true);
 bar.append(bookButton(bookLabels('رجوع للمحرر','Back to editor'),close),
  bookNode('strong','prismSlideTitle',bookLabels('عرض متصل','Continuous view')),
  bookButton('−',()=>zoom.change(-.25)),bookButton('+',()=>zoom.change(.25)),
  bookButton(bookLabels('ملء الشاشة','Fullscreen'),full.toggle));
 prismPptRead={close};document.body.classList.add('prismOverlayOpen');
 try{await viewer.load(prismPptEditor.exportPptx())}catch(e){close();notifyError(e)}
}
if(typeof window.PrismBack==='function'){
 const backBeforeReading=window.PrismBack;
 window.PrismBack=()=>{if(prismPptRead){prismPptRead.close();return true}return backBeforeReading()};
}
