import { useEffect, useState } from 'react'
import L from 'leaflet'


const KIND_LABELS = {
  start: 'Route start',
  end: 'Route destination',
  search: 'Searched place',
  drop: 'Dropped pin',
}


function CloseButton({ onClose }) {
  return (
    <button
      className="mm-sel__close"
      type="button"
      onClick={onClose}
      aria-label="Close"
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


export function PinCard({ pin, onClose }) {
  const [copyState, setCopyState] = useState('idle')

  const coordinates = `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`
  const openStreetMap = `https://www.openstreetmap.org/?mlat=${pin.lat}&mlon=${pin.lng}#map=14/${pin.lat}/${pin.lng}`

  useEffect(() => {
    if (copyState === 'idle') {
      return undefined
    }

    const id = setTimeout(() => setCopyState('idle'), 2500)

    return () => clearTimeout(id)
  }, [copyState])

  async function copy() {
    try {
      await navigator.clipboard.writeText(coordinates)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <section className="mm-sel" aria-label="Map pin" aria-live="polite">
      <div className="mm-sel__head">
        <div>
          <h3 className="mm-sel__title">{pin.name || 'Dropped pin'}</h3>
          <p className="mm-sel__sub">{KIND_LABELS[pin.kind] || 'Pin'}</p>
        </div>

        <CloseButton onClose={onClose} />
      </div>

      <p className="mm-sel__explain">
        <strong>Coordinates:</strong> {coordinates}
      </p>

      <div className="mm-sel__actions">
        <button className="mm-btn mm-btn--secondary" type="button" onClick={copy}>
          {copyState === 'copied' && 'Copied ✓'}
          {copyState === 'failed' && 'Copy failed'}
          {copyState === 'idle' && 'Copy coordinates'}
        </button>

        <a
          className="mm-btn mm-btn--secondary mm-btn--link"
          href={openStreetMap}
          target="_blank"
          rel="noreferrer"
        >
          Open in OpenStreetMap
        </a>
      </div>
    </section>
  )
}


function totalMeters(points) {
  let total = 0

  for (let index = 1; index < points.length; index += 1) {
    total += L.latLng(points[index - 1].lat, points[index - 1].lng)
      .distanceTo(L.latLng(points[index].lat, points[index].lng))
  }

  return total
}


export function MeasureCard({ points, onUndo, onClear, onDone }) {
  const meters = totalMeters(points)
  const miles = meters / 1609.344
  const kilometres = meters / 1000

  return (
    <section className="mm-sel" aria-label="Measure distance" aria-live="polite">
      <div className="mm-sel__head">
        <div>
          <h3 className="mm-sel__title">Measure distance</h3>
          <p className="mm-sel__sub">
            {points.length === 0
              ? 'Tap or click the map to place the first point.'
              : `${points.length} point${points.length === 1 ? '' : 's'} placed`}
          </p>
        </div>

        <CloseButton onClose={onDone} />
      </div>

      <p className="mm-sel__level">
        {points.length < 2
          ? 'Place two or more points'
          : `${miles.toFixed(1)} mi (${kilometres.toFixed(1)} km)`}
      </p>

      <p className="mm-sel__note">
        Straight-line distance between your points, not a driving distance.
      </p>

      <div className="mm-sel__actions">
        <button
          className="mm-btn mm-btn--secondary"
          type="button"
          onClick={onUndo}
          disabled={points.length === 0}
        >
          Undo
        </button>

        <button
          className="mm-btn mm-btn--secondary"
          type="button"
          onClick={onClear}
          disabled={points.length === 0}
        >
          Clear
        </button>

        <button className="mm-btn mm-btn--secondary" type="button" onClick={onDone}>
          Done
        </button>
      </div>
    </section>
  )
}