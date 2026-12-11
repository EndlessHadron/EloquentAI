// Formatting mirrors the reference, including what depends on the visitor's time zone and locale.

/** "$45,248" in a US-English browser. */
export function formatMoney(value: number) {
  return `$${value.toLocaleString()}`
}

/** Table "Start Date" column. Always US month names, for example "Jan 15, 2023". */
export function formatStartDate(isoDate: string) {
  return new Date(isoDate).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

/** Short date in the browser locale, for example "1/15/2023". */
export function formatShortDate(isoDate: string) {
  return new Date(isoDate).toLocaleDateString()
}

/** ISO timestamp to the "YYYY-MM-DD" value of a date input (the UTC calendar day). */
export function toDateInputValue(isoDate: string) {
  return isoDate ? new Date(isoDate).toISOString().split('T')[0] : ''
}

/** "YYYY-MM-DD" from a date input to an ISO timestamp (midnight UTC of that day). */
export function fromDateInputValue(value: string) {
  return new Date(value).toISOString()
}
