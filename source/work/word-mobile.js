// Android Word controls and in-place pinch zoom. Keep the editable DOM intact.
function prismInstallWordTouch(session,bar){
 const {root,scroll,pages}=session;
 root.classList.add('prismWordTouch');
 const actions=bookNode('div','prismWordTouchActions'),controls=bookNode('div','prismWordTouchZoom');
 const buttons=Array.from(bar.children);
 actions.append(...buttons.slice(0,4));controls.append(...buttons.slice(4));bar.append(actions,controls);
 const stage=bookNode('div','prismWordTouchStage');pages.before(stage);stage.append(pages);
 let gesture=null,frame=0,blockRemainder=false;
 const point=t=>({x:(t[0].clientX+t[1].clientX)/2,y:(t[0].clientY+t[1].clientY)/2});
 const distance=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 const clamp=z=>Math.max(.25,Math.min(3,z));
 const prevent=e=>{if(e.cancelable)e.preventDefault();e.stopPropagation()};
 const preview=()=>{
  frame=0;const g=gesture;if(!g)return;
  g.zoom=clamp(g.startZoom*g.distance/g.startDistance);
  const scale=g.zoom/g.startZoom;
  pages.style.transform='scale('+scale+')';
  stage.style.width=g.width*scale+'px';stage.style.height=g.height*scale+'px';
  const r=stage.getBoundingClientRect();
  scroll.scrollLeft+=r.left+g.anchorX*scale-g.point.x;
  scroll.scrollTop+=r.top+g.anchorY*scale-g.point.y;
 };
 const start=e=>{
  if(e.touches.length!==2||gesture||blockRemainder)return;
  const d=distance(e.touches);if(d<15)return;
  const p=point(e.touches),r=stage.getBoundingClientRect();if(!r.width||!r.height)return;
  gesture={startZoom:session.zoom,zoom:session.zoom,startDistance:d,distance:d,point:p,
   width:r.width,height:r.height,anchorX:Math.max(0,Math.min(r.width,p.x-r.left)),anchorY:Math.max(0,Math.min(r.height,p.y-r.top))};
  pages.style.width=pages.offsetWidth+'px';stage.classList.add('pinching');
  pages.style.transformOrigin='0 0';stage.style.width=r.width+'px';stage.style.height=r.height+'px';
  prevent(e);
 };
 const move=e=>{
  if(!gesture){if(blockRemainder)prevent(e);return}
  if(e.touches.length<2)return;
  gesture.point=point(e.touches);gesture.distance=distance(e.touches);prevent(e);
  if(!frame)frame=requestAnimationFrame(preview);
 };
 const finish=()=>{
  const g=gesture;if(!g)return;
  if(frame){cancelAnimationFrame(frame);preview()}
  gesture=null;
  const scale=g.zoom/g.startZoom,anchorX=g.anchorX*scale,anchorY=g.anchorY*scale;
  pages.style.transform='';pages.style.transformOrigin='';pages.style.width='';
  stage.classList.remove('pinching');stage.style.width='';stage.style.height='';
  session.setZoom(g.zoom);
  const r=stage.getBoundingClientRect();
  scroll.scrollLeft+=r.left+anchorX-g.point.x;scroll.scrollTop+=r.top+anchorY-g.point.y;
 };
 const end=e=>{
  if(gesture&&e.touches.length<2){finish();blockRemainder=e.touches.length>0;prevent(e)}
  else if(blockRemainder){if(!e.touches.length)blockRemainder=false;prevent(e)}
 };
 const cancel=e=>{if(gesture)finish();blockRemainder=false};
 scroll.addEventListener('touchstart',start,{passive:false,capture:true});
 scroll.addEventListener('touchmove',move,{passive:false,capture:true});
 scroll.addEventListener('touchend',end,{passive:false,capture:true});
 scroll.addEventListener('touchcancel',cancel,{passive:true,capture:true});
 return ()=>{
  if(frame)cancelAnimationFrame(frame);frame=0;gesture=null;
  scroll.removeEventListener('touchstart',start,true);scroll.removeEventListener('touchmove',move,true);
  scroll.removeEventListener('touchend',end,true);scroll.removeEventListener('touchcancel',cancel,true);
 };
}
