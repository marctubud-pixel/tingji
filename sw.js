'use strict'
const root=self.registration.scope
const namespace='tingji-shell@'+encodeURIComponent(new URL(root).pathname)+'@'
const name=namespace+'cd100eda797f9fce'
const allowed=new Set(["./","pack.js","style.css","app.js","notes.js","capture.js","engine.js","asr-worker.js","ort.wasm.min.js","brand.svg","hills.webp","paper.svg"].map(path=>new URL(path,root).href))
// Never intercept uploads, user content, model parts, other paths, or another site's requests.
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(name)
 await Promise.all([...allowed].map(async key=>{
   for(let attempt=0;attempt<3;attempt++){
     try{
       const result=await fetch(key,{mode:'same-origin',credentials:'omit',cache:'reload',redirect:'error'})
       if(result.status!==200)throw Error()
       if(key!==root&&/text\/html/i.test(result.headers.get('content-type')||''))throw Error()
       await store.put(key,result)
       return
     }catch(err){
       if(attempt===2)throw err
       await new Promise(r=>setTimeout(r,550*(attempt+1)))
     }
   }
 }))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>k.startsWith(namespace)&&k!==name).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||req.headers.has('Range'))return
 let key=req.url
 if(req.mode==='navigate'){
   const u=new URL(key)
   u.search='';u.hash=''
   if(u.href!==root&&u.href!==new URL('index.html',root).href)return
   key=root
 }
 if(!allowed.has(key))return
 event.respondWith((async()=>{
   const cached=await caches.open(name).then(cache=>cache.match(key)).catch(()=>null)
   return cached||fetch(req)
 })())
})
