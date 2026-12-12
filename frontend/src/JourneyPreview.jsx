import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { Marker, useMap } from 'react-leaflet'


const DEFAULT_DURATION_SECONDS = 90
const MIN_DURATION_SECONDS = 15
const MAX_DURATION_SECONDS = 3600
const CAMERA_INTERVAL_MS = 500

const SPEED_OPTIONS = [
  { value: 0.1, label: '0.1× · very slow' },
  { value: 0.25, label: '0.25× · slow motion' },
  { value: 0.5, label: '0.5× · slow motion' },
  { value: 0.75, label: '0.75×' },
  { value: 1, label: '1× · normal preview' },
  { value: 1.25, label: '1.25×' },
  { value: 1.5, label: '1.5×' },
  { value: 1.75, label: '1.75×' },
  { value: 2, label: '2×' },
]


function buildPath(route) {
  const coordinates = route?.geometry?.coordinates

  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return null
  }

  const points = []

  for (const coordinate of coordinates) {
    if (
      !Array.isArray(coordinate)
      || coordinate.length < 2
      || !Number.isFinite(coordinate[0])
      || !Number.isFinite(coordinate[1])
    ) {
      return null
    }

    points.push(L.latLng(coordinate[1], coordinate[0]))
  }

  const distances = [0]

  for (let index = 1; index < points.length; index += 1) {
    const segmentDistance = points[index - 1].distanceTo(points[index])
    distances.push(distances[index - 1] + segmentDistance)
  }

  const total = distances[distances.length - 1]

  if (!Number.isFinite(total) || total <= 0) {
    return null
  }

  return { points, distances, total }
}


function bearingBetween(start, end) {
  const radians = Math.PI / 180
  const firstLatitude = start.lat * radians
  const secondLatitude = end.lat * radians
  const longitudeDifference = (end.lng - start.lng) * radians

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


function positionAtProgress(path, progress) {
  const target = Math.max(0, Math.min(1, progress)) * path.total

  let low = 1
  let high = path.distances.length - 1

  while (low < high) {
    const middle = Math.floor((low + high) / 2)

    if (path.distances[middle] < target) {
      low = middle + 1
    } else {
      high = middle
    }
  }

  const endIndex = low
  const startIndex = endIndex - 1

  const start = path.points[startIndex]
  const end = path.points[endIndex]

  const segmentStart = path.distances[startIndex]
  const segmentLength = path.distances[endIndex] - segmentStart

  const fraction = segmentLength > 0
    ? Math.max(0, Math.min(1, (target - segmentStart) / segmentLength))
    : 0

  return {
    lat: start.lat + (end.lat - start.lat) * fraction,
    lng: start.lng + (end.lng - start.lng) * fraction,
    bearing: bearingBetween(start, end),
  }
}


function makePreviewIcon(bearing) {
  const angle = Number.isFinite(bearing) ? Math.round(bearing) : 0

  return L.divIcon({
    className: 'mm-preview-pointer',
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    html: `
      <svg
        viewBox="0 0 42 42"
        width="42"
        height="42"
        aria-hidden="true"
        focusable="false"
      >
        <circle
          cx="21"
          cy="21"
          r="19"
          fill="#10283b"
          stroke="#ffffff"
          stroke-width="2"
        />
        <g transform="rotate(${angle} 21 21)">
          <path
            d="M21 5 L31 32 L21 27 L11 32 Z"
            fill="#ffc65c"
            stroke="#07131d"
            stroke-width="2"
            stroke-linejoin="round"
          />
        </g>
      </svg>
    `,
  })
}


function formatPreviewTime(seconds) {
  const rounded = Math.round(seconds)

  if (rounded < 60) {
    return `${rounded} sec`
  }

  const minutes = Math.floor(rounded / 60)
  const remainingSeconds = rounded % 60

  if (remainingSeconds === 0) {
    return `${minutes} min`
  }

  return `${minutes} min ${remainingSeconds} sec`
}


function JourneyPreview({ route, routeName }) {
  const map = useMap()

  const panelRef = useRef(null)
  const progressRef = useRef(0)
  const speedRef = useRef(1)
  const durationRef = useRef(DEFAULT_DURATION_SECONDS)
  const lastCameraUpdate = useRef(0)

  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [visible, setVisible] = useState(false)
  const [follow, setFollow] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [durationInput, setDurationInput] = useState(
    String(DEFAULT_DURATION_SECONDS),
  )

  const parsedDuration = Number(durationInput)

  const durationSeconds = (
    durationInput !== ''
    && Number.isFinite(parsedDuration)
    && parsedDuration >= MIN_DURATION_SECONDS
    && parsedDuration <= MAX_DURATION_SECONDS
  )
    ? parsedDuration
    : DEFAULT_DURATION_SECONDS

  const path = useMemo(() => buildPath(route), [route])

  const position = useMemo(
    () => (path ? positionAtProgress(path, progress) : null),
    [path, progress],
  )

  const icon = useMemo(
    () => (position ? makePreviewIcon(position.bearing) : null),
    [position],
  )

  useEffect(() => {
    speedRef.current = speed
    durationRef.current = durationSeconds
  }, [speed, durationSeconds])

  useEffect(() => {
    const panel = panelRef.current

    if (!panel) {
      return undefined
    }

    L.DomEvent.disableClickPropagation(panel)
    L.DomEvent.disableScrollPropagation(panel)

    return undefined
  }, [path])

  // Stop and reset the preview when the selected route changes.
  useEffect(() => {
    progressRef.current = 0
    setProgress(0)
    setPlaying(false)
    setVisible(false)
    setFollow(false)
  }, [route?.id])

  useEffect(() => {
    if (!playing || !path) {
      return undefined
    }

    let frameId
    let previousTime = null

    function animate(time) {
      if (previousTime === null) {
        previousTime = time
      }

      const elapsed = time - previousTime
      previousTime = time

      const durationMs = durationRef.current * 1000

      const next = Math.min(
        1,
        progressRef.current + (elapsed * speedRef.current) / durationMs,
      )

      progressRef.current = next
      setProgress(next)

      if (next >= 1) {
        setPlaying(false)
        return
      }

      frameId = window.requestAnimationFrame(animate)
    }

    frameId = window.requestAnimationFrame(animate)

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [playing, path])

  useEffect(() => {
    if (!follow || !playing || !position) {
      return
    }

    const now = performance.now()

    if (now - lastCameraUpdate.current < CAMERA_INTERVAL_MS) {
      return
    }

    lastCameraUpdate.current = now

    map.panTo([position.lat, position.lng], {
      animate: false,
    })
  }, [follow, playing, position, map])

  function togglePlayback() {
    if (playing) {
      setPlaying(false)
      return
    }

    if (progressRef.current >= 1) {
      progressRef.current = 0
      setProgress(0)
    }

    setVisible(true)
    setPlaying(true)
  }

  function stopPreview() {
    setPlaying(false)
    setVisible(false)
    setFollow(false)

    progressRef.current = 0
    setProgress(0)
  }

  function handleFollowChange(event) {
    const enabled = event.target.checked
    setFollow(enabled)

    if (enabled && position) {
      map.setView(
        [position.lat, position.lng],
        Math.max(map.getZoom(), 11),
        { animate: false },
      )
    }
  }

  function normalizeDuration() {
    const value = Number(durationInput)

    if (!Number.isFinite(value) || durationInput === '') {
      setDurationInput(String(DEFAULT_DURATION_SECONDS))
      return
    }

    const normalized = Math.max(
      MIN_DURATION_SECONDS,
      Math.min(MAX_DURATION_SECONDS, Math.round(value)),
    )

    setDurationInput(String(normalized))
  }

  if (!path) {
    return null
  }

  const fullPreviewTime = durationSeconds / speed

  const fieldStyle = {
    width: '100%',
    minHeight: '40px',
    boxSizing: 'border-box',
    marginTop: '4px',
    padding: '7px 9px',
    color: '#f4f8fa',
    background: '#10283b',
    border: '1px solid #607b89',
    borderRadius: '8px',
    font: 'inherit',
    fontSize: '13px',
  }

  return (
    <>
      <div
        ref={panelRef}
        className="mm-journey-preview"
        role="group"
        aria-label="Simulated route preview"
        style={{
          position: 'absolute',
          zIndex: 1000,
          top: '170px',
          left: '12px',
          width: 'min(260px, calc(100% - 24px))',
          maxHeight: 'calc(100vh - 190px)',
          overflowY: 'auto',
          boxSizing: 'border-box',
          padding: '12px',
          color: '#f4f8fa',
          background: 'rgba(11, 23, 38, 0.96)',
          border: '1px solid rgba(202, 224, 232, 0.45)',
          borderRadius: '12px',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
          fontFamily: 'inherit',
        }}
      >
        <strong style={{ display: 'block', fontSize: '15px' }}>
          Journey preview · {routeName}
        </strong>

        <p
          style={{
            margin: '5px 0 10px',
            color: '#c5d5dc',
            fontSize: '12px',
            lineHeight: 1.4,
          }}
        >
          Simulation only—not your live location or real travel time.
        </p>

        <label
          htmlFor="mm-preview-duration"
          style={{ display: 'block', fontSize: '13px', fontWeight: 700 }}
        >
          Preview length at 1×, in seconds
        </label>

        <input
          id="mm-preview-duration"
          type="number"
          min={MIN_DURATION_SECONDS}
          max={MAX_DURATION_SECONDS}
          step="1"
          inputMode="numeric"
          value={durationInput}
          onChange={(event) => setDurationInput(event.target.value)}
          onBlur={normalizeDuration}
          style={fieldStyle}
        />

        <label
          htmlFor="mm-preview-speed"
          style={{
            display: 'block',
            marginTop: '10px',
            fontSize: '13px',
            fontWeight: 700,
          }}
        >
          Playback speed
        </label>

        <select
          id="mm-preview-speed"
          value={speed}
          onChange={(event) => setSpeed(Number(event.target.value))}
          style={fieldStyle}
        >
          {SPEED_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <p
          style={{
            margin: '7px 0 10px',
            color: '#c5d5dc',
            fontSize: '12px',
            lineHeight: 1.4,
          }}
        >
          At this speed, the full preview takes about{' '}
          {formatPreviewTime(fullPreviewTime)}.
        </p>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={togglePlayback}
            style={{
              flex: 1,
              minHeight: '44px',
              padding: '8px 10px',
              color: '#0b1726',
              background: '#ffc65c',
              border: 0,
              borderRadius: '8px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {playing
              ? 'Pause'
              : progress >= 1
                ? 'Replay'
                : visible
                  ? 'Resume'
                  : 'Play preview'}
          </button>

          <button
            type="button"
            onClick={stopPreview}
            disabled={!visible}
            style={{
              minHeight: '44px',
              padding: '8px 12px',
              color: '#f4f8fa',
              background: '#1b3443',
              border: '1px solid #607b89',
              borderRadius: '8px',
              fontWeight: 700,
              cursor: visible ? 'pointer' : 'not-allowed',
              opacity: visible ? 1 : 0.5,
            }}
          >
            Stop
          </button>
        </div>

        {visible && (
          <>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                minHeight: '40px',
                marginTop: '6px',
                fontSize: '13px',
              }}
            >
              <input
                type="checkbox"
                checked={follow}
                onChange={handleFollowChange}
              />
              Follow preview on map
            </label>

            <progress
              value={progress}
              max="1"
              aria-label="Journey preview progress"
              style={{
                width: '100%',
                accentColor: '#ffc65c',
              }}
            />

            <p
              style={{
                margin: '4px 0 0',
                color: '#c5d5dc',
                fontSize: '12px',
              }}
            >
              {Math.round(progress * 100)}% of the preview
            </p>
          </>
        )}
      </div>

      {visible && position && icon && (
        <Marker
          position={[position.lat, position.lng]}
          icon={icon}
          interactive={false}
          zIndexOffset={2000}
        />
      )}
    </>
  )
}

export default JourneyPreview