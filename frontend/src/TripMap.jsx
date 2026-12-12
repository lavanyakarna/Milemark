import { Fragment, memo, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import L from 'leaflet'
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

import NearbyPlacesLayer from './NearbyPlacesLayer'
import PerspectiveView from './PerspectiveView'
import RiskHeatLayer from './RiskHeatLayer'
import { pinIcon } from './mapIcons'
import { layerById } from './mapLayers'
import { fitRoutes, mapInsets, routesBounds } from './mapHelpers'
import {
  RISK_ORDER,
  normalizeRisk,
  riskGlyphMarkup,
  routeStyle,
} from './tripMeta'
import {
  checkpointLevel,
  formatNumber,
  routeLabel,
} from './tripInsights'
import './styles/map.css'
import './styles/map-tools.css'


const EMPTY_ROUTES = []

const EXTRA_CREDIT = (
  '<a href="https://www.mapbox.com/" target="_blank" rel="noreferrer">Mapbox</a> routing'
  + ' · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> weather'
)

const iconCache = new Map()


function riskIcon(level, selected) {
  const key = `${normalizeRisk(level)}|${selected ? 1 : 0}`

  if (!iconCache.has(key)) {
    iconCache.set(
      key,
      L.divIcon({
        className: `mm-marker${selected ? ' is-selected' : ''}`,
        html: `<span class="mm-marker__inner">${riskGlyphMarkup(level, 24)}</span>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      }),
    )
  }

  return iconCache.get(key)
}


function levelWeight(level) {
  if (level === 'Unknown') {
    return 250
  }

  return Math.max(0, RISK_ORDER.indexOf(level)) * 50
}


function stepForZoom(zoom) {
  if (zoom >= 9) return 1
  if (zoom >= 8) return 2
  if (zoom >= 7) return 3
  if (zoom >= 6) return 5

  return 8
}


function shouldShow(level, index, total, step, selected) {
  if (step === 1 || selected) return true
  if (index === 0 || index === total - 1) return true
  if (index % step === 0) return true

  return level !== 'Low' && level !== 'Moderate'
}


function shortLabel(name, fallback) {
  if (!name) {
    return fallback
  }

  if (name.startsWith('Approximate location')) {
    return 'Your location'
  }

  const first = name.split(',')[0].trim()

  return first.length > 22 ? `${first.slice(0, 21)}…` : first
}


function MapBridge({ onReady }) {
  const map = useMap()

  useEffect(() => {
    onReady?.(map)
    map.attributionControl?.addAttribution(EXTRA_CREDIT)

    return () => {
      map.attributionControl?.removeAttribution(EXTRA_CREDIT)
      onReady?.(null)
    }
  }, [map, onReady])

  return null
}


function ScaleBar() {
  const map = useMap()

  useEffect(() => {
    const control = L.control.scale({
      position: 'bottomleft',
      maxWidth: 110,
      metric: true,
      imperial: true,
    })

    control.addTo(map)

    return () => {
      control.remove()
    }
  }, [map])

  return null
}


function MeasureLayer({ points }) {
  if (!Array.isArray(points) || points.length === 0) {
    return null
  }

  const positions = points.map((point) => [point.lat, point.lng])

  return (
    <>
      <Polyline
        positions={positions}
        interactive={false}
        pathOptions={{
          color: '#ffffff',
          weight: 3,
          opacity: 1,
          dashArray: '2 8',
          lineCap: 'round',
        }}
      />

      {points.map((point, index) => (
        <CircleMarker
          key={`${point.lat}-${point.lng}-${index}`}
          center={[point.lat, point.lng]}
          radius={6}
          interactive={false}
          pathOptions={{
            color: '#0b1726',
            weight: 2,
            fillColor: '#ffc65c',
            fillOpacity: 1,
          }}
        />
      ))}
    </>
  )
}


const RouteLayers = memo(function RouteLayers({
  routes,
  recommendedId,
  selection,
  zoom,
  measuring,
  onSelect,
  onMeasureAdd,
}) {
  const prepared = useMemo(() => (
    routes.map((route, index) => ({
      route,
      index,
      name: routeLabel(index),
      style: routeStyle(index),
      recommended: route.id === recommendedId,
      positions: route.geometry.coordinates.map(
        ([longitude, latitude]) => [latitude, longitude],
      ),
    }))
  ), [routes, recommendedId])

  const drawOrder = useMemo(() => (
    [...prepared].sort((first, second) => (
      Number(first.recommended) - Number(second.recommended)
    ))
  ), [prepared])

  const selectedIndex = selection ? selection.routeIndex : null
  const step = stepForZoom(zoom)

  return (
    <>
      {drawOrder.map(({ route, index, positions, recommended }) => (
        <Polyline
          key={`casing-${route.id}`}
          positions={positions}
          interactive={false}
          pathOptions={{
            color: '#050b14',
            weight: recommended || selectedIndex === index ? 12 : 8,
            opacity: 0.55,
            lineCap: 'round',
            lineJoin: 'round',
          }}
        />
      ))}

      {drawOrder.map(({ route, index, style, positions, recommended }) => {
        const dimmed = selectedIndex !== null && selectedIndex !== index

        const emphasised = (
          selectedIndex === index
          || (selectedIndex === null && recommended)
        )

        return (
          <Fragment key={`line-${route.id}`}>
            {emphasised && (
              <Polyline
                positions={positions}
                interactive={false}
                pathOptions={{
                  color: style.color,
                  weight: 18,
                  opacity: 0.18,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
            )}

            <Polyline
              positions={positions}
              interactive={false}
              pathOptions={{
                color: style.color,
                weight: emphasised ? 7 : 4.5,
                opacity: dimmed ? 0.35 : 0.95,
                dashArray: style.dashArray ?? undefined,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </Fragment>
        )
      })}

      {/* Wide, invisible lines make routes easier to select. */}
      {drawOrder.map(({ route, index, positions }) => (
        <Polyline
          key={`hit-${route.id}`}
          positions={positions}
          bubblingMouseEvents={false}
          pathOptions={{
            color: '#000000',
            weight: 24,
            opacity: 0.01,
          }}
          eventHandlers={{
            click: (event) => {
              if (measuring) {
                onMeasureAdd(event.latlng)
              } else {
                onSelect({
                  routeIndex: index,
                  checkpointIndex: null,
                })
              }
            },
          }}
        />
      ))}

      {prepared.map(({ route, index, name }) => {
        const dimmed = (
          selectedIndex !== null && selectedIndex !== index
        )

        const total = route.checkpoints.length

        return (
          <Fragment key={`points-${route.id}`}>
            {route.checkpoints.map((checkpoint, checkpointIndex) => {
              const level = checkpointLevel(checkpoint)

              const selected = (
                selection
                && selection.routeIndex === index
                && selection.checkpointIndex === checkpointIndex
              )

              if (
                !shouldShow(
                  level,
                  checkpointIndex,
                  total,
                  step,
                  selected,
                )
              ) {
                return null
              }

              const label = (
                `${name}, mile `
                + `${formatNumber(checkpoint.distance_miles)}, `
                + `${level} risk`
              )

              return (
                <Marker
                  key={`${route.id}-${checkpointIndex}`}
                  position={[
                    checkpoint.latitude,
                    checkpoint.longitude,
                  ]}
                  icon={riskIcon(level, selected)}
                  title={label}
                  opacity={dimmed ? 0.45 : 1}
                  zIndexOffset={selected ? 1000 : levelWeight(level)}
                  eventHandlers={{
                    click: (event) => {
                      if (measuring) {
                        onMeasureAdd(event.latlng)
                      } else {
                        onSelect({
                          routeIndex: index,
                          checkpointIndex,
                        })
                      }
                    },
                  }}
                />
              )
            })}
          </Fragment>
        )
      })}
    </>
  )
})


function MapLayers({
  routes,
  recommendedId,
  heatmap,
  showHeatmap,
  overlayOpacity,
  hour,
  selection,
  measuring,
  measurePoints,
  pin,
  userLocation,
  endpoints,
  nearbyPlaces,
  nearbyEnabled,
  onSelect,
  onClear,
  onMeasureAdd,
  onPin,
}) {
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())
  const [perspectiveOpen, setPerspectiveOpen] = useState(false)

  useMapEvents({
    zoomend: () => setZoom(map.getZoom()),

    click: (event) => {
      if (measuring) {
        onMeasureAdd(event.latlng)
      } else {
        onClear()
      }
    },

    contextmenu: (event) => {
      onPin({
        lat: event.latlng.lat,
        lng: event.latlng.lng,
        kind: 'drop',
      })
    },
  })

  useEffect(() => {
    if (routes.length > 0) {
      map.invalidateSize(false)
      fitRoutes(map, routes, mapInsets(), false)
    }
  }, [map, routes])

  useEffect(() => {
    const pane = map.getPane('weather-risk')

    if (pane) {
      pane.style.opacity = String(overlayOpacity)
    }
  }, [map, overlayOpacity])

  const recommendedIndex = routes.findIndex(
    (route) => route.id === recommendedId,
  )

  const selectedRouteIndex = selection?.routeIndex

  const perspectiveIndex = (
    Number.isInteger(selectedRouteIndex)
    && routes[selectedRouteIndex]
  )
    ? selectedRouteIndex
    : recommendedIndex >= 0
      ? recommendedIndex
      : 0

  const perspectiveRoute = routes[perspectiveIndex]
  const showPin = pin && pin.kind !== 'start' && pin.kind !== 'end'

  const resultsContainer = map.getContainer().closest('.mm-rs')

  return (
    <>
      <ScaleBar />

      <RiskHeatLayer
        data={showHeatmap ? heatmap : null}
        hour={hour}
      />

      <RouteLayers
        routes={routes}
        recommendedId={recommendedId}
        selection={selection}
        zoom={zoom}
        measuring={measuring}
        onSelect={onSelect}
        onMeasureAdd={onMeasureAdd}
      />

      <NearbyPlacesLayer
        places={nearbyPlaces}
        enabled={nearbyEnabled}
        measuring={measuring}
      />

      {endpoints && (
        <>
          <Marker
            position={[endpoints.start.lat, endpoints.start.lng]}
            icon={pinIcon('start', pin?.kind === 'start')}
            title={`Route start: ${endpoints.start.name}`}
            zIndexOffset={900}
            eventHandlers={{
              click: (event) => {
                if (measuring) {
                  onMeasureAdd(event.latlng)
                } else {
                  onPin({ ...endpoints.start, kind: 'start' })
                }
              },
            }}
          >
            <Tooltip
              permanent
              direction="right"
              offset={[16, -22]}
              className="mm-endpoint-tip"
            >
              {`Start · ${shortLabel(endpoints.start.name, 'Start')}`}
            </Tooltip>
          </Marker>

          <Marker
            position={[endpoints.end.lat, endpoints.end.lng]}
            icon={pinIcon('end', pin?.kind === 'end')}
            title={`Destination: ${endpoints.end.name}`}
            zIndexOffset={900}
            eventHandlers={{
              click: (event) => {
                if (measuring) {
                  onMeasureAdd(event.latlng)
                } else {
                  onPin({ ...endpoints.end, kind: 'end' })
                }
              },
            }}
          >
            <Tooltip
              permanent
              direction="right"
              offset={[16, -22]}
              className="mm-endpoint-tip"
            >
              {`Destination · ${shortLabel(endpoints.end.name, 'Destination')}`}
            </Tooltip>
          </Marker>
        </>
      )}

      {showPin && (
        <Marker
          position={[pin.lat, pin.lng]}
          icon={pinIcon(pin.kind === 'search' ? 'search' : 'drop', true)}
          title={pin.name || 'Dropped pin'}
          zIndexOffset={950}
          eventHandlers={{
            click: () => onPin(pin),
          }}
        />
      )}

      {userLocation && (
        <>
          {userLocation.accuracy > 0 && (
            <Circle
              center={[userLocation.lat, userLocation.lng]}
              radius={userLocation.accuracy}
              interactive={false}
              pathOptions={{
                color: '#4aa3ff',
                weight: 1,
                fillColor: '#4aa3ff',
                fillOpacity: 0.12,
              }}
            />
          )}

          <CircleMarker
            center={[userLocation.lat, userLocation.lng]}
            radius={8}
            interactive={false}
            pathOptions={{
              color: '#ffffff',
              weight: 3,
              fillColor: '#2f80ed',
              fillOpacity: 1,
            }}
          />
        </>
      )}

      <MeasureLayer points={measurePoints} />

      {resultsContainer && perspectiveRoute && createPortal(
        <button
          type="button"
          onClick={() => setPerspectiveOpen(true)}
          aria-label={`Open perspective view for ${routeLabel(perspectiveIndex)}`}
          style={{
            position: 'absolute',
            zIndex: 11,
            top: '170px',
            left: '12px',
            minHeight: '44px',
            padding: '10px 14px',
            color: '#0b1726',
            background: '#ffc65c',
            border: '1px solid #ffd887',
            borderRadius: '10px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
            font: 'inherit',
            fontSize: '14px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Perspective view · {routeLabel(perspectiveIndex)}
        </button>,
        resultsContainer,
      )}

      {perspectiveOpen && perspectiveRoute && createPortal(
        <PerspectiveView
          route={perspectiveRoute}
          routeName={routeLabel(perspectiveIndex)}
          onClose={() => setPerspectiveOpen(false)}
        />,
        document.body,
      )}
    </>
  )
}


function TripMap({
  trip,
  heatmap,
  showHeatmap,
  overlayOpacity,
  hour,
  baseLayer,
  selection,
  measuring,
  measurePoints,
  pin,
  userLocation,
  endpoints,
  nearbyPlaces = [],
  nearbyEnabled = false,
  onSelect,
  onClear,
  onMeasureAdd,
  onPin,
  onReady,
}) {
  const routes = trip?.routes || EMPTY_ROUTES
  const bounds = useMemo(() => routesBounds(routes), [routes])
  const layer = layerById(baseLayer)

  const initialView = useMemo(() => {
    if (!bounds) {
      return { center: [39.8283, -98.5795], zoom: 4 }
    }

    const insets = mapInsets()

    return {
      bounds,
      boundsOptions: {
        paddingTopLeft: [insets.left, insets.top],
        paddingBottomRight: [insets.right, insets.bottom],
        maxZoom: 16,
      },
    }
  }, [bounds])

  return (
    <div
      className={
        `mm-map-wrap`
        + `${layer.dark ? ' is-night' : ''}`
        + `${measuring ? ' is-measuring' : ''}`
      }
      role="region"
      aria-label="Route map. Drag to move, pinch or scroll to zoom, tap a marker or route for details."
    >
      <MapContainer
        className="mm-trip-map"
        {...initialView}
        zoomControl={false}
        scrollWheelZoom
        wheelPxPerZoomLevel={110}
        wheelDebounceTime={30}
        zoomSnap={0.5}
        zoomDelta={1}
        bounceAtZoomLimits={false}
        minZoom={3}
        maxZoom={19}
        preferCanvas
      >
        <TileLayer
          key={layer.id}
          url={layer.url}
          attribution={layer.attribution}
          maxZoom={19}
          maxNativeZoom={layer.maxNativeZoom}
        />

        <MapBridge onReady={onReady} />

        <MapLayers
          routes={routes}
          recommendedId={trip?.recommended_route_id}
          heatmap={heatmap}
          showHeatmap={showHeatmap}
          overlayOpacity={overlayOpacity}
          hour={hour}
          selection={selection}
          measuring={measuring}
          measurePoints={measurePoints}
          pin={pin}
          userLocation={userLocation}
          endpoints={endpoints}
          nearbyPlaces={nearbyPlaces}
          nearbyEnabled={nearbyEnabled}
          onSelect={onSelect}
          onClear={onClear}
          onMeasureAdd={onMeasureAdd}
          onPin={onPin}
        />
      </MapContainer>
    </div>
  )
}

export default TripMap