import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { parseLibrary } from '../../src/io/library'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test('transfer a selection with snapshots to an independent profile without overwriting work', async ({
  browser,
  page,
}) => {
  await page.goto('./')
  await button(page, 'Open studio').click()
  await page.getByTitle('Versions', { exact: true }).click()
  await page.getByPlaceholder('Version name').fill('Garden scheme')
  await button(page, 'Save').click()
  await expect(page.getByText('Garden scheme', { exact: false }).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByTitle('Open projects').click()
  await button(page, 'New project').click()
  await page.getByLabel('Project name').fill('Not in transfer')
  await button(page, 'Create project').click()
  await page.getByTitle('Open projects').click()
  await button(page, 'Transfer library').click()
  await page.getByRole('checkbox', { name: /Not in transfer/ }).uncheck()
  const exported = page.waitForEvent('download')
  await button(page, 'Back up 1 project').click()
  const file = await exported
  expect(file.suggestedFilename()).toMatch(/\.habitat-library$/)
  const bytes = await readFile(await file.path())
  const data = parseLibrary(bytes.toString())
  expect(data.projects).toHaveLength(1)
  expect(data.projects[0].versions.some((v) => v.label === 'Garden scheme')).toBe(true)
  const profile = await browser.newContext()
  try {
    const dest = await profile.newPage()
    await dest.goto(page.url())
    await button(dest, 'Open studio').click()
    await dest.getByTitle('Open projects').click()
    await button(dest, 'Transfer library').click()
    await expect(button(dest, 'Open library backup')).toBeEnabled()
    const picker = dest.locator('dialog input[type=file]')
    await picker.setInputFiles({
      name: 'invalid.habitat-library',
      mimeType: 'application/json',
      buffer: Buffer.from('{"projects":[]}'),
    })
    await expect(dest.locator('dialog')).toContainText('Choose a Habitat library backup')
    await picker.setInputFiles({
      name: file.suggestedFilename(),
      mimeType: 'application/json',
      buffer: bytes,
    })
    await expect(dest.getByText('Import preview', { exact: true })).toBeVisible()
    await expect(dest.locator('dialog')).not.toContainText('Choose a Habitat library backup')
    await button(dest, 'Restore 1 project').click()
    await expect(
      dest.locator('dialog .files').first().getByText('Courtyard House', { exact: true }),
    ).toHaveCount(2)
    await expect(dest.locator('dialog')).not.toContainText('Not in transfer')
    await dest.reload()
    await button(dest, 'My projects').click()
    await dest
      .locator('dialog .files')
      .first()
      .getByText('Courtyard House', { exact: true })
      .last()
      .click()
    await dest.getByTitle('Versions', { exact: true }).click()
    await expect(dest.locator('dialog')).toContainText('Garden scheme')
  } finally {
    await profile.close()
  }
})
