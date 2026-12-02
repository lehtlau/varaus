import { i18n, type Messages } from '@lingui/core'

export const LOCALES = {
  en: 'English',
  fi: 'Suomi',
} as const

export type Locale = keyof typeof LOCALES

const STORAGE_KEY = 'varaus-locale'

const isLocale = (value: unknown): value is Locale => typeof value === 'string' && value in LOCALES

/** Saved choice, else the browser language if we support it, else English. */
export function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isLocale(saved)) return saved
  } catch {
    // storage unavailable (private mode etc.)
  }
  const browser = navigator.language.slice(0, 2)
  return isLocale(browser) ? browser : 'en'
}

/**
 * Loads the catalog for `locale` and makes it active. The .po files are compiled on import by
 * @lingui/vite-plugin, and each locale is its own chunk so only the active one is downloaded.
 */
export async function activateLocale(locale: Locale) {
  const { messages } = (await import(`./locales/${locale}/messages.po`)) as { messages: Messages }
  i18n.loadAndActivate({ locale, messages })
  document.documentElement.lang = locale
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    // not fatal: the choice just won't be remembered
  }
}
