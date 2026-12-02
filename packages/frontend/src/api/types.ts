import type { Role } from '../lib/roles'

/** Timestamps arrive either as ISO strings or epoch millis depending on Jackson config. */
export type ApiDate = string | number

export interface Site {
  id: number
  name: string
  clientId: number
  address: string
  jobStartTime: ApiDate | null
  jobEndTime: ApiDate | null
  status: string
}

export interface Job {
  id: number
  type: string
  workerId: number | null
  siteId: number
  jobStartTime: ApiDate
  jobEndTime: ApiDate
  status: 'available' | 'taken' | string
}

export interface LoginResponse {
  token: string
  user: { userId: number; username: string; name: string; email: string; roles: string[] }
}

export interface NewUser {
  username: string
  name: string
  email: string
  password: string
  role: Role
}

export interface NewSite {
  name: string
  address: string
  jobStartTime?: string
  jobEndTime?: string
}

export interface NewJob {
  type: string
  jobStartTime: string
  jobEndTime: string
}

/** A worker as admins see them. */
export interface Worker {
  id: number
  username: string
  name: string
  email: string
}

/** A worker with hours worked in the previous calendar week (Mon–Sun) and month. */
export interface WorkerSummary extends Worker {
  hoursLastWeek: number
  hoursLastMonth: number
}

/** The site details a worker can see for a job. */
export interface SiteInfo {
  id: number
  name: string
  address: string
}

/** A client as admins see them, with their site and job counts. */
export interface ClientSummary {
  id: number
  username: string
  name: string
  email: string
  sites: number
  /** Every job ever posted for the client's sites. */
  totalJobs: number
  /** Jobs that don't have a worker yet. */
  openJobs: number
}
