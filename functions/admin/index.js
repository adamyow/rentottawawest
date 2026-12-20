import {createSales} from '../../lib/sales.js';
import {createCatalog,cleanLinks,officialLinks,linksEditor,sortPortfolio} from '../../lib/catalog.js';
const ROOT='https://api.github.com/repos/adamyow/rentottawawest', HOST='rentottawawest.ca';
const files=['public/index.html','public/rentals/11-khymer-court/index.html','public/contact/index.html'];
const terms=['12 months','12 months','6–11 months','1–5 months'], types=['Semi-furnished','Fully furnished','Fully furnished','Fully furnished'];
const photos=['exterior.webp','living-room.webp','kitchen.webp','kitchen-dining.webp','primary-bedroom.webp','second-bedroom.webp','bathroom.webp','dining-room.webp','floor-plan.webp'];
const availability={inquire:'Inquire for current availability.',available:'Available now.',upcoming:'Upcoming availability — contact us for dates.',rented:'Currently rented — contact us about future availability.',unavailable:'Currently not available — contact us about future availability.'};
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
class Failure extends Error{constructor(status,message){super(message);this.status=status;}}
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const decode=s=>new TextDecoder().decode(bytes(s));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const unesc=s=>s.replace(/&(amp|lt|gt|quot|#39);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"})[k]);
const money=n=>n.toLocaleString('en-CA');
async function authorize(request,env){
 if(new URL(request.url).hostname!==HOST)throw new Failure(403,'Use the official admin address.');
 if(!env.ACCESS_TEAM_DOMAIN||!env.ACCESS_AUD||!env.ADMIN_EMAIL||!env.GITHUB_CONTENT_TOKEN)throw new Failure(503,'Admin setup incomplete. Configure Cloudflare Access and the required variables.');
 const domain=env.ACCESS_TEAM_DOMAIN.trim().replace(/^https:\/\//i,'').replace(/\/$/,'').toLowerCase();
 if(!/^[a-z0-9-]+\.cloudflareaccess\.com$/i.test(domain))throw new Failure(503,'Invalid Access team domain.');
 const issuer='https://'+domain;
 // Prefer the Access assertion header. If Pages does not forward it, accept
 // the application cookie only after the same full cryptographic verification.
 const assertion=request.headers.get('Cf-Access-Jwt-Assertion')?.trim();
 const cookie=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('CF_Authorization='))?.slice('CF_Authorization='.length);
 const token=assertion||cookie||'';
 if(!token)throw new Failure(401,'Access login not received (AUTH-01). Open the protected admin URL and complete Cloudflare Access login.');
 let h,p,parts;
 try{
 if(token.length>12000)throw Error();
 parts=token.split('.');if(parts.length!==3)throw Error();
 h=JSON.parse(decode(parts[0]));p=JSON.parse(decode(parts[1]));
 if(h.alg!=='RS256'||typeof h.kid!=='string')throw Error();
 }catch{throw new Failure(401,'Invalid Access token format (AUTH-02). Sign in again.');}
 // Reject mismatched claims before contacting the configured key endpoint.
 // Claims remain untrusted until signature verification succeeds.
 if(p.iss!==issuer)throw new Failure(401,'Access issuer mismatch (AUTH-06). Verify the team domain in Zero Trust settings.');
 let r;
 try{r=await fetch(issuer+'/cdn-cgi/access/certs',{redirect:'manual',headers:{Accept:'application/json'}});}
 catch{throw new Failure(503,'Access key endpoint network request failed (AUTH-03A).');}
 if(!r.ok)throw new Failure(503,'Access key endpoint returned HTTP '+r.status+' (AUTH-03B).');
 let jwk;
 try{const body=await r.json();if(!Array.isArray(body.keys))throw Error();jwk=body.keys.find(k=>k.kid===h.kid&&k.kty==='RSA');}
 catch{throw new Failure(503,'Access key endpoint did not return a valid key set (AUTH-03C).');}
 if(!jwk)throw new Failure(401,'Access signing key not recognized (AUTH-04). Check the team domain and sign in again.');
 try{
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])))throw Error();
 }catch{throw new Failure(401,'Access signature verification failed (AUTH-05). Sign in again.');}
 const now=Date.now()/1000;
 if(p.iss!==issuer)throw new Failure(401,'Access issuer mismatch (AUTH-06). Check the team domain.');
 if(!(Array.isArray(p.aud)?p.aud:[p.aud]).includes(env.ACCESS_AUD.trim()))throw new Failure(401,'Access audience mismatch (AUTH-07). Check the application AUD.');
 if(typeof p.exp!=='number'||!Number.isFinite(p.exp)||p.exp<=now||(p.nbf!==undefined&&(typeof p.nbf!=='number'||p.nbf>now))||(p.iat!==undefined&&(typeof p.iat!=='number'||p.iat>now+60)))throw new Failure(401,'Access session expired or invalid (AUTH-08). Sign in again.');
 if(typeof p.email!=='string'||p.email.toLowerCase()!==env.ADMIN_EMAIL.trim().toLowerCase())throw new Failure(403,'Access account is not authorized (AUTH-09). Use the configured admin email.');
}
async function git(env,path,method='GET',body){
 const stage=path.startsWith('/git/ref')?'reference':path.startsWith('/git/commits')?'commit':path.startsWith('/contents/')?'content':path.startsWith('/git/trees')?'tree':path.startsWith('/git/blobs')?'blob':'publish';
 let r;
 try{r=await fetch(ROOT+path,{method,redirect:'manual',headers:{Authorization:'Bearer '+env.GITHUB_CONTENT_TOKEN.trim(),Accept:'application/vnd.github+json','User-Agent':'RentOttawaWest-Admin','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});}
 catch(e){console.error('GitHub network failure',stage,method,e.name,e.message);throw new Failure(424,'GitHub connection failed at '+stage+' (GIT-01).');}
 if(!r.ok){let detail='';try{const x=await r.json();detail=typeof x.message==='string'?x.message.slice(0,240):'';}catch{} console.error('GitHub rejected request',stage,method,r.status,detail,r.headers.get('x-github-request-id'));throw new Failure([409,422].includes(r.status)?409:424,'GitHub '+stage+' returned HTTP '+r.status+' (GIT-02). '+detail);}
 try{const result=await r.json();console.log('GitHub operation OK',stage,method,r.status);return result;}catch{console.error('GitHub response not JSON',stage,method,r.status);throw new Failure(424,'GitHub '+stage+' did not return JSON (GIT-03).');}
}
async function snapshot(env){
 const ref=await git(env,'/git/ref/heads/main');
 const head=ref?.object?.sha;
 if(typeof head!=='string'||! /^[a-f0-9]{40}$/.test(head))throw new Failure(502,'GitHub branch reference has unexpected format (GIT-04).');
 const commit=await git(env,'/git/commits/'+head);
 if(typeof commit?.tree?.sha!=='string')throw new Failure(502,'GitHub commit has no tree reference (GIT-05).');
 const contents=await Promise.all(files.map(async f=>{
 const result=await git(env,'/contents/'+f+'?ref='+head);
 if(typeof result?.content!=='string'||result.encoding!=='base64')throw new Failure(502,'GitHub file response has unexpected encoding (GIT-06): '+f);
 try{return decode(result.content.replace(/\s/g,''));}catch{throw new Failure(502,'GitHub file could not be decoded (GIT-07): '+f);}
 }));
 return {head,tree:commit.tree.sha,contents};
}
function match(s,re){const m=s.match(re);if(!m)throw new Failure(409,'Site layout has changed. The editor needs updating.');return m[1];}
function replace(s,re,v){if(!re.test(s))throw new Failure(409,'Unexpected site layout. Nothing published.');return s.replace(re,()=>v);}
function getState(snap){
 const [home,listing]=snap.contents;
 const schema=JSON.parse(match(listing,/<script type="application\/ld\+json">([\s\S]*?)<\/script>/));
 const gallery=match(listing,/<div class="gallery"[^>]*>([\s\S]*?)<\/div>/);
 const order=Array.from(gallery.matchAll(/<a[^>]* href="\/([a-z-]+\.webp)"/g),m=>m[1]);
 const linkData=listing.match(/<!-- official-links-data:start -->([\s\S]*?)<!-- official-links-data:end -->/);const links=linkData?JSON.parse(linkData[1]):[{"name":"Zumper","url":"https://www.zumper.com/listings/65893873/2-bedroom-ottawa-on"},{"name":"Facebook Marketplace","url":"https://www.facebook.com/share/1Kb9EcTXrL/"}];
 const result={links,version:snap.head,title:unesc(match(listing,/<h1>([^<]+)<\/h1>/)),description:unesc(match(listing,/<h2>About the home<\/h2><p>([^<]+)<\/p>/)),rates:schema.offers.map(o=>o.priceSpecification.price),availability:(listing.match(/data-admin-availability="([^"]+)"/)||[])[1]||'inquire',cover:match(home,/<img src="\/([a-z-]+\.webp)"[^>]*fetchpriority="high"/),order};
 if(result.rates.length!==4||order.length!==photos.length||new Set(order).size!==photos.length||order.some(n=>!photos.includes(n)))throw new Failure(409,'Current listing is not compatible with the editor.');
 return result;
}
function validate(d){
 if(!d||typeof d.title!=='string'||!d.title.trim()||d.title.length>160||typeof d.description!=='string'||!d.description.trim()||d.description.length>1300||!Array.isArray(d.rates)||d.rates.length!==4||d.rates.some(n=>!Number.isInteger(n)||n<100||n>50000)||!Object.hasOwn(availability,d.availability)||!photos.includes(d.cover)||!Array.isArray(d.order)||d.order.length!==photos.length||new Set(d.order).size!==photos.length||d.order.some(x=>!photos.includes(x)))throw new Failure(400,'Check the title, description, rates and photo settings.');
}
function render(snap,d){
 validate(d);const prior=getState(snap);const links=cleanLinks(d.links??prior.links,Failure);
 let [home,listing,contact]=snap.contents;
 const t=esc(d.title.trim()),desc=esc(d.description.trim()),low=money(Math.min(...d.rates)),a=availability[d.availability];
 const flag='<p class="availability" data-admin-availability="'+d.availability+'">'+a+'</p>';
 const marker=home.match(/<!-- legacy-rental:start -->([\s\S]*?)<!-- legacy-rental:end -->/);if(!marker)throw new Failure(409,'Rental card marker missing.');const fullHome=home;home=marker[1];
 home=replace(home,/<h3>[^<]+<\/h3>/,'<h3>'+t+'</h3>');
 home=home.replace(/<(p|a) class="(?:subtle|availability)" data-admin-availability="[^"]+"[^>]*>[^<]*<\/\1>/g,'');
 home=replace(home,/<p class="price">From \$[\d,]+\/month<\/p>/,flag.replace('<p ','<a href="#rental-contact" style="text-decoration:none;display:inline-block" ').replace('</p>','</a>')+'<p class="price">From $'+low+'/month</p>');
 listing=replace(listing,/<h1>[^<]+<\/h1>/,'<h1>'+t+'</h1>');
 listing=replace(listing,/<h2>About the home<\/h2><p>[^<]+<\/p>/,'<h2>About the home</h2><p>'+desc+'</p>');
 listing=replace(listing,/<p class="price">From \$[\d,]+<\/p>/,'<p class="price">From $'+low+'</p>');
 listing=listing.replace(/<p class="(?:subtle|availability)" data-admin-availability="[^"]+">[^<]*<\/p>/g,'');
 listing=replace(listing,/<div class="listing-quick-actions">/,flag+'<div class="listing-quick-actions">');
 listing=replace(listing,/<h3>When can I move in\?<\/h3><p>[^<]+<\/p>/,'<h3>When can I move in?</h3><p>'+a+' Contact us for viewing arrangements.</p>');
 const old=match(listing,/<div class="gallery"[^>]*>([\s\S]*?)<\/div>/);
 const map=Object.fromEntries(Array.from(old.matchAll(/<a[^>]* href="\/([a-z-]+\.webp)"[^>]*>[\s\S]*?<\/a>/g),m=>[m[1],m[0]]));
 const ordered=d.order.map((n,i)=>map[n].replace(/(?:fetchpriority="high"|loading="lazy")/g,i===0?'fetchpriority="high"':'loading="lazy"')).join('');
 listing=replace(listing,/<div class="gallery"[^>]*>[\s\S]*?<\/div>/,'<div class="gallery" aria-label="Property photographs and floor plan">'+ordered+'</div>');
 const coverImg=match(map[d.cover],/(<img[^>]+>)/).replace(/loading="lazy"|fetchpriority="high"/g,'fetchpriority="high"');
 home=replace(home,/<img src="\/[a-z-]+\.webp"[^>]*fetchpriority="high"[^>]*>/,coverImg);
 home=sortPortfolio(fullHome.replace(marker[0],()=> '<!-- legacy-rental:start -->'+home+'<!-- legacy-rental:end -->'));
 listing=replace(listing,/<section id="verified-listings"[\s\S]*?<\/section>(?:<!-- official-links-data:start -->[\s\S]*?<!-- official-links-data:end -->)?/,officialLinks(links)+'<!-- official-links-data:start -->'+JSON.stringify(links).replace(/</g,'\\u003c').replace(/--/g,'\\u002d\\u002d')+'<!-- official-links-data:end -->');
 for(const name of ['home','listing']){if(name==='home')home=replace(home,/<meta property="og:image" content="[^"]+">/,'<meta property="og:image" content="https://rentottawawest.ca/'+d.cover+'">');else listing=replace(listing,/<meta property="og:image" content="[^"]+">/,'<meta property="og:image" content="https://rentottawawest.ca/'+d.cover+'">');}
 listing=replace(listing,/<title>[^<]+<\/title>/,'<title>'+t+' | 11 Khymer Court</title>');
 listing=replace(listing,/<meta property="og:title" content="[^"]+">/,'<meta property="og:title" content="'+t+' | 11 Khymer Court">');
 listing=replace(listing,/<meta name="description" content="[^"]+">/,'<meta name="description" content="'+desc+'">');
 listing=replace(listing,/<meta property="og:description" content="[^"]+">/,'<meta property="og:description" content="'+desc+'">');
 const schema=JSON.parse(match(listing,/<script type="application\/ld\+json">([\s\S]*?)<\/script>/));
 schema.name=d.title.trim();schema.description=d.description.trim();schema.mainEntity.image=d.order.map(n=>'https://rentottawawest.ca/'+n);
 schema.offers.forEach((o,i)=>{o.priceSpecification.price=d.rates[i];if(['rented','unavailable'].includes(d.availability))o.availability='https://schema.org/OutOfStock';else if(d.availability==='available')o.availability='https://schema.org/InStock';else delete o.availability;});
 listing=replace(listing,/<script type="application\/ld\+json">[\s\S]*?<\/script>/,'<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>');
 let i=0;listing=listing.replace(/<article class="rate"><h3>[^<]+<\/h3><p>[^<]+<\/p><strong>\$[\d,]+ <small>CAD\/month<\/small><\/strong><\/article>/g,()=>{const n=i++;return '<article class="rate"><h3>'+terms[n]+'</h3><p>'+types[n]+'</p><strong>$'+money(d.rates[n])+' <small>CAD/month</small></strong></article>';});
 if(i!==4)throw new Failure(409,'Unexpected pricing layout.');
 let j=0;contact=contact.replace(/<option>[^<]+ \(\$[\d,]+\/month\)<\/option>/g,()=>{const n=j++;return '<option>'+terms[n]+' – '+types[n].toLowerCase()+' ($'+money(d.rates[n])+'/month)</option>';});
 if(j!==4)throw new Failure(409,'Unexpected application pricing layout.');
 return [home,listing,contact];
}
async function publish(env,d){
 const snap=await snapshot(env);if(d.version!==snap.head)throw new Failure(409,'Repository changed. Reload before publishing.');
 const result=render(snap,d);
 const entries=files.map((path,i)=>({path,mode:'100644',type:'blob',content:result[i]}));
 if(d.photo){
 const {name,base64}=d.photo;
 if(!photos.includes(name)||typeof base64!=='string'||base64.length>1400000||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw new Failure(400,'Invalid or oversized image.');
 const b=bytes(base64);
 if(b.length<16||String.fromCharCode(...b.slice(0,4))!=='RIFF'||String.fromCharCode(...b.slice(8,12))!=='WEBP')throw new Failure(400,'Only WebP images are accepted.');
 const blob=await git(env,'/git/blobs','POST',{content:base64,encoding:'base64'});
 entries.push({path:'public/'+name,mode:'100644',type:'blob',sha:blob.sha});
 }
 const tree=await git(env,'/git/trees','POST',{base_tree:snap.tree,tree:entries});
 const commit=await git(env,'/git/commits','POST',{message:'Update rental listing from private admin dashboard',tree:tree.sha,parents:[snap.head]});
 await git(env,'/git/refs/heads/main','PATCH',{sha:commit.sha,force:false});
 return {version:commit.sha};
}
function page(){
 const html='<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>RentOttawaWest Admin</title><link rel="stylesheet" href="/admin-editor.css?v=3"></head><body><main><header><h1>RentOttawaWest · Admin</h1><a href="/">View website</a><a href="/cdn-cgi/access/logout">Sign out</a></header><p class="muted">11 Khymer Court · Manage the existing listing. Publishing commits updates to GitHub for Cloudflare deployment. <a href="/admin/?manage=1">Manage all properties / Add property</a></p><p id="status" role="status" aria-live="polite">Loading listing…</p><form id="editor" hidden><section><h2>Property information</h2><label>Listing title<input id="title" maxlength="160" required></label><label>Property summary<textarea id="description" maxlength="1300" rows="5" required></textarea></label><label>Availability<select id="availability"><option value="inquire">Inquire for current availability</option><option value="available">Available now</option><option value="upcoming">Upcoming availability</option><option value="rented">Currently rented</option><option value="unavailable">Currently not available</option></select></label><p class="muted">The 30-night minimum and privacy/access disclosures remain separate. Availability does not disable inquiry forms.</p></section>'+linksEditor+'<section><h2>Monthly pricing (CAD)</h2><div class="grid">'+terms.map((t,i)=>'<label>'+t+' · '+types[i]+'<input id="rate'+i+'" type="number" min="100" max="50000" step="1" required></label>').join('')+'</div><p class="muted">All-inclusive rates. Listing, homepage, search data and application options update together.</p></section><section><h2>Photographs</h2><label>Homepage cover<select id="cover"></select></label><div id="gallery"></div><label>Replace an existing photo<select id="replacePhoto"><option value="">No replacement</option></select></label><label>New image (JPEG, PNG or WebP)<input id="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><p class="muted">One optional replacement per publish. Images are resized in your browser.</p></section><section><h2>Inquiries and traffic</h2><p><a href="https://dashboard.tawk.to/">Live chat dashboard</a> · <a href="https://mail.google.com/">Email inbox</a> · <a href="https://dash.cloudflare.com/">Cloudflare analytics</a> · <a href="https://analytics.google.com/analytics/web/" target="_blank" rel="noopener noreferrer">Google Analytics</a> · <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer">Google Search Console</a></p><p class="muted">Formal screening stays with SingleKey. This editor does not store tenant records.</p></section><div class="sticky"><button id="save" type="submit">Publish changes</button> <button id="reload" type="button" class="secondary">Reload</button></div></form></main><script src="/admin-editor.js?v=13" defer></script></body></html>';
 return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"}});
}
const sales=createSales({git,snapshot,decode,bytes,Failure,headers});
const catalog=createCatalog({git,snapshot,decode,bytes,Failure,json,headers});
export async function onRequest({request,env}){
 const wantsJSON=request.headers.get('Accept')?.includes('application/json')||request.method==='POST';
 try{
 await authorize(request,env);
 const manage=new URL(request.url).searchParams.get('manage')==='1'; const sale=new URL(request.url).searchParams.get('sales')==='1';
 if(sale){if(request.method==='GET'&&!wantsJSON)return Response.redirect('https://'+HOST+'/admin/?manage=1',302);throw new Failure(410,'The property is now managed as two rentals.');}
 if(request.method==='GET')return manage?(wantsJSON?json(await catalog.load(env)):catalog.page()):(wantsJSON?json(getState(await snapshot(env))):page());
 if(request.method!=='POST')throw new Failure(405,'Method not allowed.');
 if(request.headers.get('Origin')!=='https://'+HOST||request.headers.get('X-Admin-Action')!=='publish'||!request.headers.get('Content-Type')?.startsWith('application/json'))throw new Failure(403,'Invalid request.');
 const limit=manage||sale?9000000:1500000;
 if(Number(request.headers.get('Content-Length'))>limit)throw new Failure(413,'Request too large.');
 const raw=await request.text();if(raw.length>limit)throw new Failure(413,'Request too large.');
 let data;try{data=JSON.parse(raw);}catch{throw new Failure(400,'Invalid data.');}
 return json(sale?await sales.save(env,data):manage?await catalog.save(env,data):await publish(env,data));
 }catch(e){const status=e instanceof Failure?e.status:500;const error=e instanceof Failure?e.message:'Unexpected admin operation error (ADMIN-01). Check function logs.';console.error('Admin operation failed',request.method,status,error);return wantsJSON?json({error},status===502?424:status):new Response(error,{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}});}
}
