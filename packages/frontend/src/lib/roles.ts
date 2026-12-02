import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined'
import BusinessOutlined from '@mui/icons-material/BusinessOutlined'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined'
import GroupsOutlined from '@mui/icons-material/GroupsOutlined'
import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import type SvgIcon from '@mui/material/SvgIcon'

type SvgIconComponent = typeof SvgIcon

export type Role = 'ADMIN' | 'CLIENT' | 'USER'

export interface Feature {
  key: string
  label: MessageDescriptor
  description: MessageDescriptor
  to:
    | '/admin/users'
    | '/admin/jobs'
    | '/admin/workers'
    | '/admin/clients'
    | '/client/sites'
    | '/client/jobs'
    | '/jobs'
  icon: SvgIconComponent
}

/**
 * What each role can do in the app. Drives the feature pill and the dashboard.
 * Labels are lazy message descriptors: render them with i18n._() so they follow the active language.
 */
export const FEATURES: Record<Role, Feature[]> = {
  ADMIN: [
    {
      key: 'create-users',
      label: msg`Create users`,
      description: msg`Add workers, clients and other admins.`,
      to: '/admin/users',
      icon: PersonAddAlt1Outlined,
    },
    {
      key: 'work-calendar',
      label: msg`Work calendar`,
      description: msg`See all jobs and find free workers for open ones.`,
      to: '/admin/jobs',
      icon: CalendarMonthOutlined,
    },
    {
      key: 'workers',
      label: msg`Workers`,
      description: msg`See each worker's hours and their job calendar.`,
      to: '/admin/workers',
      icon: GroupsOutlined,
    },
    {
      key: 'clients',
      label: msg`Clients`,
      description: msg`See each client's jobs with us and how many are open.`,
      to: '/admin/clients',
      icon: BusinessOutlined,
    },
  ],
  CLIENT: [
    {
      key: 'sites',
      label: msg`Sites`,
      description: msg`Create and view the sites you own.`,
      to: '/client/sites',
      icon: PlaceOutlined,
    },
    {
      key: 'client-jobs',
      label: msg`Jobs`,
      description: msg`Post jobs for your sites and see who took them.`,
      to: '/client/jobs',
      icon: EventAvailableOutlined,
    },
  ],
  USER: [
    {
      key: 'calendar',
      label: msg`Job calendar`,
      description: msg`Browse open jobs on a calendar and take them.`,
      to: '/jobs',
      icon: CalendarMonthOutlined,
    },
  ],
}

/** Render with i18n._(ROLE_LABEL[role]) */
export const ROLE_LABEL: Record<Role, MessageDescriptor> = {
  ADMIN: msg`Admin`,
  CLIENT: msg`Client`,
  USER: msg`Worker`,
}

export const ROLE_ICON: Record<Role, SvgIconComponent> = {
  ADMIN: AdminPanelSettingsOutlined,
  CLIENT: PlaceOutlined,
  USER: CalendarMonthOutlined,
}

/** The backend returns authorities like "ROLE_ADMIN"; map them to a Role. */
export function roleFromAuthorities(authorities: string[]): Role {
  const roles = authorities.map((a) => a.replace(/^ROLE_/, ''))
  if (roles.includes('ADMIN')) return 'ADMIN'
  if (roles.includes('CLIENT')) return 'CLIENT'
  return 'USER'
}
