import L from 'leaflet'


export function isWideLayout() {
  return window.matchMedia('(min-width: 900px)').matches
}


export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}


export function routesBounds(routes) {
  const bounds = L.latLngBounds()

  routes.forEach((route) => {
    route.geometry.coordinates.forEach(([longitude, latitude]) => {
      bounds.extend([latitude, longitude])
    })
  })

  return bounds.isValid() ? bounds : null
}


// How much of the map edge is covered by floating controls, so routes and
// points are framed in the part of the map the driver can actually see.
export function mapInsets({ sheetOpen = false, snap = 'half', card = false } = {}) {
  const height = window.innerHeight
  const width = window.innerWidth

  let top
  let right
  let bottom
  let left

  if (isWideLayout()) {
    top = 84
    right = card ? 400 : 28
    bottom = 170
    left = sheetOpen ? 500 : 28
  } else {
    top = 120
    right = 20
    left = 20
    bottom = sheetOpen
      ? Math.round(height * (snap === 'full' ? 0.9 : 0.54)) + 12
      : card ? 330 : 200
  }

  // Never let the covered area take over the whole screen.
  const verticalLimit = height * 0.72

  if (top + bottom > verticalLimit) {
    const scale = verticalLimit / (top + bottom)
    top = Math.round(top * scale)
    bottom = Math.round(bottom * scale)
  }

  const horizontalLimit = width * 0.72

  if (left + right > horizontalLimit) {
    const scale = horizontalLimit / (left + right)
    left = Math.round(left * scale)
    right = Math.round(right * scale)
  }

  return { top, right, bottom, left }
}


export function fitRoutes(map, routes, insets, animate = true) {
  const bounds = routesBounds(routes)

  if (!bounds) {
    return
  }

  map.fitBounds(bounds, {
    paddingTopLeft: [insets.left, insets.top],
    paddingBottomRight: [insets.right, insets.bottom],
    animate: animate && !prefersReducedMotion(),
    maxZoom: 16,
  })
}


// Center a point in the visible area, zooming in to at least minZoom.
export function focusPoint(map, latitude, longitude, insets, minZoom = 10) {
  const point = L.latLng(latitude, longitude)

  map.fitBounds(L.latLngBounds(point, point), {
    paddingTopLeft: [insets.left, insets.top],
    paddingBottomRight: [insets.right, insets.bottom],
    maxZoom: Math.max(map.getZoom(), minZoom),
    animate: !prefersReducedMotion(),
  })
}


// Move the map only as far as needed to bring a point into view.
export function revealPoint(map, latitude, longitude, insets) {
  map.panInside(L.latLng(latitude, longitude), {
    paddingTopLeft: [insets.left, insets.top],
    paddingBottomRight: [insets.right, insets.bottom],
    animate: !prefersReducedMotion(),
  })
}