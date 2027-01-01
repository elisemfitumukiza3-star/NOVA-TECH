const toggle=document.querySelector('.menu-toggle');
const nav=document.querySelector('.main-nav');
if(toggle&&nav){toggle.addEventListener('click',()=>{const open=nav.classList.toggle('open');toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation')});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false')}))}
const modal=document.querySelector('.modal-backdrop');
const accountBox=modal?.querySelector('.account-modal');
const close=()=>{if(modal)modal.hidden=true};
const setMessage=(node,message,isError=false)=>{node.textContent=message;node.className=isError?'form-message error':'form-message'};
function renderAccount(mode='signup',message=''){
  if(!accountBox)return;
  accountBox.innerHTML=`<button class="modal-close" aria-label="Close">×</button><img src="/assets/nova-mark.svg" alt="" class="modal-mark"><div class="eyebrow">YOUR NOVA WORKSPACE</div><h2 id="account-title">${mode==='login'?'Welcome back.':'Create your NOVA account.'}</h2><p class="account-intro">${mode==='login'?'Sign in to continue building.':'Create a secure account to save projects and use NOVA AI.'}</p><form id="account-form" class="account-form" novalidate>${mode==='signup'?'<label>Full name<input name="name" autocomplete="name" minlength="2" maxlength="80" required placeholder="Your name"></label>':''}<label>Email address<input name="email" type="email" autocomplete="email" required placeholder="you@example.com"></label><label>Password<input name="password" type="password" autocomplete="${mode==='login'?'current-password':'new-password'}" minlength="10" maxlength="128" required placeholder="At least 10 characters"></label><button class="button account-submit" type="submit">${mode==='login'?'Sign in':'Create account'} <span>↗</span></button><p class="form-message" role="status" aria-live="polite">${message}</p></form><p class="account-switch">${mode==='login'?'New to NOVA?':'Already have an account?'} <button type="button" data-switch="${mode==='login'?'signup':'login'}">${mode==='login'?'Create an account':'Sign in'}</button></p><p class="fine-print">Your password is securely hashed. NOVA TECH will never display it.</p>`;
  accountBox.querySelector('.modal-close').addEventListener('click',close);
  accountBox.querySelector('[data-switch]').addEventListener('click',e=>renderAccount(e.currentTarget.dataset.switch));
  accountBox.querySelector('#account-form').addEventListener('submit',submitAccount);
}
async function submitAccount(event){
  event.preventDefault();
  const form=event.currentTarget,button=form.querySelector('button[type=submit]'),message=form.querySelector('.form-message');
  const mode=accountBox.querySelector('[data-switch]').dataset.switch==='login'?'signup':'login';
  const payload=Object.fromEntries(new FormData(form).entries());
  button.disabled=true;button.textContent=mode==='login'?'Signing in…':'Creating account…';setMessage(message,'Please wait…');
  try{
    const response=await fetch('/.netlify/functions/auth-'+(mode==='login'?'login':'register'),{method:'POST',headers:{'content-type':'application/json'},credentials:'same-origin',body:JSON.stringify(payload)});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||'Something went wrong.');
    if(mode==='login'){location.href='/workspace/';return}
    form.reset();setMessage(message,data.message||'Check your inbox to verify your email.');
    button.disabled=true;button.textContent='Verification email sent';
  }catch(error){setMessage(message,error.message,true);button.disabled=false;button.textContent=mode==='login'?'Sign in':'Create account'}
}
document.querySelectorAll('[data-account]').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();if(modal){modal.hidden=false;renderAccount(el.dataset.account==='login'?'login':'signup');accountBox.querySelector('input')?.focus()}}));
modal?.addEventListener('click',e=>{if(e.target===modal)close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
document.querySelector('#year')?.replaceChildren(String(new Date().getFullYear()));

const accountParams=new URLSearchParams(window.location.search);
if(accountParams.get('account')==='login'&&modal){
  modal.hidden=false;
  renderAccount('login');
  accountBox.querySelector('input')?.focus();
  accountParams.delete('account');
  const cleanQuery=accountParams.toString();
  history.replaceState({},'',window.location.pathname+(cleanQuery?'?'+cleanQuery:'')+window.location.hash);
}
