// A dependency-free loopback preview with the same subpath used by Pages.
import { createServer } from 'node:http'
import { readdirSync, readFileSync } from 'node:fs'
import { join, extname, relative, resolve } from 'node:path'
const root = resolve('dist')
const prefix = '/Habitat/'
const content = {
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
}
const files = new Map()
for (const entry of readdirSync(root, { withFileTypes: true, recursive: true })) {
  if (!entry.isFile()) continue
  const file = join(entry.parentPath, entry.name)
  files.set(prefix + relative(root, file).replaceAll('\\', '/'), {
    data: readFileSync(file),
    type: content[extname(file)] || 'application/octet-stream',
  })
}
const home = files.get(prefix + 'index.html')
if (!home) throw Error('Missing dist/index.html. Run npm run build.')
files.set(prefix, home)
createServer((request, response) => {
  const name = request.url.split('?')[0]
  if (name === '/' || name === '/Habitat') {
    response.writeHead(302, { Location: prefix })
    return response.end()
  }
  const entry = files.get(name)
  if (!entry || !['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(404)
    return response.end()
  }
  response.writeHead(200, {
    'Content-Type': entry.type,
    'Content-Length': entry.data.length,
    'Cache-Control': 'no-cache',
  })
  response.end(request.method === 'HEAD' ? undefined : entry.data)
}).listen(4174, '127.0.0.1', () => console.log('Habitat preview at http://127.0.0.1:4174/Habitat/'))
