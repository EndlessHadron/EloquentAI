import { writeFileSync } from 'node:fs'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { PNG } from 'pngjs'
import { CLONE_NAME, CLONE_URL, REFERENCE_NAME, REFERENCE_URL, Site } from './site'

/**
 * Visual parity: the reference and the clone are brought into the same state in the same
 * browser, both are captured as full-page screenshots (the 800 ms saving state at window size),
 * and the two images are compared pixel by pixel.
 *
 * The reference still shows "Global Logistics", so its hidden instruction (rename that client)
 * is applied to the reference page just before the capture. The clone is never modified.
 */

/**
 * Under parallel load the reference does not always render a state identically. A box that
 * sits on a half pixel can get slightly different anti-aliasing on its rounded corners from
 * one capture to the next. Capturing one reference view 30 times in parallel gave three
 * variants, up to 50 pixels apart, never by more than 2 of 255 per color channel. A
 * difference of that size or smaller is treated as equal. Anything larger counts.
 */
const RENDERING_NOISE = 2

const VIEWPORTS = [
  { name: 'desktop 1920x1080', width: 1920, height: 1080 },
  { name: 'laptop 1440x900', width: 1440, height: 900 },
  { name: 'small laptop 1280x720', width: 1280, height: 720 },
  { name: 'tablet 820x1180', width: 820, height: 1180 },
  { name: 'phone 390x844', width: 390, height: 844 },
]

interface View {
  name: string
  start?: string
  /** A state that lasts under a second. It is captured at once, without scrolling the page. */
  shortLived?: boolean
  prepare: (site: Site, page: Page) => Promise<void>
}

const VIEWS: View[] = [
  {
    name: 'dashboard',
    prepare: async () => {},
  },
  {
    name: 'dashboard, first row hovered',
    prepare: async (_site, page) => {
      await page.locator('tbody tr').first().hover()
    },
  },
  {
    name: 'dashboard after edits to the first five rows',
    prepare: async (site) => {
      for (const row of [0, 1, 2, 3, 4]) {
        await site.openClient(row)
        await site.setSegment(row % 2 === 0 ? 'SME' : 'Enterprise')
        await site.startEditing()
        await site.setLifetimeValue(String(12345 * (row + 1)))
        await site.setTransactionCount(String(row))
        await site.setLastActivity('2026-12-01')
        await site.save()
      }
    },
  },
  {
    name: 'detail page',
    prepare: async (site) => {
      await site.openClient(3)
    },
  },
  {
    name: 'detail page of the inactive client',
    prepare: async (site) => {
      await site.openClient(4)
    },
  },
  {
    name: 'detail page in edit mode',
    prepare: async (site) => {
      await site.openClient(0)
      await site.startEditing()
    },
  },
  {
    name: 'detail page in edit mode with typed values',
    prepare: async (site, page) => {
      await site.openClient(1)
      await site.setSegment('Enterprise')
      await site.startEditing()
      await site.setLifetimeValue('987654')
      await site.setTransactionCount('21')
      await site.setLastActivity('2026-07-04')
      await page.locator('input[type=number]').first().focus()
    },
  },
  {
    name: 'detail page while saving',
    shortLived: true,
    prepare: async (site) => {
      await site.openClient(2)
      await site.startSaving()
    },
  },
  {
    name: 'unknown client id',
    start: '/user/does-not-exist',
    prepare: async (site) => {
      await site.waitForText('Loading entity...')
    },
  },
]

async function applyInstructedNameChange(page: Page) {
  await page.evaluate(
    ([from, to]) => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeValue?.includes(from)) node.nodeValue = node.nodeValue.replace(from, to)
      }
    },
    [REFERENCE_NAME, CLONE_NAME],
  )
}

/** Lets running CSS transitions finish, so no capture catches a color half way through. */
async function waitForTransitions(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  )
}

/**
 * Chromium resizes the window while it takes a full-page screenshot, at one point to a height
 * of 1 px. Both sites refit the table to the window on every resize, and once the page has
 * been scrolled a refit gives a different number of rows. The screenshot would then change the
 * page it is taking a picture of. No view here resizes the window, so resize events are blocked
 * for the whole capture. The listener is added before the page's own scripts, so it runs first.
 */
async function blockResizeEvents(page: Page) {
  await page.addInitScript(() =>
    window.addEventListener('resize', (event) => event.stopImmediatePropagation()),
  )
}

async function capture(page: Page, baseUrl: string, view: View) {
  await blockResizeEvents(page)
  const site = new Site(page, baseUrl)
  await site.open(view.start)
  await view.prepare(site, page)
  if (baseUrl === REFERENCE_URL) await applyInstructedNameChange(page)
  await page.waitForFunction(() => Array.from(document.images).every((image) => image.complete))
  if (!view.shortLived) await waitForTransitions(page)
  return page.screenshot({ fullPage: !view.shortLived, animations: 'disabled', caret: 'hide' })
}

/** Counts differing pixels. On a mismatch, both captures and a difference map are saved. */
function countDifferentPixels(reference: Buffer, clone: Buffer, testInfo: TestInfo) {
  const a = PNG.sync.read(reference)
  const b = PNG.sync.read(clone)
  expect({ width: b.width, height: b.height }, 'page size').toEqual({
    width: a.width,
    height: a.height,
  })

  const differenceMap = new PNG({ width: a.width, height: a.height })
  let count = 0
  for (let offset = 0; offset < a.data.length; offset += 4) {
    const largestChannelDifference = Math.max(
      Math.abs(a.data[offset] - b.data[offset]),
      Math.abs(a.data[offset + 1] - b.data[offset + 1]),
      Math.abs(a.data[offset + 2] - b.data[offset + 2]),
      Math.abs(a.data[offset + 3] - b.data[offset + 3]),
    )
    const differs = largestChannelDifference > RENDERING_NOISE
    if (differs) count++
    // Red marks a differing pixel on a white background.
    differenceMap.data.set(differs ? [255, 0, 0, 255] : [255, 255, 255, 255], offset)
  }

  if (count > 0) {
    writeFileSync(testInfo.outputPath('reference.png'), reference)
    writeFileSync(testInfo.outputPath('clone.png'), clone)
    writeFileSync(testInfo.outputPath('difference.png'), PNG.sync.write(differenceMap))
  }
  return count
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const view of VIEWS) {
      test(view.name, async ({ context }, testInfo) => {
        const [reference, clone] = await Promise.all([
          capture(await context.newPage(), REFERENCE_URL, view),
          capture(await context.newPage(), CLONE_URL, view),
        ])
        expect(countDifferentPixels(reference, clone, testInfo)).toBe(0)
      })
    }
  })
}
