import type { ApiDate } from '../api/types'
import { toDate } from './date'

export interface JobFilterValue {
  types: string[]
  sites: number[]
  /** Also show jobs that have already ended. Off by default. */
  showPast: boolean
}

export const NO_FILTERS: JobFilterValue = { types: [], sites: [], showPast: false }

export function countFilters(value: JobFilterValue) {
  return value.types.length + value.sites.length + (value.showPast ? 1 : 0)
}

/** True if the job passes the filters. An empty group means "any". */
export function matchesFilters(
  job: { type: string; siteId: number; jobEndTime: ApiDate },
  value: JobFilterValue,
) {
  return (
    (value.showPast || toDate(job.jobEndTime).getTime() >= Date.now()) &&
    (value.types.length === 0 || value.types.includes(job.type)) &&
    (value.sites.length === 0 || value.sites.includes(job.siteId))
  )
}
