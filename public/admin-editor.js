'use strict';
const $=id=>document.getElementById(id);let current=null,order=[];

const listingPlatforms=['Facebook Marketplace','Zumper','Kijiji','Rentals.ca','RentBoard','Realtor.ca'];
function listingRows(values=[]){
 const target=$('listing-links');target.replaceChildren();
 const add=(name='',url='')=>{const row=document.createElement('div');row.className='grid';const nameLabel=document.createElement('label');nameLabel.textContent='Platform / listing name';const n=document.createElement('input');n.maxLength=80;n.value=name;n.dataset.linkName='';nameLabel.append(n);const urlLabel=document.createElement('label');urlLabel.textContent='HTTPS listing URL';const u=document.createElement('input');u.type='url';u.maxLength=500;u.value=url;u.dataset.linkUrl='';urlLabel.append(u);const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='Remove';b.onclick=()=>row.remove();row.append(nameLabel,urlLabel,b);target.append(row);};
 for(const name of listingPlatforms){const existing=values.find(v=>v.name===name);add(name,existing?.url||'');}
 for(const v of values.filter(v=>!listingPlatforms.includes(v.name)))add(v.name,v.url);
 $('add-listing-link').onclick=()=>add();
}
function collectLinks(){return Array.from($('listing-links').children).map(row=>({name:row.querySelector('[data-link-name]').value.trim(),url:row.querySelector('[data-link-url]').value.trim()})).filter(v=>v.url);}

function message(t){$('status').textContent=t;}
function photoOptions(sel,items){sel.replaceChildren();for(const n of items){const o=document.createElement('option');o.value=n;o.textContent=n||'No replacement';sel.append(o);}}

function photoSort(container,items,render,options={}){
 container.classList.add('photo-sort-grid');
 const cards=Array.from(container.children);let dragged=-1;
 const move=(from,to)=>{if(options.locked?.()||from===to||to<0||to>=items.length)return;const [item]=items.splice(from,1);items.splice(to,0,item);options.changed?.();render();};
 cards.forEach((card,i)=>{
  card.classList.add('photo-sort-card');
  const img=card.querySelector('img');
  const head=document.createElement('div');head.className='photo-sort-heading';
  const handle=document.createElement('span');handle.className='photo-drag-handle';handle.textContent='⠿ '+(i+1)+(i===0?' · First photo':'');handle.draggable=true;handle.title='Drag to reorder';head.append(handle);
  handle.addEventListener('dragstart',e=>{if(options.locked?.()){e.preventDefault();return;}dragged=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(i));card.classList.add('dragging');});
  handle.addEventListener('dragend',()=>{dragged=-1;cards.forEach(c=>c.classList.remove('dragging','drop-target'));});
  card.addEventListener('dragover',e=>{if(dragged<0||options.locked?.())return;e.preventDefault();e.dataTransfer.dropEffect='move';card.classList.add('drop-target');});
  card.addEventListener('dragleave',e=>{if(!card.contains(e.relatedTarget))card.classList.remove('drop-target');});
  card.addEventListener('drop',e=>{if(dragged<0)return;e.preventDefault();const from=dragged;dragged=-1;move(from,i);});
  card.prepend(head);
  const controls=document.createElement('div');controls.className='photo-sort-controls';
  const pos=document.createElement('select');pos.setAttribute('aria-label','Move photo '+(i+1)+' to position');for(let j=0;j<items.length;j++){const o=document.createElement('option');o.value=j;o.textContent='Position '+(j+1);o.selected=j===i;pos.append(o);}pos.onchange=()=>move(i,Number(pos.value));controls.append(pos);
  const cover=document.createElement('button');cover.type='button';cover.className='secondary';cover.textContent=i===0?'First photo':'Move to first';cover.disabled=i===0;cover.onclick=()=>move(i,0);controls.append(cover);card.append(controls);
  if(img){img.draggable=false;img.loading='lazy';}
 });
}

function redraw(){const node=$('gallery');node.replaceChildren();order.forEach((name,i)=>{const row=document.createElement('div');row.className='row';const img=document.createElement('img');img.src='/'+name+'?v='+encodeURIComponent(current.version);img.alt=name;const label=document.createElement('span');label.textContent=name;row.append(img,label);for(const [delta,text] of [[-1,'Up'],[1,'Down']]){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=text;b.disabled=i+delta<0||i+delta>=order.length;b.onclick=()=>{[order[i],order[i+delta]]=[order[i+delta],order[i]];redraw();};row.append(b);}node.append(row);});photoSort(node,order,redraw,{locked:()=>$('save').disabled,changed:()=>{ $('cover').value=order[0];message('Photo order changed. Click Publish changes to save.');}});}
async function api(method='GET',data){const r=await fetch('/admin/',{method,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(data?{'Content-Type':'application/json','X-Admin-Action':'publish'}:{})},...(data?{body:JSON.stringify(data)}:{})});let x;try{x=await r.json();}catch{throw Error('Session expired or server unavailable. Reload and sign in again.');}if(!r.ok)throw Error(x.error||'Request failed');return x;}
async function load(){try{message('Loading listing…');current=await api();listingRows(current.links||[]);order=current.order.slice();$('title').value=current.title;$('description').value=current.description;$('availability').value=current.availability;current.rates.forEach((n,i)=>$('rate'+i).value=n);photoOptions($('cover'),order);$('cover').value=current.cover;photoOptions($('replacePhoto'),['',...order]);$('photo').value='';redraw();$('editor').hidden=false;message('Ready to edit.');}catch(e){current=null;$('editor').hidden=true;message(e.message);}}
async function convert(file){if(file.size>15000000)throw Error('Please choose a photo smaller than 15 MB.');const bitmap=await createImageBitmap(file);const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close();const blob=await new Promise(resolve=>c.toBlob(resolve,'image/webp',.78));if(!blob||blob.type!=='image/webp'||blob.size>1000000)throw Error('Image could not be converted to a WebP under 1 MB.');return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);});}
$('reload').onclick=()=>{if(confirm('Discard unsaved changes and reload?'))load();};
$('editor').onsubmit=async e=>{e.preventDefault();if(!current)return;const button=$('save');button.disabled=true;$('reload').disabled=true;try{message('Preparing changes…');const d={links:collectLinks(),version:current.version,title:$('title').value,description:$('description').value,availability:$('availability').value,cover:$('cover').value,order:order.slice(),rates:[0,1,2,3].map(i=>Number($('rate'+i).value))};const file=$('photo').files[0],name=$('replacePhoto').value;if(Boolean(file)!==Boolean(name))throw Error('Select both the replacement photo and its destination, or neither.');if(file)d.photo={name,base64:await convert(file)};if(!confirm('Publish these changes to the public rental website?')){message('Publishing cancelled.');return;}message('Publishing…');const r=await api('POST',d);await load();message('Committed: '+r.version.slice(0,7)+'. Check Cloudflare Deployments to confirm the website update.');}catch(err){message(err.message);}finally{button.disabled=false;$('reload').disabled=false;}};
load();
