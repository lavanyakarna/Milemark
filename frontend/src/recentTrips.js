// Recent trips are saved only in this browser (localStorage).

const KEY = 'milemark-recent-trips'
const MAX_TRIPS = 4


function validPlace(place) {
  return (
    Boolean(place)
    && typeof place.name === 'string'
    && Array.isArray(place.coordinates)
    && place.coordinates.length === 2
    && place.coordinates.every((value) => Number.isFinite(value))
  )
}


function isLocationName(place) {
  return place.name.startsWith('Approximate location')
}


export function loadRecentTrips() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')

    return Array.isArray(list)
      ? list
        .filter((item) => validPlace(item?.origin) && validPlace(item?.destination))
        .slice(0, MAX_TRIPS)
      : []
  } catch {
    return []
  }
}


export function saveRecentTrip(origin, destination) {
  // Trips that use "my current location" are never stored.
  if (
    !validPlace(origin)
    || !validPlace(destination)
    || isLocationName(origin)
    || isLocationName(destination)
  ) {
    return loadRecentTrips()
  }

  const entry = {
    origin: { name: origin.name, coordinates: origin.coordinates },
    destination: {
      name: destination.name,
      coordinates: destination.coordinates,
    },
  }

  const next = [
    entry,
    ...loadRecentTrips().filter((item) => !(
      item.origin.name === entry.origin.name
      && item.destination.name === entry.destination.name
    )),
  ].slice(0, MAX_TRIPS)

  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Recent trips are optional if storage is unavailable.
  }

  return next
}


export function clearRecentTrips() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }

  return []
}