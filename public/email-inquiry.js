'use strict';
const emailForm=document.getElementById('email-form');
if(emailForm){emailForm.addEventListener('submit',async(event)=>{
 event.preventDefault();
 const button=emailForm.querySelector('button[type=submit]'),status=document.getElementById('email-status');
 button.disabled=true;status.hidden=false;status.textContent='Sending your message…';
 try{
 const response=await fetch(emailForm.action,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(emailForm))});
 const data=await response.json();
 status.textContent=data.message||'Unable to confirm delivery. Please try live chat.';
 if(response.ok&&data.message)emailForm.reset();
 }catch{status.textContent='Unable to confirm delivery. Please try again or use live chat.';}
 finally{button.disabled=false;}
});}
