(() => {
'use strict';
const SUPABASE_URL='https://snhxezwyymoyhpecrucj.supabase.co';
const SUPABASE_KEY='sb_publishable_1-YLmqurY-339E_nho5zbQ_gEId6giE';
const supabase=window.supabase?.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const message=(el,text,bad=false)=>{if(el){el.textContent=text;el.classList.toggle('error',bad);}};
async function api(path,method='GET',body){
 const {data:{session}}=await supabase.auth.getSession();
 if(!session?.access_token) throw new Error('Please sign in to continue.');
 const response=await fetch(path,{method,headers:{Accept:'application/json',Authorization:'Bearer '+session.access_token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 const data=await response.json().catch(()=>({}));
 if(!response.ok) throw new Error(data.error||'Request failed.');
 return data;
}
async function recordDevice(user){
 const ua=navigator.userAgent||'';
 const browser=/Edg\//.test(ua)?'Edge':/Chrome\//.test(ua)?'Chrome':/Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Other';
 const device_type=/Mobi|Android/i.test(ua)?'mobile':/iPad|Tablet/i.test(ua)?'tablet':'desktop';
 const operating_system=/Windows/i.test(ua)?'Windows':/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)?'iOS':/Mac OS/i.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':'Other';
 try{await api('/api/account/devices','POST',{device_type,browser,operating_system,screen_width:screen.width,screen_height:screen.height,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,language:navigator.language,user_agent:ua.slice(0,500)});}catch(e){console.warn(e.message);}
}
async function initLogin(){
 if(!supabase){message($('#auth-message'),'Authentication service is unavailable. Reload the page.',true);return;}
 const loginForm=$('#login-form'),registerForm=$('#register-form'),forgotForm=$('#forgot-form');
 const title=$('#auth-title'),status=$('#auth-message');
 const mode=m=>{loginForm.hidden=m!=='login';registerForm.hidden=m!=='register';forgotForm.hidden=m!=='forgot';$('#tab-login').classList.toggle('on',m==='login');$('#tab-register').classList.toggle('on',m==='register');title.textContent=m==='login'?'Sign in to your account':m==='register'?'Create your account':'Reset your password';message(status,'');};
 $('#tab-login').onclick=()=>mode('login');$('#tab-register').onclick=()=>mode('register');$('#forgot-btn').onclick=()=>mode('forgot');$('#back-login').onclick=()=>mode('login');
 const {data:{session}}=await supabase.auth.getSession();if(session){location.replace('/dashboard');return;}
 loginForm.onsubmit=async e=>{e.preventDefault();const fd=new FormData(loginForm);message(status,'Signing in…');const {data,error}=await supabase.auth.signInWithPassword({email:fd.get('email'),password:fd.get('password')});if(error){message(status,error.message,true);return;}await recordDevice(data.user);location.assign('/dashboard');};
 registerForm.onsubmit=async e=>{e.preventDefault();const fd=new FormData(registerForm);if(fd.get('password')!==fd.get('confirm_password')){message(status,'Passwords do not match.',true);return;}if(String(fd.get('password')).length<8){message(status,'Password must be at least 8 characters.',true);return;}message(status,'Creating your account…');const {data,error}=await supabase.auth.signUp({email:fd.get('email'),password:fd.get('password'),options:{data:{full_name:fd.get('full_name')},emailRedirectTo:location.origin+'/login'}});if(error){message(status,error.message,true);return;}if(data.session&&data.user){await recordDevice(data.user);location.assign('/dashboard');}else{message(status,'Registration successful. Check your email to confirm your account, then log in.');mode('login');}};
 forgotForm.onsubmit=async e=>{e.preventDefault();const fd=new FormData(forgotForm);message(status,'Sending password reset link…');const {error}=await supabase.auth.resetPasswordForEmail(fd.get('email'),{redirectTo:location.origin+'/login'});message(status,error?error.message:'If this email is registered, a password reset link has been sent.',!!error);};
}
async function initDashboard(){
 if(!supabase){message($('#dashboard-error'),'Authentication service unavailable.',true);return;}
 const {data:{session}}=await supabase.auth.getSession();if(!session){location.replace('/login');return;}
 try{
  const account=await api('/api/account');const user=account.user;const profile=account.profile||{};
  $('#dash-name').textContent=profile.display_name||user.user_metadata?.full_name||'Temple Explorer';$('#dash-email').textContent=user.email||'';
  $('#account-email').textContent=user.email||'Not available';$('#account-verified').textContent=user.email_confirmed_at?'Verified':'Not verified';
  $('#account-created').textContent=user.created_at?new Date(user.created_at).toLocaleString():'Not available';$('#account-last-login').textContent=user.last_sign_in_at?new Date(user.last_sign_in_at).toLocaleString():'Not available';
  $('#profile-form').elements.full_name.value=profile.display_name||user.user_metadata?.full_name||'';
  const {devices=[]}=await api('/api/account/devices');$('#device-list').innerHTML=devices.length?devices.map(d=>'<article class="device-item"><div><b>'+esc(d.device_type||'Device')+' · '+esc(d.browser||'Browser unknown')+'</b><span>'+esc(d.operating_system||'OS unknown')+' · '+esc(d.timezone||'Timezone unavailable')+'</span></div><small>'+esc(d.last_login_at?new Date(d.last_login_at).toLocaleString():'Time unavailable')+'</small></article>').join(''):'<p class="muted">No login device records yet. Sign in again to record this device.</p>';
 }catch(e){message($('#dashboard-error'),e.message,true);if(/sign in|session/i.test(e.message))location.replace('/login');}
 $('#profile-form').onsubmit=async e=>{e.preventDefault();const name=e.currentTarget.elements.full_name.value.trim();if(!name||name.length>100){message($('#profile-message'),'Enter a name up to 100 characters.',true);return;}message($('#profile-message'),'Saving…');try{await api('/api/account/profile','PUT',{display_name:name});const {error}=await supabase.auth.updateUser({data:{full_name:name}});$('#dash-name').textContent=name;message($('#profile-message'),error?'Profile saved. Display name will refresh on next login.':'Profile updated successfully.');}catch(err){message($('#profile-message'),err.message,true);}};
 $('#logout-btn').onclick=async()=>{const {error}=await supabase.auth.signOut();if(error)message($('#dashboard-error'),error.message,true);else location.replace('/login');};
}
document.addEventListener('DOMContentLoaded',()=>{if(location.pathname==='/login')initLogin();if(location.pathname==='/dashboard'||location.pathname==='/profile')initDashboard();});
})();