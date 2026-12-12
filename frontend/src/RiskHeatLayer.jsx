import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { useMap } from 'react-leaflet'


const GRID_SIZE = 12

const RISK_SCORES = {
  Low: 0,
  Moderate: 1,
  High: 2,
  Severe: 3,
  'No Travel': 4,
}

const COLORS = [
  [34, 197, 94],   // Low
  [234, 179, 8],   // Moderate
  [249, 115, 22],  // High
  [220, 38, 38],   // Severe
  [126, 34, 206],  // No Travel
]


function colorForScore(score) {
  const bounded = Math.max(0, Math.min(4, score))
  const lower = Math.floor(bounded)
  const upper = Math.min(4, lower + 1)
  const fraction = bounded - lower

  return COLORS[lower].map((value, index) => {
    return Math.round(
      value + (COLORS[upper][index] - value) * fraction,
    )
  })
}


function RiskHeatLayer({ data, hour }) {
  const map = useMap()

  const valuesRef = useRef({ data, hour })
  const scheduleRef = useRef(null)

  useEffect(() => {
    let pane = map.getPane('weather-risk')

    if (!pane) {
      pane = map.createPane('weather-risk')
    }

    // Put the heatmap above the base map but below routes and markers.
    pane.style.zIndex = '350'
    pane.style.pointerEvents = 'none'

    const canvas = L.DomUtil.create('canvas', 'weather-risk-canvas', pane)
    canvas.style.position = 'absolute'
    canvas.style.pointerEvents = 'none'

    let animationFrame = null

    function draw() {
      animationFrame = null

      const size = map.getSize()
      const width = Math.max(1, size.x)
      const height = Math.max(1, size.y)

      canvas.width = width
      canvas.height = height
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`

      L.DomUtil.setPosition(
        canvas,
        map.containerPointToLayerPoint([0, 0]),
      )

      const context = canvas.getContext('2d')
      if (!context) {
        return
      }

      context.clearRect(0, 0, width, height)

      const { data: currentData, hour: currentHour } = valuesRef.current

      if (!currentData?.points?.length) {
        return
      }

      const gridWidth = Math.ceil(width / GRID_SIZE)
      const gridHeight = Math.ceil(height / GRID_SIZE)
      const cellCount = gridWidth * gridHeight

      const weightedScores = new Float32Array(cellCount)
      const weights = new Float32Array(cellCount)
      const strongestWeight = new Float32Array(cellCount)

      const nearestDistance = new Float32Array(cellCount)
      nearestDistance.fill(Infinity)

      const nearestIsUnknown = new Uint8Array(cellCount)

      for (const point of currentData.points) {
        const level = point.levels?.[currentHour]
        const score = RISK_SCORES[level]
        const isUnknown = score === undefined

        const center = map.latLngToContainerPoint([
          point.latitude,
          point.longitude,
        ])

        // About 40 km north or south, used to size the sample influence.
        const comparisonLatitude = point.latitude > 84
          ? point.latitude - 0.36
          : point.latitude + 0.36

        const comparison = map.latLngToContainerPoint([
          comparisonLatitude,
          point.longitude,
        ])

        const geographicRadius = Math.abs(comparison.y - center.y)
        const radiusPixels = Math.max(18, Math.min(160, geographicRadius))

        const centerX = center.x / GRID_SIZE
        const centerY = center.y / GRID_SIZE
        const radius = radiusPixels / GRID_SIZE
        const radiusSquared = radius * radius

        const minX = Math.max(0, Math.floor(centerX - radius))
        const maxX = Math.min(gridWidth - 1, Math.ceil(centerX + radius))
        const minY = Math.max(0, Math.floor(centerY - radius))
        const maxY = Math.min(gridHeight - 1, Math.ceil(centerY + radius))

        for (let y = minY; y <= maxY; y += 1) {
          for (let x = minX; x <= maxX; x += 1) {
            const dx = x - centerX
            const dy = y - centerY
            const distanceSquared = dx * dx + dy * dy

            if (distanceSquared > radiusSquared) {
              continue
            }

            const relativeDistance = distanceSquared / radiusSquared
            const cell = y * gridWidth + x

            if (relativeDistance < nearestDistance[cell]) {
              nearestDistance[cell] = relativeDistance
              nearestIsUnknown[cell] = isUnknown ? 1 : 0
            }

            if (isUnknown) {
              continue
            }

            const weight = (1 - relativeDistance) ** 2

            weightedScores[cell] += score * weight
            weights[cell] += weight
            strongestWeight[cell] = Math.max(strongestWeight[cell], weight)
          }
        }
      }

      const offscreen = document.createElement('canvas')
      offscreen.width = gridWidth
      offscreen.height = gridHeight

      const offscreenContext = offscreen.getContext('2d')
      if (!offscreenContext) {
        return
      }

      const image = offscreenContext.createImageData(gridWidth, gridHeight)

      for (let cell = 0; cell < cellCount; cell += 1) {
        if (weights[cell] === 0 || nearestIsUnknown[cell]) {
          continue
        }

        const score = weightedScores[cell] / weights[cell]
        const [red, green, blue] = colorForScore(score)
        const pixel = cell * 4

        image.data[pixel] = red
        image.data[pixel + 1] = green
        image.data[pixel + 2] = blue
        image.data[pixel + 3] = Math.round(
          110 * Math.min(1, strongestWeight[cell] * 3),
        )
      }

      offscreenContext.putImageData(image, 0, 0)
      context.imageSmoothingEnabled = true
      context.drawImage(offscreen, 0, 0, width, height)
    }

    function scheduleDraw() {
      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame)
      }

      animationFrame = requestAnimationFrame(draw)
    }

    scheduleRef.current = scheduleDraw

    map.on('moveend zoomend resize', scheduleDraw)
    scheduleDraw()

    return () => {
      map.off('moveend zoomend resize', scheduleDraw)

      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame)
      }

      scheduleRef.current = null
      canvas.remove()
    }
  }, [map])

  useEffect(() => {
    valuesRef.current = { data, hour }
    scheduleRef.current?.()
  }, [data, hour])

  return null
}

export default RiskHeatLayer