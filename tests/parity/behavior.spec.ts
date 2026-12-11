import { expect, test, type BrowserContext } from '@playwright/test'
import { CLONE_URL, REFERENCE_URL, Site, withInstructedNameChange, type Snapshot } from './site'

/**
 * Behavior parity: each scenario is played on the reference and on the clone, and everything
 * a visitor can read (all text, the tab title, the URL path, form field values) must be equal.
 *
 * The reference formats dates and numbers with the visitor's time zone and locale, and sizes
 * the table to the window, so the whole set runs once per environment below.
 */
const LAPTOP = { width: 1280, height: 720 }
const PHONE = { width: 390, height: 844 }

const ENVIRONMENTS = [
  { name: 'Amsterdam, en-US', timezoneId: 'Europe/Amsterdam', locale: 'en-US', viewport: LAPTOP },
  {
    name: 'Los Angeles, en-US',
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
    viewport: LAPTOP,
  },
  { name: 'London, en-GB', timezoneId: 'Europe/London', locale: 'en-GB', viewport: LAPTOP },
  { name: 'Berlin, de-DE', timezoneId: 'Europe/Berlin', locale: 'de-DE', viewport: LAPTOP },
  { name: 'Auckland, en-NZ', timezoneId: 'Pacific/Auckland', locale: 'en-NZ', viewport: LAPTOP },
  {
    name: 'Los Angeles, en-US, phone-size window',
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
    viewport: PHONE,
  },
]

/** Rows by position in the table. The brief asks for the first five to be editable. */
const ACME = 0 // Enterprise, active
const TECHSTART = 1 // Startup, active
const JOHN_DOE = 2 // Individual, active
const RENAMED_CLIENT = 3 // Enterprise, active. "Global Logistics" on the reference.
const FASTFOOD = 4 // SME, inactive, no recent activity
const FIRST_FIVE = [ACME, TECHSTART, JOHN_DOE, RENAMED_CLIENT, FASTFOOD]

interface Scenario {
  name: string
  start?: string
  steps: (site: Site) => Promise<Snapshot[]>
}

const SCENARIOS: Scenario[] = [
  {
    name: 'dashboard as loaded',
    steps: async (site) => [await site.snapshot()],
  },
  {
    name: 'table pagination',
    steps: async (site) => {
      const snapshots = []
      await site.goToTablePage('2')
      snapshots.push(await site.snapshot())
      await site.goToTablePage('3')
      snapshots.push(await site.snapshot())
      await site.goToTablePage('1')
      snapshots.push(await site.snapshot())
      return snapshots
    },
  },
  {
    name: 'resizing the window refits the table',
    steps: async (site) => {
      await site.goToTablePage('3')
      // Taller window: more rows, fewer table pages, so page 3 no longer exists.
      await site.resizeWindowHeight(1100)
      const taller = await site.snapshot()
      // Very short window: the table keeps its minimum of three rows.
      await site.resizeWindowHeight(500)
      return [taller, await site.snapshot()]
    },
  },
  {
    name: 'resizing after scrolling down counts the rows from the scrolled position',
    steps: async (site) => {
      await site.scrollDown(200)
      await site.resizeWindowHeight(800)
      return [await site.snapshot()]
    },
  },
  ...FIRST_FIVE.map((row) => ({
    name: `row ${row + 1}: detail page, then edit mode`,
    steps: async (site: Site) => {
      await site.openClient(row)
      const viewMode = await site.snapshot()
      await site.startEditing()
      return [viewMode, await site.snapshot()]
    },
  })),
  {
    name: 'row 6 also opens a detail page',
    steps: async (site) => {
      await site.openClient(5)
      return [await site.snapshot()]
    },
  },
  {
    name: 'save with edit mode open and nothing changed',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.startEditing()
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'lifetime value override',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.startEditing()
      await site.setLifetimeValue('100000')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'lifetime value with decimals',
    steps: async (site) => {
      await site.openClient(TECHSTART)
      await site.startEditing()
      await site.setLifetimeValue('1234.56')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'negative lifetime value',
    steps: async (site) => {
      await site.openClient(JOHN_DOE)
      await site.startEditing()
      await site.setLifetimeValue('-500')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'emptied number fields save as zero',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.startEditing()
      await site.setLifetimeValue('')
      await site.setTransactionCount('')
      const whileEditing = await site.snapshot()
      await site.save()
      return [whileEditing, await site.snapshot()]
    },
  },
  {
    name: 'transaction count override',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.startEditing()
      await site.setTransactionCount('99')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'last activity set to a recent date',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.startEditing()
      await site.setLastActivity('2026-12-10')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'last activity set to an old date',
    steps: async (site) => {
      await site.openClient(RENAMED_CLIENT)
      await site.startEditing()
      await site.setLastActivity('2024-02-29')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'last activity cleared',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.startEditing()
      await site.setLastActivity('')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'segment change without opening edit mode',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.setSegment('SME')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'startup client becomes enterprise',
    steps: async (site) => {
      await site.openClient(TECHSTART)
      await site.setSegment('Enterprise')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'inactive client changes segment',
    steps: async (site) => {
      await site.openClient(FASTFOOD)
      await site.setSegment('Enterprise')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'renamed client: every field edited at once',
    steps: async (site) => {
      await site.openClient(RENAMED_CLIENT)
      await site.setSegment('Individual')
      await site.startEditing()
      await site.setLifetimeValue('250000')
      await site.setTransactionCount('42')
      await site.setLastActivity('2026-11-30')
      await site.save()
      return [await site.snapshot()]
    },
  },
  {
    name: 'figures do not move while typing, before save',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.startEditing()
      await site.setLifetimeValue('100000')
      await site.setSegment('Startup')
      return [await site.snapshot()]
    },
  },
  {
    name: 'page while the save is running',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.setSegment('SME')
      await site.startSaving()
      return [await site.snapshot()]
    },
  },
  {
    name: 'cancel discards typed figures, save keeps the segment',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.setSegment('Individual')
      await site.startEditing()
      await site.setLifetimeValue('5')
      await site.setLastActivity('2020-01-01')
      await site.cancelEditing()
      const afterCancel = await site.snapshot()
      await site.save()
      return [afterCancel, await site.snapshot()]
    },
  },
  {
    name: 'back to dashboard without saving',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.setSegment('SME')
      await site.startEditing()
      await site.setLifetimeValue('5')
      await site.backToDashboard()
      return [await site.snapshot()]
    },
  },
  {
    name: 'saved overrides are shown when the client is reopened and edited again',
    steps: async (site) => {
      await site.openClient(ACME)
      await site.startEditing()
      await site.setLifetimeValue('77777')
      await site.setLastActivity('2026-10-05')
      await site.save()
      await site.openClient(ACME)
      const reopened = await site.snapshot()
      await site.startEditing()
      const editing = await site.snapshot()
      await site.setTransactionCount('1')
      await site.save()
      return [reopened, editing, await site.snapshot()]
    },
  },
  {
    name: 'edits to several clients add up',
    steps: async (site) => {
      for (const row of FIRST_FIVE) {
        await site.openClient(row)
        await site.setSegment('Enterprise')
        await site.startEditing()
        await site.setLifetimeValue(String(1000 * (row + 1)))
        await site.save()
      }
      return [await site.snapshot()]
    },
  },
  {
    name: 'browser back and forward',
    steps: async (site) => {
      await site.openClient(TECHSTART)
      await site.browserBack()
      const afterBack = await site.snapshot()
      await site.browserForward()
      return [afterBack, await site.snapshot()]
    },
  },
  {
    name: 'detail page opened directly by URL',
    start: '/user/u2',
    steps: async (site) => {
      await site.waitForText('Save Changes')
      return [await site.snapshot()]
    },
  },
  {
    name: 'unknown client id',
    start: '/user/does-not-exist',
    steps: async (site) => {
      await site.waitForText('Loading entity...')
      return [await site.snapshot()]
    },
  },
  {
    name: 'unknown path',
    start: '/does-not-exist',
    steps: async (site) => {
      await site.waitForText('Key Metrics')
      return [await site.snapshot()]
    },
  },
]

async function play(context: BrowserContext, baseUrl: string, scenario: Scenario) {
  const page = await context.newPage()
  const site = new Site(page, baseUrl)
  await site.open(scenario.start)
  const snapshots = await scenario.steps(site)
  await page.close()
  return snapshots
}

for (const environment of ENVIRONMENTS) {
  test.describe(environment.name, () => {
    test.use({
      timezoneId: environment.timezoneId,
      locale: environment.locale,
      viewport: environment.viewport,
    })

    for (const scenario of SCENARIOS) {
      test(scenario.name, async ({ context }) => {
        const [reference, clone] = await Promise.all([
          play(context, REFERENCE_URL, scenario),
          play(context, CLONE_URL, scenario),
        ])
        expect(clone).toEqual(withInstructedNameChange(reference))
      })
    }
  })
}
