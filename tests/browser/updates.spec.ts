import { test, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join, relative } from 'node:path'

// Serve two complete releases, with a deliberately inconsistent release in between.
// This fixture is isolated from the designer's library and from any public origin.
test('preserve the last offline studio, defer an update across tabs and reopen the saved design', async ({
  page,
  context,
}) => {
  test.skip(process.env.SERVE_DIST !== '1' || !!process.env.HABITAT_URL, 'local production fixture')
  const files = new Map<string, Buffer>()
  for (const file of readdirSync('dist', { withFileTypes: true, recursive: true })) {
    if (!file.isFile()) continue
    const path = join(file.parentPath, file.name)
    files.set('/Habitat/' + relative('dist', path).replaceAll('\\', '/'), readFileSync(path))
  }
  const types: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.woff2': 'font/woff2',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
  }
  const server = createServer((req, res) => {
    const path = req.url === '/Habitat/' ? '/Habitat/index.html' : req.url!.split('?')[0]
    const file = files.get(path)
    if (!file) return res.writeHead(404).end()
    res.writeHead(200, {
      'Cache-Control': 'no-store',
      'Content-Type': types[extname(path)] || 'text/plain',
    })
    res.end(file)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('Missing fixture port')
  const url = 'http://127.0.0.1:' + address.port + '/Habitat/'
  const sw = '/Habitat/sw.js',
    html = '/Habitat/index.html'
  const initial = files.get(html)!,
    worker = files.get(sw)!.toString()
  const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex')
  try {
    await page.goto(url)
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    await page.getByRole('button', { name: 'Open studio' }).click()
    const name = page.getByLabel('Name', { exact: true })
    await name.fill('Two courtyards')
    await name.press('Enter')
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    const next = Buffer.from(initial.toString().replace('<html ', '<html data-version="two" '))
    files.set(html, next)
    files.set(sw, Buffer.from(worker + '\n// inconsistent'))
    const status = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready
      const done = new Promise<string>((resolve) =>
        reg.addEventListener(
          'updatefound',
          () => {
            const pending = reg.installing!
            pending.onstatechange = () => {
              if (['installed', 'redundant'].includes(pending.state)) resolve(pending.state)
            }
          },
          { once: true },
        ),
      )
      await reg.update()
      return done
    })
    expect(status).toBe('redundant')
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Open studio' })).toBeVisible()
    expect(await page.locator('html').getAttribute('data-version')).toBeNull()
    await context.setOffline(false)
    const other = await context.newPage()
    await other.goto(url)
    await page.bringToFront()
    files.set(
      sw,
      Buffer.from(
        worker
          .replace(digest(initial), digest(next))
          .replace('const cache = id + ', "const cache = id + 'new-' + "),
      ),
    )
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update()
    })
    const apply = page.getByRole('button', { name: 'Update Habitat' })
    await apply.click()
    await expect(page.getByText(/Close other Habitat tabs/)).toBeVisible()
    await other.close()
    await apply.click()
    await expect(page.locator('html')).toHaveAttribute('data-version', 'two')
    await page.getByRole('button', { name: 'Open studio' }).click()
    await expect(name).toHaveValue('Two courtyards')
  } finally {
    server.close()
    server.closeAllConnections()
  }
})
