const path=location.pathname,token=location.hash.slice(1),form=document.querySelector('form'),statusText=form.querySelector('p');
const config={
 '/forgot':['Восстановить пароль','Почта','email','Отправить ссылку','forgot'],
 '/reset':['Новый пароль','Пароль от 15 символов','password','Сохранить пароль','reset'],
 '/verify':['Подтвердить почту','','','Подтвердить адрес','confirm']
}[path];
document.querySelector('h1').textContent=config[0];form.querySelector('button').textContent=config[3];
const label=form.querySelector('label');label.textContent=config[1];
if(config[2]){
 const field=document.createElement('input');field.type=config[2];field.required=true;field.name='value';field.autocomplete=config[2]==='password'?'new-password':'email';
 if(config[2]==='password'){field.minLength=15;field.maxLength=256}label.append(field);
}
form.addEventListener('submit',async e=>{
 e.preventDefault();const button=form.querySelector('button');button.disabled=true;
 try{
 const value=form.elements.value?.value||'';
 const res=await fetch('/api/mail/'+config[4],{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,email:value,password:value})});
 if(!res.ok){const err=await res.json().catch(()=>({}));statusText.textContent=err.error==='password'?'Выбери более сложный пароль от 15 символов.':res.status===410||res.status===400?'Ссылка недействительна или истекла. Запроси новое письмо.':res.status===429?'Слишком много попыток. Попробуй позже.':'Отправка временно недоступна.';return;}
 statusText.textContent=path==='/forgot'?'Если аккаунт существует, письмо придёт на указанный адрес.':path==='/reset'?'Пароль обновлён. Теперь можно войти.':'Адрес подтверждён.';
 button.hidden=true;label.hidden=true;history.replaceState(null,'',path);
 }catch{statusText.textContent='Не удалось подключиться. Попробуй ещё раз.'}finally{button.disabled=false}
});
