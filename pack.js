// Serving paths are derived from this script, never form data or recording metadata.
(() => {
 'use strict'
 const spec = {"id":"eeb14e6d9b7407e8","files":[{"key":"zh0.bin","size":13171170,"sha":"08423d5b886ac056b15c6659215e0d9b2f6b6db6222d594fdca8233af7e6f3d3","parts":[{"name":"p0-00-bba136ec66cff657.bin","size":1463464,"sha":"bba136ec66cff6576901f1dcfae5265bbb6039d3280a834fe8e354fc3263dba1","offset":0},{"name":"p0-01-6f942620d7bf97fa.bin","size":1463464,"sha":"6f942620d7bf97fa2f05622962b68ce1cd522b9200e2a314f80b17741ec599ff","offset":1463464},{"name":"p0-02-e0fbf0764dcb6abd.bin","size":1463464,"sha":"e0fbf0764dcb6abddcf7d1c60f67c755f002690a9fc40e0b5671863fed7c393c","offset":2926928},{"name":"p0-03-40c3cfaa7c8df907.bin","size":1463464,"sha":"40c3cfaa7c8df907eb359e34f212f56575a11f15827e53dd9e2f3a968ca78f55","offset":4390392},{"name":"p0-04-cfc70b8d8c9f27de.bin","size":1463464,"sha":"cfc70b8d8c9f27de7b14bc7b4a49753f24304dbfc9861ada02b72d0860e73664","offset":5853856},{"name":"p0-05-020313966023a57d.bin","size":1463464,"sha":"020313966023a57da2cbefcfc9a6a8de001510c0b2336c1320173e3ec5ff7e72","offset":7317320},{"name":"p0-06-3cc1e8fd86a7e5ec.bin","size":1463464,"sha":"3cc1e8fd86a7e5ec8ad22e55a7ddf95f7bfa0e33848d68c2cf508ca0f34d52fb","offset":8780784},{"name":"p0-07-4cccc4b7534614ea.bin","size":1463464,"sha":"4cccc4b7534614ea89befee56c7ea453ab98e1fb5814f84ec0e71e93ca0a8247","offset":10244248},{"name":"p0-08-a78f0412cf54f781.bin","size":1463458,"sha":"a78f0412cf54f7819138d46a22bd6ae92b04cdfd602ba879ad7de2085b66d5dc","offset":11707712}]},{"key":"zh1.bin","size":13171170,"sha":"a539975c44963e01beb40694d3ac3d83f85fa3e36c8953f4ad8cfe8130cbc4ea","parts":[{"name":"p1-00-88685d62e88bf6e7.bin","size":1463464,"sha":"88685d62e88bf6e75e4a2a811c59343974c6f81450c00b5263500abfec362e8c","offset":0},{"name":"p1-01-685032b7f718d6d2.bin","size":1463464,"sha":"685032b7f718d6d20d99c59fec07fc2c5cc98b10ea508ae9fde10b5532ac24ea","offset":1463464},{"name":"p1-02-ce3e6301b2355917.bin","size":1463464,"sha":"ce3e6301b2355917bb40801a938924ac9cc1d66122b3096f55e08729fcd89bc8","offset":2926928},{"name":"p1-03-5d4fe5c5721b1b44.bin","size":1463464,"sha":"5d4fe5c5721b1b4469b4db0b3539808e0e3862e289675fdfd0b7bf63f6797c0d","offset":4390392},{"name":"p1-04-5655d6a4bb3389d0.bin","size":1463464,"sha":"5655d6a4bb3389d0fcd10b77814d9482cb494bccd3304c54441337b199dfff20","offset":5853856},{"name":"p1-05-1867e8469cd7f456.bin","size":1463464,"sha":"1867e8469cd7f45664ca85e51e5f0cd04e6572e5806d46dfaf4c58d449c1cfaa","offset":7317320},{"name":"p1-06-d2f4537e5c8cc242.bin","size":1463464,"sha":"d2f4537e5c8cc242831a5ae656a3926bd35f1c82f77c2cf7ccbd56c8605a7cfd","offset":8780784},{"name":"p1-07-e00b6c4a031e8e23.bin","size":1463464,"sha":"e00b6c4a031e8e23556c254522e77f995a7c2ebf59f0d49864836e3b9b7ab52d","offset":10244248},{"name":"p1-08-d3c51c238668c1ff.bin","size":1463458,"sha":"d3c51c238668c1ff66f608f981af5f4c307b454c4566e462d7bd1205ab53c183","offset":11707712}]},{"key":"ort-wasm-simd-threaded.wasm","size":11210254,"sha":"71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4","parts":[{"name":"p2-00-5e9647e525969bd1.bin","size":1401282,"sha":"5e9647e525969bd179b4eca01b9dcb4666c3dd1d974ea11d580a75cac566f11a","offset":0},{"name":"p2-01-820ad932567673a2.bin","size":1401282,"sha":"820ad932567673a24deae3caae217966eff6621a2f2d9f3e21d3cb87a1cdcabe","offset":1401282},{"name":"p2-02-fdd64f2a326ab232.bin","size":1401282,"sha":"fdd64f2a326ab232fe846a7315aeed9fd47405c9571649383248dc4236177c19","offset":2802564},{"name":"p2-03-d9021228679261a9.bin","size":1401282,"sha":"d9021228679261a9c55f2cbe6e6c3e3e508eeac589ec7fb574f3e5f68d7a317b","offset":4203846},{"name":"p2-04-630b8624e2ad6378.bin","size":1401282,"sha":"630b8624e2ad6378544ec5f255c075a5306096c37864b86eab83c73b07fae57e","offset":5605128},{"name":"p2-05-5934ad2e2d3642dc.bin","size":1401282,"sha":"5934ad2e2d3642dc8e5db6740ed974d9a655f294887965bb77eb067e08949ee2","offset":7006410},{"name":"p2-06-b179e12f6e55ac62.bin","size":1401282,"sha":"b179e12f6e55ac62ec17b63f8f0605906158028a87ed39914fcc6457e113aab2","offset":8407692},{"name":"p2-07-58a3a0511b6a9d52.bin","size":1401280,"sha":"58a3a0511b6a9d528af1da4596709245e569e9a84716ad2648e4451ba44b7a48","offset":9808974}]}]}
 const base=new URL('./',document.currentScript.src)
 const cacheId='tingji-speech@'+encodeURIComponent(base.pathname)+'@'+spec.id
 const listeners=new Set()
 const total=spec.files.reduce((n,f)=>n+f.size,0)
 const mb=n=>(n/1000000).toFixed(1)
 const url=p=>new URL(p.name,base).href
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 let cachePromise, state='idle', fraction=0, label='普通话 · 约 38 MB', action='准备语音包'
 let running=null, volatile=null, epoch=0, offline=false
 const storage=()=>cachePromise ||= Promise.resolve().then(()=>caches.open(cacheId)).catch(()=>null)
 function paint(){
   const area=document.getElementById('asr-pack')
   if(!area)return
   area.dataset.state=state
   const btn=document.getElementById('prepare-asr')
   btn.textContent=action;btn.disabled=state==='loading'
   const progress=document.getElementById('asr-progress')
   progress.hidden=state!=='loading'&&state!=='error'
   progress.value=fraction
   document.getElementById('asr-status').textContent=label
 }
 function update(mode,progress,message,button){
   state=mode;fraction=progress;label=message;action=button;paint()
   for(const fn of listeners)fn(progress,message)
 }
 function ready(){
   update('ready',1,volatile?'语音包已就绪 · 仅本次打开':offline?'语音包已就绪 · 可离线使用':'语音包已就绪','重新检查')
 }
 async function valid(bytes,expected){
   if(!bytes||bytes.byteLength!==expected.size)return false
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
   return Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')===expected.sha
 }
 async function read(cache,p){
   if(!cache)return null
   try {
     const r=await cache.match(url(p))
     if(!r)return null
     const b=new Uint8Array(await r.arrayBuffer())
     if(await valid(b,p))return b
     await cache.delete(url(p))
   }catch{}
   return null
 }
 // Each range is a separate immutable object, so resuming works without Range support.
 async function download(p){
   const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),35000)
   try {
     const r=await fetch(url(p),{cache:'no-store',mode:'same-origin',redirect:'error',credentials:'omit',signal:abort.signal})
     if(!r.ok||r.status!==200)throw Error()
     const data=new Uint8Array(await r.arrayBuffer())
     if(!await valid(data,p))throw Error()
     return data
   } finally {clearTimeout(timer)}
 }
 async function assemble(){
   if(!window.isSecureContext||!crypto.subtle)throw Error('请通过 HTTPS 打开，才能校验语音包。')
   const cache=await storage()
   const files={},queue=[]
   for(const f of spec.files){
     files[f.key]=new Uint8Array(f.size)
     for(const p of f.parts)queue.push({p,target:files[f.key]})
   }
   let completed=0, persistent=!!cache, failed=false
   function tick(message){
     const amount=Math.min(.999,completed/total)
     update('loading',amount,message+' '+mb(completed)+' / '+mb(total)+' MB',Math.floor(100*amount)+'%')
   }
   tick('正在检查')
   async function lane(){
     while(queue.length&&!failed){
       const {p,target}=queue.shift()
       let data=await read(cache,p)
       if(!data){
         for(let attempt=0;attempt<4&&!failed;attempt++){
           if(attempt){
             tick('重试 '+attempt+'/3 · 已校验')
             await pause(550*2**(attempt-1)+Math.random()*180)
             if(failed)return
           }
           try{data=await download(p);break}catch{}
         }
         if(data&&cache)try{
           await cache.put(url(p),new Response(data,{headers:{'content-type':'application/octet-stream'}}))
         }catch{persistent=false}
       }
       if(!data){failed=true;return}
       target.set(data,p.offset)
       completed+=data.length
       tick('已校验')
     }
   }
   await Promise.all([lane(),lane(),lane()])
   if(failed||completed!==total)throw Error('语音包下载或校验未完成，请联网后继续。')
   for(const f of spec.files)if(!await valid(files[f.key],f))throw Error('语音包不完整，请重新检查。')
   volatile=persistent?null:files
   ready()
   return files
 }
 function ensure(notify,force=false){
   epoch++
   if(notify)listeners.add(notify)
   if(!running){
     if(volatile&&!force){if(notify)listeners.delete(notify);return Promise.resolve(volatile)}
     running=assemble().catch(err=>{
       update('error',fraction,err.message||'无法准备语音包，请重试。','继续准备')
       throw err
     }).finally(()=>running=null)
   }
   return running.finally(()=>{if(notify)listeners.delete(notify)})
 }
 async function inspect(){
   const cache=await storage()
   if(!cache||epoch)return
   let count=0
   for(const f of spec.files)for(const p of f.parts){
     if(epoch)return
     const data=await read(cache,p)
     if(data)count+=data.byteLength
   }
   if(epoch)return
   if(count===total)ready()
   else if(count)update('idle',count/total,'已缓存 '+mb(count)+' / '+mb(total)+' MB','继续准备')
 }
 document.addEventListener('click',e=>{
   if(e.target.closest('#prepare-asr'))ensure(null,true).catch(()=>{})
 })
 if('serviceWorker' in navigator && window.isSecureContext){
   navigator.serviceWorker.register(new URL('sw.js',base).href,{scope:base.href,updateViaCache:'none'}).then(
     ()=>navigator.serviceWorker.ready
   ).then(reg=>{
     if(reg.scope===base.href){offline=true;if(state==='ready')ready()}
   }).catch(()=>{})
 }
 window.tingjiSpeech={paint,ensure}
 inspect().catch(()=>{})
})()
