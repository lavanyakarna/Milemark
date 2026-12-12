import { RISK_ORDER } from './tripMeta'


const LIST = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })
const LEVELS = [...RISK_ORDER, 'Unknown']


// Counts the sampled corridor points at each risk level for one forecast hour.
export function summarizeHour(data, hour) {
  const counts = Object.fromEntries(LEVELS.map((level) => [level, 0]))

  data.points.forEach((point) => {
    const level = point.levels?.[hour]
    counts[Object.hasOwn(counts, level) ? level : 'Unknown'] += 1
  })

  let worst = null

  RISK_ORDER.forEach((level) => {
    if (counts[level] > 0) {
      worst = level
    }
  })

  return { counts, total: data.points.length, worst }
}


export function buildNotices({ trip, analysis, heat }) {
  const notices = []

  if (trip.notice) {
    notices.push({
      id: 'trip-notice',
      tone: 'warn',
      title: 'Route notice',
      text: trip.notice,
    })
  }

  const withUnknown = analysis.entries.filter((entry) => entry.issues.hasUnknown)

  if (withUnknown.length > 0) {
    notices.push({
      id: 'unknown-weather',
      tone: 'warn',
      title: 'Weather is missing on part of a route',
      text: `${LIST.format(withUnknown.map((entry) => entry.name))}: weather is unavailable at some checkpoints. Those checkpoints are shown as Unknown, never as Low or safe, and a route with missing weather is not recommended.`,
    })
  }

  if (heat.status === 'error') {
    notices.push({
      id: 'heat-error',
      tone: 'warn',
      title: 'Weather overlay could not load',
      text: `${heat.error || 'The weather overlay could not be loaded.'} Routes and checkpoint weather are loaded separately and are not affected.`,
      action: { label: 'Try the overlay again', onClick: heat.retry },
    })
  }

  if (heat.status === 'unavailable') {
    notices.push({
      id: 'heat-unavailable',
      tone: 'warn',
      title: 'Weather overlay unavailable',
      text: 'No corridor forecast points were returned for this trip, so the overlay cannot be shown.',
    })
  }

  notices.push({
    id: 'not-truck-safe',
    tone: 'info',
    title: 'Routes are estimates, not verified truck routes',
    text: 'Routes and times come from Mapbox driving directions. They are not verified as truck-safe and do not account for clearances, weight limits, hazmat rules or required driver breaks. Verify these yourself.',
  })

  notices.push({
    id: 'overlay-approximate',
    tone: 'info',
    title: 'The overlay is approximate, not radar',
    text: 'The coloured overlay is an interpolation of sampled forecast risk, not live weather radar. Areas with no colour have no data or are outside the sampled corridor.',
  })

  notices.push({
    id: 'two-kinds-of-weather',
    tone: 'info',
    title: 'Two different kinds of weather',
    text: 'Checkpoint markers and route cards use the forecast for the time you are expected to reach each checkpoint. The forecast slider shows a snapshot measured from now. They can legitimately differ.',
  })

  notices.push({
    id: 'provider-limits',
    tone: 'info',
    title: 'Forecast limits',
    text: 'Forecasts come from the free Open-Meteo service, which limits how many requests can be made. To reduce repeat requests, forecasts may be reused for up to 15 minutes. If weather fails to load, wait a while and try again.',
  })

  notices.push({
    id: 'timezone',
    tone: 'info',
    title: 'Times',
    text: 'All times are shown in your device timezone.',
  })

  return notices
}