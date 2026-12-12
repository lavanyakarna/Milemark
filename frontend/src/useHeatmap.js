import { useCallback, useEffect, useMemo, useState } from 'react'


// Loads the corridor heatmap for a trip. Same request and validation as before.
function useHeatmap(trip) {
  const [state, setState] = useState({
    trip: null,
    status: 'idle',
    data: null,
    error: '',
  })

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (
      !trip
      || !Array.isArray(trip.corridor_points)
      || trip.corridor_points.length === 0
    ) {
      return undefined
    }

    const controller = new AbortController()
    let active = true

    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/heatmap/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            coordinates: trip.corridor_points,
            load_lb: trip.requested_load_lb,
          }),
        })

        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(data.error || 'Could not load the heatmap.')
        }

        const validPoints = (
          Array.isArray(data.points)
          && data.points.every((point) => (
            Number.isFinite(point.latitude)
            && Number.isFinite(point.longitude)
            && Array.isArray(point.levels)
            && point.levels.length === 49
          ))
        )

        if (
          !Array.isArray(data.times)
          || data.times.length !== 49
          || !validPoints
        ) {
          throw new Error('The server returned invalid heatmap data.')
        }

        if (active) {
          setState({ trip, status: 'ready', data, error: '' })
        }
      } catch (error) {
        if (active && error.name !== 'AbortError') {
          setState({
            trip,
            status: 'error',
            data: null,
            error: error.message || 'Could not load the heatmap.',
          })
        }
      }
    }, 150)

    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [trip, attempt])

  const retry = useCallback(() => {
    setState({ trip: null, status: 'idle', data: null, error: '' })
    setAttempt((value) => value + 1)
  }, [])

  const hasCorridor = (
    Array.isArray(trip?.corridor_points)
    && trip.corridor_points.length > 0
  )

  let status = 'idle'

  if (trip && !hasCorridor) {
    status = 'unavailable'
  } else if (trip && state.trip !== trip) {
    status = 'loading'
  } else if (trip) {
    status = state.status
  }

  return useMemo(() => ({
    status,
    data: status === 'ready' ? state.data : null,
    error: status === 'error' ? state.error : '',
    retry,
  }), [status, state.data, state.error, retry])
}

export default useHeatmap