// Çevrimdışı çalışma için uygulama dosyalarını önbelleğe alır
const CACHE='ceyiz-v10';
const FILES=['./','./index.html','./firebase-config.js','./manifest.json','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin!==location.origin||e.request.method!=='GET') return; // GitHub API isteklerine dokunma
  // Önce ağ, olmazsa önbellek: güncellemeler hemen gelsin
  e.respondWith(fetch(new Request(e.request.url,{cache:'no-store',credentials:'same-origin'})).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request)));
});
