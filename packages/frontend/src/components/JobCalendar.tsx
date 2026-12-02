import { Trans, useLingui } from '@lingui/react/macro'
import ChevronLeft from '@mui/icons-material/ChevronLeft'
import ChevronRight from '@mui/icons-material/ChevronRight'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useMemo, useState } from 'react'
import { addMonths, formatMonth, isSameDay, monthGrid, weekdays } from '../lib/date'

export interface CalendarItem {
  id: number
  start: Date
  label: string
  color: 'primary' | 'success' | 'info' | 'warning'
}

/** Month view calendar. Items are placed on the day they start; clicking one calls `onSelect`. */
export function JobCalendar({
  items,
  onSelect,
}: {
  items: CalendarItem[]
  onSelect: (id: number) => void
}) {
  const [month, setMonth] = useState(() => addMonths(new Date(), 0))
  const days = useMemo(() => monthGrid(month), [month])
  const today = new Date()
  const { t } = useLingui()

  const itemsByDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>()
    for (const item of [...items].sort((a, b) => a.start.getTime() - b.start.getTime())) {
      const key = item.start.toDateString()
      map.set(key, [...(map.get(key) ?? []), item])
    }
    return map
  }, [items])

  return (
    <Paper variant="outlined" sx={{ p: { xs: 1, sm: 2 } }}>
      <Stack direction="row" sx={{ alignItems: 'center', mb: 2, gap: 1 }}>
        <IconButton
          onClick={() => setMonth((m) => addMonths(m, -1))}
          aria-label={t`Previous month`}
        >
          <ChevronLeft />
        </IconButton>
        <Typography variant="h6" sx={{ flex: 1, textAlign: 'center', textTransform: 'capitalize' }}>
          {formatMonth(month)}
        </Typography>
        <Button size="small" onClick={() => setMonth(addMonths(new Date(), 0))}>
          <Trans>Today</Trans>
        </Button>
        <IconButton onClick={() => setMonth((m) => addMonths(m, 1))} aria-label={t`Next month`}>
          <ChevronRight />
        </IconButton>
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 0.5 }}>
        {weekdays().map((d) => (
          <Typography
            key={d}
            variant="caption"
            sx={{ textAlign: 'center', fontWeight: 700, color: 'text.secondary' }}
          >
            {d}
          </Typography>
        ))}
        {days.map((day) => {
          const inMonth = day.getMonth() === month.getMonth()
          const isToday = isSameDay(day, today)
          const dayItems = itemsByDay.get(day.toDateString()) ?? []
          return (
            <Box
              key={day.toISOString()}
              sx={{
                minHeight: { xs: 64, sm: 104 },
                p: 0.5,
                borderRadius: 1,
                border: 1,
                borderColor: isToday ? 'primary.main' : 'divider',
                bgcolor: inMonth ? 'background.paper' : 'action.hover',
                opacity: inMonth ? 1 : 0.6,
                overflow: 'hidden',
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontWeight: isToday ? 700 : 400,
                  color: isToday ? 'primary.main' : 'text.secondary',
                }}
              >
                {day.getDate()}
              </Typography>
              <Stack sx={{ gap: 0.25, mt: 0.25 }}>
                {dayItems.map((item) => (
                  <Box
                    key={item.id}
                    component="button"
                    type="button"
                    title={item.label}
                    onClick={() => onSelect(item.id)}
                    sx={{
                      all: 'unset',
                      cursor: 'pointer',
                      px: 0.5,
                      borderRadius: 0.5,
                      fontSize: 12,
                      lineHeight: '18px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      bgcolor: `${item.color}.main`,
                      color: `${item.color}.contrastText`,
                      '&:hover, &:focus-visible': { bgcolor: `${item.color}.dark` },
                    }}
                  >
                    {item.label}
                  </Box>
                ))}
              </Stack>
            </Box>
          )
        })}
      </Box>
    </Paper>
  )
}
