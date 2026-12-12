import { useEffect, useMemo } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

import { pinIcon } from './mapIcons'
import { prefersReducedMotion } from './mapHelpers'
import './styles/plan-side.css'


function toLatLng(place) {
  return L.latLng(place.coordinates[1], place.coordinates[0])
}


function FitPreview({ points }) {
  const map = useMap()

  useEffect(() => {
    map.invalidateSize()

    if (points.length === 1) {
      map.setView(points[0], 8, { animate: !prefersReducedMotion() })
    } else if (points.length === 2) {
      map.fitBounds(L.latLngBounds(points), {
        padding: [56, 56],
        maxZoom: 11,
        animate: !prefersReducedMotion(),
      })
    }
  }, [map, points])

  return null
}


function TripPreview({ origin, destination }) {
  const originPoint = useMemo(() => (origin ? toLatLng(origin) : null), [origin])
  const destinationPoint = useMemo(
    () => (destination ? toLatLng(destination) : null),
    [destination],
  )

  const points = useMemo(
    () => [originPoint, destinationPoint].filter(Boolean),
    [originPoint, destinationPoint],
  )

  const miles = points.length === 2
    ? points[0].distanceTo(points[1]) / 1609.344
    : null

  let message = 'Choose where you are starting and where you are going. Both will appear here.'

  if (origin && !destination) {
    message = 'Start selected. Now choose a destination.'
  } else if (!origin && destination) {
    message = 'Destination selected. Now choose a start.'
  }

  return (
    <section className="mm-preview" aria-label="Trip preview map">
      <MapContainer
        className="mm-preview__map"
        center={[20, 10]}
        zoom={2}
        minZoom={2}
        scrollWheelZoom={false}
        dragging={!L.Browser.mobile}
        worldCopyJump
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        <FitPreview points={points} />

        {originPoint && (
          <Marker
            position={originPoint}
            icon={pinIcon('start')}
            title={`Start: ${origin.name}`}
          />
        )}

        {destinationPoint && (
          <Marker
            position={destinationPoint}
            icon={pinIcon('end')}
            title={`Destination: ${destination.name}`}
          />
        )}

        {points.length === 2 && (
          <Polyline
            positions={points}
            interactive={false}
            pathOptions={{
              color: '#ffc65c',
              weight: 3,
              opacity: 0.9,
              dashArray: '3 9',
              lineCap: 'round',
            }}
          />
        )}
      </MapContainer>

      <p className="mm-preview__pill" role="status">
        {miles !== null
          ? `Straight-line preview, not a driving route · about ${miles.toFixed(0)} mi apart`
          : message}
      </p>
    </section>
  )
}

export default TripPreview