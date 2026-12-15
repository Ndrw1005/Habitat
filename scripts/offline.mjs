import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const assets = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile())
  .map((x) => x.parentPath.replaceAll('\\', '/').replace(/^dist/, '') + '/' + x.name)
  .filter((x) => x != '/sw.js')
  .sort()
const hash = createHash('sha256')
for (const file of assets) hash.update(readFileSync('dist' + file))
writeFileSync(
  'dist/sw.js',
  `
const id = 'habitat-' + self.registration.scope + '-'
const cache = id + '${hash.digest('hex').slice(0, 14)}'
const files = ${JSON.stringify(assets.map((file) => '.' + file))}
self.addEventListener('install',event=>event.waitUntil(caches.open(cache).then(c=>c.addAll(files))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(id)&&name!==cache)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch', event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return
 event.respondWith((async()=>{
 const c=await caches.open(cache)
 const hit=await c.match(event.request.mode==='navigate'?'./index.html':event.request,{ignoreSearch:true,ignoreVary:true})
 return hit || fetch(event.request)
 })())
})
`,
)
