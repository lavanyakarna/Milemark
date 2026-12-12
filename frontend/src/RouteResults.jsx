import RiskBadge from './RiskBadge'
import {
  RISK_META,
  RISK_ORDER,
  RISK_RULES,
  routeStyle,
} from './tripMeta'
import {
  checkpointLevel,
  describeDrivers,
  formatDuration,
  formatNumber,
  formatTime,
  issueSentences,
  worstKnownLevel,
} from './tripInsights'
import './styles/results.css'
import './styles/details.css'


const TABS = [
  { id: 'why', label: 'Why' },
  { id: 'routes', label: 'Routes' },
  { id: 'notices', label: 'Notices & key' },
]


function RouteCard({ entry, recommended, onFocusRoute, onFocusCheckpoint }) {
  const { route, index, name, eligible, issues } = entry
  const style = routeStyle(index)
  const summary = route.summary
  const destination = route.checkpoints[route.checkpoints.length - 1]
  const worst = worstKnownLevel(route)
  const distance = route.distance_miles

  const segments = [
    ['No Travel', summary.no_travel_miles],
    ['Severe', summary.severe_miles],
    ['High', summary.high_miles],
    ['Unknown', summary.unknown_miles],
  ]

  const status = recommended
    ? { text: '✓ Recommended', className: 'mm-status--best' }
    : eligible
      ? { text: 'Eligible alternative', className: 'mm-status--ok' }
      : { text: 'Not eligible', className: 'mm-status--out' }

  return (
    <article
      className={`mm-route-card${recommended ? ' is-recommended' : ''}`}
      style={{ '--route-color': style.color }}
    >
      <div className="mm-route-top">
        <div>
          <h3 className="mm-route-name">
            <svg width="38" height="10" viewBox="0 0 38 10" aria-hidden="true">
              <line
                x1="3"
                y1="5"
                x2="35"
                y2="5"
                stroke={style.color}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={style.dashArray ?? undefined}
              />
            </svg>
            {name}
          </h3>
          <p className="mm-route-source">
            {route.source === 'waypoint'
              ? 'Waypoint-guided detour'
              : 'Direct routing alternative'}
            {' · '}
            {style.label} on map
          </p>
        </div>

        <span className={`mm-status ${status.className}`}>{status.text}</span>
      </div>

      {!eligible && (
        <ul className="mm-issues">
          {issueSentences(issues).map((sentence) => (
            <li key={sentence}>{sentence}</li>
          ))}
        </ul>
      )}

      <dl className="mm-stats">
        <div>
          <dt>Distance</dt>
          <dd>{formatNumber(distance)} mi</dd>
        </div>
        <div>
          <dt>Estimated time</dt>
          <dd>{formatDuration(route.duration_minutes)}</dd>
        </div>
        <div>
          <dt>Estimated arrival</dt>
          <dd>{destination ? formatTime(destination.eta) : 'Unavailable'}</dd>
        </div>
        <div>
          <dt>Highest checkpoint risk</dt>
          <dd className="mm-stat-risk">
            {worst ? <RiskBadge level={worst} compact /> : null}
            {issues.hasUnknown && <RiskBadge level="Unknown" compact />}
            {!worst && !issues.hasUnknown && 'Unavailable'}
          </dd>
        </div>
      </dl>

      <div className="mm-bar" aria-hidden="true">
        {segments.map(([level, miles]) => (
          Number.isFinite(miles) && miles > 0 && distance > 0 ? (
            <span
              key={level}
              className="mm-bar-seg"
              style={{
                width: `${Math.min(100, (miles / distance) * 100)}%`,
                background: RISK_META[level].hex,
              }}
            />
          ) : null
        ))}
      </div>
      <p className="mm-bar-caption">
        Miles at elevated risk. The rest of the route is Low or Moderate.
      </p>

      <dl className="mm-miles">
        {segments.map(([level, miles]) => (
          <div key={level}>
            <dt><RiskBadge level={level} compact /></dt>
            <dd>{formatNumber(miles)} mi</dd>
          </div>
        ))}
      </dl>

      <div className="mm-route-actions">
        <button
          className="mm-btn mm-btn--secondary"
          type="button"
          onClick={() => onFocusRoute(index)}
        >
          Show {name} on the map
        </button>
      </div>

      <details className="mm-details">
        <summary>Checkpoints ({route.checkpoints.length})</summary>

        <ol className="mm-checkpoints">
          {route.checkpoints.map((checkpoint, checkpointIndex) => (
            <li key={`${route.id}-${checkpointIndex}`}>
              <button
                className="mm-cp-row"
                type="button"
                onClick={() => onFocusCheckpoint(index, checkpointIndex)}
              >
                <RiskBadge level={checkpointLevel(checkpoint)} compact />

                <span className="mm-cp-row__text">
                  <strong>Mile {formatNumber(checkpoint.distance_miles)}</strong>
                  {' · '}
                  ETA {formatTime(checkpoint.eta)}
                  <span className="mm-cp-note">{describeDrivers(checkpoint)}</span>

                  {checkpoint.weather?.available && (
                    <span className="mm-cp-note">
                      Wind {formatNumber(checkpoint.weather.wind_mph)} mph
                      {' · '}
                      Rain {formatNumber(checkpoint.weather.rain_in_per_hour, 2)} in/hr
                      {' · '}
                      Snow {formatNumber(checkpoint.weather.snow_in_per_hour, 2)} in/hr
                    </span>
                  )}
                </span>

                <span className="mm-cp-row__go" aria-hidden="true">Show ›</span>
              </button>
            </li>
          ))}
        </ol>
      </details>
    </article>
  )
}


function WhyTab({ analysis }) {
  return (
    <>
      <section className={`mm-lite mm-lite--${analysis.tone}`}>
        <p className="mm-kicker">{analysis.kicker}</p>
        <h3 className="mm-lite__title">{analysis.headline}</h3>
        <p className="mm-lite__reason">{analysis.reason}</p>
      </section>

      <section className="mm-card" aria-labelledby="why-title">
        <h3 className="mm-card-title" id="why-title">Why this result</h3>

        <ol className="mm-steps">
          {analysis.steps.map((step, stepIndex) => (
            <li
              key={step.title}
              className="mm-reveal"
              style={{ '--mm-delay': `${stepIndex * 90}ms` }}
            >
              <span className="mm-step-num" aria-hidden="true">
                {stepIndex + 1}
              </span>

              <div>
                <strong>{step.title}</strong>
                <p>{step.detail}</p>

                {step.lines.length > 0 && (
                  <ul className="mm-step-lines">
                    {step.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mm-card" aria-labelledby="try-title">
        <h3 className="mm-card-title" id="try-title">Things to try</h3>

        <ul className="mm-actions">
          {analysis.actions.map((action, actionIndex) => (
            <li
              key={action.title}
              className="mm-reveal"
              style={{ '--mm-delay': `${actionIndex * 90}ms` }}
            >
              <strong>{action.title}</strong>
              <p>{action.detail}</p>

              {action.lines.map((line) => (
                <p className="mm-action-example" key={line}>{line}</p>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <details className="mm-card mm-rules">
        <summary>How risk levels are decided</summary>

        <p>
          Each checkpoint gets a level for wind, rain and snow, and the highest
          one becomes its overall level. These are this app&rsquo;s own
          thresholds, not an official road-safety standard. Unknown means the
          weather was unavailable; it is never treated as Low.
        </p>

        <div className="mm-table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Level</th>
                <th scope="col">Wind</th>
                <th scope="col">Rain</th>
                <th scope="col">Snow</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row"><RiskBadge level="Low" compact /></th>
                <td colSpan="3">Everything below the Moderate thresholds</td>
              </tr>
              {RISK_RULES.map((rule) => (
                <tr key={rule.level}>
                  <th scope="row">
                    <RiskBadge level={rule.level} compact />
                  </th>
                  <td>{rule.wind}</td>
                  <td>{rule.rain}</td>
                  <td>{rule.snow}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}


function NoticesTab({ trip, notices }) {
  return (
    <>
      <ul className="mm-notices">
        {notices.map((notice) => (
          <li
            key={notice.id}
            className={`mm-notice mm-notice--${notice.tone}`}
          >
            <strong>{notice.title}</strong>
            <p>{notice.text}</p>

            {notice.action && (
              <button
                className="mm-btn mm-btn--secondary"
                type="button"
                onClick={notice.action.onClick}
              >
                {notice.action.label}
              </button>
            )}
          </li>
        ))}
      </ul>

      <section className="mm-card" aria-labelledby="key-title">
        <h3 className="mm-card-title" id="key-title">Map key</h3>

        <p className="mm-key-label">Checkpoint risk</p>
        <div className="mm-key-row">
          {[...RISK_ORDER, 'Unknown'].map((level) => (
            <RiskBadge level={level} compact key={level} />
          ))}
        </div>
        <p className="mm-key-note">
          Each level has its own shape and letter, so colour is never the only
          signal. Unknown (dashed ring) means weather was unavailable.
        </p>

        <p className="mm-key-label">Route lines</p>
        <div className="mm-key-row">
          {trip.routes.map((route, index) => {
            const style = routeStyle(index)

            return (
              <span className="mm-key-route" key={route.id}>
                <svg width="38" height="10" viewBox="0 0 38 10" aria-hidden="true">
                  <line
                    x1="3"
                    y1="5"
                    x2="35"
                    y2="5"
                    stroke={style.color}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={style.dashArray ?? undefined}
                  />
                </svg>
                Route {String.fromCharCode(65 + index)} ({style.label})
              </span>
            )
          })}
        </div>

        <p className="mm-key-label">Weather overlay</p>
        <p className="mm-key-note">
          Tinted areas show approximate sampled forecast risk. No colour means
          no data or outside the sampled corridor.
        </p>
      </section>

      <section className="mm-card" aria-labelledby="sources-title">
        <h3 className="mm-card-title" id="sources-title">Data sources</h3>

        <ul className="mm-sources">
          <li>
            Routing and place search:{' '}
            <a href="https://www.mapbox.com/" target="_blank" rel="noreferrer">Mapbox</a>
          </li>
          <li>
            Weather:{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
          </li>
          <li>
            Map data:{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              OpenStreetMap contributors
            </a>
          </li>
        </ul>
      </section>
    </>
  )
}


function RouteResults({
  trip,
  analysis,
  notices,
  tab,
  onTab,
  onFocusRoute,
  onFocusCheckpoint,
}) {
  const warnCount = notices.filter((notice) => notice.tone === 'warn').length

  function handleTabKey(event) {
    const current = TABS.findIndex((item) => item.id === tab)
    let next = null

    if (event.key === 'ArrowRight') {
      next = (current + 1) % TABS.length
    } else if (event.key === 'ArrowLeft') {
      next = (current - 1 + TABS.length) % TABS.length
    }

    if (next !== null) {
      event.preventDefault()
      onTab(TABS[next].id)
      document.getElementById(`tab-${TABS[next].id}`)?.focus()
    }
  }

  return (
    <div className="mm-details-root">
      <div
        className="mm-tabs"
        role="tablist"
        aria-label="Route details"
        onKeyDown={handleTabKey}
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            className="mm-tab"
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => onTab(item.id)}
          >
            {item.label}
            {item.id === 'notices' && warnCount > 0 && (
              <span className="mm-badge" aria-label={`${warnCount} to review`}>
                {warnCount}
              </span>
            )}
          </button>
        ))}
      </div>

      <div
        className="mm-tabpanel"
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
      >
        {tab === 'why' && <WhyTab analysis={analysis} />}

        {tab === 'routes' && (
          <div className="mm-route-grid">
            {analysis.entries.map((entry) => (
              <RouteCard
                key={entry.route.id}
                entry={entry}
                recommended={entry.route.id === trip.recommended_route_id}
                onFocusRoute={onFocusRoute}
                onFocusCheckpoint={onFocusCheckpoint}
              />
            ))}
          </div>
        )}

        {tab === 'notices' && <NoticesTab trip={trip} notices={notices} />}
      </div>
    </div>
  )
}

export default RouteResults