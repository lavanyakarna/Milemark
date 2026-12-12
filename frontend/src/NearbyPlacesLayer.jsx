import { useEffect } from 'react'
import { CircleMarker, Popup, useMap } from 'react-leaflet'


const PLACES_ATTRIBUTION = (
  'Places: '
  + '<a href="https://www.geoapify.com/" target="_blank" '
  + 'rel="noopener noreferrer">Geoapify</a>'
  + ' · '
  + '<a href="https://www.openstreetmap.org/copyright" target="_blank" '
  + 'rel="noopener noreferrer">OpenStreetMap contributors</a>'
)


const CATEGORY_INFO = {
  food: {
    label: 'Food',
    color: '#f59e0b',
  },
  toilets: {
    label: 'Toilets',
    color: '#38bdf8',
  },
  parking: {
    label: 'Parking',
    color: '#a78bfa',
  },
  rest_stop: {
    label: 'Rest stop',
    color: '#4ade80',
  },
}


function NearbyPlacesLayer({ places, enabled, measuring }) {
  const map = useMap()

  useEffect(() => {
    if (!enabled) {
      return undefined
    }

    map.attributionControl?.addAttribution(PLACES_ATTRIBUTION)

    return () => {
      map.attributionControl?.removeAttribution(PLACES_ATTRIBUTION)
    }
  }, [map, enabled])

  if (!enabled || !Array.isArray(places)) {
    return null
  }

  return (
    <>
      {places.map((place) => {
        const info = CATEGORY_INFO[place.category]

        if (
          !info
          || !Number.isFinite(place.latitude)
          || !Number.isFinite(place.longitude)
          || place.latitude < -90
          || place.latitude > 90
          || place.longitude < -180
          || place.longitude > 180
        ) {
          return null
        }

        return (
          <CircleMarker
            key={place.id}
            center={[place.latitude, place.longitude]}
            radius={7}
            interactive={!measuring}
            bubblingMouseEvents={false}
            pathOptions={{
              color: '#ffffff',
              weight: 2,
              fillColor: info.color,
              fillOpacity: 0.95,
            }}
          >
            <Popup>
              <div>
                <strong>{place.name || `Unnamed ${info.label.toLowerCase()}`}</strong>

                <p>{info.label}</p>

                {place.opening_hours && (
                  <p>Hours: {place.opening_hours}</p>
                )}

                {place.phone && (
                  <p>Phone: {place.phone}</p>
                )}

                {place.access && (
                  <p>Access: {place.access}</p>
                )}

                <p>
                  Verify opening hours, access, and truck suitability
                  before stopping.
                </p>
              </div>
            </Popup>
          </CircleMarker>
        )
      })}
    </>
  )
}

export default NearbyPlacesLayer