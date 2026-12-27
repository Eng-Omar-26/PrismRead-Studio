const fs=require('fs'),path=require('path'),root=__dirname,w=path.join(root,'work');
const read=p=>fs.readFileSync(p,'utf8');
const vendor=read(path.join(root,'vendor/pptx/pptxjs.umd.js')).replace(/\/\/# sourceMappingURL=.*$/m,'');
const css=read(path.join(w,'interactive.css'));
const asset64=p=>fs.readFileSync(path.join(root,'vendor',p)).toString('base64');
const wordAssets='const prismWordAssets='+JSON.stringify({
 docx:asset64('docx-preview/docx-preview.min.js'),
 canvas:asset64('html2canvas/html2canvas.min.js')
})+';';
const scripts=[wordAssets,...['interactive-book.js','presentation.js','desktop-support.js','word-editor.js','word-convert.js','ppt-reading.js'].map(p=>read(path.join(w,p)))];
const script=s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>';
function extend(html,mobile=false){
 // Capture pen width in document coordinates, including the PDF export.
 const ink="{page:n,type:'ink',color:penColor,points:[p]}";
 if(!html.includes(ink))throw Error('Missing pen handler');
 html=html.replace(ink,"{page:n,type:'ink',color:penColor,widthRatio:prismPenWidth/Math.max(1,el.clientWidth),points:[p]}");
 html=html.replace('ctx.lineWidth=Math.max(2,w/300)','ctx.lineWidth=m.widthRatio?Math.max(1,m.widthRatio*w):Math.max(2,w/300)');
 html=html.replace('thickness:2,color:PDFLib.rgb','thickness:m.widthRatio?Math.max(.5,m.widthRatio*vp.width):2,color:PDFLib.rgb');
 const kind="let e=n.split('.').pop().toLowerCase();";
 if(!html.includes(kind))throw Error('Missing file type dispatcher');
 html=html.replace(kind,kind+"if(e==='pptx')return 'ppt';");
 const branch="else if(kind==='image')";
 if(!html.includes(branch))throw Error('Missing openFiles branch');
 html=html.replace(branch,"else if(kind==='ppt'){} "+branch);
 html=html.replace("const typeName={","const typeName={ppt:'PowerPoint',");
 html=html.replace("default-src 'none'","default-src 'none'; media-src blob: data:");
 html=html.replace('</head>','<style>'+css+'</style></head>');
 if(mobile){
  const pinch='function startPinch(e){';
  if(!html.includes(pinch))throw Error('Missing mobile pinch handler');
  html=html.replace(pinch,pinch+"\n if(active?.kind==='doc'&&zoomView.querySelector('.prismWordEditor'))return;");
 }
 const i=html.lastIndexOf('</body>');if(i<0)throw Error('Missing body');
 return html.slice(0,i)+script(vendor)+scripts.map(script).join('')+
  (mobile?script(read(path.join(w,'word-mobile.js')))+ '<style>'+read(path.join(w,'word-mobile.css'))+'</style>':'')+html.slice(i);
}
for(const [src,dst] of [
 [path.join(root,'base-windows.html'),path.join(w,'studio.html')],
 [path.join(root,'base-android.html'),path.join(w,'PrismRead-Android/app/src/main/assets/index.html')]
]){
 fs.writeFileSync(dst,extend(read(src),dst.includes('PrismRead-Android')));console.log('Built '+dst);
}
