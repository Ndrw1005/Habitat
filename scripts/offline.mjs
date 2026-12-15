import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const revision = process.env.GITHUB_SHA
if (revision && /^[0-9a-f]{40}$/.test(revision)) {
  const html = readFileSync('dist/index.html', 'utf8')
  writeFileSync(
    'dist/index.html',
    html.replace('</head>', '<meta name="habitat-revision" content="' + revision + '">\n  </head>'),
  )
}
const assets = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile())
  .map((x) => x.parentPath.replaceAll('\\', '/').replace(/^dist/, '') + '/' + x.name)
  .filter((x) => x !== '/sw.js')
  .sort()
const digest = (file) =>
  createHash('sha256')
    .update(readFileSync('dist' + file))
    .digest('hex')
const hashes = Object.fromEntries(assets.map((file) => ['.' + file, digest(file)]))
const key = createHash('sha256').update(JSON.stringify(hashes)).digest('hex').slice(0, 16)
writeFileSync(
  'dist/sw.js',
  `
const id = 'habitat-' + self.registration.scope + '-'
const cache = id + '${key}'
const hashes = ${JSON.stringify(hashes)}
self.addEventListener('install', event => event.waitUntil((async () => {
  // A CDN can briefly serve files from different releases. Activate only a complete build.
  const files = await Promise.all(Object.entries(hashes).map(async ([path, expected]) => {
    const response = await fetch(path, {cache:'reload'})
    if (!response.ok) throw Error('Could not fetch ' + path)
    const bytes = await response.clone().arrayBuffer()
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    const hex = Array.from(hash, n=>n.toString(16).padStart(2, '0')).join('')
    if (hex !== expected) throw Error('Mismatched build at ' + path)
    return [path, response]
  }))
  const store = await caches.open(cache)
  await Promise.all(files.map(([path, response]) => store.put(path, response)))
})()))
self.addEventListener('message', event => {
  if (event.data !== 'apply-update' || !event.source) return
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({type:'window', includeUncontrolled:true})
    if (tabs.some(tab=>tab.id!==event.source.id && tab.url.startsWith(self.registration.scope))) {
      event.source.postMessage('other-tabs')
      return
    }
    await self.skipWaiting()
  })())
})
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
