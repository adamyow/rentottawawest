'use strict';
document.querySelectorAll('.gallery').forEach(gallery=>{
 const links=Array.from(gallery.querySelectorAll(':scope > a[href]')).filter(a=>a.querySelector('img'));
 if(!links.length||typeof HTMLDialogElement==='undefined')return;
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
 const dialog=make('dialog','photo-viewer');dialog.setAttribute('aria-label','Property photo viewer');
 const toolbar=make('div','photo-toolbar'),counter=make('span','photo-counter');
 const close=make('button','photo-close','Close ×');close.type='button';close.setAttribute('aria-label','Close photo viewer');
 toolbar.append(counter,close);
 const stage=make('div','photo-stage'),image=make('img','photo-full'),prev=make('button','photo-prev','‹'),next=make('button','photo-next','›');
 prev.type=next.type='button';prev.setAttribute('aria-label','Previous photo');next.setAttribute('aria-label','Next photo');stage.append(prev,image,next);
 const caption=make('p','photo-caption');caption.setAttribute('aria-live','polite');dialog.append(toolbar,stage,caption);document.body.append(dialog);
 let index=0,trigger=null,start=null;
 const show=i=>{index=(i+links.length)%links.length;const a=links[index],img=a.querySelector('img');image.src=a.href;image.alt=img.alt;counter.textContent=(index+1)+' / '+links.length;caption.textContent=img.alt||'Property photograph';};
 const open=(i,el)=>{trigger=el;show(i);dialog.showModal();document.documentElement.classList.add('photo-open');close.focus();};
 close.onclick=()=>dialog.close();prev.onclick=()=>show(index-1);next.onclick=()=>show(index+1);prev.hidden=next.hidden=links.length===1;
 dialog.addEventListener('close',()=>{document.documentElement.classList.remove('photo-open');trigger?.focus();});
 dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(index+(e.key==='ArrowLeft'?-1:1));}});
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
 stage.addEventListener('touchstart',e=>{start=e.changedTouches[0].clientX;},{passive:true});
 stage.addEventListener('touchend',e=>{if(start!==null){const delta=e.changedTouches[0].clientX-start;if(Math.abs(delta)>45)show(index+(delta<0?1:-1));start=null;}},{passive:true});
 links.forEach((a,i)=>{a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();open(i,a);});if(i>=3)a.hidden=true;});
 gallery.classList.add('photo-preview');gallery.dataset.count=String(Math.min(links.length,3));
 if(links.length>3){const overlay=make('span','photo-more','+'+(links.length-3)+' more photos');links[2].append(overlay);links[2].setAttribute('aria-label','View remaining '+(links.length-3)+' photos');}
 const all=make('button','btn btn-secondary photo-all','View all '+links.length+' photos');all.type='button';all.onclick=()=>open(0,all);gallery.after(all);
});
