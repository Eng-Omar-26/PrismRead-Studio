if(typeof PrismNative==='undefined'){
 const settingsBeforeWebsite=settingsContent;
 settingsContent=()=>{
  settingsBeforeWebsite();
  if(settingsTab!=='support')return;
  const link=$('supportLink');if(!link||$('supportWebsite'))return;
  const wrap=document.createElement('div');wrap.className='policyText';
  const button=document.createElement('button');button.className='tool';button.id='supportWebsite';
  button.textContent=bookLabels('موقعي الإلكتروني ↗','My Website ↗');
  button.onclick=()=>bridge?.postMessage({type:'website'});
  const desc=document.createElement('p');desc.textContent=bookLabels('اكتشف المزيد من برامج ويندوز وتابع التحديثات.','Explore more Windows apps and follow updates.');
  wrap.append(button,desc);link.after(wrap);
 };
}
