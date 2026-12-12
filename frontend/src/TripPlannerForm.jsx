import { useEffect, useRef, useState } from 'react'

import PlaceSearch from './PlaceSearch'


const LOAD_PRESETS = [20000, 30000, 40000, 50000]
const SPACING_OPTIONS = ['10', '25', '50']

const DEPARTURE_PRESETS = [
  { label: 'Now', make: () => new Date() },
  { label: 'In 1 hour', make: () => new Date(Date.now() + 60 * 60 * 1000) },
  { label: 'In 3 hours', make: () => new Date(Date.now() + 3 * 60 * 60 * 1000) },
  {
    label: 'Tomorrow 6:00',
    make: () => {
      const date = new Date()
      date.setDate(date.getDate() + 1)
      date.setHours(6, 0, 0, 0)
      return date
    },
  },
]


function toInputValue(date) {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000)

  return shifted.toISOString().slice(0, 16)
}


function TripPlannerForm({
  onTripChange,
  onLoadingChange,
  onSelectionChange,
  initialOrigin = null,
  initialDestination = null,
  initialValues = null,
}) {
  const requestRef = useRef(null)

  const [origin, setOrigin] = useState(initialOrigin)
  const [destination, setDestination] = useState(initialDestination)
  const [originIsPreset, setOriginIsPreset] = useState(Boolean(initialOrigin))
  const [destinationIsPreset, setDestinationIsPreset] = useState(
    Boolean(initialDestination),
  )

  const [departure, setDeparture] = useState(
    () => initialValues?.departure || toInputValue(new Date()),
  )
  const [load, setLoad] = useState(initialValues?.load ?? '30000')
  const [spacing, setSpacing] = useState(initialValues?.spacing ?? '25')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const localTimezone = (
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'device timezone'
  )

  useEffect(() => {
    return () => requestRef.current?.abort()
  }, [])

  // Keeps the preview map beside the form in sync.
  useEffect(() => {
    onSelectionChange?.({ origin, destination })
  }, [origin, destination, onSelectionChange])

  function updateLoading(value) {
    setLoading(value)
    onLoadingChange?.(value)
  }

  function clearPreviousTrip() {
    requestRef.current?.abort()
    requestRef.current = null

    updateLoading(false)
    setError('')
    onTripChange(null)
  }

  function handleOriginChange(place) {
    clearPreviousTrip()
    setOrigin(place)
  }

  function handleDestinationChange(place) {
    clearPreviousTrip()
    setDestination(place)
  }

  function changePresetOrigin() {
    clearPreviousTrip()
    setOrigin(null)
    setOriginIsPreset(false)
  }

  function changePresetDestination() {
    clearPreviousTrip()
    setDestination(null)
    setDestinationIsPreset(false)
  }

  function swapPlaces() {
    if (!origin || !destination) {
      return
    }

    clearPreviousTrip()

    setOrigin(destination)
    setDestination(origin)
    setOriginIsPreset(true)
    setDestinationIsPreset(true)
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!origin || !destination) {
      setError('Please search for and select both locations.')
      return
    }

    const departureDate = new Date(departure)
    const loadValue = Number(load)

    if (!departure || Number.isNaN(departureDate.getTime())) {
      setError('Please enter a valid departure date and time.')
      return
    }

    if (load.trim() === '' || !Number.isFinite(loadValue) || loadValue < 0) {
      setError('Please enter a valid, non-negative load weight.')
      return
    }

    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller

    updateLoading(true)
    setError('')
    onTripChange(null)

    try {
      const response = await fetch('/api/trips/plan/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          origin: origin.coordinates,
          destination: destination.coordinates,
          departure: departureDate.toISOString(),
          load_lb: loadValue,
          interval_miles: Number(spacing),
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || 'Could not plan this trip.')
      }

      if (!Array.isArray(data.routes)) {
        throw new Error('The server returned an invalid trip response.')
      }

      onTripChange(
        {
          ...data,
          requested_load_lb: loadValue,
        },
        // Saved so "Edit trip" can bring the form back as it was.
        { origin, destination, departure, load, spacing },
      )
    } catch (requestError) {
      if (requestError.name !== 'AbortError') {
        setError(requestError.message || 'Could not plan this trip.')
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        updateLoading(false)
      }
    }
  }

  const loadNumber = Number(load)

  return (
    <form className="mm-form" onSubmit={handleSubmit} aria-busy={loading}>
      {originIsPreset ? (
        <div className="mm-field">
          <span className="mm-label">Origin</span>

          <p className="mm-picked">
            <span aria-hidden="true">✓</span> Selected: {origin.name}
          </p>

          <button
            className="mm-btn mm-btn--secondary"
            type="button"
            onClick={changePresetOrigin}
            style={{ marginTop: '8px' }}
          >
            Change origin
          </button>
        </div>
      ) : (
        <PlaceSearch
          label="Origin"
          onSelect={handleOriginChange}
          allowCurrentLocation
        />
      )}

      {origin && destination && (
        <button className="mm-swap" type="button" onClick={swapPlaces}>
          <span aria-hidden="true">⇅</span> Swap origin and destination
        </button>
      )}

      {destinationIsPreset ? (
        <div className="mm-field">
          <span className="mm-label">Destination</span>

          <p className="mm-picked">
            <span aria-hidden="true">✓</span> Selected: {destination.name}
          </p>

          <button
            className="mm-btn mm-btn--secondary"
            type="button"
            onClick={changePresetDestination}
            style={{ marginTop: '8px' }}
          >
            Change destination
          </button>
        </div>
      ) : (
        <PlaceSearch
          label="Destination"
          onSelect={handleDestinationChange}
        />
      )}

      <div className="mm-field">
        <label className="mm-label" htmlFor="departure">
          Departure date &amp; time
        </label>

        <input
          className="mm-input"
          id="departure"
          type="datetime-local"
          value={departure}
          onChange={(event) => {
            clearPreviousTrip()
            setDeparture(event.target.value)
          }}
          required
        />

        <div className="mm-chips" role="group" aria-label="Quick departure times">
          {DEPARTURE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              className="mm-chip"
              type="button"
              onClick={() => {
                clearPreviousTrip()
                setDeparture(toInputValue(preset.make()))
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <p className="mm-hint">
          Interpreted in your device timezone: {localTimezone}
        </p>
      </div>

      <div className="mm-field">
        <label className="mm-label" htmlFor="load">
          Load weight (lb)
        </label>

        <input
          className="mm-input"
          id="load"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={load}
          onChange={(event) => {
            clearPreviousTrip()
            setLoad(event.target.value)
          }}
          required
        />

        <div className="mm-chips" role="group" aria-label="Quick load weights">
          {LOAD_PRESETS.map((preset) => (
            <button
              key={preset}
              className="mm-chip"
              type="button"
              aria-pressed={loadNumber === preset}
              onClick={() => {
                clearPreviousTrip()
                setLoad(String(preset))
              }}
            >
              {preset.toLocaleString()} lb
            </button>
          ))}
        </div>

        <p className="mm-hint">
          Wind limits in this app are stricter above 30,000 lb and again above
          40,000 lb.
        </p>
      </div>

      <fieldset className="mm-seg">
        <legend className="mm-label">Weather checks</legend>

        <div className="mm-seg__row">
          {SPACING_OPTIONS.map((value) => (
            <label
              key={value}
              className={`mm-seg__opt${spacing === value ? ' is-on' : ''}`}
            >
              <input
                type="radio"
                name="spacing"
                value={value}
                checked={spacing === value}
                onChange={() => {
                  clearPreviousTrip()
                  setSpacing(value)
                }}
              />
              <span>Every {value} mi</span>
            </label>
          ))}
        </div>

        <p className="mm-hint">
          Closer checks give more detail and use more forecast data.
        </p>
      </fieldset>

      <button
        className={`mm-btn mm-btn--primary${loading ? ' mm-btn--busy' : ''}`}
        type="submit"
        disabled={loading}
      >
        {loading ? 'Planning your routes…' : 'Compare routes'}
        {!loading && <span aria-hidden="true">→</span>}
      </button>

      {error && (
        <p className="mm-form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export default TripPlannerForm