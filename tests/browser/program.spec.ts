import { test, expect, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { blank, makeOpening, makeWall } from '../../src/model/catalog'
import { box } from '../../src/model/geometry'
import { decode } from '../../src/model/operations'
const root = process.env.RECORD === '1' ? 'docs' : 'test-results/artifacts'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const download = async (page: Page, name: string) => {
  const pending = page.waitForEvent('download')
  await button(page, name).click()
  return readFile(await (await pending).path(), 'utf8')
}

test('edit the room brief, recover a detached room and publish the area plan and program', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('./')
  await page.locator('.gallery button').filter({ hasText: 'Hillside Residence' }).click()
  const action = (name: string) => button(page, name).click()
  await action('Study')
  await action('Room program')
  const level = page.getByLabel('Program level')
  await level.selectOption('2')
  const list = page.locator('dialog .programList')
  await list.getByRole('button', { name: /Bedroom 1/ }).click()
  await page.getByLabel('Target area').fill('23.25')
  await page.getByLabel('Room name').fill('Guest room')
  await page.getByRole('combobox', { name: 'Function', exact: true }).selectOption('Sleeping')
  await action('Apply room')
  await expect(list).toContainText('Guest room')
  await expect(list).toContainText('23.3 m²')
  await page.mouse.move(0, 0)
  await page.screenshot({ path: root + '/gallery/program.png' })
  await action('Detach label')
  await expect(list).not.toContainText('Guest room')
  await page.locator('.lostLabels button').filter({ hasText: 'Guest room' }).click()
  await action('Place Guest room here')
  await expect(list).toContainText('Guest room')
  await expect(page.locator('.lostLabels')).toHaveCount(0)
  await action('Door links')
  await expect(page.locator('.programMap circle').first()).toBeVisible()
  await page.screenshot({ path: root + '/gallery/doors.png' })
  const csv = await download(page, 'Schedules CSV')
  expect(csv).toContain('Target (m2)')
  expect(csv).toMatch(/Guest room[^\r\n]+Sleeping","23.250"/)
  await action('Show in plan')
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Guest room')
  await page.getByTitle('Undo', { exact: true }).click()
  await expect(page.locator('.right')).toContainText('Place room label · Guest room')
  await page.getByTitle('Redo', { exact: true }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await action('Open studio')
  await page.getByTitle('Export', { exact: true }).click()
  const saved = decode(JSON.parse(await download(page, 'Habitat project')))
  expect(saved.levels[2].entities.find((e) => e.name === 'Guest room')).toMatchObject({
    target: 23.25,
    function: 'Sleeping',
  })
  await page.keyboard.press('Escape')
  await action('Sheets')
  await action('A · 10 Area plan')
  await page.locator('.sheettools select').first().selectOption('2')
  const sheet = page.getByTestId('sheet')
  await expect(sheet).toContainText('Guest room')
  const svg = await download(page, 'Export sheet SVG')
  expect(svg).toContain('Sleeping')
  expect(svg).toContain('AREA PLAN')
  if (process.env.RECORD === '1') await writeFile('docs/examples/Area-plan.svg', svg)
  await page.screenshot({ path: root + '/gallery/area-plan.png' })
  await action('A · 07 Schedule')
  await page.getByRole('combobox', { name: 'Schedule' }).selectOption('Room program')
  await expect(sheet).toContainText('23.25 m²')
  await expect(sheet).toContainText('Guest room')
  expect(errors).toEqual([])
})

test('moving a partition across a room marker keeps the room finish, ceiling and name on the same side', async ({
  page,
}) => {
  const project = blank('Partition study')
  const edges = box([0, 0], 12, 6),
    shell = edges.map((v, i) => makeWall(v, edges[(i + 1) % 4]))
  const wall = makeWall([0, -3], [0, 3])
  project.levels[0].entities = [
    ...shell,
    wall,
    makeOpening(wall.id, 0.5, 'door'),
    makeOpening(shell[1].id, 0.5, 'door'),
    {
      type: 'room',
      name: 'Workshop',
      id: 'studio',
      mat: 'tile',
      usage: 'Interior',
      p: [-1, 0],
      ceiling: { mat: 'cedar', height: 2.6 },
    },
    { type: 'room', name: 'Office', id: 'office', mat: 'oak', usage: 'Interior', p: [1, 0] },
  ]
  await page.goto('./')
  await button(page, 'My projects').click()
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'test.habitat',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project)),
  })
  const plan = page.getByTestId('plan')
  const rect = (await plan.locator('polygon[data-id]').nth(4).boundingBox())!
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height * 0.26
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - rect.height * 0.4, y, { steps: 6 })
  await page.mouse.up()
  const west = plan.locator('g[data-room]').filter({ hasText: 'Workshop' })
  await expect(west).toHaveCount(1)
  expect((await west.boundingBox())!.x).toBeLessThan(x - rect.height * 0.4)
  await page.keyboard.press('Escape')
  await button(page, 'Room program').click()
  await button(page, 'Door links').click()
  await expect(page.locator('.programMap circle')).toHaveCount(2)
  await expect(
    page.locator('.programRow').filter({ hasText: 'Workshop' }).locator('span').last(),
  ).toHaveText('2')
  await page.keyboard.press('Escape')
  await page.getByTitle('Export', { exact: true }).click()
  const p = decode(JSON.parse(await download(page, 'Habitat project')))
  expect(p.levels[0].entities.find((e) => e.id === 'studio')).toMatchObject({
    mat: 'tile',
    ceiling: { height: 2.6, mat: 'cedar' },
  })
})

test('Traditional Chinese room program handles imperial targets on a narrow screen', async ({
  page,
}) => {
  await page.goto('./')
  await page.locator('.languagePicker select').selectOption('zh-TW')
  await button(page, '進入工作室').click()
  await page.getByLabel('單位', { exact: true }).selectOption('Feet')
  await button(page, '空間計畫').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.programRow').filter({ hasText: '客餐廳' }).click()
  await page.getByLabel('目標面積').fill('500')
  await button(page, '套用房間設定').click()
  await expect(page.locator('.programList')).toContainText('500.0 ft²')
  expect(
    await page.locator('dialog').evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({ path: root + '/gallery/program-mobile.png' })
})
