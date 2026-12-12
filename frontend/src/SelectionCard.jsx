import RiskBadge from './RiskBadge'
import { routeStyle } from './tripMeta'
import {
  checkpointLevel,
  describeDrivers,
  formatDuration,
  formatNumber,
  formatTime,
  worstKnownLevel,
} from './tripInsights'


const FACTORS = [
  {
    key: 'wind',
    label: 'Wind',
    value: (weather) => `${formatNumber(weather.wind_mph)} mph`,
  },
  {
    key: 'rain',
    label: 'Rain',
    value: (weather) => `${formatNumber(weather.rain_in_per_hour, 2)} in/hr`,
  },
  {
    key: 'snow',
    label: 'Snow',
    value: (weather) => `${formatNumber(weather.snow_in_per_hour, 2)} in/hr`,
  },
]


function CloseButton({ onClose }) {
  return (
    <button
      className="mm-sel__close"
      type="button"
      onClick={onClose}
      aria-label="Close details"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          d="M6 6l12 12M18 6L6 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </button>
  )
}


function RouteLine({ style }) {
  return (
    <svg width="34" height="10" viewBox="0 0 34 10" aria-hidden="true">
      <line
        x1="3"
        y1="5"
        x2="31"
        y2="5"
        stroke={style.color}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={style.dashArray ?? undefined}
      />
    </svg>
  )
}


function SelectionCard({ trip, analysis, selection, onClose, onStep, onOpenDetails }) {
  const entry = analysis.entries[selection.routeIndex]

  if (!entry) {
    return null
  }

  const { route, name, eligible } = entry
  const style = routeStyle(selection.routeIndex)
  const recommended = route.id === trip.recommended_route_id

  // ----- A route was selected -----
  if (selection.checkpointIndex === null || selection.checkpointIndex === undefined) {
    const destination = route.checkpoints[route.checkpoints.length - 1]
    const worst = worstKnownLevel(route)

    let status = 'Not eligible for a recommendation'

    if (recommended) {
      status = 'Recommended'
    } else if (eligible) {
      status = 'Eligible alternative'
    }

    return (
      <section className="mm-sel" aria-label={`${name} details`} aria-live="polite">
        <div className="mm-sel__head">
          <div>
            <h3 className="mm-sel__title">
              <RouteLine style={style} /> {name}
            </h3>
            <p className="mm-sel__sub">{status}</p>
          </div>

          <CloseButton onClose={onClose} />
        </div>

        <dl className="mm-sel__facts">
          <div>
            <dt>Distance</dt>
            <dd>{formatNumber(route.distance_miles)} mi</dd>
          </div>
          <div>
            <dt>Estimated time</dt>
            <dd>{formatDuration(route.duration_minutes)}</dd>
          </div>
          <div>
            <dt>Arrival</dt>
            <dd>{destination ? formatTime(destination.eta) : 'Unavailable'}</dd>
          </div>
          <div>
            <dt>Highest risk</dt>
            <dd>
              {worst ? <RiskBadge level={worst} compact /> : 'Unavailable'}
            </dd>
          </div>
        </dl>

        <div className="mm-sel__actions">
          <button className="mm-btn mm-btn--secondary" type="button" onClick={onOpenDetails}>
            Route details
          </button>
        </div>
      </section>
    )
  }

  // ----- A checkpoint was selected -----
  const total = route.checkpoints.length
  const checkpoint = route.checkpoints[selection.checkpointIndex]

  if (!checkpoint) {
    return null
  }

  const level = checkpointLevel(checkpoint)
  const weather = checkpoint.weather
  const risk = checkpoint.risk || {}

  let headline = `${level} risk`
  let explanation = describeDrivers(checkpoint)

  if (level === 'Unknown') {
    headline = 'Weather unavailable'
    explanation = 'This checkpoint is shown as Unknown. Missing weather is never treated as safe, and a route with missing weather is not recommended.'
  } else if (level === 'No Travel') {
    explanation = `${explanation}. Under this app's rules this is No Travel, and a route with a No Travel checkpoint is not recommended.`
  }

  return (
    <section
      className="mm-sel"
      aria-label={`${name} checkpoint at mile ${formatNumber(checkpoint.distance_miles)}`}
      aria-live="polite"
    >
      <div className="mm-sel__head">
        <div>
          <h3 className="mm-sel__title">
            <RouteLine style={style} /> {name} · mile {formatNumber(checkpoint.distance_miles)}
          </h3>
          <p className="mm-sel__sub">
            Checkpoint {selection.checkpointIndex + 1} of {total}
          </p>
        </div>

        <CloseButton onClose={onClose} />
      </div>

      <div className="mm-sel__level">
        <RiskBadge level={level} />
        <span>{headline}</span>
      </div>

      <p className="mm-sel__explain">{explanation}</p>

      <p className="mm-sel__eta">
        <strong>Weather at your arrival time:</strong> {formatTime(checkpoint.eta)}
      </p>

      <div className="mm-sel__factors">
        {FACTORS.map((factor) => (
          <div className="mm-sel__factor" key={factor.key}>
            <span className="mm-sel__factor-label">{factor.label}</span>
            <strong>{weather?.available ? factor.value(weather) : 'No data'}</strong>
            <RiskBadge
              level={weather?.available ? risk[factor.key] : 'Unknown'}
              compact
            />
          </div>
        ))}
      </div>

      {weather?.available && (
        <p className="mm-sel__note">
          Forecast hour used: {formatTime(weather.forecast_time)}. This is not
          the overlay slider.
        </p>
      )}

      <div className="mm-sel__actions">
        <button
          className="mm-btn mm-btn--secondary"
          type="button"
          onClick={() => onStep(-1)}
          disabled={selection.checkpointIndex === 0}
        >
          ‹ Previous
        </button>

        <button
          className="mm-btn mm-btn--secondary"
          type="button"
          onClick={() => onStep(1)}
          disabled={selection.checkpointIndex >= total - 1}
        >
          Next ›
        </button>
      </div>
    </section>
  )
}

export default SelectionCard