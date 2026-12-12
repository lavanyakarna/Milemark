import { useCallback, useEffect, useRef, useState } from 'react'
import L from 'leaflet'


const MAX_SEARCH_POINTS = 600

const EMPTY_STATE = {
  status: 'idle',
  places: [],
  routeName: '',
  truncated: false,
  simplified: false,
  error: '',
}


function prepareRouteCoordinates(route) {
  const coordinates = route?.geometry?.coordinates

  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    throw new Error('This route does not have usable map coordinates.')
  }

  for (let index = 0; index < coordinates.length; index += 1) {
    const point = coordinates[index]

    if (
      !Array.isArray(point)
      || point.length < 2
      || !Number.isFinite(point[0])
      || !Number.isFinite(point[1])
      || point[0] < -180
      || point[0] > 180
      || point[1] < -90
      || point[1] > 90
    ) {
      throw new Error('This route contains invalid map coordinates.')
    }

    if (
      index > 0
      && Math.abs(point[0] - coordinates[index - 1][0]) > 180
    ) {
      throw new Error(
        'Nearby search is not available for routes crossing the date line.',
      )
    }
  }

  if (coordinates.length <= MAX_SEARCH_POINTS) {
    return {
      coordinates: coordinates.map(([longitude, latitude]) => [
        longitude,
        latitude,
      ]),
      simplified: false,
    }
  }

  // Simplify the route in projected metres, preserving its endpoints.
  // This makes a single bounded provider request possible, but the
  // resulting search corridor is approximate.
  const projected = coordinates.map(([longitude, latitude]) => {
    const point = L.CRS.EPSG3857.project(
      L.latLng(latitude, longitude),
    )

    point.originalCoordinate = [longitude, latitude]

    return point
  })

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const point of projected) {
    minX = Math.min(minX, point.x)
    minY = Math.min(minY, point.y)
    maxX = Math.max(maxX, point.x)
    maxY = Math.max(maxY, point.y)
  }

  let low = 0
  let high = Math.hypot(maxX - minX, maxY - minY) || 1

  let best = [
    projected[0],
    projected[projected.length - 1],
  ]

  for (let iteration = 0; iteration < 20; iteration += 1) {
    const tolerance = (low + high) / 2
    const candidate = L.LineUtil.simplify(projected, tolerance)

    if (candidate.length <= MAX_SEARCH_POINTS) {
      best = candidate
      high = tolerance
    } else {
      low = tolerance
    }
  }

  return {
    coordinates: best.map((point) => point.originalCoordinate),
    simplified: true,
  }
}


export default function useNearbyPlaces(route, routeName) {
  const [state, setState] = useState(EMPTY_STATE)
  const requestRef = useRef(null)
  const sequenceRef = useRef(0)

  const routeId = route?.id

  // Changing routes clears old markers. It does not automatically
  // trigger another provider request.
  useEffect(() => {
    requestRef.current?.abort()
    sequenceRef.current += 1
    setState(EMPTY_STATE)

    return () => {
      requestRef.current?.abort()
      sequenceRef.current += 1
    }
  }, [routeId])

  const clearNearby = useCallback(() => {
    requestRef.current?.abort()
    requestRef.current = null
    sequenceRef.current += 1
    setState(EMPTY_STATE)
  }, [])

  const searchNearby = useCallback(async () => {
    requestRef.current?.abort()
    sequenceRef.current += 1

    const sequence = sequenceRef.current
    const controller = new AbortController()

    requestRef.current = controller

    setState({
      ...EMPTY_STATE,
      status: 'loading',
      routeName,
    })

    try {
      const prepared = prepareRouteCoordinates(route)

      const response = await fetch('/api/nearby-places/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          coordinates: prepared.coordinates,
          radius_meters: 3000,
        }),
        signal: controller.signal,
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || 'Could not find nearby places.')
      }

      if (!Array.isArray(data.places)) {
        throw new Error('The places service returned an invalid response.')
      }

      if (sequence !== sequenceRef.current) {
        return
      }

      setState({
        status: 'ready',
        places: data.places,
        routeName,
        truncated: Boolean(data.truncated),
        simplified: prepared.simplified,
        error: '',
      })
    } catch (error) {
      if (
        error.name === 'AbortError'
        || sequence !== sequenceRef.current
      ) {
        return
      }

      setState({
        ...EMPTY_STATE,
        status: 'error',
        routeName,
        error: error.message || 'Could not find nearby places.',
      })
    } finally {
      if (sequence === sequenceRef.current) {
        requestRef.current = null
      }
    }
  }, [route, routeName])

  return {
    nearbyState: state,
    searchNearby,
    clearNearby,
  }
}