import { useEffect, useId, useRef, useState } from 'react'

import RiskBadge from './RiskBadge'
import { BASE_LAYERS } from './mapLayers'
import { RISK_ORDER } from './tripMeta'
import './styles/map-tools.css'


const SEARCH_DELAY_MS = 450

const ICONS = {
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l5 5" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3l9 5-9 5-9-5z" />
      <path d="M3 13l9 5 9-5" />
    </>
  ),
  locate: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </>
  ),
  nearby: (
    <>
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  fit: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="19" cy="12" r="1.3" />
    </>
  ),
}


function Icon({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[name]}
    </svg>
  )
}


function ToolButton({
  label,
  icon,
  onClick,
  expanded,
  controls,
  busy,
  disabled,
}) {
  return (
    <button
      className={`mm-tool${expanded ? ' is-on' : ''}${busy ? ' is-busy' : ''}`}
      type="button"
      aria-label={label}
      aria-expanded={expanded === undefined ? undefined : expanded}
      aria-controls={controls}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  )
}


function MapSearch({ onChoose }) {
  const inputRef = useRef(null)
  const timerRef = useRef(null)
  const requestRef = useRef(null)
  const sequenceRef = useRef(0)

  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState([])
  const [status, setStatus] = useState('')

  useEffect(() => {
    inputRef.current?.focus()

    return () => {
      clearTimeout(timerRef.current)
      requestRef.current?.abort()
      sequenceRef.current += 1
    }
  }, [])

  async function run(term, sequence) {
    const controller = new AbortController()
    requestRef.current = controller

    try {
      const response = await fetch(
        `/api/places/?q=${encodeURIComponent(term)}`,
        { signal: controller.signal },
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || 'Place search failed.')
      }

      if (!Array.isArray(data.places)) {
        throw new Error('The server returned an invalid search response.')
      }

      if (sequence === sequenceRef.current) {
        setPlaces(data.places)
        setStatus(data.places.length === 0 ? 'No places found.' : '')
      }
    } catch (error) {
      if (error.name !== 'AbortError' && sequence === sequenceRef.current) {
        setPlaces([])
        setStatus(error.message || 'Could not search for places.')
      }
    }
  }

  function handleChange(event) {
    const value = event.target.value
    const term = value.trim()

    clearTimeout(timerRef.current)
    requestRef.current?.abort()
    sequenceRef.current += 1

    setQuery(value)
    setPlaces([])
    setStatus('')

    if (term.length < 2) {
      return
    }

    const sequence = sequenceRef.current
    setStatus('Searching…')

    timerRef.current = setTimeout(
      () => run(term, sequence),
      SEARCH_DELAY_MS,
    )
  }

  return (
    <div className="mm-pop__search">
      <input
        ref={inputRef}
        className="mm-input"
        type="search"
        autoComplete="off"
        maxLength={120}
        value={query}
        onChange={handleChange}
        placeholder="Search a place on the map"
        aria-label="Search a place on the map"
      />

      {status && (
        <p className="mm-pop__status" role="status">
          {status}
        </p>
      )}

      {places.length > 0 && (
        <ul className="mm-pop__results">
          {places.map((place, index) => (
            <li key={`${place.name}-${index}`}>
              <button type="button" onClick={() => onChoose(place)}>
                {place.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}


function MapTools({
  baseLayer,
  onBaseLayer,
  overlayOpacity,
  onOverlayOpacity,
  onZoomIn,
  onZoomOut,
  onFit,
  onLocate,
  locating,
  measuring,
  onMeasureToggle,
  onDropPin,
  fullscreenSupported,
  isFullscreen,
  onFullscreen,
  onChoosePlace,
  nearbyState,
  nearbyRouteName,
  onNearbySearch,
  onNearbyClear,
  onNearbyFocus,
}) {
  const rootRef = useRef(null)
  const [open, setOpen] = useState(null)

  const layersId = useId()
  const moreId = useId()
  const searchId = useId()
  const nearbyId = useId()
  const opacityId = useId()

  useEffect(() => {
    if (!open) {
      return undefined
    }

    function handlePointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(null)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(null)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  function toggle(name) {
    setOpen((current) => (current === name ? null : name))
  }

  const percent = Math.round(overlayOpacity * 100)
  const nearbyPlaces = nearbyState?.places || []
  const nearbyLoading = nearbyState?.status === 'loading'
  const nearbyReady = nearbyState?.status === 'ready'

  return (
    <div className="mm-tools" ref={rootRef} role="group" aria-label="Map tools">
      <div className="mm-tools__col">
        <ToolButton
          label="Search the map"
          icon="search"
          expanded={open === 'search'}
          controls={searchId}
          onClick={() => toggle('search')}
        />

        <ToolButton
          label="Map layers"
          icon="layers"
          expanded={open === 'layers'}
          controls={layersId}
          onClick={() => toggle('layers')}
        />

        <ToolButton
          label={locating ? 'Finding your location…' : 'Show my location'}
          icon="locate"
          busy={locating}
          disabled={locating}
          onClick={() => {
            setOpen(null)
            onLocate()
          }}
        />

        {onNearbySearch && (
          <ToolButton
            label="Nearby places"
            icon="nearby"
            expanded={open === 'nearby'}
            controls={nearbyId}
            busy={nearbyLoading}
            onClick={() => toggle('nearby')}
          />
        )}

        <ToolButton
          label="Fit all routes on screen"
          icon="fit"
          onClick={() => {
            setOpen(null)
            onFit()
          }}
        />

        <ToolButton label="Zoom in" icon="plus" onClick={onZoomIn} />
        <ToolButton label="Zoom out" icon="minus" onClick={onZoomOut} />

        <ToolButton
          label="More tools"
          icon="more"
          expanded={open === 'more'}
          controls={moreId}
          onClick={() => toggle('more')}
        />
      </div>

      {open === 'search' && (
        <div
          className="mm-pop"
          id={searchId}
          role="dialog"
          aria-label="Search the map"
        >
          <p className="mm-pop__title">Search the map</p>

          <MapSearch
            onChoose={(place) => {
              setOpen(null)
              onChoosePlace(place)
            }}
          />

          <p className="mm-pop__note">
            This drops a pin only. It does not change your trip.
          </p>
        </div>
      )}

      {open === 'nearby' && onNearbySearch && (
        <div
          className="mm-pop"
          id={nearbyId}
          role="dialog"
          aria-label="Nearby places"
        >
          <p className="mm-pop__title">Nearby places</p>

          <p className="mm-pop__note">
            Search near {nearbyRouteName || 'the selected route'} for food,
            toilets and parking.
          </p>

          <button
            className="mm-pop__action"
            type="button"
            disabled={nearbyLoading}
            onClick={onNearbySearch}
          >
            <strong>
              {nearbyLoading ? 'Searching…' : 'Search this route'}
            </strong>
            <span>
              Uses the selected route, or the recommended route by default.
            </span>
          </button>

          {(nearbyReady || nearbyLoading) && onNearbyClear && (
            <button
              className="mm-pop__action"
              type="button"
              onClick={onNearbyClear}
            >
              <strong>
                {nearbyLoading ? 'Cancel search' : 'Hide nearby places'}
              </strong>
            </button>
          )}

          <div role="status" aria-live="polite">
            {nearbyLoading && (
              <p className="mm-pop__status">
                Searching nearby places…
              </p>
            )}

            {nearbyState?.status === 'error' && (
              <p className="mm-pop__status">
                {nearbyState.error}
              </p>
            )}

            {nearbyReady && (
              <p className="mm-pop__status">
                {nearbyPlaces.length} places found for {nearbyState.routeName}.
                {nearbyState.truncated && ' Limit reached; results are incomplete.'}
              </p>
            )}
          </div>

          {nearbyReady && nearbyState.simplified && (
            <p className="mm-pop__note">
              The route was simplified for this search, so nearby places
              may be missed.
            </p>
          )}

          {nearbyReady && nearbyPlaces.length > 0 && (
            <>
              <p className="mm-pop__note">
                Map dots: orange food · blue toilets · purple parking
                · green mapped rest stop.
              </p>

              <ul
                className="mm-pop__results"
                style={{ maxHeight: '180px', overflowY: 'auto' }}
                aria-label="Nearby places"
              >
                {nearbyPlaces.map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(null)
                        onNearbyFocus?.(place)
                      }}
                    >
                      {place.name || 'Unnamed place'} · {place.category}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="mm-pop__note">
            Results may be incomplete. Parking is not necessarily truck
            suitable; verify access and opening hours before stopping.
          </p>
        </div>
      )}

      {open === 'layers' && (
        <div
          className="mm-pop"
          id={layersId}
          role="dialog"
          aria-label="Map layers"
        >
          <p className="mm-pop__title">Map style</p>

          <div className="mm-pop__grid" role="group" aria-label="Base map">
            {BASE_LAYERS.map((layer) => (
              <button
                key={layer.id}
                className="mm-layer"
                type="button"
                aria-pressed={baseLayer === layer.id}
                onClick={() => onBaseLayer(layer.id)}
              >
                <span
                  className={`mm-layer__swatch mm-layer__swatch--${layer.id}`}
                  aria-hidden="true"
                />
                <span>{layer.label}</span>
              </button>
            ))}
          </div>

          <label className="mm-pop__label" htmlFor={opacityId}>
            Weather overlay strength: {percent}%
          </label>

          <input
            className="mm-range"
            id={opacityId}
            type="range"
            min="20"
            max="100"
            step="5"
            value={percent}
            style={{ '--mm-fill': `${((percent - 20) / 80) * 100}%` }}
            onChange={(event) => (
              onOverlayOpacity(Number(event.target.value) / 100)
            )}
          />

          <p className="mm-pop__note">
            Terrain and Satellite tiles come from OpenTopoMap and Esri. Their
            credits appear in the corner of the map.
          </p>
        </div>
      )}

      {open === 'more' && (
        <div
          className="mm-pop"
          id={moreId}
          role="dialog"
          aria-label="More map tools"
        >
          <button
            className="mm-pop__action"
            type="button"
            aria-pressed={measuring}
            onClick={() => {
              setOpen(null)
              onMeasureToggle()
            }}
          >
            <strong>
              {measuring ? 'Stop measuring' : 'Measure distance'}
            </strong>
            <span>Tap points on the map for a straight-line distance.</span>
          </button>

          <button
            className="mm-pop__action"
            type="button"
            onClick={() => {
              setOpen(null)
              onDropPin()
            }}
          >
            <strong>Drop a pin at the centre</strong>
            <span>
              Shows coordinates. You can also right-click or long-press the map.
            </span>
          </button>

          {fullscreenSupported && (
            <button
              className="mm-pop__action"
              type="button"
              onClick={() => {
                setOpen(null)
                onFullscreen()
              }}
            >
              <strong>
                {isFullscreen ? 'Exit full screen' : 'Full screen'}
              </strong>
              <span>Use the whole display for the map.</span>
            </button>
          )}

          <details className="mm-pop__legend">
            <summary>Map legend</summary>

            <p className="mm-pop__sub">Checkpoint risk</p>

            <div className="mm-pop__badges">
              {[...RISK_ORDER, 'Unknown'].map((level) => (
                <RiskBadge level={level} compact key={level} />
              ))}
            </div>

            <ul className="mm-pop__list">
              <li>Pins: ▶ route start, ■ destination.</li>
              <li>Blue dot: your location, only after you press My location.</li>
              <li>
                Coloured overlay: approximate forecast risk, not radar. No
                colour means no data.
              </li>
            </ul>
          </details>
        </div>
      )}
    </div>
  )
}

export default MapTools