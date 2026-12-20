// Additional rental listings. Only published (or formerly published) data lives in GitHub.
const BASE='https://rentottawawest.ca', LEGACY='11-khymer-court';
const INDEX='data/additional-listings.json', SITEMAP='public/sitemap.xml';
const STATUSES={inquire:'Inquire for current availability.',available:'Available now.',upcoming:'Upcoming availability — contact us for dates.',rented:'Currently rented — inquire about future availability.',unavailable:'Currently not available — inquire about future availability.'};
const availabilityLabel=p=>p.status==='upcoming'?(p.description.match(/Expected availability: ([^\n]+)\./)?.[1]?'Expected availability: '+p.description.match(/Expected availability: ([^\n]+)\./)[1]+'.':STATUSES[p.status]):STATUSES[p.status];
const FURNISH=['Unfurnished','Semi-furnished','Fully furnished','Flexible','Not specified'];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const money=n=>n.toLocaleString('en-CA');
const path=p=>'/rentals/'+p.slug+'/';
const almaRender='/for-sale/97-elma-street-west/file_000000002d8881f5a516f26d018a385a.png';
const isAlma=p=>['97-alma-street-west-main','97-alma-street-west-upper'].includes(p.slug);
const photoPath=(p,n)=>'/rentals/'+p.slug+'/photos/'+n+'.webp';
const price=p=>p.rates.length?Math.min(...p.rates.map(r=>r.price)):null;
const priceLabel=(p,monthly=false)=>price(p)===null?'Contact for price':'$'+money(price(p))+(monthly?'/month':'');
const active=p=>p.published===true;
const jsonScript=x=>JSON.stringify(x).replace(/</g,'\\u003c');
function fail(Failure,msg,status=400){throw new Failure(status,msg);}

const platforms=['Facebook Marketplace','Zumper','Kijiji','Rentals.ca','RentBoard','Realtor.ca'];
function cleanLinks(value,Failure){
 if(!Array.isArray(value)||value.length>20)fail(Failure,'Enter up to 20 external listing links.');
 return value.map(v=>{if(!v||typeof v.name!=='string'||!v.name.trim()||v.name.length>80||typeof v.url!=='string'||v.url.length>500)fail(Failure,'Check listing link name and URL.');let u;try{u=new URL(v.url);}catch{fail(Failure,'Enter a valid listing URL.');}if(u.protocol!=='https:'||u.username||u.password)fail(Failure,'Listing links must use HTTPS.');return {name:v.name.trim(),url:v.url.trim()};});
}
function officialLinks(links){
 return '<section id="verified-listings" class="inquiry-card"><h2>Official Listings &amp; Verification</h2><p>RentOttawaWest.ca is the official source for this property. Confirm any external advertisement with us before sending money or personal information.</p>'+(links.length?'<div class="actions">'+links.map(v=>'<a class="btn btn-secondary" href="'+esc(v.url)+'" rel="noopener noreferrer">View official '+esc(v.name)+' listing</a>').join('')+'</div>':'<p>No external advertisements are currently linked for this property.</p>')+'<p><a href="/rental-safety/">Read our rental safety and payment policies</a>.</p></section>';
}
const linksEditor='<section><h2>Official external listing links</h2><p class="muted">Only completed links appear on this property page. Add or remove links as needed.</p><div id="listing-links"></div><button type="button" id="add-listing-link">Add listing link</button></section>';
function sortPortfolio(home){
 const start='<!-- legacy-rental:start -->',end='<!-- legacy-rental:end -->',a='<!-- additional-rentals:start -->',b='<!-- additional-rentals:end -->';
 const i=home.indexOf(start),j=home.indexOf(end),k=home.indexOf(a),l=home.indexOf(b);
 if(Math.min(i,j,k,l)<0)return home;
 const legacy=home.slice(i+start.length,j),other=home.slice(k+a.length,l);
 const status=(legacy.match(/data-admin-availability="([^"]+)"/)||[])[1]||'inquire';
 const rank={available:0,upcoming:1,inquire:2,rented:3,unavailable:3};
 const legacyBlock=start+legacy+end,otherBlock=a+other+b;
 // CSS order applies within the portfolio grid, without changing editable markers.
 return home.replace(legacyBlock,start+legacy.replace(/class="card cover portfolio-card"(?: style="[^"]*")?/,'class="card cover portfolio-card" style="order:'+rank[status]+'"')+end);
}

function clean(d,Failure){
 const str=(v,n,required=true)=>{if(typeof v!=='string'||v.length>n||(required&&!v.trim()))fail(Failure,'Check required text fields and their length.');return v.trim();};
 if(!d||typeof d!=='object')fail(Failure,'Missing listing.');
 const slug=str(d.slug,80);
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug===LEGACY)fail(Failure,'Choose a unique URL slug other than 11-khymer-court.');
 const p={slug,address:str(d.address,160),city:str(d.city,80),postal:str(d.postal||'',20,false),title:str(d.title,160),description:str(d.description,5000),features:str(d.features||'',1600,false),access:str(d.access||'',1500,false),utilities:str(d.utilities||'',1000,false),furnishing:str(d.furnishing,40),status:str(d.status,20),published:d.published===true,external:str(d.external||'',500,false)};
 if(!FURNISH.includes(p.furnishing)||!Object.hasOwn(STATUSES,p.status))fail(Failure,'Choose furnishing and availability.');
 for(const [k,min,max,half] of [['beds',0,20,false],['baths',0.5,20,true],['area',0,50000,false]]){const v=d[k];if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||!Number.isInteger(v*(half?2:1)))fail(Failure,'Check bedrooms, bathrooms and square footage.');p[k]=v;}
 p.links=cleanLinks(d.links??(p.external?[{name:'External advertisement',url:p.external}]:[]),Failure);p.external='';
 if(p.external){let u;try{u=new URL(p.external);}catch{fail(Failure,'Enter a valid external listing link.');}if(u.protocol!=='https:'||u.username||u.password)fail(Failure,'External listing link must use HTTPS.');}
 if(!Array.isArray(d.rates)||d.rates.length>12)fail(Failure,'Enter up to 12 monthly rates.');
 p.rates=d.rates.map(r=>{if(!r||!Number.isInteger(r.price)||r.price<100||r.price>50000)fail(Failure,'Monthly rates must be whole dollars from 100 to 50,000.');return {term:str(r.term,80),details:str(r.details||'',160,false),price:r.price};});
 if(!Array.isArray(d.photos)||d.photos.length>50)fail(Failure,'Up to 50 photos per property.');
 p.photos=d.photos.map(v=>{if(!v||!/^p-[a-z0-9-]{4,64}$/.test(v.id))fail(Failure,'Invalid photo identifier.');return {id:v.id,alt:str(v.alt||'',160,false)};});
 if(new Set(p.photos.map(v=>v.id)).size!==p.photos.length)fail(Failure,'Duplicate photo.');
 // Photos may be added after a listing is published.
 return p;
}
function card(p){
 const u=path(p), photo=p.photos[0],tags=[p.beds===0?'Studio':p.beds+' bedrooms',p.baths+(p.baths===1?' bathroom':' bathrooms'),...(p.area?[money(p.area)+' sq. ft.']:[]),...(p.furnishing==='Not specified'?[]:[p.furnishing]),'30 consecutive nights minimum'];
 return '<div class="card cover portfolio-card" style="order:'+({available:0,upcoming:1,inquire:2,rented:3,unavailable:3}[p.status])+'">'+'<a class="portfolio-cover-link" href="'+u+'" aria-label="View property details for '+esc(p.address)+'">'+(photo?'<img src="'+photoPath(p,photo.id)+'" alt="'+esc(photo.alt||p.address)+'" loading="lazy">':isAlma(p)?'<img src="'+almaRender+'" alt="Concept rendering of proposed finished exterior" loading="lazy">':'<div class="photo-pending">Photos coming soon</div>')+'</a>'+'<div class="cardbody">'+(!photo&&isAlma(p)?'<p class="subtle">Concept rendering — illustration only.</p>':'')+'<p class="eyebrow">'+esc(p.address+' · '+p.city)+'</p><h3>'+esc(p.title)+'</h3><div class="tags">'+tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div><a class="availability" data-availability="'+p.status+'" href="#rental-contact" style="text-decoration:none;display:inline-block">'+esc(availabilityLabel(p))+'</a><p class="price">'+priceLabel(p,true)+'</p><p>'+esc(p.description.slice(0,240))+(p.description.length>240?'…':'')+'</p><p><a class="property-link" href="'+u+'#pricing">See pricing and rental options →</a></p><a class="btn" href="'+u+'">View property details</a></div></div>';
}
function block(s,name,value,before,Failure){
 const a='<!-- '+name+':start -->',b='<!-- '+name+':end -->',start=s.indexOf(a),end=s.indexOf(b);
 if(start>=0&&end>=start)return s.slice(0,start)+a+value+b+s.slice(end+b.length);
 if(!s.includes(before))fail(Failure,'Public page layout changed. Nothing was published.',409);
 return s.replace(before,()=>a+value+b+before);
}
function homePage(home,properties,Failure){
 return sortPortfolio(block(home,'additional-rentals',properties.filter(active).map(card).join(''),'</section><section id="rental-contact"',Failure)
 // Initial insertion marker is immediately before the closing rentals section, not inside the original card.
 .replace(/<!-- additional-rentals:start -->([\s\S]*?)<!-- additional-rentals:end --><\/div><\/div><\/section>/,(_,cards)=>'</div></div><!-- additional-rentals:start -->'+cards+'<!-- additional-rentals:end --></section>'));
}
function contactPage(contact,properties,Failure){
 const opts=properties.filter(active).map(p=>({slug:p.slug,address:p.address+', '+p.city,rates:p.rates.map(r=>r.term+(r.details?' – '+r.details:'')+' ($'+money(r.price)+'/month)')}));
 const select='<label class="wide">Rental property<select name="property" required><option value="11 Khymer Court, Ottawa">11 Khymer Court, Ottawa</option>'+opts.map(o=>'<option value="'+esc(o.address)+'" data-slug="'+o.slug+'">'+esc(o.address)+'</option>').join('')+'<option value="General inquiry">General inquiry / not sure</option></select></label>';
 for(const id of ['email','application','callback']){
 const start='<form id="'+id+'-form"';
 const idx=contact.indexOf(start);if(idx<0)fail(Failure,'Contact form layout changed.',409);
 const grid=contact.indexOf('<div class="form-grid">',idx);if(grid<0)fail(Failure,'Contact form layout changed.',409);
 const at=grid+'<div class="form-grid">'.length;
 const tag='<!-- property-select-'+id+':start -->',end='<!-- property-select-'+id+':end -->';
 if(contact.includes(tag)){const i=contact.indexOf(tag),j=contact.indexOf(end,i);if(j<0)fail(Failure,'Contact selector marker missing.',409);contact=contact.slice(0,i)+tag+select+end+contact.slice(j+end.length);}
 else contact=contact.slice(0,at)+tag+select+end+contact.slice(at);
 }
 contact=contact.replace('Contact us about move-in dates, furnishing options, lease terms and arranging a viewing at 11 Khymer Court.','Contact us about move-in dates, furnishing options, lease terms and arranging a viewing at our rental properties.').replace('Apply for 11 Khymer Court, Ottawa. This initial application','Choose the property you are interested in. This initial application');
 return block(contact,'additional-contact-data','<script type="application/json" id="additional-property-data">'+jsonScript(opts)+'</script><script src="/property-contact.js?v=1" defer></script>','</body>',Failure);
}
function almaPlans(p){
 const upper=p.slug==='97-alma-street-west-upper',main=p.slug==='97-alma-street-west-main';
 if(!upper&&!main)return '';
 const base='/for-sale/97-elma-street-west/';
 const plan=upper?'Screenshot%202026-12-03%20162347.png':'Screenshot%202026-12-03%20162315.png';
 const name=upper?'Upper Level':'Main Level';
 return '<section><h2>'+name+' floor plan</h2><p>Proposed layout; final construction may vary.</p><a href="'+base+plan+'"><img style="width:100%;height:auto" src="'+base+plan+'" alt="'+name+' two-bedroom rental floor plan" loading="lazy"></a></section>'+(p.photos.length?'<section><h2>Proposed exterior</h2><p>Concept rendering — illustration only, not a photograph of the finished home.</p><a href="'+base+'file_000000002d8881f5a516f26d018a385a.png"><img style="width:100%;height:auto" src="'+base+'file_000000002d8881f5a516f26d018a385a.png" alt="Concept rendering of the proposed exterior at 97 Alma Street West" loading="lazy"></a></section>':'');
}
function listingPage(p,home,legacy,Failure){
 const url=BASE+path(p), title=p.title+' | '+p.address, desc=p.description.slice(0,200),cover=p.photos.length?BASE+photoPath(p,p.photos[0].id):isAlma(p)?BASE+almaRender:null;
 const schema={'@context':'https://schema.org','@type':'RealEstateListing',name:p.title,url,description:p.description,mainEntity:{'@type':'Accommodation',name:p.address,address:{'@type':'PostalAddress',streetAddress:p.address,addressLocality:p.city,addressRegion:'ON',postalCode:p.postal,addressCountry:'CA'},numberOfBedrooms:p.beds,numberOfBathroomsTotal:p.baths,...(p.area?{floorSize:{'@type':'QuantitativeValue',value:p.area,unitCode:'FTK'}}:{}),image:p.photos.map(v=>BASE+photoPath(p,v.id))},offers:p.rates.map(r=>({'@type':'Offer',name:r.term+' '+r.details,url,priceSpecification:{'@type':'UnitPriceSpecification',price:r.price,priceCurrency:'CAD',unitText:'month'},...((p.status==='rented'||p.status==='unavailable')?{availability:'https://schema.org/OutOfStock'}:p.status==='available'?{availability:'https://schema.org/InStock'}:{})}))};
 const header=(home.match(/<header>[\s\S]*?<\/header>/)||[])[0];
 let policy=(legacy.match(/<div class="minimum-policy"[\s\S]*?<\/div>/)||[])[0];
 const footer=(home.match(/<footer>[\s\S]*?<\/body><\/html>/)||[])[0];
 if(p.city!=='Ottawa'&&policy)policy=policy.replace('This minimum term reflects the duration threshold in the City of Ottawa Short-Term Rental By-law No. 2021-104.','This is our minimum rental term.');
 if(!header||!policy||!footer)fail(Failure,'Website template changed.',409);
 const closed=['rented','unavailable'].includes(p.status);const actions='<div class="rental-actions">'+(closed?'<a class="rental-action primary-action" href="/contact/?property='+p.slug+'#email"><span>Inquire about future availability</span><small>Ask about future rental dates</small></a>':'<a class="rental-action primary-action" href="/contact/?property='+p.slug+'#application"><span>Submit rental application</span><small>Start your application</small></a>')+'<a class="rental-action" data-chat href="https://tawk.to/chat/6b0ed70f78a8253cfb400283/1k8ovg5aq"><span>Contact via chat</span><small>Chat or leave a message</small></a><a class="rental-action" href="/contact/?property='+p.slug+'#email"><span>Contact via email</span><small>Send us your questions</small></a><a class="rental-action" href="/contact/?property='+p.slug+'#callback"><span>Request a callback</span><small>We will call you back</small></a></div>';
 const gallery=p.photos.map((v,i)=>'<a href="'+photoPath(p,v.id)+'"><img src="'+photoPath(p,v.id)+'" alt="'+esc(v.alt||p.address+' rental photograph')+'" '+(i===0?'fetchpriority="high"':'loading="lazy"')+'></a>').join('');
 const tags=[p.beds===0?'Studio':p.beds+' bedrooms',p.baths+(p.baths===1?' bathroom':' bathrooms'),...(p.area?[money(p.area)+' sq. ft.']:[]),...(p.furnishing==='Not specified'?[]:[p.furnishing]),'30 consecutive nights minimum'];
 const paragraphs=s=>esc(s).split(/\n+/).filter(Boolean).map(x=>'<p>'+x+'</p>').join('');
 return '<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><meta name="description" content="'+esc(desc)+'"><link rel="canonical" href="'+url+'"><meta property="og:type" content="website"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+url+'">'+(cover?'<meta property="og:image" content="'+cover+'">':'')+'<link rel="stylesheet" href="/styles.css?v=5"><script type="application/ld+json">'+jsonScript(schema)+'</script></head><body><a class="skip" href="#main">Skip to content</a>'+header+'<main id="main"><p class="eyebrow"><a href="/#rentals">Rentals</a> / '+esc(p.city==='Ottawa'?'Ottawa area':p.city)+'</p><h1>'+esc(p.title)+'</h1><p class="subtle">'+esc(p.address+', '+p.city+', ON '+p.postal)+'</p><div class="tags">'+tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div><p class="availability" data-availability="'+p.status+'">'+esc(availabilityLabel(p))+'</p>'+(isAlma(p)?'':policy)+'<div class="listing-quick-actions">'+actions+'</div>'+(!gallery&&isAlma(p)?'<section><p class="subtle"><strong>Concept rendering — proposed finished exterior (illustration only).</strong></p><a href="'+almaRender+'"><img src="'+almaRender+'" alt="Concept rendering of the proposed finished exterior at 97 Alma Street West" style="display:block;width:100%;height:auto;border-radius:12px" fetchpriority="high"></a></section>':'<div class="gallery" aria-label="Property photographs">'+(gallery||'<p class="photo-pending">Photos coming soon</p>')+'</div>')+'<div class="layout"><div><section><h2>About the home</h2>'+paragraphs(p.description)+(p.access?'<h3>Privacy and access</h3>'+paragraphs(p.access):'')+(p.features?'<ul class="features">'+p.features.split(/\n+/).filter(Boolean).map(f=>'<li>'+esc(f)+'</li>').join('')+'</ul>':'')+'</section>'+almaPlans(p)+'<section id="pricing"><h2>Rental pricing and options</h2><div class="rategrid">'+(p.rates.length?p.rates.map(r=>'<article class="rate"><h3>'+esc(r.term)+'</h3><p>'+esc(r.details)+'</p><strong>$'+money(r.price)+' <small>CAD/month</small></strong></article>').join(''):'<p>Contact us for monthly rent and rental terms.</p>')+'</div>'+(p.utilities?'<div class="included"><h3>Utilities and services</h3>'+paragraphs(p.utilities)+'</div>':'')+'</section>'+officialLinks(p.links??(p.external?[{name:'External advertisement',url:p.external}]:[]))+'</div><aside class="aside"><p class="eyebrow">Monthly rent</p><p class="price">'+priceLabel(p)+'</p><p>'+esc(availabilityLabel(p))+'</p><p><a href="#pricing">See rental options</a></p>'+actions+'</aside></div></main>'+footer.replace('</body>','<script src="/photo-gallery.js?v=1" defer></script></body>');
}
export function createCatalog({git,snapshot,decode,bytes,Failure,json,headers}){
 async function read(env,file,head){const x=await git(env,'/contents/'+file+'?ref='+head);if(x.encoding!=='base64'||typeof x.content!=='string')fail(Failure,'Unexpected catalog file response.',502);return decode(x.content.replace(/\s/g,''));}
 async function state(env){const snap=await snapshot(env);const [raw,sitemap]=await Promise.all([read(env,INDEX,snap.head),read(env,SITEMAP,snap.head)]);const items=JSON.parse(raw);if(!Array.isArray(items))fail(Failure,'Invalid property index.',500);return {snap,items,sitemap};}
 async function load(env){
 const {snap,items}=await state(env);const [home,legacy]=snap.contents;
 const cover=home.match(/<img src="(\/[a-z-]+\.webp)"[^>]*fetchpriority="high"/)?.[1]||'/exterior.webp';
 const status=legacy.match(/data-admin-availability="([^"]+)"/)?.[1]||'inquire';
 const rate=legacy.match(/<p class="price">From \$([\d,]+)<\/p>/)?.[1];
 return {version:snap.head,items,fixed:[{address:'11 Khymer Court',thumbnail:cover,subtitle:'Published · '+STATUSES[status]+(rate?' · From $'+rate+'/month':''),edit:'/admin/',view:'/rentals/11-khymer-court/'}]};
}
 async function save(env,d){
 const {snap,items,sitemap}=await state(env);if(d.version!==snap.head)fail(Failure,'Repository changed. Reload before saving.',409);
 const p=clean(d.property,Failure),old=items.find(x=>x.slug===p.slug);
 if(d.create===true&&old)fail(Failure,'That property URL already exists.',409);
 if(d.create!==true&&!old)fail(Failure,'Property not found.',404);
 if(!p.published&&!old)fail(Failure,'New drafts are saved in your browser, not GitHub.');
 if(items.length>=40&&!old)fail(Failure,'This version supports up to 40 additional properties.');
 const uploads=d.uploads||[];if(!Array.isArray(uploads)||uploads.length>8)fail(Failure,'Upload up to eight photos per save.');
 if(uploads.reduce((n,u)=>n+(typeof u?.base64==='string'?u.base64.length:0),0)>8500000)fail(Failure,'Combined photos are too large; publish fewer at once.');
 const entries=[];const known=new Set((old?.photos||[]).map(v=>v.id));
 for(const u of uploads){if(!u||!p.photos.some(v=>v.id===u.id)||typeof u.base64!=='string'||u.base64.length>1400000||!/^[A-Za-z0-9+/]+={0,2}$/.test(u.base64))fail(Failure,'Invalid or oversized photo.');const b=bytes(u.base64.slice(0,24));if(b.length<16||String.fromCharCode(...b.slice(0,4))!=='RIFF'||String.fromCharCode(...b.slice(8,12))!=='WEBP')fail(Failure,'Only WebP photos are accepted.');const blob=await git(env,'/git/blobs','POST',{content:u.base64,encoding:'base64'});entries.push({path:'public'+photoPath(p,u.id),mode:'100644',type:'blob',sha:blob.sha});known.add(u.id);}
 if(p.photos.some(v=>!known.has(v.id)))fail(Failure,'Upload the missing photo before saving.');
 for(const v of old?.photos||[])if(!p.photos.some(x=>x.id===v.id))entries.push({path:'public'+photoPath(p,v.id),mode:'100644',type:'blob',sha:null});
 const updated=old?items.map(x=>x.slug===p.slug?p:x):[...items,p];
 const [home,legacy,contact]=snap.contents;
 const put=(path,content)=>entries.push({path,mode:'100644',type:'blob',content});
 put(INDEX,JSON.stringify(updated,null,2)+'\n');
 put('public/index.html',homePage(home,updated,Failure));
 put('public/contact/index.html',contactPage(contact,updated,Failure));
 const loc=BASE+path(p), row='<url><loc>'+loc+'</loc></url>';
 let sm=sitemap.replaceAll(row,'');if(p.published){if(!sm.includes('</urlset>'))fail(Failure,'Sitemap format changed.',409);sm=sm.replace('</urlset>',row+'</urlset>');}put(SITEMAP,sm);
 if(isAlma(p)){const overviewPath='public/rentals/97-alma-street-west/index.html';let overview=await read(env,overviewPath,snap.head);for(const unit of updated.filter(isAlma)){const marker='<!-- '+unit.slug+'-price -->';const end='<!-- /'+unit.slug+'-price -->';const start=overview.indexOf(marker),stop=overview.indexOf(end);if(start>=0&&stop>start)overview=overview.slice(0,start+marker.length)+esc(priceLabel(unit,true))+(price(unit)===null?'':' + utilities')+overview.slice(stop);}put(overviewPath,overview);}
 const pagePath='public'+path(p)+'index.html';
 if(p.published)put(pagePath,listingPage(p,home,legacy,Failure));else if(old?.published)entries.push({path:pagePath,mode:'100644',type:'blob',sha:null});
 const tree=await git(env,'/git/trees','POST',{base_tree:snap.tree,tree:entries});
 const commit=await git(env,'/git/commits','POST',{message:(p.published?'Publish rental: ':'Unpublish rental: ')+p.slug,tree:tree.sha,parents:[snap.head]});
 await git(env,'/git/refs/heads/main','PATCH',{sha:commit.sha,force:false});return {version:commit.sha};
 }
 function page(){return new Response('<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Manage properties | RentOttawaWest</title><link rel="stylesheet" href="/admin-editor.css?v=3"></head><body><main><header><h1>Manage properties</h1><a href="/">View website</a><a href="/cdn-cgi/access/logout">Sign out</a></header><p id="status" role="status" aria-live="polite">Loading properties…</p><section id="list"><h2>Your listings</h2><div id="items"></div><button id="add" type="button" disabled>Add property</button> <button id="resume" class="secondary" type="button" hidden>Resume local draft</button></section><section id="admin-links"><h2>Inquiries and traffic</h2><p><a href="https://dashboard.tawk.to/">Live chat dashboard</a> · <a href="https://mail.google.com/">Email inbox</a> · <a href="https://dash.cloudflare.com/">Cloudflare analytics</a> · <a href="https://analytics.google.com/analytics/web/" target="_blank" rel="noopener noreferrer">Google Analytics</a> · <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer">Google Search Console</a></p></section><form id="property-editor" hidden novalidate><section><h2 id="form-title">Add property</h2><div class="grid"><label>Street address<input id="address" required maxlength="160"></label><label>City / community<input id="city" required maxlength="80" value="Ottawa"></label><label>Postal code<input id="postal" maxlength="20"></label><label>Listing URL slug<input id="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="80"></label><label>Bedrooms (0 = studio)<input id="beds" type="number" min="0" max="20" step="1" required></label><label>Bathrooms<input id="baths" type="number" min=".5" max="20" step=".5" required></label><label>Square feet (0 if unknown)<input id="area" type="number" min="0" max="50000" required></label><label>Furnishing<select id="furnishing"><option>Flexible</option><option>Not specified</option><option>Unfurnished</option><option>Semi-furnished</option><option>Fully furnished</option></select></label><label>Availability<select id="availability"><option value="inquire">Inquire</option><option value="available">Available now</option><option value="upcoming">Upcoming</option><option value="rented">Rented</option><option value="unavailable">Currently not available</option></select></label></div><label>Listing title<input id="title" maxlength="160" required></label><label>Description<textarea id="description" rows="5" maxlength="5000" required></textarea></label><label>Privacy and access<textarea id="access" rows="3" maxlength="1500"></textarea></label><label>Amenities (one per line)<textarea id="features" rows="4" maxlength="1600"></textarea></label><label>Utilities / services and inclusions<textarea id="utilities" rows="3" maxlength="1000"></textarea></label></section>'+linksEditor+'<section><h2>Monthly pricing (CAD)</h2><p class="muted">Leave the rates empty to display Contact for price.</p><div id="rates"></div><button id="add-rate" type="button">Add rate</button><p class="muted">All rental terms must be at least 30 consecutive nights.</p></section><section><h2>Photos</h2><p class="muted">Drag photos by their numbered handles, select a position, or move a photo to first. First photo is the cover. Click Publish changes to save the order. Select up to 50 photos per property. Choose files, then click Upload photos. Existing listings save photos independently of other form changes. For a new listing, the first upload also publishes its details. To replace a photo, remove the old one and upload a new one. Add descriptive alt text after publishing.</p><div id="photos"></div><label>New photos<input id="photo-file" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><label>Photo description prefix (optional)<input id="photo-alt" maxlength="100"></label><p id="photo-selection" class="muted">No new photos selected.</p><button type="button" id="upload-photos">Upload photos</button><progress id="upload-meter" max="100" value="0" hidden></progress><p id="upload-progress" class="upload-status" role="status" aria-live="polite">Select photos to begin.</p></section><section><p class="muted">Use Availability to mark occupied homes without unpublishing. Photos can be added later. New drafts stay in this browser (text only; photos must be selected again). Published and previously published content is in a public GitHub repository. Unpublishing removes the live listing, homepage card and sitemap entry; old Git history and retained photo URLs are not private. Do not enter tenant records or confidential information.</p></section><div class="sticky"><button type="submit" id="publish">Publish listing</button> <button type="button" id="preview" class="secondary">Preview</button> <button type="button" id="draft" class="secondary">Save local draft</button> <button type="button" id="unpublish" class="secondary" hidden>Unpublish</button> <button type="button" id="cancel" class="secondary">Cancel</button></div></form><section id="preview-panel" hidden><h2>Listing preview</h2><div id="preview-content"></div><button type="button" id="close-preview" class="secondary">Back to editor</button></section></main><script src="/admin-properties.js?v=13" defer></script></body></html>',{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"}});}
 return {load,save,page};
}
export {clean,homePage,contactPage,listingPage,cleanLinks,officialLinks,linksEditor,sortPortfolio};
