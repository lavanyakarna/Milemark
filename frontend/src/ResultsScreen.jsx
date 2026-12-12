import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import BottomSheet from './BottomSheet'
import ForecastControl from './ForecastControl'
import { MeasureCard, PinCard } from './MapCards'
import MapTools from './MapTools'
import RouteResults from './RouteResults'
import SelectionCard from './SelectionCard'
import TripMap from './TripMap'
import useNearbyPlaces from './useNearbyPlaces'
import {
  fitRoutes,
  focusPoint,
  isWideLayout,
  mapInsets,
  revealPoint,
} from './mapHelpers'
import {
  analyzeTrip,
  formatDuration,
  formatNumber,
  routeLabel,
} from './tripInsights'
import { routeStyle } from './tripMeta'
import { buildNotices } from './tripNotices'
import './styles/results-screen.css'
import './styles/map-tools.css'


const MAX_MEASURE_POINTS = 50


function shortName(name, fallback) {
  if (!name) {
    return fallback
  }

  if (name.startsWith('Approximate location')) {
    return 'Your location'
  }

  return name.split(',')[0]
}


function ctaLabel(tone) {
  if (tone === 'good') return 'Why this route?'
  if (tone === 'caution') return 'Why no recommendation?'

  return 'What happened?'
}


function ResultsScreen({ trip, heat, originName, destinationName, onEdit }) {
  const mapRef = useRef(null)
  const mountedRef = useRef(true)
  const toastTimerRef = useRef(null)

  const [baseLayer, setBaseLayer] = useState('night')
  const [overlayOpacity, setOverlayOpacity] = useState(0.7)
  const [showHeatmap, setShowHeatmap] = useState(true)
  const [hour, setHour] = useState(0)
  const [selection, setSelection] = useState(null)
  const [pin, setPin] = useState(null)
  const [measure, setMeasure] = useState({ active: false, points: [] })
  const [userLocation, setUserLocation] = useState(null)
  const [locating, setLocating] = useState(false)
  const [toast, setToast] = useState('')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [sheet, setSheet] = useState({
    open: false,
    snap: 'half',
    tab: 'why',
  })

  const analysis = useMemo(() => analyzeTrip(trip), [trip])

  const notices = useMemo(
    () => buildNotices({ trip, analysis, heat }),
    [trip, analysis, heat],
  )

  const endpoints = useMemo(() => {
    const coordinates = trip.routes[0]?.geometry?.coordinates

    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      return null
    }

    const first = coordinates[0]
    const last = coordinates[coordinates.length - 1]

    return {
      start: {
        lat: first[1],
        lng: first[0],
        name: originName || 'Start',
      },
      end: {
        lat: last[1],
        lng: last[0],
        name: destinationName || 'Destination',
      },
    }
  }, [trip, originName, destinationName])

  const recommendedIndex = trip.routes.findIndex(
    (route) => route.id === trip.recommended_route_id,
  )

  const selectedRouteIndex = selection?.routeIndex

  const nearbyRouteIndex = (
    Number.isInteger(selectedRouteIndex)
    && trip.routes[selectedRouteIndex]
  )
    ? selectedRouteIndex
    : recommendedIndex >= 0
      ? recommendedIndex
      : 0

  const nearbyRoute = trip.routes[nearbyRouteIndex]
  const nearbyRouteName = nearbyRoute
    ? routeLabel(nearbyRouteIndex)
    : 'the selected route'

  const {
    nearbyState,
    searchNearby,
    clearNearby,
  } = useNearbyPlaces(nearbyRoute, nearbyRouteName)

  const warnCount = notices.filter(
    (notice) => notice.tone === 'warn',
  ).length

  const recommended = analysis.recommended?.route || null

  const icon = analysis.tone === 'good'
    ? '✓'
    : analysis.tone === 'caution'
      ? '!'
      : '–'

  const fullscreenSupported = Boolean(document.fullscreenEnabled)
  const hasCard = Boolean(selection || pin || measure.active)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const previousOverscroll = document.documentElement.style.overscrollBehavior

    document.body.style.overflow = 'hidden'
    document.documentElement.style.overscrollBehavior = 'none'

    return () => {
      document.body.style.overflow = previousOverflow
      document.documentElement.style.overscrollBehavior = previousOverscroll
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
      clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    function handleChange() {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }

    document.addEventListener('fullscreenchange', handleChange)

    return () => {
      document.removeEventListener('fullscreenchange', handleChange)
    }
  }, [])

  const showToast = useCallback((message) => {
    setToast(message)
    clearTimeout(toastTimerRef.current)

    toastTimerRef.current = setTimeout(() => {
      setToast('')
    }, 5000)
  }, [])

  const handleReady = useCallback((map) => {
    mapRef.current = map
  }, [])

  const handleClear = useCallback(() => {
    setSelection(null)
    setPin(null)
  }, [])

  const handleSelect = useCallback((next) => {
    setPin(null)
    setSelection(next)

    const map = mapRef.current

    if (
      !map
      || next.checkpointIndex === null
      || next.checkpointIndex === undefined
    ) {
      return
    }

    const checkpoint = (
      trip.routes[next.routeIndex]?.checkpoints[next.checkpointIndex]
    )

    if (checkpoint) {
      revealPoint(
        map,
        checkpoint.latitude,
        checkpoint.longitude,
        mapInsets({ card: true }),
      )
    }
  }, [trip])

  const handlePin = useCallback((next) => {
    setSelection(null)
    setPin(next)

    if (mapRef.current) {
      revealPoint(
        mapRef.current,
        next.lat,
        next.lng,
        mapInsets({ card: true }),
      )
    }
  }, [])

  const addMeasurePoint = useCallback((latlng) => {
    setMeasure((current) => {
      if (
        !current.active
        || current.points.length >= MAX_MEASURE_POINTS
      ) {
        return current
      }

      return {
        ...current,
        points: [
          ...current.points,
          { lat: latlng.lat, lng: latlng.lng },
        ],
      }
    })
  }, [])

  function toggleMeasure() {
    setSelection(null)
    setPin(null)

    setMeasure((current) => ({
      active: !current.active,
      points: [],
    }))
  }

  function openSheet(tab, snap = 'half') {
    setSheet({ open: true, snap, tab })
  }

  function closeSheet() {
    setSheet((current) => ({ ...current, open: false }))
  }

  function keepSheetOpen() {
    return isWideLayout() && sheet.open
  }

  function focusRoute(index) {
    const keep = keepSheetOpen()

    setPin(null)
    setSelection({ routeIndex: index, checkpointIndex: null })

    if (!keep) {
      closeSheet()
    }

    if (mapRef.current) {
      fitRoutes(
        mapRef.current,
        [trip.routes[index]],
        mapInsets({ sheetOpen: keep, card: true }),
        true,
      )
    }
  }

  function focusCheckpoint(routeIndex, checkpointIndex, minZoom = 10) {
    const checkpoint = trip.routes[routeIndex]?.checkpoints[checkpointIndex]

    if (!checkpoint) {
      return
    }

    const keep = keepSheetOpen()

    setPin(null)
    setSelection({ routeIndex, checkpointIndex })

    if (!keep) {
      closeSheet()
    }

    if (mapRef.current) {
      focusPoint(
        mapRef.current,
        checkpoint.latitude,
        checkpoint.longitude,
        mapInsets({ sheetOpen: keep, card: true }),
        minZoom,
      )
    }
  }

  function stepCheckpoint(delta) {
    if (!selection || selection.checkpointIndex === null) {
      return
    }

    const route = trip.routes[selection.routeIndex]
    const next = selection.checkpointIndex + delta

    if (!route || next < 0 || next >= route.checkpoints.length) {
      return
    }

    focusCheckpoint(selection.routeIndex, next, 9)
  }

  function fitAll() {
    setSelection(null)
    setPin(null)

    if (mapRef.current) {
      fitRoutes(
        mapRef.current,
        trip.routes,
        mapInsets({ sheetOpen: keepSheetOpen() }),
        true,
      )
    }
  }

  function locate() {
    if (!window.isSecureContext || !navigator.geolocation) {
      showToast(
        'Location needs a supported browser on HTTPS or localhost.',
      )
      return
    }

    setLocating(true)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!mountedRef.current) {
          return
        }

        setLocating(false)

        const { latitude, longitude, accuracy } = position.coords

        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          showToast('Could not read your location.')
          return
        }

        setUserLocation({
          lat: latitude,
          lng: longitude,
          accuracy,
        })

        if (mapRef.current) {
          focusPoint(
            mapRef.current,
            latitude,
            longitude,
            mapInsets({ sheetOpen: keepSheetOpen() }),
            11,
          )
        }
      },
      (error) => {
        if (!mountedRef.current) {
          return
        }

        setLocating(false)

        if (error.code === 1) {
          showToast(
            'Location permission was denied. Allow it in your browser to use this.',
          )
        } else if (error.code === 3) {
          showToast('Finding your location timed out. Please try again.')
        } else {
          showToast('Could not determine your location.')
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 60000,
      },
    )
  }

  function choosePlace(place) {
    const [lng, lat] = place.coordinates

    setSelection(null)
    setPin({
      lat,
      lng,
      name: place.name,
      kind: 'search',
    })

    if (mapRef.current) {
      focusPoint(
        mapRef.current,
        lat,
        lng,
        mapInsets({ card: true }),
        11,
      )
    }
  }

  function focusNearbyPlace(place) {
    if (
      !mapRef.current
      || !Number.isFinite(place.latitude)
      || !Number.isFinite(place.longitude)
    ) {
      return
    }

    focusPoint(
      mapRef.current,
      place.latitude,
      place.longitude,
      mapInsets(),
      14,
    )

    showToast('Tap the coloured dot for place details.')
  }

  function dropCenterPin() {
    const map = mapRef.current

    if (!map) {
      return
    }

    const center = map.getCenter()

    handlePin({
      lat: center.lat,
      lng: center.lng,
      kind: 'drop',
    })
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen?.()
      return
    }

    const request = document.documentElement.requestFullscreen?.()

    request?.catch?.(() => {
      showToast('Full screen was blocked by the browser.')
    })
  }

  function handleKeyDown(event) {
    if (event.key !== 'Escape' || sheet.open) {
      return
    }

    if (measure.active) {
      setMeasure({ active: false, points: [] })
    } else if (selection || pin) {
      handleClear()
    }
  }

  const title = ctaLabel(analysis.tone)

  const hudClasses = [
    'mm-hud-bottom',
    hasCard ? 'has-selection' : '',
    sheet.open ? 'sheet-open' : '',
  ].filter(Boolean).join(' ')

  return (
    <div
      className="mm-rs"
      id="main-content"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <h1 className="mm-sr-only">Route results</h1>

      <p className="mm-sr-only" role="status">
        {analysis.headline}. {analysis.reason}
      </p>

      <TripMap
        trip={trip}
        heatmap={heat.data}
        showHeatmap={showHeatmap}
        overlayOpacity={overlayOpacity}
        hour={hour}
        baseLayer={baseLayer}
        selection={selection}
        measuring={measure.active}
        measurePoints={measure.points}
        pin={pin}
        userLocation={userLocation}
        endpoints={endpoints}
        nearbyPlaces={nearbyState.places}
        nearbyEnabled={nearbyState.status === 'ready'}
        onSelect={handleSelect}
        onClear={handleClear}
        onMeasureAdd={addMeasurePoint}
        onPin={handlePin}
        onReady={handleReady}
      />

      <header className="mm-rs-top">
        <button
          className="mm-rs-edit"
          type="button"
          onClick={onEdit}
        >
          <span aria-hidden="true">←</span> Edit trip
        </button>

        <p
          className="mm-rs-trip"
          title={`${originName || 'Origin'} to ${destinationName || 'destination'}`}
        >
          <span>{shortName(originName, 'Origin')}</span>
          <span aria-hidden="true"> → </span>
          <span className="mm-sr-only"> to </span>
          <span>{shortName(destinationName, 'Destination')}</span>
        </p>

        <div className="mm-rs-top__actions">
          <button
            className="mm-rs-notices"
            type="button"
            onClick={() => openSheet('notices')}
            aria-label={
              warnCount > 0
                ? `Notices and map key, ${warnCount} to review`
                : 'Notices and map key'
            }
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              aria-hidden="true"
            >
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M12 11v6M12 7.5v.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>

            <span className="mm-rs-notices__text">Notices</span>

            {warnCount > 0 && (
              <span className="mm-badge" aria-hidden="true">
                {warnCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <MapTools
        baseLayer={baseLayer}
        onBaseLayer={setBaseLayer}
        overlayOpacity={overlayOpacity}
        onOverlayOpacity={setOverlayOpacity}
        onZoomIn={() => mapRef.current?.zoomIn()}
        onZoomOut={() => mapRef.current?.zoomOut()}
        onFit={fitAll}
        onLocate={locate}
        locating={locating}
        measuring={measure.active}
        onMeasureToggle={toggleMeasure}
        onDropPin={dropCenterPin}
        fullscreenSupported={fullscreenSupported}
        isFullscreen={isFullscreen}
        onFullscreen={toggleFullscreen}
        onChoosePlace={choosePlace}
        nearbyState={nearbyState}
        nearbyRouteName={nearbyRouteName}
        onNearbySearch={searchNearby}
        onNearbyClear={clearNearby}
        onNearbyFocus={focusNearbyPlace}
      />

      {toast && (
        <p className="mm-toast" role="status">
          {toast}
        </p>
      )}

      <div className={hudClasses}>
        <section
          className={`mm-reco mm-reco--${analysis.tone}`}
          aria-labelledby="reco-title"
        >
          <div className="mm-reco__top">
            <p className="mm-reco__kicker">
              {analysis.kicker}
            </p>

            <div
              className="mm-reco__chips"
              role="group"
              aria-label="Routes on the map"
            >
              {analysis.entries.map((entry) => {
                const style = routeStyle(entry.index)
                const letter = String.fromCharCode(65 + entry.index)

                return (
                  <button
                    key={entry.route.id}
                    className="mm-chip-route"
                    type="button"
                    aria-label={`Highlight ${entry.name} on the map, ${style.label}`}
                    onClick={() => focusRoute(entry.index)}
                  >
                    <svg
                      width="26"
                      height="8"
                      viewBox="0 0 26 8"
                      aria-hidden="true"
                    >
                      <line
                        x1="2"
                        y1="4"
                        x2="24"
                        y2="4"
                        stroke={style.color}
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={style.dashArray ?? undefined}
                      />
                    </svg>

                    {letter}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mm-reco__main">
            <span className="mm-reco__icon" aria-hidden="true">
              {icon}
            </span>

            <div className="mm-reco__text">
              <h2 className="mm-reco__title" id="reco-title">
                {analysis.headline}
              </h2>

              {recommended && (
                <p className="mm-reco__facts">
                  {formatNumber(recommended.distance_miles)} mi
                  {' · '}
                  {formatDuration(recommended.duration_minutes)} estimated
                </p>
              )}
            </div>
          </div>

          <p className="mm-reco__reason">
            {analysis.reason}
          </p>

          <button
            className="mm-reco__cta"
            type="button"
            onClick={() => openSheet('why')}
          >
            {title}
            <span aria-hidden="true">↑</span>
          </button>
        </section>

        <div className="mm-hud-side">
          {measure.active && (
            <MeasureCard
              points={measure.points}
              onUndo={() => setMeasure((current) => ({
                ...current,
                points: current.points.slice(0, -1),
              }))}
              onClear={() => setMeasure((current) => ({
                ...current,
                points: [],
              }))}
              onDone={() => setMeasure({
                active: false,
                points: [],
              })}
            />
          )}

          {!measure.active && pin && (
            <PinCard
              key={`${pin.lat}-${pin.lng}`}
              pin={pin}
              onClose={() => setPin(null)}
            />
          )}

          {!measure.active && !pin && selection && (
            <SelectionCard
              trip={trip}
              analysis={analysis}
              selection={selection}
              onClose={handleClear}
              onStep={stepCheckpoint}
              onOpenDetails={() => openSheet('routes')}
            />
          )}

          <ForecastControl
            heat={heat}
            enabled={showHeatmap}
            onToggle={setShowHeatmap}
            hour={hour}
            onHour={setHour}
          />
        </div>
      </div>

      <BottomSheet
        open={sheet.open}
        snap={sheet.snap}
        title={sheet.tab === 'notices' ? 'Notices & map key' : title}
        onClose={closeSheet}
        onSnapChange={(snap) => setSheet((current) => ({
          ...current,
          snap,
        }))}
      >
        <RouteResults
          trip={trip}
          analysis={analysis}
          notices={notices}
          tab={sheet.tab}
          onTab={(tab) => setSheet((current) => ({
            ...current,
            tab,
          }))}
          onFocusRoute={focusRoute}
          onFocusCheckpoint={focusCheckpoint}
        />
      </BottomSheet>
    </div>
  )
}

export default ResultsScreen