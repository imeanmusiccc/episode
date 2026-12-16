const asBase64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromBase64=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
async function encryptionKey(env){
  return crypto.subtle.importKey('raw',fromBase64(env.MAIL_SETTINGS_KEY),'AES-GCM',false,['encrypt','decrypt']);
}
async function hasBrevo(env){
  if(env.BREVO_API_KEY&&env.EMAIL_FROM)return true;
  return Boolean(env.MAIL_SETTINGS_KEY && await env.DB.prepare('SELECT id FROM ep_mail_service WHERE id=1').first());
}
async function brevoConfig(env){
  if(env.BREVO_API_KEY&&env.EMAIL_FROM)return {key:env.BREVO_API_KEY,sender:env.EMAIL_FROM};
  const row=await env.DB.prepare('SELECT sender,iv,ciphertext FROM ep_mail_service WHERE id=1').first();
  if(!row)return null;
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64(row.iv)},await encryptionKey(env),fromBase64(row.ciphertext));
  return {key:new TextDecoder().decode(bytes),sender:row.sender};
}
async function sendMail(env,email,subject,text){
  const cfg=await brevoConfig(env);if(!cfg)return false;
  const result=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':cfg.key,'Content-Type':'application/json'},body:JSON.stringify({sender:{name:'Эпизод',email:cfg.sender},to:[{email}],subject,textContent:text}),signal:AbortSignal.timeout(10000)});
  return result.ok;
}
async function setupBrevo(request,env){
  const user=request.headers.get('oai-authenticated-user-id');
  if(!user && request.method==='GET')return Response.redirect(portalOrigin+'/signin-with-chatgpt?return_to=%2Fsetup%2Fbrevo',302);
  if(!env.MAIL_SETTINGS_OWNER||env.MAIL_SETTINGS_OWNER!==user)return respond({error:'forbidden'},403);
  if(request.method==='GET')return new Response(Uint8Array.from(atob(assets['/brevo.html']),c=>c.charCodeAt(0)),{headers:{...pageHeaders,'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
  if(request.method!=='POST'||request.headers.get('Origin')!==new URL(request.url).origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return respond({error:'origin'},403);
  const input=await request.json();const key=(input.key||'').trim(),sender=(input.sender||'').trim().toLowerCase();
  if(!key||key.length>500||!sender||sender.length>254)return respond({error:'format'},400);
  const result=await fetch('https://api.brevo.com/v3/senders',{headers:{'api-key':key,Accept:'application/json'},signal:AbortSignal.timeout(9000)});
  if(!result.ok)return respond({error:'key'},400);
  const {senders}=await result.json();if(!senders?.some(s=>s.email?.toLowerCase()===sender&&s.active===true))return respond({error:'sender'},400);
  const iv=crypto.getRandomValues(new Uint8Array(12));const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await encryptionKey(env),new TextEncoder().encode(key));
  await env.DB.prepare('INSERT INTO ep_mail_service(id,sender,ciphertext,iv) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET sender=excluded.sender,ciphertext=excluded.ciphertext,iv=excluded.iv').bind(sender,asBase64(encrypted),asBase64(iv)).run();
  return respond({ok:true});
}
