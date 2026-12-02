import { i18n } from '@lingui/core'
import type { ApiDate } from '../api/types'

// All formatting uses the active Lingui locale, so dates follow the language setting
const locale = () => i18n.locale || 'en'

export const toDate = (value: ApiDate) => new Date(value)

export const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

export const addMonths = (date: Date, months: number) =>
  new Date(date.getFullYear(), date.getMonth() + months, 1)

/** 6 weeks of days (Monday first) covering the month that contains `month`. */
export function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const offset = (first.getDay() + 6) % 7 // days since Monday
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset)
  return Array.from(
    { length: 42 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  )
}

/** Short weekday names, Monday first, in the active language. */
export function weekdays(): string[] {
  const format = new Intl.DateTimeFormat(locale(), { weekday: 'short' })
  // 2024-01-01 was a Monday
  return Array.from({ length: 7 }, (_, i) => format.format(new Date(2024, 0, 1 + i)))
}

export const formatMonth = (date: Date) =>
  date.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })

export const formatTime = (value: ApiDate) =>
  toDate(value).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

export const formatDateTime = (value: ApiDate) =>
  toDate(value).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' })

export const formatRange = (start: ApiDate, end: ApiDate) => {
  const s = toDate(start)
  const e = toDate(end)
  return isSameDay(s, e)
    ? `${formatDateTime(start)} – ${formatTime(end)}`
    : `${formatDateTime(start)} – ${formatDateTime(end)}`
}

/** `<input type="datetime-local">` value (local time) → ISO-8601 instant for the backend. */
export const localInputToIso = (value: string) => new Date(value).toISOString()
