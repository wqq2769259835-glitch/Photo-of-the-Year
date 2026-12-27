// Local app assets only. No arbitrary site responses or personal photos enter Cache Storage.
const PREFIX='annual-mobile-release-', CACHE=PREFIX+'__VERSION__'
const boot='__BOOT__'
const assets=__ASSETS__
const root=new URL('./',self.location.href)
const resolve=p=>new URL('./'+p,root).href
const keys=new Set(assets.map(resolve))
async function fill(cache,h){
 const key=resolve(h),prior=await cache.match(key)
 if(prior)return prior
 // Static hosts may canonicalize /index.html to / and /credits.html to /credits.
 // A redirected response cannot be reused for browser navigations. Fetch the known
 // canonical page directly and store under its stable asset key.
 const opts={cache:'no-cache',credentials:'same-origin'}
 const page=h==='index.html'?root.href:key
 let r=await fetch(page,opts)
 if(r.redirected&&['credits.html','open.html'].includes(h)&&r.url===resolve(h.slice(0,-5)))r=await fetch(r.url,opts)
 const isHTML=(r.headers.get('content-type')||'').toLowerCase().includes('text/html')
 if(!r.ok||r.redirected||new URL(r.url).origin!==root.origin||isHTML!==h.endsWith('.html'))throw Error('unavailable')
 if(isHTML){
  const html=await r.clone().text()
  if(!html.includes(h==='credits.html'?'年度影像 · 来源与许可':'./studio.js?rev='+boot))throw Error('unexpected page')
 }
 try{await cache.put(key,r.clone())}catch{}
 return r
}
self.addEventListener('install',e=>{
 e.waitUntil((async()=>{
   const c=await caches.open(CACHE)
   for(const p of ['index.html','style.css','studio.js','mark.svg','manifest.webmanifest','showcase.jpg','assets.json'])await fill(c,p)
   await self.skipWaiting()
 })())
})
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim()
 const names=await caches.keys()
 for(const name of names)if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name)
})()))
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==root.origin||req.headers.has('range'))return
 if(u.pathname===root.pathname&&req.mode==='navigate'){u.pathname+='index.html';u.search=''}
 if(req.mode==='navigate'&&(u.pathname===root.pathname+'open'||u.pathname===root.pathname+'credits')){u.pathname+='.html';u.search=''}
 if(u.search==='?rev='+boot&&['studio.js','style.css'].includes(u.pathname.slice(root.pathname.length)))u.search=''
 if(!keys.has(u.href))return
 e.respondWith((async()=>{
   const path=u.pathname.substring(root.pathname.length)
   if(req.mode==='navigate'&&(path==='index.html'||path==='open.html')){
     // Let a new visit see updates. Never reload a project that is open.
     const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3200)
     try{
       const fresh=await fetch(req,{cache:'no-cache',signal:controller.signal})
       if(fresh.ok&&!fresh.redirected&&fresh.type==='basic'&&(await fresh.clone().text()).includes('./studio.js?rev='))return fresh
     }catch{}finally{clearTimeout(timer)}
   }
   const c=await caches.open(CACHE)
   try{return await fill(c,path==='open.html'?'index.html':path)}
   catch{return fetch(req)}
 })())
})
self.addEventListener('message',e=>{
 const reply=e.ports[0]
 if(!reply)return
 e.waitUntil((async()=>{
   const cache=await caches.open(CACHE)
   if(e.data?.cmd==='check'){
    const seen=new Set((await cache.keys()).map(k=>k.url))
    reply.postMessage({ready:assets.every(p=>seen.has(resolve(p)))})
   }
   if(e.data?.cmd==='offline'){
    try{
     let count=0
     for(const path of assets){
       await fill(cache,path)
       reply.postMessage({count:++count})
     }
     const seen=new Set((await cache.keys()).map(k=>k.url))
     if(!assets.every(p=>seen.has(resolve(p))))throw Error('not enough storage')
     reply.postMessage({done:true})
    }catch{reply.postMessage({error:true})}
   }
 })())
})
