const reply=(status,message)=>new Response(JSON.stringify({message}),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export async function onRequestPost({request,env}){
 const origin=request.headers.get("Origin");
 if(origin!==new URL(request.url).origin)return reply(403,"Please submit the form from our website.");
 if(!env.RESEND_API_KEY||!env.INQUIRY_FROM)return reply(503,"Email delivery is not yet available. Please use live chat to contact us.");
 const type=request.headers.get("Content-Type")||"";
 if(!type.startsWith("application/x-www-form-urlencoded"))return reply(415,"Unsupported form format.");
 let raw;try{raw=await request.text();}catch{return reply(400,"Unable to read the request.");}
 if(raw.length>18000)return reply(413,"Message is too long.");
 const data=new URLSearchParams(raw);
 const read=key=>(data.get(key)||"").trim();
 const name=read("name"),email=read("email"),message=read("message"),property=read("property").replace(/[\r\n]/g," ").slice(0,250);
 if(read("website"))return reply(400,"Unable to accept this message.");
 if(!name||name.length>100||!email||email.length>200||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||/[\r\n]/.test(email)||!message||message.length>2000)return reply(400,"Please enter your name, a valid email address and a message.");
 try{
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:env.INQUIRY_FROM,to:["ac.farhat@gmail.com"],reply_to:email,subject:"RentOttawaWest website inquiry",text:"Property: "+(property||"Not specified")+"\nName: "+name+"\nEmail: "+email+"\n\n"+message})});
 if(!response.ok)return reply(502,"Your message could not be sent. Please try again or contact us via live chat.");
 const sent=await response.json();
 if(!sent.id)return reply(502,"Your message could not be confirmed. Please use live chat.");
 return reply(200,"Your message has been sent. Thank you!");
 }catch{return reply(502,"Email delivery is temporarily unavailable. Please try again or use live chat.");}
}
export function onRequestGet(){return reply(405,"Please use the contact form.");}
