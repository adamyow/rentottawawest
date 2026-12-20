'use strict';
document.querySelectorAll('[data-chat]').forEach(link=>link.addEventListener('click',event=>{
 const api=window.Tawk_API;
 if(api&&typeof api.maximize==='function'){event.preventDefault();if(typeof api.showWidget==='function')api.showWidget();api.maximize();}
}));
const app=document.getElementById('application-form');
if(app){app.addEventListener('submit',event=>{
 event.preventDefault();
 const data=new FormData(app);
 const property=String(data.get('property')||'General inquiry').replace(/[\r\n]/g,' ').slice(0,250);
 const body=['Initial rental application – '+property,'',...[
 ['Full name','name'],['Email','email'],['Phone','phone'],['Preferred move-in','moveIn'],['Rental term','term'],['Number of occupants','occupants'],['Additional information','notes']
 ].map(([label,key])=>label+': '+(data.get(key)||'Not provided')),'','I agree to be contacted about this rental application.'].join('\r\n');
 const status=document.getElementById('application-status');
 status.hidden=false;
 status.textContent='Send the prepared email in your email app to complete your initial application. If it does not open, contact us via email or chat.';
 window.location.href='mailto:ac.farhat@gmail.com?subject='+encodeURIComponent('Initial rental application – '+property)+'&body='+encodeURIComponent(body);
});}
