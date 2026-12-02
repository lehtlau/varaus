import { useLingui } from '@lingui/react/macro'

/** Formats an hour count in the active language, e.g. "7.5 h" / "7,5 h". */
export function useFormatHours() {
  const { i18n } = useLingui()
  return (hours: number) => `${i18n.number(hours, { maximumFractionDigits: 1 })} h`
}
