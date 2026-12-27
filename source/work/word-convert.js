// PDF to DOCX, retaining page dimensions and text positions where possible.
function pdfWordSection(w,h,margin=0){
 return '<w:sectPr><w:type w:val="nextPage"/><w:pgSz w:w="'+Math.round(w*20)+'" w:h="'+Math.round(h*20)+'"'+(w>h?' w:orient="landscape"':'')+'/><w:pgMar w:top="'+margin+'" w:right="'+margin+'" w:bottom="'+margin+'" w:left="'+margin+'" w:header="0" w:footer="0"/></w:sectPr>';
}
function pdfWordAnchor(id,cx,cy){
 const inline=wordImageXml(id,cx,cy);
 return inline.replace('<wp:inline>','<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV>')
  .replace('<wp:docPr','<wp:wrapNone/><wp:docPr').replace('</wp:inline>','</wp:anchor>');
}
pdfToWord=async(d,visual)=>{
 const images=[],sizes=[];let body='',lastSection='';
 for(let n=1;n<=d.pdf.numPages;n++){const p=await d.pdf.getPage(n),v=p.getViewport({scale:1});sizes.push([v.width,v.height])}
 const uniform=sizes.every(([w,h])=>Math.abs(w-sizes[0][0])<.1&&Math.abs(h-sizes[0][1])<.1);
 for(let n=1;n<=d.pdf.numPages;n++){
  const page=await d.pdf.getPage(n),vp=page.getViewport({scale:1});
  const section=pdfWordSection(vp.width,vp.height,visual?0:360);
  if(visual){
   const c=await composite(d,n,Math.min(2,2200/Math.max(vp.width,vp.height))),b=await blobOf(c);
   images.push({id:n,ext:'png',bytes:new Uint8Array(await b.arrayBuffer())});
   body+='<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr>'+
    pdfWordAnchor(n,Math.round(vp.width*12700),Math.round(vp.height*12700))+'</w:p>';
   c.width=c.height=1;
  }else{
   const content=await page.getTextContent(),lines=[];
   for(const item of content.items){
    if(typeof item.str!=='string'||!item.str.trim())continue;
    const t=item.transform;if(!t)continue;
    const [x,y]=vp.convertToViewportPoint(t[4],t[5]),size=Math.max(5,Math.min(120,Math.hypot(t[2],t[3])||item.height||11));
    let line=lines.find(l=>Math.abs(l.y-y)<Math.max(2,size*.23));
    if(!line){line={x,y,size,items:[]};lines.push(line)}
    line.x=Math.min(line.x,x);line.size=Math.max(line.size,size);line.items.push({item,size,x});
   }
   lines.sort((a,b)=>a.y-b.y);
   let previous=18;
   for(const line of lines){
    const rtl=line.items.some(x=>x.item.dir==='rtl'||/[\u0600-\u06ff]/.test(x.item.str));
    const indent=Math.max(0,Math.round((line.x-18)*20));
    const gap=Math.max(0,Math.round((line.y-previous-line.size*.9)*20));
    body+='<w:p><w:pPr><w:spacing w:before="'+gap+'" w:after="0" w:line="'+Math.round(line.size*23)+'" w:lineRule="atLeast"/><w:ind w:left="'+indent+'"/>'+(rtl?'<w:bidi/><w:jc w:val="right"/>':'')+'</w:pPr>';
    for(const {item,size} of line.items){
     let family=content.styles[item.fontName]?.fontFamily||'Calibri';
     if(['serif','sans-serif','monospace'].includes(family))family=({serif:'Times New Roman','sans-serif':'Calibri',monospace:'Courier New'})[family];
     let fontInfo={};try{fontInfo=page.commonObjs.get(item.fontName)||{}}catch{}
     const bold=fontInfo.bold||/bold|black|heavy/i.test(fontInfo.fontFamily||''),italic=fontInfo.italic||/italic|oblique/i.test(fontInfo.fontFamily||'');
     const sz=Math.round(size*2);
     body+='<w:r><w:rPr><w:rFonts w:ascii="'+wordXml(family)+'" w:hAnsi="'+wordXml(family)+'" w:cs="'+wordXml(family)+'"/><w:sz w:val="'+sz+'"/><w:szCs w:val="'+sz+'"/>'+
      (bold?'<w:b/>':'')+(italic?'<w:i/>':'')+(rtl?'<w:rtl/>':'')+'</w:rPr><w:t xml:space="preserve">'+wordXml(item.str)+'</w:t></w:r>';
    }
    body+='</w:p>';previous=line.y;
   }
   if(!lines.length)body+='<w:p/>';
  }
  if(n<d.pdf.numPages)body+=uniform?
   '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:br w:type="page"/></w:r></w:p>':
   '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>'+section+'</w:pPr></w:p>';
  else lastSection=section;
 }
 return wordPackage(body,lastSection,images);
};
