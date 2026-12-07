// ═══════════════════════════════════════════════
// SNIPPET — tracking script generator
// The generated <script> is plain ES5 on purpose: it runs on users' sites.
// ═══════════════════════════════════════════════
import { FIREBASE_CONFIG, FIRESTORE_DATABASE } from '../core/config';
import { state } from '../core/state';
import type { Site } from '../types';
import { byId, copyText, toast } from '../ui/dom';

export function genSnippet(site: Pick<Site, 'id' | 'name'>): string {
  // Keep the name from closing the HTML comment early.
  const label = site.name.replace(/-{2,}/g, '-').replace(/>/g, '');
  return `<!-- SHIVORAA THADAM Tracking · ${label} -->
<script>
!function(){
  var SID='${site.id}';
  function getOSDevice(u){
    var mob=/Mobile|Android|iPhone/i.test(u);
    var tab=/iPad|Tablet/i.test(u)||(mob&&/Android/i.test(u)&&!/Mobile/i.test(u));
    return{
      device:tab?'Tablet':mob?'Mobile':'Desktop',
      os:/Windows NT/.test(u)?'Windows':/iPhone|iPad/.test(u)?'iOS':
         /Mac OS X/.test(u)?'macOS':/Android/.test(u)?'Android':/Linux/.test(u)?'Linux':'Other'
    };
  }
  function getBrowser(u,cb){
    if(/Edg\\//.test(u))return cb('Edge');
    if(/OPR\\//.test(u))return cb('Opera');
    if(/Firefox\\//.test(u))return cb('Firefox');
    if(/Chrome\\//.test(u)){
      if(navigator.brave&&typeof navigator.brave.isBrave==='function'){
        navigator.brave.isBrave().then(function(b){cb(b?'Brave':'Chrome')}).catch(function(){cb('Chrome')});
      }else{cb('Chrome');}return;
    }
    if(/Safari\\//.test(u))return cb('Safari');
    cb('Other');
  }
  function s(v,n){return String(v==null?'':v).slice(0,n)}
  function track(g,browser){
    var d=getOSDevice(navigator.userAgent),now=Date.now(),tz='';
    try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
    fetch('https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/${FIRESTORE_DATABASE}/documents/sites/'+SID+'/visits',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({fields:{
        ip:{stringValue:s(g.ip,64)},country:{stringValue:s(g.cc,8)},
        city:{stringValue:s(g.city,80)},region:{stringValue:s(g.region,80)},tz:{stringValue:s(tz,64)},
        device:{stringValue:d.device},browser:{stringValue:browser},os:{stringValue:d.os},
        url:{stringValue:location.href},ref:{stringValue:document.referrer||''},
        ts:{integerValue:String(now)},date:{stringValue:new Date(now).toISOString().split('T')[0]}
      }})
    }).catch(function(){});
  }
  function run(g){getBrowser(navigator.userAgent,function(br){track(g,br)})}
  function parseCF(t){return{ip:(t.match(/ip=([^\\n]+)/)||[])[1]||'?',cc:(t.match(/loc=([^\\n]+)/)||[])[1]||'?'}}
  fetch('https://ipapi.co/json/')
    .then(function(r){return r.json()})
    .then(function(g){if(g&&g.ip)run({ip:g.ip,cc:g.country_code||'?',city:g.city,region:g.region});else throw 0})
    .catch(function(){
      fetch('https://1.1.1.1/cdn-cgi/trace')
        .then(function(r){return r.text()})
        .then(function(t){var d=parseCF(t);run({ip:d.ip,cc:d.cc})})
        .catch(function(){
          fetch('https://api64.ipify.org?format=json')
            .then(function(r){return r.json()})
            .then(function(g){run({ip:g.ip||'?',cc:'?'})})
            .catch(function(){run({ip:'?',cc:'?'})});
        });
    });
}();
</script>`;
}

export async function copySnippet(siteId: string): Promise<void> {
  const site = state.sites.find(s => s.id === siteId);
  if (!site) return;
  await copyText(genSnippet(site));
  const b = byId('copyBtn');
  if (b) {
    b.classList.add('ok');
    b.textContent = '✅ Copied!';
    setTimeout(() => { b.classList.remove('ok'); b.textContent = '📋 Copy'; }, 2200);
  }
  toast('📋 Snippet copied — paste it inside <head> of every page to track');
}
