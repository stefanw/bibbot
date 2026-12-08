import { expect, test } from '@playwright/test'
import sources from '../src/sources.js'

test('GENIOS login accepts the current consent checkboxes', async ({ page }) => {
  await page.setContent(`
    <label class="checkbox-component">
      <input type="checkbox">
      <a href="https://www.gbi-genios.de/de/genios/allgemeine-geschaeftsbedingungen-agb">Nutzungsbedingungen</a>
    </label>
    <label class="checkbox-component">
      <input type="checkbox">
      <a href="https://www.gbi-genios.de/de/genios/datenschutzerklaerung">Datenschutzerklärung</a>
    </label>
  `)

  const actions = sources['genios.de'].login[0]
  for (const action of actions) {
    if ('click' in action && !action.optional && action.click !== '#submit') {
      await page.locator(action.click).evaluate((element: HTMLElement) => {
        element.click()
      })
    }
  }

  await expect(page.locator('input').nth(0)).toBeChecked()
  await expect(page.locator('input').nth(1)).toBeChecked()
})
