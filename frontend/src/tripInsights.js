import { RISK_ORDER } from './tripMeta'

const LIST = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })
const FACTORS = ['wind', 'rain', 'snow']


export function formatTime(value) {
  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString()
}


export function formatDuration(minutes) {
  if (!Number.isFinite(minutes)) {
    return 'Unavailable'
  }

  const rounded = Math.round(minutes)
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60

  if (hours === 0) {
    return `${rest} min`
  }

  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`
}


export function formatNumber(value, digits = 1) {
  return Number.isFinite(value) ? value.toFixed(digits) : '–'
}


function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}


export function routeLabel(index) {
  return `Route ${String.fromCharCode(65 + index)}`
}


export function checkpointLevel(checkpoint) {
  return checkpoint.risk?.overall || 'Unknown'
}


// Same rule the backend uses: no No Travel, complete weather.
export function isEligible(route) {
  const summary = route.summary

  return (
    !summary.has_no_travel
    && summary.no_travel_miles === 0
    && !summary.has_unknown_weather
    && summary.unknown_miles === 0
    && summary.average_risk !== null
    && summary.average_risk !== undefined
  )
}


export function routeIssues(route) {
  const summary = route.summary

  const noTravelPoints = route.checkpoints.filter(
    (checkpoint) => checkpointLevel(checkpoint) === 'No Travel',
  )

  const unknownPoints = route.checkpoints.filter(
    (checkpoint) => checkpointLevel(checkpoint) === 'Unknown',
  )

  return {
    noTravelPoints,
    unknownPoints,
    hasNoTravel: (
      noTravelPoints.length > 0
      || Boolean(summary.has_no_travel)
      || summary.no_travel_miles > 0
    ),
    hasUnknown: (
      unknownPoints.length > 0
      || Boolean(summary.has_unknown_weather)
      || summary.unknown_miles > 0
    ),
  }
}


export function issueSentences(issues) {
  const sentences = []

  if (issues.hasNoTravel) {
    const first = issues.noTravelPoints[0]

    sentences.push(
      first
        ? `No Travel conditions at ${plural(issues.noTravelPoints.length, 'checkpoint')}, first at mile ${formatNumber(first.distance_miles)}.`
        : 'No Travel conditions were found.',
    )
  }

  if (issues.hasUnknown) {
    sentences.push(
      issues.unknownPoints.length > 0
        ? `Weather is unavailable at ${plural(issues.unknownPoints.length, 'checkpoint')}.`
        : 'Some weather data is unavailable.',
    )
  }

  return sentences
}


// Highest KNOWN risk on the route (Unknown is reported separately).
export function worstKnownLevel(route) {
  let worst = -1

  route.checkpoints.forEach((checkpoint) => {
    worst = Math.max(worst, RISK_ORDER.indexOf(checkpointLevel(checkpoint)))
  })

  return worst >= 0 ? RISK_ORDER[worst] : null
}


function levelDrivers(checkpoint, level) {
  return FACTORS.filter((factor) => checkpoint.risk?.[factor] === level)
}


export function describeDrivers(checkpoint) {
  const level = checkpointLevel(checkpoint)

  if (level === 'Unknown') {
    return 'Weather unavailable'
  }

  if (level === 'Low') {
    return 'Wind, rain and snow all low'
  }

  const drivers = levelDrivers(checkpoint, level)

  return drivers.length ? `Driven by ${LIST.format(drivers)}` : ''
}


function measureFor(checkpoint, factor) {
  const weather = checkpoint.weather

  if (!weather?.available) {
    return factor
  }

  if (factor === 'wind') {
    return `wind ${formatNumber(weather.wind_mph)} mph`
  }

  if (factor === 'rain') {
    return `rain ${formatNumber(weather.rain_in_per_hour, 2)} in/hr`
  }

  return `snow ${formatNumber(weather.snow_in_per_hour, 2)} in/hr`
}


function compareRoutes(first, second) {
  const a = first.route.summary
  const b = second.route.summary

  return (
    a.severe_miles - b.severe_miles
    || a.high_miles - b.high_miles
    || a.average_risk - b.average_risk
    || first.route.duration_minutes - second.route.duration_minutes
  )
}


function fewer(difference) {
  return difference >= 0.05 ? `${difference.toFixed(1)} fewer` : 'slightly fewer'
}


function decisiveReason(winner, rival) {
  const a = winner.route.summary
  const b = rival.route.summary

  const severe = b.severe_miles - a.severe_miles
  if (severe > 0) {
    return `${winner.name} has ${fewer(severe)} severe-risk miles than ${rival.name}.`
  }

  const high = b.high_miles - a.high_miles
  if (high > 0) {
    return `${winner.name} has ${fewer(high)} high-risk miles than ${rival.name}.`
  }

  if (a.average_risk < b.average_risk) {
    return `${winner.name} has a lower average risk score than ${rival.name}, after severe and high-risk miles tie.`
  }

  const minutes = rival.route.duration_minutes - winner.route.duration_minutes
  if (minutes > 0) {
    return minutes >= 1
      ? `${winner.name} is about ${formatDuration(minutes)} faster than ${rival.name}, after the weather-risk measures tie.`
      : `${winner.name} is slightly faster than ${rival.name}, after the weather-risk measures tie.`
  }

  return `${winner.name} and ${rival.name} tie on every measure, so the first one is recommended.`
}


export function analyzeTrip(trip) {
  const routes = trip.routes

  const entries = routes.map((route, index) => ({
    route,
    index,
    name: routeLabel(index),
    eligible: isEligible(route),
    issues: routeIssues(route),
  }))

  const recommended = entries.find(
    (entry) => entry.route.id === trip.recommended_route_id,
  ) || null

  const eligible = entries.filter((entry) => entry.eligible)
  const excluded = entries.filter((entry) => !entry.eligible)

  const rival = recommended
    ? eligible
      .filter((entry) => entry.route.id !== recommended.route.id)
      .sort(compareRoutes)[0]
    : null

  // ----- Verdict -----
  let tone
  let kicker
  let headline
  let reason

  if (routes.length === 0) {
    tone = 'none'
    kicker = 'No routes'
    headline = 'No routes were returned'
    reason = 'The routing service did not return a route for these places. Check the origin and destination and try again.'
  } else if (recommended) {
    tone = 'good'
    kicker = 'Recommendation'
    headline = `${recommended.name} is recommended`
    reason = rival
      ? decisiveReason(recommended, rival)
      : `${recommended.name} is the only route with complete weather data and no No Travel checkpoints.`
  } else {
    const noTravelCount = entries.filter((e) => e.issues.hasNoTravel).length
    const unknownCount = entries.filter((e) => e.issues.hasUnknown).length

    tone = 'caution'
    kicker = 'No confident recommendation'
    headline = 'No route can be confidently recommended'

    const parts = []
    if (noTravelCount > 0) {
      parts.push(`${noTravelCount} of ${plural(routes.length, 'route')} ${noTravelCount === 1 ? 'has' : 'have'} No Travel conditions`)
    }
    if (unknownCount > 0) {
      parts.push(`${unknownCount} ${unknownCount === 1 ? 'has' : 'have'} missing weather data`)
    }

    reason = parts.length
      ? `A route is only recommended when it has no No Travel checkpoints and complete weather data. Here, ${LIST.format(parts)}.`
      : 'The server did not select a route for this trip.'
  }

  // ----- Why (decision steps) -----
  const steps = []

  steps.push({
    title: `${plural(routes.length, 'route')} returned`,
    detail: routes.length < 3
      ? 'The routing service returned fewer than three distinct routes. milemark shows only real results and never adds or duplicates routes.'
      : 'Each route is checked at weather checkpoints along the way, using the forecast for your estimated arrival time at each one.',
    lines: [],
  })

  if (routes.length > 0) {
    steps.push({
      title: 'Screened for weather safety',
      detail: excluded.length === 0
        ? 'Every route passed: none has No Travel conditions or missing weather data.'
        : 'A route is only eligible for a recommendation if it has no No Travel checkpoints and complete weather data.',
      lines: excluded.map(
        (entry) => `${entry.name} is not eligible. ${issueSentences(entry.issues).join(' ')}`,
      ),
    })

    if (recommended && rival) {
      steps.push({
        title: 'Ranked the eligible routes',
        detail: 'Order of comparison: fewest severe-risk miles, then fewest high-risk miles, then lowest average risk, then shortest estimated time.',
        lines: [decisiveReason(recommended, rival)],
      })
    } else if (recommended) {
      steps.push({
        title: 'Only one eligible route',
        detail: `${recommended.name} is the only route that passed screening, so it is the recommendation.`,
        lines: [],
      })
    } else {
      steps.push({
        title: 'No recommendation made',
        detail: 'No route passed screening, so milemark does not pick one. No Travel and Unknown conditions are never treated as safe.',
        lines: [],
      })
    }
  }

  // ----- Things to try -----
  const actions = []
  const withNoTravel = entries.filter((entry) => entry.issues.hasNoTravel)
  const withUnknown = entries.filter((entry) => entry.issues.hasUnknown)

  if (routes.length === 0) {
    actions.push({
      title: 'Check your places',
      detail: 'Search again and pick the exact origin and destination from the list, then compare routes.',
      lines: [],
    })
  }

  if (withNoTravel.length > 0) {
    const first = withNoTravel[0]
    const point = first.issues.noTravelPoints[0]
    const lines = []

    if (point) {
      const drivers = levelDrivers(point, 'No Travel')
      const measures = drivers.map((factor) => measureFor(point, factor))

      lines.push(
        `Example: ${first.name} reaches No Travel at mile ${formatNumber(point.distance_miles)} (around ${formatTime(point.eta)})${measures.length ? `, ${LIST.format(measures)}` : ''}.`,
      )
    }

    actions.push({
      title: 'Try a different departure time',
      detail: 'Checkpoint weather is forecast for the time you would arrive there, so an earlier or later start can change the result. Change the departure time and compare again. The forecast slider on the map shows how risk shifts over the next 48 hours (approximate).',
      lines,
    })

    const windDriven = withNoTravel.some((entry) => (
      entry.issues.noTravelPoints.some((p) => p.risk?.wind === 'No Travel')
    ))

    if (windDriven && Number(trip.requested_load_lb) > 30000) {
      actions.push({
        title: 'Check your load weight',
        detail: 'In this app\u2019s rules, wind limits are stricter for heavy loads (No Travel starts at 45 mph above 30,000 lb, instead of 55 mph). Make sure the weight you entered is correct.',
        lines: [],
      })
    }
  }

  if (withUnknown.length > 0) {
    actions.push({
      title: 'Weather is missing on part of a route',
      detail: `${LIST.format(withUnknown.map((entry) => entry.name))}: milemark treats missing weather as Unknown, never as safe. Try again in a few minutes, or check an official forecast for that stretch.`,
      lines: [],
    })
  }

  if (recommended) {
    const summary = recommended.route.summary

    if (summary.severe_miles > 0 || summary.high_miles > 0) {
      actions.push({
        title: 'Recommended does not mean risk-free',
        detail: `${recommended.name} still has ${formatNumber(summary.severe_miles)} severe-risk and ${formatNumber(summary.high_miles)} high-risk miles. Open its checkpoint list to see where and when.`,
        lines: [],
      })
    }
  }

  actions.push({
    title: 'Before you drive',
    detail: 'Routes and times are estimates. This routing does not guarantee truck-safe roads, clearances, weight limits or required driver breaks. Verify these yourself.',
    lines: [],
  })

  return {
    entries,
    recommended,
    eligible,
    excluded,
    tone,
    kicker,
    headline,
    reason,
    steps,
    actions,
  }
}