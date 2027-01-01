const userChip=document.querySelector('#user-chip');
const logoutButton=document.querySelector('#logout');
const promptForm=document.querySelector('#prompt-form');
const buildButton=document.querySelector('#build-button');
const output=document.querySelector('#ai-output');
const answer=document.querySelector('#answer');
async function api(url,options={}){const response=await fetch(url,{credentials:'same-origin',...options});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Request failed.');return data}
try{const session=await api('/.netlify/functions/auth-me');if(!session.authenticated){location.replace('/?account=login');throw new Error('Sign in required.')}userChip.textContent=session.user.name+' · '+session.user.email;if(new URLSearchParams(location.search).has('verified')){history.replaceState({},'',location.pathname)}}catch(error){if(error.message!=='Sign in required.')userChip.textContent='Account connection unavailable'}
logoutButton.addEventListener('click',async()=>{logoutButton.disabled=true;try{await api('/.netlify/functions/auth-logout',{method:'POST'});location.replace('/')}catch(error){logoutButton.disabled=false;alert(error.message)}});
promptForm.addEventListener('submit',async event=>{event.preventDefault();const prompt=document.querySelector('#prompt').value.trim();if(prompt.length<5)return;buildButton.disabled=true;buildButton.textContent='NOVA is thinking…';output.hidden=true;try{const data=await api('/.netlify/functions/nova-ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt})});answer.textContent=data.answer;output.hidden=false;output.scrollIntoView({behavior:'smooth',block:'start'})}catch(error){answer.textContent=error.message;answer.classList.add('error-text');output.hidden=false}finally{buildButton.disabled=false;buildButton.textContent='Plan my website ↗'}});
