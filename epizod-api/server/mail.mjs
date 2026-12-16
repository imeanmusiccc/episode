const portalOrigin='https://epizod-matvey-cinema.greenabbey4.chatgpt.site';

async function mailQuota(env,key,max){
  const window=Math.floor(Date.now()/900000);
  const row=await env.DB.prepare('INSERT INTO ep_auth_limits(bucket,count) VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(window+'.mail.'+await digest(key)).first();
  return row.count<=max;
}
async function mailApi(request,env,action){
  if(action==='status'&&request.method==='GET'){
    const owner=await sessionOwner(request,env);
    const account=owner&&!owner.startsWith('nick:')?await env.DB.prepare('SELECT email,verified FROM ep_accounts WHERE id=?').bind(owner).first():null;
    return respond({enabled:await hasBrevo(env),account});
  }
  if(request.method!=='POST'||!request.headers.get('Content-Type')?.startsWith('application/json'))return respond({error:'method'},405);
  const origin=request.headers.get('Origin');
  if(origin&&origin!==new URL(request.url).origin)return respond({error:'origin'},403);
  const raw=await request.text();if(raw.length>1500)return respond({error:'format'},400);
  let input;try{input=JSON.parse(raw)}catch{return respond({error:'format'},400)}
  if(action==='confirm'||action==='reset'){
    if(!/^[a-f0-9]{64}$/.test(input.token||''))return respond({error:'link'},400);
    const src = sourceKey(request);
    const limited = await quota(env, "mail-token", src, src === "shared" ? 120 : 20);
    if(limited) return limited;
    const hashed=await digest(input.token),now=Date.now();
    if(action==='confirm'){
      const change=await env.DB.prepare('UPDATE ep_accounts SET verified=1,verify_digest=NULL,verify_until=NULL WHERE verify_digest=? AND verify_until>?').bind(hashed,now).run();
      return respond({ok:!!change.meta.changes},change.meta.changes?200:410);
    }
    const password=input.password;
    if(!passwordAllowed(password))return respond({error:'password'},400);
    const account=await env.DB.prepare('SELECT id FROM ep_accounts WHERE reset_digest=? AND reset_until>?').bind(hashed,now).first();
    if(!account)return respond({error:'link'},410);
    const salt=randomHex(16),verifier=await newVerifier(env,password,salt);
    const changes=await env.DB.batch([
      env.DB.prepare('DELETE FROM ep_sessions WHERE owner IN (SELECT id FROM ep_accounts WHERE reset_digest=? AND reset_until>?)').bind(hashed,now),
      env.DB.prepare('UPDATE ep_accounts SET salt=?,verifier=?,verified=1,reset_digest=NULL,reset_until=NULL,verify_digest=NULL,verify_until=NULL WHERE reset_digest=? AND reset_until>?').bind(salt,verifier,hashed,now)]);
    return respond({ok:!!changes[1].meta.changes},changes[1].meta.changes?200:410);
  }
  if(!['verify-email','forgot','signup'].includes(action))return respond({error:'route'},404);
  if(!await hasBrevo(env))return respond({error:'mail_unavailable'},503);
  const verify=action==='verify-email', owner=verify?await sessionOwner(request,env):null;
  if(verify&&(!owner||owner.startsWith('nick:')))return respond({error:'login'},401);
  const email=String(input.email||'').trim().toLowerCase();
  if(!verify&&(email.length>254||!/^\S+@\S+\.\S+$/.test(email)))return respond({error:'format'},400);
  const ip=request.headers.get('CF-Connecting-IP')||request.headers.get('oai-authenticated-user-id')||'unknown';
  if(!await mailQuota(env,'ip:'+ip,30)||!await mailQuota(env,'dest:'+(owner||email),4))return respond({error:'slow'},429);
  if(action==='signup'){
    const existing=await env.DB.prepare('SELECT id FROM ep_accounts WHERE email=?').bind(email).first();
    if(existing)return respond({ok:true});
    const token=randomHex(32),hash=await digest(token);
    await env.DB.batch([env.DB.prepare('DELETE FROM ep_pending_signup WHERE expires<?').bind(Date.now()),env.DB.prepare('INSERT INTO ep_pending_signup(digest,email,expires) VALUES(?,?,?)').bind(hash,email,Date.now()+1800000)]);
    const sent=await sendMail(env,email,'Заверши регистрацию в Эпизоде','Перейди по ссылке, чтобы подтвердить почту и задать пароль. Ссылка действует 30 минут.\n\n'+portalOrigin+'/register#'+token+'\n\nЕсли ты не начинал регистрацию, проигнорируй письмо.');
    if(!sent){await env.DB.prepare('DELETE FROM ep_pending_signup WHERE digest=?').bind(hash).run();return respond({error:'delivery'},503);}
    return respond({ok:true});
  }
  const account=await env.DB.prepare(verify?'SELECT id,email,verified FROM ep_accounts WHERE id=?':'SELECT id,email,verified FROM ep_accounts WHERE email=?').bind(owner||email).first();
  if(!account||(verify&&account.verified))return respond({ok:true});
  const token=randomHex(32),hash=await digest(token),field=verify?'verify':'reset';
  await env.DB.prepare('UPDATE ep_accounts SET '+field+'_digest=?, '+field+'_until=? WHERE id=?').bind(hash,Date.now()+(verify?86400000:1800000),account.id).run();
  const url=portalOrigin+'/'+(verify?'verify':'reset')+'#'+token;
  const title=verify?'Подтверди почту в Эпизоде':'Смена пароля в Эпизоде';
  const text=verify?'Открой ссылку и подтверди адрес в течение суток.':'Открой ссылку, чтобы задать новый пароль в течение 30 минут.';
  const delivered=await sendMail(env,account.email,title,text+'\n\n'+url+'\n\nЕсли ты не запрашивал письмо, его можно проигнорировать.');
  if(!delivered)return respond({error:'delivery'},503);
  return respond({ok:true});
}
