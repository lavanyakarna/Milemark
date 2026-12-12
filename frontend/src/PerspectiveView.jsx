import { useEffect, useMemo, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'


maplibregl.setWorkerUrl(maplibreWorkerUrl)


const INITIAL_ZOOM = 15
const INITIAL_PITCH = 55


function getCoordinates(route) {
  const coordinates = route?.geometry?.coordinates

  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return null
  }

  const valid = coordinates.every((point) => (
    Array.isArray(point)
    && point.length >= 2
    && Number.isFinite(point[0])
    && Number.isFinite(point[1])
    && point[0] >= -180
    && point[0] <= 180
    && point[1] >= -90
    && point[1] <= 90
  ))

  return valid ? coordinates : null
}


function calculateBearing(start, end) {
  const radians = Math.PI / 180

  const firstLatitude = start[1] * radians
  const secondLatitude = end[1] * radians
  const longitudeDifference = (end[0] - start[0]) * radians

  const y = Math.sin(longitudeDifference) * Math.cos(secondLatitude)

  const x = (
    Math.cos(firstLatitude) * Math.sin(secondLatitude)
    - Math.sin(firstLatitude)
      * Math.cos(secondLatitude)
      * Math.cos(longitudeDifference)
  )

  if (x === 0 && y === 0) {
    return 0
  }

  return (Math.atan2(y, x) / radians + 360) % 360
}


function findInitialBearing(coordinates) {
  const start = coordinates[0]

  for (let index = 1; index < coordinates.length; index += 1) {
    const point = coordinates[index]

    const difference = (
      Math.abs(point[0] - start[0])
      + Math.abs(point[1] - start[1])
    )

    if (difference > 0.0005) {
      return calculateBearing(start, point)
    }
  }

  return calculateBearing(start, coordinates[coordinates.length - 1])
}


function prefersReducedMotion() {
  return window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches
}


function markerMarkup(hasHeading) {
  if (!hasHeading) {
    return `
      <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
        <circle cx="22" cy="22" r="13" fill="#287de0"
          stroke="#ffffff" stroke-width="4" />
        <circle cx="22" cy="22" r="19" fill="none"
          stroke="#287de0" stroke-opacity="0.35" stroke-width="4" />
      </svg>
    `
  }

  return `
    <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
      <circle cx="22" cy="22" r="20" fill="#10283b"
        stroke="#ffffff" stroke-width="2" />
      <path d="M22 3 L29 13 H15 Z" fill="#ffc65c" />
      <rect x="14" y="13" width="16" height="23" rx="4"
        fill="#f4f8fa" stroke="#10283b" stroke-width="2" />
      <rect x="17" y="16" width="10" height="7" rx="1.5"
        fill="#4d87a2" />
      <path d="M17 29 H27" stroke="#ffc65c" stroke-width="3" />
    </svg>
  `
}


function PerspectiveView({ route, routeName, onClose }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const liveMarkerRef = useRef(null)
  const watchRef = useRef(null)
  const watchGenerationRef = useRef(0)

  const [mapReady, setMapReady] = useState(false)
  const [mapError, setMapError] = useState('')
  const [locationError, setLocationError] = useState('')
  const [locationStatus, setLocationStatus] = useState('idle')
  const [livePosition, setLivePosition] = useState(null)
  const [following, setFollowing] = useState(false)

  const coordinates = useMemo(
    () => getCoordinates(route),
    [route],
  )

  const bearing = useMemo(
    () => (coordinates ? findInitialBearing(coordinates) : 0),
    [coordinates],
  )

  useEffect(() => {
    if (!coordinates || !containerRef.current) {
      return undefined
    }

    setMapReady(false)
    setMapError('')

    let map

    try {
      map = new maplibregl.Map({
        container: containerRef.current,

        style: {
          version: 8,

          sources: {
            'street-tiles': {
              type: 'raster',
              tiles: [
                'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
              ],
              tileSize: 256,
              maxzoom: 19,
              attribution: (
                '&copy; '
                + '<a href="https://www.openstreetmap.org/copyright" '
                + 'target="_blank" rel="noreferrer">'
                + 'OpenStreetMap contributors</a>'
              ),
            },
          },

          layers: [
            {
              id: 'street-map',
              type: 'raster',
              source: 'street-tiles',
            },
          ],
        },

        center: coordinates[0],
        zoom: INITIAL_ZOOM,
        pitch: INITIAL_PITCH,
        bearing,
        maxPitch: 70,
        maxZoom: 19,
      })

      mapRef.current = map

      map.addControl(
        new maplibregl.NavigationControl({
          visualizePitch: true,
        }),
        'top-right',
      )

      map.touchZoomRotate?.enableRotation()

      // Manual dragging pauses camera following, but keeps the GPS
      // marker updating until the user stops location tracking.
      map.on('dragstart', () => {
        setFollowing(false)
      })

      map.on('load', () => {
        map.addSource('selected-route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates,
            },
          },
        })

        map.addLayer({
          id: 'selected-route-casing',
          type: 'line',
          source: 'selected-route',
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#10283b',
            'line-width': 10,
            'line-opacity': 0.85,
          },
        })

        map.addLayer({
          id: 'selected-route-line',
          type: 'line',
          source: 'selected-route',
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#ffc65c',
            'line-width': 6,
            'line-opacity': 1,
          },
        })

        new maplibregl.Marker({ color: '#ffc65c' })
          .setLngLat(coordinates[0])
          .setPopup(
            new maplibregl.Popup({ offset: 25 })
              .setText('Route start — not live location'),
          )
          .addTo(map)

        setMapReady(true)
      })

      map.on('error', () => {
        setMapError(
          'Some map data could not be loaded. Check your connection and try again.',
        )
      })
    } catch {
      setMapError(
        'This browser could not open the perspective map. Return to the risk map to continue.',
      )
    }

    return () => {
      liveMarkerRef.current?.remove()
      liveMarkerRef.current = null
      mapRef.current = null
      map?.remove()
    }
  }, [coordinates, bearing])

  // Stop watching location if this view is closed.
  useEffect(() => {
    return () => {
      watchGenerationRef.current += 1

      if (watchRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchRef.current)
        watchRef.current = null
      }
    }
  }, [])

  // Update the marker and, when enabled, the camera.
  useEffect(() => {
    const map = mapRef.current

    if (!map || !mapReady) {
      return
    }

    if (!livePosition) {
      liveMarkerRef.current?.remove()
      liveMarkerRef.current = null
      return
    }

    const hasHeading = Number.isFinite(livePosition.heading)

    if (!liveMarkerRef.current) {
      const element = document.createElement('div')

      element.style.width = '44px'
      element.style.height = '44px'
      element.setAttribute('role', 'img')

      liveMarkerRef.current = new maplibregl.Marker({
        element,
        anchor: 'center',
        rotationAlignment: 'map',
      })
        .setLngLat([livePosition.longitude, livePosition.latitude])
        .addTo(map)
    }

    const marker = liveMarkerRef.current
    const element = marker.getElement()

    element.innerHTML = markerMarkup(hasHeading)

    element.setAttribute(
      'aria-label',
      hasHeading
        ? 'Estimated live location and direction'
        : 'Estimated live location; direction unavailable',
    )

    marker
      .setLngLat([livePosition.longitude, livePosition.latitude])
      .setRotation(hasHeading ? livePosition.heading : 0)

    if (following) {
      const options = {
        center: [livePosition.longitude, livePosition.latitude],
        zoom: Math.max(map.getZoom(), INITIAL_ZOOM),
        pitch: INITIAL_PITCH,
        duration: prefersReducedMotion() ? 0 : 600,
      }

      // Never guess a heading when the device does not provide one.
      if (hasHeading) {
        options.bearing = livePosition.heading
      }

      map.easeTo(options)
    }
  }, [livePosition, following, mapReady])

  function startLocation() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationError(
        'Live location needs a supported browser on HTTPS or localhost.',
      )
      return
    }

    if (watchRef.current !== null) {
      return
    }

    setLocationError('')
    setLocationStatus('starting')
    setFollowing(true)

    const generation = watchGenerationRef.current + 1
    watchGenerationRef.current = generation

    try {
      watchRef.current = navigator.geolocation.watchPosition(
        (position) => {
          if (watchGenerationRef.current !== generation) {
            return
          }

          const {
            latitude,
            longitude,
            accuracy,
            heading,
            speed,
          } = position.coords

          if (
            !Number.isFinite(latitude)
            || !Number.isFinite(longitude)
          ) {
            setLocationError('Could not read a valid location.')
            return
          }

          const usableHeading = (
            Number.isFinite(heading)
            && heading >= 0
            && heading < 360
            && (speed === null || speed >= 1)
          )
            ? heading
            : null

          setLocationError('')
          setLocationStatus('active')

          setLivePosition({
            latitude,
            longitude,
            accuracy: Number.isFinite(accuracy) ? accuracy : null,
            heading: usableHeading,
          })
        },
        (error) => {
          if (watchGenerationRef.current !== generation) {
            return
          }

          if (error.code === 1) {
            watchGenerationRef.current += 1

            if (watchRef.current !== null) {
              navigator.geolocation.clearWatch(watchRef.current)
              watchRef.current = null
            }

            setFollowing(false)
            setLocationStatus('idle')
            setLocationError(
              'Location permission was denied. Allow it in your browser to use live location.',
            )
          } else if (error.code === 3) {
            setLocationError(
              'Finding your location timed out. The browser may continue trying.',
            )
          } else {
            setLocationError(
              'Your location is temporarily unavailable. The browser may continue trying.',
            )
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 5000,
        },
      )
    } catch {
      watchGenerationRef.current += 1
      watchRef.current = null
      setFollowing(false)
      setLocationStatus('idle')
      setLocationError('Could not start live location on this device.')
    }
  }

  function stopLocation() {
    watchGenerationRef.current += 1

    if (watchRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current)
      watchRef.current = null
    }

    setFollowing(false)
    setLocationStatus('idle')
    setLivePosition(null)
    setLocationError('')
  }

  function returnToStart() {
    if (!mapRef.current || !coordinates) {
      return
    }

    setFollowing(false)

    mapRef.current.easeTo({
      center: coordinates[0],
      zoom: INITIAL_ZOOM,
      pitch: INITIAL_PITCH,
      bearing,
      duration: prefersReducedMotion() ? 0 : 600,
    })
  }

  const buttonStyle = {
    minHeight: '44px',
    padding: '9px 13px',
    color: '#f4f8fa',
    background: '#1b3443',
    border: '1px solid #6c8793',
    borderRadius: '9px',
    font: 'inherit',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
  }

  const locationActive = locationStatus !== 'idle'

  return (
    <section
      aria-label={`${routeName} perspective map`}
      style={{
        position: 'fixed',
        zIndex: 100,
        inset: 0,
        overflow: 'hidden',
        background: '#10283b',
      }}
    >
      <div
        ref={containerRef}
        aria-label="Tilted route map"
        style={{
          position: 'absolute',
          inset: 0,
        }}
      />

      <div
        style={{
          position: 'absolute',
          zIndex: 2,
          top: 'max(12px, env(safe-area-inset-top))',
          left: '12px',
          width: 'min(350px, calc(100% - 80px))',
          maxHeight: 'calc(100vh - 24px)',
          overflowY: 'auto',
          boxSizing: 'border-box',
          padding: '12px',
          color: '#f4f8fa',
          background: 'rgba(11, 23, 38, 0.96)',
          border: '1px solid rgba(202, 224, 232, 0.45)',
          borderRadius: '12px',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
        }}
      >
        <strong style={{ display: 'block', fontSize: '16px' }}>
          {routeName} · perspective view
        </strong>

        <p
          style={{
            margin: '6px 0 10px',
            color: '#c5d5dc',
            fontSize: '12px',
            lineHeight: 1.5,
          }}
        >
          Drag to explore and scroll or pinch to zoom. The yellow pin
          marks the route start.
        </p>

        <p
          style={{
            margin: '0 0 10px',
            color: '#c5d5dc',
            fontSize: '12px',
            lineHeight: 1.5,
          }}
        >
          Weather risk and checkpoints are on the main map. This is not
          turn-by-turn navigation, and routes are not verified for trucks.
        </p>

        <p
          role="status"
          style={{
            margin: '0 0 10px',
            color: '#dce9ed',
            fontSize: '12px',
            lineHeight: 1.5,
          }}
        >
          {locationStatus === 'idle' && 'Live location is off.'}

          {locationStatus === 'starting' && (
            'Waiting for location permission or a GPS position…'
          )}

          {locationStatus === 'active' && livePosition && (
            <>
              {following ? 'Following your location.' : 'Location is updating; map following is paused.'}
              {' '}
              {livePosition.accuracy !== null && (
                `Estimated accuracy: ${Math.round(livePosition.accuracy)} m. `
              )}
              {livePosition.heading === null && (
                'Direction unavailable; showing a dot.'
              )}
            </>
          )}
        </p>

        {(!coordinates || mapError || locationError) && (
          <div
            role="alert"
            style={{
              margin: '0 0 10px',
              color: '#ffb4ae',
              fontSize: '13px',
              lineHeight: 1.5,
            }}
          >
            {!coordinates && <p>There is no usable route geometry.</p>}
            {mapError && <p>{mapError}</p>}
            {locationError && <p>{locationError}</p>}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              ...buttonStyle,
              color: '#0b1726',
              background: '#ffc65c',
              borderColor: '#ffc65c',
            }}
          >
            ← Back to risk map
          </button>

          <button
            type="button"
            onClick={returnToStart}
            disabled={!coordinates || !mapReady}
            style={buttonStyle}
          >
            Route start
          </button>

          {!locationActive ? (
            <button
              type="button"
              onClick={startLocation}
              disabled={!mapReady}
              style={buttonStyle}
            >
              Follow my live location
            </button>
          ) : (
            <>
              {!following && livePosition && (
                <button
                  type="button"
                  onClick={() => setFollowing(true)}
                  style={buttonStyle}
                >
                  Resume following
                </button>
              )}

              <button
                type="button"
                onClick={stopLocation}
                style={buttonStyle}
              >
                Stop live location
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export default PerspectiveView