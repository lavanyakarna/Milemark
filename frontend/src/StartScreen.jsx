import { useEffect, useRef, useState } from 'react'

import PlaceSearch from './PlaceSearch'
import './styles/start.css'


const EXAMPLE_ROUTES = [
  {
    id: 'new-york-boston',
    title: 'New York → Boston',
    description: 'Northeast corridor',
    origin: {
      name: 'New York, New York, United States',
      coordinates: [-74.005994, 40.712749],
    },
    destination: {
      name: 'Boston, Massachusetts, United States',
      coordinates: [-71.056804, 42.35888],
    },
  },
  {
    id: 'dallas-houston',
    title: 'Dallas → Houston',
    description: 'Texas corridor',
    origin: {
      name: 'Dallas, Texas, United States',
      coordinates: [-96.797, 32.7767],
    },
    destination: {
      name: 'Houston, Texas, United States',
      coordinates: [-95.3698, 29.7604],
    },
  },
  {
    id: 'chicago-indianapolis',
    title: 'Chicago → Indianapolis',
    description: 'Midwest corridor',
    origin: {
      name: 'Chicago, Illinois, United States',
      coordinates: [-87.6298, 41.8781],
    },
    destination: {
      name: 'Indianapolis, Indiana, United States',
      coordinates: [-86.1581, 39.7684],
    },
  },
]


function RoadIllustration() {
  return (
    <svg
      className="mm-start__illustration"
      viewBox="0 0 360 280"
      aria-hidden="true"
    >
      <circle cx="278" cy="54" r="28" fill="#ffc65c" opacity="0.15" />

      <path
        d="M0 204 C75 170 110 194 177 158 C240 124 298 132 360 104 V280 H0 Z"
        fill="#173548"
      />

      <path
        d="M0 232 C80 208 134 218 195 188 C253 160 305 160 360 145 V280 H0 Z"
        fill="#22475a"
      />

      <path
        d="M92 280 C120 225 170 207 227 190 C280 174 320 154 360 116 V280 Z"
        fill="#0a1a28"
      />

      <path
        d="M146 280 C165 238 197 221 243 205 C289 189 324 167 360 139"
        fill="none"
        stroke="#ffc65c"
        strokeWidth="4"
        strokeDasharray="13 14"
        strokeLinecap="round"
      />

      <path
        d="M196 73 C181 73 179 54 190 48 C197 44 203 45 208 47 C213 31 237 29 246 44 C258 40 269 49 269 60 C281 64 280 73 270 73 Z"
        fill="#b9cbd2"
        opacity="0.7"
      />

      <path
        d="M221 80 L216 91 M240 80 L235 91 M259 80 L254 91"
        stroke="#91c0d2"
        strokeWidth="3"
        strokeLinecap="round"
      />

      <g transform="translate(100 194)">
        <rect x="0" y="0" width="63" height="25" rx="3" fill="#e6eef0" />
        <path d="M63 7 H77 L88 17 V25 H63 Z" fill="#ffc65c" />
        <path d="M68 10 H75 L82 17 H68 Z" fill="#24475a" />
        <circle cx="17" cy="27" r="6" fill="#07131e" />
        <circle cx="70" cy="27" r="6" fill="#07131e" />
        <circle cx="17" cy="27" r="2.5" fill="#afc3cb" />
        <circle cx="70" cy="27" r="2.5" fill="#afc3cb" />
      </g>
    </svg>
  )
}


function StartScreen({ onStart }) {
  const locationRequestRef = useRef(0)

  const [showExamples, setShowExamples] = useState(false)
  const [findingLocation, setFindingLocation] = useState(false)
  const [locationError, setLocationError] = useState('')

  useEffect(() => {
    return () => {
      locationRequestRef.current += 1
    }
  }, [])

  function handleDestination(place) {
    if (place) {
      onStart({
        origin: null,
        destination: place,
      })
    }
  }

  function handleCurrentLocation() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationError(
        'Location requires a supported browser on HTTPS or localhost. You can search manually.',
      )
      return
    }

    const requestId = locationRequestRef.current + 1
    locationRequestRef.current = requestId

    setLocationError('')
    setFindingLocation(true)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (requestId !== locationRequestRef.current) {
          return
        }

        const { latitude, longitude } = position.coords

        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          setFindingLocation(false)
          setLocationError('Could not read your location. Please search manually.')
          return
        }

        setFindingLocation(false)

        onStart({
          origin: {
            name: `Approximate location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
            coordinates: [longitude, latitude],
          },
          destination: null,
        })
      },
      (error) => {
        if (requestId !== locationRequestRef.current) {
          return
        }

        setFindingLocation(false)

        if (error.code === 1) {
          setLocationError(
            'Location permission was denied. You can still search manually.',
          )
        } else if (error.code === 3) {
          setLocationError('Location request timed out. Please try again.')
        } else {
          setLocationError(
            'Could not determine your location. Please search manually.',
          )
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 60000,
      },
    )
  }

  return (
    <section className="mm-start" aria-labelledby="start-heading">
      <div className="mm-start__hero">
        <div className="mm-start__content">
          <p className="mm-start__eyebrow">
            A LITTLE MORE CLARITY FOR THE ROAD AHEAD
          </p>

          <h1 id="start-heading">
            Where will the <span>road take you?</span>
          </h1>

          <p className="mm-start__description">
            Find a destination, compare routes and see the weather you may
            meet along the way.
          </p>

          <div className="mm-start__search">
            <PlaceSearch label="Destination" onSelect={handleDestination} />
          </div>

          <div className="mm-start__actions">
            <button
              className="mm-start__button mm-start__button--accent"
              type="button"
              onClick={() => setShowExamples((current) => !current)}
              aria-expanded={showExamples}
              aria-controls="example-routes"
            >
              {showExamples ? 'Hide example routes' : 'Explore example routes'}
              <span aria-hidden="true"> ↗</span>
            </button>

            <button
              className="mm-start__button"
              type="button"
              onClick={handleCurrentLocation}
              disabled={findingLocation}
            >
              <span aria-hidden="true">⌖</span>
              {' '}
              {findingLocation ? 'Finding location...' : 'Use my current location'}
            </button>

            <button
              className="mm-start__text-button"
              type="button"
              onClick={() => onStart({ origin: null, destination: null })}
            >
              Enter trip details instead
            </button>
          </div>

          <p className="mm-start__privacy">
            Location is optional. Your browser will ask permission; coordinates
            are used for routing when you compare routes.
          </p>

          {locationError && (
            <p className="mm-start__error" role="alert">
              {locationError}
            </p>
          )}
        </div>

        <div className="mm-start__visual">
          <RoadIllustration />
        </div>
      </div>

      {showExamples && (
        <section
          className="mm-start__examples"
          id="example-routes"
          aria-labelledby="example-routes-heading"
        >
          <div className="mm-start__examples-heading">
            <div>
              <p className="mm-start__eyebrow">NEED A STARTING POINT?</p>
              <h2 id="example-routes-heading">Explore an example journey</h2>
            </div>

            <p>
              Select an example, then review the trip details before comparing
              routes.
            </p>
          </div>

          <div className="mm-start__route-grid">
            {EXAMPLE_ROUTES.map((route) => (
              <button
                className="mm-start__route"
                type="button"
                key={route.id}
                onClick={() => {
                  onStart({
                    origin: route.origin,
                    destination: route.destination,
                  })
                }}
              >
                <span className="mm-start__route-kicker">
                  {route.description}
                </span>
                <strong>{route.title}</strong>
                <span className="mm-start__route-link">
                  Plan this journey <span aria-hidden="true">→</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </section>
  )
}

export default StartScreen