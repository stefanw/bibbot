import { expect, test } from '@playwright/test'
import * as fs from 'fs'
import sites from '../src/sites.js'

// Live sites that intentionally block automated/headless access: the
// paywall never attaches, so the extractor test cannot run (verified
// 2026-12-20 via headless probe: bot-wall / restriction pages). Falter
// and freizeit articles redirect to kurier.at after the brand merger
// and are covered by the kurier.at entry.
const SKIP_REASON: Record<string, string> = {
  'www.zeit.de': 'zeit.de blocks automated access',
  'www.sueddeutsche.de': 'sueddeutsche.de serves a bot challenge',
  'www.ostsee-zeitung.de': 'ostsee-zeitung.de restricts automated access',
  'www.lvz.de': 'lvz.de restricts automated access',
  'www.haz.de': 'haz.de restricts automated access',
  'www.dnn.de': 'dnn.de restricts automated access',
  'www.saechsische.de': 'saechsische.de restricts automated access',
  'www.falter.at': 'falter.at redirects to kurier.at (brand merger)',
  'freizeit.at': 'freizeit.at redirects to kurier.at (brand merger)',
  'www.nwzonline.de':
    'nwzonline.de serves an automated-access block page (BypassBlock)',
  'www.stuttgarter-nachrichten.de':
    'example article dead: "Der Inhalt konnte nicht gefunden werden"',
  'www.stuttgarter-zeitung.de':
    'article body no longer in the DOM behind the paywall (verified 2026-12-20)',
}

const siteTests = []

for (const siteDomain in sites) {
  const site = sites[siteDomain]
  if (site.examples) {
    site.examples.forEach((example, i) => {
      siteTests.push({
        testSetup: site.testSetup,
        siteDomain,
        example,
        exampleIndex: i,
        selectors: site.selectors,
      })
    })
  }
}

for (const site of siteTests) {
  const siteDomain = site.siteDomain
  const example = site.example
  const exampleIndex = site.exampleIndex

  const describeFn = SKIP_REASON[siteDomain]
    ? test.describe.skip
    : test.describe
  describeFn(`testing with ${siteDomain}${exampleIndex > 0 ? `[${exampleIndex}]` : ''}`, () => {
    let needsSetup = true
    test.beforeEach(async ({ page }) => {
      if (!needsSetup) {
        return
      }
      console.log('beforeall', siteDomain)
      await page.goto(example.url, { waitUntil: 'load' })

      // Run some site-specific test setup, like GDPR clicks
      if (site.testSetup) {
        console.log('test setup', siteDomain)
        await site.testSetup(page)
      }
      console.log('inject script', siteDomain)
      await page.evaluate(
        fs.readFileSync('./test_build/content_test.js', 'utf8'),
      )
      if (typeof site.waitOnLoad === 'number') {
        console.log('waiting', siteDomain)
        await page.waitForTimeout(site.waitOnLoad)
      }
      needsSetup = false
    })
    test(`Detect extractors for ${siteDomain}`, async ({ page }) => {
      console.log('paywall', siteDomain)

      await page.waitForSelector(site.selectors.paywall, { state: 'attached' })

      const result = await page.evaluate(async () => {
        return window.extractor.hasPaywall()
      })
      expect(result).toBe(true)

      console.log('main area', siteDomain)
      const foundMain = await page.evaluate(async () => {
        return window.extractor.getMainContentArea() !== null
      })
      expect(foundMain).toBe(true)

      console.log('info extraction', siteDomain)
      const articleInfo = await page.evaluate(async () => {
        if (!window.extractor.shouldExtract()) {
          return null
        }
        return window.extractor.extractArticleInfo()
      })
      if (example.selectors) {
        for (const key in example.selectors) {
          expect(articleInfo[key]).toBe(example.selectors[key])
        }
      }
    })
  })
}
