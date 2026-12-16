import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
test('draw from the keyboard using absolute and polar points, then measure between grid crossings', async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const k = page.keyboard
  const enter = async (value: string) => {
    await k.type(value)
    await expect(page.getByTestId('point-preview')).toBeVisible()
    await k.press('Enter')
  }
  await page.goto('./')
  await btn('New project').click()
  await btn('Create project').click()
  await k.press('w')
  await enter('=-4,-2')
  await enter('8<0')
  await enter('4<90')
  await enter('-8,0')
  await enter('=-4,-2')
  await k.press('Escape')
  await expect(page.getByTestId('plan').locator('polygon[data-id]')).toHaveCount(4)
  await page.getByTitle('Layout grid').click()
  await btn('Apply grid').click()
  await k.press('m')
  await enter('@A1')
  await k.type('@K99')
  await k.press('Enter')
  await expect(page.getByLabel('Point coordinates')).toHaveValue('@K99')
  await enter('@B3')
  await k.press('Escape')
  await page.getByTitle('Export', { exact: true }).click()
  const pending = page.waitForEvent('download')
  await btn('Habitat project').click()
  const p = decode(JSON.parse(await readFile(await (await pending).path(), 'utf8')))
  expect(p.levels[0].entities.at(-1)).toMatchObject({ type: 'dimension', a: [-4, -2], b: [4, 2] })
})
