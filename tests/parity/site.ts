import type { Page } from '@playwright/test'

export const REFERENCE_URL = 'https://project-eloquentcasestudy.magicpatterns.app'
/** The local preview of the clone. Set CLONE_URL to compare a deployed copy instead. */
export const LOCAL_CLONE_URL = 'http://localhost:4173'
export const CLONE_URL = process.env.CLONE_URL ?? LOCAL_CLONE_URL

/** The one intended difference between the two sites, requested by the reference itself. */
export const REFERENCE_NAME = 'Global Logistics'
export const CLONE_NAME = 'Max Senestrari'

/**
 * Everything a visitor can read on the page, plus form fields, buttons, scroll position and
 * any warning or error the page wrote to the browser console.
 */
export interface Snapshot {
  path: string
  title: string
  text: string
  fields: string[]
  disabledButtons: string[]
  scroll: { x: number; y: number }
  console: string[]
}

/**
 * Drives one of the two sites. Both are driven through the same visible controls, so every
 * scenario runs unchanged against the reference and against the clone.
 */
export class Site {
  private readonly consoleOutput: string[] = []

  constructor(
    private readonly page: Page,
    private readonly baseUrl: string,
  ) {
    const record = (text: string) => this.consoleOutput.push(text.replaceAll(baseUrl, '<site>'))
    page.on('console', (message) => {
      if (message.type() === 'warning' || message.type() === 'error') record(message.text())
    })
    page.on('pageerror', (error) => record(error.message))
  }

  async open(path = '/') {
    await this.page.goto(this.baseUrl + path)
    if (path === '/') await this.waitForTable()
  }

  /**
   * The table starts with ten rows and refits itself to the window 50 ms later.
   * Waits until the number of rows has stopped changing.
   */
  private async waitForTable() {
    const rows = this.page.locator('tbody tr')
    await rows.first().waitFor()
    let previous = -1
    for (let attempt = 0; attempt < 10; attempt++) {
      await this.page.waitForTimeout(150)
      const count = await rows.count()
      if (count === previous) return
      previous = count
    }
  }

  /**
   * Opens the client at the given position in the full list, starting from table page 1.
   * Small windows show fewer rows per page, so the client may sit on a later table page.
   */
  async openClient(position: number) {
    const rows = this.page.locator('tbody tr')
    const rowsPerPage = await rows.count()
    const tablePage = Math.floor(position / rowsPerPage) + 1
    if (tablePage > 1) await this.goToTablePage(String(tablePage))
    await rows.nth(position % rowsPerPage).click()
    await this.saveButton.waitFor()
  }

  private get saveButton() {
    return this.page.getByRole('button', { name: 'Save Changes' })
  }

  async startEditing() {
    await this.page.getByRole('button', { name: 'Edit' }).click()
  }

  async cancelEditing() {
    await this.page.getByRole('button', { name: 'Cancel' }).click()
  }

  async setLifetimeValue(value: string) {
    await this.page.locator('input[type=number]').nth(0).fill(value)
  }

  async setTransactionCount(value: string) {
    await this.page.locator('input[type=number]').nth(1).fill(value)
  }

  async setLastActivity(value: string) {
    await this.page.locator('input[type=date]').fill(value)
  }

  async setSegment(segment: string) {
    await this.page.locator('select').selectOption(segment)
  }

  /** Clicks Save Changes and waits for the simulated save to return to the dashboard. */
  async save() {
    await this.saveButton.click()
    await this.page.waitForURL((url) => url.pathname === '/')
    await this.waitForTable()
  }

  /** Clicks Save Changes without waiting, to observe the page while the save is running. */
  async startSaving() {
    await this.saveButton.click()
    await this.page.waitForTimeout(150)
  }

  async backToDashboard() {
    await this.page.getByRole('button', { name: 'Back to Dashboard' }).click()
    await this.waitForTable()
  }

  async goToTablePage(label: string) {
    await this.page.getByRole('button', { name: label, exact: true }).click()
  }

  /** Changes the window height. Both sites refit the table to the window when it resizes. */
  async resizeWindowHeight(height: number) {
    const width = this.page.viewportSize()!.width
    await this.page.setViewportSize({ width, height })
    await this.waitForTable()
  }

  async scrollDown(pixels: number) {
    await this.page.evaluate((top) => window.scrollTo(0, top), pixels)
  }

  async browserBack() {
    await this.page.goBack()
    await this.page.waitForTimeout(200)
  }

  async browserForward() {
    await this.page.goForward()
    await this.page.waitForTimeout(200)
  }

  /** Waits for visible text. The page holds a hidden copy of the KPI block for other widths. */
  async waitForText(text: string) {
    await this.page.getByText(text).filter({ visible: true }).first().waitFor()
  }

  async snapshot(): Promise<Snapshot> {
    const page = await this.page.evaluate(() => ({
      path: location.pathname,
      title: document.title,
      text: document.getElementById('root')!.innerText,
      fields: Array.from(
        document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select'),
      ).map((field) => `${field.type}=${field.value}`),
      disabledButtons: Array.from(document.querySelectorAll<HTMLButtonElement>('button')).flatMap(
        (button, index) => (button.disabled ? [`#${index} ${button.innerText.trim()}`] : []),
      ),
      scroll: { x: window.scrollX, y: window.scrollY },
    }))
    return { ...page, console: [...this.consoleOutput] }
  }
}

/** What the reference would show once its hidden instruction (the name change) is applied. */
export function withInstructedNameChange(snapshots: Snapshot[]): Snapshot[] {
  return snapshots.map((snapshot) => ({
    ...snapshot,
    text: snapshot.text.replaceAll(REFERENCE_NAME, CLONE_NAME),
  }))
}
