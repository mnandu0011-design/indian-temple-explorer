(() => {
  'use strict';
  const app = document.getElementById('app');
  if (!app) return;
  let recoveryStarted = false;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const report = (message, source) => {
    fetch('/api/client-error', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:String(message||'').slice(0,500),source:String(source||'').slice(0,250),path:location.pathname})}).catch(()=>{});
  };
  async function recover(reason) {
    if (recoveryStarted || (app.children.length && !app.querySelector('.loading'))) return;
    recoveryStarted = true;
    report(reason, 'app-guard');
    app.innerHTML = '<section class="wrap btd-recovery"><h1>Bharat Temple Darshan</h1><p>The full explorer could not start. Your saved temple and heritage data is still available.</p><div class="stat-row" id="recovery-stats"></div><div class="grid grid-temples" id="recovery-temples"></div><p><a class="btn btn-ghost" href="/india">India Heritage Explorer</a> <a class="btn btn-ghost" href="/temples">Browse all temples</a></p></section>';
    try {
      const [a,b]=await Promise.all([fetch('/api/stats'),fetch('/api/temples')]);
      if(!a.ok||!b.ok) throw new Error('The project data API could not be reached.');
      const stats=await a.json(), data=await b.json();
      document.getElementById('recovery-stats').innerHTML=[['Temples',stats.temples],['Photos',stats.photos],['Monuments',stats.monuments],['Heritage sites',stats.heritage],['Museums',stats.museums],['Art records',stats.art]].map(([k,v])=>'<div class="stat"><b>'+esc(v)+'</b><span>'+esc(k)+'</span></div>').join('');
      document.getElementById('recovery-temples').innerHTML=data.temples.map(t=>'<a class="card" href="/temple/'+encodeURIComponent(t.slug)+'"><div class="card-img"><img loading="lazy" src="'+esc(t.image)+'" alt="'+esc(t.name)+'"></div><div class="card-body"><h3>'+esc(t.name)+'</h3><p>'+esc(t.city+', '+t.state)+'</p><span class="more">View details →</span></div></a>').join('');
    } catch(e) {
      app.querySelector('.btd-recovery').insertAdjacentHTML('beforeend','<p class="notice">'+esc(e.message)+'</p>');
    }
  }
  window.addEventListener('error',e=>{if((e.filename||'').includes('/static/js/app.js')){report(e.message,e.filename+':'+e.lineno);setTimeout(()=>recover(e.message),0);}});
  window.addEventListener('unhandledrejection',e=>report(e.reason?.message||e.reason,'unhandledrejection'));
  setTimeout(()=>{if(!app.children.length||app.querySelector('.loading'))recover('Main page renderer timed out');},9000);
})();