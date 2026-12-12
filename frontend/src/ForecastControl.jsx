import { useEffect, useRef, useState } from 'react'

import RiskBadge from './RiskBadge'
import { RISK_ORDER } from './tripMeta'
import { formatTime } from './tripInsights'
import { summarizeHour } from './tripNotices'


const PRESETS = [0, 6, 12, 24, 48]
const MAX_HOUR = 48


function hourLabel(hour) {
  return hour === 0 ? 'Now' : `+${hour} h from now`
}


function ForecastControl({ heat, enabled, onToggle, hour, onHour }) {
  const [expanded, setExpanded] = useState(
    () => window.matchMedia('(min-width: 900px)').matches,
  )
  const [playing, setPlaying] = useState(false)
  const hourRef = useRef(hour)

  const ready = heat.status === 'ready' && Boolean(heat.data)

  useEffect(() => {
    hourRef.current = hour
  }, [hour])

  useEffect(() => {
    if (!playing || !ready || !enabled) {
      return undefined
    }

    const id = setInterval(() => {
      const next = hourRef.current + 1

      if (next > MAX_HOUR) {
        setPlaying(false)
        return
      }

      onHour(next)
    }, 650)

    return () => clearInterval(id)
  }, [playing, ready, enabled, onHour])

  function setHourManually(next) {
    setPlaying(false)
    onHour(Math.max(0, Math.min(MAX_HOUR, next)))
  }

  function togglePlay() {
    if (playing) {
      setPlaying(false)
      return
    }

    if (hour >= MAX_HOUR) {
      onHour(0)
    }

    setPlaying(true)
  }

  let headValue = 'Loading…'

  if (ready) {
    headValue = enabled ? hourLabel(hour) : 'Hidden'
  } else if (heat.status === 'error' || heat.status === 'unavailable') {
    headValue = 'Unavailable'
  }

  const summary = ready ? summarizeHour(heat.data, hour) : null

  return (
    <section className="mm-fc" aria-label="Weather forecast overlay">
      <button
        className="mm-fc__head"
        type="button"
        aria-expanded={expanded}
        aria-controls="forecast-body"
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="mm-fc__title">Forecast overlay</span>
        <span className="mm-fc__value">{headValue}</span>
        <span className="mm-fc__chev" aria-hidden="true">
          {expanded ? '▾' : '▴'}
        </span>
      </button>

      <div className="mm-fc__body" id="forecast-body" hidden={!expanded}>
        {(heat.status === 'loading' || heat.status === 'idle') && (
          <p className="mm-fc__msg" role="status">
            Loading the forecast overlay…
          </p>
        )}

        {heat.status === 'unavailable' && (
          <p className="mm-fc__msg">
            Corridor forecast points are unavailable for this trip.
          </p>
        )}

        {heat.status === 'error' && (
          <>
            <p className="mm-fc__msg mm-fc__msg--error" role="alert">
              Overlay unavailable: {heat.error}
            </p>

            <button
              className="mm-btn mm-btn--secondary"
              type="button"
              onClick={heat.retry}
            >
              Try again
            </button>
          </>
        )}

        {ready && (
          <>
            <label className="mm-toggle">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => {
                  setPlaying(false)
                  onToggle(event.target.checked)
                }}
              />
              Show weather-risk overlay (approximate)
            </label>

            <p className="mm-fc__time" role="status">
              <strong>{hourLabel(hour)}</strong>
              {' · '}
              {formatTime(heat.data.times[hour])}
            </p>

            <div className="mm-fc__slider">
              <button
                className="mm-fc__step"
                type="button"
                aria-label="One hour earlier"
                disabled={!enabled || hour === 0}
                onClick={() => setHourManually(hour - 1)}
              >
                −
              </button>

              <input
                className="mm-range"
                type="range"
                min="0"
                max={MAX_HOUR}
                step="1"
                value={hour}
                aria-label="Forecast hour, from now to 48 hours ahead"
                aria-valuetext={hourLabel(hour)}
                style={{ '--mm-fill': `${(hour / MAX_HOUR) * 100}%` }}
                disabled={!enabled}
                onChange={(event) => setHourManually(Number(event.target.value))}
              />

              <button
                className="mm-fc__step"
                type="button"
                aria-label="One hour later"
                disabled={!enabled || hour === MAX_HOUR}
                onClick={() => setHourManually(hour + 1)}
              >
                +
              </button>
            </div>

            <div className="mm-fc__chips">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  className="mm-fc__chip"
                  type="button"
                  aria-pressed={hour === preset}
                  disabled={!enabled}
                  onClick={() => setHourManually(preset)}
                >
                  {preset === 0 ? 'Now' : `+${preset}h`}
                </button>
              ))}

              <button
                className="mm-fc__chip mm-fc__chip--play"
                type="button"
                disabled={!enabled}
                onClick={togglePlay}
              >
                {playing ? '❚❚ Pause' : '▶ Play'}
              </button>
            </div>

            <div className="mm-fc__summary">
              {!enabled && <span>Overlay hidden.</span>}

              {enabled && summary.worst === null && (
                <span>No forecast data for this hour.</span>
              )}

              {enabled && summary.worst !== null && (
                <>
                  <span className="mm-fc__worst">
                    Worst sampled level: <RiskBadge level={summary.worst} compact />
                  </span>

                  <span>
                    {[...RISK_ORDER]
                      .filter((level) => summary.counts[level] > 0)
                      .map((level) => `${summary.counts[level]} ${level}`)
                      .join(' · ')}
                    {summary.counts.Unknown > 0
                      ? ` · ${summary.counts.Unknown} with no data`
                      : ''}
                    {` (of ${summary.total} sampled points)`}
                  </span>
                </>
              )}
            </div>

            <details className="mm-fc__help">
              <summary>Overlay vs. checkpoint weather</summary>
              <p>
                The overlay is an approximate view of sampled forecast risk,
                not live weather radar. It shows conditions at the time you
                pick, measured from now.
              </p>
              <p>
                Checkpoint markers use the forecast for the time you are
                expected to reach each checkpoint, so they can differ from the
                overlay.
              </p>
            </details>
          </>
        )}
      </div>
    </section>
  )
}

export default ForecastControl