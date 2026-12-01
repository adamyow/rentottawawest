'use strict';
(function(){
 const el=document.getElementById('additional-property-data');if(!el)return;
 let properties=[];try{properties=JSON.parse(el.textContent);}catch{return;}
 const forms=['email','application','callback'].map(x=>document.getElementById(x+'-form')).filter(Boolean);
 const slug=new URLSearchParams(location.search).get('property');
 for(const form of forms){
 const select=form.querySelector('select[name=property]');if(!select)continue;
 const found=Array.from(select.options).find(o=>o.dataset.slug===slug&&slug);
 if(found)select.value=found.value;
 if(form.id==='application-form'){
 const term=form.querySelector('select[name=term]');if(!term)continue;
 const original=Array.from(term.options).map(o=>o.cloneNode(true));
 const update=()=>{const previous=term.value;const selected=select.selectedOptions[0];const p=properties.find(x=>x.slug===selected?.dataset.slug);term.replaceChildren();
 if(p||select.value==='General inquiry'){for(const label of ['Select rental term',...(p?p.rates:[]),'Other / please contact me']){const o=document.createElement('option');o.value=label==='Select rental term'?'':label;o.textContent=label;term.append(o);}}
 else for(const o of original)term.append(o.cloneNode(true));
 if(Array.from(term.options).some(o=>o.value===previous))term.value=previous;
 };
 select.addEventListener('change',update);update();
 }
 }
})();