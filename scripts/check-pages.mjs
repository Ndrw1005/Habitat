// Verify the files actually served, independently of the browser's cache.
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'

const [target] = process.argv.slice(2)
const local = target === '--local'
if (target && !local && !/^[a-f0-9]{7,40}$/.test(target))
  throw Error('Use a commit ID or --local with the production preview on port 4174.')
const base = new URL(local ? 'http://127.0.0.1:4174/Habitat/' : 'https://ndrw1005.github.io/Habitat/')
const sha = (buf) => createHash('sha256').update(buf).digest('hex')
async function read(path) {
  const url = new URL(path, base)
  assert(url.href.startsWith(base.href), 'Unexpected path outside the release')
  const response = await fetch(url, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  })
  assert(response.ok, path + ' returned ' + response.status)
  return Buffer.from(await response.arrayBuffer())
}
const [home, worker] = await Promise.all([read('./'), read('./sw.js')])
const html = home.toString()
assert.match(html, /<title>Habitat — Architectural Studio<\/title>/)
const revision = html.match(/name="habitat-revision" content="([0-9a-f]{40})"/)?.[1]
if (!local) {
  assert(revision, 'No public build revision')
  if (target) assert(revision.startsWith(target), 'Expected ' + target + ' but received ' + revision)
}
const match = worker.toString().match(/^const hashes = (\{.*\})$/m)
assert(match, 'Missing precache manifest')
const manifest = JSON.parse(match[1])
assert.equal(sha(home), manifest['./index.html'], 'Home page differs from offline copy')
for (const [, link] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  assert(Object.hasOwn(manifest, link), 'Entry document links to an uncached asset ' + link)
}
const files = Object.entries(manifest)
let bytes = 0
for (let j = 0; j < files.length; j += 4) {
  await Promise.all(
    files.slice(j, j + 4).map(async ([path, hash]) => {
      const data = await read(path)
      assert.equal(sha(data), hash, 'Content mismatch for ' + path)
      bytes += data.length
    }),
  )
}
console.log(
  JSON.stringify(
    {
      site: base.href,
      revision: revision || 'local',
      verifiedFiles: files.length,
      bytes,
      worker: sha(worker),
    },
    null,
    2,
  ),
)
