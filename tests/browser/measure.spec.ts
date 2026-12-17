import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
import { walls } from '../../src/model/schema'

test('length fields accept mixed and incremental units, reject invalid edits and escape without committing', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./')
  await button('New project').click()
  await button('Create project').click()
  const input = page.getByLabel('Height', { exact: true })
  await input.fill('3.5m + 150mm')
  await expect(page.locator('output.measurePreview')).toHaveText('= 3.65 m')
  await input.press('Enter')
  await expect(input).toHaveValue('3.65')
  await input.fill('+=5公分')
  await input.press('Enter')
  await expect(input).toHaveValue('3.7')
  await input.fill('2m * 2m')
  await input.press('Enter')
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await input.press('Escape')
  await expect(input).toHaveValue('3.7')
  await page.keyboard.press('Control+z')
  await expect(input).toHaveValue('3.65')
  await page.getByLabel('Units', { exact: true }).selectOption('Feet')
  await input.fill('10ft 6in')
  await input.press('Enter')
  await expect(input).toHaveValue('10.5')
  await input.press('ArrowUp')
  await input.press('Enter')
  await expect(input).toHaveValue('10.6')
})

test('draw an L profile and a three-point arc entirely from length expressions', async ({ page }) => {
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./')
  await btn('New project').click()
  await btn('Create project').click()
  const enter = async (s: string) => {
    await page.keyboard.type(s)
    await expect(page.getByTestId('point-preview')).toBeVisible()
    await page.keyboard.press('Enter')
  }
  await page.keyboard.press('p')
  for (const p of ['=0,0', '4m+100cm,0', '0,1500mm', '-2,0', '0,1.5', '-3,0']) await enter(p)
  await page.keyboard.press('Enter')
  await page.keyboard.press('a')
  for (const p of ['=-3,1', '1,-1', '1,1']) await enter(p)
  await page.getByTitle('Export', { exact: true }).click()
  const pending = page.waitForEvent('download')
  await btn('Habitat project').click()
  const data = decode(JSON.parse(await readFile(await (await pending).path(), 'utf8')))
  const l = data.levels[0],
    solid = l.entities.find((e) => e.type === 'item' && e.kind === 'mass')
  expect(solid).toMatchObject({ w: 5, d: 3 })
  expect(walls(l).length).toBeGreaterThan(3)
  expect(walls(l)[0].a).toEqual([-3, 1])
  expect(walls(l).at(-1)!.b).toEqual([-1, 1])
})
