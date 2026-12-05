'use strict';
const $=id=>document.getElementById(id), DRAFT='rentottawawest-new-listing-draft-v1';
const textFields=['address','city','postal','slug','title','description','access','features','utilities','furnishing'];
let state=null,editing=null,rateRows=[],photos=[],busy=false;
function node(tag,content,cls){const n=document.createElement(tag);if(content!==undefined)n.textContent=content;if(cls)n.className=cls;return n;}
function button(label,action,cls='secondary'){const b=node('button',label,cls);b.type='button';b.onclick=action;return b;}
function link(label,href){const a=node('a',label);a.href=href;return a;}

const listingPlatforms=['Facebook Marketplace','Zumper','Kijiji','Rentals.ca','RentBoard','Realtor.ca'];
function listingRows(values=[]){
 const target=$('listing-links');target.replaceChildren();
 const add=(name='',url='')=>{const row=document.createElement('div');row.className='grid';const nameLabel=document.createElement('label');nameLabel.textContent='Platform / listing name';const n=document.createElement('input');n.maxLength=80;n.value=name;n.dataset.linkName='';nameLabel.append(n);const urlLabel=document.createElement('label');urlLabel.textContent='HTTPS listing URL';const u=document.createElement('input');u.type='url';u.maxLength=500;u.value=url;u.dataset.linkUrl='';urlLabel.append(u);const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='Remove';b.onclick=()=>row.remove();row.append(nameLabel,urlLabel,b);target.append(row);};
 for(const name of listingPlatforms){const existing=values.find(v=>v.name===name);add(name,existing?.url||'');}
 for(const v of values.filter(v=>!listingPlatforms.includes(v.name)))add(v.name,v.url);
 $('add-listing-link').onclick=()=>add();
}
function collectLinks(){return Array.from($('listing-links').children).map(row=>({name:row.querySelector('[data-link-name]').value.trim(),url:row.querySelector('[data-link-url]').value.trim()})).filter(v=>v.url);}

function message(t){$('status').textContent=t;$('upload-progress').textContent=t;} function photoMessage(t,kind='info',percent=null){message(t);$('upload-progress').dataset.kind=kind;if(percent!==null){$('upload-meter').hidden=false;$('upload-meter').value=percent;}} function selection(){const n=$('photo-file').files.length;$('photo-selection').textContent=photos.length+' saved · '+n+' selected · '+Math.max(0,50-photos.length)+' slots remaining';$('upload-photos').disabled=busy||!n;}
async function api(method='GET',data){let r;try{r=await fetch('/admin/?manage=1',{method,credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json',...(data?{'Content-Type':'application/json','X-Admin-Action':'publish'}:{})},...(data?{body:JSON.stringify(data)}:{})});}catch(e){throw Error('Network request failed: '+e.message);}const raw=await r.text();let x;try{x=JSON.parse(raw);}catch{throw Error('HTTP '+r.status+' — '+(r.redirected?'Login redirect; sign in again.':raw.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,220)||'Empty server response'));}if(!r.ok)throw Error('HTTP '+r.status+' — '+(x.error||x.message||JSON.stringify(x).slice(0,300)));return x;}
function draftExists(){try{return !!localStorage.getItem(DRAFT);}catch{return false;}}
function toggleDraft(){$('resume').hidden=!draftExists();}
function drawList(){
 const out=$('items');out.replaceChildren();
 const addRow=p=>{
  const row=node('div',undefined,'row listing-row');
  const thumb=node(p.view?'a':'div',undefined,'listing-thumb');if(p.view){thumb.href=p.view;thumb.setAttribute('aria-label','View '+p.address);}
  if(p.thumbnail){const img=node('img');img.src=p.thumbnail+'?v='+encodeURIComponent(state.version);img.alt=p.thumbnailAlt||p.address;thumb.append(img);}else{thumb.append(node('span','No photo','listing-placeholder'));}
  const label=node('span',undefined,'listing-label');label.append(node('strong',p.address),node('div',p.subtitle,'muted'));
  const actions=node('div',undefined,'listing-buttons');
  if(p.editUrl){const b=link('Edit',p.editUrl);b.className='listing-button';actions.append(b);}else{const b=button('Edit',p.editAction);b.className='secondary listing-button';actions.append(b);}
  if(p.view){const v=link('View listing',p.view);v.className='listing-button listing-view';actions.append(v);}
  row.append(thumb,label,actions);out.append(row);
 };
 const fixed=state.fixed||[];
 for(const p of fixed.filter(p=>p.edit==='/admin/'))addRow({...p,editUrl:p.edit});
 for(const p of state.items)addRow({address:p.address,thumbnail:p.photos.length?'/rentals/'+p.slug+'/photos/'+p.photos[0].id+'.webp':'',thumbnailAlt:p.photos[0]?.alt,subtitle:(p.published?'Published · ':'Unpublished · ')+({inquire:'Inquire for availability',available:'Available now',upcoming:'Upcoming availability',rented:'Currently rented',unavailable:'Currently not available'}[p.status]||p.status)+(p.rates.length?' · $'+Math.min(...p.rates.map(r=>r.price)).toLocaleString('en-CA')+'/month':' · Contact for price'),editAction:()=>edit(p),view:p.published?'/rentals/'+p.slug+'/':''});
 for(const p of fixed.filter(p=>p.edit!=='/admin/'))addRow({...p,editUrl:p.edit});
 $('add').disabled=false;toggleDraft();
}
async function load(){message('Loading properties…');try{state=await api();drawList();message('Ready to manage properties.');return true;}catch(e){message(e.message);return false;}}
function drawRates(){const parent=$('rates');parent.replaceChildren();rateRows.forEach((r,i)=>{const row=node('div',undefined,'grid');for(const [key,label,type,max] of [['term','Rental term','text',80],['details','Furnishing / inclusions','text',160],['price','Monthly rent (CAD)','number',50000]]){const l=node('label',label);const input=node('input');input.type=type;input.value=r[key]??'';if(type==='number'){input.min=100;input.max=max;input.step=1;input.required=true;}else{input.maxLength=max;input.required=key==='term';}input.oninput=()=>r[key]=type==='number'?(input.value===''?'':Number(input.value)):input.value;l.append(input);row.append(l);}row.append(button('Remove rate',()=>{rateRows.splice(i,1);drawRates();}));parent.append(row);});$('add-rate').disabled=rateRows.length>=12;}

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

function drawPhotos(){const parent=$('photos');parent.replaceChildren();photos.forEach((p,i)=>{const row=node('div',undefined,'row');const img=node('img');img.src='/rentals/'+editing.slug+'/photos/'+p.id+'.webp?v='+encodeURIComponent(state.version);img.alt=p.alt;const label=node('label','Photo description'+(i===0?' (cover)':''));const input=node('input');input.value=p.alt;input.maxLength=160;input.oninput=()=>p.alt=input.value;label.append(input);row.append(img,label);for(const [delta,caption] of [[-1,'Up'],[1,'Down']]){const b=button(caption,()=>{[photos[i],photos[i+delta]]=[photos[i+delta],photos[i]];drawPhotos();});b.disabled=i+delta<0||i+delta>=photos.length;row.append(b);}row.append(button('Remove',()=>{photos.splice(i,1);drawPhotos();}));parent.append(row);});photoSort(parent,photos,drawPhotos,{locked:()=>busy,changed:()=>photoMessage('Photo order changed. Click Publish changes to save.','info')});selection();}
function edit(p=null,local=null){editing=p;const v=p||local||{city:'Ottawa',beds:2,baths:1,area:0,furnishing:'Flexible',status:'inquire',rates:[{term:'12 months',details:'',price:''}],photos:[]};$('form-title').textContent=p?'Edit '+p.address:'Add property';for(const key of textFields)$(key).value=v[key]??'';for(const k of ['beds','baths','area'])$(k).value=v[k]??'';$('availability').value=v.status||'inquire';listingRows(v.links??(v.external?[{name:'External advertisement',url:v.external}]:[]));$('slug').readOnly=!!p;rateRows=(v.rates||[]).map(r=>({...r}));photos=(p?.photos||[]).map(x=>({...x}));$('photo-file').value='';$('photo-alt').value='';$('upload-meter').hidden=true;$('upload-progress').dataset.kind='info';selection();$('draft').hidden=!!p;$('unpublish').hidden=!p?.published;$('publish').textContent=p?.published?'Publish changes':'Publish listing';drawRates();drawPhotos();$('list').hidden=true;$('property-editor').hidden=false;message(p?'Editing '+p.address:'Create a new rental listing.');window.scrollTo(0,0);}
function collect(published){const p={published,links:collectLinks(),status:$('availability').value,rates:rateRows.map(r=>({...r,price:r.price===''?0:Number(r.price)})),photos:photos.map(x=>({...x}))};for(const k of textFields)p[k]=$(k).value.trim();for(const k of ['beds','baths','area'])p[k]=Number($(k).value);return p;}
function closeEditor(){$('property-editor').hidden=true;$('list').hidden=false;editing=null;message('Ready to manage properties.');toggleDraft();}
function lock(on){busy=on;for(const id of ['publish','preview','draft','unpublish','cancel','add-rate','photo-file','photo-alt','upload-photos'])$(id).disabled=on;selection();}
async function convert(file){if(file.size>15000000)throw Error('Choose a photo smaller than 15 MB.');const bitmap=await createImageBitmap(file);const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close();const blob=await new Promise(resolve=>c.toBlob(resolve,'image/webp',.78));if(!blob||blob.type!=='image/webp'||blob.size>1000000)throw Error('Image could not be converted to a WebP under 1 MB.');return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);});}
async function save(published,photoOnly=false){
 if(busy||!state)return;
 if(published&&(!photoOnly||!editing)&&!$('property-editor').reportValidity()){photoMessage('Please complete the required property fields before publishing.','error');return;}
 const files=published?Array.from($('photo-file').files):[];if(photoOnly&&!files.length){photoMessage('Choose at least one photo first.','error');return;}
 if(published&&photos.length+files.length>50){message('Maximum 50 photos per property. Remove some photos or select fewer files.');return;}
 if(!photoOnly&&!confirm(published?'Publish this property and upload '+files.length+' new photo(s)?':'Remove this listing from the public website? For rented properties, cancel and change Availability instead.'))return;
 lock(true);let completed=0,slug='',committed=false,selected=[],attempted=false;
 try{
  const property=photoOnly&&editing?{...editing,photos:editing.photos.map(v=>({...v})),published:editing.published}:published?collect(true):{...editing,published:false};slug=property.slug;if(property.photos.length+files.length>50)throw Error('Maximum 50 photos per property.');
  const prefix=$('photo-alt').value.trim(),batches=[];let batch=[],size=0;
  for(const [i,file] of files.entries()){
   photoMessage('Compressing photo '+(i+1)+' of '+files.length+'…','info',Math.round(i/files.length*35));
   const id='p-'+crypto.randomUUID(),base64=await convert(file);
   if(batch.length>=1||size+base64.length>1400000){batches.push(batch);batch=[];size=0;}
   const alt=prefix?prefix+(files.length>1?' '+(i+1):''):'';
   batch.push({id,base64,alt});selected.push({id,file});size+=base64.length;
  }
  if(batch.length||!batches.length)batches.push(batch);
  let version=state.version,create=!editing;
  for(const [i,group] of batches.entries()){
   property.photos.push(...group.map(({id,alt})=>({id,alt})));
   photoMessage('Uploading batch '+(i+1)+' of '+batches.length+' · '+completed+' of '+files.length+' photos saved…','info',files.length?35+Math.round(completed/files.length*65):35);
   attempted=true;
   const r=await api('POST',{version,create,property,uploads:group.map(({id,base64})=>({id,base64}))});
   version=r.version;create=false;committed=true;completed+=group.length;
   photoMessage('Saved '+completed+' of '+files.length+' photos.','info',files.length?35+Math.round(completed/files.length*65):100);
  }
  if(!editing){try{localStorage.removeItem(DRAFT);}catch{}}
  if(photoOnly){const latest=await api();state=latest;drawList();const saved=latest.items.find(p=>p.slug===slug);if(!saved)throw Error('Saved property could not be verified.');editing=saved;photos=saved.photos.map(v=>({...v}));$('slug').readOnly=true;$('photo-file').value='';$('publish').textContent='Publish changes';$('unpublish').hidden=!saved.published;$('draft').hidden=true;drawPhotos();selection();photoMessage('Upload successful: '+completed+' new photo(s). '+saved.photos.length+' photos verified in GitHub. Public website updates after Cloudflare deployment.','success',100);return;}
  closeEditor();const loaded=await load();
  message(published?'Published '+completed+' new photo(s). Cloudflare must deploy the final commit before they appear publicly.'+(loaded?'':' Reload the dashboard.'):'Listing unpublished; deployment pending.');
 }catch(e){
  const reason=e.message;
  if(attempted){
   try{
    state=await api();drawList();const saved=state.items.find(p=>p.slug===slug);
    if(saved&&(committed||selected.some(v=>saved.photos.some(p=>p.id===v.id)))){
     const ids=new Set(saved.photos.map(p=>p.id));const remaining=selected.filter(v=>!ids.has(v.id));
     completed=selected.length-remaining.length;
     edit(saved);
     const transfer=new DataTransfer();for(const v of remaining)transfer.items.add(v.file);$('photo-file').files=transfer.files;
     message('Saved '+completed+' of '+files.length+' photos. '+remaining.length+' remaining files selected for retry. '+reason);
    }else message(reason);
   }catch{message(reason+' Reload the property and check which photos were saved before retrying.');}
  }else message(reason);
  $('upload-progress').dataset.kind='error';selection();if(!photoOnly)window.scrollTo(0,0);
 }finally{lock(false);drawRates();}
}
$('address').oninput=()=>{if(!editing&&!$('slug').dataset.manual){$('slug').value=$('address').value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80).replace(/-$/,'');}};
$('slug').oninput=()=>{$('slug').dataset.manual='1';};
$('add').onclick=()=>{$('slug').dataset.manual='';edit();};
$('resume').onclick=()=>{try{$('slug').dataset.manual='1';edit(null,JSON.parse(localStorage.getItem(DRAFT)));}catch{message('Unable to read saved draft.');}};
$('add-rate').onclick=()=>{rateRows.push({term:'',details:'',price:''});drawRates();};
$('draft').onclick=()=>{try{localStorage.setItem(DRAFT,JSON.stringify(collect(false)));message('Text draft saved in this browser. Photos must be selected again.');window.scrollTo(0,0);}catch{message('Unable to save draft in this browser.');}};
$('cancel').onclick=()=>{if(!busy&&confirm('Discard unsaved changes?'))closeEditor();};
$('unpublish').onclick=()=>save(false);
$('property-editor').onsubmit=e=>{e.preventDefault();save(true);};
$('photo-file').onchange=()=>{selection();$('upload-meter').hidden=true;photoMessage($('photo-file').files.length?'Photos selected. Click Upload photos to save them.':'Select photos to begin.');};
$('upload-photos').onclick=()=>save(true,true);
let previewURLs=[];
function clearPreview(){for(const url of previewURLs)URL.revokeObjectURL(url);previewURLs=[];$('preview-content').replaceChildren();}
$('preview').onclick=()=>{
 if(busy||!$('property-editor').reportValidity())return;
 clearPreview();const p=collect(true),out=$('preview-content');
 out.append(node('h2',p.title),node('p',p.address+', '+p.city),node('p','Availability: '+({inquire:'Inquire',available:'Available now',upcoming:'Upcoming',rented:'Currently rented',unavailable:'Currently not available'}[p.status])),node('p',(p.beds===0?'Studio':p.beds+' bedrooms')+' · '+p.baths+' bathrooms · '+(p.area?p.area+' sq. ft. · ':'')+p.furnishing+' · Minimum 30 consecutive nights','muted'));
 const gallery=node('div',undefined,'grid');
 for(const photo of photos){const img=node('img');img.src='/rentals/'+p.slug+'/photos/'+photo.id+'.webp';img.alt=photo.alt||p.address;img.className='preview-image';gallery.append(img);}
 for(const file of $('photo-file').files){const img=node('img'),url=URL.createObjectURL(file);previewURLs.push(url);img.src=url;img.alt='Selected photo';img.className='preview-image';gallery.append(img);}
 out.append(gallery);
 for(const [heading,content] of [['About the home',p.description],['Privacy and access',p.access],['Amenities',p.features],['Utilities and services',p.utilities]])if(content){out.append(node('h2',heading));for(const line of content.split(/\n+/))out.append(node('p',line));}
 out.append(node('h2','Monthly pricing'));
 for(const rate of p.rates)out.append(node('p',rate.term+' · '+rate.details+' · $'+Number(rate.price).toLocaleString('en-CA')+'/month'));
 $('property-editor').hidden=true;$('preview-panel').hidden=false;window.scrollTo(0,0);message('Local preview — nothing has been published.');
};
$('close-preview').onclick=()=>{clearPreview();$('preview-panel').hidden=true;$('property-editor').hidden=false;message('Back to editor.');};

load();
