import { test, expect } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { titles } from '../../src/model/examples'
import { decode } from '../../src/model/operations'
import { issues, metrics, interior } from '../../src/model/analysis'
import { round } from '../../src/model/schema'

test('export the complete project collection and check every model', async ({ page }) => {
  const dir = (process.env.RECORD === '1' ? 'docs' : 'test-results/artifacts') + '/examples'
  await mkdir(dir, { recursive: true })
  await page.goto('./')
  const output = []
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const [j, title] of titles.entries()) {
    if (j === 0) await page.getByRole('button', { name: new RegExp(title) }).click()
    else {
      await page.getByTitle('Open projects').click()
      await page.locator('dialog').getByRole('button', { name: title, exact: true }).click()
    }
    await expect(page.getByTitle('Open projects')).toContainText(title)
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    await page.getByTitle('Export', { exact: true }).click()
    const wait = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Habitat project' }).click()
    const data = await readFile(await (await wait).path(), 'utf8')
    const p = decode(JSON.parse(data))
    expect(p.name).toBe(title)
    const m = metrics(p)
    expect(m.net).toBeGreaterThan(10)
    const file = j === 3 ? 'Hillside.habitat' : title.replaceAll(' ', '-') + '.habitat'
    if (j !== 3) await writeFile(dir + '/' + file, data)
    output.push({
      name: p.name,
      file,
      levels: p.levels.length,
      rooms: p.levels.flatMap(interior).length,
      objects: p.levels.flatMap((l) => l.entities).length,
      netM2: round(m.net, 2),
      grossM2: round(m.gross, 2),
      volumeM3: round(m.volume, 2),
      checks: issues(p).map((i) => i.text),
    })
    await page.keyboard.press('Escape')
  }
  await writeFile(dir + '/collection.json', JSON.stringify(output, null, 2) + '\n')
  expect(errors).toEqual([])
})
