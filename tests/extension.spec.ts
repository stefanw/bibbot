import { expect, test } from './fixtures'

// zeit.de blocks automated access, so the content-script test uses a
// berliner-zeitung article instead (the test is about the BibBot flow,
// not the site; verified 2026-12-20).
const EXAMPLE_URL =
  'https://www.berliner-zeitung.de/mensch-metropole/unterwegs-mit-der-mutter-des-satans-der-sprengstoff-mann-vom-bahnhof-neukoelln-li.2326828'

test('content script', async ({ page, context }) => {
  const serviceWorkerPromise = context.waitForEvent('serviceworker')

  await page.goto(EXAMPLE_URL)
  const shadowNode = await page
    .locator('.bibbot-shadow-host')
    .first()
  const shadowHTML = await shadowNode.evaluate(
    (node) => node.shadowRoot.innerHTML,
  )
  await expect(shadowHTML).toContain('BibBot')
  await expect(shadowHTML).toContain('Pressedatenbank wird aufgerufen...')
  // library login page is opened in a new tab
  // but not as a popup from current page, instead via the background script

  await serviceWorkerPromise

  let tries = 0
  let newPage
  while (newPage === undefined && tries < 3) {
    const pages = context.pages()
    console.log(
      tries,
      pages.map((p) => p.url()),
    )
    newPage = pages.find(
      (p) => p.url().indexOf('https://www.voebb.de/oidcp/authorize') !== -1,
    )
    if (newPage !== undefined) {
      break
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
    tries += 1
  }
  expect(newPage).toBeTruthy()
})

test('popup page', async ({ page, extensionId, context }) => {
  await page.goto(`chrome-extension://${extensionId}/popup/popup.html`)
  await expect(page.locator('body')).toContainText('BibBot')
  const settingsLink = await page.locator('#settings')
  await expect(settingsLink).toHaveText('Einstellungen')
  await settingsLink.click()

  const pages = context.pages()
  console.log(pages.map((p) => p.url()))
  const newPage = pages.find(
    (p) =>
      p
        .url()
        .indexOf(`chrome-extension://${extensionId}/options/options.html`) !==
      -1,
  )
  expect(newPage).toBeTruthy()
})

test('option page', async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/options/options.html`)
  await expect(page.locator('body')).toContainText('BibBot')
})
